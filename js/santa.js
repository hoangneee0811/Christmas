// --- 4.1. HỆ THỐNG SANTA BAY & THẢ QUÀ (HIỆU ỨNG NỀN CAO CẤP) ---
// PHẦN B: Hằng số cấu hình & Tỉ lệ offset phía sau xe (đọc từ hình ảnh thực tế)

// Độ sâu Z phía sau cây thông

// Các biến kích thước tính theo khung nhìn màn hình
let visibleHeight = 86.6;
let visibleWidth = 100;
let santaWidth = 20;
let santaAspect = 1440 / 581; // Tỉ lệ thực tế của ảnh PNG Santa 2 tuần lộc (~2.48)
let santaHeight = 20 / santaAspect;
let giftSize = 3.5;

// BỘ TEXTURE DỰ PHÒNG: Vẽ bằng Canvas 2D (giữ nguyên làm phương án dự phòng khi ảnh lỗi hoặc USE_PNG_SLEIGH = false)
function createSleighTextures() {
    const sleighFramesRight = [];
    const sleighFramesLeft = [];

    for (let frame = 0; frame < 3; frame++) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 192;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, 512, 192);

        // Viền phát sáng nổi bật trên nền đen
        ctx.shadowColor = '#ffd166';
        ctx.shadowBlur = 8;

        // 1. Xe trượt tuyết (Sleigh)
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(40, 150);
        ctx.lineTo(160, 150);
        ctx.quadraticCurveTo(185, 150, 190, 125); // mũi vểnh
        ctx.stroke();

        // Chân đỡ xe
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(70, 150); ctx.lineTo(80, 130);
        ctx.moveTo(130, 150); ctx.lineTo(135, 130);
        ctx.stroke();

        // Thùng xe trượt đỏ
        ctx.fillStyle = '#ff4d4d';
        ctx.beginPath();
        ctx.moveTo(50, 100);
        ctx.quadraticCurveTo(45, 130, 75, 130);
        ctx.lineTo(150, 130);
        ctx.quadraticCurveTo(175, 130, 175, 110);
        ctx.quadraticCurveTo(155, 115, 140, 105);
        ctx.quadraticCurveTo(100, 115, 50, 100);
        ctx.closePath();
        ctx.fill();

        // Viền vàng trang trí xe
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Túi quà phía sau xe
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(75, 95, 22, 0, Math.PI * 2);
        ctx.fill();
        // Nơ túi quà đỏ
        ctx.fillStyle = '#ff4d4d';
        ctx.beginPath();
        ctx.arc(75, 72, 6, 0, Math.PI * 2);
        ctx.fill();

        // Ông già Noel (Santa)
        ctx.fillStyle = '#ff4d4d';
        ctx.beginPath();
        ctx.arc(120, 95, 20, 0, Math.PI * 2);
        ctx.fill();

        // Thắt lưng đen & khóa vàng
        ctx.fillStyle = '#222222';
        ctx.fillRect(104, 95, 32, 6);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(116, 94, 8, 8);

        // Khuôn mặt hồng kem
        ctx.fillStyle = '#ffe0bd';
        ctx.beginPath();
        ctx.arc(125, 75, 11, 0, Math.PI * 2);
        ctx.fill();

        // Bộ râu trắng kem mềm mại
        ctx.fillStyle = '#fff3d6';
        ctx.beginPath();
        ctx.moveTo(120, 75);
        ctx.quadraticCurveTo(138, 78, 138, 92);
        ctx.quadraticCurveTo(126, 104, 116, 92);
        ctx.closePath();
        ctx.fill();

        // Mũ Noel đỏ
        ctx.fillStyle = '#ff4d4d';
        ctx.beginPath();
        ctx.moveTo(116, 70);
        ctx.lineTo(135, 70);
        ctx.lineTo(105, 52);
        ctx.closePath();
        ctx.fill();
        // Viền mũ trắng kem
        ctx.fillStyle = '#fff3d6';
        ctx.fillRect(114, 68, 23, 5);
        // Quả bông mũ
        ctx.beginPath();
        ctx.arc(104, 52, 6, 0, Math.PI * 2);
        ctx.fill();

        // Cánh tay Santa cầm dây cương
        ctx.strokeStyle = '#ff4d4d';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(125, 95);
        ctx.lineTo(145, 92);
        ctx.stroke();

        // Dây cương kéo tuần lộc
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(145, 92);
        ctx.quadraticCurveTo(200, 110, 270, 95);
        ctx.quadraticCurveTo(340, 105, 410, 85);
        ctx.stroke();

        // Hàm vẽ tuần lộc với chân chuyển động theo 3 khung hình (0: sải dài, 1: gom lại, 2: sải ngược)
        function drawReindeer(cx, cy, isRudolph, legFrame) {
            ctx.save();
            ctx.translate(cx, cy);

            // Thân tuần lộc (màu vàng ấm)
            ctx.fillStyle = '#ffd166';
            ctx.beginPath();
            ctx.ellipse(0, 0, 32, 16, -0.15, 0, Math.PI * 2);
            ctx.fill();

            // Đuôi vểnh
            ctx.beginPath();
            ctx.moveTo(-30, -5);
            ctx.lineTo(-40, -14);
            ctx.lineTo(-28, 2);
            ctx.fill();

            // Cổ & đầu vươn tới trước
            ctx.beginPath();
            ctx.moveTo(18, -6);
            ctx.lineTo(36, -26);
            ctx.lineTo(54, -20);
            ctx.lineTo(46, -6);
            ctx.lineTo(24, 8);
            ctx.closePath();
            ctx.fill();

            // Tai
            ctx.beginPath();
            ctx.ellipse(30, -28, 7, 3, -0.6, 0, Math.PI * 2);
            ctx.fill();

            // Sừng tuần lộc (màu trắng kem)
            ctx.strokeStyle = '#fff3d6';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(34, -26);
            ctx.lineTo(38, -48);
            ctx.lineTo(48, -56);
            ctx.moveTo(38, -42);
            ctx.lineTo(30, -52);
            ctx.moveTo(38, -36);
            ctx.lineTo(46, -42);
            ctx.stroke();

            // 4 chân tuần lộc theo 3 khung hình chạy thật (phi nước đại)
            ctx.strokeStyle = '#ffd166';
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';

            if (legFrame === 0) {
                // Khung A: chân sải dài ra trước & sau
                ctx.beginPath();
                ctx.moveTo(18, 12); ctx.lineTo(38, 26); ctx.lineTo(52, 22);
                ctx.moveTo(10, 12); ctx.lineTo(26, 30); ctx.lineTo(40, 32);
                ctx.moveTo(-16, 10); ctx.lineTo(-38, 24); ctx.lineTo(-50, 38);
                ctx.moveTo(-24, 8); ctx.lineTo(-42, 16); ctx.lineTo(-58, 26);
                ctx.stroke();
            } else if (legFrame === 1) {
                // Khung B: chân co gập gom lại dưới bụng
                ctx.beginPath();
                ctx.moveTo(18, 12); ctx.lineTo(26, 26); ctx.lineTo(16, 38);
                ctx.moveTo(10, 12); ctx.lineTo(18, 24); ctx.lineTo(8, 34);
                ctx.moveTo(-16, 10); ctx.lineTo(-12, 26); ctx.lineTo(-4, 38);
                ctx.moveTo(-24, 8); ctx.lineTo(-18, 22); ctx.lineTo(-10, 32);
                ctx.stroke();
            } else {
                // Khung C: chân sải ngược (chân trước cắm xuống, chân sau duỗi thẳng)
                ctx.beginPath();
                ctx.moveTo(18, 12); ctx.lineTo(24, 28); ctx.lineTo(28, 42);
                ctx.moveTo(10, 12); ctx.lineTo(14, 24); ctx.lineTo(22, 38);
                ctx.moveTo(-16, 10); ctx.lineTo(-32, 22); ctx.lineTo(-44, 32);
                ctx.moveTo(-24, 8); ctx.lineTo(-38, 18); ctx.lineTo(-50, 24);
                ctx.stroke();
            }

            // Mũi tuần lộc (Rudolph mũi đỏ phát sáng dẫn đầu)
            if (isRudolph) {
                ctx.fillStyle = '#ff3333';
                ctx.shadowColor = '#ff3333';
                ctx.shadowBlur = 15;
                ctx.beginPath();
                ctx.arc(55, -20, 6, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowColor = '#ffd166';
                ctx.shadowBlur = 8;
            } else {
                ctx.fillStyle = '#ffd166';
                ctx.beginPath();
                ctx.arc(55, -20, 3, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.restore();
        }

        // Vẽ 2 chú tuần lộc
        drawReindeer(290, 100, false, frame);
        drawReindeer(425, 90, true, frame); // Rudolph dẫn đầu

        const texRight = new THREE.CanvasTexture(canvas);
        texRight.needsUpdate = true;
        sleighFramesRight.push(texRight);

        // Bản lật gương ngang hướng sang trái
        const canvasFlip = document.createElement('canvas');
        canvasFlip.width = 512;
        canvasFlip.height = 192;
        const ctxFlip = canvasFlip.getContext('2d');
        ctxFlip.translate(512, 0);
        ctxFlip.scale(-1, 1);
        ctxFlip.drawImage(canvas, 0, 0);

        const texLeft = new THREE.CanvasTexture(canvasFlip);
        texLeft.needsUpdate = true;
        sleighFramesLeft.push(texLeft);
    }

    return { sleighFramesRight, sleighFramesLeft };
}

const { sleighFramesRight, sleighFramesLeft } = createSleighTextures();

// Biến lưu trữ texture PNG
let pngSleighTexRight = null;
let pngSleighTexLeft = null;
let isPngLoaded = false;

// Tạo Sprite xe Santa
const santaMaterial = new THREE.SpriteMaterial({
    map: sleighFramesRight[0],
    transparent: true,
    depthWrite: false,
    fog: false
});
const santaSprite = new THREE.Sprite(santaMaterial);
santaSprite.renderOrder = -10;
santaSprite.visible = false;
scene.add(santaSprite);

// PHẦN B: Tải ảnh PNG Santa chất lượng cao bằng THREE.TextureLoader (tương thích cả HTTP localhost và file://)
if (USE_PNG_SLEIGH) {
    const pngLoader = new THREE.TextureLoader();
    pngLoader.load(
        'santa_sleigh.png',
        function (loadedTex) {
            const img = loadedTex.image;
            const w = img.naturalWidth || img.width;
            const h = img.naturalHeight || img.height;
            if (!w || !h) return;

            santaAspect = w / h; // Cập nhật tỉ lệ thực tế từ ảnh (1440/581 ~ 2.48)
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
        },
        undefined,
        function (err) {
            console.warn("⚠️ Không thể tải santa_sleigh.png, tự động dùng bộ texture canvas dự phòng:", err);
            isPngLoaded = false;
        }
    );
}

// PHẦN C: Sửa quầng sáng đục (Warm Glow Halo Sprite) - ánh vàng ấm mờ ảo, không mảng nâu đục
function createGlowTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    // Bán kính 128px: tâm vàng ấm sáng, giảm dần và về đúng alpha 0 ở mép
    const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0.0, 'rgba(255, 220, 130, 0.9)');
    grad.addColorStop(0.4, 'rgba(255, 190, 90, 0.3)');
    grad.addColorStop(1.0, 'rgba(255, 190, 90, 0.0)'); // Về đúng 0 ở mép để không lộ viền
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    return texture;
}

const glowMaterial = new THREE.SpriteMaterial({
    map: createGlowTexture(),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.22, // Opacity chuẩn 0.22 theo Phần C
    fog: false
});
const glowSprite = new THREE.Sprite(glowMaterial);
glowSprite.renderOrder = -12; // Nằm phía sau xe Santa
glowSprite.visible = false;
scene.add(glowSprite);

// Tạo 5 biến thể texture hộp quà (dự phòng bằng Canvas 2D)
function createGiftCanvasTextures() {
    const palette = [
        { box: '#ff4d4d', ribbon: '#ffd166' }, // Đỏ - Nơ vàng
        { box: '#2ec4b6', ribbon: '#ff4d4d' }, // Xanh lá - Nơ đỏ
        { box: '#4361ee', ribbon: '#fff3d6' }, // Xanh dương - Nơ kem
        { box: '#ffd166', ribbon: '#ff4d4d' }, // Vàng ấm - Nơ đỏ
        { box: '#b5179e', ribbon: '#ffd166' }  // Tím - Nơ vàng
    ];

    return palette.map(colors => {
        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');

        // Thân hộp vuông bo góc
        ctx.fillStyle = colors.box;
        ctx.shadowColor = colors.ribbon;
        ctx.shadowBlur = 6;
        const x = 10, y = 14, w = 44, h = 44, r = 4;
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
        ctx.fill();

        // Ruy băng chữ thập
        ctx.fillStyle = colors.ribbon;
        ctx.fillRect(28, 14, 8, 44);
        ctx.fillRect(10, 32, 44, 8);

        // Nơ trên nắp hộp
        ctx.beginPath();
        ctx.ellipse(26, 12, 6, 3, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(38, 12, 6, 3, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(32, 13, 3, 0, Math.PI * 2);
        ctx.fill();

        const texture = new THREE.CanvasTexture(canvas);
        texture.needsUpdate = true;
        return texture;
    });
}

// YÊU CẦU 1: Bộ 5 texture hộp quà (PNG minh họa đồng bộ với xe Santa)
let giftTextures = createGiftCanvasTextures(); // Khởi tạo bằng canvas dự phòng
let isGiftsPngLoaded = false;

const giftsLoader = new THREE.TextureLoader();
giftsLoader.load(
    'gifts.png',
    function (loadedTex) {
        const img = loadedTex.image;
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) return;

        // Cắt ảnh 5 hộp quà thành 5 texture riêng biệt (tỷ lệ 1:1 chuẩn xác)
        const pngGiftTextures = [];
        const boxCount = 5;
        const sliceW = w / boxCount;

        for (let b = 0; b < boxCount; b++) {
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(sliceW);
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, b * sliceW, 0, sliceW, h, 0, 0, canvas.width, canvas.height);

            const tex = new THREE.CanvasTexture(canvas);
            tex.minFilter = THREE.LinearFilter;
            tex.generateMipmaps = false;
            if (renderer.outputEncoding) {
                tex.encoding = renderer.outputEncoding;
            }
            tex.needsUpdate = true;
            pngGiftTextures.push(tex);
        }

        giftTextures = pngGiftTextures;
        isGiftsPngLoaded = true;

        // Cập nhật lại map cho các sprite quà trong pool
        for (let i = 0; i < MAX_GIFTS; i++) {
            if (giftPool[i]) {
                giftPool[i].sprite.material.map = giftTextures[i % giftTextures.length];
                giftPool[i].sprite.material.needsUpdate = true;
            }
        }
    },
    undefined,
    function (err) {
        console.warn("⚠️ Không thể tải gifts.png, tiếp tục dùng bộ hộp quà canvas dự phòng:", err);
        isGiftsPngLoaded = false;
    }
);

// Pool tối đa 15 món quà rơi với chiều sâu 3D
const giftPool = [];
for (let i = 0; i < MAX_GIFTS; i++) {
    const mat = new THREE.SpriteMaterial({
        map: giftTextures[i % giftTextures.length],
        transparent: true,
        depthWrite: false,
        fog: false
    });
    const spr = new THREE.Sprite(mat);
    spr.renderOrder = -10;
    spr.visible = false;
    scene.add(spr);

    giftPool.push({
        sprite: spr,
        active: false,
        baseX: 0,
        vx: 0,
        vy: 0,
        rotSpeed: 0,
        life: 0,
        maxLife: 3.0,
        swayFreq: 0,
        swayPhase: 0,
        swayAmp: 0,
        elapsed: 0,
        trailTimer: 0,
        baseOpacity: 1.0
    });
}

// Hàm cập nhật kích thước xe Santa và quà rơi theo tỷ lệ màn hình thực tế
function updateSantaSize() {
    const distance = camera.position.z - SANTA_Z; // 50 - (-25) = 75
    visibleHeight = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * distance;
    visibleWidth = visibleHeight * camera.aspect;

    // Chiều rộng xe = 18% chiều rộng màn hình nhìn thấy
    santaWidth = visibleWidth * 0.18;
    // Chiều cao lấy từ aspect thực tế (từ ảnh PNG hoặc 512/192 của canvas)
    const currentAspect = (isPngLoaded && USE_PNG_SLEIGH) ? santaAspect : (512 / 192);
    santaHeight = santaWidth / currentAspect;

    // Chiều rộng quà cơ bản = 3.5% chiều rộng màn hình nhìn thấy
    giftSize = visibleWidth * 0.035;

    if (santaSprite) {
        santaSprite.scale.set(santaWidth, santaHeight, 1);
    }

    if (glowSprite) {
        // Quầng sáng rộng gấp 1.3 lần chiều rộng xe
        glowSprite.scale.set(santaWidth * 1.3, santaWidth * 1.3, 1);
    }
}
updateSantaSize(); // Khởi tạo kích thước ban đầu

// Pool hạt lấp lánh (Sparkle trail) 300 hạt (dùng chung cho đuôi xe, vệt quà, tia nổ tan)
const trailGeo = new THREE.BufferGeometry();
const trailPositions = new Float32Array(TRAIL_COUNT * 3);
const trailColors = new Float32Array(TRAIL_COUNT * 3);
const trailParticles = [];

for (let i = 0; i < TRAIL_COUNT; i++) {
    trailPositions[i * 3] = 0;
    trailPositions[i * 3 + 1] = -9999;
    trailPositions[i * 3 + 2] = SANTA_Z;
    trailColors[i * 3] = 0;
    trailColors[i * 3 + 1] = 0;
    trailColors[i * 3 + 2] = 0;

    trailParticles.push({
        active: false,
        life: 0,
        maxLife: 1.0,
        vx: 0,
        vy: 0,
        vz: 0
    });
}
trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));

const trailMat = new THREE.PointsMaterial({
    size: 5.8, // Tăng khoảng 1.6 lần (3.6 -> 5.8) để nhìn rõ nét và lấp lánh trên nền đen
    map: createSoftCircleTexture(), // Tái sử dụng texture tròn mềm
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexColors: true
});
const trailPoints = new THREE.Points(trailGeo, trailMat);
trailPoints.renderOrder = -4; // Sau cây và quà
scene.add(trailPoints);

// Hàm phát sinh 1 hạt lấp lánh từ pool
function spawnParticle(x, y, z, vx, vy, vz, maxLife) {
    for (let i = 0; i < TRAIL_COUNT; i++) {
        if (!trailParticles[i].active) {
            const p = trailParticles[i];
            p.active = true;
            p.maxLife = maxLife;
            p.life = maxLife;
            p.vx = vx;
            p.vy = vy;
            p.vz = vz;

            const i3 = i * 3;
            trailPositions[i3] = x;
            trailPositions[i3 + 1] = y;
            trailPositions[i3 + 2] = z;

            trailColors[i3] = 1.0;
            trailColors[i3 + 1] = 0.82;
            trailColors[i3 + 2] = 0.40;
            return;
        }
    }
}

// Máy trạng thái Santa: 'waiting' và 'flying'
let santaState = 'waiting';
let santaTimer = 3.0; // Xuất hiện lượt đầu sau 3 giây
let flightTime = 0;
let santaAnimTimer = 0;
let santaDirection = Math.random() < 0.5 ? 1 : -1; // 1: trái -> phải, -1: phải -> trái
let startX = 0;
let endX = 0;
let baseY = 31;
let dropGiftTimer = 0.5;
let santaCurrentRot = 0;
let tailEmitAcc = 0;

// PHẦN D: Hàm gọi Santa bay ngay lập tức (khi nhấn phím S)
function triggerSantaFlight() {
    if (santaState === 'flying') return; // Nếu đang bay thì bỏ qua

    santaState = 'flying';
    flightTime = 0;
    santaAnimTimer = 0;
    santaCurrentRot = 0;
    tailEmitAcc = 0;
    santaDirection = -santaDirection; // Xen kẽ hướng bay

    updateSantaSize();
    const halfW = visibleWidth / 2;
    baseY = camera.position.y + visibleHeight * 0.31; // Nâng cao hơn 9% để luôn bay phía trên ngôi sao đỉnh cây

    if (santaDirection === 1) {
        startX = -halfW - santaWidth * 0.6;
        endX = halfW + santaWidth * 0.6;
        if (isPngLoaded && USE_PNG_SLEIGH) {
            santaSprite.material.map = pngSleighTexRight;
        } else {
            santaSprite.material.map = sleighFramesRight[0];
        }
    } else {
        startX = halfW + santaWidth * 0.6;
        endX = -halfW - santaWidth * 0.6;
        if (isPngLoaded && USE_PNG_SLEIGH) {
            santaSprite.material.map = pngSleighTexLeft;
        } else {
            santaSprite.material.map = sleighFramesLeft[0];
        }
    }
    santaSprite.material.needsUpdate = true;
    santaSprite.scale.set(santaWidth, santaHeight, 1);
    santaSprite.position.set(startX, baseY, SANTA_Z);
    santaSprite.visible = true;

    glowSprite.position.set(startX, baseY, SANTA_Z - 0.2);
    glowSprite.visible = true;

    dropGiftTimer = 0.4 + Math.random() * 0.3;
}

// Hàm thả quà tại vị trí túi quà phía SAU xe (sử dụng GIFT_DROP_OFFSET chuẩn xác)
function dropGift(currentX, currentY) {
    const gift = giftPool.find(g => !g.active);
    if (!gift) return;

    // 1. Điểm thả: luôn ở phía SAU và hơi DƯỚI thân xe theo hướng bay
    const dropX = currentX - santaDirection * (santaWidth * GIFT_DROP_OFFSET);
    const dropY = currentY - santaHeight * 0.45;

    // 2. Chiều sâu ngẫu nhiên trong khoảng SANTA_Z ± 8 đơn vị
    const depthOffset = (Math.random() - 0.5) * 16.0;
    const gz = SANTA_Z + depthOffset;
    const tz = (depthOffset + 8.0) / 16.0; // 0 (xa nhất) -> 1 (gần nhất)

    // 3. Món càng xa thì nhỏ hơn và mờ hơn
    const scaleFactor = 0.7 + tz * 0.45; // 0.7 -> 1.15
    const actualSize = giftSize * scaleFactor;
    gift.baseOpacity = 0.6 + tz * 0.4; // 0.6 -> 1.0

    gift.sprite.material.map = giftTextures[Math.floor(Math.random() * giftTextures.length)];
    gift.sprite.scale.set(actualSize, actualSize, 1.0);
    gift.sprite.position.set(dropX, dropY, gz);
    gift.sprite.renderOrder = -15 + Math.round(tz * 10); // Sắp xếp độ sâu: -15 đến -5

    // 4. Vận tốc ban đầu: ngang chỉ ~5-8% vận tốc xe, rơi xuống rõ rệt (Yêu cầu 2)
    const u = Math.min(1.0, flightTime / FLIGHT_DURATION);
    const dProg = 1.0 - 0.28 * Math.cos(Math.PI * 2 * u);
    const sleighVx = ((endX - startX) / FLIGHT_DURATION) * dProg;
    gift.vx = sleighVx * (0.05 + Math.random() * 0.03); // 5% đến 8% vận tốc xe
    gift.vy = -0.8 - Math.random() * 0.8;

    // 5. Đung đưa & xoay
    gift.baseX = dropX;
    gift.elapsed = 0;
    gift.swayFreq = 2.5 + Math.random() * 3.0;
    gift.swayPhase = Math.random() * Math.PI * 2;
    gift.swayAmp = 0.2 + Math.random() * 0.35;
    gift.rotSpeed = (Math.random() - 0.5) * 3.0;

    // 6. Tuổi thọ 2.5 đến 3.5 giây
    gift.maxLife = 2.5 + Math.random() * 1.0;
    gift.life = gift.maxLife;
    gift.trailTimer = 0.05;

    gift.sprite.material.opacity = gift.baseOpacity;
    gift.sprite.material.rotation = Math.random() * Math.PI * 2;
    gift.sprite.visible = true;
    gift.active = true;
}

// Hàm cập nhật Santa, quà rơi và đuôi lấp lánh (gọi mỗi frame từ animate)
function animateSanta(delta) {
    let currentX = 0;
    let currentY = 0;

    // 1. Cập nhật trạng thái xe Santa
    if (santaState === 'waiting') {
        santaTimer -= delta;
        glowSprite.visible = false;
        if (santaTimer <= 0) {
            triggerSantaFlight();
        }
    } else if (santaState === 'flying') {
        flightTime += delta;
        const u = Math.min(1.0, flightTime / FLIGHT_DURATION);

        // Tốc độ có easing (tăng tốc nhẹ đầu chặng, ổn định giữa, giảm nhẹ cuối chặng)
        const progress = u - (0.28 / (Math.PI * 2)) * Math.sin(Math.PI * 2 * u);
        const dProg = 1.0 - 0.28 * Math.cos(Math.PI * 2 * u);
        const currentVx = ((endX - startX) / FLIGHT_DURATION) * dProg;

        // Quỹ đạo: đường cong sin chồng sin
        const wave = Math.sin(progress * Math.PI * 3.5) * 2.2 + Math.sin(progress * Math.PI * 7.0) * 0.8;
        const dWaveDt = (Math.cos(progress * Math.PI * 3.5) * (Math.PI * 3.5 * 2.2) + Math.cos(progress * Math.PI * 7.0) * (Math.PI * 7.0 * 0.8)) * (dProg / FLIGHT_DURATION);

        // Nhấp nhô nhỏ (bobbing) theo nhịp phi (khoảng 5Hz khi dùng ảnh PNG, biên độ 1.2% visibleHeight)
        const trotFreq = (isPngLoaded && USE_PNG_SLEIGH) ? (Math.PI * 2 * 5.0) : ((Math.PI * 2) / 0.36);
        const bobAmp = visibleHeight * 0.012;
        const bobbing = Math.sin(flightTime * trotFreq) * bobAmp;
        const dBobDt = Math.cos(flightTime * trotFreq) * trotFreq * bobAmp;

        currentX = startX + (endX - startX) * progress;
        currentY = baseY + wave + bobbing;
        const currentVy = dWaveDt + dBobDt;

        santaSprite.position.set(currentX, currentY, SANTA_Z);

        // PHẦN B: Co giãn rất nhẹ theo nhịp phi khi dùng ảnh PNG tĩnh
        if (isPngLoaded && USE_PNG_SLEIGH) {
            const gallopCycle = Math.sin(flightTime * trotFreq);
            const scaleY = santaHeight * (1.0 + gallopCycle * 0.02);
            const scaleX = santaWidth * (1.0 - gallopCycle * 0.01);
            santaSprite.scale.set(scaleX, scaleY, 1.0);
        }

        // PHẦN C: Quầng sáng ấm đi theo xe, dao động độ sáng rất nhẹ theo nhịp chạy (±15%)
        glowSprite.position.set(currentX, currentY, SANTA_Z - 0.2);
        glowSprite.visible = true;
        glowMaterial.opacity = 0.22 * (1.0 + Math.sin(flightTime * trotFreq) * 0.15);

        // Nghiêng thân: material.rotation theo hướng di chuyển, kẹp ±0.3 rad, làm mượt bằng lerp 0.1
        const rawRot = Math.atan2(currentVy * santaDirection, Math.abs(currentVx));
        const targetRot = Math.max(-0.3, Math.min(0.3, rawRot));
        santaCurrentRot += (targetRot - santaCurrentRot) * 0.1;
        santaSprite.material.rotation = santaCurrentRot;

        // Xe nhấp nháy nhẹ: opacity dao động trong khoảng 0.92 đến 1.0
        santaSprite.material.opacity = 0.96 + Math.sin(flightTime * 14.0) * 0.04;

        // Đổi texture theo hướng và loại texture
        if (isPngLoaded && USE_PNG_SLEIGH) {
            const targetPng = (santaDirection === 1) ? pngSleighTexRight : pngSleighTexLeft;
            if (santaSprite.material.map !== targetPng) {
                santaSprite.material.map = targetPng;
                santaSprite.material.needsUpdate = true;
            }
        } else {
            // Dùng texture canvas 3 khung hình dự phòng
            santaAnimTimer += delta;
            const seqIdx = Math.floor(santaAnimTimer / 0.09) % 4;
            const targetFrame = FRAME_SEQ[seqIdx];
            const targetMap = (santaDirection === 1) ? sleighFramesRight[targetFrame] : sleighFramesLeft[targetFrame];
            if (santaSprite.material.map !== targetMap) {
                santaSprite.material.map = targetMap;
                santaSprite.material.needsUpdate = true;
            }
        }

        // Thả quà rơi
        dropGiftTimer -= delta;
        if (dropGiftTimer <= 0) {
            dropGift(currentX, currentY);
            dropGiftTimer = 0.4 + Math.random() * 0.3;
        }

        // Đuôi xe phát ra ~120 hạt/giây (tăng 2 lần theo Yêu cầu 3) từ PHÍA SAU thân xe
        tailEmitAcc += delta * 120;
        while (tailEmitAcc >= 1.0) {
            tailEmitAcc -= 1.0;
            const tailX = currentX - santaDirection * (santaWidth * TAIL_OFFSET) + (Math.random() - 0.5) * 0.6;
            const tailY = currentY - santaHeight * 0.2 + (Math.random() - 0.5) * 0.6;
            const tailZ = SANTA_Z + (Math.random() - 0.5) * 0.8;
            spawnParticle(
                tailX,
                tailY,
                tailZ,
                -santaDirection * (1.5 + Math.random() * 2.0),
                (Math.random() - 0.5) * 1.2,
                (Math.random() - 0.5) * 0.8,
                1.0 + Math.random() * 0.4
            );
        }

        // Kết thúc lượt bay
        if (flightTime >= FLIGHT_DURATION) {
            santaState = 'waiting';
            santaSprite.visible = false;
            glowSprite.visible = false;
            santaTimer = 5.0 + Math.random() * 5.0; // Chờ 5 - 10 giây
        }
    }

    // 2. Cập nhật quà rơi (đung đưa nhẹ như gió, rơi thẳng hơn rõ rệt - Yêu cầu 2)
    for (let i = 0; i < MAX_GIFTS; i++) {
        const gift = giftPool[i];
        if (gift.active) {
            gift.elapsed += delta;
            gift.vy -= 9.9 * delta; // Trọng lực tăng ~1.8 lần (5.5 -> 9.9) để quà rơi thẳng xuống rõ rệt
            gift.vx *= 0.985; // Cản gió để dần rơi thẳng
            gift.baseX += gift.vx * delta;

            // Dao động ngang đung đưa như có gió: sin(t * freq + phase) * amp
            gift.sprite.position.x = gift.baseX + Math.sin(gift.elapsed * gift.swayFreq + gift.swayPhase) * gift.swayAmp;
            gift.sprite.position.y += gift.vy * delta;

            // Vận tốc góc giảm dần theo thời gian
            gift.rotSpeed *= 0.985;
            gift.sprite.material.rotation += gift.rotSpeed * delta;

            // Mỗi món quà có 1 vệt sáng nhỏ phía sau mỗi 0.05s
            gift.trailTimer -= delta;
            if (gift.trailTimer <= 0) {
                gift.trailTimer = 0.05;
                spawnParticle(
                    gift.sprite.position.x,
                    gift.sprite.position.y + giftSize * 0.25,
                    gift.sprite.position.z,
                    (Math.random() - 0.5) * 0.4,
                    0.2 + Math.random() * 0.4,
                    (Math.random() - 0.5) * 0.4,
                    0.45 + Math.random() * 0.2
                );
            }

            gift.life -= delta;

            // Mờ dần trong 0.8 giây cuối
            if (gift.life < 0.8) {
                gift.sprite.material.opacity = Math.max(0, (gift.life / 0.8) * gift.baseOpacity);
            }

            // Hết tuổi thọ: phát ra 6 đến 8 hạt lấp lánh nhỏ tại vị trí đó rồi gỡ quà
            if (gift.life <= 0) {
                const burstCount = 6 + Math.floor(Math.random() * 3);
                for (let b = 0; b < burstCount; b++) {
                    const angle = Math.random() * Math.PI * 2;
                    const spd = 1.0 + Math.random() * 2.2;
                    spawnParticle(
                        gift.sprite.position.x,
                        gift.sprite.position.y,
                        gift.sprite.position.z,
                        Math.cos(angle) * spd,
                        Math.sin(angle) * spd + 0.4,
                        (Math.random() - 0.5) * 1.5,
                        0.5 + Math.random() * 0.35
                    );
                }
                gift.active = false;
                gift.sprite.visible = false;
            }
        }
    }

    // 3. Cập nhật 300 hạt lấp lánh (đổi màu vàng -> trắng kem -> đỏ nhạt, nhỏ dần và mờ dần)
    let trailNeedsUpdate = false;
    for (let i = 0; i < TRAIL_COUNT; i++) {
        const p = trailParticles[i];
        if (p.active) {
            p.life -= delta;
            const i3 = i * 3;
            if (p.life <= 0) {
                p.active = false;
                trailPositions[i3 + 1] = -9999;
                trailColors[i3] = 0;
                trailColors[i3 + 1] = 0;
                trailColors[i3 + 2] = 0;
            } else {
                p.vx *= 0.98;
                p.vy *= 0.98;
                p.vz *= 0.98;
                trailPositions[i3] += p.vx * delta;
                trailPositions[i3 + 1] += p.vy * delta;
                trailPositions[i3 + 2] += p.vz * delta;

                // u từ 0 (mới sinh) đến 1 (sắp tắt)
                const u = 1.0 - (p.life / p.maxLife);
                let r, g, b;
                if (u < 0.4) {
                    const t = u / 0.4;
                    r = 1.0;
                    g = 0.82 + t * (0.95 - 0.82);
                    b = 0.40 + t * (0.84 - 0.40);
                } else {
                    const t = (u - 0.4) / 0.6;
                    r = 1.0;
                    g = 0.95 - t * (0.95 - 0.54);
                    b = 0.84 - t * (0.84 - 0.54);
                }
                const alpha = Math.max(0, Math.pow(1.0 - u, 1.2));
                trailColors[i3] = r * alpha;
                trailColors[i3 + 1] = g * alpha;
                trailColors[i3 + 2] = b * alpha;
            }
            trailNeedsUpdate = true;
        }
    }
    if (trailNeedsUpdate) {
        trailGeo.attributes.position.needsUpdate = true;
        trailGeo.attributes.color.needsUpdate = true;
    }
}


