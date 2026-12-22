// Tính trung vị của mảng số
function calcMedian(arr) {
    if (!arr || arr.length === 0) return 0;
    const s = arr.slice().sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return (s.length % 2 === 0) ? (s[mid - 1] + s[mid]) * 0.5 : s[mid];
}

// Tracker chạy HandLandmarker trên luồng chính (dùng import() động, không chặn khởi động trang)
async function createHandTracker(options) {
    const video = options.video;
    const onResult = options.onResult;
    const getRateHz = options.getRateHz || (() => 24);
    const modelUrl = options.modelUrl || HAND_MODEL_URL;
    const requestedDelegate = options.delegate ? String(options.delegate).toLowerCase() : null;
    const onTooSlow = options.onTooSlow || null;

    const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14');
    const { HandLandmarker, FilesetResolver } = vision;
    const fileset = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
    );

    async function createWithDelegate(delegateName) {
        return await HandLandmarker.createFromOptions(fileset, {
            baseOptions: {
                modelAssetPath: modelUrl,
                delegate: delegateName
            },
            runningMode: 'VIDEO',
            numHands: 1,
            minHandDetectionConfidence: 0.5,
            minHandPresenceConfidence: 0.5,
            minTrackingConfidence: 0.5
        });
    }

    let handLandmarker = null;
    let activeDelegate = 'GPU';
    if (requestedDelegate === 'gpu') {
        handLandmarker = await createWithDelegate('GPU');
        activeDelegate = 'GPU';
    } else if (requestedDelegate === 'cpu') {
        handLandmarker = await createWithDelegate('CPU');
        activeDelegate = 'CPU';
    } else {
        try {
            handLandmarker = await createWithDelegate('GPU');
            activeDelegate = 'GPU';
        } catch (gpuErr) {
            console.warn('[HandLandmarker] Khởi tạo GPU thất bại, thử CPU:', gpuErr);
            handLandmarker = await createWithDelegate('CPU');
            activeDelegate = 'CPU';
        }
    }

    let running = false;
    let busy = false;
    let lastVideoTime = -1;
    let lastDetect = 0;
    let warmupLeft = 3;      // Bỏ 3 kết quả đầu khi tính độ trễ (biên dịch shader)
    let inferSamples = [];   // 8 mẫu gần nhất sau khởi động
    let medianInferMs = 0;
    let currentInterval = 1000 / Math.max(1, getRateHz());
    let rvfcId = null;
    let rafId = null;
    const hasRvfc = (video && typeof video.requestVideoFrameCallback === 'function');

    function scheduleNext() {
        if (!running) return;
        if (hasRvfc) {
            rvfcId = video.requestVideoFrameCallback(step);
        } else {
            rafId = requestAnimationFrame(step);
        }
    }

    function step() {
        if (!running) return;
        if (!busy && video && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
            const now = performance.now();
            const rate = Math.max(1, getRateHz());
            const minInterval = 1000 / rate;
            const dutyInterval = medianInferMs > 0 ? (medianInferMs / MAX_DUTY) : minInterval;
            currentInterval = Math.min(400, Math.max(minInterval, dutyInterval));

            if (now - lastDetect >= currentInterval) {
                busy = true;
                lastVideoTime = video.currentTime;
                lastDetect = now;
                try {
                    const t0 = performance.now();
                    const image = options.onCapture?.(t0) ?? video;
                    const r = handLandmarker.detectForVideo(image, t0);
                    const inferMs = performance.now() - t0;

                    if (warmupLeft > 0) {
                        warmupLeft--;
                    } else {
                        inferSamples.push(inferMs);
                        if (inferSamples.length > 8) inferSamples.shift();
                        medianInferMs = calcMedian(inferSamples);
                    }

                    const landmarks = (r && r.landmarks && r.landmarks.length > 0) ? [r.landmarks[0]] : [];
                    if (typeof onResult === 'function') {
                        onResult({
                            multiHandLandmarks: landmarks,
                            image: video,
                            ts: t0,
                            inferMs: inferMs,
                            avgInferMs: medianInferMs,
                            interval: currentInterval
                        });
                    }

                    // Nếu trung vị sau khởi động > 160ms trên luồng chính: dừng nhận diện và cảnh báo
                    if (warmupLeft === 0 && inferSamples.length >= 3 && medianInferMs > 160) {
                        stop();
                        if (typeof onTooSlow === 'function') {
                            onTooSlow(medianInferMs);
                        }
                        return;
                    }
                } catch (detectErr) {
                    console.warn('[HandLandmarker] Lỗi detectForVideo:', detectErr);
                } finally {
                    busy = false;
                }
            }
        }
        scheduleNext();
    }

    async function start() {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: {
                width: { ideal: 320 },
                height: { ideal: 240 },
                facingMode: 'user',
                frameRate: { ideal: 30 }
            },
            audio: false
        });
        video.srcObject = stream;
        video.muted = true;
        video.playsInline = true;
        await video.play();
        running = true;
        busy = false;
        lastVideoTime = -1;
        lastDetect = 0;
        scheduleNext();
    }

    function stop() {
        running = false;
        busy = false;
        if (rvfcId !== null && video && typeof video.cancelVideoFrameCallback === 'function') {
            try { video.cancelVideoFrameCallback(rvfcId); } catch (_) {}
            rvfcId = null;
        }
        if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
        if (video && video.srcObject) {
            const s = video.srcObject;
            if (typeof s.getTracks === 'function') {
                s.getTracks().forEach(t => t.stop());
            }
            video.srcObject = null;
        }
    }

    function getInfo() {
        return {
            mode: 'HandLandmarker',
            delegate: activeDelegate,
            avgInferMs: medianInferMs,
            interval: currentInterval,
            version: HAND_LANDMARKER_VERSION
        };
    }

    return { start, stop, getInfo };
}

// Tracker chạy HandLandmarker trong Web Worker (không chặn luồng vẽ chính)
async function createWorkerHandTracker(options) {
    const video = options.video;
    const onResult = options.onResult;
    const getRateHz = options.getRateHz || (() => HAND_RATE_HZ_WORKER);
    const onSend = options.onSend || null;

    const supported = (
        typeof Worker !== 'undefined' &&
        typeof createImageBitmap === 'function' &&
        typeof OffscreenCanvas !== 'undefined'
    );
    if (!supported) {
        throw new Error('Trình duyệt không hỗ trợ Worker/createImageBitmap/OffscreenCanvas');
    }

    let worker = null;
    let workerReady = false;
    let workerBusy = false;
    let running = false;
    let lastSend = -Infinity;
    let lastVideoTime = -1;
    let generation = 0;
    let warmupLeft = 3;
    let inferSamples = [];
    let avgInferMs = 0;
    let currentInterval = 1000 / Math.max(1, getRateHz());
    let rvfcId = null;
    let rafId = null;
    const hasRvfc = (video && typeof video.requestVideoFrameCallback === 'function');

    async function initializeWorker(url, workerOptions) {
        worker = new Worker(url, workerOptions);
        await new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                try { worker.terminate(); } catch (_) {}
                reject(new Error('Worker init timeout (15s)'));
            }, 15000);

            worker.onmessage = (e) => {
                const m = e.data;
                if (!m) return;
                if (!workerReady) {
                    if (m.type === 'ready') {
                        workerReady = true;
                        clearTimeout(timer);
                        resolve();
                    } else if (m.type === 'error') {
                        clearTimeout(timer);
                        try { worker.terminate(); } catch (_) {}
                        reject(new Error(m.message || 'Worker init error'));
                    }
                    return;
                }
                if (m.type === 'result') {
                    if (!running || m.ts !== lastSend) return;
                    workerBusy = false;
                    // Nếu đã có ảnh mới trong lúc chờ kết quả, gửi ngay.
                    sendLatestFrame();
                    const inferMs = Number.isFinite(m.inferMs) ? m.inferMs : 0;
                    if (warmupLeft > 0) {
                        warmupLeft--;
                    } else {
                        inferSamples.push(inferMs);
                        if (inferSamples.length > 8) inferSamples.shift();
                        avgInferMs = calcMedian(inferSamples);
                    }
                    if (typeof onResult === 'function') {
                        onResult({
                            multiHandLandmarks: m.lm ? [m.lm] : [],
                            image: video,
                            ts: m.ts,
                            inferMs: inferMs,
                            avgInferMs: avgInferMs,
                            interval: currentInterval
                        });
                    }
                }
            };

            worker.onerror = (err) => {
                if (!workerReady) {
                    clearTimeout(timer);
                    try { worker.terminate(); } catch (_) {}
                    reject(new Error(String((err && err.message) || err || 'Worker script error')));
                }
            };

            worker.postMessage({
                type: 'init',
                wasmUrl: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
                modelUrl: HAND_MODEL_URL
            });
        });

    }

    try {
        await initializeWorker('js/hand-worker.js?v=cam3', { type: 'module' });
    } catch (err) {
        const message = String((err && err.message) || err);
        if (!/importScripts|module scripts|ES module/i.test(message)) throw err;
        console.warn('[HandTracker] module worker thất bại, thử classic:', err);
        if (typeof options.onFallback === 'function') options.onFallback(`worker module: ${message}`);
        // Chỉ thử một biến thể classic đã xác minh từ gói 0.10.14.
        await initializeWorker('js/hand-worker-classic.js?v=cam3');
    }

    window.addEventListener('pagehide', () => {
        try { worker.terminate(); } catch (_) {}
    }, { once: true });

    function scheduleNext() {
        if (!running) return;
        if (hasRvfc) {
            rvfcId = video.requestVideoFrameCallback(step);
        } else {
            rafId = requestAnimationFrame(step);
        }
    }

    function step() {
        if (!running) return;
        sendLatestFrame();
        scheduleNext();
    }

    async function sendLatestFrame() {
        if (!running) return;
        const now = performance.now();
        const rate = Math.max(1, getRateHz());
        currentInterval = 1000 / rate;
        if (!workerBusy && video && video.readyState >= 2 && video.currentTime !== lastVideoTime && (now - lastSend >= currentInterval)) {
            workerBusy = true;
            lastSend = now;
            lastVideoTime = video.currentTime;
            const session = generation;
            try {
                const image = options.onCapture?.(now) ?? video;
                const bitmap = await createImageBitmap(image, {
                    resizeWidth: HAND_INPUT_W,
                    resizeHeight: HAND_INPUT_H,
                    resizeQuality: 'low'
                });
                if (!running || session !== generation) {
                    bitmap.close();
                    return;
                }
                if (typeof onSend === 'function') onSend(now);
                worker.postMessage({ type: 'frame', bitmap: bitmap, ts: now }, [bitmap]);
            } catch (err) {
                if (session === generation) workerBusy = false;
            }
        }
    }

    async function start() {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: {
                width: { ideal: 320 },
                height: { ideal: 240 },
                facingMode: 'user',
                frameRate: { ideal: 30 }
            },
            audio: false
        });
        video.srcObject = stream;
        video.muted = true;
        video.playsInline = true;
        await video.play();
        running = true;
        workerBusy = false;
        lastSend = -Infinity;
        lastVideoTime = -1;
        scheduleNext();
    }

    function stop() {
        generation++;
        running = false;
        workerBusy = false;
        if (rvfcId !== null && video && typeof video.cancelVideoFrameCallback === 'function') {
            try { video.cancelVideoFrameCallback(rvfcId); } catch (_) {}
            rvfcId = null;
        }
        if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
        if (video && video.srcObject) {
            const s = video.srcObject;
            if (typeof s.getTracks === 'function') {
                s.getTracks().forEach(t => t.stop());
            }
            video.srcObject = null;
        }
    }

    function getInfo() {
        return {
            mode: 'worker',
            delegate: 'GPU',
            avgInferMs: avgInferMs,
            interval: currentInterval,
            version: HAND_LANDMARKER_VERSION
        };
    }

    return { start, stop, getInfo };
}

