file_path = r"d:\laragon\www\christmas\caythongv2.html"
with open(file_path, "r", encoding="utf-8") as f:
    content = f.read()

target_block = """        // Đồng hồ tính delta time
        const clock = new THREE.Clock();

        function animate() {
            requestAnimationFrame(animate);
            const delta = Math.min(clock.getDelta(), 0.1);

            treeContainer.rotation.y += 0.0015;
            currentScale += (targetScale - currentScale) * 0.1;
            treeContainer.scale.set(currentScale, currentScale, currentScale);
            treeContainer.rotation.x += (targetRotX - treeContainer.rotation.x) * 0.08;
            treeContainer.rotation.y += (targetRotY * 0.04);
            animateSnow();
            animateSanta(delta);
            if (previewZoom) {
                previewZoom.innerText = "Zoom: " + currentScale.toFixed(2);
            }
            renderer.render(scene, camera);
        }
        animate();
        window.addEventListener('resize', () => {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
            updateSantaSize();
        });"""

replacement_block = """        // Đồng hồ tính delta time
        const clock = new THREE.Clock();

        // PHẦN D: Công cụ kiểm tra (Phím S: gọi Santa, Phím D: bảng Debug)
        let isDebugVisible = false;
        let lastFpsUpdate = 0;
        let frameCount = 0;
        let currentFps = 60;

        const debugPanel = document.getElementById('debug-panel');
        const dbgFps = document.getElementById('dbg-fps');
        const dbgState = document.getElementById('dbg-state');
        const dbgDir = document.getElementById('dbg-dir');
        const dbgProg = document.getElementById('dbg-prog');
        const dbgGifts = document.getElementById('dbg-gifts');
        const dbgParticles = document.getElementById('dbg-particles');
        const dbgSource = document.getElementById('dbg-source');

        window.addEventListener('keydown', (e) => {
            // Không kích hoạt khi đang gõ text trong input nếu có
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

            if (e.key === 's' || e.key === 'S') {
                triggerSantaFlight();
            } else if (e.key === 'd' || e.key === 'D') {
                isDebugVisible = !isDebugVisible;
                if (debugPanel) {
                    debugPanel.style.display = isDebugVisible ? 'block' : 'none';
                }
            }
        });

        // Thông báo trong console theo yêu cầu
        console.log("%c🎅 SANTA CONTROLS: Phím S: gọi Santa bay ngay | Phím D: bật/tắt bảng Debug", "color: #ffd166; font-size: 13px; font-weight: bold; background: #001a10; padding: 4px 8px; border-radius: 4px; border: 1px solid #00ff88;");

        function updateDebugPanel(now) {
            frameCount++;
            if (now - lastFpsUpdate >= 500) {
                currentFps = Math.round((frameCount * 1000) / (now - lastFpsUpdate));
                frameCount = 0;
                lastFpsUpdate = now;
            }

            if (!isDebugVisible || !debugPanel) return;

            dbgFps.innerText = currentFps;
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
        }

        function animate() {
            requestAnimationFrame(animate);
            const delta = Math.min(clock.getDelta(), 0.1);

            treeContainer.rotation.y += 0.0015;
            currentScale += (targetScale - currentScale) * 0.1;
            treeContainer.scale.set(currentScale, currentScale, currentScale);
            treeContainer.rotation.x += (targetRotX - treeContainer.rotation.x) * 0.08;
            treeContainer.rotation.y += (targetRotY * 0.04);
            animateSnow();
            animateSanta(delta);
            if (previewZoom) {
                previewZoom.innerText = "Zoom: " + currentScale.toFixed(2);
            }

            updateDebugPanel(performance.now());
            renderer.render(scene, camera);
        }
        animate();
        window.addEventListener('resize', () => {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
            updateSantaSize();
        });"""

assert target_block in content, "target_block not found"
content = content.replace(target_block, replacement_block, 1)

with open(file_path, "w", encoding="utf-8") as f:
    f.write(content)

print("Section 5 & Debug listeners updated successfully!")
