let hasWarnedBubbleContainer = false;
let hasWarnedNullBubbleEl = false;
let isTreeTooSmall = false; // Hysteresis: true khi scale < 0.7, false khi scale >= 0.75
function getBubbleMax() {
    return (window.innerWidth < 700) ? 2 : 3;
}

// =========================================================================
// --- 2.2. HỆ THỐNG 8 HỘP QUÀ QUANH CÂY & THIỆP CHÚC MỪNG (USE_GIFTS) ---
// =========================================================================

let modalState = 'idle'; // 'idle' | 'opening' | 'open' | 'closing'
let giftModalActive = false;
let hoveredGiftId = null;
let currentOpenGiftId = null;
let lastCloseTime = 0;       // Cooldown 600ms sau khi đóng thiệp
let openAnimTimer = null;    // Timer mở hoạt ảnh thiệp
let closeAnimTimer = null;   // Timer đóng hoạt ảnh thiệp
let safetyTimeout = null;    // Timer an toàn chống kẹt máy trạng thái

// VIỆC 1 & VIỆC 3: Biến chẩn đoán Phím H & Hệ số giảm tốc xoay cây
let isDiagEnabled = false;   // Bật/tắt công cụ chẩn đoán (Phím H, mặc định TẮT)
let giftSpinMult = 1.0;      // Hệ số tốc độ xoay (0 đến 1, mượt)
let isZoomFrozen = false;    // Đóng băng zoom khi giftSpinMult < 0.05
let lastClickMiss = null;    // Chẩn đoán click trượt: { x, y, t }

// Đối tượng pointer dùng chung cho chuột và chạm (touch)
const pointerState = {
    x: -1000,
    y: -1000,
    active: false,
    source: 'mouse',
    lastMoveTime: 0
};

// Chuột đứng yên quá POINTER_IDLE_MS thì không còn coi là live (không khóa tay)
function isPointerLive(now = performance.now()) {
    if (pointerState.source === 'touch') {
        return pointerState.active;
    }
    return pointerState.active && ((now - pointerState.lastMoveTime) < POINTER_IDLE_MS);
}

const gifts = [];
const giftClosedTextures = [];
const giftOpenTextures = [];

// Pool hạt lấp lánh khi mở hộp quà (Spark Burst)
const sparkGeo = new THREE.BufferGeometry();
const sparkPositions = new Float32Array(SPARK_COUNT * 3);
const sparkVelocities = [];
for (let i = 0; i < SPARK_COUNT; i++) {
    sparkVelocities.push(new THREE.Vector3());
}
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
const sparkMat = new THREE.PointsMaterial({
    color: 0xffea78,
    size: 1.3,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
});
const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
sparkPoints.renderOrder = 30;
treeContainer.add(sparkPoints);

let sparksActive = false;
let sparkTimer = 0;

function triggerGiftSparks(pos) {
    for (let i = 0; i < SPARK_COUNT; i++) {
        sparkPositions[i * 3] = pos.x;
        sparkPositions[i * 3 + 1] = pos.y + 1.2;
        sparkPositions[i * 3 + 2] = pos.z;

        const speed = 4.0 + Math.random() * 8.0;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI;
        sparkVelocities[i].set(
            Math.sin(phi) * Math.cos(theta) * speed,
            Math.cos(phi) * speed * 0.8 + 2.5,
            Math.sin(phi) * Math.sin(theta) * speed
        );
    }
    sparkGeo.attributes.position.needsUpdate = true;
    sparkMat.opacity = 1.0;
    sparksActive = true;
    sparkTimer = 0.9;
}

function updateGiftSparks(delta) {
    if (!sparksActive) return;
    sparkTimer -= delta;
    if (sparkTimer <= 0) {
        sparksActive = false;
        sparkMat.opacity = 0;
        return;
    }
    sparkMat.opacity = Math.max(0, sparkTimer / 0.9);
    for (let i = 0; i < SPARK_COUNT; i++) {
        sparkPositions[i * 3] += sparkVelocities[i].x * delta;
        sparkPositions[i * 3 + 1] += sparkVelocities[i].y * delta;
        sparkPositions[i * 3 + 2] += sparkVelocities[i].z * delta;
        sparkVelocities[i].y -= 9.8 * delta;
    }
    sparkGeo.attributes.position.needsUpdate = true;
}

// Hàm nội suy mượt smoothstep
function smoothstep(min, max, value) {
    const x = Math.max(0, Math.min(1, (value - min) / (max - min)));
    return x * x * (3 - 2 * x);
}

// Khởi tạo các hộp quà nếu bật USE_GIFTS
if (USE_GIFTS) {
    // 1. Đo hộp nhìn thấy từ ảnh (đọc theo kích thước thực của ảnh texture)
    const giftMetricsClosed = [];
    const giftMetricsOpen = [];

    function measureGiftTexture(image, defaultMetrics) {
        if (!image) return defaultMetrics;
        const mw = 128;
        const mh = (image.width && image.height) ? Math.max(1, Math.round(mw * image.height / image.width)) : 160;
        const mCanvas = document.createElement('canvas');
        mCanvas.width = mw;
        mCanvas.height = mh;
        const mCtx = mCanvas.getContext('2d');
        mCtx.drawImage(image, 0, 0, mw, mh);
        try {
            const imgData = mCtx.getImageData(0, 0, mw, mh);
            const data = imgData.data;
            let minX = mw, maxX = -1, minY = mh, maxY = -1;
            for (let y = 0; y < mh; y++) {
                for (let x = 0; x < mw; x++) {
                    const a = data[(y * mw + x) * 4 + 3];
                    if (a > 24) {
                        if (x < minX) minX = x;
                        if (x > maxX) maxX = x;
                        if (y < minY) minY = y;
                        if (y > maxY) maxY = y;
                    }
                }
            }
            if (maxX >= minX && maxY >= minY) {
                return {
                    bodyCx: (minX + maxX + 1) / (2 * mw),
                    bodyCy: 1.0 - ((minY + maxY + 1) / (2 * mh)), // Tính từ DƯỚI lên
                    bodyW: (maxX - minX + 1) / mw,
                    bodyH: (maxY - minY + 1) / mh
                };
            }
        } catch (e) {
            console.warn('Không đọc được pixel texture hộp quà:', e);
        }
        return defaultMetrics;
    }

    // Tải 16 textures (8 closed, 8 open) một lần duy nhất kèm đo kích thước
    const maxAniso = renderer.capabilities ? renderer.capabilities.getMaxAnisotropy() : 8;
    for (let i = 1; i <= 8; i++) {
        // Giá trị mặc định chuẩn bị sẵn (Closed: bodyCx~0.505, bodyCy~0.340, bodyW~0.715, bodyH~0.630)
        const cMetrics = { bodyCx: 0.505, bodyCy: 0.340, bodyW: 0.715, bodyH: 0.630 };
        // Open: bodyCx~0.555, bodyCy~0.444, bodyW~0.781, bodyH~0.838
        const oMetrics = { bodyCx: 0.555, bodyCy: 0.444, bodyW: 0.781, bodyH: 0.838 };
        giftMetricsClosed.push(cMetrics);
        giftMetricsOpen.push(oMetrics);

        const cTex = textureLoader.load(`assets/gift_closed_${i}.png`, (tex) => {
            const m = measureGiftTexture(tex.image, cMetrics);
            Object.assign(cMetrics, m);
            if (tex.image && tex.image.width && tex.image.height) {
                const aspect = tex.image.height / tex.image.width;
                gifts.forEach(g => {
                    if (g.cfg.hop === i) {
                        g.baseHeight = g.baseWidth * aspect;
                        g.sprite.scale.set(g.baseWidth * g.currentHoverScale, g.baseHeight * g.currentHoverScale, 1);
                        g.glowSprite.scale.set(g.baseWidth * g.currentHoverScale * 1.4, g.baseHeight * g.currentHoverScale * 1.4, 1);
                    }
                });
            }
        });
        cTex.minFilter = THREE.LinearFilter;
        cTex.generateMipmaps = false;
        cTex.anisotropy = maxAniso;
        if (renderer.outputEncoding) cTex.encoding = renderer.outputEncoding;
        giftClosedTextures.push(cTex);

        const oTex = textureLoader.load(`assets/gift_open_${i}.png`, (tex) => {
            const m = measureGiftTexture(tex.image, oMetrics);
            Object.assign(oMetrics, m);
        });
        oTex.minFilter = THREE.LinearFilter;
        oTex.generateMipmaps = false;
        oTex.anisotropy = maxAniso;
        if (renderer.outputEncoding) oTex.encoding = renderer.outputEncoding;
        giftOpenTextures.push(oTex);
    }

    // Hàm tạo quầng sáng vàng ấm chuyên dụng cho hộp quà (alpha về đúng 0 ở rìa ngoài)
    function createGiftGlowTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        grad.addColorStop(0.0, 'rgba(255, 230, 140, 1.0)');
        grad.addColorStop(0.35, 'rgba(255, 190, 70, 0.55)');
        grad.addColorStop(0.7, 'rgba(255, 140, 30, 0.15)');
        grad.addColorStop(1.0, 'rgba(255, 140, 30, 0.0)'); // Về đúng 0 ở mép
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 128);
        const texture = new THREE.CanvasTexture(canvas);
        texture.needsUpdate = true;
        return texture;
    }
    const giftGlowTexture = createGiftGlowTexture();

    GIFTS.forEach((cfg, idx) => {
        const isGround = (cfg.vitri === 'goc');
        let x, y, z, radius, angleRad, baseWidth, baseHeight;
        const phase = idx * 0.85;

        if (isGround) {
            // 'goc' (5 hộp): i = 0..4
            // góc quanh trục cây = i * 72° + 18°
            // bán kính so le: i chẵn 23, i lẻ 29
            const i = idx;
            angleRad = THREE.MathUtils.degToRad(i * 72 + 18);
            radius = (i % 2 === 0) ? 23 : 29;
            y = -20; // Đáy hộp chạm y = -20
            baseWidth = 4.8 * GIFT_SIZE_MULT;
            baseHeight = baseWidth * (640 / 512);
            x = radius * Math.sin(angleRad);
            z = radius * Math.cos(angleRad);
        } else {
            // 'treo' (3 hộp): idx = 5, 6, 7 -> i = 0, 1, 2
            // y = 9, 0, -9; góc 40°, 160°, 280°
            // bán kính = bán kính nón tại y đó + 1.2 + (GIFT_SIZE_MULT - 1) * 0.8 để giữ khoảng hở với tán cây
            const i = idx - 5;
            const ys = [9, 0, -9];
            const angles = [40, 160, 280];
            y = ys[i];
            angleRad = THREE.MathUtils.degToRad(angles[i]);
            const coneRadius = (40 - (y + 20)) * 0.45;
            radius = coneRadius + 1.2 + (GIFT_SIZE_MULT - 1) * 0.8;
            baseWidth = 3.2 * GIFT_SIZE_MULT;
            baseHeight = baseWidth * (640 / 512);
            x = radius * Math.sin(angleRad);
            z = radius * Math.cos(angleRad);
        }

        // Sprite hộp quà
        const boxMat = new THREE.SpriteMaterial({
            map: giftClosedTextures[cfg.hop - 1],
            fog: false,
            transparent: true,
            depthWrite: false
        });
        const boxSprite = new THREE.Sprite(boxMat);
        boxSprite.position.set(x, y, z);
        boxSprite.scale.set(baseWidth, baseHeight, 1);
        // Đáy hộp chạm y=-20: sprite.center = (0.5, 0); Treo cành: sprite.center = (0.5, 1)
        boxSprite.center.set(0.5, isGround ? 0.0 : 1.0);
        boxSprite.renderOrder = 22; // Cao hơn thân cây và ảnh trang trí
        treeContainer.add(boxSprite);

        // Quầng sáng Sprite radial gradient vàng ấm đặt sau hộp
        const glowMat = new THREE.SpriteMaterial({
            map: giftGlowTexture,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            opacity: 0.25
        });
        const glowSprite = new THREE.Sprite(glowMat);
        glowSprite.position.set(x, y, z);
        glowSprite.center.set(0.5, isGround ? 0.0 : 1.0);
        glowSprite.scale.set(baseWidth * 1.4, baseHeight * 1.4, 1);
        glowSprite.renderOrder = 21; // Đặt ngay sau hộp
        treeContainer.add(glowSprite);

        // Tạo sẵn phần tử DOM bong bóng gợi ý (đầy đủ và rút gọn mini)
        let bubbleEl = null;
        let bubbleInnerEl = null;
        let bubbleMiniEl = null;
        const bubbleTiltAngles = [-3, 2.5, -2, 3.5, -3.5, 2, -2.5, 3]; // Góc nghiêng nhẹ cố định theo ID

        if (USE_GIFT_BUBBLES) {
            const bubbleContainer = document.getElementById('gift-bubbles-container');
            if (bubbleContainer) {
                bubbleEl = document.createElement('div');
                bubbleEl.className = 'gift-bubble';
                bubbleEl.id = `gift-bubble-${cfg.id}`;

                bubbleInnerEl = document.createElement('div');
                bubbleInnerEl.className = 'gift-bubble-inner';
                bubbleInnerEl.innerText = cfg.loiMoi;

                const tilt = bubbleTiltAngles[(cfg.id - 1) % bubbleTiltAngles.length];
                bubbleInnerEl.style.setProperty('--tilt', `${tilt}deg`);
                bubbleInnerEl.style.setProperty('--bob-delay', `${-((cfg.id - 1) * 0.35).toFixed(2)}s`);

                bubbleEl.appendChild(bubbleInnerEl);
                bubbleContainer.appendChild(bubbleEl);

                // Tạo sẵn phần tử bong bóng rút gọn (hình tròn 30px chứa emoji 🎁)
                bubbleMiniEl = document.createElement('div');
                bubbleMiniEl.className = 'gift-bubble-mini';
                bubbleMiniEl.id = `gift-bubble-mini-${cfg.id}`;
                bubbleMiniEl.innerText = '🎁';
                bubbleContainer.appendChild(bubbleMiniEl);
            } else if (!hasWarnedBubbleContainer) {
                console.warn('[gift-bubbles] Không tìm thấy #gift-bubbles-container khi khởi tạo.');
                hasWarnedBubbleContainer = true;
            }
        }

        gifts.push({
            id: cfg.id,
            cfg: cfg,
            vitri: cfg.vitri,
            radius: radius,
            baseWidth: baseWidth,
            baseHeight: baseHeight,
            x: x,
            y: y,
            z: z,
            phase: phase,
            sprite: boxSprite,
            glowSprite: glowSprite,
            isOpen: false,
            currentHoverScale: 1.0,
            opacityFactor: 1.0,
            selectRadius: 30,
            lastHoverTime: 0, // Thời điểm gần nhất nằm trong vùng hover để ân hạn 250ms
            screenPx: new THREE.Vector2(-1000, -1000),
            bodyWpx: 60,
            bodyHpx: 60,
            bodyTopPx: -1000,
            depth: 50,
            f: 0,
            metricsClosed: giftMetricsClosed[cfg.hop - 1],
            metricsOpen: giftMetricsOpen[cfg.hop - 1],
            // Thuộc tính bong bóng gợi ý (đầy đủ & mini)
            bubbleEl: bubbleEl,
            bubbleInnerEl: bubbleInnerEl,
            bubbleMiniEl: bubbleMiniEl,
            bubbleVisible: false,
            bubbleCurrentX: 0,
            bubbleCurrentY: 0,
            bubbleInitialized: false,
            miniVisible: false,
            miniCurrentX: 0,
            miniCurrentY: 0,
            miniInitialized: false,
            bubbleWidth: 0,
            bubbleHeight: 0,
            bubbleDiagStatus: 'BB: AN - KHONG CHON DUOC'
        });
    });
}

// =========================================================================
// 3. HÀM CHỈNH KHUNG HÌNH (fitFrame)
// =========================================================================
const _fitTempProj = new THREE.Vector3();
function fitFrame() {
    if (!USE_GIFTS) return;

    // Đỉnh ngôi sao: y = STAR_POS_Y + STAR_RADIUS (tọa độ thực tế)
    const starTopY = (typeof STAR_POS_Y !== 'undefined') ? (STAR_POS_Y + STAR_RADIUS) : 25.8;

    // Các điểm cần nằm trong khung hình:
    // 1. Đỉnh ngôi sao
    // 2. Các điểm thấp nhất của quà ở gốc (y = -20, bán kính 29 + nửa bề rộng hộp ngoài cùng)
    const groundHalfW = 2.4 * GIFT_SIZE_MULT;
    const outerGroundRadius = 29 + groundHalfW;
    const testPoints = [
        new THREE.Vector3(0, starTopY, 0)
    ];
    for (let deg = 0; deg < 360; deg += 30) {
        const rad = THREE.MathUtils.degToRad(deg);
        testPoints.push(new THREE.Vector3(outerGroundRadius * Math.sin(rad), -20, outerGroundRadius * Math.cos(rad)));
    }

    // Dịch hướng nhìn Y để cây cân giữa khung
    camera.position.y = 3.0;
    camera.lookAt(0, 3.0, 0);

    // Bắt đầu từ z = 50 để vừa khít ở mọi tỉ lệ màn hình khi khởi tạo hoặc resize
    camera.position.z = 50;
    camera.updateProjectionMatrix();

    // Lặp tăng khoảng cách camera lên 3% (tối đa 40 lần) cho tới khi mọi điểm có |x| <= 0.95 và |y| <= 0.92
    let iter = 0;
    while (iter < 40) {
        let allInside = true;
        camera.updateMatrixWorld();

        for (let i = 0; i < testPoints.length; i++) {
            _fitTempProj.copy(testPoints[i]).project(camera);
            if (Math.abs(_fitTempProj.x) > 0.95 || Math.abs(_fitTempProj.y) > 0.92) {
                allInside = false;
                break;
            }
        }

        if (allInside) break;

        camera.position.z *= 1.03;
        camera.updateProjectionMatrix();
        iter++;
    }

    // Camera lùi xa trên màn hình dọc. Giữ độ sương ở tâm cây như khi z = 50.
    scene.fog.density = TREE_FOG_DENSITY * 50 / camera.position.z;

    // Gọi lại hàm tính kích thước Santa khi camera đổi
    if (typeof updateSantaSize === 'function') {
        updateSantaSize();
    }
}

// =========================================================================
// 4. LUẬT CHỌN HỘP QUÀ, TÍNH HIT-TEST & HOVER (VIỆC 2)
// =========================================================================
const _tempTreeWorldPos = new THREE.Vector3();
const _tempCamWorldPos = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _anchorWorld = new THREE.Vector3();
const _bodyWorldPos = new THREE.Vector3();
const _tempCamSpacePos = new THREE.Vector3();

// VIỆC 2.1: Điều kiện hộp quà chọn được
// 1. Nằm trong khung hình, 2. Opacity >= 0.35 (thay vì 0.5), 3. Không có thiệp mở, 4. Không trong cooldown (600ms)
function isGiftSelectable(gift, now = performance.now()) {
    if (giftModalActive) return { selectable: false, reason: 'THIEP DANG MO' };
    if (now - lastCloseTime < 600) return { selectable: false, reason: 'COOLDOWN' };
    if (isTreeTooSmall) return { selectable: false, reason: 'CAY NHO' };

    const inScreen = (
        gift.screenPx.x >= 0 && gift.screenPx.x <= window.innerWidth &&
        gift.screenPx.y >= 0 && gift.screenPx.y <= window.innerHeight
    );
    if (!inScreen) return { selectable: false, reason: 'NGOAI KHUNG' };

    if (gift.opacityFactor < 0.35) {
        return { selectable: false, reason: `SAU CAY (op ${gift.opacityFactor.toFixed(2)})` };
    }

    return { selectable: true, reason: '' };
}

// Tính toán hit-test khi click/chạm trực tiếp trên canvas (có ân hạn 250ms)
function performHitTest(clientX, clientY) {
    if (!USE_GIFTS || gifts.length === 0) return null;
    treeContainer.updateMatrixWorld(true);

    const now = performance.now();
    let bestHitId = null;
    let minHitDist = Infinity;

    // 1. Xét các hộp chọn được mà con trỏ nằm trong vòng chọn (hoặc vùng giữ 1.3x nếu đang hover)
    // Nếu con trỏ nằm trong nhiều vòng thì chọn hộp có tâm GẦN con trỏ nhất
    for (let i = 0; i < gifts.length; i++) {
        const gift = gifts[i];
        const check = isGiftSelectable(gift, now);
        if (check.selectable) {
            const dist = Math.hypot(clientX - gift.screenPx.x, clientY - gift.screenPx.y);
            const maxR = (gift.id === hoveredGiftId) ? (gift.selectRadius * 1.3) : gift.selectRadius;
            if (dist <= maxR && dist < minHitDist) {
                minHitDist = dist;
                bestHitId = gift.id;
            }
        }
    }

    if (bestHitId !== null) return bestHitId;

    // 2. Ân hạn 250ms nếu hộp quà vừa xoay trôi khỏi vùng chọn trong 250ms qua
    let graceHitId = null;
    let minGraceDist = Infinity;
    for (let i = 0; i < gifts.length; i++) {
        const gift = gifts[i];
        if (gift.opacityFactor >= 0.35 && gift.lastHoverTime && (now - gift.lastHoverTime <= 250)) {
            const dist = Math.hypot(clientX - gift.screenPx.x, clientY - gift.screenPx.y);
            if (dist < minGraceDist) {
                minGraceDist = dist;
                graceHitId = gift.id;
            }
        }
    }

    return graceHitId;
}

function updateHover(delta = 0.016) {
    if (!USE_GIFTS || gifts.length === 0) return;

    const now = performance.now();
    const t = clock.getElapsedTime();

    // Kiểm tra ngưỡng scale cây quá nhỏ (hysteresis: tắt < 0.7, bật lại >= 0.75)
    const treeScale = treeContainer.scale.x;
    if (!isTreeTooSmall && treeScale < GIFT_MIN_SCALE) {
        isTreeTooSmall = true;
    } else if (isTreeTooSmall && treeScale >= GIFT_MIN_SCALE + 0.05) {
        isTreeTooSmall = false;
    }

    // Cập nhật ma trận thế giới của cây trước khi tính toán chiếu
    treeContainer.updateMatrixWorld(true);
    treeContainer.getWorldPosition(_tempTreeWorldPos);
    camera.getWorldPosition(_tempCamWorldPos);

    // Vector ngang từ cây tới camera đã chuẩn hóa
    const camVecX = _tempCamWorldPos.x - _tempTreeWorldPos.x;
    const camVecZ = _tempCamWorldPos.z - _tempTreeWorldPos.z;
    const camLen = Math.hypot(camVecX, camVecZ) || 1.0;
    const normCamX = camVecX / camLen;
    const normCamZ = camVecZ / camLen;

    const halfW = window.innerWidth * 0.5;
    const halfH = window.innerHeight * 0.5;

    // Vector right và up của camera lấy từ camera.matrixWorld (cột 0 và cột 1)
    _camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    _camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();

    // 1. Tâm và kích thước hộp trên màn hình (thay cho điểm neo) (MỤC 2)
    gifts.forEach(gift => {
        // Điểm neo thế giới = vị trí thế giới của sprite (getWorldPosition)
        gift.sprite.getWorldPosition(_anchorWorld);

        // Vector ngang từ cây tới quà chia bán kính vòng quà
        const giftVecX = (_anchorWorld.x - _tempTreeWorldPos.x) / gift.radius;
        const giftVecZ = (_anchorWorld.z - _tempTreeWorldPos.z) / gift.radius;
        const f = normCamX * giftVecX + normCamZ * giftVecZ;
        gift.f = f;

        // Độ mờ quà ở rìa dùng smoothstep mượt: smoothstep(-0.55, 0.1, f)
        gift.opacityFactor = smoothstep(-0.55, 0.1, f);

        // Lấy bản đo theo trạng thái hiện tại (gift.isOpen ? bản mở : bản đóng)
        const m = gift.isOpen ? gift.metricsOpen : gift.metricsClosed;

        // Kích thước thế giới hiện tại của sprite: w = baseWidth * currentHoverScale * treeContainer.scale.x
        const worldScale = gift.currentHoverScale * treeContainer.scale.x;
        const w = gift.baseWidth * worldScale;
        const h = gift.baseHeight * worldScale;

        // Tâm thân hộp thế giới = anchor + right * ((bodyCx - sprite.center.x) * w) + up * ((bodyCy - sprite.center.y) * h)
        const offsetX = (m.bodyCx - gift.sprite.center.x) * w;
        const offsetY = (m.bodyCy - gift.sprite.center.y) * h;
        _bodyWorldPos.copy(_anchorWorld)
            .addScaledVector(_camRight, offsetX)
            .addScaledVector(_camUp, offsetY);

        // Số pixel trên một đơn vị thế giới tại hộp: depth = khoảng cách theo trục nhìn camera
        // Tính trước khi gọi project() vì project() ghi đè tọa độ NDC lên _bodyWorldPos
        _tempCamSpacePos.copy(_bodyWorldPos).applyMatrix4(camera.matrixWorldInverse);
        const depth = Math.max(0.1, -_tempCamSpacePos.z);
        gift.depth = depth;

        // Chiếu sang pixel, lưu vào gift.screenPx (tâm hộp thực tế nhìn thấy)
        _bodyWorldPos.project(camera);
        gift.screenPx.x = (_bodyWorldPos.x * halfW) + halfW;
        gift.screenPx.y = (-(_bodyWorldPos.y) * halfH) + halfH;

        const fovRad = THREE.MathUtils.degToRad(camera.fov);
        const pxPerUnit = window.innerHeight / (2 * Math.tan(fovRad * 0.5) * depth);

        // bodyWpx = bodyW * w * pxPerUnit, bodyHpx = bodyH * h * pxPerUnit
        gift.bodyWpx = m.bodyW * w * pxPerUnit;
        gift.bodyHpx = m.bodyH * h * pxPerUnit;
        gift.bodyTopPx = gift.screenPx.y - gift.bodyHpx * 0.5;

        // gift.selectRadius: tối thiểu 32px (36px với chạm), công thức thân hộp giữ nguyên
        const minR = (pointerState.source === 'touch') ? 36 : 32;
        let baseR = 0.5 * Math.hypot(gift.bodyWpx, gift.bodyHpx) + 12;
        if (pointerState.source === 'touch') {
            baseR *= 1.3;
        }
        gift.selectRadius = Math.max(minR, baseR);
    });

    // 2. Xác định quà hover (VIỆC 2.2 & 2.3)
    let newHoveredId = null;

    if (isPointerLive(now) && !giftModalActive && (now - lastCloseTime >= 600)) {
        // VIỆC 2.3: Hysteresis: giữ hộp đang hover cho tới khi con trỏ rời xa quá 1.3 lần bán kính
        if (hoveredGiftId !== null) {
            const currentGift = gifts.find(g => g.id === hoveredGiftId);
            if (currentGift) {
                const check = isGiftSelectable(currentGift, now);
                if (check.selectable) {
                    const distToHovered = Math.hypot(pointerState.x - currentGift.screenPx.x, pointerState.y - currentGift.screenPx.y);
                    if (distToHovered <= currentGift.selectRadius * 1.3) {
                        newHoveredId = hoveredGiftId;
                    }
                }
            }
        }

        // VIỆC 2.2: Nếu chưa có hoặc con trỏ đã rời xa > 1.3x bán kính:
        // Nếu con trỏ nằm trong nhiều vòng thì chọn hộp có tâm GẦN con trỏ nhất
        if (newHoveredId === null) {
            let nearestDist = Infinity;
            gifts.forEach(g => {
                const check = isGiftSelectable(g, now);
                if (check.selectable) {
                    const dist = Math.hypot(pointerState.x - g.screenPx.x, pointerState.y - g.screenPx.y);
                    if (dist <= g.selectRadius && dist < nearestDist) {
                        nearestDist = dist;
                        newHoveredId = g.id;
                    }
                }
            });
        }
    }

    hoveredGiftId = newHoveredId;

    // Ghi nhận thời điểm hover để ân hạn 250ms
    if (hoveredGiftId !== null) {
        const hg = gifts.find(g => g.id === hoveredGiftId);
        if (hg) hg.lastHoverTime = now;
    }

    // Đổi con trỏ chuột
    if (renderer.domElement) {
        renderer.domElement.style.cursor = (hoveredGiftId !== null && !giftModalActive) ? 'pointer' : 'default';
    }

    // 3. Áp dụng hiệu ứng hover, phóng to mượt, quầng sáng và đung đưa hộp treo
    gifts.forEach(gift => {
        const isHovered = (hoveredGiftId === gift.id);

        // Phóng to mượt 1.12 lần khi hover
        const targetScale = isHovered ? 1.12 : 1.0;
        gift.currentHoverScale += (targetScale - gift.currentHoverScale) * Math.min(1.0, delta * 12);

        gift.sprite.scale.set(
            gift.baseWidth * gift.currentHoverScale,
            gift.baseHeight * gift.currentHoverScale,
            1
        );

        // Quầng sáng: opacity 0.25 (đóng), 0.55 (hover), 0.35 (đã mở)
        let baseGlowOp = gift.isOpen ? 0.35 : 0.25;
        if (isHovered) baseGlowOp = 0.55;

        // Nếu modal đang mở, các quà khác bị làm tối (nhân 0.3)
        const modalDim = giftModalActive ? 0.3 : 1.0;

        gift.sprite.material.opacity = gift.opacityFactor * modalDim;
        gift.glowSprite.material.opacity = baseGlowOp * gift.opacityFactor * modalDim;

        gift.glowSprite.scale.set(
            gift.baseWidth * gift.currentHoverScale * 1.4,
            gift.baseHeight * gift.currentHoverScale * 1.4,
            1
        );

        // Hộp treo đung đưa nhẹ quanh móc treo (sprite.center = (0.5, 1))
        if (gift.vitri === 'treo') {
            const rot = Math.sin(t * 1.5 + gift.phase) * 0.08;
            gift.sprite.material.rotation = rot;
            gift.glowSprite.material.rotation = rot;
        }
    });

    // 4. CẬP NHẬT BONG BÓNG GỢI Ý (Đầy đủ cho top BUBBLE_MAX + Rút gọn MINI cho hộp dư)
    if (!USE_GIFT_BUBBLES) {
        gifts.forEach(g => {
            g.bubbleDiagStatus = 'BB: AN - TAT';
            if (g.bubbleEl && g.bubbleVisible) {
                g.bubbleEl.classList.remove('active');
                g.bubbleVisible = false;
                g.bubbleInitialized = false;
            }
            if (g.bubbleMiniEl && g.miniVisible) {
                g.bubbleMiniEl.classList.remove('active');
                g.miniVisible = false;
                g.miniInitialized = false;
            }
        });
    } else {
        const bubbleContainer = document.getElementById('gift-bubbles-container');
        if (!bubbleContainer) {
            if (!hasWarnedBubbleContainer) {
                console.warn('[gift-bubbles] Không tìm thấy #gift-bubbles-container.');
                hasWarnedBubbleContainer = true;
            }
            gifts.forEach(g => {
                g.bubbleDiagStatus = 'BB: AN - KHONG CO PHAN TU';
                g.bubbleVisible = false;
                g.miniVisible = false;
            });
        } else if (giftModalActive || (now - lastCloseTime < 600) || isTreeTooSmall) {
            // Ẩn toàn bộ bong bóng (cả đầy đủ lẫn mini) khi thiệp mở, cooldown hoặc cây quá nhỏ
            gifts.forEach(g => {
                if (!g.bubbleEl) {
                    g.bubbleDiagStatus = 'BB: AN - KHONG CO PHAN TU';
                } else if (g.isOpen) {
                    g.bubbleDiagStatus = 'BB: AN - DA MO';
                } else if (isTreeTooSmall) {
                    g.bubbleDiagStatus = 'BB: AN - CAY NHO';
                } else {
                    g.bubbleDiagStatus = 'BB: AN - THIEP MO';
                }
                if (g.bubbleEl && g.bubbleVisible) {
                    g.bubbleEl.classList.remove('active');
                    g.bubbleVisible = false;
                    g.bubbleInitialized = false;
                }
                if (g.bubbleMiniEl && g.miniVisible) {
                    g.bubbleMiniEl.classList.remove('active');
                    g.miniVisible = false;
                    g.miniInitialized = false;
                }
            });
        } else {
            const bubbleMax = getBubbleMax();
            const candidateGifts = [];
            const TAIL_X = 22;     // Khoảng cách ngang từ mép trái tới đỉnh đuôi nhọn (bản đầy đủ)
            const MINI_SIZE = 30;  // Kích thước hình tròn bong bóng rút gọn
            const MINI_TAIL_X = 15; // Tâm đáy hình tròn mini

            gifts.forEach(g => {
                if (!g.bubbleEl) {
                    if (!hasWarnedNullBubbleEl) {
                        console.warn(`[gift-bubbles] bubbleEl bị null tại hộp #${g.id}.`);
                        hasWarnedNullBubbleEl = true;
                    }
                    g.bubbleDiagStatus = 'BB: AN - KHONG CO PHAN TU';
                    g.bubbleCandidate = false;
                    return;
                }

                // Đo kích thước bong bóng ở scale 1 một lần
                if (!g.bubbleWidth || g.bubbleViewport !== window.innerWidth) {
                    g.bubbleViewport = window.innerWidth;
                    g.bubbleWidth = g.bubbleEl.offsetWidth || 150;
                    g.bubbleHeight = g.bubbleEl.offsetHeight || 44;
                }

                // Hộp đã mở rồi -> không bao giờ hiện bong bóng
                if (g.isOpen) {
                    g.bubbleDiagStatus = 'BB: AN - DA MO';
                    g.bubbleCandidate = false;
                    return;
                }

                const check = isGiftSelectable(g, now);
                if (!check.selectable) {
                    g.bubbleDiagStatus = 'BB: AN - KHONG CHON DUOC';
                    g.bubbleCandidate = false;
                    return;
                }

                // Tỉ lệ bong bóng: s = clamp(bodyWpx / 110, 0.6, 1.25). KHÔNG ẩn vì hộp nhỏ.
                const rawS = g.bodyWpx / 110;
                const s = Math.max(0.6, Math.min(1.25, rawS));
                if (
                    !Number.isFinite(rawS) ||
                    !Number.isFinite(s) ||
                    !Number.isFinite(g.screenPx.x) ||
                    !Number.isFinite(g.screenPx.y) ||
                    !Number.isFinite(g.bodyTopPx) ||
                    !Number.isFinite(g.bodyWpx)
                ) {
                    g.bubbleDiagStatus = 'BB: AN - NAN';
                    g.bubbleCandidate = false;
                    return;
                }
                g.bubbleScale = s;

                // Hysteresis chống nhấp nháy:
                // Bắt đầu hiện khi opacity >= 0.5; chỉ ẩn khi opacity < 0.3 hoặc không còn chọn được
                const wasShown = g.bubbleVisible || g.miniVisible;
                if (!wasShown) {
                    g.bubbleCandidate = (g.opacityFactor >= 0.5);
                } else {
                    g.bubbleCandidate = (g.opacityFactor >= 0.3);
                }

                if (g.bubbleCandidate) {
                    candidateGifts.push(g);
                } else {
                    g.bubbleDiagStatus = 'BB: AN - KHONG CHON DUOC';
                }
            });

            // Ưu tiên hộp đang hover lên đầu, sau đó sắp xếp theo hệ số f giảm dần
            candidateGifts.sort((a, b) => {
                const aHov = (a.id === hoveredGiftId) ? 1 : 0;
                const bHov = (b.id === hoveredGiftId) ? 1 : 0;
                if (aHov !== bHov) return bHov - aHov;
                return b.f - a.f;
            });

            // Chọn tối đa BUBBLE_MAX cho bản đầy đủ (loại chồng nhau); tất cả ứng viên còn lại chuyển sang bản MINI
            const acceptedFull = [];
            const acceptedMini = [];
            const acceptedRects = [];

            candidateGifts.forEach(cand => {
                if (acceptedFull.length >= bubbleMax) {
                    acceptedMini.push(cand);
                    return;
                }

                const s = cand.bubbleScale;
                const bw = cand.bubbleWidth * s;
                const bh = cand.bubbleHeight * s;
                const tailTipY = cand.bodyTopPx - 4; // Đỉnh thân - 4px

                const tailTipX = cand.screenPx.x + 0.12 * cand.bodyWpx;
                let bx = tailTipX - TAIL_X * s;
                let by = tailTipY - bh;

                if (bx + bw > window.innerWidth - 8) {
                    const tailTipX_flip = cand.screenPx.x - 0.12 * cand.bodyWpx;
                    bx = tailTipX_flip - (cand.bubbleWidth - TAIL_X) * s;
                }
                bx = Math.max(8, Math.min(window.innerWidth - bw - 8, bx));
                by = Math.max(8, Math.min(window.innerHeight - bh - 8, by));

                if (!Number.isFinite(bx) || !Number.isFinite(by) || !Number.isFinite(bw) || !Number.isFinite(bh)) {
                    cand.bubbleDiagStatus = 'BB: AN - NAN';
                    return;
                }

                const rectCand = {
                    left: bx,
                    top: by,
                    right: bx + bw,
                    bottom: by + bh
                };

                let overlaps = false;
                for (let i = 0; i < acceptedRects.length; i++) {
                    const r = acceptedRects[i];
                    const noOverlap = (rectCand.right < r.left || rectCand.left > r.right || rectCand.bottom < r.top || rectCand.top > r.bottom);
                    if (!noOverlap) {
                        overlaps = true;
                        break;
                    }
                }

                if (overlaps) {
                    acceptedMini.push(cand);
                } else {
                    acceptedFull.push(cand);
                    acceptedRects.push(rectCand);
                    cand.bubbleDiagStatus = 'BB: HIEN';
                }
            });

            // Cập nhật DOM cho bản đầy đủ và bản rút gọn mini (làm mượt theo BUBBLE_TAU + chỉ ghi DOM khi đổi)
            const bubbleLerp = 1 - Math.exp(-delta / BUBBLE_TAU);
            gifts.forEach(gift => {
                if (!gift.bubbleEl) return;

                const showFull = acceptedFull.includes(gift);
                const showMini = !showFull && acceptedMini.includes(gift);

                // 1. Bản đầy đủ
                if (showFull) {
                    const s = gift.bubbleScale;
                    const bw = gift.bubbleWidth * s;
                    const bh = gift.bubbleHeight * s;
                    const tailTipY = gift.bodyTopPx - 4;

                    let isFlip = false;
                    const tailTipX = gift.screenPx.x + 0.12 * gift.bodyWpx;
                    let targetX = tailTipX - TAIL_X * s;
                    let targetY = tailTipY - bh;

                    if (targetX + bw > window.innerWidth - 8) {
                        isFlip = true;
                        const tailTipX_flip = gift.screenPx.x - 0.12 * gift.bodyWpx;
                        targetX = tailTipX_flip - (gift.bubbleWidth - TAIL_X) * s;
                    }
                    targetX = Math.max(8, Math.min(window.innerWidth - bw - 8, targetX));
                    targetY = Math.max(8, Math.min(window.innerHeight - bh - 8, targetY));

                    if (!Number.isFinite(targetX) || !Number.isFinite(targetY) || !Number.isFinite(s)) {
                        gift.bubbleVisible = false;
                        gift.bubbleInitialized = false;
                        if (gift._lastActive !== false) {
                            gift.bubbleEl.classList.remove('active');
                            gift._lastActive = false;
                        }
                        gift.bubbleDiagStatus = 'BB: AN - NAN';
                    } else {
                        if (!gift.bubbleInitialized || !Number.isFinite(gift.bubbleCurrentX) || !Number.isFinite(gift.bubbleCurrentY)) {
                            gift.bubbleCurrentX = targetX;
                            gift.bubbleCurrentY = targetY;
                            gift.bubbleInitialized = true;
                        } else {
                            gift.bubbleCurrentX += (targetX - gift.bubbleCurrentX) * bubbleLerp;
                            gift.bubbleCurrentY += (targetY - gift.bubbleCurrentY) * bubbleLerp;
                        }

                        if (!Number.isFinite(gift.bubbleCurrentX) || !Number.isFinite(gift.bubbleCurrentY)) {
                            gift.bubbleVisible = false;
                            gift.bubbleInitialized = false;
                            if (gift._lastActive !== false) {
                                gift.bubbleEl.classList.remove('active');
                                gift._lastActive = false;
                            }
                            gift.bubbleDiagStatus = 'BB: AN - NAN';
                        } else {
                            gift.bubbleVisible = true;
                            // Giữ cả mép bong bóng trong màn hình khi đổi phía hoặc đổi tỉ lệ.
                            const pad = 6 + bw * 0.055;
                            const drawX = Math.max(pad, Math.min(window.innerWidth - bw - pad, gift.bubbleCurrentX));
                            const tfStr = `translate3d(${Math.round(drawX)}px, ${Math.round(gift.bubbleCurrentY)}px, 0) scale(${s.toFixed(3)})`;
                            if (gift._lastTransform !== tfStr) {
                                gift.bubbleEl.style.transform = tfStr;
                                gift._lastTransform = tfStr;
                            }
                            if (gift._lastFlip !== isFlip) {
                                gift.bubbleEl.classList.toggle('flip', isFlip);
                                gift._lastFlip = isFlip;
                            }
                            if (gift._lastActive !== true) {
                                gift.bubbleEl.classList.add('active');
                                gift._lastActive = true;
                            }

                            const hsStr = (hoveredGiftId === gift.id) ? '1.08' : '1.0';
                            if (gift.bubbleInnerEl && gift._lastHoverScale !== hsStr) {
                                gift.bubbleInnerEl.style.setProperty('--hover-scale', hsStr);
                                gift._lastHoverScale = hsStr;
                            }
                        }
                    }
                } else {
                    gift.bubbleVisible = false;
                    if (gift._lastActive !== false) {
                        gift.bubbleEl.classList.remove('active');
                        gift._lastActive = false;
                    }
                    gift.bubbleInitialized = false;
                }

                // 2. Bản rút gọn MINI (30px tròn chứa 🎁)
                if (gift.bubbleMiniEl) {
                    if (showMini) {
                        const s = gift.bubbleScale;
                        const mw = MINI_SIZE * s;
                        const mh = MINI_SIZE * s;
                        const tailTipY = gift.bodyTopPx - 4;
                        const tailTipX = gift.screenPx.x + 0.12 * gift.bodyWpx;

                        let targetX = tailTipX - MINI_TAIL_X * s;
                        let targetY = tailTipY - mh;
                        targetX = Math.max(8, Math.min(window.innerWidth - mw - 8, targetX));
                        targetY = Math.max(8, Math.min(window.innerHeight - mh - 8, targetY));

                        if (!Number.isFinite(targetX) || !Number.isFinite(targetY) || !Number.isFinite(s)) {
                            gift.miniVisible = false;
                            gift.miniInitialized = false;
                            if (gift._lastMiniActive !== false) {
                                gift.bubbleMiniEl.classList.remove('active');
                                gift._lastMiniActive = false;
                            }
                            gift.bubbleDiagStatus = 'BB: AN - NAN';
                        } else {
                            if (!gift.miniInitialized || !Number.isFinite(gift.miniCurrentX) || !Number.isFinite(gift.miniCurrentY)) {
                                gift.miniCurrentX = targetX;
                                gift.miniCurrentY = targetY;
                                gift.miniInitialized = true;
                            } else {
                                gift.miniCurrentX += (targetX - gift.miniCurrentX) * bubbleLerp;
                                gift.miniCurrentY += (targetY - gift.miniCurrentY) * bubbleLerp;
                            }

                            if (!Number.isFinite(gift.miniCurrentX) || !Number.isFinite(gift.miniCurrentY)) {
                                gift.miniVisible = false;
                                gift.miniInitialized = false;
                                if (gift._lastMiniActive !== false) {
                                    gift.bubbleMiniEl.classList.remove('active');
                                    gift._lastMiniActive = false;
                                }
                                gift.bubbleDiagStatus = 'BB: AN - NAN';
                            } else {
                                gift.miniVisible = true;
                                gift.bubbleDiagStatus = 'BB: MINI';
                                const mTfStr = `translate3d(${Math.round(gift.miniCurrentX)}px, ${Math.round(gift.miniCurrentY)}px, 0) scale(${s.toFixed(3)})`;
                                if (gift._lastMiniTransform !== mTfStr) {
                                    gift.bubbleMiniEl.style.transform = mTfStr;
                                    gift._lastMiniTransform = mTfStr;
                                }
                                if (gift._lastMiniActive !== true) {
                                    gift.bubbleMiniEl.classList.add('active');
                                    gift._lastMiniActive = true;
                                }
                            }
                        }
                    } else {
                        gift.miniVisible = false;
                        if (gift._lastMiniActive !== false) {
                            gift.bubbleMiniEl.classList.remove('active');
                            gift._lastMiniActive = false;
                        }
                        gift.miniInitialized = false;
                    }
                }
            });
        }
    }
}
// =========================================================================
// VIỆC 1: CÔNG CỤ CHẨN ĐOÁN VÙNG CHỌN HỘP QUÀ (PHÍM H)
// =========================================================================
function renderDiagnosticOverlay(delta, currentRotSpeedDeg) {
    const diagCanvas = document.getElementById('diag-canvas');
    if (!isDiagEnabled || !diagCanvas) return;

    const diagCtx = diagCanvas.getContext('2d');
    if (diagCanvas.width !== window.innerWidth || diagCanvas.height !== window.innerHeight) {
        diagCanvas.width = window.innerWidth;
        diagCanvas.height = window.innerHeight;
    }
    diagCtx.clearRect(0, 0, diagCanvas.width, diagCanvas.height);

    const now = performance.now();

    // 1. Vẽ vòng tròn vùng chọn thực tế và nhãn cho từng hộp quà (vẽ mờ khi cây quá nhỏ)
    diagCtx.save();
    if (isTreeTooSmall) {
        diagCtx.globalAlpha = 0.25;
    }
    gifts.forEach(gift => {
        const isHovered = (hoveredGiftId === gift.id);
        const check = isGiftSelectable(gift, now);

        let color = '#00ff88'; // Xanh lá = chọn được
        let reason = '';

        if (isHovered) {
            color = '#ffeb3b'; // Vàng = đang hover
        } else if (!check.selectable) {
            color = '#ff3333'; // Đỏ = KHÔNG chọn được
            reason = check.reason;
        } else if (isPointerLive(now)) {
            // Nếu con trỏ nằm trong vòng nhưng bị hộp khác gần hơn chiếm
            const dist = Math.hypot(pointerState.x - gift.screenPx.x, pointerState.y - gift.screenPx.y);
            if (dist <= gift.selectRadius && hoveredGiftId !== null && hoveredGiftId !== gift.id) {
                color = '#ff3333';
                reason = 'BI HOP KHAC CHAN';
            }
        }

        // Vẽ hình chữ nhật thân hộp nhìn thấy (tâm screenPx, kích thước bodyWpx x bodyHpx) bằng nét mảnh
        if (gift.bodyWpx && gift.bodyHpx) {
            diagCtx.save();
            diagCtx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
            diagCtx.lineWidth = 1;
            diagCtx.setLineDash([3, 3]);
            diagCtx.strokeRect(
                gift.screenPx.x - gift.bodyWpx * 0.5,
                gift.screenPx.y - gift.bodyHpx * 0.5,
                gift.bodyWpx,
                gift.bodyHpx
            );
            diagCtx.restore();
        }

        // Vẽ vòng tròn vùng chọn
        diagCtx.beginPath();
        diagCtx.arc(gift.screenPx.x, gift.screenPx.y, gift.selectRadius, 0, Math.PI * 2);
        diagCtx.lineWidth = isHovered ? 3.5 : 2;
        diagCtx.strokeStyle = color;
        diagCtx.stroke();

        // Điểm tâm hộp quà
        diagCtx.beginPath();
        diagCtx.arc(gift.screenPx.x, gift.screenPx.y, 3, 0, Math.PI * 2);
        diagCtx.fillStyle = color;
        diagCtx.fill();

        // Tên hộp quà
        diagCtx.font = 'bold 12px monospace';
        diagCtx.textAlign = 'center';
        diagCtx.fillStyle = color;
        diagCtx.fillText(`[${gift.id}] ${gift.cfg.nhanVat}`, gift.screenPx.x, gift.screenPx.y - 8);

        // Bán kính vùng chọn
        diagCtx.font = '10px monospace';
        diagCtx.fillText(`r=${Math.round(gift.selectRadius)}px`, gift.screenPx.x, gift.screenPx.y + 12);

        // Trạng thái bong bóng gợi ý
        const bbText = gift.bubbleDiagStatus || 'BB: AN - KHONG CHON DUOC';
        diagCtx.font = 'bold 10px monospace';
        diagCtx.fillStyle = (bbText === 'BB: HIEN') ? '#00e5ff' : (bbText === 'BB: MINI' ? '#ffd54f' : '#ffaa66');
        diagCtx.fillText(bbText, gift.screenPx.x, gift.screenPx.y + 25);

        // Nếu đỏ: hiện lý do ngắn dưới vòng tròn
        if (reason) {
            diagCtx.font = 'bold 11px monospace';
            diagCtx.fillStyle = '#ff6666';
            diagCtx.fillText(reason, gift.screenPx.x, gift.screenPx.y + gift.selectRadius + 15);
        }
    });
    diagCtx.restore();

    // 2. Bảng thông số góc trên bên trái (chữ không dấu)
    diagCtx.save();
    const pad = 12;
    const boxW = 290;
    const boxH = 180;
    const boxX = 20;
    const boxY = 80;

    diagCtx.fillStyle = 'rgba(0, 15, 25, 0.88)';
    diagCtx.strokeStyle = 'rgba(0, 255, 136, 0.45)';
    diagCtx.lineWidth = 1.5;
    diagCtx.beginPath();
    diagCtx.rect(boxX, boxY, boxW, boxH);
    diagCtx.fill();
    diagCtx.stroke();

    diagCtx.font = 'bold 12px monospace';
    diagCtx.textAlign = 'left';
    diagCtx.fillStyle = '#00ff88';
    diagCtx.fillText('=== CHAN DOAN HOP QUA (PHIM H) ===', boxX + pad, boxY + 22);

    diagCtx.font = '11px monospace';
    diagCtx.fillStyle = '#ffffff';
    const activeBubbleIds = gifts.filter(g => g.bubbleVisible).map(g => g.id);
    const activeBubbleElCount = gifts.filter(g => g.bubbleEl && g.bubbleEl.classList.contains('active')).length;
    const currentBubbleMax = getBubbleMax();

    diagCtx.fillText(`Toc do quay: ${currentRotSpeedDeg.toFixed(1)} deg/s`, boxX + pad, boxY + 44);
    diagCtx.fillText(`currentScale: ${currentScale.toFixed(2)}`, boxX + pad, boxY + 64);
    diagCtx.fillText(`id hover: ${hoveredGiftId !== null ? hoveredGiftId : 'none'}`, boxX + pad, boxY + 84);
    diagCtx.fillText(`trang thai thiep: ${modalState}`, boxX + pad, boxY + 104);
    diagCtx.fillText(`giftSpinMult: ${giftSpinMult.toFixed(2)}${isZoomFrozen ? ' [ZOOM FROZEN]' : ''}`, boxX + pad, boxY + 124);
    diagCtx.fillText(`bong bong: [${activeBubbleIds.join(',')}]`, boxX + pad, boxY + 144);
    diagCtx.fillText(`.active: ${activeBubbleElCount} / BUBBLE_MAX: ${currentBubbleMax}`, boxX + pad, boxY + 164);
    diagCtx.restore();

    // MỤC 4: Vẽ dấu chữ thập tại lastClickMiss trong 2 giây
    if (lastClickMiss && (now - lastClickMiss.t < 2000)) {
        const missElapsed = now - lastClickMiss.t;
        const alpha = Math.max(0, 1.0 - (missElapsed / 2000));
        diagCtx.save();
        diagCtx.strokeStyle = `rgba(255, 60, 60, ${alpha.toFixed(2)})`;
        diagCtx.lineWidth = 2;
        const mx = lastClickMiss.x;
        const my = lastClickMiss.y;

        // Dấu chữ thập 20px
        diagCtx.beginPath();
        diagCtx.moveTo(mx - 10, my);
        diagCtx.lineTo(mx + 10, my);
        diagCtx.moveTo(mx, my - 10);
        diagCtx.lineTo(mx, my + 10);
        diagCtx.stroke();

        // Vòng tròn nhỏ quanh tâm click trượt
        diagCtx.beginPath();
        diagCtx.arc(mx, my, 8, 0, Math.PI * 2);
        diagCtx.stroke();

        diagCtx.font = 'bold 11px monospace';
        diagCtx.fillStyle = `rgba(255, 80, 80, ${alpha.toFixed(2)})`;
        diagCtx.textAlign = 'left';
        diagCtx.fillText(`MISS CLICK (${mx.toFixed(0)}, ${my.toFixed(0)})`, mx + 12, my + 4);
        diagCtx.restore();
    }
}

// =========================================================================
// 5. MÁY TRẠNG THÁI THIỆP & HOẠT ẢNH MỞ / ĐÓNG (openGift / closeGift)
// =========================================================================
function openGift(id) {
    if (!USE_GIFTS) return;
    setupModalEventListeners();
    if (modalState !== 'idle') {
        return;
    }

    // Cooldown 600ms sau khi đóng thiệp để không tự mở lại do click dư
    const now = performance.now();
    if (now - lastCloseTime < 600) {
        return;
    }

    const gift = gifts.find(g => g.id === id);
    if (!gift) return;


    // Đặt hoveredGiftId = null ngay khi mở thiệp để loại bỏ hoàn toàn hover cũ sót lại
    hoveredGiftId = null;
    if (renderer.domElement) renderer.domElement.style.cursor = 'default';

    // Hủy các timer trước đó nếu có
    if (openAnimTimer) clearTimeout(openAnimTimer);
    if (closeAnimTimer) clearTimeout(closeAnimTimer);
    if (safetyTimeout) clearTimeout(safetyTimeout);

    modalState = 'opening';
    giftModalActive = true;
    currentOpenGiftId = id;

    // Đổi texture sang gift_open_N
    gift.isOpen = true;
    gift.sprite.material.map = giftOpenTextures[gift.cfg.hop - 1];
    gift.sprite.material.needsUpdate = true;

    // Bắn hạt lấp lánh vàng tại vị trí quà
    triggerGiftSparks(gift.sprite.position);

    // Điền nội dung thiệp
    const cfg = gift.cfg;
    const recipientEl = document.getElementById('gift-card-recipient');
    const titleEl = document.getElementById('gift-card-title');
    const messageEl = document.getElementById('gift-card-message');
    const footerEl = document.getElementById('gift-card-footer');
    const senderEl = document.getElementById('gift-card-sender');
    const ribbonEl = document.getElementById('gift-card-ribbon');
    const charImg = document.getElementById('gift-character-img');
    const charName = document.getElementById('gift-character-name');

    if (recipientEl) recipientEl.innerText = TEN_NGUOI_NHAN;
    if (titleEl) titleEl.innerText = cfg.tieuDe;
    if (messageEl) messageEl.innerText = cfg.loiChuc;
    if (ribbonEl) ribbonEl.style.backgroundColor = cfg.mauThiep;
    if (charImg) charImg.src = `assets/char_${cfg.nhanVat}.png`;
    if (charName) charName.innerText = cfg.tenNhanVat;

    if (TEN_NGUOI_GUI && TEN_NGUOI_GUI.trim().length > 0) {
        if (footerEl) footerEl.style.display = 'block';
        if (senderEl) senderEl.innerText = `— ${TEN_NGUOI_GUI}`;
    } else {
        if (footerEl) footerEl.style.display = 'none';
    }

    // Tính tọa độ màn hình xuất phát của hộp quà để thiệp bay ra mượt mà từ hộp quà
    const overlay = document.getElementById('gift-modal-overlay');
    const cardEl = document.getElementById('gift-card');
    const charWrapEl = document.getElementById('gift-character-wrapper');

    if (overlay && cardEl) {
        const startX = gift.screenPx.x;
        const startY = gift.screenPx.y;
        const centerX = window.innerWidth * 0.5;
        const centerY = window.innerHeight * 0.5;
        const dx = Math.round(startX - centerX);
        const dy = Math.round(startY - centerY);

        cardEl.style.setProperty('--origin-x', `${dx}px`);
        cardEl.style.setProperty('--origin-y', `${dy}px`);
        if (charWrapEl) {
            charWrapEl.style.setProperty('--char-dx', `${dx * 0.5}px`);
            charWrapEl.style.setProperty('--char-dy', `${dy * 0.5}px`);
        }

        overlay.style.display = 'flex';
        void overlay.offsetWidth; // Force reflow
        overlay.classList.remove('closing');
        overlay.classList.add('active');

        openAnimTimer = setTimeout(() => {
            overlay.classList.add('open');
            modalState = 'open';
        }, 25);

        // Timer dự phòng: nếu sau 1000ms chưa chuyển 'open' thì ép về 'open'
        safetyTimeout = setTimeout(() => {
            if (modalState === 'opening') {
                overlay.classList.add('open');
                modalState = 'open';
            }
        }, 1000);
    }
}

function closeGift(closeSource = 'unknown') {
    if (!USE_GIFTS) return;
    // Cho phép đóng cả khi đang 'open' lẫn 'opening' (hủy hoạt ảnh mở, chuyển sang đóng ngay)
    if (modalState !== 'open' && modalState !== 'opening') {
        return;
    }


    // Hủy các timer đang chờ
    if (openAnimTimer) {
        clearTimeout(openAnimTimer);
        openAnimTimer = null;
    }
    if (safetyTimeout) {
        clearTimeout(safetyTimeout);
        safetyTimeout = null;
    }
    if (closeAnimTimer) {
        clearTimeout(closeAnimTimer);
        closeAnimTimer = null;
    }

    modalState = 'closing';
    hoveredGiftId = null; // Đặt hoveredId = null ngay khi đóng
    lastCloseTime = performance.now(); // Ghi nhận thời điểm đóng cho cooldown 600ms

    const overlay = document.getElementById('gift-modal-overlay');
    if (overlay) {
        overlay.classList.remove('open');
        overlay.classList.add('closing');

        closeAnimTimer = setTimeout(() => {
            overlay.classList.remove('active', 'closing');
            overlay.style.display = 'none';
            modalState = 'idle';
            giftModalActive = false;
            currentOpenGiftId = null;
        }, 450); // Khớp với 0.45s transition
    } else {
        modalState = 'idle';
        giftModalActive = false;
        currentOpenGiftId = null;
    }

    // Timer an toàn dự phòng: sau 650ms luôn ép về trạng thái idle nếu transition bị lỗi
    safetyTimeout = setTimeout(() => {
        if (modalState === 'closing' || modalState === 'opening') {
            if (overlay) {
                overlay.classList.remove('active', 'open', 'closing');
                overlay.style.display = 'none';
            }
            modalState = 'idle';
            giftModalActive = false;
            currentOpenGiftId = null;
        }
    }, 650);
}

function triggerCharacterReaction() {
    const charWrapper = document.getElementById('gift-character-wrapper');
    if (!charWrapper) return;

    charWrapper.classList.remove('react');
    void charWrapper.offsetWidth;
    charWrapper.classList.add('react');

    // Tạo 3 trái tim bay lên
    for (let i = 0; i < 3; i++) {
        setTimeout(() => {
            const heart = document.createElement('div');
            heart.className = 'floating-heart';
            heart.innerText = '❤️';
            const offsetX = (Math.random() - 0.5) * 60;
            const targetX = offsetX + (Math.random() - 0.5) * 40;
            const targetY = -70 - Math.random() * 50;
            heart.style.left = `calc(50% + ${offsetX}px)`;
            heart.style.top = '25%';
            heart.style.setProperty('--tx', `${targetX}px`);
            heart.style.setProperty('--ty', `${targetY}px`);
            charWrapper.appendChild(heart);

            setTimeout(() => {
                if (heart.parentNode) heart.parentNode.removeChild(heart);
            }, 1200);
        }, i * 140);
    }
}

// Gắn sự kiện đóng thiệp & tương tác nhân vật (hàm setup bảo đảm luôn gán sự kiện thành công)
function setupModalEventListeners() {
    const modalOverlay = document.getElementById('gift-modal-overlay');
    if (modalOverlay && !modalOverlay._hasListeners) {
        modalOverlay._hasListeners = true;
        const handleOverlayClick = (e) => {
            if (e.target === modalOverlay || e.target.classList.contains('gift-modal-container')) {
                e.preventDefault();
                e.stopPropagation();
                closeGift('backdrop');
            }
        };
        // Chỉ lần chạm mới trên nền mới đóng thiệp. Lần nhấc tay và click
        // sau khi chạm hộp quà có thể rơi vào lớp nền vừa xuất hiện.
        modalOverlay.addEventListener('pointerdown', handleOverlayClick);
    }

    // Nút × vẫn nhận thao tác từ bàn phím và trình đọc màn hình.
    const giftCloseBtn = document.getElementById('gift-card-close');
    if (giftCloseBtn && !giftCloseBtn._hasListeners) {
        giftCloseBtn._hasListeners = true;
        const handleCloseBtn = (e) => {
            e.preventDefault();
            e.stopPropagation();
            closeGift('button_close');
        };
        giftCloseBtn.addEventListener('pointerdown', handleCloseBtn);
        giftCloseBtn.addEventListener('click', (e) => {
            if (e.detail === 0) handleCloseBtn(e);
        });
    }

    const giftCardEl = document.getElementById('gift-card');
    if (giftCardEl && !giftCardEl._hasListeners) {
        giftCardEl._hasListeners = true;
        giftCardEl.addEventListener('click', (e) => {
            e.stopPropagation();
        });
        giftCardEl.addEventListener('pointerup', (e) => {
            e.stopPropagation();
        });
    }

    const charWrapperEl = document.getElementById('gift-character-wrapper');
    if (charWrapperEl && !charWrapperEl._hasListeners) {
        charWrapperEl._hasListeners = true;
        charWrapperEl.addEventListener('click', (e) => {
            e.stopPropagation();
            triggerCharacterReaction();
        });
        charWrapperEl.addEventListener('pointerup', (e) => {
            e.stopPropagation();
        });
    }
}
setupModalEventListeners();

// Lắng nghe sự kiện chuột và chạm trên renderer.domElement (Canvas bỏ qua mọi sự kiện khi thiệp đang mở)
if (renderer && renderer.domElement) {
    renderer.domElement.addEventListener('pointermove', (e) => {
        if (giftModalActive) return; // Bỏ qua sự kiện canvas khi thiệp mở
        pointerState.x = e.clientX;
        pointerState.y = e.clientY;
        pointerState.active = true;
        pointerState.source = e.pointerType || 'mouse';
        pointerState.lastMoveTime = performance.now();
    });

    renderer.domElement.addEventListener('pointerleave', () => {
        if (giftModalActive) return;
        pointerState.x = -1000;
        pointerState.y = -1000;
        pointerState.active = false;
        hoveredGiftId = null;
    });

    // Chỉ cho phép openGift chạy từ pointerdown đặt trực tiếp trên canvas (e.target === renderer.domElement) khi state === 'idle'
    renderer.domElement.addEventListener('pointerdown', (e) => {
        if (giftModalActive || modalState !== 'idle') return;
        if (e.target !== renderer.domElement) return;

        pointerState.x = e.clientX;
        pointerState.y = e.clientY;
        pointerState.active = true;
        pointerState.source = e.pointerType || 'mouse';
        pointerState.lastMoveTime = performance.now();

        // Tính lại hit-test ngay lúc pointerdown, có ân hạn 250ms
        const hitGiftId = performHitTest(e.clientX, e.clientY);
        if (hitGiftId !== null) {
            openGift(hitGiftId);
        } else if (USE_GIFTS) {
            // MỤC 4: Chẩn đoán bấm trượt
            lastClickMiss = { x: e.clientX, y: e.clientY, t: performance.now() };

        }
    });

    renderer.domElement.addEventListener('pointerup', (e) => {
        if (giftModalActive) return;
        if (pointerState.source === 'touch') {
            pointerState.active = false;
            pointerState.x = -1000;
            pointerState.y = -1000;
        }
    });
}

