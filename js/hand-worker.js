// Web Worker nhận diện bàn tay bằng @mediapipe/tasks-vision HandLandmarker (phiên bản ghim 0.10.14)
import { HandLandmarker, FilesetResolver } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';

let landmarker = null;

self.onmessage = async (e) => {
    const m = e.data;
    if (!m) return;

    if (m.type === 'init') {
        try {
            const fileset = await FilesetResolver.forVisionTasks(m.wasmUrl);
            landmarker = await HandLandmarker.createFromOptions(fileset, {
                baseOptions: {
                    modelAssetPath: m.modelUrl,
                    delegate: 'GPU'
                },
                runningMode: 'VIDEO',
                numHands: 1,
                minHandDetectionConfidence: 0.5,
                minHandPresenceConfidence: 0.5,
                minTrackingConfidence: 0.5
            });
            self.postMessage({ type: 'ready' });
        } catch (err) {
            self.postMessage({
                type: 'error',
                message: String((err && err.message) || err)
            });
        }
    } else if (m.type === 'frame') {
        const t0 = performance.now();
        let lm = null;
        try {
            if (landmarker) {
                const r = landmarker.detectForVideo(m.bitmap, m.ts);
                if (r && r.landmarks && r.landmarks.length > 0) {
                    lm = r.landmarks[0].map((p) => ({ x: p.x, y: p.y, z: p.z }));
                }
            }
        } catch (err) {
            // Bỏ qua lỗi từng khung hình để worker tiếp tục nhận khung tiếp theo
        }
        if (m.bitmap && typeof m.bitmap.close === 'function') {
            m.bitmap.close();
        }
        self.postMessage({
            type: 'result',
            lm: lm,
            inferMs: performance.now() - t0,
            ts: m.ts
        });
    }
};

