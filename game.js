// Configuração Básica da Cena, Câmera e Renderizador
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87CEEB); // Céu azul
scene.fog = new THREE.Fog(0x87CEEB, 40, 180);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.getElementById('game-container').appendChild(renderer.domElement);

// Iluminação
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
dirLight.position.set(50, 100, 50);
dirLight.castShadow = true;
dirLight.shadow.camera.left = -100;
dirLight.shadow.camera.right = 100;
dirLight.shadow.camera.top = 100;
dirLight.shadow.camera.bottom = -100;
scene.add(dirLight);

// Variáveis de Estado do Jogo
let money = 0;
let inCar = false;
const buildings = []; // Para colisão
const pickups = [];   // Dinheiro espalhado pelo mapa

// Chão (Asfalto Base)
const groundGeo = new THREE.PlaneGeometry(400, 400);
const groundMat = new THREE.MeshLambertMaterial({ color: 0x2c3e50 });
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Gerador Procedural da Cidade (Quarteirões e Prédios)
function createCity() {
    const blockSize = 30;
    const streetWidth = 14;
    const gridCount = 4;

    for (let x = -gridCount; x <= gridCount; x++) {
        for (let z = -gridCount; z <= gridCount; z++) {
            const posX = x * (blockSize + streetWidth);
            const posZ = z * (blockSize + streetWidth);

            // Calçada do quarteirão
            const sidewalkGeo = new THREE.BoxGeometry(blockSize, 0.4, blockSize);
            const sidewalkMat = new THREE.MeshLambertMaterial({ color: 0x95a5a6 });
            const sidewalk = new THREE.Mesh(sidewalkGeo, sidewalkMat);
            sidewalk.position.set(posX, 0.2, posZ);
            sidewalk.receiveShadow = true;
            scene.add(sidewalk);

            // Não colocar prédio no quarteirão central (spawn)
            if (x === 0 && z === 0) continue;

            // Prédio com altura e cor aleatória
            const height = Math.floor(Math.random() * 25) + 10;
            const buildingGeo = new THREE.BoxGeometry(blockSize - 4, height, blockSize - 4);
            const colors = [0x7f8c8d, 0x34495e, 0x95a5a6, 0x5d6d7e, 0x839192];
            const color = colors[Math.floor(Math.random() * colors.length)];
            const buildingMat = new THREE.MeshLambertMaterial({ color: color });
            
            const building = new THREE.Mesh(buildingGeo, buildingMat);
            building.position.set(posX, height / 2 + 0.4, posZ);
            building.castShadow = true;
            building.receiveShadow = true;
            scene.add(building);

            // Caixa de colisão do prédio
            buildings.push(new THREE.Box3().setFromObject(building));

            // Adicionar dinheiro coletável nas esquinas
            if (Math.random() > 0.5) {
                createMoneyPickup(posX + blockSize / 2 + 3, posZ + blockSize / 2 + 3);
            }
        }
    }
}

// Criar Pacotes de Dinheiro
function createMoneyPickup(x, z) {
    const geo = new THREE.BoxGeometry(1.2, 0.6, 0.8);
    const mat = new THREE.MeshLambertMaterial({ color: 0x2ecc71 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 1, z);
    scene.add(mesh);
    pickups.push(mesh);
}

createCity();

// Criação do Jogador (Personagem)
const playerGroup = new THREE.Group();
const bodyGeo = new THREE.BoxGeometry(0.8, 1.2, 0.5);
const bodyMat = new THREE.MeshLambertMaterial({ color: 0x3498db }); // Camisa azul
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

// Criação do Carro
const carGroup = new THREE.Group();
const chassisGeo = new THREE.BoxGeometry(2.4, 0.9, 4.6);
const chassisMat = new THREE.MeshLambertMaterial({ color: 0xe74c3c }); // Carro esportivo vermelho
const chassis = new THREE.Mesh(chassisGeo, chassisMat);
chassis.position.y = 0.8;
chassis.castShadow = true;
carGroup.add(chassis);

const cabinGeo = new THREE.BoxGeometry(2.0, 0.7, 2.4);
const cabinMat = new THREE.MeshLambertMaterial({ color: 0x222222 });
const cabin = new THREE.Mesh(cabinGeo, cabinMat);
cabin.position.set(0, 1.5, -0.2);
cabin.castShadow = true;
carGroup.add(cabin);

// Rodas
const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.4, 16);
const wheelMat = new THREE.MeshLambertMaterial({ color: 0x111111 });
const wheelPositions = [
    [-1.2, 0.45, 1.4], [1.2, 0.45, 1.4],
    [-1.2, 0.45, -1.4], [1.2, 0.45, -1.4]
];
wheelPositions.forEach(pos => {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(...pos);
    carGroup.add(wheel);
});

carGroup.position.set(6, 0, 0);
scene.add(carGroup);

// Controles de Teclado e Mouse
const keys = {};
let cameraAngle = 0;

window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyF') toggleCar();
});
window.addEventListener('keyup', (e) => keys[e.code] = false);

// Controle de câmera com o mouse (Pointer Lock)
renderer.domElement.addEventListener('click', () => {
    renderer.domElement.requestPointerLock();
});

document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === renderer.domElement) {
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
        }
    } else {
        inCar = false;
        playerGroup.visible = true;
        // Coloca o jogador ao lado da porta do motorista
        const exitOffset = new THREE.Vector3(-2.2, 0.4, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), carGroup.rotation.y);
        playerGroup.position.copy(carGroup.position).add(exitOffset);
        playerGroup.position.y = 0.4;
        statusEl.innerText = "A pé";
        statusEl.style.borderColor = "#e67e22";
    }
}

// Verificar Colisão Simples com Prédios
function checkCollision(nextPos, radius) {
    const entityBox = new THREE.Box3(
        new THREE.Vector3(nextPos.x - radius, 0, nextPos.z - radius),
        new THREE.Vector3(nextPos.x + radius, 3, nextPos.z + radius)
    );
    for (let b of buildings) {
        if (entityBox.intersectsBox(b)) return true;
    }
    return false;
}

// Variáveis de Física
let carSpeed = 0;
let playerVelocityY = 0;
let isGrounded = true;

// Loop Principal de Animação
function animate() {
    requestAnimationFrame(animate);

    if (inCar) {
        // Física do Carro
        const maxSpeed = 0.85;
        const accel = 0.02;
        const friction = 0.96;

        if (keys['KeyW']) carSpeed = Math.min(carSpeed + accel, maxSpeed);
        if (keys['KeyS']) carSpeed = Math.max(carSpeed - accel, -maxSpeed / 2);
        if (keys['Space']) carSpeed *= 0.88; // Freio de mão

        carSpeed *= friction;

        // Esterçamento só funciona se o carro estiver em movimento
        if (Math.abs(carSpeed) > 0.02) {
            const turnSpeed = 0.035 * (carSpeed > 0 ? 1 : -1);
            if (keys['KeyA']) carGroup.rotation.y += turnSpeed;
            if (keys['KeyD']) carGroup.rotation.y -= turnSpeed;
        }

        const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), carGroup.rotation.y);
        const nextPos = carGroup.position.clone().addScaledVector(forward, carSpeed);

        if (!checkCollision(nextPos, 2.0)) {
            carGroup.position.copy(nextPos);
        } else {
            carSpeed = -carSpeed * 0.5; // Rebote leve na batida
        }

        // Câmera segue o carro
        const camOffset = new THREE.Vector3(
            Math.sin(carGroup.rotation.y + cameraAngle) * -10,
            5,
            Math.cos(carGroup.rotation.y + cameraAngle) * -10
        );
        camera.position.lerp(carGroup.position.clone().add(camOffset), 0.15);
        camera.lookAt(carGroup.position.x, carGroup.position.y + 1.5, carGroup.position.z);

    } else {
        // Física do Jogador a Pé
        const moveSpeed = 0.22;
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

            if (!checkCollision(nextPos, 0.5)) {
                playerGroup.position.copy(nextPos);
            }
        }

        // Pulo
        if (keys['Space'] && isGrounded) {
            playerVelocityY = 0.3;
            isGrounded = false;
        }

        playerGroup.position.y += playerVelocityY;
        if (playerGroup.position.y > 0.4) {
            playerVelocityY -= 0.015; // Gravidade
        } else {
            playerGroup.position.y = 0.4;
            playerVelocityY = 0;
            isGrounded = true;
        }

        // Câmera em 3ª pessoa
        const camOffset = new THREE.Vector3(
            Math.sin(cameraAngle) * -6,
            3.5,
            Math.cos(cameraAngle) * -6
        );
        camera.position.lerp(playerGroup.position.clone().add(camOffset), 0.2);
        camera.lookAt(playerGroup.position.x, playerGroup.position.y + 1.5, playerGroup.position.z);
    }

    // Coleta de Dinheiro e Animação
    const activeEntity = inCar ? carGroup : playerGroup;
    for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i];
        p.rotation.y += 0.05;
        if (activeEntity.position.distanceTo(p.position) < 2.5) {
            scene.remove(p);
            pickups.splice(i, 1);
            money += 100;
            document.getElementById('money').innerText = `$ ${String(money).padStart(6, '0')}`;
        }
    }

    renderer.render(scene, camera);
}

// Ajuste de Tela ao Redimensionar Janela
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
