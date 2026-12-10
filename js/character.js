window.Game = window.Game || {};

(function () {
    function createFabricTexture(baseHex, accentHex, repeatX = 2, repeatY = 2) {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, size, size);

        // Trama sutil de tecido
        for (let y = 0; y < size; y += 4) {
            for (let x = 0; x < size; x += 4) {
                const n = Math.sin(x * 19.7 + y * 31.3) * 43758.5453;
                const rnd = n - Math.floor(n);
                if (rnd > 0.65) {
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
                    ctx.fillRect(x, y, 2, 2);
                } else if (rnd < 0.25) {
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.06)';
                    ctx.fillRect(x, y, 2, 2);
                }
            }
        }

        if (accentHex) {
            ctx.fillStyle = accentHex;
            ctx.fillRect(size * 0.485, 0, size * 0.03, size);
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeatX, repeatY);
        tex.encoding = THREE.sRGBEncoding;
        tex.needsUpdate = true;
        return tex;
    }

    function createFabricBump(size = 256) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, size, size);

        for (let y = 0; y < size; y += 3) {
            for (let x = 0; x < size; x += 3) {
                const n = Math.sin(x * 41.1 + y * 23.7) * 43758.5453;
                const v = Math.floor(110 + (n - Math.floor(n)) * 36);
                ctx.fillStyle = `rgb(${v},${v},${v})`;
                ctx.fillRect(x, y, 2, 2);
            }
        }

        const bump = new THREE.CanvasTexture(canvas);
        bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
        bump.repeat.set(3, 3);
        return bump;
    }

    window.Game.ArticulatedCharacter = class ArticulatedCharacter {
        constructor() {
            this.root = new THREE.Group();
            this.walkPhase = 0;

            // Altura total das pernas + tênis até y = 0.00
            const hipY = 0.86;
            const fabricBump = createFabricBump(256);

            const jacketTex = createFabricTexture('#21618c', '#154360', 2, 2);
            const jacketMat = new THREE.MeshStandardMaterial({
                map: jacketTex,
                bumpMap: fabricBump,
                bumpScale: 0.018,
                roughness: 0.72,
                metalness: 0.06
            });

            const trimMat = new THREE.MeshStandardMaterial({
                color: 0xd5dbdb,
                roughness: 0.55,
                metalness: 0.15
            });

            const jeansTex = createFabricTexture('#1c2833', null, 2, 2);
            const jeansMat = new THREE.MeshStandardMaterial({
                map: jeansTex,
                bumpMap: fabricBump,
                bumpScale: 0.02,
                roughness: 0.85,
                metalness: 0.04
            });

            const skinMat = new THREE.MeshStandardMaterial({
                color: 0xe4b082,
                roughness: 0.58,
                metalness: 0.02
            });

            const hairMat = new THREE.MeshStandardMaterial({
                color: 0x1a1615,
                roughness: 0.76,
                metalness: 0.08
            });

            const shoeUpperMat = new THREE.MeshStandardMaterial({
                color: 0x1c2127,
                roughness: 0.65,
                metalness: 0.12
            });

            const shoeSoleMat = new THREE.MeshStandardMaterial({
                color: 0xeaecee,
                roughness: 0.82,
                metalness: 0.02
            });

            const eyeMat = new THREE.MeshStandardMaterial({
                color: 0x14171a,
                roughness: 0.25
            });

            // --- PELVE & CINTO ---
            const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.20, 0.16, 18), jeansMat);
            pelvis.scale.set(1.12, 1, 0.76);
            pelvis.position.y = hipY + 0.04;
            pelvis.castShadow = true;

            const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.055, 18), trimMat);
            belt.scale.set(1.14, 1, 0.78);
            belt.position.y = hipY + 0.10;
            belt.castShadow = true;

            this.root.add(pelvis, belt);

            // --- TORSO ESCULPIDO ---
            this.torsoGroup = new THREE.Group();
            this.torsoBaseY = hipY + 0.12;
            this.torsoGroup.position.y = this.torsoBaseY;

            const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.21, 0.58, 20), jacketMat);
            chest.scale.set(1.18, 1, 0.74);
            chest.position.y = 0.29;
            chest.castShadow = true;
            chest.receiveShadow = true;

            // Gola da jaqueta
            const collar = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.032, 12, 24), trimMat);
            collar.rotation.x = Math.PI / 2;
            collar.position.set(0, 0.58, 0.01);
            collar.castShadow = true;

            // Pescoço
            const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.095, 0.14, 16), skinMat);
            neck.position.set(0, 0.62, 0.01);
            neck.castShadow = true;

            // --- CABEÇA E CABELO ---
            this.headGroup = new THREE.Group();
            this.headGroup.position.set(0, 0.69, 0.01);

            const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.195, 24, 24), skinMat);
            cranium.scale.set(0.88, 1.08, 0.96);
            cranium.position.y = 0.19;
            cranium.castShadow = true;

            const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.115, 0.16, 18), skinMat);
            jaw.scale.set(0.88, 1, 0.92);
            jaw.position.set(0, 0.07, 0.01);
            jaw.castShadow = true;

            // Orelhas
            [-0.175, 0.175].forEach((ex) => {
                const ear = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 12), skinMat);
                ear.scale.set(0.55, 1.0, 0.85);
                ear.position.set(ex, 0.17, 0);
                ear.castShadow = true;
                this.headGroup.add(ear);
            });

            // Olhos e nariz sutil
            [-0.058, 0.058].forEach((ox) => {
                const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), eyeMat);
                eye.position.set(ox, 0.185, 0.175);
                this.headGroup.add(eye);
            });

            const nose = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.065, 10), skinMat);
            nose.rotation.x = Math.PI * 0.42;
            nose.position.set(0, 0.155, 0.185);
            this.headGroup.add(nose);

            // Cabelo com volume e topete
            const hairCap = new THREE.Mesh(
                new THREE.SphereGeometry(0.205, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62),
                hairMat
            );
            hairCap.scale.set(0.9, 1.08, 0.98);
            hairCap.position.set(0, 0.205, -0.01);
            hairCap.castShadow = true;

            const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.075, 0.26), hairMat);
            hairTop.position.set(0, 0.37, 0.01);
            hairTop.rotation.x = 0.08;
            hairTop.castShadow = true;

            this.headGroup.add(cranium, jaw, hairCap, hairTop);

            // --- BRAÇOS COM OMBRO E COTOVELO ---
            function buildArm(side) {
                const sign = side === 'left' ? 1 : -1;
                const shoulderPivot = new THREE.Group();
                shoulderPivot.position.set(sign * 0.34, 0.51, 0);

                const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 16), jacketMat);
                shoulderCap.castShadow = true;

                const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.072, 0.29, 14), jacketMat);
                upperArm.position.y = -0.145;
                upperArm.castShadow = true;

                const elbowPivot = new THREE.Group();
                elbowPivot.position.y = -0.29;

                const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 14), skinMat);
                elbowJoint.castShadow = true;

                const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.26, 14), skinMat);
                forearm.position.y = -0.13;
                forearm.castShadow = true;

                const hand = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 14), skinMat);
                hand.scale.set(0.85, 1.15, 0.65);
                hand.position.y = -0.285;
                hand.castShadow = true;

                elbowPivot.add(elbowJoint, forearm, hand);
                shoulderPivot.add(shoulderCap, upperArm, elbowPivot);

                return { shoulderPivot, elbowPivot };
            }

            const leftArm = buildArm('left');
            const rightArm = buildArm('right');
            this.leftArmPivot = leftArm.shoulderPivot;
            this.rightArmPivot = rightArm.shoulderPivot;
            this.leftElbowPivot = leftArm.elbowPivot;
            this.rightElbowPivot = rightArm.elbowPivot;

            this.torsoGroup.add(
                chest,
                collar,
                neck,
                this.headGroup,
                this.leftArmPivot,
                this.rightArmPivot
            );
            this.root.add(this.torsoGroup);

            // --- PERNAS COM QUADRIL, JOELHO E TÊNIS ---
            function buildLeg(side) {
                const sign = side === 'left' ? 1 : -1;
                const hipPivot = new THREE.Group();
                hipPivot.position.set(sign * 0.135, hipY, 0);

                // Coxa: de y = 0 até y = -0.38
                const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.092, 0.38, 16), jeansMat);
                thigh.position.y = -0.19;
                thigh.castShadow = true;

                const kneePivot = new THREE.Group();
                kneePivot.position.y = -0.38;

                const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 14), jeansMat);
                kneeCap.castShadow = true;

                // Canela: de y = 0 até y = -0.37 (total da perna = 0.75)
                const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.074, 0.37, 16), jeansMat);
                shin.position.y = -0.185;
                shin.castShadow = true;

                // Tênis: de y = -0.37 até y = -0.48 (altura total = 0.86 -> encosta em y = 0.00)
                const sole = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.035, 0.31), shoeSoleMat);
                sole.position.set(0, -0.4625, 0.045);
                sole.castShadow = true;
                sole.receiveShadow = true;

                const upper = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.075, 0.295), shoeUpperMat);
                upper.position.set(0, -0.408, 0.04);
                upper.castShadow = true;

                const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.174, 0.022, 0.18), trimMat);
                stripe.position.set(0, -0.415, 0.03);

                kneePivot.add(kneeCap, shin, sole, upper, stripe);
                hipPivot.add(thigh, kneePivot);

                return { hipPivot, kneePivot };
            }

            const leftLeg = buildLeg('left');
            const rightLeg = buildLeg('right');
            this.leftLegPivot = leftLeg.hipPivot;
            this.rightLegPivot = rightLeg.hipPivot;
            this.leftKneePivot = leftLeg.kneePivot;
            this.rightKneePivot = rightLeg.kneePivot;

            this.root.add(this.leftLegPivot, this.rightLegPivot);
        }

        updateAnimation(speedRatio, isGrounded, onStep) {
            if (!isGrounded) {
                this.leftLegPivot.rotation.x = -0.48;
                this.rightLegPivot.rotation.x = 0.36;
                this.leftKneePivot.rotation.x = 0.55;
                this.rightKneePivot.rotation.x = 0.25;

                this.leftArmPivot.rotation.x = 0.62;
                this.rightArmPivot.rotation.x = -0.62;
                this.leftElbowPivot.rotation.x = -0.45;
                this.rightElbowPivot.rotation.x = -0.45;
                return;
            }

            if (speedRatio > 0.05) {
                const prevPhase = this.walkPhase;
                this.walkPhase += 0.14 + speedRatio * 0.17;

                const swing = Math.sin(this.walkPhase) * (0.52 + speedRatio * 0.45);
                this.leftLegPivot.rotation.x = swing;
                this.rightLegPivot.rotation.x = -swing;

                // Joelho dobra para trás quando a perna balança para trás/cima
                this.leftKneePivot.rotation.x = Math.max(0, -Math.cos(this.walkPhase)) * (0.55 + speedRatio * 0.45);
                this.rightKneePivot.rotation.x = Math.max(0, Math.cos(this.walkPhase)) * (0.55 + speedRatio * 0.45);

                // Braços balançam opostos às pernas com cotovelo flexionado
                this.leftArmPivot.rotation.x = -swing * 0.75;
                this.rightArmPivot.rotation.x = swing * 0.75;

                const elbowFlex = -0.25 - speedRatio * 0.55;
                this.leftElbowPivot.rotation.x = elbowFlex - Math.max(0, Math.sin(this.walkPhase)) * 0.25;
                this.rightElbowPivot.rotation.x = elbowFlex - Math.max(0, -Math.sin(this.walkPhase)) * 0.25;

                // Leve inclinação do tronco ao correr e balanço vertical
                this.torsoGroup.rotation.x = speedRatio * 0.12;
                this.torsoGroup.position.y = this.torsoBaseY + Math.abs(Math.cos(this.walkPhase)) * 0.045;
                this.headGroup.rotation.x = -this.torsoGroup.rotation.x * 0.7;

                if (Math.floor(prevPhase / Math.PI) !== Math.floor(this.walkPhase / Math.PI)) {
                    if (onStep) onStep(speedRatio > 0.65);
                }
            } else {
                this.walkPhase += 0.03;
                this.leftLegPivot.rotation.x *= 0.8;
                this.rightLegPivot.rotation.x *= 0.8;
                this.leftKneePivot.rotation.x *= 0.8;
                this.rightKneePivot.rotation.x *= 0.8;
                this.torsoGroup.rotation.x *= 0.85;
                this.headGroup.rotation.x *= 0.85;

                this.leftArmPivot.rotation.x = Math.sin(this.walkPhase) * 0.04;
                this.rightArmPivot.rotation.x = -Math.sin(this.walkPhase) * 0.04;
                this.leftElbowPivot.rotation.x = -0.18 + Math.cos(this.walkPhase) * 0.04;
                this.rightElbowPivot.rotation.x = -0.18 - Math.cos(this.walkPhase) * 0.04;
                this.torsoGroup.position.y = this.torsoBaseY + Math.sin(this.walkPhase * 2) * 0.012;
            }
        }
    };
})();
