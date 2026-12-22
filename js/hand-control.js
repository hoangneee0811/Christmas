// Bộ lọc thích ứng theo vận tốc, dùng thời gian tính bằng giây.
class OneEuro {
    constructor({ minCutoff, beta, dCutoff = 1.0 }) {
        this.minCutoff = minCutoff;
        this.beta = beta;
        this.dCutoff = dCutoff;
        this.reset();
    }

    reset() {
        this.tPrev = null;
        this.xPrev = null;
        this.dxPrev = 0;
    }

    alpha(cutoff, dt) {
        return 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));
    }

    filter(x, t) {
        if (this.tPrev === null) {
            this.tPrev = t;
            this.xPrev = x;
            return x;
        }
        const dt = Math.max(0.001, t - this.tPrev);
        const dx = (x - this.xPrev) / dt;
        this.dxPrev += this.alpha(this.dCutoff, dt) * (dx - this.dxPrev);
        const cutoff = this.minCutoff + this.beta * Math.abs(this.dxPrev);
        this.xPrev += this.alpha(cutoff, dt) * (x - this.xPrev);
        this.tPrev = t;
        return this.xPrev;
    }
}

const distFilter = new OneEuro(ONE_EURO_DIST);
const palmXFilter = new OneEuro(ONE_EURO_PALM);
const palmYFilter = new OneEuro(ONE_EURO_PALM);

function resetHandFilters() {
    distFilter.reset();
    palmXFilter.reset();
    palmYFilter.reset();
    emaDist = emaPalmX = emaPalmY = null;
}

// Chỉ lấy một cửa sổ 12 mẫu sau 3 lần khởi động, kể cả khi bật lại camera.
let reliefWarmup = 3;
const reliefSamples = [];
let reliefInferMs = null;

function checkTrackingLoad(inferMs) {
    if (!TRACKING_GPU_RELIEF || reliefSamples.length >= 12) return;
    if (reliefWarmup > 0) {
        reliefWarmup--;
        return;
    }
    reliefSamples.push(inferMs);
    if (reliefSamples.length < 12) return;
    const median = calcMedian(reliefSamples);
    if (median <= 60) return;
    reliefInferMs = median;
    applyQualityLevel(qualityLevel === 'high' ? 'medium' : 'low');
    RENDER_PR = Math.min(RENDER_PR, 1);
    resizeScene();
}

// Các chuỗi khớp theo thứ tự 21 điểm MediaPipe, gồm cả cạnh lòng bàn tay.
const handPaths = [
    [0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12],
    [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [17, 0]
];

function drawHandOverlay(hand) {
    // Vẽ trực tiếp theo x/y, không lọc bỏ điểm có visibility bằng 0.
    const ctx = previewCtx;
    const { width, height } = previewCanvas;
    ctx.beginPath();
    for (const path of handPaths) {
        ctx.moveTo(hand[path[0]].x * width, hand[path[0]].y * height);
        for (let i = 1; i < path.length; i++) {
            const point = hand[path[i]];
            ctx.lineTo(point.x * width, point.y * height);
        }
    }
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#00ff88';
    ctx.stroke();
    ctx.fillStyle = '#ffeb3b';
    ctx.strokeStyle = '#18332a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const point of hand) {
        const x = point.x * width;
        const y = point.y * height;
        ctx.moveTo(x + 3, y);
        ctx.arc(x, y, 3, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
}

function onResults(results) {
    if (!cameraEnabled) return;
    const nowMs = performance.now();
    // Đo tuổi từ lúc gửi ảnh, gồm cả thời gian xử lý trong worker.
    lastHandSampleTime = Number.isFinite(results.ts) ? results.ts : nowMs;
    const inferMs = Number.isFinite(results.inferMs)
        ? results.inferMs
        : ((handSendTime !== null) ? (nowMs - handSendTime) : null);
    if (Number.isFinite(results.interval)) {
        lastHandIntervalMs = results.interval;
    }
    if (Number.isFinite(results.avgInferMs)) {
        lastHandAvgInferMs = results.avgInferMs;
    } else if (inferMs !== null && Number.isFinite(inferMs) && inferMs >= 0) {
        lastHandAvgInferMs = (lastHandAvgInferMs === 0) ? inferMs : (lastHandAvgInferMs * 0.8 + inferMs * 0.2);
    }
    if (inferMs !== null && Number.isFinite(inferMs) && inferMs >= 0) {
        checkTrackingLoad(inferMs);
        if (isPerfVisible) {
            handInferMsSum += inferMs;
            handInferCount++;
        }
        // Theo dõi trung bình handInferMs 3 giây gần nhất để cảnh báo máy chậm
        if (cameraEnabled && !hasShownSlowHandToast) {
            handInferWindow.push({ t: nowMs, ms: inferMs });
            const cutoff3s = nowMs - 3000;
            while (handInferWindow.length > 0 && handInferWindow[0].t < cutoff3s) {
                handInferWindow.shift();
            }
            if (handInferWindow.length >= 5 && (nowMs - handInferWindow[0].t) >= 2500) {
                let s = 0;
                for (let i = 0; i < handInferWindow.length; i++) s += handInferWindow[i].ms;
                if ((s / handInferWindow.length) > 70) {
                    hasShownSlowHandToast = true;
                    showToast(SLOW_HAND_MSG, 12000);
                }
            }
        }
    }
    if (isPerfVisible) {
        handResultTimestamps.push(nowMs);
    }

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        isHandVisible = true;
        noHandStartTime = null;   // Tay xuất hiện lại thì hủy ngay bộ đếm reset scale
        handLostLastTime = null;  // Hủy bộ đếm mất tay grace
        statusText.innerText = "🎅 Ho Ho Ho! Đã nhận diện tay."; statusText.style.color = "#ff7777";
        previewContainer.style.borderColor = "#00ff88";

        const hand = results.multiHandLandmarks[0];
        const thumb = hand[4]; const index = hand[8]; const palm = hand[9];

        // Tính khoảng cách thô và tọa độ (lật gương palmX = 1 - palm.x để điều khiển tự nhiên)
        const rawDist = Math.sqrt(Math.pow(thumb.x - index.x, 2) + Math.pow(thumb.y - index.y, 2));
        const palmX = 1 - palm.x;
        const palmY = palm.y;

        // One Euro dùng thời điểm gửi ảnh để loại dao động do độ trễ xử lý.
        if (USE_ONE_EURO) {
            const t = (Number.isFinite(results.ts) ? results.ts : nowMs) / 1000;
            emaDist = distFilter.filter(rawDist, t);
            emaPalmX = palmXFilter.filter(palmX, t);
            emaPalmY = palmYFilter.filter(palmY, t);
        } else {
            const dt = (lastResultTime === null) ? 0.016 : Math.max(0.001, Math.min(0.2, (nowMs - lastResultTime) / 1000));
            const alpha = 1 - Math.exp(-dt / EMA_TAU);

            emaDist = (emaDist === null) ? rawDist : (alpha * rawDist + (1 - alpha) * emaDist);
            emaPalmX = (emaPalmX === null) ? palmX : (alpha * palmX + (1 - alpha) * emaPalmX);
            emaPalmY = (emaPalmY === null) ? palmY : (alpha * palmY + (1 - alpha) * emaPalmY);
        }
        lastResultTime = nowMs;

        const previous = handSample;
        const interval = previous ? lastHandSampleTime - previous.ts : 0;
        drawPairedPreview(hand, rawDist);
        handSample = { hand, ts: lastHandSampleTime, interval, previousHand:
            interval >= 10 && interval <= 180 ? previous.hand : null };
    } else {
        clearPairedPreview();
        handSample = null;
        isHandVisible = false;
        statusText.innerText = "Vui lòng đưa 1 bàn tay vào camera..."; statusText.style.color = "#ffaa00";
        previewContainer.style.borderColor = "#ffaa00";

        // Bắt đầu đếm thời gian mất tay liên tục
        if (noHandStartTime === null) {
            noHandStartTime = nowMs;
            handLostLastTime = nowMs;
        }
        const lostDuration = nowMs - noHandStartTime;

        // Trong HAND_LOST_GRACE_MS (300ms) đầu: giữ nguyên targetRotX/Y/Scale và EMA
        if (lostDuration > HAND_LOST_GRACE_MS) {
            const dtLost = (handLostLastTime === null) ? 0.016 : Math.max(0.001, Math.min(0.2, (nowMs - handLostLastTime) / 1000));
            const settleAlpha = 1 - Math.exp(-dtLost / 0.15);
            targetRotY += (0 - targetRotY) * settleAlpha;
            targetRotX += (0.1 - targetRotX) * settleAlpha;

            // Chỉ reset bộ lọc sau khi mất tay quá 300ms
            resetHandFilters();
        }
        handLostLastTime = nowMs;
    }

}

// Chỉ giữ hai khung liên tiếp. Không dự đoán qua khoảng mất tay.
let handSample = null;
let overlayVisible = false;
const displayHand = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }));

// Giữ bộ lọc khi đứng yên, giảm độ trễ của nó khi tay đang di chuyển.
function followMotion(filtered, measured, motion) {
    const weight = smoothstep(0.003, 0.035, Math.max(Math.abs(motion), Math.abs(measured - filtered)));
    return filtered + (measured - filtered) * weight;
}

// Worker có thể gửi ảnh kế tiếp trước khi trả kết quả ảnh trước.
// Dùng hai canvas luân phiên để không ghi đè ảnh đang chờ vẽ.
const previewFrames = Array.from({ length: 2 }, () => {
    const canvas = document.createElement('canvas');
    canvas.width = previewCanvas.width;
    canvas.height = previewCanvas.height;
    return { canvas, ctx: canvas.getContext('2d'), ts: null };
});
let frameSlot = 0;

function rememberHandImage(ts) {
    if (previewContainer.classList.contains('minimized')) return videoElement;
    const frame = previewFrames[frameSlot];
    frameSlot = 1 - frameSlot;
    frame.ctx.drawImage(videoElement, 0, 0, frame.canvas.width, frame.canvas.height);
    frame.ts = ts;
    return frame.canvas;
}

function clearPairedPreview() {
    if (overlayVisible) previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
    overlayVisible = false;
}

// Vẽ đúng ảnh đã đưa vào MediaPipe cùng 21 điểm gốc. Khi không thấy
// tay, canvas trong suốt để video trực tiếp phía dưới tiếp tục phát.
function drawPairedPreview(overlay, dist) {
    const frame = previewFrames.find(item => item.ts === lastHandSampleTime);
    if (!frame || previewContainer.classList.contains('minimized')) {
        clearPairedPreview();
        return;
    }
    previewCtx.drawImage(frame.canvas, 0, 0);
    previewCtx.save();
    drawHandOverlay(overlay);
    previewCtx.beginPath();
    previewCtx.moveTo(overlay[4].x * previewCanvas.width, overlay[4].y * previewCanvas.height);
    previewCtx.lineTo(overlay[8].x * previewCanvas.width, overlay[8].y * previewCanvas.height);
    previewCtx.lineWidth = 4;
    previewCtx.strokeStyle = dist <= 0.06 ? '#ff3333' : '#ffeb3b';
    previewCtx.stroke();
    previewCtx.restore();
    overlayVisible = true;
}

// Phần dự đoán chỉ phục vụ điều khiển cây.
function updateHandFrame(now) {
    if (!cameraEnabled || !handSample) return;
    const { hand, previousHand, ts, interval } = handSample;
    const age = Math.max(0, now - ts);
    // Không để hình bàn tay cũ đứng yên trên video nếu tracker bị nghẽn.
    if (age > HAND_LOST_GRACE_MS) {
        clearPairedPreview();
        return;
    }

    // Bù tối đa 65 ms và không vượt quá một bước chuyển động.
    const lead = previousHand ? Math.min(1, age / interval, 65 / interval) : 0;
    for (let i = 0; i < hand.length; i++) {
        const point = hand[i];
        const before = previousHand ? previousHand[i] : point;
        const dx = point.x - before.x;
        const dy = point.y - before.y;
        const distance = Math.hypot(dx, dy);
        // Bỏ qua nhiễu nhỏ và bước nhảy bất thường khi nhận nhầm tay.
        const k = distance > 0.25 ? 0 :
            Math.min(lead, 0.09 / Math.max(distance, 0.001)) * smoothstep(0.004, 0.025, distance);
        displayHand[i].x = point.x + dx * k;
        displayHand[i].y = point.y + dy * k;
    }

    const thumb = displayHand[4], index = displayHand[8], palm = displayHand[9];
    // Khi hai đầu ngón đã chạm nhau, không dự đoán xuyên qua điểm chụm.
    if ((thumb.x - index.x) * (hand[4].x - hand[8].x) +
        (thumb.y - index.y) * (hand[4].y - hand[8].y) <= 0) {
        thumb.x = index.x = (thumb.x + index.x) / 2;
        thumb.y = index.y = (thumb.y + index.y) / 2;
    }
    const pinch = Math.hypot(thumb.x - index.x, thumb.y - index.y);
    const oldPalm = previousHand ? previousHand[9] : palm;
    const oldPinch = previousHand ? Math.hypot(previousHand[4].x - previousHand[8].x,
        previousHand[4].y - previousHand[8].y) : pinch;
    const dist = followMotion(emaDist, pinch, pinch - oldPinch);
    const x = followMotion(emaPalmX, 1 - palm.x, palm.x - oldPalm.x);
    const y = followMotion(emaPalmY, palm.y, palm.y - oldPalm.y);
    if (!isZoomFrozen) {
        const newScale = (dist - 0.03) * 1.6 / 0.17 + 0.4;
        targetScale = Math.max(0.4, Math.min(newScale, 2.5));
    }
    targetRotX = (y - 0.5) * 2.5 + 0.1;
    targetRotY = deadzone(x - 0.5, HAND_DEADZONE) * 3;

}

// --- 6.2. HAND TRACKER (WORKER / LUỒNG CHÍNH / DỰ PHÒNG LEGACY) & NÚT 📷 ---
const toggleCameraBtn = document.getElementById('toggle-camera-btn');
let hands = null;
let cameraUtils = null;
let handTracker = null;
let activeHandMode = 'legacy'; // 'worker' | 'tasks' | 'legacy' | 'off'
let handModeLabel = 'legacy';
let lastHandIntervalMs = 0;
let lastHandAvgInferMs = 0;
let cameraEnabled = !isHandsDisabledByUrl;
let handBusy = false;
let lastHandSend = 0;
let lastHandSampleTime = null;
let handSendTime = null;
let handSendTimestamps = [];
let fallbackLog = [];

function showCameraAccessError(err) {
    console.error("Lỗi camera:", err);
    handSample = null;
    clearPairedPreview();
    cameraEnabled = false;
    syncPreviewVideo();
    statusText.innerText = "❌ Không truy cập được camera. Hãy cho phép quyền camera và mở trang qua localhost hoặc HTTPS.";
    statusText.style.color = "#ff5555";
    if (previewContainer) {
        previewContainer.style.display = 'none';
    }
}

function stopCameraAndHands() {
    handSample = null;
    clearPairedPreview();
    cameraEnabled = false;
    syncPreviewVideo();
    isHandVisible = false;
    resetHandFilters();
    lastResultTime = null;
    targetRotY = 0;
    targetRotX = 0.1;
    handInferWindow = [];
    if ((activeHandMode === 'tasks' || activeHandMode === 'worker') && handTracker && typeof handTracker.stop === 'function') {
        try { handTracker.stop(); } catch (e) { console.warn('Không dừng được handTracker:', e); }
    }
    if (cameraUtils && typeof cameraUtils.stop === 'function') {
        try { cameraUtils.stop(); } catch (e) { console.warn('Không dừng được cameraUtils:', e); }
    }
    if (videoElement && videoElement.srcObject) {
        const stream = videoElement.srcObject;
        if (typeof stream.getTracks === 'function') {
            stream.getTracks().forEach(track => track.stop());
        }
        videoElement.srcObject = null;
    }
    if (previewCtx && previewCanvas) {
        previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
    }
    if (previewContainer) previewContainer.style.borderColor = '#888888';
    if (toggleCameraBtn) {
        toggleCameraBtn.classList.add('off');
        toggleCameraBtn.title = 'Bật camera';
    }
    if (statusText) {
        statusText.innerText = 'Chế độ không camera (chuột/chạm)';
        statusText.style.color = '#ffd166';
    }
}

function cameraStarted() {
    // Người dùng có thể tắt camera trong lúc trình duyệt đang xin quyền.
    if (cameraEnabled) syncPreviewVideo();
    else stopCameraAndHands();
}

function startCameraAndHands() {
    if (isHandsDisabledByUrl) return;
    cameraEnabled = true;
    if (toggleCameraBtn) {
        toggleCameraBtn.classList.remove('off');
        toggleCameraBtn.title = 'Tắt camera';
    }
    if (statusText) {
        statusText.innerText = '⏳ Đang khởi động camera...';
        statusText.style.color = '#ffaa00';
    }
    if ((activeHandMode === 'tasks' || activeHandMode === 'worker') && handTracker) {
        handTracker.start().then(cameraStarted).catch(showCameraAccessError);
    } else if (cameraUtils) {
        cameraUtils.start().then(cameraStarted).catch(showCameraAccessError);
    }
}

function initLegacyHands() {
    activeHandMode = 'legacy';
    handModeLabel = 'legacy';
    lastHandIntervalMs = 1000 / Math.max(1, HAND_RATE_HZ);
    hands = new Hands({ locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}` });
    hands.setOptions({ maxNumHands: 1, modelComplexity: HANDS_MODEL_COMPLEXITY, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
    hands.onResults(results => onResults({ ...results, ts: handSendTime }));

    cameraUtils = new Camera(videoElement, {
        onFrame: async () => {
            if (!cameraEnabled) return;
            const now = performance.now();
            if (handBusy || (now - lastHandSend < (1000 / HAND_RATE_HZ) - 2)) {
                return;
            }
            handBusy = true;
            lastHandSend = now;
            handSendTime = now;
            const image = rememberHandImage(now);
            if (isPerfVisible) handSendTimestamps.push(now);
            try {
                await hands.send({ image });
            } finally {
                handBusy = false;
            }
        },
        width: 320, height: 240
    });

    if (cameraEnabled) {
        startCameraAndHands();
    }
}

async function bootstrapHandTracking() {
    const hlParam = _paramHl ? String(_paramHl).toLowerCase() : null;
    fallbackLog = [];

    if (!USE_HAND_LANDMARKER || hlParam === 'legacy') {
        fallbackLog.push(hlParam === 'legacy' ? 'url=legacy' : 'disabled');
        initLegacyHands();
        return;
    }

    // Nếu có ?hl=gpu hoặc ?hl=cpu: chạy thẳng trên luồng chính đúng delegate
    if (hlParam === 'gpu' || hlParam === 'cpu') {
        try {
            handTracker = await createHandTracker({
                video: videoElement, onCapture: rememberHandImage,
                onResult: onResults,
                getRateHz: () => HAND_RATE_HZ,
                delegate: hlParam,
                modelUrl: HAND_MODEL_URL,
                onTooSlow: () => {
                    stopCameraAndHands();
                    showToast(SLOW_HAND_MSG, 12000);
                }
            });
            const info = handTracker.getInfo();
            activeHandMode = 'tasks';
            handModeLabel = `HandLandmarker ${info.delegate}`;
            lastHandIntervalMs = info.interval || (1000 / Math.max(1, HAND_RATE_HZ));
            if (cameraEnabled) startCameraAndHands();
            return;
        } catch (err) {
            const msg = String((err && err.message) || err);
            console.warn(`[HandTracker] ${hlParam} thất bại, chuyển sang legacy:`, err);
            fallbackLog.push(`${hlParam}: ${msg}`);
            if (statusText) {
                statusText.innerText = 'Đang dùng chế độ nhận diện dự phòng';
                statusText.style.color = '#ffaa00';
            }
            initLegacyHands();
            return;
        }
    }

    // Mặc định (hoặc ?hl=worker): chuỗi dự phòng worker -> gpu (luồng chính) -> legacy
    try {
        handTracker = await createWorkerHandTracker({
            onFallback: (reason) => fallbackLog.push(reason),
            video: videoElement, onCapture: rememberHandImage,
            onResult: onResults,
            getRateHz: () => (_paramRate !== null ? HAND_RATE_HZ : HAND_RATE_HZ_WORKER),
            onSend: (ts) => {
                if (isPerfVisible) handSendTimestamps.push(ts);
            }
        });
        activeHandMode = 'worker';
        handModeLabel = 'worker GPU';
        lastHandIntervalMs = 1000 / Math.max(1, (_paramRate !== null ? HAND_RATE_HZ : HAND_RATE_HZ_WORKER));
        if (cameraEnabled) startCameraAndHands();
        return;
    } catch (workerErr) {
        const msg = String((workerErr && workerErr.message) || workerErr);
        console.warn('[HandTracker] worker thất bại, thử gpu luồng chính:', workerErr);
        fallbackLog.push(`worker: ${msg}`);
    }

    try {
        handTracker = await createHandTracker({
            video: videoElement, onCapture: rememberHandImage,
            onResult: onResults,
            getRateHz: () => HAND_RATE_HZ,
            delegate: 'gpu',
            modelUrl: HAND_MODEL_URL,
            onTooSlow: () => {
                stopCameraAndHands();
                showToast(SLOW_HAND_MSG, 12000);
            }
        });
        const info = handTracker.getInfo();
        activeHandMode = 'tasks';
        handModeLabel = `HandLandmarker ${info.delegate}`;
        lastHandIntervalMs = info.interval || (1000 / Math.max(1, HAND_RATE_HZ));
        if (cameraEnabled) startCameraAndHands();
        return;
    } catch (gpuErr) {
        const msg = String((gpuErr && gpuErr.message) || gpuErr);
        console.warn('[HandTracker] gpu luồng chính thất bại, chuyển legacy:', gpuErr);
        fallbackLog.push(`gpu: ${msg}`);
        if (statusText) {
            statusText.innerText = 'Đang dùng chế độ nhận diện dự phòng';
            statusText.style.color = '#ffaa00';
        }
        initLegacyHands();
    }
}

if (isHandsDisabledByUrl) {
    activeHandMode = 'off';
    handModeLabel = 'off';
    if (previewContainer) previewContainer.style.display = 'none';
    if (statusText) {
        statusText.innerText = 'Chế độ không camera (chuột/chạm)';
        statusText.style.color = '#ffd166';
    }
} else {
    if (toggleCameraBtn) {
        toggleCameraBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (cameraEnabled) {
                stopCameraAndHands();
            } else {
                startCameraAndHands();
            }
        });
    }
    // bootstrapHandTracking() được gọi trong js/main.js
}

