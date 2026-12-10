// ==========================================
// SISTEMA DE ÁUDIO (Web Audio API Sintetizado)
// ==========================================
class SoundSystem {
    constructor() {
        this.ctx = null;
        this.engineOsc = null;
        this.engineGain = null;
    }

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    startEngine() {
        this.init();
        if (this.engineOsc) return;
        this.engineOsc = this.ctx.createOscillator();
        this.engineGain = this.ctx.createGain();
        this.engineOsc.type = 'sawtooth';
        this.engineOsc.frequency.value = 55;
        this.engineGain.gain.value = 0.06;

        // Filtro para deixar o som do motor mais grave
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 220;

        this.engineOsc.connect(filter);
        filter.connect(this.engineGain);
        this.engineGain.connect(this.ctx.destination);
        this.engineOsc.start();
    }

    updateEngine(speedRatio) {
        if (this.engineOsc) {
            this.engineOsc.frequency.setTargetAtTime(55 + Math.abs(speedRatio) * 110, this.ctx.currentTime, 0.05);
        }
    }

    stopEngine() {
        if (this.engineOsc) {
            this.engineOsc.stop();
            this.engineOsc.disconnect();
            this.engineOsc = null;
        }
    }

    playJump() {
        this.init();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(150, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(400, this.ctx.currentTime + 0.18);
        gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.18);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.18);
    }

    playPickup() {
        this.init();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(600, this.ctx.currentTime);
        osc.frequency.setValueAtTime(900, this.ctx.currentTime + 0.08);
        gain.gain.setValueAtTime(0.18, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.25);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.25);
    }

    playHorn() {
        this.init();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(320, this.ctx.currentTime);
        gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.3);
    }

    playCrash() {
        this.init();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(100, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(30, this.ctx.currentTime + 0.2);
        gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.2);
    }

    playDoor() {
        this.init();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(220, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(90, this.ctx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.18, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.12);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.12);
    }
}

const sound = new SoundSystem();

// ==========================================
// GERADOR DE TEXTURAS PROCEDURAIS (CANVAS)
// ==========================================
function createAsphaltTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#262b30';
    ctx.fillRect(0, 0, 256, 256);

    // Granulação do asfalto
    for (let i = 0; i < 3000; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? '#1c2024' : '#333940';
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }

    // Faixas amarelas tracejadas
    ctx.fillStyle = '#f1c40f';
    ctx.fillRect(124, 10, 8, 45);
    ctx.fillRect(124, 80, 8, 45);
    ctx.fillRect(124, 150, 8, 45);
    ctx.fillRect(124, 215, 8, 35);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(35, 35);
    return tex;
}

function createSidewalkTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#95a5a6';
    ctx.fillRect(0, 0, 128, 128);

    // Linhas dos blocos de concreto
    ctx.strokeStyle = '#7f8c8d';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, 64, 64);
    ctx.strokeRect(64, 0, 64, 64);
    ctx.strokeRect(0, 64, 64, 64);
    ctx.strokeRect(64, 64, 64, 64);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    return tex;
}

function createBuildingTexture(baseColor) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 128, 256);

    // Janelas
    const cols = 4;
    const rows = 8;
    const padX = 8;
    const padY = 10;
    const winW = (128 - padX * (cols + 1)) / cols;
    const winH = (256 - padY * (rows + 1)) / rows;

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const x = padX + c * (winW + padX);
            const y = padY + r * (winH + padY);
            // Algumas janelas acesas, outras escuras
            ctx.fillStyle = Math.random() > 0.35 ? '#1a252f' : '#f7dc6f';
            ctx.fillRect(x, y, winW, winH);
        }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
}

function createWallTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#c0392b';
    ctx.fillRect(0, 0, 128, 64);

    // Listras de aviso (preto e amarelo no topo)
    ctx.fillStyle = '#f1c40f';
    ctx.fillRect(0, 0, 128, 14);
    ctx.fillStyle = '#111';
    for (let i = -32; i < 160; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 16, 0);
        ctx.lineTo(i + 8, 14);
        ctx.lineTo(i - 8, 14);
        ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(40, 1);
    return tex;
}

// ==========================================
// CONFIGURAÇÃO DA CENA E RENDERIZADOR
// ==========================================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87CEEB);
scene.fog = new THREE.Fog(0x87CEEB, 60, 260);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.getElementById('game-container').appendChild(renderer.domElement);

// Iluminação
const ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 0.85);
dirLight.position.set(80, 150, 80);
dirLight.castShadow = true;
dirLight.shadow.camera.left = -200;
dirLight.shadow.camera.right = 200;
dirLight.shadow.camera.top = 200;
dirLight.shadow.camera.bottom = -200;
scene.add(dirLight);

// Estado do Jogo
let isPlaying = false;
let money = 0;
let inCar = false;
const buildings = [];
const pickups = [];

// Limites do Mapa (Tamanho total: 420x420 -> -210 a +210)
const MAP_LIMIT = 205;

// Chão com Textura de Asfalto
const groundGeo = new THREE.PlaneGeometry(420, 420);
const groundMat = new THREE.MeshLambertMaterial({ map: createAsphaltTexture() });
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Muros de Limite ao Redor do Mapa (Impede sair e flutuar)
function createMapBoundaries() {
    const wallHeight = 8;
    const wallThickness = 4;
    const mapSize = MAP_LIMIT * 2 + wallThickness;
    const wallMat = new THREE.MeshLambertMaterial({ map: createWallTexture() });

    const wallsData = [
        { w: mapSize, h: wallHeight, d: wallThickness, x: 0, z: -MAP_LIMIT }, // Norte
        { w: mapSize, h: wallHeight, d: wallThickness, x: 0, z: MAP_LIMIT },  // Sul
        { w: wallThickness, h: wallHeight, d: mapSize, x: -MAP_LIMIT, z: 0 }, // Oeste
        { w: wallThickness, h: wallHeight, d: mapSize, x: MAP_LIMIT, z: 0 }   // Leste
    ];

    wallsData.forEach(data => {
        const geo = new THREE.BoxGeometry(data.w, data.h, data.d);
        const wall = new THREE.Mesh(geo, wallMat);
        wall.position.set(data.x, wallHeight / 2, data.z);
        wall.castShadow = true;
        wall.receiveShadow = true;
        scene.add(wall);
        buildings.push(new THREE.Box3().setFromObject(wall));
    });
}

// Gerador da Cidade com Texturas
function createCity() {
    const blockSize = 30;
    const streetWidth = 14;
    const gridCount = 4;
    const sidewalkTex = createSidewalkTexture();
    const buildingPalette = ['#5d6d7e', '#4a5568', '#718096', '#2c3e50', '#605c5c'];

    for (let x = -gridCount; x <= gridCount; x++) {
        for (let z = -gridCount; z <= gridCount; z++) {
            const posX = x * (blockSize + streetWidth);
            const posZ = z * (blockSize + streetWidth);

            // Calçada com textura
            const sidewalkGeo = new THREE.BoxGeometry(blockSize, 0.4, blockSize);
            const sidewalkMat = new THREE.MeshLambertMaterial({ map: sidewalkTex });
            const sidewalk = new THREE.Mesh(sidewalkGeo, sidewalkMat);
            sidewalk.position.set(posX, 0.2, posZ);
            sidewalk.receiveShadow = true;
            scene.add(sidewalk);

            // Spawn central livre
            if (x === 0 && z === 0) continue;

            // Prédio com textura de janelas
            const height = Math.floor(Math.random() * 28) + 12;
            const buildingGeo = new THREE.BoxGeometry(blockSize - 4, height, blockSize - 4);
            const baseColor = buildingPalette[Math.floor(Math.random() * buildingPalette.length)];
            const buildingTex = createBuildingTexture(baseColor);
            buildingTex.repeat.set(2, Math.max(1, Math.floor(height / 10)));

            const buildingMat = new THREE.MeshLambertMaterial({ map: buildingTex });
            const building = new THREE.Mesh(buildingGeo, buildingMat);
            building.position.set(posX, height / 2 + 0.4, posZ);
            building.castShadow = true;
            building.receiveShadow = true;
            scene.add(building);

            buildings.push(new THREE.Box3().setFromObject(building));

            // Pacotes de dinheiro espalhados
            if (Math.random() > 0.45) {
                createMoneyPickup(posX + blockSize / 2 + 3, posZ + blockSize / 2 + 3);
            }
        }
    }
}

function createMoneyPickup(x, z) {
    const geo = new THREE.BoxGeometry(1.2, 0.6, 0.8);
    const mat = new THREE.MeshLambertMaterial({ color: 0x2ecc71 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 1, z);
    scene.add(mesh);
    pickups.push(mesh);
}

createMapBoundaries();
createCity();

// ==========================================
// JOGADOR E VEÍCULO
// ==========================================
const playerGroup = new THREE.Group();
const bodyGeo = new THREE.BoxGeometry(0.8, 1.2, 0.5);
const bodyMat = new THREE.MeshLambertMaterial({ color: 0x2980b9 });
const body = new THREE.Mesh(bodyGeo, bodyMat);
body.position.y = 1.1;
body.castShadow = true;
playerGroup.add(body);

const headGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
const headMat = new THREE.MeshLambertMaterial({ color: 0xf1c27d });
const head = new THREE.Mesh(headGeo, headMat);
head.position.y = 2.0;
head.castShadow = true;
playerGroup.add(head);

playerGroup.position.set(0, 0.4, 5);
scene.add(playerGroup);

// Carro Esportivo
const carGroup = new THREE.Group();
const chassisGeo = new THREE.BoxGeometry(2.4, 0.9, 4.6);
const chassisMat = new THREE.MeshLambertMaterial({ color: 0xe74c3c });
const chassis = new THREE.Mesh(chassisGeo, chassisMat);
chassis.position.y = 0.8;
chassis.castShadow = true;
carGroup.add(chassis);

const cabinGeo = new THREE.BoxGeometry(2.0, 0.7, 2.4);
const cabinMat = new THREE.MeshLambertMaterial({ color: 0x1c2833 });
const cabin = new THREE.Mesh(cabinGeo, cabinMat);
cabin.position.set(0, 1.5, -0.2);
cabin.castShadow = true;
carGroup.add(cabin);

// Faróis
const lightGeo = new THREE.BoxGeometry(0.4, 0.25, 0.1);
const lightMat = new THREE.MeshBasicMaterial({ color: 0xf9e79f });
const leftLight = new THREE.Mesh(lightGeo, lightMat);
leftLight.position.set(-0.8, 0.85, 2.31);
const rightLight = new THREE.Mesh(lightGeo, lightMat);
rightLight.position.set(0.8, 0.85, 2.31);
carGroup.add(leftLight, rightLight);

// Rodas
const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.4, 16);
const wheelMat = new THREE.MeshLambertMaterial({ color: 0x111111 });
[
    [-1.2, 0.45, 1.4], [1.2, 0.45, 1.4],
    [-1.2, 0.45, -1.4], [1.2, 0.45, -1.4]
].forEach(pos => {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(...pos);
    carGroup.add(wheel);
});

carGroup.position.set(6, 0, 0);
scene.add(carGroup);

// ==========================================
// CONTROLES DE MENU E INTERFACE
// ==========================================
const mainMenu = document.getElementById('main-menu');
const controlsModal = document.getElementById('controls-modal');
const hud = document.getElementById('hud');

document.getElementById('btn-play').addEventListener('click', () => {
    sound.init();
    isPlaying = true;
    mainMenu.classList.add('hidden');
    hud.classList.remove('hidden');
    if (inCar) sound.startEngine();
    renderer.domElement.requestPointerLock();
});

document.getElementById('btn-controls').addEventListener('click', () => {
    mainMenu.classList.add('hidden');
    controlsModal.classList.remove('hidden');
});

document.getElementById('btn-back').addEventListener('click', () => {
    controlsModal.classList.add('hidden');
    mainMenu.classList.remove('hidden');
});

// ==========================================
// CONTROLES DE TECLADO E MOUSE
// ==========================================
const keys = {};
let cameraAngle = 0;

window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (!isPlaying) return;

    if (e.code === 'KeyF') toggleCar();
    if (e.code === 'KeyH' && inCar) sound.playHorn();
});

window.addEventListener('keyup', (e) => keys[e.code] = false);

renderer.domElement.addEventListener('click', () => {
    if (isPlaying) {
        renderer.domElement.requestPointerLock();
    }
});

document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement !== renderer.domElement && isPlaying) {
        // Pausa o jogo ao apertar ESC
        isPlaying = false;
        sound.stopEngine();
        hud.classList.add('hidden');
        mainMenu.classList.remove('hidden');
    }
});

document.addEventListener('mousemove', (e) => {
    if (isPlaying && document.pointerLockElement === renderer.domElement) {
        cameraAngle -= e.movementX * 0.005;
    }
});

// Entrar ou Sair do Carro
function toggleCar() {
    const statusEl = document.getElementById('status-msg');
    if (!inCar) {
        const dist = playerGroup.position.distanceTo(carGroup.position);
        if (dist < 4.5) {
            inCar = true;
            playerGroup.visible = false;
            statusEl.innerText = "Dirigindo (Esportivo)";
            statusEl.style.borderColor = "#e74c3c";
            sound.playDoor();
            sound.startEngine();
        }
    } else {
        inCar = false;
        playerGroup.visible = true;
        const exitOffset = new THREE.Vector3(-2.2, 0.4, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), carGroup.rotation.y);
        playerGroup.position.copy(carGroup.position).add(exitOffset);
        // Garante que ao sair do carro o jogador não atravesse o muro do mapa
        playerGroup.position.x = THREE.MathUtils.clamp(playerGroup.position.x, -MAP_LIMIT + 3, MAP_LIMIT - 3);
        playerGroup.position.z = THREE.MathUtils.clamp(playerGroup.position.z, -MAP_LIMIT + 3, MAP_LIMIT - 3);
        playerGroup.position.y = 0.4;
        statusEl.innerText = "A pé";
        statusEl.style.borderColor = "#e67e22";
        sound.playDoor();
        sound.stopEngine();
    }
}

// Verificar Colisão com Prédios e Limites do Mapa
function checkCollision(nextPos, radius) {
    // Bloqueio rígido nas bordas do mapa
    if (
        nextPos.x - radius < -MAP_LIMIT + 2 ||
        nextPos.x + radius > MAP_LIMIT - 2 ||
        nextPos.z - radius < -MAP_LIMIT + 2 ||
        nextPos.z + radius > MAP_LIMIT - 2
    ) {
        return true;
    }

    const entityBox = new THREE.Box3(
        new THREE.Vector3(nextPos.x - radius, 0, nextPos.z - radius),
        new THREE.Vector3(nextPos.x + radius, 3, nextPos.z + radius)
    );
    for (let b of buildings) {
        if (entityBox.intersectsBox(b)) return true;
    }
    return false;
}

// ==========================================
// LOOP PRINCIPAL E FÍSICA
// ==========================================
let carSpeed = 0;
let playerVelocityY = 0;
let isGrounded = true;
let menuOrbitAngle = 0;

function animate() {
    requestAnimationFrame(animate);

    if (!isPlaying) {
        // Câmera girando suavemente pela cidade enquanto está no Menu
        menuOrbitAngle += 0.003;
        camera.position.set(
            Math.sin(menuOrbitAngle) * 45,
            25,
            Math.cos(menuOrbitAngle) * 45
        );
        camera.lookAt(0, 5, 0);
        renderer.render(scene, camera);
        return;
    }

    if (inCar) {
        const maxSpeed = 0.9;
        const accel = 0.022;
        const friction = 0.96;

        if (keys['KeyW']) carSpeed = Math.min(carSpeed + accel, maxSpeed);
        if (keys['KeyS']) carSpeed = Math.max(carSpeed - accel, -maxSpeed / 2);
        if (keys['Space']) carSpeed *= 0.88;

        carSpeed *= friction;
        sound.updateEngine(carSpeed / maxSpeed);

        if (Math.abs(carSpeed) > 0.02) {
            const turnSpeed = 0.035 * (carSpeed > 0 ? 1 : -1);
            if (keys['KeyA']) carGroup.rotation.y += turnSpeed;
            if (keys['KeyD']) carGroup.rotation.y -= turnSpeed;
        }

        const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), carGroup.rotation.y);
        const nextPos = carGroup.position.clone().addScaledVector(forward, carSpeed);

        if (!checkCollision(nextPos, 2.1)) {
            carGroup.position.copy(nextPos);
        } else {
            if (Math.abs(carSpeed) > 0.15) sound.playCrash();
            carSpeed = -carSpeed * 0.45;
        }

        const camOffset = new THREE.Vector3(
            Math.sin(carGroup.rotation.y + cameraAngle) * -10,
            5,
            Math.cos(carGroup.rotation.y + cameraAngle) * -10
        );
        camera.position.lerp(carGroup.position.clone().add(camOffset), 0.15);
        camera.lookAt(carGroup.position.x, carGroup.position.y + 1.5, carGroup.position.z);

    } else {
        const moveSpeed = 0.24;
        let moveX = 0;
        let moveZ = 0;

        if (keys['KeyW']) moveZ += 1;
        if (keys['KeyS']) moveZ -= 1;
        if (keys['KeyA']) moveX += 1;
        if (keys['KeyD']) moveX -= 1;

        if (moveX !== 0 || moveZ !== 0) {
            const angle = Math.atan2(moveX, moveZ) + cameraAngle;
            playerGroup.rotation.y = angle;

            const nextPos = playerGroup.position.clone();
            nextPos.x += Math.sin(angle) * moveSpeed;
            nextPos.z += Math.cos(angle) * moveSpeed;

            if (!checkCollision(nextPos, 0.6)) {
                playerGroup.position.copy(nextPos);
            }
        }

        if (keys['Space'] && isGrounded) {
            playerVelocityY = 0.3;
            isGrounded = false;
            sound.playJump();
        }

        playerGroup.position.y += playerVelocityY;
        if (playerGroup.position.y > 0.4) {
            playerVelocityY -= 0.015;
        } else {
            playerGroup.position.y = 0.4;
            playerVelocityY = 0;
            isGrounded = true;
        }

        const camOffset = new THREE.Vector3(
            Math.sin(cameraAngle) * -6,
            3.5,
            Math.cos(cameraAngle) * -6
        );
        camera.position.lerp(playerGroup.position.clone().add(camOffset), 0.2);
        camera.lookAt(playerGroup.position.x, playerGroup.position.y + 1.5, playerGroup.position.z);
    }

    // Coleta de Dinheiro
    const activeEntity = inCar ? carGroup : playerGroup;
    for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i];
        p.rotation.y += 0.05;
        if (activeEntity.position.distanceTo(p.position) < 2.5) {
            scene.remove(p);
            pickups.splice(i, 1);
            money += 100;
            sound.playPickup();
            document.getElementById('money').innerText = `$ ${String(money).padStart(6, '0')}`;
        }
    }

    renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
