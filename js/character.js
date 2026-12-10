import * as THREE from 'three';

export class ArticulatedCharacter {
    constructor() {
        this.root = new THREE.Group();
        this.walkPhase = 0;

        const jacketMat = new THREE.MeshStandardMaterial({ color: 0x2471a3, roughness: 0.72, metalness: 0.08 });
        const jeansMat = new THREE.MeshStandardMaterial({ color: 0x1f2d3d, roughness: 0.85, metalness: 0.05 });
        const skinMat = new THREE.MeshStandardMaterial({ color: 0xe8b482, roughness: 0.62, metalness: 0.02 });
        const hairMat = new THREE.MeshStandardMaterial({ color: 0x1b1817, roughness: 0.8 });
        const shoeMat = new THREE.MeshStandardMaterial({ color: 0x171a1e, roughness: 0.75 });

        // Tronco e Cabeça
        this.torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.58, 8, 16), jacketMat);
        this.torso.position.y = 1.25;
        this.torso.castShadow = true;

        this.headGroup = new THREE.Group();
        this.headGroup.position.y = 1.78;

        const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.23, 20, 20), skinMat);
        headMesh.scale.set(0.92, 1.08, 0.96);
        headMesh.position.y = 0.18;
        headMesh.castShadow = true;

        const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
        hairMesh.position.set(0, 0.21, -0.02);
        hairMesh.castShadow = true;

        this.headGroup.add(headMesh, hairMesh);

        // Braços articulados (pivô no ombro)
        this.leftArmPivot = new THREE.Group();
        this.leftArmPivot.position.set(0.36, 1.56, 0);
        const lArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.46, 6, 12), skinMat);
        lArm.position.y = -0.28;
        lArm.castShadow = true;
        this.leftArmPivot.add(lArm);

        this.rightArmPivot = new THREE.Group();
        this.rightArmPivot.position.set(-0.36, 1.56, 0);
        const rArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.46, 6, 12), skinMat);
        rArm.position.y = -0.28;
        rArm.castShadow = true;
        this.rightArmPivot.add(rArm);

        // Pernas articuladas (pivô no quadril)
        this.leftLegPivot = new THREE.Group();
        this.leftLegPivot.position.set(0.14, 0.92, 0);
        const lLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.54, 6, 12), jeansMat);
        lLeg.position.y = -0.36;
        lLeg.castShadow = true;
        const lShoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.36), shoeMat);
        lShoe.position.set(0, -0.78, 0.05);
        lShoe.castShadow = true;
        this.leftLegPivot.add(lLeg, lShoe);

        this.rightLegPivot = new THREE.Group();
        this.rightLegPivot.position.set(-0.14, 0.92, 0);
        const rLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.54, 6, 12), jeansMat);
        rLeg.position.y = -0.36;
        rLeg.castShadow = true;
        const rShoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.36), shoeMat);
        rShoe.position.set(0, -0.78, 0.05);
        rShoe.castShadow = true;
        this.rightLegPivot.add(rLeg, rShoe);

        this.root.add(
            this.torso,
            this.headGroup,
            this.leftArmPivot,
            this.rightArmPivot,
            this.leftLegPivot,
            this.rightLegPivot
        );
    }

    updateAnimation(speedRatio, isGrounded, onStep) {
        if (!isGrounded) {
            // Pose no ar durante o pulo
            this.leftLegPivot.rotation.x = -0.45;
            this.rightLegPivot.rotation.x = 0.35;
            this.leftArmPivot.rotation.x = 0.55;
            this.rightArmPivot.rotation.x = -0.55;
            return;
        }

        if (speedRatio > 0.05) {
            const prevPhase = this.walkPhase;
            this.walkPhase += 0.14 + speedRatio * 0.16;

            const swing = Math.sin(this.walkPhase) * (0.55 + speedRatio * 0.45);
            this.leftLegPivot.rotation.x = swing;
            this.rightLegPivot.rotation.x = -swing;
            this.leftArmPivot.rotation.x = -swing * 0.78;
            this.rightArmPivot.rotation.x = swing * 0.78;

            // Balanço vertical sutil do corpo
            this.torso.position.y = 1.25 + Math.abs(Math.cos(this.walkPhase)) * 0.04;

            // Dispara som de passo nos cruzamentos de fase
            if (Math.floor(prevPhase / Math.PI) !== Math.floor(this.walkPhase / Math.PI)) {
                if (onStep) onStep(speedRatio > 0.65);
            }
        } else {
            // Respiração idle suave
            this.walkPhase += 0.03;
            this.leftLegPivot.rotation.x *= 0.8;
            this.rightLegPivot.rotation.x *= 0.8;
            this.leftArmPivot.rotation.x = Math.sin(this.walkPhase) * 0.04;
            this.rightArmPivot.rotation.x = -Math.sin(this.walkPhase) * 0.04;
            this.torso.position.y = 1.25 + Math.sin(this.walkPhase * 2) * 0.01;
        }
    }
}
