file_path = r"d:\laragon\www\christmas\caythongv2.html"
with open(file_path, "r", encoding="utf-8") as f:
    content = f.read()

target_loader = """        // PHẦN B: Tải ảnh PNG Santa chất lượng cao (santa_sleigh.png)
        if (USE_PNG_SLEIGH) {
            const sleighImg = new Image();
            sleighImg.crossOrigin = 'anonymous';
            sleighImg.onload = function () {
                const w = sleighImg.naturalWidth || sleighImg.width;
                const h = sleighImg.naturalHeight || sleighImg.height;
                if (!w || !h) return;

                santaAspect = w / h; // Cập nhật tỉ lệ thực tế từ ảnh

                // 1. Texture xuôi (Right - đầu tuần lộc hướng phải)
                const maxAniso = renderer.capabilities ? renderer.capabilities.getMaxAnisotropy() : 8;
                pngSleighTexRight = new THREE.Texture(sleighImg);
                pngSleighTexRight.minFilter = THREE.LinearFilter;
                pngSleighTexRight.generateMipmaps = false;
                pngSleighTexRight.anisotropy = maxAniso;
                if (renderer.outputEncoding) {
                    pngSleighTexRight.encoding = renderer.outputEncoding;
                }
                pngSleighTexRight.needsUpdate = true;

                // 2. Texture lật gương ngang bằng Canvas 2D (Left - dùng khi bay phải -> trái)
                const flipCanvas = document.createElement('canvas');
                flipCanvas.width = w;
                flipCanvas.height = h;
                const fctx = flipCanvas.getContext('2d');
                fctx.translate(w, 0);
                fctx.scale(-1, 1);
                fctx.drawImage(sleighImg, 0, 0);

                pngSleighTexLeft = new THREE.CanvasTexture(flipCanvas);
                pngSleighTexLeft.minFilter = THREE.LinearFilter;
                pngSleighTexLeft.generateMipmaps = false;
                pngSleighTexLeft.anisotropy = maxAniso;
                if (renderer.outputEncoding) {
                    pngSleighTexLeft.encoding = renderer.outputEncoding;
                }
                pngSleighTexLeft.needsUpdate = true;

                isPngLoaded = true;

                // Cập nhật lại material và kích thước theo ảnh PNG
                santaMaterial.map = (santaDirection === 1) ? pngSleighTexRight : pngSleighTexLeft;
                santaMaterial.needsUpdate = true;
                updateSantaSize();
                console.log("🎅 Đã tải thành công ảnh Santa PNG:", w, "x", h, "Aspect:", santaAspect.toFixed(2));
            };
            sleighImg.onerror = function (err) {
                console.warn("⚠️ Không thể tải santa_sleigh.png, tự động dùng bộ texture canvas dự phòng:", err);
                isPngLoaded = false;
            };
            sleighImg.src = 'santa_sleigh.png';
        }"""

replacement_loader = """        // PHẦN B: Tải ảnh PNG Santa chất lượng cao bằng THREE.TextureLoader (tương thích cả HTTP localhost và file://)
        if (USE_PNG_SLEIGH) {
            const pngLoader = new THREE.TextureLoader();
            pngLoader.load(
                'santa_sleigh.png',
                function (loadedTex) {
                    const img = loadedTex.image;
                    const w = img.naturalWidth || img.width;
                    const h = img.naturalHeight || img.height;
                    if (!w || !h) return;

                    santaAspect = w / h; // Cập nhật tỉ lệ thực tế từ ảnh (1440/523 ~ 2.75)
                    const maxAniso = renderer.capabilities ? renderer.capabilities.getMaxAnisotropy() : 8;

                    // 1. Texture xuôi (Right - đầu tuần lộc hướng phải)
                    pngSleighTexRight = loadedTex;
                    pngSleighTexRight.minFilter = THREE.LinearFilter;
                    pngSleighTexRight.generateMipmaps = false;
                    pngSleighTexRight.anisotropy = maxAniso;
                    if (renderer.outputEncoding) {
                        pngSleighTexRight.encoding = renderer.outputEncoding;
                    }
                    pngSleighTexRight.needsUpdate = true;

                    // 2. Texture lật gương ngang bằng Canvas 2D (Left - dùng khi bay phải -> trái)
                    const flipCanvas = document.createElement('canvas');
                    flipCanvas.width = w;
                    flipCanvas.height = h;
                    const fctx = flipCanvas.getContext('2d');
                    fctx.translate(w, 0);
                    fctx.scale(-1, 1);
                    fctx.drawImage(img, 0, 0);

                    pngSleighTexLeft = new THREE.CanvasTexture(flipCanvas);
                    pngSleighTexLeft.minFilter = THREE.LinearFilter;
                    pngSleighTexLeft.generateMipmaps = false;
                    pngSleighTexLeft.anisotropy = maxAniso;
                    if (renderer.outputEncoding) {
                        pngSleighTexLeft.encoding = renderer.outputEncoding;
                    }
                    pngSleighTexLeft.needsUpdate = true;

                    isPngLoaded = true;

                    // Cập nhật ngay texture và kích thước cho sprite xe Santa
                    santaMaterial.map = (santaDirection === 1) ? pngSleighTexRight : pngSleighTexLeft;
                    santaMaterial.needsUpdate = true;
                    updateSantaSize();
                    console.log("🎅 Đã tải thành công ảnh Santa PNG:", w, "x", h, "Aspect:", santaAspect.toFixed(2));
                },
                undefined,
                function (err) {
                    console.warn("⚠️ Không thể tải santa_sleigh.png, tự động dùng bộ texture canvas dự phòng:", err);
                    isPngLoaded = false;
                }
            );
        }"""

assert target_loader in content, "target_loader not found"
content = content.replace(target_loader, replacement_loader, 1)

with open(file_path, "w", encoding="utf-8") as f:
    f.write(content)

print("Updated texture loading to use THREE.TextureLoader directly!")
