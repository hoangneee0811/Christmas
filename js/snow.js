// --- 4. HỆ THỐNG TUYẾT RƠI (HÌNH TRÒN MỀM - GIỮ NGUYÊN) ---
function createSoftCircleTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 64; canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.5, 'rgba(255,255,255,0.5)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 64, 64);
    const texture = new THREE.Texture(canvas); texture.needsUpdate = true; return texture;
}
function createSnowflakeTexture() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.translate(size / 2, size / 2);
    ctx.fillStyle = 'white';
    ctx.lineJoin = 'round';

    function drawArm() {
        ctx.beginPath();

        ctx.moveTo(-10, 0);
        ctx.lineTo(-10, -40);
        ctx.lineTo(-26, -60);
        ctx.lineTo(-10, -80);
        ctx.lineTo(-10, -120);

        ctx.lineTo(10, -120);
        ctx.lineTo(10, -80);
        ctx.lineTo(26, -60);
        ctx.lineTo(10, -40);
        ctx.lineTo(10, 0);

        ctx.closePath();
        ctx.fill();
    }

    // 6 cánh chính
    for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate(i * Math.PI / 3);
        drawArm();
        ctx.restore();
    }

    // lõi trung tâm (ngôi sao lục giác)
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3;
        const r = 22;
        const x = Math.cos(angle) * r;
        const y = Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();

    const texture = new THREE.Texture(canvas);
    texture.needsUpdate = true;
    return texture;
}


const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(snowCount * 3);
const snowVelocities = [];
for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = Math.random() * 200 - 100; snowPos[i * 3 + 1] = Math.random() * 150 - 50; snowPos[i * 3 + 2] = Math.random() * 200 - 100;
    snowVelocities.push(0.05 + Math.random() * 0.15);
}
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snowMat = new THREE.PointsMaterial({
    color: 0xffffff, size: 1.5, map: createSoftCircleTexture(), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false
});
const snowSystem = new THREE.Points(snowGeo, snowMat);
scene.add(snowSystem);

// --- SNOWFLAKE SYSTEM (bông tuyết có hình) ---

const snowflakeGeo = new THREE.BufferGeometry();
const snowflakePos = new Float32Array(snowflakeCount * 3);
const snowflakeRot = new Float32Array(snowflakeCount);
const snowflakeSpeed = [];

for (let i = 0; i < snowflakeCount; i++) {
    snowflakePos[i * 3] = Math.random() * 200 - 100;
    snowflakePos[i * 3 + 1] = Math.random() * 150 - 50;
    snowflakePos[i * 3 + 2] = Math.random() * 200 - 100;

    snowflakeRot[i] = Math.random() * Math.PI * 2;
    snowflakeSpeed.push(0.02 + Math.random() * 0.08);
}

snowflakeGeo.setAttribute('position', new THREE.BufferAttribute(snowflakePos, 3));
snowflakeGeo.setAttribute('rotation', new THREE.BufferAttribute(snowflakeRot, 1));

const snowflakeMat = new THREE.PointsMaterial({
    size: 4.5,
    map: createSnowflakeTexture(),
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending
});

const snowflakes = new THREE.Points(snowflakeGeo, snowflakeMat);
scene.add(snowflakes);

function animateSnow() {
    const positions = snowGeo.attributes.position.array;
    for (let i = 0; i < snowCount; i++) {
        positions[i * 3 + 1] -= snowVelocities[i];
        if (positions[i * 3 + 1] < -50) {
            positions[i * 3 + 1] = 100; positions[i * 3] = Math.random() * 200 - 100; positions[i * 3 + 2] = Math.random() * 200 - 100;
        }
    }
    snowGeo.attributes.position.needsUpdate = true; snowSystem.rotation.y += 0.0005;

    const flakePos = snowflakeGeo.attributes.position.array;

    for (let i = 0; i < snowflakeCount; i++) {
        flakePos[i * 3 + 1] -= snowflakeSpeed[i];
        flakePos[i * 3] += Math.sin(Date.now() * 0.001 + i) * 0.01;

        if (flakePos[i * 3 + 1] < -60) {
            flakePos[i * 3 + 1] = 120;
            flakePos[i * 3] = Math.random() * 200 - 100;
            flakePos[i * 3 + 2] = Math.random() * 200 - 100;
        }
    }

    snowflakeGeo.attributes.position.needsUpdate = true;
    snowflakes.rotation.y += 0.0003;

}


