function updatePointScale() {
    const ps = (RENDER_PR / (window.devicePixelRatio || 1)) * Math.max(0.35, treeContainer.scale.x);
    particleMaterial.uniforms.uPointScale.value = ps;
    starParticleMaterial.uniforms.uPointScale.value = ps;
}

function animate() {
    requestAnimationFrame(animate);
    const animStartNow = performance.now();
    const delta = Math.min(clock.getDelta(), 0.1);
    // Cập nhật cây độc lập với tốc độ hiển thị ảnh đã nhận diện.
    updateHandFrame(animStartNow);
    const pointerLiveNow = isPointerLive(animStartNow);

    let currentRotSpeedDeg = 0;

    if (USE_GIFTS) {
        // Dừng cây khi thiệp mở hoặc con trỏ LIVE đang ở gần hộp phía trước (chuột đỗ > 1.2s KHÔNG khóa tay)
        let shouldPauseSpin = false;
        let pauseReasonIsPointerOrModal = false;
        if (giftModalActive) {
            shouldPauseSpin = true;
            pauseReasonIsPointerOrModal = true;
        } else if (PAUSE_ON_HOVER && pointerLiveNow) {
            if (hoveredGiftId !== null) {
                shouldPauseSpin = true;
                pauseReasonIsPointerOrModal = true;
            } else {
                for (let i = 0; i < gifts.length; i++) {
                    const g = gifts[i];
                    if (g.opacityFactor >= 0.35) {
                        const dist = Math.hypot(pointerState.x - g.screenPx.x, pointerState.y - g.screenPx.y);
                        if (dist <= g.selectRadius * 1.8) {
                            shouldPauseSpin = true;
                            pauseReasonIsPointerOrModal = true;
                            break;
                        }
                    }
                }
            }
        }

        // Khi điều kiện đúng: giftSpinMult giảm mượt về 0 trong 0.2 giây; khi sai: tăng mượt về 1 trong 0.5 giây
        if (PAUSE_ON_HOVER) {
            const targetSpin = shouldPauseSpin ? 0.0 : 1.0;
            const spinDuration = shouldPauseSpin ? 0.2 : 0.5;
            giftSpinMult += (targetSpin - giftSpinMult) * Math.min(1.0, delta / spinDuration);
        } else {
            giftSpinMult = giftModalActive ? 0.0 : 1.0;
        }

        // isZoomFrozen CHỈ bật khi giftSpinMult < 0.05 VÀ lý do dừng là con trỏ live hoặc thiệp đang mở
        if (giftSpinMult < 0.05 && pauseReasonIsPointerOrModal) {
            isZoomFrozen = true;
        } else if (giftSpinMult > 0.3 || !pauseReasonIsPointerOrModal) {
            isZoomFrozen = false;
        }

        // (a) Tự xoay nhân giftSpinMult (làm mượt theo thời gian)
        const autoRotDelta = 0.09 * delta * giftSpinMult;
        treeContainer.rotation.y += autoRotDelta;

        // (b) Quay theo tay nhân giftSpinMult (làm mượt theo thời gian)
        let handRotDelta = 0;
        if (!giftModalActive) {
            handRotDelta = targetRotY * 2.4 * delta * giftSpinMult;
            treeContainer.rotation.y += handRotDelta;
            treeContainer.rotation.x += (targetRotX - treeContainer.rotation.x) * (1 - Math.exp(-delta / (isHandVisible ? 0.032 : SMOOTH_TAU_ROT)));

            // Tự động đưa targetScale về 1.0 khi không thấy tay liên tục > SCALE_RESET_DELAY (1.5s)
            if (!isZoomFrozen && noHandStartTime !== null && (performance.now() - noHandStartTime) >= SCALE_RESET_DELAY * 1000) {
                const resetAlpha = 1 - Math.exp(-delta / SCALE_RESET_TAU);
                targetScale += (1.0 - targetScale) * resetAlpha;
                if (Math.abs(1.0 - targetScale) < 0.001) targetScale = 1.0;
            }

            // (c) Zoom mượt về targetScale theo thời gian
            currentScale += (targetScale - currentScale) * (1 - Math.exp(-delta / (isHandVisible ? 0.022 : SMOOTH_TAU_SCALE)));
            treeContainer.scale.set(currentScale, currentScale, currentScale);
        }

        // Tính tốc độ quay hiện tại (độ/giây) cho chẩn đoán H
        currentRotSpeedDeg = (Math.abs(autoRotDelta + handRotDelta) / Math.max(0.0001, delta)) * (180 / Math.PI);

        // Cập nhật hệ thống quà, quầng sáng và hạt lấp lánh
        updateHover(delta);
        updateGiftSparks(delta);
    } else {
        treeContainer.rotation.y += 0.09 * delta;
        currentScale += (targetScale - currentScale) * (1 - Math.exp(-delta / (isHandVisible ? 0.022 : SMOOTH_TAU_SCALE)));
        treeContainer.scale.set(currentScale, currentScale, currentScale);
        treeContainer.rotation.x += (targetRotX - treeContainer.rotation.x) * (1 - Math.exp(-delta / (isHandVisible ? 0.032 : SMOOTH_TAU_ROT)));
        treeContainer.rotation.y += targetRotY * 2.4 * delta;
    }

    // Cập nhật kích thước hạt theo zoom và pixel ratio (chống cháy trắng khi thu nhỏ)
    updatePointScale();

    animateSnow();
    animateSanta(delta);
    animateTreeStar(delta); // Cập nhật hoạt ảnh ngôi sao đỉnh cây
    if (previewZoom) {
        const zoomText = "Zoom: " + currentScale.toFixed(2);
        if (zoomText !== lastPreviewZoomText) {
            previewZoom.innerText = zoomText;
            lastPreviewZoomText = zoomText;
        }
    }

    const preRenderNow = performance.now();
    updateDebugPanel(preRenderNow);
    const jsElapsed = preRenderNow - animStartNow;
    renderer.render(scene, camera);
    const postRenderNow = performance.now();
    const renderElapsed = postRenderNow - preRenderNow;

    // VIỆC 1: Vẽ canvas chẩn đoán vùng chọn hộp quà (Phím H)
    if (USE_GIFTS) {
        renderDiagnosticOverlay(delta, currentRotSpeedDeg);
    }

    // Bảng đo hiệu năng (Phím P): chỉ tính và cập nhật DOM 4 lần/giây khi đang bật
    if (isPerfVisible && perfBody) {
        if (lastFrameTimestamp > 0) {
            frameTimesWindow.push(animStartNow - lastFrameTimestamp);
        }
        lastFrameTimestamp = animStartNow;
        jsTimeSum += jsElapsed;
        renderTimeSum += renderElapsed;
        perfFrameCount++;

        if (postRenderNow - lastPerfUpdate >= 250) {
            let avgFt = 0, maxFt = 0;
            if (frameTimesWindow.length > 0) {
                let sum = 0;
                for (let i = 0; i < frameTimesWindow.length; i++) {
                    const ft = frameTimesWindow[i];
                    sum += ft;
                    if (ft > maxFt) maxFt = ft;
                }
                avgFt = sum / frameTimesWindow.length;
            }
            const avgJs = perfFrameCount > 0 ? (jsTimeSum / perfFrameCount) : 0;
            const avgRen = perfFrameCount > 0 ? (renderTimeSum / perfFrameCount) : 0;
            const avgInfer = handInferCount > 0 ? (handInferMsSum / handInferCount) : 0;

            // Lọc mốc kết quả tay trong 1 giây gần nhất để tính Hz
            const cutoff = postRenderNow - 1000;
            while (handResultTimestamps.length > 0 && handResultTimestamps[0] < cutoff) {
                handResultTimestamps.shift();
            }
            while (handSendTimestamps.length > 0 && handSendTimestamps[0] < cutoff) {
                handSendTimestamps.shift();
            }
            const handHz = handResultTimestamps.length;
            const handSendHz = handSendTimestamps.length;
            const sampleAge = (lastHandSampleTime !== null) ? Math.round(postRenderNow - lastHandSampleTime) : -1;
            const infoR = renderer.info.render;
            const infoM = renderer.info.memory;
            const handLine = (activeHandMode === 'worker')
                ? `Tay: worker GPU | infer tb: ${lastHandAvgInferMs.toFixed(1)} ms | gui: ${handSendHz} Hz | nhan: ${handHz} Hz | tuoi: ${sampleAge >= 0 ? sampleAge + ' ms' : 'n/a'}`
                : `Tay: ${handModeLabel} | interval: ${Math.round(lastHandIntervalMs)}ms | infer tb: ${lastHandAvgInferMs.toFixed(1)}ms | rate: ${HAND_RATE_HZ}Hz`;
            const fbText = fallbackLog.length > 0 ? fallbackLog.join(' -> ') : 'none';

            perfBody.textContent =
                `GPU: ${gpuNameShort}\n` +
                `Ve bang: ${isSoftwareRender ? 'CPU (phan mem)' : 'GPU that'}\n` +
                `params: ${activeUrlParamsText}\n` +
                `FPS: ${currentFps} | ft avg: ${avgFt.toFixed(1)}ms max: ${maxFt.toFixed(1)}ms\n` +
                `JS (no render): ${avgJs.toFixed(2)}ms | render CPU: ${avgRen.toFixed(2)}ms\n` +
                `calls: ${infoR.calls} | pts: ${infoR.points} | tri: ${infoR.triangles} | tex: ${infoM.textures}\n` +
                `${handLine}\n` +
                `Preview: ${overlayVisible ? "dong bo" : "video live"} | loc: ${USE_ONE_EURO ? 'OneEuro' : 'EMA'}\n` +
                `Input: ${HAND_INPUT_W}x${HAND_INPUT_H}\n` +
                `Relief: ${reliefInferMs === null ? 'chua' : 'da ap dung (infer ' + reliefInferMs.toFixed(1) + ' ms)'}\n` +
                `Fallback: ${fbText}\n` +
                `hand infer: ${avgInfer.toFixed(1)}ms | nhan: ${handHz}Hz | age: ${sampleAge >= 0 ? sampleAge + 'ms' : 'n/a'}\n` +
                `thay tay: ${isHandVisible ? 'CO' : 'KHONG'} | ptrLive: ${pointerLiveNow ? 'CO' : 'KHONG'}\n` +
                `spinMult: ${giftSpinMult.toFixed(2)} | zoomFrozen: ${isZoomFrozen ? 'CO' : 'KHONG'}\n` +
                `quality: ${qualityLevel} | hat: ${activeTreeParticleCount}`;

            // Giữ cửa sổ frame time ~1 giây (giới hạn 120 mẫu)
            if (frameTimesWindow.length > 120) {
                frameTimesWindow = frameTimesWindow.slice(frameTimesWindow.length - 60);
            }
            jsTimeSum = 0;
            renderTimeSum = 0;
            perfFrameCount = 0;
            handInferMsSum = 0;
            handInferCount = 0;
            lastPerfUpdate = postRenderNow;
        }
    } else {
        lastFrameTimestamp = 0;
    }
}

// Chạy fitFrame() khởi tạo kích thước khung hình
if (USE_GIFTS) {
    fitFrame();
}

animate();

function resizeScene() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(RENDER_PR);
    if (USE_GIFTS) {
        fitFrame();
        const diagCanvas = document.getElementById('diag-canvas');
        if (diagCanvas) {
            diagCanvas.width = window.innerWidth;
            diagCanvas.height = window.innerHeight;
        }
    }
    updateSantaSize();
    updatePointScale();
}
window.addEventListener('resize', resizeScene);

// Khởi động nhận diện tay sau khi toàn bộ các module đã nạp
if (!isHandsDisabledByUrl) {
    bootstrapHandTracking();
}
