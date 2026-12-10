export class AudioSystem {
    constructor() {
        this.ctx = null;
        this.master = null;
        this.noiseBuffer = null;

        this.carRunning = false;
        this.osc1 = null;
        this.osc2 = null;
        this.subOsc = null;
        this.engineFilter = null;
        this.engineGain = null;

        this.tireSource = null;
        this.tireFilter = null;
        this.tireGain = null;
    }

    init() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioCtx();

            this.master = this.ctx.createGain();
            this.master.gain.value = 0.8;
            this.master.connect(this.ctx.destination);

            this.noiseBuffer = this._makePinkNoise(2.5);
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    _makePinkNoise(seconds) {
        const len = Math.floor(this.ctx.sampleRate * seconds);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const out = buf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + white * 0.0555179;
            b1 = 0.99332 * b1 + white * 0.0750759;
            b2 = 0.96900 * b2 + white * 0.1538520;
            b3 = 0.86650 * b3 + white * 0.3104856;
            b4 = 0.55000 * b4 + white * 0.5329522;
            b5 = -0.7616 * b5 - white * 0.0168980;
            out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
            b6 = white * 0.115926;
        }
        return buf;
    }

    _makeSaturationCurve(drive = 45) {
        const samples = 44100;
        const curve = new Float32Array(samples);
        const deg = Math.PI / 180;
        for (let i = 0; i < samples; i++) {
            const x = (i * 2) / samples - 1;
            curve[i] = ((3 + drive) * x * 20 * deg) / (Math.PI + drive * Math.abs(x));
        }
        return curve;
    }

    startCar() {
        this.init();
        if (this.carRunning) return;
        const now = this.ctx.currentTime;

        this.osc1 = this.ctx.createOscillator();
        this.osc2 = this.ctx.createOscillator();
        this.subOsc = this.ctx.createOscillator();

        this.osc1.type = 'sawtooth';
        this.osc2.type = 'sawtooth';
        this.subOsc.type = 'triangle';

        this.osc1.frequency.setValueAtTime(44, now);
        this.osc2.frequency.setValueAtTime(88.8, now);
        this.subOsc.frequency.setValueAtTime(44, now);

        const g1 = this.ctx.createGain();
        const g2 = this.ctx.createGain();
        const gSub = this.ctx.createGain();
        g1.gain.value = 0.24;
        g2.gain.value = 0.14;
        gSub.gain.value = 0.28;

        const shaper = this.ctx.createWaveShaper();
        shaper.curve = this._makeSaturationCurve(38);
        shaper.oversample = '2x';

        this.engineFilter = this.ctx.createBiquadFilter();
        this.engineFilter.type = 'lowpass';
        this.engineFilter.frequency.setValueAtTime(260, now);
        this.engineFilter.Q.setValueAtTime(2.2, now);

        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.setValueAtTime(0.001, now);
        this.engineGain.gain.exponentialRampToValueAtTime(0.2, now + 0.15);

        this.osc1.connect(g1);
        this.osc2.connect(g2);
        this.subOsc.connect(gSub);

        g1.connect(shaper);
        g2.connect(shaper);
        gSub.connect(this.engineFilter);
        shaper.connect(this.engineFilter);

        this.engineFilter.connect(this.engineGain);
        this.engineGain.connect(this.master);

        this.osc1.start(now);
        this.osc2.start(now);
        this.subOsc.start(now);

        // Pneus / Drift
        this.tireSource = this.ctx.createBufferSource();
        this.tireSource.buffer = this.noiseBuffer;
        this.tireSource.loop = true;

        this.tireFilter = this.ctx.createBiquadFilter();
        this.tireFilter.type = 'bandpass';
        this.tireFilter.frequency.setValueAtTime(700, now);
        this.tireFilter.Q.setValueAtTime(3.5, now);

        this.tireGain = this.ctx.createGain();
        this.tireGain.gain.setValueAtTime(0.0001, now);

        this.tireSource.connect(this.tireFilter);
        this.tireFilter.connect(this.tireGain);
        this.tireGain.connect(this.master);
        this.tireSource.start(now);

        this.carRunning = true;
    }

    updateCar(speedRatio, isBraking, isTurningHard) {
        if (!this.carRunning || !this.ctx) return;
        const now = this.ctx.currentTime;
        const r = Math.min(Math.abs(speedRatio), 1.3);

        // 4 marchas simuladas no giro
        const gearPos = (r * 4) % 1;
        const rpm = r * 0.72 + gearPos * 0.28;

        const baseHz = 42 + rpm * 105;
        this.osc1.frequency.setTargetAtTime(baseHz, now, 0.04);
        this.osc2.frequency.setTargetAtTime(baseHz * 2.01, now, 0.04);
        this.subOsc.frequency.setTargetAtTime(baseHz * 0.5, now, 0.04);

        this.engineFilter.frequency.setTargetAtTime(240 + rpm * 950, now, 0.05);
        this.engineGain.gain.setTargetAtTime(0.15 + rpm * 0.14, now, 0.06);

        const driftFactor = (isBraking && r > 0.22) || (isTurningHard && r > 0.45);
        const tireVol = driftFactor ? Math.min(r * 0.42, 0.34) : r * 0.045;
        this.tireFilter.frequency.setTargetAtTime(driftFactor ? 1250 : 540 + r * 420, now, 0.05);
        this.tireGain.gain.setTargetAtTime(Math.max(0.0001, tireVol), now, 0.05);
    }

    stopCar() {
        if (!this.carRunning) return;
        const now = this.ctx.currentTime;
        try {
            this.engineGain.gain.setTargetAtTime(0.0001, now, 0.04);
            this.tireGain.gain.setTargetAtTime(0.0001, now, 0.04);
            setTimeout(() => {
                [this.osc1, this.osc2, this.subOsc, this.tireSource].forEach(n => {
                    if (n) {
                        try { n.stop(); n.disconnect(); } catch (_) {}
                    }
                });
                this.osc1 = this.osc2 = this.subOsc = this.tireSource = null;
            }, 140);
        } catch (_) {}
        this.carRunning = false;
    }

    playStep(isRunning = false) {
        this.init();
        const now = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;

        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(isRunning ? 850 : 520, now);

        const gain = this.ctx.createGain();
        const vol = isRunning ? 0.14 : 0.08;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(vol, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

        src.connect(lp);
        lp.connect(gain);
        gain.connect(this.master);
        src.start(now);
        src.stop(now + 0.08);
    }

    playJump() {
        this.init();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(120, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.14);
        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.17);
    }

    playPickup() {
        this.init();
        const now = this.ctx.currentTime;
        [987.77, 1318.51].forEach((freq, i) => {
            const t = now + i * 0.065;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, t);
            gain.gain.setValueAtTime(0.001, t);
            gain.gain.linearRampToValueAtTime(0.24, t + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
            osc.connect(gain);
            gain.connect(this.master);
            osc.start(t);
            osc.stop(t + 0.3);
        });
    }

    playHorn() {
        this.init();
        const now = this.ctx.currentTime;
        const h1 = this.ctx.createOscillator();
        const h2 = this.ctx.createOscillator();
        h1.type = 'sawtooth';
        h2.type = 'sawtooth';
        h1.frequency.setValueAtTime(349.23, now);
        h2.frequency.setValueAtTime(440.00, now);

        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1450, now);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.18, now + 0.02);
        gain.gain.setValueAtTime(0.18, now + 0.22);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

        h1.connect(lp);
        h2.connect(lp);
        lp.connect(gain);
        gain.connect(this.master);

        h1.start(now);
        h2.start(now);
        h1.stop(now + 0.34);
        h2.stop(now + 0.34);
    }

    playCrash(strength = 0.8) {
        this.init();
        const now = this.ctx.currentTime;
        const p = Math.min(Math.max(strength, 0.25), 1.0);

        const sub = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(140, now);
        sub.frequency.exponentialRampToValueAtTime(30, now + 0.28);
        subGain.gain.setValueAtTime(0.55 * p, now);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        sub.connect(subGain);
        subGain.connect(this.master);
        sub.start(now);
        sub.stop(now + 0.32);

        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(980, now);
        bp.Q.setValueAtTime(1.5, now);

        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.45 * p, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        noise.connect(bp);
        bp.connect(nGain);
        nGain.connect(this.master);
        noise.start(now);
        noise.stop(now + 0.25);
    }

    playDoor() {
        this.init();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(65, now + 0.14);
        gain.gain.setValueAtTime(0.28, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.16);
    }
}
