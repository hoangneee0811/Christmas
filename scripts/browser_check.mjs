// Kiểm tra bằng Chrome DevTools Protocol, không cài thêm thư viện.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const path = process.argv[2] || 'index.html';
const scenario = process.argv[3] || 'normal';
const origin = ['production','debug'].includes(scenario) ? 'http://127.0.0.2:8080' : 'http://127.0.0.1:8080';
const tab = await (await fetch('http://127.0.0.1:9223/json/new?about:blank', {method:'PUT'})).json();
const socket = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
let nextId = 0;
const pending = new Map();
const errors = [], warnings = [], failedRequests = [];
socket.onmessage = ({data}) => {
    const m = JSON.parse(data);
    if (m.id) {
        const p = pending.get(m.id);
        pending.delete(m.id);
        if (p) m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result);
    }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && ['warning','error'].includes(m.params.type)) {
        warnings.push(m.params.args.map(a => a.value ?? a.description).join(' '));
    }
    if (m.method === 'Network.loadingFailed') failedRequests.push(m.params.errorText);
};
function cdp(method, params = {}) {
    return new Promise((resolve, reject) => {
        const id = ++nextId;
        pending.set(id, {resolve, reject});
        socket.send(JSON.stringify({id, method, params}));
    });
}
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function evaluate(expression) {
    const r = await cdp('Runtime.evaluate', {expression, returnByValue:true, awaitPromise:true});
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
}
async function waitFor(expression, timeout = 45000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
        try { if (await evaluate(expression)) return; } catch (_) {}
        await sleep(300);
    }
    throw new Error('Hết thời gian chờ: ' + expression);
}
try {
    await cdp('Runtime.enable');
    await cdp('Network.enable');
    await cdp('Network.setCacheDisabled', {cacheDisabled:true});
    await cdp('Page.enable');
    // Cùng hạt giống cho phép đối chiếu cấu trúc trước/sau tách file.
    await cdp('Page.addScriptToEvaluateOnNewDocument', {source:`let seed = 12345; Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);`});
    if (scenario === 'fallback') await cdp('Page.addScriptToEvaluateOnNewDocument', {source:`window.Worker = class { constructor() { throw new Error('Kiểm tra: worker cố tình lỗi'); } };`});
    if (scenario === 'legacy') await cdp('Network.setBlockedURLs', {urls:['*tasks-vision*']});
    const query = scenario === 'gpu' ? '?hl=gpu&rate=30' : scenario === 'debug' ? '?hands=off&debug=1' : ['off','production'].includes(scenario) ? '?hands=off' : '';
    await cdp('Page.navigate', {url: `${origin}/${path}${query}`});
    await waitFor('typeof currentFps !== "undefined" && typeof activeHandMode !== "undefined" && typeof bootstrapHandTracking === "function"');
    await sleep(8000);
    if (!['off','production','debug'].includes(scenario)) await waitFor('videoElement.readyState >= 2 || !cameraEnabled', 60000);
    await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', {key:'p'}))`);
    await sleep(1500);
    const info = await evaluate(`({ mode: activeHandMode, label: handModeLabel, fallback: fallbackLog, fps: currentFps, inferMs:lastHandAvgInferMs, intervalMs:lastHandIntervalMs, rate:HAND_RATE_HZ, gpu:gpuName, cameraEnabled, ready:videoElement.readyState, debug:DEBUG_ENABLED, perf:perfBody?.textContent, gifts:gifts.length, tree:activeTreeParticleCount, snow:snowCount, snowflakes:snowflakeCount, star:totalStarParticles, png:isPngLoaded, giftPng:isGiftsPngLoaded, images:decorGroup.children.length })`);
    assert.equal(info.gifts, 8);
    assert.equal(info.png, true);
    assert.equal(info.giftPng, true);
    if (scenario === 'fallback') assert.ok(info.fallback.some(s => s.includes('worker cố tình lỗi')));
    if (scenario === 'gpu') { assert.equal(info.mode,'tasks'); assert.ok(info.intervalMs <= 400); }
    if (scenario === 'legacy') assert.equal(info.mode, 'legacy');
    if (scenario === 'production') {
        assert.equal(info.debug, false);
        assert.equal(await evaluate(`document.querySelectorAll('#debug-panel,#perf-panel,#diag-canvas').length`), 0);
        await evaluate(`['h','d','p','s'].forEach(key => window.dispatchEvent(new KeyboardEvent('keydown',{key})))`);
        assert.equal(await evaluate('isDiagEnabled || isDebugVisible || isPerfVisible'),false);
    } else {
        assert.equal(await evaluate(`document.querySelectorAll('#debug-panel,#perf-panel,#diag-canvas').length`), 3);
        assert.ok(info.perf.includes('Fallback:'), 'Bảng P phải hiện lý do dự phòng');
    }
    assert.ok(await evaluate('gifts.some(g => g.bubbleVisible || g.miniVisible)'), 'Bong bóng quà phải xuất hiện');
    const frameBefore = await evaluate('({rotation:treeContainer.rotation.y,snow:snowPos[1],star:starAnimTime})');
    await sleep(200);
    const frameAfter = await evaluate('({rotation:treeContainer.rotation.y,snow:snowPos[1],star:starAnimTime})');
    assert.notEqual(frameBefore.rotation,frameAfter.rotation);
    assert.notEqual(frameBefore.snow,frameAfter.snow);
    assert.ok(frameAfter.star > frameBefore.star);
    // Chọn hộp qua vùng hit-test và sự kiện con trỏ thực tế của canvas.
    // Lấy tọa độ và gửi sự kiện trong cùng lượt JS để tránh cây trôi trong lúc
    // suy luận legacy chặn giữa hai lệnh CDP. Vẫn chạy hit-test và listener thật.
    const gift = await evaluate(`(() => {
        updateHover(0);
        const g = gifts.find(g => isGiftSelectable(g).selectable && g.opacityFactor > 0.9);
        const options = {clientX:g.screenPx.x,clientY:g.screenPx.y,pointerType:'mouse',bubbles:true};
        for (const type of ['pointermove','pointerdown','pointerup']) renderer.domElement.dispatchEvent(new PointerEvent(type,options));
        return {id:g.id,x:g.screenPx.x,y:g.screenPx.y};
    })()`);
    await sleep(1000);
    assert.equal(await evaluate('modalState'), 'open');
    assert.equal(await evaluate('currentOpenGiftId'), gift.id);
    assert.equal(await evaluate('isZoomFrozen'),true);
    await evaluate(`document.getElementById('gift-character-wrapper').click()`);
    await sleep(100);
    assert.equal(await evaluate(`document.querySelectorAll('.floating-heart').length > 0`), true);
    await evaluate(`document.getElementById('gift-card-close').click()`);
    await sleep(800);
    assert.equal(await evaluate('modalState'), 'idle');
    if (info.debug) {
        await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'h'})); window.dispatchEvent(new KeyboardEvent('keydown',{key:'d'})); window.dispatchEvent(new KeyboardEvent('keydown',{key:'s'}))`);
        assert.equal(await evaluate(`isDiagEnabled && isDebugVisible && santaState === 'flying'`),true);
        await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'h'})); window.dispatchEvent(new KeyboardEvent('keydown',{key:'d'}))`);
    }
    // Camera giả lập: xác nhận mọi track kết thúc và có thể bật lại.
    if (info.cameraEnabled && info.ready >= 2) {
        await evaluate(`window.testTracks = [...videoElement.srcObject.getTracks()]; toggleCameraBtn.click()`);
        await sleep(400);
        assert.equal(await evaluate(`testTracks.every(t => t.readyState === 'ended') && videoElement.srcObject === null`), true);
        await evaluate('toggleCameraBtn.click()');
        await waitFor('videoElement.readyState >= 2 && videoElement.srcObject !== null');
    }
    const screenshot = await cdp('Page.captureScreenshot', {format:'png'});
    fs.mkdirSync('_trash/checks', {recursive:true});
    fs.writeFileSync(`_trash/checks/${path.replace('.html','')}-${scenario}.png`, Buffer.from(screenshot.data,'base64'));
    const result = {path, scenario, info, errors, warnings, failedRequests, interactions:'PASS'};
    fs.writeFileSync(`_trash/checks/${path.replace('.html','')}-${scenario}.json`, JSON.stringify(result,null,2));
    console.log(JSON.stringify(result,null,2));
    assert.equal(errors.length,0,'Không được có ngoại lệ JavaScript');
} finally {
    await cdp('Page.close').catch(() => {});
    socket.close();
}
