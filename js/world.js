window.Game = window.Game || {};
window.Game.MAP_LIMIT = 205;

(function () {
    function hash2D(x, y) {
        const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
        return s - Math.floor(s);
    }

    function configureTexture(canvas, repeatX, repeatY, maxAnisotropy = 8) {
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeatX, repeatY);
        tex.anisotropy = maxAnisotropy;
        tex.encoding = THREE.sRGBEncoding;
        tex.needsUpdate = true;
        return tex;
    }

    function createAsphaltMaps(anisotropy) {
        const size = 1024;
        const cCanvas = document.createElement('canvas');
        cCanvas.width = cCanvas.height = size;
        const ctx = cCanvas.getContext('2d');

        const bCanvas = document.createElement('canvas');
        bCanvas.width = bCanvas.height = size;
        const bCtx = bCanvas.getContext('2d');

        ctx.fillStyle = '#22262c';
        ctx.fillRect(0, 0, size, size);
        bCtx.fillStyle = '#808080';
        bCtx.fillRect(0, 0, size, size);

        const cImg = ctx.getImageData(0, 0, size, size);
        const bImg = bCtx.getImageData(0, 0, size, size);

        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const idx = (y * size + x) * 4;
                const fine = (hash2D(x, y) - 0.5) * 32;
                const coarse = (hash2D(Math.floor(x / 8), Math.floor(y / 8)) - 0.5) * 16;
                const v = fine + coarse;

                cImg.data[idx] = Math.min(255, Math.max(0, 34 + v));
                cImg.data[idx + 1] = Math.min(255, Math.max(0, 38 + v));
                cImg.data[idx + 2] = Math.min(255, Math.max(0, 44 + v));
                cImg.data[idx + 3] = 255;

                const bv = Math.min(255, Math.max(0, 128 + fine * 2.4));
                bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bv;
                bImg.data[idx + 3] = 255;
            }
        }
        ctx.putImageData(cImg, 0, 0);
        bCtx.putImageData(bImg, 0, 0);

        for (let i = 0; i < 45; i++) {
            const px = hash2D(i, 17) * size;
            const py = hash2D(i, 31) * size;
            const pr = 25 + hash2D(i, 53) * 85;
            const grad = ctx.createRadialGradient(px, py, 4, px, py, pr);
            grad.addColorStop(0, 'rgba(8, 10, 13, 0.34)');
            grad.addColorStop(1, 'rgba(8, 10, 13, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(px, py, pr, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.fillStyle = 'rgba(245, 196, 24, 0.9)';
        for (let y = 24; y < size; y += 128) {
            ctx.fillRect(size / 2 - 18, y, 12, 72);
            ctx.fillRect(size / 2 + 6, y, 12, 72);
        }

        const map = configureTexture(cCanvas, 34, 34, anisotropy);
        const bumpMap = new THREE.CanvasTexture(bCanvas);
        bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
        bumpMap.repeat.set(34, 34);
        bumpMap.anisotropy = anisotropy;

        return { map, bumpMap };
    }

    function createSidewalkMaps(anisotropy) {
        const size = 1024;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d');

        const bCanvas = document.createElement('canvas');
        bCanvas.width = bCanvas.height = size;
        const bCtx = bCanvas.getContext('2d');

        const cells = 12;
        const step = size / cells;

        for (let y = 0; y < cells; y++) {
            for (let x = 0; x < cells; x++) {
                const delta = (hash2D(x, y) - 0.5) * 16;
                ctx.fillStyle = `rgb(${146 + delta}, ${152 + delta}, ${158 + delta})`;
                ctx.fillRect(x * step, y * step, step, step);

                ctx.strokeStyle = 'rgba(40, 45, 52, 0.65)';
                ctx.lineWidth = 3;
                ctx.strokeRect(x * step + 1.5, y * step + 1.5, step - 3, step - 3);

                bCtx.fillStyle = '#a8a8a8';
                bCtx.fillRect(x * step + 3, y * step + 3, step - 6, step - 6);
                bCtx.strokeStyle = '#262626';
                bCtx.lineWidth = 4;
                bCtx.strokeRect(x * step, y * step, step, step);
            }
        }

        for (let i = 0; i < 9000; i++) {
            const gx = hash2D(i, 71) * size;
            const gy = hash2D(i, 97) * size;
            ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
            ctx.fillRect(gx, gy, 2, 2);
        }

        const map = configureTexture(canvas, 5, 5, anisotropy);
        const bumpMap = new THREE.CanvasTexture(bCanvas);
        bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
        bumpMap.repeat.set(5, 5);
        bumpMap.anisotropy = anisotropy;

        return { map, bumpMap };
    }

    function createBuildingFacadeTexture(variant, anisotropy) {
        const w = 1024;
        const h = 1024;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');

        const themes = [
            { wall: '#2f3a47', pillar: '#4a5a6e', winOff: '#0e1722', winOn: '#ffe29a', strip: '#e67e22' },
            { wall: '#46403d', pillar: '#69605b', winOff: '#12161b', winOn: '#ffd175', strip: '#3498db' },
            { wall: '#28333d', pillar: '#3f5161', winOff: '#0b1218', winOn: '#fff0b8', strip: '#2ecc71' },
            { wall: '#52433b', pillar: '#786357', winOff: '#161311', winOn: '#ffca6b', strip: '#e74c3c' }
        ];
        const t = themes[variant % themes.length];

        ctx.fillStyle = t.wall;
        ctx.fillRect(0, 0, w, h);

        const cols = 4;
        const rows = 8;
        const colW = w / cols;
        const rowH = h / rows;

        for (let r = 0; r < rows; r++) {
            const y0 = r * rowH;

            ctx.fillStyle = t.pillar;
            ctx.fillRect(0, y0 + rowH - 14, w, 14);
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.fillRect(0, y0 + rowH - 4, w, 4);

            for (let c = 0; c < cols; c++) {
                const x0 = c * colW;
                ctx.fillStyle = t.pillar;
                ctx.fillRect(x0, y0, 16, rowH);

                const wx = x0 + 28;
                const wy = y0 + 18;
                const ww = colW - 44;
                const wh = rowH - 42;

                ctx.fillStyle = '#141920';
                ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);

                const lit = hash2D(c + variant * 19, r * 29) > 0.65;
                if (lit) {
                    const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
                    g.addColorStop(0, t.winOn);
                    g.addColorStop(1, '#d99b38');
                    ctx.fillStyle = g;
                } else {
                    const g = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
                    g.addColorStop(0, '#223447');
                    g.addColorStop(0.55, t.winOff);
                    g.addColorStop(1, '#16222e');
                    ctx.fillStyle = g;
                }
                ctx.fillRect(wx, wy, ww, wh);

                ctx.fillStyle = lit ? 'rgba(255,255,255,0.22)' : 'rgba(140,200,255,0.14)';
                ctx.beginPath();
                ctx.moveTo(wx, wy + wh * 0.7);
                ctx.lineTo(wx + ww * 0.7, wy);
                ctx.lineTo(wx + ww * 0.9, wy);
                ctx.lineTo(wx, wy + wh * 0.9);
                ctx.closePath();
                ctx.fill();

                ctx.fillStyle = '#12161c';
                ctx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
            }
        }

        ctx.fillStyle = 'rgba(10, 13, 18, 0.88)';
        ctx.fillRect(28, h * 0.5 - 16, w - 56, 32);
        ctx.fillStyle = t.strip;
        ctx.fillRect(28, h * 0.5 + 12, w - 56, 4);

        return configureTexture(canvas, 1, 2, anisotropy);
    }

    function createBoundaryTexture(anisotropy) {
        const w = 1024;
        const h = 256;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#323942';
        ctx.fillRect(0, 0, w, h);

        for (let i = 0; i < 5000; i++) {
            ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)';
            ctx.fillRect(hash2D(i, 7) * w, hash2D(i, 13) * h, 3, 2);
        }

        ctx.fillStyle = '#f39c12';
        ctx.fillRect(0, 0, w, 52);
        ctx.fillStyle = '#11151a';
        for (let x = -96; x < w + 96; x += 96) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x + 48, 0);
            ctx.lineTo(x + 16, 52);
            ctx.lineTo(x - 32, 52);
            ctx.closePath();
            ctx.fill();
        }

        return configureTexture(canvas, 22, 1, anisotropy);
    }

    window.Game.buildWorld = function buildWorld(scene, renderer) {
        const MAP_LIMIT = window.Game.MAP_LIMIT;
        const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);
        const colliders = [];
        const sidewalks = [];
        const pickups = [];

        scene.background = new THREE.Color(0x7fb3d5);
        scene.fog = new THREE.FogExp2(0x7fb3d5, 0.0038);

        const hemi = new THREE.HemisphereLight(0xd6eaf8, 0x2c3e50, 0.8);
        scene.add(hemi);

        const sun = new THREE.DirectionalLight(0xfff4e0, 1.25);
        sun.position.set(100, 165, 90);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.near = 20;
        sun.shadow.camera.far = 430;
        const bound = 190;
        sun.shadow.camera.left = -bound;
        sun.shadow.camera.right = bound;
        sun.shadow.camera.top = bound;
        sun.shadow.camera.bottom = -bound;
        sun.shadow.bias = -0.0004;
        scene.add(sun);

        const asphalt = createAsphaltMaps(anisotropy);
        const ground = new THREE.Mesh(
            new THREE.PlaneGeometry(430, 430),
            new THREE.MeshStandardMaterial({
                map: asphalt.map,
                bumpMap: asphalt.bumpMap,
                bumpScale: 0.09,
                roughness: 0.84,
                metalness: 0.08
            })
        );
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        scene.add(ground);

        const wallTex = createBoundaryTexture(anisotropy);
        const wallMat = new THREE.MeshStandardMaterial({
            map: wallTex,
            roughness: 0.68,
            metalness: 0.15,
            side: THREE.DoubleSide
        });
        const wallH = 10;
        const wallT = 4;
        const span = MAP_LIMIT * 2 + wallT;

        const walls = [
            [span, wallH, wallT, 0, wallH / 2, -MAP_LIMIT],
            [span, wallH, wallT, 0, wallH / 2, MAP_LIMIT],
            [wallT, wallH, span, -MAP_LIMIT, wallH / 2, 0],
            [wallT, wallH, span, MAP_LIMIT, wallH / 2, 0]
        ];

        walls.forEach(([w, h, d, x, y, z]) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
            mesh.position.set(x, y, z);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            scene.add(mesh);
            colliders.push(new THREE.Box3().setFromObject(mesh));
        });

        const sidewalk = createSidewalkMaps(anisotropy);
        const sidewalkMat = new THREE.MeshStandardMaterial({
            map: sidewalk.map,
            bumpMap: sidewalk.bumpMap,
            bumpScale: 0.06,
            roughness: 0.86,
            metalness: 0.05
        });

        const facadeMats = [0, 1, 2, 3].map(idx => new THREE.MeshStandardMaterial({
            map: createBuildingFacadeTexture(idx, anisotropy),
            roughness: 0.42,
            metalness: 0.25
        }));

        const roofMat = new THREE.MeshStandardMaterial({ color: 0x1d232a, roughness: 0.82 });
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 });
        const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.78 });

        const blockSize = 30;
        const streetWidth = 14;
        const gridCount = 4;
        const sidewalkHeight = 0.45;

        for (let gx = -gridCount; gx <= gridCount; gx++) {
            for (let gz = -gridCount; gz <= gridCount; gz++) {
                const cx = gx * (blockSize + streetWidth);
                const cz = gz * (blockSize + streetWidth);

                const sw = new THREE.Mesh(new THREE.BoxGeometry(blockSize, sidewalkHeight, blockSize), sidewalkMat);
                sw.position.set(cx, sidewalkHeight / 2, cz);
                sw.receiveShadow = true;
                sw.castShadow = true;
                scene.add(sw);

                sidewalks.push({
                    minX: cx - blockSize / 2,
                    maxX: cx + blockSize / 2,
                    minZ: cz - blockSize / 2,
                    maxZ: cz + blockSize / 2,
                    topY: sidewalkHeight
                });

                if (gx === 0 && gz === 0) continue;

                const height = Math.floor(hash2D(gx + 31, gz + 47) * 28) + 14;
                const mat = facadeMats[Math.abs(gx * 5 + gz * 9) % facadeMats.length];
                const bldg = new THREE.Mesh(new THREE.BoxGeometry(blockSize - 4, height, blockSize - 4), mat);
                bldg.position.set(cx, height / 2 + sidewalkHeight, cz);
                bldg.castShadow = true;
                bldg.receiveShadow = true;
                scene.add(bldg);

                const roof = new THREE.Mesh(new THREE.BoxGeometry(blockSize - 3.2, 0.75, blockSize - 3.2), roofMat);
                roof.position.set(cx, height + sidewalkHeight + 0.37, cz);
                roof.castShadow = true;
                scene.add(roof);

                colliders.push(new THREE.Box3().setFromObject(bldg));

                if (hash2D(gx * 7, gz * 19) > 0.52) {
                    const tree = new THREE.Group();
                    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 2.4, 10), trunkMat);
                    trunk.position.y = 1.2;
                    trunk.castShadow = true;

                    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1), foliageMat);
                    crown.position.y = 3.1;
                    crown.castShadow = true;

                    tree.add(trunk, crown);
                    tree.position.set(cx + blockSize / 2 - 2.2, sidewalkHeight, cz + blockSize / 2 - 2.2);
                    scene.add(tree);
                }

                if (hash2D(gx * 13, gz * 23) > 0.42) {
                    const pickup = new THREE.Group();
                    const note = new THREE.Mesh(
                        new THREE.BoxGeometry(1.35, 0.12, 0.72),
                        new THREE.MeshStandardMaterial({
                            color: 0x2ecc71,
                            emissive: 0x0b5328,
                            emissiveIntensity: 0.45,
                            roughness: 0.35,
                            metalness: 0.25
                        })
                    );
                    note.castShadow = true;

                    const band = new THREE.Mesh(
                        new THREE.BoxGeometry(0.24, 0.14, 0.74),
                        new THREE.MeshStandardMaterial({ color: 0xf1c40f, roughness: 0.25, metalness: 0.75 })
                    );
                    pickup.add(note, band);
                    pickup.position.set(cx + blockSize / 2 + 3.5, 1.05, cz + blockSize / 2 + 3.5);
                    scene.add(pickup);
                    pickups.push(pickup);
                }
            }
        }

        return { colliders, sidewalks, pickups };
    };
})();
