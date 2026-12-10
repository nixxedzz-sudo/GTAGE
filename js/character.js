(function () {
    const AudioSystem = window.Game.AudioSystem;
    const buildWorld = window.Game.buildWorld;
    const createSportsCar = window.Game.createSportsCar;
    const ArticulatedCharacter = window.Game.ArticulatedCharacter;
    const MAP_LIMIT = window.Game.MAP_LIMIT;

    if (typeof ArticulatedCharacter !== 'function') {
        console.error('ArticulatedCharacter não foi carregado corretamente em js/character.js');
        return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.25, 1000);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.outputEncoding = THREE.sRGBEncoding;
    document.getElementById('game-container').appendChild(renderer.domElement);

    const audio = new AudioSystem();
    const { colliders, sidewalks, pickups } = buildWorld(scene, renderer);

    const CAR_ROOF_HEIGHT = 1.66;

    function getGroundHeightAt(x, z, radius = 0.25, currentFeetY = 0) {
        let highestY = 0;

        for (let i = 0; i < sidewalks.length; i++) {
            const sw = sidewalks[i];
            if (
                x + radius > sw.minX &&
                x - radius < sw.maxX &&
                z + radius > sw.minZ &&
                z - radius < sw.maxZ
            ) {
                if (sw.topY > highestY) {
                    highestY = sw.topY;
                }
            }
        }

        if (!inCar) {
            const roofTopY = car.position.y + CAR_ROOF_HEIGHT;
            const withinCarX = Math.abs(x - car.position.x) < 1.15 + radius * 0.5;
            const withinCarZ = Math.abs(z - car.position.z) < 2.25 + radius * 0.5;
            if (withinCarX && withinCarZ && currentFeetY >= roofTopY - 0.35 && roofTopY > highestY) {
                highestY = roofTopY;
            }
        }

        return highestY;
    }

    const player = new ArticulatedCharacter();
    player.root.position.set(0, getGroundHeightAt(0, 5.5, 0.35, 0), 5.5);
    scene.add(player.root);

    const car = createSportsCar(renderer);
    car.position.set(6, getGroundHeightAt(6, 0, 1.4, 0), 0);
    scene.add(car);

    let isPlaying = false;
    let enteringGame = false;
    let pointerLockAcquired = false;
    let inCar = false;
    let money = 0;
    let carSpeed = 0;
    let carVelY = 0;
    let playerVelY = 0;
    let isGrounded = true;

    let cameraYaw = 0;
    let cameraPitch = 0.24;
    let menuAngle = 0;
    const keys = {};

    const mainMenu = document.getElementById('main-menu');
    const controlsModal = document.getElementById('controls-modal');
    const hud = document.getElementById('hud');
    const speedEl = document.getElementById('speedometer');
    const statusEl = document.getElementById('status-msg');
    const moneyEl = document.getElementById('money');

    function tryRequestPointerLock() {
        try {
            if (renderer.domElement && renderer.domElement.requestPointerLock) {
                const res = renderer.domElement.requestPointerLock();
                if (res && typeof res.catch === 'function') {
                    res.catch(() => {});
                }
            }
        } catch (_) {}
    }

    function enterGame() {
        enteringGame = true;
        isPlaying = true;
        mainMenu.classList.add('hidden');
        controlsModal.classList.add('hidden');
        hud.classList.remove('hidden');

        try {
            audio.init();
            if (inCar) audio.startCar();
        } catch (_) {}

        tryRequestPointerLock();

        setTimeout(() => {
            enteringGame = false;
        }, 250);
    }

    function openMenu() {
        isPlaying = false;
        enteringGame = false;
        pointerLockAcquired = false;
        try { audio.stopCar(); } catch (_) {}
        try {
            if (document.pointerLockElement && document.exitPointerLock) {
                document.exitPointerLock();
            }
        } catch (_) {}
        hud.classList.add('hidden');
        controlsModal.classList.add('hidden');
        mainMenu.classList.remove('hidden');
    }

    document.getElementById('btn-play').addEventListener('click', enterGame);

    document.getElementById('btn-controls').addEventListener('click', () => {
        mainMenu.classList.add('hidden');
        controlsModal.classList.remove('hidden');
    });

    document.getElementById('btn-back').addEventListener('click', () => {
        controlsModal.classList.add('hidden');
        mainMenu.classList.remove('hidden');
    });

    window.addEventListener('keydown', (e) => {
        keys[e.code] = true;
        if (e.code === 'Escape' && isPlaying) {
            openMenu();
            return;
        }
        if (!isPlaying) return;
        if (e.code === 'KeyF') toggleVehicle();
        if (e.code === 'KeyH' && inCar) audio.playHorn();
    });

    window.addEventListener('keyup', (e) => {
        keys[e.code] = false;
    });

    renderer.domElement.addEventListener('click', () => {
        if (isPlaying && document.pointerLockElement !== renderer.domElement) {
            tryRequestPointerLock();
        }
    });

    document.addEventListener('pointerlockchange', () => {
        const locked = document.pointerLockElement === renderer.domElement;
        if (locked) {
            pointerLockAcquired = true;
            return;
        }
        if (isPlaying && pointerLockAcquired && !enteringGame) {
            openMenu();
        }
    });

    document.addEventListener('mousemove', (e) => {
        if (!isPlaying) return;
        const activeLock = document.pointerLockElement === renderer.domElement || e.buttons > 0;
        if (!activeLock) return;

        cameraYaw -= e.movementX * 0.0045;
        cameraPitch = THREE.MathUtils.clamp(
            cameraPitch + e.movementY * 0.0038,
            -0.45,
            1.15
        );
    });

    function getCarSideBox() {
        return new THREE.Box3(
            new THREE.Vector3(car.position.x - 2.15, car.position.y, car.position.z - 2.45),
            new THREE.Vector3(car.position.x + 2.15, car.position.y + CAR_ROOF_HEIGHT - 0.18, car.position.z + 2.45)
        );
    }

    function collidesAt(pos, radius, floorY, ignoreCar = false) {
        if (
            pos.x - radius < -MAP_LIMIT + 2.3 ||
            pos.x + radius > MAP_LIMIT - 2.3 ||
            pos.z - radius < -MAP_LIMIT + 2.3 ||
            pos.z + radius > MAP_LIMIT - 2.3
        ) {
            return true;
        }

        const box = new THREE.Box3(
            new THREE.Vector3(pos.x - radius, floorY + 0.08, pos.z - radius),
            new THREE.Vector3(pos.x + radius, floorY + 2.5, pos.z + radius)
        );

        for (let i = 0; i < colliders.length; i++) {
            if (box.intersectsBox(colliders[i])) return true;
        }

        if (!ignoreCar && !inCar) {
            const onRoof = pos.y >= car.position.y + CAR_ROOF_HEIGHT - 0.25;
            if (!onRoof && box.intersectsBox(getCarSideBox())) {
                return true;
            }
        }

        return false;
    }

    function findSafeExitPosition() {
        const candidates = [
            new THREE.Vector3(-3.3, 0, 0),
            new THREE.Vector3(3.3, 0, 0),
            new THREE.Vector3(0, 0, -3.6),
            new THREE.Vector3(0, 0, 3.6)
        ];

        for (let i = 0; i < candidates.length; i++) {
            const rotated = candidates[i].clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), car.rotation.y);
            const ex = THREE.MathUtils.clamp(car.position.x + rotated.x, -MAP_LIMIT + 3.5, MAP_LIMIT - 3.5);
            const ez = THREE.MathUtils.clamp(car.position.z + rotated.z, -MAP_LIMIT + 3.5, MAP_LIMIT - 3.5);
            const ey = getGroundHeightAt(ex, ez, 0.35, 0);
            const testPos = new THREE.Vector3(ex, ey, ez);

            if (!collidesAt(testPos, 0.55, ey, true)) {
                return testPos;
            }
        }

        const fallbackX = THREE.MathUtils.clamp(car.position.x - 3.3, -MAP_LIMIT + 3.5, MAP_LIMIT - 3.5);
        const fallbackZ = THREE.MathUtils.clamp(car.position.z, -MAP_LIMIT + 3.5, MAP_LIMIT - 3.5);
        return new THREE.Vector3(fallbackX, getGroundHeightAt(fallbackX, fallbackZ, 0.35, 0), fallbackZ);
    }

    function toggleVehicle() {
        if (!inCar) {
            if (player.root.position.distanceTo(car.position) < 5.2) {
                inCar = true;
                player.root.visible = false;
                statusEl.innerText = 'DIRIGINDO — ESPORTIVO';
                statusEl.style.borderLeftColor = '#e74c3c';
                audio.playDoor();
                audio.startCar();
            }
        } else {
            inCar = false;
            carSpeed = 0;
            player.root.visible = true;
            const exitPos = findSafeExitPosition();
            player.root.position.copy(exitPos);
            playerVelY = 0;
            isGrounded = true;
            statusEl.innerText = 'A PÉ';
            statusEl.style.borderLeftColor = '#e67e22';
            speedEl.innerText = '0 KM/H';
            audio.playDoor();
            audio.stopCar();
        }
    }

    function resolveCameraPosition(targetPos, yaw, pitch, maxDist) {
        const pivot = new THREE.Vector3(targetPos.x, targetPos.y + 1.45, targetPos.z);

        const horizDist = Math.cos(pitch) * maxDist;
        const vertOffset = Math.sin(pitch) * maxDist;

        const desired = new THREE.Vector3(
            pivot.x + Math.sin(yaw) * -horizDist,
            Math.max(0.65, pivot.y + vertOffset),
            pivot.z + Math.cos(yaw) * -horizDist
        );

        desired.x = THREE.MathUtils.clamp(desired.x, -MAP_LIMIT + 2.6, MAP_LIMIT - 2.6);
        desired.z = THREE.MathUtils.clamp(desired.z, -MAP_LIMIT + 2.6, MAP_LIMIT - 2.6);

        const dir = desired.clone().sub(pivot);
        const totalLen = dir.length();
        if (totalLen > 0.001) {
            dir.normalize();
            const steps = 18;
            const stepSize = totalLen / steps;
            const testPt = new THREE.Vector3();
            const camMargin = 0.65;

            for (let i = 1; i <= steps; i++) {
                testPt.copy(pivot).addScaledVector(dir, i * stepSize);
                const camBox = new THREE.Box3(
                    new THREE.Vector3(testPt.x - camMargin, testPt.y - 0.35, testPt.z - camMargin),
                    new THREE.Vector3(testPt.x + camMargin, testPt.y + 0.35, testPt.z + camMargin)
                );

                let hit = false;
                for (let c = 0; c < colliders.length; c++) {
                    if (camBox.intersectsBox(colliders[c])) {
                        hit = true;
                        break;
                    }
                }

                if (hit) {
                    const safeDist = Math.max(1.2, (i - 1) * stepSize);
                    desired.copy(pivot).addScaledVector(dir, safeDist);
                    break;
                }
            }
        }

        desired.x = THREE.MathUtils.clamp(desired.x, -MAP_LIMIT + 2.6, MAP_LIMIT - 2.6);
        desired.z = THREE.MathUtils.clamp(desired.z, -MAP_LIMIT + 2.6, MAP_LIMIT - 2.6);
        desired.y = Math.max(0.65, desired.y);

        camera.position.lerp(desired, 0.35);
        camera.lookAt(pivot);
    }

    function animate() {
        requestAnimationFrame(animate);

        if (!isPlaying) {
            menuAngle += 0.0022;
            camera.position.set(Math.sin(menuAngle) * 52, 23, Math.cos(menuAngle) * 52);
            camera.lookAt(0, 6, 0);
            renderer.render(scene, camera);
            return;
        }

        if (inCar) {
            const boost = keys['ShiftLeft'] || keys['ShiftRight'] ? 1.25 : 1.0;
            const maxSpeed = 0.98 * boost;
            const accel = 0.025 * boost;
            const braking = Boolean(keys['Space']);
            const turningLeft = Boolean(keys['KeyA']);
            const turningRight = Boolean(keys['KeyD']);

            if (keys['KeyW']) carSpeed = Math.min(carSpeed + accel, maxSpeed);
            if (keys['KeyS']) carSpeed = Math.max(carSpeed - accel, -maxSpeed * 0.5);
            if (braking) carSpeed *= 0.88;

            carSpeed *= 0.965;
            audio.updateCar(carSpeed / 0.98, braking, turningLeft || turningRight);
            speedEl.innerText = `${Math.round(Math.abs(carSpeed) * 170)} KM/H`;

            if (Math.abs(carSpeed) > 0.02) {
                const steer = 0.037 * (carSpeed > 0 ? 1 : -1);
                if (turningLeft) car.rotation.y += steer;
                if (turningRight) car.rotation.y -= steer;
            }

            car.userData.wheels.forEach(w => {
                w.rotation.x += carSpeed * 1.45;
            });

            const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), car.rotation.y);
            const nextPos = car.position.clone().addScaledVector(forward, carSpeed);
            const targetCarFloor = getGroundHeightAt(nextPos.x, nextPos.z, 1.35, 0);

            if (!collidesAt(nextPos, 2.2, targetCarFloor, true)) {
                car.position.x = nextPos.x;
                car.position.z = nextPos.z;
            } else {
                const impact = Math.abs(carSpeed) / maxSpeed;
                if (impact > 0.14) audio.playCrash(impact);
                carSpeed = -carSpeed * 0.42;
            }

            const currentCarFloor = getGroundHeightAt(car.position.x, car.position.z, 1.35, 0);
            if (car.position.y > currentCarFloor) {
                carVelY -= 0.02;
                car.position.y += carVelY;
                if (car.position.y <= currentCarFloor) {
                    car.position.y = currentCarFloor;
                    carVelY = 0;
                }
            } else {
                car.position.y = currentCarFloor;
                carVelY = 0;
            }

            resolveCameraPosition(car.position, car.rotation.y + cameraYaw, cameraPitch, 10.5);
        } else {
            const running = Boolean(keys['ShiftLeft'] || keys['ShiftRight']);
            const moveSpeed = running ? 0.38 : 0.23;
            const currentFloorY = getGroundHeightAt(
                player.root.position.x,
                player.root.position.z,
                0.35,
                player.root.position.y
            );

            let inX = 0;
            let inZ = 0;
            if (keys['KeyW']) inZ += 1;
            if (keys['KeyS']) inZ -= 1;
            if (keys['KeyA']) inX += 1;
            if (keys['KeyD']) inX -= 1;

            let moved = false;
            if (inX !== 0 || inZ !== 0) {
                const angle = Math.atan2(inX, inZ) + cameraYaw;
                player.root.rotation.y = angle;

                const nextPos = player.root.position.clone();
                nextPos.x += Math.sin(angle) * moveSpeed;
                nextPos.z += Math.cos(angle) * moveSpeed;
                const nextFloorY = getGroundHeightAt(nextPos.x, nextPos.z, 0.35, player.root.position.y);

                if (!collidesAt(nextPos, 0.55, Math.max(currentFloorY, nextFloorY), false)) {
                    player.root.position.x = nextPos.x;
                    player.root.position.z = nextPos.z;
                    moved = true;
                }
            }

            const groundUnderPlayer = getGroundHeightAt(
                player.root.position.x,
                player.root.position.z,
                0.35,
                player.root.position.y
            );

            if (keys['Space'] && isGrounded) {
                playerVelY = 0.36;
                isGrounded = false;
                audio.playJump();
            }

            player.root.position.y += playerVelY;
            if (player.root.position.y > groundUnderPlayer) {
                playerVelY -= 0.015;
                isGrounded = false;
            } else {
                player.root.position.y = groundUnderPlayer;
                playerVelY = 0;
                isGrounded = true;
            }

            const speedRatio = moved ? (running ? 1.0 : 0.5) : 0;
            player.updateAnimation(speedRatio, isGrounded, (isRun) => audio.playStep(isRun));

            resolveCameraPosition(player.root.position, cameraYaw, cameraPitch, 6.2);
        }

        const activePos = inCar ? car.position : player.root.position;
        for (let i = pickups.length - 1; i >= 0; i--) {
            const p = pickups[i];
            p.rotation.y += 0.055;
            if (activePos.distanceTo(p.position) < 2.6) {
                scene.remove(p);
                pickups.splice(i, 1);
                money += 100;
                audio.playPickup();
                moneyEl.innerText = `$ ${String(money).padStart(6, '0')}`;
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
})();
