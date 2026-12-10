// ==========================================
// SISTEMA DE ÁUDIO HQ (Web Audio API: Ruído, FM, Filtros, Saturação)
// ==========================================
class HQAudioEngine {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.noiseBuffer = null;

        // Nós contínuos do veículo
        this.engineActive = false;
        this.oscA = null;
        this.oscB = null;
        this.subOsc = null;
        this.engineFilter = null;
        this.engineGain = null;
        this.shaper = null;

        // Som de pneus / derrapagem
        this.tireNoise = null;
        this.tireFilter = null;
        this.tireGain = null;
    }

    init() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioCtx();

            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = 0.75;
            this.masterGain.connect(this.ctx.destination);

            this.noiseBuffer = this._createNoiseBuffer(2.0);
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    _createNoiseBuffer(seconds) {
        const sampleRate = this.ctx.sampleRate;
        const length = Math.floor(sampleRate * seconds);
        const buffer = this.ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);

        // Ruído rosa/marrom suave para textura orgânica (menos agudo que white noise puro)
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < length; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + white * 0.0555179;
            b1 = 0.99332 * b1 + white * 0.0750759;
            b2 = 0.96900 * b2 + white * 0.1538520;
            b3 = 0.86650 * b3 + white * 0.3104856;
            b4 = 0.55000 * b4 + white * 0.5329522;
            b5 = -0.7616 * b5 - white * 0.0168980;
            data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
            b6 = white * 0.115926;
        }
        return buffer;
    }

    _makeDistortionCurve(amount = 35) {
        const k = amount;
        const nSamples = 44100;
        const curve = new Float32Array(nSamples);
        const deg = Math.PI / 180;
        for (let i = 0; i < nSamples; ++i) {
            const x = (i * 2) / nSamples - 1;
            curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
        }
        return curve;
    }

    startCarAudio() {
        this.init();
        if (this.engineActive) return;

        const now = this.ctx.currentTime;

        // Motor: 2 osciladores desafinados (detune) + sub-grave + saturação suave + filtro passa-baixa
        this.oscA = this.ctx.createOscillator();
        this.oscB = this.ctx.createOscillator();
        this.subOsc = this.ctx.createOscillator();

        this.oscA.type = 'sawtooth';
        this.oscB.type = 'triangle';
        this.subOsc.type = 'sine';

        this.oscA.frequency.setValueAtTime(42, now);
        this.oscB.frequency.setValueAtTime(84.5, now);
        this.subOsc.frequency.setValueAtTime(42, now);

        const oscAGain = this.ctx.createGain();
        const oscBGain = this.ctx.createGain();
        const subGain = this.ctx.createGain();
        oscAGain.gain.value = 0.22;
        oscBGain.gain.value = 0.14;
        subGain.gain.value = 0.25;

        this.shaper = this.ctx.createWaveShaper();
        this.shaper.curve = this._makeDistortionCurve(28);
        this.shaper.oversample = '2x';

        this.engineFilter = this.ctx.createBiquadFilter();
        this.engineFilter.type = 'lowpass';
        this.engineFilter.frequency.setValueAtTime(240, now);
        this.engineFilter.Q.setValueAtTime(2.5, now);

        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.setValueAtTime(0.001, now);
        this.engineGain.gain.exponentialRampToValueAtTime(0.18, now + 0.15);

        this.oscA.connect(oscAGain);
        this.oscB.connect(oscBGain);
        this.subOsc.connect(subGain);

        oscAGain.connect(this.shaper);
        oscBGain.connect(this.shaper);
        subGain.connect(this.engineFilter);
        this.shaper.connect(this.engineFilter);

        this.engineFilter.connect(this.engineGain);
        this.engineGain.connect(this.masterGain);

        this.oscA.start(now);
        this.oscB.start(now);
        this.subOsc.start(now);

        // Rolamento / Derrapagem de Pneus via Ruído Filtrado
        this.tireNoise = this.ctx.createBufferSource();
        this.tireNoise.buffer = this.noiseBuffer;
        this.tireNoise.loop = true;

        this.tireFilter = this.ctx.createBiquadFilter();
        this.tireFilter.type = 'bandpass';
        this.tireFilter.frequency.setValueAtTime(650, now);
        this.tireFilter.Q.setValueAtTime(3.0, now);

        this.tireGain = this.ctx.createGain();
        this.tireGain.gain.setValueAtTime(0.0001, now);

        this.tireNoise.connect(this.tireFilter);
        this.tireFilter.connect(this.tireGain);
        this.tireGain.connect(this.masterGain);
        this.tireNoise.start(now);

        this.engineActive = true;
    }

    updateCarAudio(speedRatio, isBraking) {
        if (!this.engineActive || !this.ctx) return;
        const now = this.ctx.currentTime;
        const absR = Math.min(Math.abs(speedRatio), 1.2);

        // Simula trocas de marcha suaves no giro do motor
        const gearCycle = (absR * 3.2) % 1;
        const rpmFactor = absR * 0.75 + gearCycle * 0.25;

        const baseFreq = 40 + rpmFactor * 95;
        this.oscA.frequency.setTargetAtTime(baseFreq, now, 0.04);
        this.oscB.frequency.setTargetAtTime(baseFreq * 1.99, now, 0.04);
        this.subOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04);

        this.engineFilter.frequency.setTargetAtTime(220 + rpmFactor * 850, now, 0.05);
        this.engineGain.gain.setTargetAtTime(0.14 + rpmFactor * 0.12, now, 0.06);

        // Som de pneu: chiado/atrito quando freia em velocidade ou curva rápido
        const skidIntensity = (isBraking && absR > 0.22) ? Math.min(absR * 0.45, 0.35) : absR * 0.05;
        this.tireFilter.frequency.setTargetAtTime(isBraking ? 1150 : 520 + absR * 400, now, 0.05);
        this.tireGain.gain.setTargetAtTime(Math.max(0.0001, skidIntensity), now, 0.05);
    }

    stopCarAudio() {
        if (!this.engineActive) return;
        const now = this.ctx.currentTime;
        try {
            this.engineGain.gain.setTargetAtTime(0.0001, now, 0.04);
            this.tireGain.gain.setTargetAtTime(0.0001, now, 0.04);
            setTimeout(() => {
                [this.oscA, this.oscB, this.subOsc, this.tireNoise].forEach(node => {
                    if (node) {
                        try { node.stop(); node.disconnect(); } catch (_) {}
                    }
                });
                this.oscA = this.oscB = this.subOsc = this.tireNoise = null;
            }, 140);
        } catch (_) {}
        this.engineActive = false;
    }

    playJump() {
        this.init();
        const now = this.ctx.currentTime;

        // Impulso grave + ar/roupa (ruído filtrado)
        const sub = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(115, now);
        sub.frequency.exponentialRampToValueAtTime(220, now + 0.14);
        subGain.gain.setValueAtTime(0.22, now);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        sub.connect(subGain);
        subGain.connect(this.masterGain);
        sub.start(now);
        sub.stop(now + 0.17);

        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(420, now);
        filter.frequency.exponentialRampToValueAtTime(1100, now + 0.14);
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.18, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        noise.connect(filter);
        filter.connect(nGain);
        nGain.connect(this.masterGain);
        noise.start(now);
        noise.stop(now + 0.16);
    }

    playPickup() {
        this.init();
        const now = this.ctx.currentTime;

        // Duplo toque harmônico com brilho metálico (tipo dinheiro/item moderno)
        const freqs = [987.77, 1318.51]; // B5 -> E6
        freqs.forEach((f, idx) => {
            const start = now + idx * 0.065;
            const osc = this.ctx.createOscillator();
            const overtone = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'triangle';
            overtone.type = 'sine';
            osc.frequency.setValueAtTime(f, start);
            overtone.frequency.setValueAtTime(f * 2.5, start);

            const overGain = this.ctx.createGain();
            overGain.gain.value = 0.15;

            gain.gain.setValueAtTime(0.001, start);
            gain.gain.linearRampToValueAtTime(0.22, start + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);

            osc.connect(gain);
            overtone.connect(overGain);
            overGain.connect(gain);
            gain.connect(this.masterGain);

            osc.start(start);
            overtone.start(start);
            osc.stop(start + 0.3);
            overtone.stop(start + 0.3);
        });
    }

    playHorn() {
        this.init();
        const now = this.ctx.currentTime;

        // Buzina automotiva bitonal real (Fá4 + Lá4) através de filtro passa-baixa
        const h1 = this.ctx.createOscillator();
        const h2 = this.ctx.createOscillator();
        h1.type = 'sawtooth';
        h2.type = 'sawtooth';
        h1.frequency.setValueAtTime(349.23, now);
        h2.frequency.setValueAtTime(440.00, now);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1400, now);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.18, now + 0.02);
        gain.gain.setValueAtTime(0.18, now + 0.22);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

        h1.connect(filter);
        h2.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);

        h1.start(now);
        h2.start(now);
        h1.stop(now + 0.34);
        h2.stop(now + 0.34);
    }

    playCrash(intensity = 0.8) {
        this.init();
        const now = this.ctx.currentTime;
        const power = Math.min(Math.max(intensity, 0.25), 1.0);

        // Impacto grave (thud)
        const thud = this.ctx.createOscillator();
        const thudGain = this.ctx.createGain();
        thud.type = 'sine';
        thud.frequency.setValueAtTime(135, now);
        thud.frequency.exponentialRampToValueAtTime(32, now + 0.28);
        thudGain.gain.setValueAtTime(0.55 * power, now);
        thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        thud.connect(thudGain);
        thudGain.connect(this.masterGain);
        thud.start(now);
        thud.stop(now + 0.32);

        // Rangido / estilhaço metálico via ruído filtrado
        const crunch = this.ctx.createBufferSource();
        crunch.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(950, now);
        bp.Q.setValueAtTime(1.4, now);

        const cGain = this.ctx.createGain();
        cGain.gain.setValueAtTime(0.45 * power, now);
        cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

        crunch.connect(bp);
        bp.connect(cGain);
        cGain.connect(this.masterGain);
        crunch.start(now);
        crunch.stop(now + 0.25);
    }

    playDoor() {
        this.init();
        const now = this.ctx.currentTime;

        // Som mecânico de trinco + batida abafada de porta de carro
        const latch = this.ctx.createOscillator();
        const latchGain = this.ctx.createGain();
        latch.type = 'triangle';
        latch.frequency.setValueAtTime(520, now);
        latch.frequency.exponentialRampToValueAtTime(140, now + 0.05);
        latchGain.gain.setValueAtTime(0.22, now);
        latchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        latch.connect(latchGain);
        latchGain.connect(this.masterGain);
        latch.start(now);
        latch.stop(now + 0.07);

        const thump = this.ctx.createOscillator();
        const thumpGain = this.ctx.createGain();
        thump.type = 'sine';
        thump.frequency.setValueAtTime(120, now + 0.05);
        thump.frequency.exponentialRampToValueAtTime(42, now + 0.18);
        thumpGain.gain.setValueAtTime(0.001, now);
        thumpGain.gain.linearRampToValueAtTime(0.32, now + 0.06);
        thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        thump.connect(thumpGain);
        thumpGain.connect(this.masterGain);
        thump.start(now + 0.05);
        thump.stop(now + 0.2);
    }
}

const sound = new HQAudioEngine();

// ==========================================
// TEXTURAS PESADAS / DETALHADAS (ALTA RESOLUÇÃO + BUMP MAPS)
// ==========================================
function seededNoise(x, y) {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return n - Math.floor(n);
}

function createHeavyAsphaltTextures() {
    const size = 512;
    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = size;
    colorCanvas.height = size;
    const ctx = colorCanvas.getContext('2d');

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bCtx = bumpCanvas.getContext('2d');

    // Base de asfalto denso
    ctx.fillStyle = '#23272c';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    // Agregado mineral fino + relevo de micro-textura
    const imgData = ctx.getImageData(0, 0, size, size);
    const bData = bCtx.getImageData(0, 0, size, size);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const idx = (y * size + x) * 4;
            const grain = (seededNoise(x, y) - 0.5) * 34;
            const patch = (seededNoise(Math.floor(x / 16), Math.floor(y / 16)) - 0.5) * 18;

            imgData.data[idx] = Math.min(255, Math.max(0, 35 + grain + patch));
            imgData.data[idx + 1] = Math.min(255, Math.max(0, 39 + grain + patch));
            imgData.data[idx + 2] = Math.min(255, Math.max(0, 44 + grain + patch));
            imgData.data[idx + 3] = 255;

            const bumpVal = Math.min(255, Math.max(0, 128 + grain * 2.2));
            bData.data[idx] = bData.data[idx + 1] = bData.data[idx + 2] = bumpVal;
            bData.data[idx + 3] = 255;
        }
    }
    ctx.putImageData(imgData, 0, 0);
    bCtx.putImageData(bData, 0, 0);

    // Manchas escuras de óleo / desgaste na pista
    for (let i = 0; i < 28; i++) {
        const rx = seededNoise(i, 11) * size;
        const ry = seededNoise(i, 23) * size;
        const rad = 18 + seededNoise(i, 37) * 55;
        const grad = ctx.createRadialGradient(rx, ry, 2, rx, ry, rad);
        grad.addColorStop(0, 'rgba(10, 12, 14, 0.35)');
        grad.addColorStop(1, 'rgba(10, 12, 14, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(rx, ry, rad, 0, Math.PI * 2);
        ctx.fill();
    }

    // Faixa central dupla amarela desgastada
    ctx.save();
    ctx.fillStyle = 'rgba(241, 196, 15, 0.85)';
    for (let y = 16; y < size; y += 64) {
        ctx.fillRect(size / 2 - 10, y, 7, 36);
        ctx.fillRect(size / 2 + 3, y, 7, 36);
    }
    // Leve desgaste sobre a tinta
    ctx.fillStyle = 'rgba(35, 39, 44, 0.25)';
    for (let i = 0; i < 180; i++) {
        ctx.fillRect(size / 2 - 14 + seededNoise(i, 5) * 28, seededNoise(i, 9) * size, 4, 2);
    }
    ctx.restore();

    const map = new THREE.CanvasTexture(colorCanvas);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(36, 36);

    const bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(36, 36);

    return { map, bumpMap };
}

function createSidewalkTextures() {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bCtx = bumpCanvas.getContext('2d');

    ctx.fillStyle = '#8d969e';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#909090';
    bCtx.fillRect(0, 0, size, size);

    // Lajes de concreto detalhadas
    const tiles = 8;
    const tileSize = size / tiles;
    for (let ty = 0; ty < tiles; ty++) {
        for (let tx = 0; tx < tiles; tx++) {
            const shade = (seededNoise(tx, ty) - 0.5) * 18;
            ctx.fillStyle = `rgb(${142 + shade}, ${150 + shade}, ${158 + shade})`;
            ctx.fillRect(tx * tileSize + 2, ty * tileSize + 2, tileSize - 4, tileSize - 4);

            // Relevo da laje
            bCtx.fillStyle = '#b5b5b5';
            bCtx.fillRect(tx * tileSize + 3, ty * tileSize + 3, tileSize - 6, tileSize - 6);
            bCtx.strokeStyle = '#303030';
            bCtx.lineWidth = 3;
            bCtx.strokeRect(tx * tileSize, ty * tileSize, tileSize, tileSize);
        }
    }

    // Grão fino de concreto
    for (let i = 0; i < 4500; i++) {
        const gx = seededNoise(i, 101) * size;
        const gy = seededNoise(i, 202) * size;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(gx, gy, 2, 2);
    }

    const map = new THREE.CanvasTexture(canvas);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(5, 5);

    const bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(5, 5);

    return { map, bumpMap };
}

function createDetailedBuildingTexture(styleIndex) {
    const w = 512;
    const h = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    const palettes = [
        { facade: '#34404e', trim: '#526377', glassDark: '#101822', glassLit: '#ffeaa7', accent: '#e67e22' },
        { facade: '#4a4542', trim: '#6e6762', glassDark: '#14171a', glassLit: '#ffd57e', accent: '#3498db' },
        { facade: '#2c363f', trim: '#465664', glassDark: '#0e151c', glassLit: '#fff0b3', accent: '#2ecc71' },
        { facade: '#574941', trim: '#7d6b5f', glassDark: '#171513', glassLit: '#ffcf70', accent: '#e74c3c' }
    ];
    const pal = palettes[styleIndex % palettes.length];

    // Base da fachada com gradiente vertical sutil
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, pal.facade);
    grad.addColorStop(1, pal.trim);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Colunas estruturais verticais
    const cols = 4;
    const rows = 14;
    const colW = w / cols;
    const rowH = h / rows;

    for (let c = 0; c <= cols; c++) {
        ctx.fillStyle = pal.trim;
        ctx.fillRect(c * colW - 5, 0, 10, h);
    }

    // Andares, janelas com vidro reflexivo, persianas/cortinas e parapeitos
    for (let r = 0; r < rows; r++) {
        const y = r * rowH;

        // Faixa horizontal de laje / parapeito
        ctx.fillStyle = pal.trim;
        ctx.fillRect(0, y + rowH - 8, w, 8);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(0, y + rowH - 2, w, 2);

        for (let c = 0; c < cols; c++) {
            const x = c * colW + 14;
            const winX = x;
            const winY = y + 12;
            const winW = colW - 28;
            const winH = rowH - 26;

            // Caixilho externo
            ctx.fillStyle = '#1b2026';
            ctx.fillRect(winX - 3, winY - 3, winW + 6, winH + 6);

            const rnd = seededNoise(c + styleIndex * 13, r * 19);
            const isLit = rnd > 0.68;

            if (isLit) {
                const roomGrad = ctx.createLinearGradient(winX, winY, winX, winY + winH);
                roomGrad.addColorStop(0, pal.glassLit);
                roomGrad.addColorStop(1, '#e09f3e');
                ctx.fillStyle = roomGrad;
            } else {
                const darkGrad = ctx.createLinearGradient(winX, winY, winX + winW, winY + winH);
                darkGrad.addColorStop(0, '#243447');
                darkGrad.addColorStop(0.5, pal.glassDark);
                darkGrad.addColorStop(1, '#182430');
                ctx.fillStyle = darkGrad;
            }
            ctx.fillRect(winX, winY, winW, winH);

            // Reflexo diagonal sutil no vidro
            ctx.fillStyle = isLit ? 'rgba(255,255,255,0.22)' : 'rgba(130,185,235,0.14)';
            ctx.beginPath();
            ctx.moveTo(winX, winY + winH * 0.65);
            ctx.lineTo(winX + winW * 0.65, winY);
            ctx.lineTo(winX + winW * 0.85, winY);
            ctx.lineTo(winX, winY + winH * 0.85);
            ctx.closePath();
            ctx.fill();

            // Divisão central da janela
            ctx.fillStyle = '#14181d';
            ctx.fillRect(winX + winW / 2 - 1.5, winY, 3, winH);
        }
    }

    // Faixa comercial / letreiro decorativo em alguns andares
    ctx.fillStyle = 'rgba(10, 12, 16, 0.85)';
    ctx.fillRect(24, h * 0.72, w - 48, 34);
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(24, h * 0.72, w - 48, 34);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
}

function createBarrierWallTexture() {
    const w = 512;
    const h = 128;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    // Concreto pesado na base
    ctx.fillStyle = '#3b424a';
    ctx.fillRect(0, 0, w, h);

    // Textura granulada
    for (let i = 0; i < 2000; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)';
        ctx.fillRect(seededNoise(i, 3) * w, seededNoise(i, 7) * h, 3, 2);
    }

    // Faixa superior de segurança industrial
    ctx.fillStyle = '#f39c12';
    ctx.fillRect(0, 0, w, 28);
    ctx.fillStyle = '#14171a';
    for (let x = -64; x < w + 64; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 24, 0);
        ctx.lineTo(x + 8, 28);
        ctx.lineTo(x - 16, 28);
        ctx.closePath();
        ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(28, 1);
    return tex;
}

function createCarPaintTexture(hexColor) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = hexColor;
    ctx.fillRect(0, 0, size, size);

    // Brilho metálico perolado / faixa esportiva
    const sheen = ctx.createLinearGradient(0, 0, size, size);
    sheen.addColorStop(0, 'rgba(255,255,255,0.18)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.0)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, size, size);

    // Dupla faixa central racing
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(size * 0.42, 0, 10, size);
    ctx.fillRect(size * 0.54, 0, 10, size);

    return new THREE.CanvasTexture(canvas);
}

// ==========================================
// CENA, ILUMINAÇÃO E RENDERIZADOR
// ==========================================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x7fb3d5);
scene.fog = new THREE.FogExp2(0x7fb3d5, 0.0042);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
document.getElementById('game-container').appendChild(renderer.domElement);

// Luz Hemisférica (céu + reflexão do solo) + Sol
const hemiLight = new THREE.HemisphereLight(0xd6eaf8, 0x34495e, 0.75);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff5e4, 1.15);
sunLight.position.set(95, 160, 85);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 20;
sunLight.shadow.camera.far = 420;
const d = 180;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// Estado do Jogo
let isPlaying = false;
let money = 0;
let inCar = false;
const buildings = [];
const pickups = [];

const MAP_LIMIT = 205;

// Chão com Asfalto de Alta Resolução + Bump Map
const asphaltTex = createHeavyAsphaltTextures();
const groundGeo = new THREE.PlaneGeometry(420, 420);
const groundMat = new THREE.MeshStandardMaterial({
    map: asphaltTex.map,
    bumpMap: asphaltTex.bumpMap,
    bumpScale: 0.08,
    roughness: 0.85,
    metalness: 0.08
});
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Muros de Limite ao Redor do Mapa
function createMapBoundaries() {
    const wallHeight = 9;
    const wallThickness = 4;
    const mapSize = MAP_LIMIT * 2 + wallThickness;
    const wallMat = new THREE.MeshStandardMaterial({
        map: createBarrierWallTexture(),
        roughness: 0.7,
        metalness: 0.15
    });

    const wallsData = [
        { w: mapSize, h: wallHeight, d: wallThickness, x: 0, z: -MAP_LIMIT },
        { w: mapSize, h: wallHeight, d: wallThickness, x: 0, z: MAP_LIMIT },
        { w: wallThickness, h: wallHeight, d: mapSize, x: -MAP_LIMIT, z: 0 },
        { w: wallThickness, h: wallHeight, d: mapSize, x: MAP_LIMIT, z: 0 }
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

// Cidade com Texturas Detalhadas
function createCity() {
    const blockSize = 30;
    const streetWidth = 14;
    const gridCount = 4;
    const sidewalkTex = createSidewalkTextures();

    const sidewalkMat = new THREE.MeshStandardMaterial({
        map: sidewalkTex.map,
        bumpMap: sidewalkTex.bumpMap,
        bumpScale: 0.06,
        roughness: 0.88,
        metalness: 0.05
    });

    for (let x = -gridCount; x <= gridCount; x++) {
        for (let z = -gridCount; z <= gridCount; z++) {
            const posX = x * (blockSize + streetWidth);
            const posZ = z * (blockSize + streetWidth);

            // Calçada elevada
            const sidewalkGeo = new THREE.BoxGeometry(blockSize, 0.45, blockSize);
            const sidewalk = new THREE.Mesh(sidewalkGeo, sidewalkMat);
            sidewalk.position.set(posX, 0.225, posZ);
            sidewalk.receiveShadow = true;
            sidewalk.castShadow = true;
            scene.add(sidewalk);

            if (x === 0 && z === 0) continue;

            const height = Math.floor(seededNoise(x + 20, z + 20) * 30) + 14;
            const styleIdx = Math.abs(x * 3 + z * 7);
            const buildingTex = createDetailedBuildingTexture(styleIdx);
            buildingTex.repeat.set(1, Math.max(1, height / 22));

            const buildingMat = new THREE.MeshStandardMaterial({
                map: buildingTex,
                roughness: 0.45,
                metalness: 0.25
            });

            const buildingGeo = new THREE.BoxGeometry(blockSize - 4, height, blockSize - 4);
            const building = new THREE.Mesh(buildingGeo, buildingMat);
            building.position.set(posX, height / 2 + 0.45, posZ);
            building.castShadow = true;
            building.receiveShadow = true;
            scene.add(building);

            // Cobertura / platibanda superior do prédio
            const roofGeo = new THREE.BoxGeometry(blockSize - 3.2, 0.7, blockSize - 3.2);
            const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.8 });
            const roof = new THREE.Mesh(roofGeo, roofMat);
            roof.position.set(posX, height + 0.8, posZ);
            roof.castShadow = true;
            scene.add(roof);

            buildings.push(new THREE.Box3().setFromObject(building));

            if (seededNoise(x * 11, z * 13) > 0.42) {
                createMoneyPickup(posX + blockSize / 2 + 3.5, posZ + blockSize / 2 + 3.5);
            }
        }
    }
}

function createMoneyPickup(x, z) {
    const group = new THREE.Group();
    const billGeo = new THREE.BoxGeometry(1.3, 0.12, 0.7);
    const billMat = new THREE.MeshStandardMaterial({
        color: 0x2ecc71,
        emissive: 0x0b5328,
        emissiveIntensity: 0.45,
        roughness: 0.35,
        metalness: 0.3
    });
    const bill = new THREE.Mesh(billGeo, billMat);
    bill.castShadow = true;

    const bandGeo = new THREE.BoxGeometry(0.24, 0.14, 0.72);
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xf1c40f, roughness: 0.2, metalness: 0.7 });
    const band = new THREE.Mesh(bandGeo, bandMat);

    group.add(bill, band);
    group.position.set(x, 1.05, z);
    scene.add(group);
    pickups.push(group);
}

createMapBoundaries();
createCity();

// ==========================================
// JOGADOR E CARRO ESPORTIVO DETALHADO
// ==========================================
const playerGroup = new THREE.Group();
const shirtMat = new THREE.MeshStandardMaterial({ color: 0x2980b9, roughness: 0.75 });
const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.85 });
const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.65 });

const legs = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.85, 0.48), pantsMat);
legs.position.y = 0.425;
legs.castShadow = true;

const torso = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.05, 0.52), shirtMat);
torso.position.y = 1.375;
torso.castShadow = true;

const head = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.52), skinMat);
head.position.y = 2.18;
head.castShadow = true;

playerGroup.add(legs, torso, head);
playerGroup.position.set(0, 0.45, 5);
scene.add(playerGroup);

// Carro Esportivo com Pintura Metálica, Vidros Escuros e Rodas com Aro
const carGroup = new THREE.Group();
const paintTex = createCarPaintTexture('#e74c3c');
const carPaintMat = new THREE.MeshStandardMaterial({
    map: paintTex,
    roughness: 0.22,
    metalness: 0.65
});

const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.75, 4.7), carPaintMat);
lowerBody.position.y = 0.72;
lowerBody.castShadow = true;
lowerBody.receiveShadow = true;

const hoodSlope = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.25, 1.4), carPaintMat);
hoodSlope.position.set(0, 1.12, 1.45);
hoodSlope.rotation.x = 0.14;
hoodSlope.castShadow = true;

const glassMat = new THREE.MeshStandardMaterial({
    color: 0x111822,
    roughness: 0.1,
    metalness: 0.9
});
const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.68, 2.3), glassMat);
cabin.position.set(0, 1.42, -0.25);
cabin.castShadow = true;

const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.1, 1.5), carPaintMat);
roofCap.position.set(0, 1.78, -0.35);
roofCap.castShadow = true;

// Aerofólio traseiro
const spoilerMat = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.4, metalness: 0.6 });
const wing = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 0.45), spoilerMat);
wing.position.set(0, 1.32, -2.2);
wing.castShadow = true;

const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.35, 0.2), spoilerMat);
strutL.position.set(-0.75, 1.12, -2.2);
const strutR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.35, 0.2), spoilerMat);
strutR.position.set(0.75, 1.12, -2.2);

// Faróis dianteiros e lanternas traseiras
const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff3c4,
    emissiveIntensity: 1.4
});
const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2a2a,
    emissive: 0xd90429,
    emissiveIntensity: 1.1
});

const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.08), headLightMat);
hlL.position.set(-0.85, 0.85, 2.36);
const hlR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.08), headLightMat);
hlR.position.set(0.85, 0.85, 2.36);

const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.08), tailLightMat);
tlL.position.set(-0.82, 0.88, -2.36);
const tlR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.08), tailLightMat);
tlR.position.set(0.82, 0.88, -2.36);

// Rodas com pneu e calota metálica
const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.85, metalness: 0.1 });
const rimMat = new THREE.MeshStandardMaterial({ color: 0xd0d7de, roughness: 0.25, metalness: 0.85 });

[
    [-1.24, 0.46, 1.45], [1.24, 0.46, 1.45],
    [-1.24, 0.46, -1.45], [1.24, 0.46, -1.45]
].forEach(pos => {
    const wheelGroup = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.42, 24), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.44, 16), rimMat);
    rim.rotation.z = Math.PI / 2;

    wheelGroup.add(tire, rim);
    wheelGroup.position.set(...pos);
    carGroup.add(wheelGroup);
});

carGroup.add(lowerBody, hoodSlope, cabin, roofCap, wing, strutL, strutR, hlL, hlR, tlL, tlR);
carGroup.position.set(6, 0, 0);
scene.add(carGroup);

// ==========================================
// UI, CONTROLES E FÍSICA
// ==========================================
const mainMenu = document.getElementById('main-menu');
const controlsModal = document.getElementById('controls-modal');
const hud = document.getElementById('hud');
const speedEl = document.getElementById('speedometer');

document.getElementById('btn-play').addEventListener('click', () => {
    sound.init();
    isPlaying = true;
    mainMenu.classList.add('hidden');
    hud.classList.remove('hidden');
    if (inCar) sound.startCarAudio();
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
    if (isPlaying) renderer.domElement.requestPointerLock();
});

document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement !== renderer.domElement && isPlaying) {
        isPlaying = false;
        sound.stopCarAudio();
        hud.classList.add('hidden');
        mainMenu.classList.remove('hidden');
    }
});

document.addEventListener('mousemove', (e) => {
    if (isPlaying && document.pointerLockElement === renderer.domElement) {
        cameraAngle -= e.movementX * 0.005;
    }
});

function toggleCar() {
    const statusEl = document.getElementById('status-msg');
    if (!inCar) {
        const dist = playerGroup.position.distanceTo(carGroup.position);
        if (dist < 4.6) {
            inCar = true;
            playerGroup.visible = false;
            statusEl.innerText = 'DIRIGINDO — ESPORTIVO';
            statusEl.style.borderColor = '#e74c3c';
            sound.playDoor();
            sound.startCarAudio();
        }
    } else {
        inCar = false;
        playerGroup.visible = true;
        const exitOffset = new THREE.Vector3(-2.3, 0.45, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), carGroup.rotation.y);
        playerGroup.position.copy(carGroup.position).add(exitOffset);
        playerGroup.position.x = THREE.MathUtils.clamp(playerGroup.position.x, -MAP_LIMIT + 3.5, MAP_LIMIT - 3.5);
        playerGroup.position.z = THREE.MathUtils.clamp(playerGroup.position.z, -MAP_LIMIT + 3.5, MAP_LIMIT - 3.5);
        playerGroup.position.y = 0.45;
        statusEl.innerText = 'A PÉ';
        statusEl.style.borderColor = '#e67e22';
        speedEl.innerText = '0 KM/H';
        sound.playDoor();
        sound.stopCarAudio();
    }
}

function checkCollision(nextPos, radius) {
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
    for (let i = 0; i < buildings.length; i++) {
        if (entityBox.intersectsBox(buildings[i])) return true;
    }
    return false;
}

let carSpeed = 0;
let playerVelocityY = 0;
let isGrounded = true;
let menuOrbitAngle = 0;

function animate() {
    requestAnimationFrame(animate);

    if (!isPlaying) {
        menuOrbitAngle += 0.0025;
        camera.position.set(
            Math.sin(menuOrbitAngle) * 48,
            24,
            Math.cos(menuOrbitAngle) * 48
        );
        camera.lookAt(0, 6, 0);
        renderer.render(scene, camera);
        return;
    }

    if (inCar) {
        const maxSpeed = 0.95;
        const accel = 0.024;
        const friction = 0.965;
        const braking = Boolean(keys['Space']);

        if (keys['KeyW']) carSpeed = Math.min(carSpeed + accel, maxSpeed);
        if (keys['KeyS']) carSpeed = Math.max(carSpeed - accel, -maxSpeed * 0.5);
        if (braking) carSpeed *= 0.88;

        carSpeed *= friction;
        sound.updateCarAudio(carSpeed / maxSpeed, braking);

        const kmh = Math.round(Math.abs(carSpeed) * 165);
        speedEl.innerText = `${kmh} KM/H`;

        if (Math.abs(carSpeed) > 0.02) {
            const turnSpeed = 0.036 * (carSpeed > 0 ? 1 : -1);
            if (keys['KeyA']) carGroup.rotation.y += turnSpeed;
            if (keys['KeyD']) carGroup.rotation.y -= turnSpeed;
        }

        const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), carGroup.rotation.y);
        const nextPos = carGroup.position.clone().addScaledVector(forward, carSpeed);

        if (!checkCollision(nextPos, 2.15)) {
            carGroup.position.copy(nextPos);
        } else {
            const impactStrength = Math.abs(carSpeed) / maxSpeed;
            if (impactStrength > 0.14) sound.playCrash(impactStrength);
            carSpeed = -carSpeed * 0.42;
        }

        const camOffset = new THREE.Vector3(
            Math.sin(carGroup.rotation.y + cameraAngle) * -10.5,
            5.2,
            Math.cos(carGroup.rotation.y + cameraAngle) * -10.5
        );
        camera.position.lerp(carGroup.position.clone().add(camOffset), 0.16);
        camera.lookAt(carGroup.position.x, carGroup.position.y + 1.5, carGroup.position.z);

    } else {
        const moveSpeed = 0.25;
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
            playerVelocityY = 0.31;
            isGrounded = false;
            sound.playJump();
        }

        playerGroup.position.y += playerVelocityY;
        if (playerGroup.position.y > 0.45) {
            playerVelocityY -= 0.015;
        } else {
            playerGroup.position.y = 0.45;
            playerVelocityY = 0;
            isGrounded = true;
        }

        const camOffset = new THREE.Vector3(
            Math.sin(cameraAngle) * -6.2,
            3.6,
            Math.cos(cameraAngle) * -6.2
        );
        camera.position.lerp(playerGroup.position.clone().add(camOffset), 0.2);
        camera.lookAt(playerGroup.position.x, playerGroup.position.y + 1.5, playerGroup.position.z);
    }

    const activeEntity = inCar ? carGroup : playerGroup;
    for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i];
        p.rotation.y += 0.055;
        if (activeEntity.position.distanceTo(p.position) < 2.6) {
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
