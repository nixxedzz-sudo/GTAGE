window.Game = window.Game || {};

(function () {
    function rnd(x, y) {
        const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
        return s - Math.floor(s);
    }

    // Textura detalhada de roupa (estilo camisa social/jaqueta com lapelas e costuras)
    function createOutfitTexture() {
        const w = 512;
        const h = 512;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');

        // Base jaqueta/blazer cinza-azulado escuro elegante
        ctx.fillStyle = '#2d3748';
        ctx.fillRect(0, 0, w, h);

        // Micro-textura de tecido
        for (let y = 0; y < h; y += 3) {
            for (let x = 0; x < w; x += 3) {
                const v = rnd(x, y);
                if (v > 0.65) {
                    ctx.fillStyle = 'rgba(255,255,255,0.03)';
                    ctx.fillRect(x, y, 2, 2);
                } else if (v < 0.3) {
                    ctx.fillStyle = 'rgba(0,0,0,0.05)';
                    ctx.fillRect(x, y, 2, 2);
                }
            }
        }

        // Camisa clara por dentro na frente
        const cx = w * 0.5;
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(cx - 54, 0);
        ctx.lineTo(cx + 54, 0);
        ctx.lineTo(cx + 34, h * 0.72);
        ctx.lineTo(cx - 34, h * 0.72);
        ctx.closePath();
        ctx.fill();

        // Lapelas do paletó/jaqueta
        ctx.fillStyle = '#1a202c';
        ctx.beginPath();
        ctx.moveTo(cx - 56, 0);
        ctx.lineTo(cx - 18, 0);
        ctx.lineTo(cx - 36, h * 0.52);
        ctx.lineTo(cx - 72, h * 0.24);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(cx + 56, 0);
        ctx.lineTo(cx + 18, 0);
        ctx.lineTo(cx + 36, h * 0.52);
        ctx.lineTo(cx + 72, h * 0.24);
        ctx.closePath();
        ctx.fill();

        // Botões frontais
        ctx.fillStyle = '#cbd5e0';
        [0.34, 0.45, 0.56].forEach((py) => {
            ctx.beginPath();
            ctx.arc(cx + 8, h * py, 4, 0, Math.PI * 2);
            ctx.fill();
        });

        // Costura central nas costas
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(w * 0.75, 20);
        ctx.lineTo(w * 0.75, h - 20);
        ctx.stroke();

        const tex = new THREE.CanvasTexture(canvas);
        tex.encoding = THREE.sRGBEncoding;
        tex.needsUpdate = true;
        return tex;
    }

    function createPantsTexture() {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#1e242b';
        ctx.fillRect(0, 0, size, size);

        // Vincos verticais suaves da calça
        const grad = ctx.createLinearGradient(0, 0, size, 0);
        grad.addColorStop(0, 'rgba(0,0,0,0.18)');
        grad.addColorStop(0.25, 'rgba(255,255,255,0.05)');
        grad.addColorStop(0.5, 'rgba(0,0,0,0.14)');
        grad.addColorStop(0.75, 'rgba(255,255,255,0.05)');
        grad.addColorStop(1, 'rgba(0,0,0,0.18)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(1, 2);
        tex.encoding = THREE.sRGBEncoding;
        tex.needsUpdate = true;
        return tex;
    }

    window.Game.ArticulatedCharacter = class ArticulatedCharacter {
        constructor() {
            this.root = new THREE.Group();
            this.walkPhase = 0;

            // Altura total perna + sapato = 0.88 -> base do sapato em y = 0.00
            const hipY = 0.88;

            const outfitMat = new THREE.MeshStandardMaterial({
                map: createOutfitTexture(),
                roughness: 0.68,
                metalness: 0.06
            });

            const pantsMat = new THREE.MeshStandardMaterial({
                map: createPantsTexture(),
                roughness: 0.8,
                metalness: 0.04
            });

            const skinMat = new THREE.MeshStandardMaterial({
                color: 0xd99b72,
                roughness: 0.56,
                metalness: 0.02
            });

            const hairMat = new THREE.MeshStandardMaterial({
                color: 0x181514,
                roughness: 0.72,
                metalness: 0.08
            });

            const beltMat = new THREE.MeshStandardMaterial({
                color: 0x121417,
                roughness: 0.45,
                metalness: 0.25
            });

            const buckleMat = new THREE.MeshStandardMaterial({
                color: 0xcbd5e0,
                roughness: 0.25,
                metalness: 0.85
            });

            const shoeMat = new THREE.MeshStandardMaterial({
                color: 0x14171a,
                roughness: 0.42,
                metalness: 0.15
            });

            const soleMat = new THREE.MeshStandardMaterial({
                color: 0x262b30,
                roughness: 0.85,
                metalness: 0.05
            });

            const browMat = new THREE.MeshStandardMaterial({
                color: 0x241c18,
                roughness: 0.7
            });

            // --- QUADRIL & CINTO ---
            const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.205, 0.15, 22), pantsMat);
            pelvis.scale.set(1.16, 1, 0.78);
            pelvis.position.y = hipY + 0.04;
            pelvis.castShadow = true;

            const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.05, 22), beltMat);
            belt.scale.set(1.18, 1, 0.8);
            belt.position.y = hipY + 0.105;
            belt.castShadow = true;

            const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 0.025), buckleMat);
            buckle.position.set(0, hipY + 0.105, 0.185);

            this.root.add(pelvis, belt, buckle);

            // --- TORSO ---
            this.torsoGroup = new THREE.Group();
            this.torsoBaseY = hipY + 0.12;
            this.torsoGroup.position.y = this.torsoBaseY;

            const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.215, 0.60, 24), outfitMat);
            chest.scale.set(1.22, 1, 0.75);
            chest.position.y = 0.30;
            chest.castShadow = true;
            chest.receiveShadow = true;

            // Pescoço
            const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.095, 0.13, 18), skinMat);
            neck.position.set(0, 0.62, 0.005);
            neck.castShadow = true;

            // --- CABEÇA E CABELO ---
            this.headGroup = new THREE.Group();
            this.headGroup.position.set(0, 0.69, 0.01);

            const head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 26, 26), skinMat);
            head.scale.set(0.86, 1.12, 0.96);
            head.position.y = 0.185;
            head.castShadow = true;

            [-0.158, 0.158].forEach((ex) => {
                const ear = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), skinMat);
                ear.scale.set(0.45, 0.95, 0.75);
                ear.position.set(ex, 0.175, -0.005);
                ear.castShadow = true;
                this.headGroup.add(ear);
            });

            // Sobrancelhas discretas
            [-0.055, 0.055].forEach((bx, idx) => {
                const brow = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.014, 0.02), browMat);
                brow.position.set(bx, 0.205, 0.168);
                brow.rotation.z = idx === 0 ? -0.06 : 0.06;
                this.headGroup.add(brow);
            });

            // Cabelo modelado estilo corte curto/penteado (sem bloco quadrado)
            const hairMain = new THREE.Mesh(
                new THREE.SphereGeometry(0.193, 26, 20, 0, Math.PI * 2, 0, Math.PI * 0.58),
                hairMat
            );
            hairMain.scale.set(0.88, 1.12, 0.99);
            hairMain.position.set(0, 0.198, -0.008);
            hairMain.castShadow = true;

            const hairBack = new THREE.Mesh(
                new THREE.SphereGeometry(0.175, 20, 16),
                hairMat
            );
            hairBack.scale.set(0.85, 0.72, 0.65);
            hairBack.position.set(0, 0.195, -0.105);
            hairBack.castShadow = true;

            this.headGroup.add(head, hairMain, hairBack);

            // --- BRAÇOS COM MÃOS E DEDOS (SEM BOLAS SOLTAS) ---
            function buildArm(side) {
                const sign = side === 'left' ? 1 : -1;
                const shoulderPivot = new THREE.Group();
                shoulderPivot.position.set(sign * 0.345, 0.52, 0);

                // Manga superior afilada (encaixa no ombro sem parecer bola extra)
                const upperSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.078, 0.29, 18), outfitMat);
                upperSleeve.position.y = -0.135;
                upperSleeve.rotation.z = sign * -0.06;
                upperSleeve.castShadow = true;

                const elbowPivot = new THREE.Group();
                elbowPivot.position.y = -0.285;

                // Antebraço
                const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.056, 0.26, 16), skinMat);
                forearm.position.y = -0.13;
                forearm.castShadow = true;

                // Mão com palma e dedos
                const handGroup = new THREE.Group();
                handGroup.position.y = -0.275;

                const palm = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.095, 0.036), skinMat);
                palm.position.y = -0.04;
                palm.castShadow = true;

                for (let f = 0; f < 4; f++) {
                    const finger = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.062, 0.022), skinMat);
                    finger.position.set(-0.028 + f * 0.019, -0.11, 0.002);
                    finger.rotation.x = 0.18;
                    finger.castShadow = true;
                    handGroup.add(finger);
                }

                const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.048, 0.024), skinMat);
                thumb.position.set(sign * -0.045, -0.055, 0.018);
                thumb.rotation.z = sign * 0.45;
                handGroup.add(thumb);

                elbowPivot.add(forearm, handGroup);
                shoulderPivot.add(upperSleeve, elbowPivot);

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
                neck,
                this.headGroup,
                this.leftArmPivot,
                this.rightArmPivot
            );
            this.root.add(this.torsoGroup);

            // --- PERNAS COM QUADRIL, JOELHO E SAPATO ---
            function buildLeg(side) {
                const sign = side === 'left' ? 1 : -1;
                const hipPivot = new THREE.Group();
                hipPivot.position.set(sign * 0.135, hipY, 0);

                // Coxa: de y = 0 até y = -0.39
                const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.096, 0.39, 18), pantsMat);
                thigh.position.y = -0.195;
                thigh.castShadow = true;

                const kneePivot = new THREE.Group();
                kneePivot.position.y = -0.39;

                // Canela: de y = 0 até y = -0.38
                const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.076, 0.38, 18), pantsMat);
                shin.position.y = -0.19;
                shin.castShadow = true;

                // Sapato social/casual: de y = -0.38 até y = -0.49 (total = 0.88 -> encosta em y = 0.00)
                const sole = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.028, 0.31), soleMat);
                sole.position.set(0, -0.476, 0.05);
                sole.castShadow = true;
                sole.receiveShadow = true;

                const shoeBody = new THREE.Mesh(new THREE.BoxGeometry(0.148, 0.072, 0.295), shoeMat);
                shoeBody.position.set(0, -0.426, 0.045);
                shoeBody.castShadow = true;

                const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.074, 14, 12), shoeMat);
                toeCap.scale.set(1, 0.82, 1.15);
                toeCap.position.set(0, -0.432, 0.165);
                toeCap.castShadow = true;

                kneePivot.add(shin, sole, shoeBody, toeCap);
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
                this.leftLegPivot.rotation.x = -0.44;
                this.rightLegPivot.rotation.x = 0.32;
                this.leftKneePivot.rotation.x = 0.45;
                this.rightKneePivot.rotation.x = 0.2;

                this.leftArmPivot.rotation.x = 0.55;
                this.rightArmPivot.rotation.x = -0.55;
                this.leftElbowPivot.rotation.x = -0.38;
                this.rightElbowPivot.rotation.x = -0.38;
                return;
            }

            if (speedRatio > 0.05) {
                const prevPhase = this.walkPhase;
                this.walkPhase += 0.135 + speedRatio * 0.16;

                const swing = Math.sin(this.walkPhase) * (0.48 + speedRatio * 0.42);
                this.leftLegPivot.rotation.x = swing;
                this.rightLegPivot.rotation.x = -swing;

                this.leftKneePivot.rotation.x = Math.max(0, -Math.cos(this.walkPhase)) * (0.48 + speedRatio * 0.4);
                this.rightKneePivot.rotation.x = Math.max(0, Math.cos(this.walkPhase)) * (0.48 + speedRatio * 0.4);

                this.leftArmPivot.rotation.x = -swing * 0.72;
                this.rightArmPivot.rotation.x = swing * 0.72;

                const elbowFlex = -0.22 - speedRatio * 0.48;
                this.leftElbowPivot.rotation.x = elbowFlex - Math.max(0, Math.sin(this.walkPhase)) * 0.22;
                this.rightElbowPivot.rotation.x = elbowFlex - Math.max(0, -Math.sin(this.walkPhase)) * 0.22;

                this.torsoGroup.rotation.x = speedRatio * 0.1;
                this.torsoGroup.position.y = this.torsoBaseY + Math.abs(Math.cos(this.walkPhase)) * 0.038;
                this.headGroup.rotation.x = -this.torsoGroup.rotation.x * 0.65;

                if (Math.floor(prevPhase / Math.PI) !== Math.floor(this.walkPhase / Math.PI)) {
                    if (onStep) onStep(speedRatio > 0.65);
                }
            } else {
                // Postura de espera relaxada (estilo GTA em idle)
                this.walkPhase += 0.025;
                this.leftLegPivot.rotation.x *= 0.82;
                this.rightLegPivot.rotation.x *= 0.82;
                this.leftKneePivot.rotation.x *= 0.82;
                this.rightKneePivot.rotation.x *= 0.82;
                this.torsoGroup.rotation.x *= 0.85;
                this.headGroup.rotation.x *= 0.85;

                this.leftArmPivot.rotation.x = -0.06 + Math.sin(this.walkPhase) * 0.035;
                this.rightArmPivot.rotation.x = -0.06 - Math.sin(this.walkPhase) * 0.035;
                this.leftArmPivot.rotation.z = 0.08;
                this.rightArmPivot.rotation.z = -0.08;

                this.leftElbowPivot.rotation.x = -0.24 + Math.cos(this.walkPhase) * 0.03;
                this.rightElbowPivot.rotation.x = -0.24 - Math.cos(this.walkPhase) * 0.03;
                this.torsoGroup.position.y = this.torsoBaseY + Math.sin(this.walkPhase * 2) * 0.01;
            }
        }
    };
})();
