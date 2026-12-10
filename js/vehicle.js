window.Game = window.Game || {};

(function () {
    function createSportsCarPaint(hexColor, anisotropy) {
        const size = 1024;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = hexColor;
        ctx.fillRect(0, 0, size, size);

        const grad = ctx.createLinearGradient(0, 0, size, size);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
        grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.0)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0.25)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);

        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.fillRect(size * 0.43, 0, 34, size);
        ctx.fillRect(size * 0.536, 0, 34, size);

        const tex = new THREE.CanvasTexture(canvas);
        tex.anisotropy = anisotropy;
        tex.encoding = THREE.sRGBEncoding;
        tex.needsUpdate = true;
        return tex;
    }

    window.Game.createSportsCar = function createSportsCar(renderer) {
        const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);
        const root = new THREE.Group();

        // Altura da roda: raio 0.46 -> centro em y = 0.46 faz a parte de baixo encostar em y = 0.00
        const wheelRadius = 0.46;
        const wheelY = wheelRadius;

        const paintMat = new THREE.MeshStandardMaterial({
            map: createSportsCarPaint('#d93829', anisotropy),
            roughness: 0.2,
            metalness: 0.72
        });

        const darkTrimMat = new THREE.MeshStandardMaterial({
            color: 0x15181d,
            roughness: 0.45,
            metalness: 0.55
        });

        const glassMat = new THREE.MeshStandardMaterial({
            color: 0x0d1520,
            roughness: 0.08,
            metalness: 0.92
        });

        const chromeMat = new THREE.MeshStandardMaterial({
            color: 0xe5eaf0,
            roughness: 0.18,
            metalness: 0.92
        });

        // Perfil lateral levantado acima do solo (base em y = 0.34, sem bevel negativo)
        const sideShape = new THREE.Shape();
        sideShape.moveTo(-2.35, 0.34);
        sideShape.lineTo(2.35, 0.34);
        sideShape.lineTo(2.42, 0.78);
        sideShape.lineTo(1.55, 1.06);
        sideShape.lineTo(0.45, 1.10);
        sideShape.lineTo(-0.15, 1.64);
        sideShape.lineTo(-1.35, 1.64);
        sideShape.lineTo(-2.15, 1.10);
        sideShape.lineTo(-2.38, 0.96);
        sideShape.closePath();

        const bodyGeo = new THREE.ExtrudeGeometry(sideShape, {
            depth: 2.15,
            bevelEnabled: true,
            bevelSegments: 3,
            steps: 1,
            bevelSize: 0.06,
            bevelThickness: 0.08
        });
        bodyGeo.rotateY(Math.PI / 2);
        bodyGeo.translate(-1.075, 0.06, 0);

        const chassis = new THREE.Mesh(bodyGeo, paintMat);
        chassis.castShadow = true;
        chassis.receiveShadow = true;
        root.add(chassis);

        const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.56, 1.65), glassMat);
        cabin.position.set(0, 1.34, -0.75);
        cabin.rotation.x = 0.08;
        cabin.castShadow = true;
        root.add(cabin);

        const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.06, 0.92), glassMat);
        windshield.position.set(0, 1.36, 0.32);
        windshield.rotation.x = -0.58;
        root.add(windshield);

        const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.28, 0.35), darkTrimMat);
        frontBumper.position.set(0, 0.44, 2.35);
        frontBumper.castShadow = true;

        const grille = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.24, 0.12), darkTrimMat);
        grille.position.set(0, 0.70, 2.46);

        const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.26, 0.35), darkTrimMat);
        rearDiffuser.position.set(0, 0.44, -2.35);

        [-0.65, 0.65].forEach(ex => {
            const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.35, 16), chromeMat);
            pipe.rotation.x = Math.PI / 2;
            pipe.position.set(ex, 0.38, -2.52);
            root.add(pipe);
        });

        const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.09, 0.46), darkTrimMat);
        wingBlade.position.set(0, 1.40, -2.18);
        wingBlade.castShadow = true;

        [-0.82, 0.82].forEach(sx => {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.22), darkTrimMat);
            post.position.set(sx, 1.20, -2.18);
            root.add(post);
        });

        const hlMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: 0xfff2c2,
            emissiveIntensity: 1.5
        });
        const tlMat = new THREE.MeshStandardMaterial({
            color: 0xff2424,
            emissive: 0xd90429,
            emissiveIntensity: 1.2
        });

        [-0.86, 0.86].forEach(lx => {
            const hl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.1), hlMat);
            hl.position.set(lx, 0.88, 2.45);
            const tl = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.18, 0.1), tlMat);
            tl.position.set(lx, 0.92, -2.45);
            root.add(hl, tl);
        });

        const tireMat = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.85, metalness: 0.1 });
        const caliperMat = new THREE.MeshStandardMaterial({ color: 0xe67e22, roughness: 0.3, metalness: 0.6 });
        const wheelMeshes = [];

        [
            [-1.24, wheelY, 1.48], [1.24, wheelY, 1.48],
            [-1.24, wheelY, -1.48], [1.24, wheelY, -1.48]
        ].forEach(([wx, wy, wz]) => {
            const wheelPivot = new THREE.Group();
            wheelPivot.position.set(wx, wy, wz);

            const spinGroup = new THREE.Group();
            const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.42, 28), tireMat);
            tire.rotation.z = Math.PI / 2;
            tire.castShadow = true;

            const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.44, 20), chromeMat);
            rim.rotation.z = Math.PI / 2;

            const spokeA = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.08), darkTrimMat);
            const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.54), darkTrimMat);

            const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.14), caliperMat);
            caliper.position.set(wx < 0 ? 0.12 : -0.12, 0.12, 0.14);

            spinGroup.add(tire, rim, spokeA, spokeB);
            wheelPivot.add(spinGroup, caliper);
            root.add(wheelPivot);
            wheelMeshes.push(spinGroup);
        });

        root.add(frontBumper, grille, rearDiffuser, wingBlade);
        root.userData.wheels = wheelMeshes;
        return root;
    };
})();
