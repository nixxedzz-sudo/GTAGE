(function () {
    const { AudioSystem, buildWorld, createSportsCar, ArticulatedCharacter, MAP_LIMIT } = window.Game;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 1000);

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
    const { colliders, pickups } = buildWorld(scene, renderer);

    const player = new ArticulatedCharacter();
    player.root.position.set(0, 0.45, 5.5);
    scene.add(player.root);

    const car = createSportsCar(renderer);
    car.position.set(6, 0, 0);
    scene.add(car);

    let isPlaying = false;
    let inCar = false;
    let money = 0;
    let carSpeed = 0;
    let playerVelY = 0;
    let isGrounded = true;
    let cameraYaw = 0;
    let menuAngle = 0;
    const keys = {};

    const mainMenu = document.getElementById('main-menu');
    const controlsModal = document.getElementById('controls-modal');
    const hud = document.getElementById('hud');
    const speedEl = document.getElementById('speedometer');
    const statusEl = document.getElementById('status-msg');
    const moneyEl = document.getElementById('money');

    document.getElementById('btn-play').addEventListener('click', () => {
        audio.init();
        isPlaying = true;
        mainMenu.classList.add('hidden');
        hud.classList.remove('hidden');
        if (inCar) audio.startCar();
        if (renderer.domElement.requestPointerLock) {
            renderer.domElement.requestPointerLock();
        }
    });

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
        if (!isPlaying) return;
        if (e.code === 'KeyF') toggleVehicle();
        if (e.code === 'KeyH' && inCar) audio.playHorn();
    });

    window.addEventListener('keyup', (e) => {
        keys[e.code] = false;
    });

    renderer.domElement.addEventListener('click', () => {
        if (isPlaying && renderer.domElement.requestPointerLock) {
            renderer.domElement.requestPointerLock();
        }
    });

    document.addEventListener('pointerlockchange', () => {
        if (document.pointerLockElement !== renderer.domElement && isPlaying) {
            isPlaying = false;
            audio.stopCar();
            hud.classList.add('hidden');
            mainMenu.classList.remove('hidden');
        }
    });

    document.addEventListener('mousemove', (e) => {
        if (isPlaying && document.pointerLockElement === renderer.domElement) {
            cameraYaw -= e.movementX * 0.0045;
        }
    });

    function toggleVehicle() {
        if (!inCar) {
            if (player.root.position.distanceTo(car.position) < 4.7) {
                inCar = true;
                player.root.visible = false;
                statusEl.innerText = 'DIRIGINDO — ESPORTIVO';
                statusEl.style.borderLeftColor = '#e74c3c';
                audio.playDoor();
                audio.startCar();
            }
        } else {
            inCar = false;
            player.root.visible = true;
            const offset = new THREE.Vector3(-2.4, 0.45, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), car.rotation.y);
            player.root.position.copy(car.position).add(offset);
            player.root.position.x = THREE.MathUtils.clamp(player.root.position.x, -MAP_LIMIT + 3.5, MAP_LIMIT - 3.5);
            player.root.position.z = THREE.MathUtils.clamp(player.root.position.z, -MAP_LIMIT + 3.5, MAP_LIMIT - 3.5);
            player.root.position.y = 0.45;
            statusEl.innerText = 'A PÉ';
            statusEl.style.borderLeftColor = '#e67e22';
            speedEl.innerText = '0 KM/H';
            audio.playDoor();
            audio.stopCar();
        }
    }

    function collidesAt(pos, radius) {
        if (
            pos.x - radius < -MAP_LIMIT + 2.2 ||
            pos.x + radius > MAP_LIMIT - 2.2 ||
            pos.z - radius < -MAP_LIMIT + 2.2 ||
            pos.z + radius > MAP_LIMIT - 2.2
        ) {
            return true;
        }
        const box = new THREE.Box3(
            new THREE.Vector3(pos.x - radius, 0, pos.z - radius),
            new THREE.Vector3(pos.x + radius, 3, pos.z + radius)
        );
        for (let i = 0; i < colliders.length; i++) {
            if (box.intersectsBox(colliders[i])) return true;
        }
        return false;
    }

    function followCamera(targetPos, yaw, dist, height, lerpAlpha) {
        const desired = new THREE.Vector3(
            targetPos.x + Math.sin(yaw) * -dist,
            targetPos.y + height,
            targetPos.z + Math.cos(yaw) * -dist
        );
        desired.x = THREE.MathUtils.clamp(desired.x, -MAP_LIMIT + 1.5, MAP_LIMIT - 1.5);
        desired.z = THREE.MathUtils.clamp(desired.z, -MAP_LIMIT + 1.5, MAP_LIMIT - 1.5);
        desired.y = Math.max(desired.y, 1.2);

        camera.position.lerp(desired, lerpAlpha);
        camera.lookAt(targetPos.x, targetPos.y + 1.4, targetPos.z);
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

            if (!collidesAt(nextPos, 2.2)) {
                car.position.copy(nextPos);
            } else {
                const impact = Math.abs(carSpeed) / maxSpeed;
                if (impact > 0.14) audio.playCrash(impact);
                carSpeed = -carSpeed * 0.42;
            }

            followCamera(car.position, car.rotation.y + cameraYaw, 10.8, 5.2, 0.16);
        } else {
            const running = Boolean(keys['ShiftLeft'] || keys['ShiftRight']);
            const moveSpeed = running ? 0.38 : 0.23;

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

                if (!collidesAt(nextPos, 0.55)) {
                    player.root.position.copy(nextPos);
                    moved = true;
                }
            }

            if (keys['Space'] && isGrounded) {
                playerVelY = 0.32;
                isGrounded = false;
                audio.playJump();
            }

            player.root.position.y += playerVelY;
            if (player.root.position.y > 0.45) {
                playerVelY -= 0.015;
            } else {
                player.root.position.y = 0.45;
                playerVelY = 0;
                isGrounded = true;
            }

            const speedRatio = moved ? (running ? 1.0 : 0.5) : 0;
            player.updateAnimation(speedRatio, isGrounded, (isRun) => audio.playStep(isRun));

            followCamera(player.root.position, cameraYaw, 6.2, 3.6, 0.2);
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
