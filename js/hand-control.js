// --- 6. MEDIAPIPE HANDS (TỐI ƯU NHẸ HƠN & EMA THEO THỜI GIAN) ---
function onResults(results) {
    const isPreviewMinimized = previewContainer && previewContainer.classList.contains('minimized');
    if (!isPreviewMinimized) {
        previewCtx.save();
        previewCtx.drawImage(results.image, 0, 0, previewCanvas.width, previewCanvas.height);
    }

    const nowMs = performance.now();
    lastHandSampleTime = nowMs;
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

        // Bộ lọc EMA làm mượt theo thời gian (EMA_TAU = 0.06s)
        const dt = (lastResultTime === null) ? 0.016 : Math.max(0.001, Math.min(0.2, (nowMs - lastResultTime) / 1000));
        lastResultTime = nowMs;
        const alpha = 1 - Math.exp(-dt / EMA_TAU);

        emaDist = (emaDist === null) ? rawDist : (alpha * rawDist + (1 - alpha) * emaDist);
        emaPalmX = (emaPalmX === null) ? palmX : (alpha * palmX + (1 - alpha) * emaPalmX);
        emaPalmY = (emaPalmY === null) ? palmY : (alpha * palmY + (1 - alpha) * emaPalmY);

        let newScale = (emaDist - 0.03) * (2.0 - 0.4) / (0.20 - 0.03) + 0.4;
        // Khi giftSpinMult < 0.05 do con trỏ live hoặc thiệp mở, đóng băng zoom
        if (!isZoomFrozen) {
            targetScale = Math.max(0.4, Math.min(newScale, 2.5));
        }
        targetRotX = (emaPalmY - 0.5) * 2.5 + 0.1;
        targetRotY = deadzone(emaPalmX - 0.5, HAND_DEADZONE) * 3;

        if (!isPreviewMinimized) {
            // Vẽ khung xương bàn tay lên canvas preview
            drawConnectors(previewCtx, hand, HAND_CONNECTIONS, { color: '#00ff88', lineWidth: 2 });
            drawLandmarks(previewCtx, hand, { color: '#ffeb3b', fillColor: '#ffeb3b', lineWidth: 1, radius: 3 });

            // Vẽ đường thẳng nối đầu ngón cái (landmark 4) và đầu ngón trỏ (landmark 8)
            previewCtx.beginPath();
            previewCtx.moveTo(thumb.x * previewCanvas.width, thumb.y * previewCanvas.height);
            previewCtx.lineTo(index.x * previewCanvas.width, index.y * previewCanvas.height);
            previewCtx.lineWidth = 4;
            previewCtx.strokeStyle = emaDist <= 0.06 ? '#ff3333' : '#ffeb3b';
            previewCtx.stroke();
        }
    } else {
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

            // Chỉ reset bộ lọc EMA sau khi mất tay quá 300ms
            emaDist = null;
            emaPalmX = null;
            emaPalmY = null;
        }
        handLostLastTime = nowMs;
    }

    if (!isPreviewMinimized) {
        previewCtx.restore();
    }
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
    cameraEnabled = false;
    statusText.innerText = "❌ Không truy cập được camera. Hãy cho phép quyền camera và mở trang qua localhost hoặc HTTPS.";
    statusText.style.color = "#ff5555";
    if (previewContainer) {
        previewContainer.style.display = 'none';
    }
}

function stopCameraAndHands() {
    cameraEnabled = false;
    isHandVisible = false;
    emaDist = null;
    emaPalmX = null;
    emaPalmY = null;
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
        handTracker.start().catch(showCameraAccessError);
    } else if (cameraUtils) {
        cameraUtils.start().catch(showCameraAccessError);
    }
}

function initLegacyHands() {
    activeHandMode = 'legacy';
    handModeLabel = 'legacy';
    lastHandIntervalMs = 1000 / Math.max(1, HAND_RATE_HZ);
    hands = new Hands({ locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}` });
    hands.setOptions({ maxNumHands: 1, modelComplexity: HANDS_MODEL_COMPLEXITY, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
    hands.onResults(onResults);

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
            if (isPerfVisible) handSendTimestamps.push(now);
            try {
                await hands.send({ image: videoElement });
            } finally {
                handBusy = false;
            }
        },
        width: 480, height: 360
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
                video: videoElement,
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
            video: videoElement,
            onResult: onResults,
            getRateHz: () => (_paramRate !== null ? HAND_RATE_HZ : 30),
            onSend: (ts) => {
                if (isPerfVisible) handSendTimestamps.push(ts);
            }
        });
        activeHandMode = 'worker';
        handModeLabel = 'worker GPU';
        lastHandIntervalMs = 1000 / Math.max(1, (_paramRate !== null ? HAND_RATE_HZ : 30));
        if (cameraEnabled) startCameraAndHands();
        return;
    } catch (workerErr) {
        const msg = String((workerErr && workerErr.message) || workerErr);
        console.warn('[HandTracker] worker thất bại, thử gpu luồng chính:', workerErr);
        fallbackLog.push(`worker: ${msg}`);
    }

    try {
        handTracker = await createHandTracker({
            video: videoElement,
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

