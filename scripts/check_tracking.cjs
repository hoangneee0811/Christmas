// Kiểm tra hồi quy bộ điều tiết với đồng hồ và camera giả lập.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

(async () => {
    let now = 0, callback, videoTime = 0, stopped = false;
    const durations = [3100, 2800, 2400, 50, 50, 50, 50, 50, 50, 50, 50, 500, 500, 500, 500, 500];
    const results = [];
    const video = {
        readyState: 4,
        get currentTime() { return videoTime; },
        async play() {},
        requestVideoFrameCallback(fn) { callback = fn; return 1; },
        cancelVideoFrameCallback() { callback = null; }
    };
    const fakeVision = {
        FilesetResolver: { async forVisionTasks() { return {}; } },
        HandLandmarker: { async createFromOptions() { return {detectForVideo() { now += durations.shift(); return {landmarks: []}; }}; } }
    };
    const context = vm.createContext({
        fakeVision, video, results, console, MAX_DUTY:0.3,
        HAND_MODEL_URL:'model', HAND_LANDMARKER_VERSION:'0.10.14',
        performance: {now: () => now},
        navigator: {mediaDevices:{async getUserMedia() { return {getTracks:() => [{stop() { stopped = true; }}]}; }}},
        tooSlow: () => { context.slow = true; }
    });
    const source = fs.readFileSync('js/hand-tracker.js','utf8').replace(
        "await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14')", 'fakeVision');
    vm.runInContext(source, context);
    await vm.runInContext('createHandTracker({video, delegate:"gpu", getRateHz:()=>30, onResult:r=>results.push(r), onTooSlow:tooSlow}).then(t=>tracker=t)',context);
    await context.tracker.start();
    while (durations.length && callback) {
        now += 1000;
        videoTime++;
        const next = callback;
        callback = null;
        next();
    }
    assert.ok(results.slice(0,3).every(r => r.avgInferMs === 0), 'Bỏ độ trễ khởi động shader');
    assert.equal(results[3].avgInferMs,50);
    assert.ok(results.every(r => r.interval <= 400), 'Không khóa ở interval hàng nghìn ms');
    assert.ok(results.slice(4,11).every(r => Math.abs(r.interval - 50 / 0.3) < 0.001));
    assert.equal(context.slow,true,'Dừng khi trung vị vượt 160 ms');
    assert.equal(stopped,true,'Dừng mọi track');
    assert.equal(video.srcObject,null);
    console.log('PASS: 3 mẫu khởi động, trung vị 8 mẫu, duty 30%, interval <= 400 ms, dừng camera chậm.');
})().catch(err => { console.error(err); process.exitCode=1; });
