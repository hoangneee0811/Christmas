// --- 1. SETUP THREE.JS ---
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
const TREE_FOG_DENSITY = 0.015;
scene.fog = new THREE.FogExp2(0x010103, TREE_FOG_DENSITY);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.z = 50;
camera.position.y = 5;

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(RENDER_PR);
renderer.autoClearColor = false;
container.appendChild(renderer.domElement);

// Lấy thông tin GPU một lần để hiển thị ở bảng P và phát hiện vẽ bằng CPU
const gl = renderer.getContext();
const glDebugExt = gl ? gl.getExtension('WEBGL_debug_renderer_info') : null;
const gpuName = gl
    ? String(glDebugExt ? gl.getParameter(glDebugExt.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))
    : 'unknown';
const gpuNameShort = gpuName.length > 60 ? gpuName.slice(0, 60) : gpuName;
const isSoftwareRender = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpuName);

const ambientLight = new THREE.AmbientLight(0xffffff, 1.0);
scene.add(ambientLight);

const treeContainer = new THREE.Group();
scene.add(treeContainer);
const textureLoader = new THREE.TextureLoader();
textureLoader.crossOrigin = 'Anonymous';

// --- 2. TẠO CÂY THÔNG 120.000 HẠT (RẢI HẠT ĐỀU & CÂN BẰNG MÀU) ---

const geometry = new THREE.BufferGeometry();
const positions = new Float32Array(particleCount * 3);
const colors = new Float32Array(particleCount * 3);
const sizes = new Float32Array(particleCount);

// Màu thân cây và tỉ lệ hạt trang trí: đỏ 40%, vàng 40%, trắng 20%.
const colorGreen = new THREE.Color(0x2fb34f);
const colorDecor = [
    new THREE.Color(0xFF0000), new THREE.Color(0xFF0000),
    new THREE.Color(0xFFD700), new THREE.Color(0xFFD700),
    new THREE.Color(0xFFFFFF)
];

for (let i = 0; i < particleCount; i++) {
    const ix = i * 3;
    const angle = i * 0.002 + Math.random() * 0.1;

    // Giảm dồn hạt ở chóp cây.
    const h = 40 * (1 - Math.pow(Math.random(), 0.7));
    const y = h - 20;
    const maxRadius = (40 - h) * 0.45;

    // Rải hạt đều theo diện tích mặt cắt.
    const radius = Math.sqrt(Math.random()) * maxRadius;

    positions[ix] = radius * Math.cos(angle) + (Math.random() - 0.5);
    positions[ix + 1] = y;
    positions[ix + 2] = radius * Math.sin(angle) + (Math.random() - 0.5);

    let color = colorGreen;
    let size = 0.8;
    const rand = Math.random();

    if (rand > 0.96) {
        color = colorDecor[Math.floor(Math.random() * colorDecor.length)];
        size = 1.3;
    }

    colors[ix] = color.r; colors[ix + 1] = color.g; colors[ix + 2] = color.b;
    sizes[i] = size;
}
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
// Shader mềm chống cháy trắng cho thân cây.
const particleMaterial = new THREE.ShaderMaterial({
    vertexShader: document.getElementById('vertexShader').textContent,
    fragmentShader: document.getElementById('fragmentShaderSoft').textContent,
    uniforms: { uIntensity: { value: TREE_INTENSITY }, uPointScale: { value: 1.0 } },
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true
});
const treeParticles = new THREE.Points(geometry, particleMaterial);
treeContainer.add(treeParticles);

// --- 2.1. NGÔI SAO RỖNG RUỘT BẰNG ĐÈN HẠT TRÊN ĐỈNH CÂY (VIỆC 2) ---
// Hằng số bán kính ngôi sao
// Hai chân dưới của sao nằm sát chóp cây (đỉnh cây tại y = 20): y = 19.6 + STAR_RADIUS * 0.81 (không có cuống)

// 1. Tọa độ 10 đỉnh của viền ngoài và 10 đỉnh của viền trong (sao 5 cánh hướng đỉnh lên trên)
const starOuterVerts = [];
const starInnerVerts = [];
for (let i = 0; i < 10; i++) {
    const angle = Math.PI / 2 - (i * Math.PI / 5);
    const rOut = (i % 2 === 0) ? STAR_RADIUS : STAR_INNER;
    starOuterVerts.push(new THREE.Vector2(Math.cos(angle) * rOut, Math.sin(angle) * rOut));

    const rIn = (i % 2 === 0) ? STAR_INNER_RADIUS : STAR_INNER_INNER;
    starInnerVerts.push(new THREE.Vector2(Math.cos(angle) * rIn, Math.sin(angle) * rIn));
}

// Mảng chứa các thuộc tính hạt (position, color, size)
const starPointsData = [];
const colOuter = new THREE.Color(0xffc83d); // Màu vàng viền ngoài
const colInner = new THREE.Color(0xffd966); // Màu vàng nhạt viền trong
const colRib = new THREE.Color(0xe6a800);   // Màu vàng đậm cho nan nối
const colCenter = new THREE.Color(0xfff3c0);// Màu kem cho sao nhỏ ở tâm
const colTip = new THREE.Color(0xfff8dc);   // Màu trắng kem sáng cho 5 mũi sao

// A. Viền ngoài: nội suy dọc 10 cạnh, bước nhảy ~0.22 - 0.25 thế giới, màu #ffc83d, size 0.9, z in [-0.25, 0.25]
for (let i = 0; i < 10; i++) {
    const vA = starOuterVerts[i];
    const vB = starOuterVerts[(i + 1) % 10];
    const segDist = vA.distanceTo(vB);
    const steps = Math.max(1, Math.round(segDist / 0.235));
    for (let s = 0; s < steps; s++) {
        const t = s / steps;
        starPointsData.push({
            x: (1 - t) * vA.x + t * vB.x,
            y: (1 - t) * vA.y + t * vB.y,
            z: (Math.random() - 0.5) * 0.5,
            color: colOuter,
            size: 0.9
        });
    }
}

// B. Viền trong: sao 5 cánh đồng tâm, nội suy dọc 10 cạnh, màu #ffd966, size 0.8, z in [-0.25, 0.25]
for (let i = 0; i < 10; i++) {
    const vA = starInnerVerts[i];
    const vB = starInnerVerts[(i + 1) % 10];
    const segDist = vA.distanceTo(vB);
    const steps = Math.max(1, Math.round(segDist / 0.235));
    for (let s = 0; s < steps; s++) {
        const t = s / steps;
        starPointsData.push({
            x: (1 - t) * vA.x + t * vB.x,
            y: (1 - t) * vA.y + t * vB.y,
            z: (Math.random() - 0.5) * 0.5,
            color: colInner,
            size: 0.8
        });
    }
}

// C. 5 nan nối mũi sao trong ra mũi sao ngoài, màu #e6a800, size 0.7, z in [-0.25, 0.25]
for (let k = 0; k < 5; k++) {
    const tipIdx = k * 2;
    const pIn = starInnerVerts[tipIdx];
    const pOut = starOuterVerts[tipIdx];
    const segDist = pOut.distanceTo(pIn);
    const steps = Math.max(1, Math.round(segDist / 0.235));
    // Bỏ s = 0 và s = steps để tránh trùng lặp đỉnh viền
    for (let s = 1; s < steps; s++) {
        const t = s / steps;
        starPointsData.push({
            x: (1 - t) * pIn.x + t * pOut.x,
            y: (1 - t) * pIn.y + t * pOut.y,
            z: (Math.random() - 0.5) * 0.5,
            color: colRib,
            size: 0.7
        });
    }
}

// D. Sao nhỏ đặc ở tâm: khoảng 25 hạt tập trung gần tâm, màu #fff3c0, size 1.0, z in [-0.25, 0.25]
for (let i = 0; i < 25; i++) {
    const r = Math.sqrt(Math.random()) * 0.42;
    const theta = Math.random() * Math.PI * 2;
    starPointsData.push({
        x: Math.cos(theta) * r,
        y: Math.sin(theta) * r,
        z: (Math.random() - 0.5) * 0.5,
        color: colCenter,
        size: 1.0
    });
}

// E. Ở 5 mũi sao ngoài mỗi mũi thêm 4 hạt sáng hơn, màu #fff8dc, size 1.5, z in [-0.25, 0.25]
for (let k = 0; k < 5; k++) {
    const tip = starOuterVerts[k * 2];
    for (let j = 0; j < 4; j++) {
        const r = Math.random() * 0.12;
        const theta = Math.random() * Math.PI * 2;
        starPointsData.push({
            x: tip.x + Math.cos(theta) * r,
            y: tip.y + Math.sin(theta) * r,
            z: (Math.random() - 0.5) * 0.5,
            color: colTip,
            size: 1.5
        });
    }
}

// 2. Đưa dữ liệu vào BufferGeometry
const starGeom = new THREE.BufferGeometry();
const totalStarParticles = starPointsData.length;
const sPositions = new Float32Array(totalStarParticles * 3);
const sColors = new Float32Array(totalStarParticles * 3);
const sSizes = new Float32Array(totalStarParticles);

for (let i = 0; i < totalStarParticles; i++) {
    const pt = starPointsData[i];
    const ix = i * 3;
    sPositions[ix] = pt.x;
    sPositions[ix + 1] = pt.y;
    sPositions[ix + 2] = pt.z;

    sColors[ix] = pt.color.r;
    sColors[ix + 1] = pt.color.g;
    sColors[ix + 2] = pt.color.b;

    sSizes[i] = pt.size;
}

starGeom.setAttribute('position', new THREE.BufferAttribute(sPositions, 3));
starGeom.setAttribute('aColor', new THREE.BufferAttribute(sColors, 3));
starGeom.setAttribute('aSize', new THREE.BufferAttribute(sSizes, 1));

// 3. ShaderMaterial RIÊNG cho sao (dùng vertexShader, fragmentShaderSoft, uIntensity = STAR_INTENSITY)
const starParticleMaterial = new THREE.ShaderMaterial({
    vertexShader: document.getElementById('vertexShader').textContent,
    fragmentShader: document.getElementById('fragmentShaderSoft').textContent,
    uniforms: {
        uIntensity: { value: STAR_INTENSITY },
        uPointScale: { value: 1.0 }
    },
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true
});

const starPoints = new THREE.Points(starGeom, starParticleMaterial);
starPoints.position.set(0, STAR_POS_Y, 0); // Hai chân dưới đặt sát chóp cây (y = 20)
starPoints.renderOrder = 10;
treeContainer.add(starPoints);

// 4. Ánh sáng nhẹ: Quầng sáng Sprite radial gradient vàng ấm (alpha về ĐÚNG 0 ở mép)
function createStarGlowTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255, 235, 175, 0.85)'); // Vàng ấm ở tâm
    grad.addColorStop(0.3, 'rgba(255, 195, 80, 0.45)');
    grad.addColorStop(0.65, 'rgba(255, 150, 30, 0.12)');
    grad.addColorStop(1, 'rgba(255, 130, 0, 0.0)');   // Về ĐÚNG alpha 0 ở mép
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
}

const starGlowTex = createStarGlowTexture();
const starGlowMat = new THREE.SpriteMaterial({
    map: starGlowTex,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    opacity: 0.27 // Dao động 0.22 đến 0.32
});
const starGlowSprite = new THREE.Sprite(starGlowMat);
const glowSize = (STAR_RADIUS * 2.0) * 2.2; // Kích thước khoảng 2.2 lần đường kính sao
starGlowSprite.scale.set(glowSize, glowSize, 1.0);
starGlowSprite.position.set(0, STAR_POS_Y, 0); // Cùng tâm với sao
starGlowSprite.renderOrder = 9;
treeContainer.add(starGlowSprite);

// 5. Lóe sáng: tia lóe 4 cánh mảnh trắng kem, Additive, sáng rồi tắt trong 0.4s tại mũi sao ngẫu nhiên
function createSmallFlareTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const cx = 32, cy = 32;

    function drawSpike(len, w) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - len);
        ctx.lineTo(cx + w, cy);
        ctx.lineTo(cx, cy + len);
        ctx.lineTo(cx - w, cy);
        ctx.closePath();
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, len);
        g.addColorStop(0, 'rgba(255, 255, 255, 1.0)');     // Trắng kem
        g.addColorStop(0.35, 'rgba(255, 250, 225, 0.75)');
        g.addColorStop(1, 'rgba(255, 240, 185, 0.0)');
        ctx.fillStyle = g;
        ctx.fill();
    }
    drawSpike(24, 3.0);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 2);
    ctx.translate(-cx, -cy);
    drawSpike(24, 3.0);
    ctx.restore();

    const centerG = ctx.createRadialGradient(cx, cy, 0, cx, cy, 5);
    centerG.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    centerG.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = centerG;
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();

    return new THREE.CanvasTexture(canvas);
}

const flareTex = createSmallFlareTexture();
const flareMat = new THREE.SpriteMaterial({
    map: flareTex,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    opacity: 0.0
});
const flareSprite = new THREE.Sprite(flareMat);
flareSprite.scale.set(1.4, 1.4, 1.0);
flareSprite.renderOrder = 11;
flareSprite.visible = false;
starPoints.add(flareSprite); // Thêm làm con của starPoints để xoay cùng sao

// 5 mũi sao ngoài (đỉnh chẵn: 0, 2, 4, 6, 8)
const starTipCoords = [
    starOuterVerts[0],
    starOuterVerts[2],
    starOuterVerts[4],
    starOuterVerts[6],
    starOuterVerts[8]
];

let starAnimTime = 0;
let flareTimer = 2.0 + Math.random() * 2.0; // Mỗi 2 đến 4 giây một lần (ngẫu nhiên)
let flareAnimTime = 0;
let isFlaring = false;

function animateTreeStar(delta) {
    starAnimTime += delta;

    // Luôn hướng mặt về camera: triệt tiêu góc xoay Y của treeContainer
    starPoints.rotation.y = -treeContainer.rotation.y;
    // Lắc nhẹ rotation.z = Math.sin(t * 1.2) * 0.05
    starPoints.rotation.z = Math.sin(starAnimTime * 1.2) * 0.05;

    // Nhấp nháy toàn sao theo uIntensity: uIntensity = STAR_INTENSITY * (1.0 + Math.sin(t * 2.4) * 0.12)
    starParticleMaterial.uniforms.uIntensity.value = STAR_INTENSITY * (1.0 + Math.sin(starAnimTime * 2.4) * 0.12);

    // Quầng sáng: opacity dao động 0.22 đến 0.32 theo sin (0.27 ± 0.05)
    starGlowMat.opacity = 0.27 + Math.sin(starAnimTime * 2.0) * 0.05;

    // Lóe sáng 4 cánh tại một mũi sao ngẫu nhiên mỗi 2 đến 4 giây (kéo dài 0.4 giây)
    if (!isFlaring) {
        flareTimer -= delta;
        if (flareTimer <= 0) {
            isFlaring = true;
            flareAnimTime = 0;
            const tip = starTipCoords[Math.floor(Math.random() * starTipCoords.length)];
            flareSprite.position.set(
                tip.x + (Math.random() - 0.5) * 0.1,
                tip.y + (Math.random() - 0.5) * 0.1,
                0.2
            );
            flareMat.rotation = Math.random() * Math.PI;
            flareSprite.visible = true;
        }
    } else {
        flareAnimTime += delta;
        const progress = flareAnimTime / FLARE_DURATION;
        if (progress >= 1.0) {
            isFlaring = false;
            flareSprite.visible = false;
            flareTimer = 2.0 + Math.random() * 2.0; // Lên lịch lần lóe sáng tiếp theo
        } else {
            const alpha = Math.sin(progress * Math.PI); // Sáng dần rồi tắt theo hình sin
            flareMat.opacity = alpha * 0.9;
            const curSize = 1.1 + alpha * 0.4;
            flareSprite.scale.set(curSize, curSize, 1.0);
        }
    }
}


// --- 3. TẠO BỘ TRANG TRÍ (UPDATE: ĐA DẠNG & PHÂN BỐ ĐỀU) ---
const decorGroup = new THREE.Group();
treeContainer.add(decorGroup);

// 3.1. Ảnh kỷ niệm (Đã sửa link để đa dạng ảnh)

imageUrls.forEach((url, index) => {
    textureLoader.load(url, (texture) => {
        const imgGeo = new THREE.PlaneGeometry(4, 6);
        const imgMat = new THREE.MeshBasicMaterial({ map: texture, fog: false, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
        const imgMesh = new THREE.Mesh(imgGeo, imgMat);

        // --- LOGIC PHÂN BỐ VỊ TRÍ MỚI (ĐỀU HƠN) ---
        const count = imageUrls.length;

        // 1. Góc xoay: Chia đều 360 độ, thêm chút nhiễu nhẹ
        const angle = (index / count) * Math.PI * 2 + (Math.random() * 0.4 - 0.2);

        // 2. Chiều cao (h): Chia đều từ dưới lên trên (từ -12 đến 14, đảm bảo đỉnh ảnh h+3 <= 17.5)
        const minH = -12; const maxH = 14;
        let h = minH + ((maxH - minH) / (count - 1)) * index;
        // Thêm chút nhiễu độ cao cho tự nhiên nhưng khống chế không che chóp cây
        h += (Math.random() - 0.5) * 1.5;
        if (h > 14.5) h = 14.5; // Đỉnh ảnh (h + 3) luôn <= 17.5

        // 3. Bán kính: Tính theo độ cao h để ảnh nằm trong tán cây
        // Công thức bán kính cây tại độ cao h (h từ -20 đến 20)
        const rAtH = (20 - h) * 0.45;
        const radius = rAtH * 0.85; // Đặt sâu vào 85% bán kính

        imgMesh.position.set(radius * Math.cos(angle), h, radius * Math.sin(angle));
        imgMesh.lookAt(0, h, 0); imgMesh.rotation.y += Math.PI;
        imgMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(imgGeo), new THREE.LineBasicMaterial({ color: 0xffd700 })));
        decorGroup.add(imgMesh);
    });
});

// 3.2. Hàm hỗ trợ thêm Icon (Giữ nguyên)
function addIcons(url, count, size, colorTint) {
    textureLoader.load(url, (texture) => {
        const iconGeo = new THREE.PlaneGeometry(size, size);
        const iconMat = new THREE.MeshBasicMaterial({ map: texture, fog: false, transparent: true, side: THREE.DoubleSide, color: colorTint });
        for (let i = 0; i < count; i++) {
            const iconMesh = new THREE.Mesh(iconGeo, iconMat);
            let h = Math.random() * 31 - 15; if (h > 16.5) h = 16.5; // Khống chế y <= 17.5
            const rAtH = (20 - (h + 15)) / 40 * 18;
            const angle = Math.random() * Math.PI * 2;
            const radius = rAtH * (0.7 + Math.random() * 0.25);
            iconMesh.position.set(radius * Math.cos(angle), h, radius * Math.sin(angle));
            iconMesh.lookAt(0, h, 0); iconMesh.rotation.z = (Math.random() - 0.5) * 0.5;
            decorGroup.add(iconMesh);
        }
    });
}
function addSpriteDecor(url, count, size) {
    textureLoader.load(url, texture => {
        const material = new THREE.SpriteMaterial({
            map: texture,
            fog: false,
            transparent: true,
            depthWrite: false,
            opacity: 0.9
        });

        for (let i = 0; i < count; i++) {
            const sprite = new THREE.Sprite(material);

            // phân bố đều theo chiều cao
            const t = i / count;
            let h = -14 + t * 28; if (h > 17.0) h = 17.0; // Khống chế y <= 17.5

            // bán kính cây tại độ cao h
            const r = (20 - h) * 0.45 * 0.9;

            // xoắn nhẹ
            const angle = t * Math.PI * 8;

            sprite.position.set(
                Math.cos(angle) * r,
                h,
                Math.sin(angle) * r
            );

            const s = size * (0.7 + Math.random() * 0.5);
            sprite.scale.set(s, s, s);

            decorGroup.add(sprite);
        }
    });
}
addSpriteDecor(
    'https://cdn-icons-png.flaticon.com/512/3523/3523063.png', // kẹo
    18,
    2.2
);

addSpriteDecor(
    'https://cdn-icons-png.flaticon.com/512/2454/2454263.png', // chuông
    14,
    2.4
);

addSpriteDecor(
    'https://cdn-icons-png.flaticon.com/512/3523/3523075.png', // sao
    10,
    2.8
);



// Thêm Chuông và Santa (Giữ nguyên)
addIcons(bellUrl, 25, 2.5, 0xffffaa);
addIcons(santaUrl, 15, 3.0, 0xffffff);


