// Chừa chỗ cho cây trên màn hình nhỏ. Chạm tiêu đề để xem hướng dẫn.
if (window.matchMedia('(max-width: 1024px), (max-height: 600px)').matches) {
    document.getElementById('gesture-guide').open = false;
}

// Chỉ tạo bảng chẩn đoán khi chạy local hoặc có ?debug=1.
if (DEBUG_ENABLED) {
    document.body.insertAdjacentHTML('beforeend', `
    <canvas id="diag-canvas" style="position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; pointer-events: none; z-index: 15000; display: none;"></canvas>
    <!-- Bảng Debug thông số Santa (Phần D: Phím D để bật/tắt) -->
    <div id="debug-panel">
        <div class="debug-title">🛠️ SANTA DEBUG (Phím D)</div>
        <div>FPS: <span id="dbg-fps" class="val">60</span></div>
        <div>Chất lượng: <span id="dbg-quality" class="val">high</span></div>
        <div>Hạt cây thông: <span id="dbg-tree-particles" class="val">120000</span></div>
        <div>Trạng thái: <span id="dbg-state" class="val">waiting</span></div>
        <div>Hướng bay: <span id="dbg-dir" class="val">Trái ➔ Phải</span></div>
        <div>Tiến độ bay: <span id="dbg-prog" class="val">0%</span></div>
        <div>Quà hoạt động: <span id="dbg-gifts" class="val">0 / 15</span></div>
        <div>Hạt hoạt động: <span id="dbg-particles" class="val">0 / 300</span></div>
        <div>Nguồn texture: <span id="dbg-source" class="val">PNG (santa_sleigh.png)</span></div>
        <div>Số quà: <span id="dbg-gift-count" class="val">8</span></div>
        <div>Quà hover: <span id="dbg-gift-hover" class="val">none</span></div>
        <div>Trạng thái thiệp: <span id="dbg-modal-state" class="val">idle</span></div>

    </div>

    <!-- Bảng đo hiệu năng (Phím P: bật/tắt, mặc định TẮT) -->
    <div id="perf-panel"><div class="perf-title">PERF MONITOR (PHIM P)</div><div id="perf-body"></div></div>

    `);
}

// --- 5. LOGIC ANIMATION & HAND CONTROL ---
let targetScale = 1; let currentScale = 1; let targetRotY = 0; let targetRotX = 0.1;
let noHandStartTime = null;    // Thời điểm bắt đầu mất dấu tay (performance.now())
let handLostLastTime = null;   // Thời điểm khung mất tay gần nhất (tính dt sau grace 300ms)
let isHandVisible = false;     // Có đang thấy tay hay không

// Hàm vùng chết cho xoay theo tay: deadzone(v, d) = sign(v) * max(0, |v| - d)
function deadzone(v, d) {
    return Math.sign(v) * Math.max(0, Math.abs(v) - d);
}

// Khung camera preview và các phần tử UI
const statusText = document.getElementById('statusText');
const videoElement = document.getElementsByClassName('input_video')[0];
const previewContainer = document.getElementById('preview-container');
const previewCanvas = document.getElementById('preview-canvas');
const previewCtx = previewCanvas.getContext('2d');
const previewZoom = document.getElementById('preview-zoom');
const togglePreviewBtn = document.getElementById('toggle-preview-btn');

const previewVideo = document.getElementById('preview-video');

// Dùng chung stream, để trình duyệt phát hình độc lập với nhịp nhận diện.
function syncPreviewVideo() {
    videoElement.removeEventListener('loadeddata', syncPreviewVideo);
    if (!cameraEnabled || previewContainer.classList.contains('minimized') ||
        previewContainer.hidden || previewContainer.style.display === 'none') {
        previewVideo.pause();
        previewVideo.srcObject = null;
        previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
        return;
    }
    if (!videoElement.srcObject) {
        videoElement.addEventListener('loadeddata', syncPreviewVideo, { once: true });
        return;
    }
    previewVideo.srcObject = videoElement.srcObject;
    previewVideo.play().catch(err => {
        if (err.name !== 'AbortError') console.warn('Không phát được video xem trước:', err);
    });
}

togglePreviewBtn.addEventListener('click', () => {
    previewContainer.classList.toggle('minimized');
    syncPreviewVideo();
});

// Bộ lọc EMA làm mượt tín hiệu theo thời gian (EMA_TAU)
let emaDist = null;
let emaPalmX = null;
let emaPalmY = null;
let lastResultTime = null;

// Đồng hồ tính delta time
const clock = new THREE.Clock();

// PHẦN D: Công cụ kiểm tra (Phím S: gọi Santa, Phím D: bảng Debug)
let isDebugVisible = false;
let lastFpsUpdate = 0;
let frameCount = 0;
let currentFps = 60;

// --- CHẤT LƯỢNG CHỌN MỘT LẦN (QUALITY_AUTO hoặc tham số URL ?q=high|medium|low) ---
let qualityLevel = 'high';
let activeTreeParticleCount = 120000;
let qualityDecided = false;
let qualityMeasureStart = performance.now();
let qualityFpsSamples = [];
let lastQualitySampleTime = 0;
let qualityFrameCount = 0;

function applyQualityLevel(level) {
    const safeLevel = QUALITY_MAP[level] ? level : 'high';
    qualityLevel = safeLevel;
    activeTreeParticleCount = QUALITY_MAP[safeLevel];
    treeParticles.geometry.setDrawRange(0, activeTreeParticleCount);
    qualityDecided = true;
}

const toastEl = document.getElementById('app-toast');
const toastTextEl = document.getElementById('app-toast-text');
const toastCloseBtn = document.getElementById('app-toast-close');
let toastTimer = null;
let hasShownSlowHandToast = false;
let handInferWindow = []; // Lưu mẫu { t, ms } trong 3 giây gần nhất

function hideToast() {
    if (toastTimer) {
        clearTimeout(toastTimer);
        toastTimer = null;
    }
    if (toastEl) toastEl.classList.remove('show');
}
function showToast(msg, durationMs = 12000) {
    if (!toastEl || !toastTextEl) return;
    if (msg === SLOW_HAND_MSG && matchMedia('(max-width: 1100px), (max-height: 500px)').matches) {
        msg = 'Cử chỉ hơi trễ. Bấm 📷 để dùng cảm ứng.';
        durationMs = 5000;
    }
    toastTextEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, durationMs);
}
if (toastCloseBtn) {
    toastCloseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        hideToast();
    });
}

// Kiểm tra tham số URL ?q=high|medium|low và phát hiện vẽ bằng CPU
const qOverride = getParam('q');
if (qOverride && QUALITY_MAP[qOverride.toLowerCase()]) {
    applyQualityLevel(qOverride.toLowerCase());
} else if (isSoftwareRender) {
    applyQualityLevel('low');
    HAND_RATE_HZ = 10;
    showToast(SOFTWARE_RENDER_MSG, 12000);
} else if (!QUALITY_AUTO) {
    applyQualityLevel('high');
}
// Nếu có cả ?q=... lẫn isSoftwareRender thì vẫn hạ HAND_RATE_HZ và cảnh báo
if (isSoftwareRender && qOverride && QUALITY_MAP[qOverride.toLowerCase()]) {
    HAND_RATE_HZ = 10;
    showToast(SOFTWARE_RENDER_MSG, 12000);
}

// Biến bảng đo hiệu năng (Phím P, mặc định TẮT)
let isPerfVisible = false;
const perfPanel = document.getElementById('perf-panel');
const perfBody = document.getElementById('perf-body');
let lastPerfUpdate = 0;
let lastFrameTimestamp = 0;
let frameTimesWindow = [];
let jsTimeSum = 0;
let renderTimeSum = 0;
let perfFrameCount = 0;
let handInferMsSum = 0;
let handInferCount = 0;
let handResultTimestamps = [];

const debugPanel = document.getElementById('debug-panel');
const dbgFps = document.getElementById('dbg-fps');
const dbgQuality = document.getElementById('dbg-quality');
const dbgTreeParticles = document.getElementById('dbg-tree-particles');
const dbgState = document.getElementById('dbg-state');
const dbgDir = document.getElementById('dbg-dir');
const dbgProg = document.getElementById('dbg-prog');
const dbgGifts = document.getElementById('dbg-gifts');
const dbgParticles = document.getElementById('dbg-particles');
const dbgSource = document.getElementById('dbg-source');
let lastPreviewZoomText = '';

// Ẩn hướng dẫn debug trên bản chạy thật.
if (!DEBUG_ENABLED) {
    const dbgHintEl = document.getElementById('debug-instruction-line');
    if (dbgHintEl) dbgHintEl.style.display = 'none';
}

window.addEventListener('keydown', (e) => {
    // Không kích hoạt khi đang gõ text trong input nếu có
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    if (e.key === 'Escape' || e.key === 'Esc') {
        if (giftModalActive) {
            closeGift();
        }
        return;
    }
    if (!DEBUG_ENABLED) return;

    if (e.key === 's' || e.key === 'S') {
        triggerSantaFlight();
    } else if (e.key === 'd' || e.key === 'D') {
        isDebugVisible = !isDebugVisible;
        if (debugPanel) {
            debugPanel.style.display = isDebugVisible ? 'block' : 'none';
        }
    } else if (e.key === 'p' || e.key === 'P') {
        isPerfVisible = !isPerfVisible;
        if (perfPanel) {
            perfPanel.style.display = isPerfVisible ? 'block' : 'none';
        }
        if (isPerfVisible && isSoftwareRender) {
            showToast(SOFTWARE_RENDER_MSG, 12000);
        }
    } else if (e.key === 'h' || e.key === 'H') {
        // VIỆC 1: Phím H bật/tắt canvas chẩn đoán vùng chọn hộp quà
        isDiagEnabled = !isDiagEnabled;
        const diagCanvas = document.getElementById('diag-canvas');
        if (diagCanvas) {
            diagCanvas.style.display = isDiagEnabled ? 'block' : 'none';
        }
    }
});

function updateDebugPanel(now) {
    frameCount++;
    if (now - lastFpsUpdate >= 500) {
        currentFps = Math.round((frameCount * 1000) / (now - lastFpsUpdate));
        frameCount = 0;
        lastFpsUpdate = now;
    }

    // Đo chất lượng MỘT LẦN: bắt đầu ở giây thứ 4, đo trong 3 giây (4s..7s), lấy FPS trung vị
    if (!qualityDecided) {
        const elapsedMs = now - qualityMeasureStart;
        if (elapsedMs >= 4000 && elapsedMs < 7000) {
            qualityFrameCount++;
            if (lastQualitySampleTime === 0) lastQualitySampleTime = now;
            if (now - lastQualitySampleTime >= 250) {
                const sampleFps = (qualityFrameCount * 1000) / (now - lastQualitySampleTime);
                qualityFpsSamples.push(sampleFps);
                qualityFrameCount = 0;
                lastQualitySampleTime = now;
            }
        } else if (elapsedMs >= 7000) {
            if (qualityFpsSamples.length > 0) {
                qualityFpsSamples.sort((a, b) => a - b);
                const mid = Math.floor(qualityFpsSamples.length / 2);
                const medianFps = (qualityFpsSamples.length % 2 === 0)
                    ? (qualityFpsSamples[mid - 1] + qualityFpsSamples[mid]) * 0.5
                    : qualityFpsSamples[mid];
                if (medianFps >= 45) applyQualityLevel('high');
                else if (medianFps >= 30) applyQualityLevel('medium');
                else applyQualityLevel('low');
            } else {
                applyQualityLevel(currentFps >= 45 ? 'high' : (currentFps >= 30 ? 'medium' : 'low'));
            }
        }
    }

    if (!isDebugVisible || !debugPanel) return;

    dbgFps.innerText = currentFps;
    if (dbgQuality) dbgQuality.innerText = qualityLevel;
    if (dbgTreeParticles) dbgTreeParticles.innerText = activeTreeParticleCount;
    dbgState.innerText = santaState;
    dbgDir.innerText = (santaDirection === 1) ? "Trái ➔ Phải" : "Phải ➔ Trái";

    let prog = 0;
    if (santaState === 'flying') {
        prog = Math.min(100, Math.round((flightTime / FLIGHT_DURATION) * 100));
    }
    dbgProg.innerText = prog + "%";

    let activeGifts = 0;
    for (let i = 0; i < MAX_GIFTS; i++) {
        if (giftPool[i].active) activeGifts++;
    }
    dbgGifts.innerText = activeGifts + " / " + MAX_GIFTS;

    let activeParticles = 0;
    for (let i = 0; i < TRAIL_COUNT; i++) {
        if (trailParticles[i].active) activeParticles++;
    }
    dbgParticles.innerText = activeParticles + " / " + TRAIL_COUNT;

    if (isPngLoaded && USE_PNG_SLEIGH) {
        dbgSource.innerText = "PNG (santa_sleigh.png)";
        dbgSource.style.color = "#00ff88";
    } else {
        dbgSource.innerText = "Canvas 2D (Dự phòng)";
        dbgSource.style.color = "#ffd166";
    }

    if (USE_GIFTS) {
        const dbgGiftCount = document.getElementById('dbg-gift-count');
        const dbgGiftHover = document.getElementById('dbg-gift-hover');
        const dbgModalState = document.getElementById('dbg-modal-state');
        if (dbgGiftCount) dbgGiftCount.innerText = gifts.length;
        if (dbgGiftHover) dbgGiftHover.innerText = (hoveredGiftId !== null) ? `${hoveredGiftId} (${GIFTS[hoveredGiftId - 1].nhanVat})` : 'none';
        if (dbgModalState) dbgModalState.innerText = modalState;
    }
}

