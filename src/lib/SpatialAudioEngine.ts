export interface AudioUpdateParams {
  tension: number; // 0..1
  mouseX: number; // 0..1
  flashlightOn: boolean;
}

// Measured via scripts/fetch-audio.ps1 (leading silence ends at 1.05s; guitar clear by 1.2–1.5s)
export const ALL_GONE_START_OFFSET_SEC = 1.15;

export class SpatialAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private stemAGain: GainNode | null = null;
  private stemAFilter: BiquadFilterNode | null = null;
  private stemASweepFilter: BiquadFilterNode | null = null;
  private stemADryGain: GainNode | null = null;
  private stemAWetGain: GainNode | null = null;
  private stemAShaper: WaveShaperNode | null = null;
  private rainGain: GainNode | null = null;
  private rainPanner: StereoPannerNode | null = null;
  private droneGain: GainNode | null = null;
  private dronePanner: StereoPannerNode | null = null;
  private procDroneGain: GainNode | null = null;

  private stemASource: AudioBufferSourceNode | null = null;
  private droneFileSource: AudioBufferSourceNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;

  private isUnlocked = false;
  private isMuted = false;
  private disposed = false;
  private startOffset: number;

  private lastGlobalResonanceMs = 0;
  private lastMemoryResonanceMs = new Map<string, number>();

  constructor(startOffset = ALL_GONE_START_OFFSET_SEC) {
    this.startOffset = startOffset;
  }

  public setStartOffset(offset: number): void {
    this.startOffset = Math.max(0, offset);
  }

  private createSaturationCurve(amount: number): Float32Array<ArrayBuffer> {
    const samples = 256;
    const buffer = new ArrayBuffer(samples * 4);
    const curve = new Float32Array(buffer);
    const k = Math.max(0.5, amount);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((1 + k) * x) / (1 + k * Math.abs(x));
    }
    return curve;
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      // Pink-ish noise (Paul Kellet filter)
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;

      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
        b6 = white * 0.115926;
      }

      // Crossfade ends gently so loop seam is inaudible
      const fadeSamples = Math.min(Math.floor(sampleRate * 0.08), Math.floor(length / 8));
      for (let i = 0; i < fadeSamples; i++) {
        const t = i / fadeSamples;
        const head = data[i];
        const tail = data[length - fadeSamples + i];
        data[i] = head * t + tail * (1 - t);
      }
    }

    return buffer;
  }

  public async unlock(): Promise<void> {
    if (this.disposed) return;
    if (typeof window === "undefined") return;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === "suspended") {
      await this.ctx.resume();
    }

    if (this.isUnlocked) return;
    this.isUnlocked = true;

    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Master bus
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.85, now);
    masterGain.connect(ctx.destination);
    this.masterGain = masterGain;

    // Gentle highshelf to soften prolonged guitar/ronroco peaks
    const stemAShelf = ctx.createBiquadFilter();
    stemAShelf.type = "highshelf";
    stemAShelf.frequency.setValueAtTime(3200, now);
    stemAShelf.gain.setValueAtTime(-3.5, now);

    // Stem A chain: highshelf -> lowpass filter + dry/wet WaveShaper saturation
    const stemAFilter = ctx.createBiquadFilter();
    stemAFilter.type = "lowpass";
    stemAFilter.frequency.setValueAtTime(16000, now);
    stemAFilter.Q.setValueAtTime(0.85, now);

    stemAShelf.connect(stemAFilter);

    const stemADryGain = ctx.createGain();
    stemADryGain.gain.setValueAtTime(1.0, now);

    const stemAShaper = ctx.createWaveShaper();
    stemAShaper.curve = this.createSaturationCurve(14);
    stemAShaper.oversample = "2x";

    const stemAWetGain = ctx.createGain();
    stemAWetGain.gain.setValueAtTime(0.0, now);

    const stemAGain = ctx.createGain();
    stemAGain.gain.setValueAtTime(0.0, now);

    stemAFilter.connect(stemADryGain);
    stemADryGain.connect(stemAGain);
    stemAFilter.connect(stemAShaper);
    stemAShaper.connect(stemAWetGain);
    stemAWetGain.connect(stemAGain);
    stemAGain.connect(masterGain);

    this.stemAFilter = stemAShelf;
    this.stemASweepFilter = stemAFilter;
    this.stemADryGain = stemADryGain;
    this.stemAShaper = stemAShaper;
    this.stemAWetGain = stemAWetGain;
    this.stemAGain = stemAGain;

    // Layer B procedural rain chain
    const rainBuffer = this.createNoiseBuffer(ctx, 4.0);
    const rainSource = ctx.createBufferSource();
    rainSource.buffer = rainBuffer;
    rainSource.loop = true;

    const rainBandpass = ctx.createBiquadFilter();
    rainBandpass.type = "bandpass";
    rainBandpass.frequency.setValueAtTime(1180, now);
    rainBandpass.Q.setValueAtTime(0.45, now);

    const rainLowpass = ctx.createBiquadFilter();
    rainLowpass.type = "lowpass";
    rainLowpass.frequency.setValueAtTime(1950, now);
    rainLowpass.Q.setValueAtTime(0.65, now);

    const rainPanner = ctx.createStereoPanner();
    rainPanner.pan.setValueAtTime(0, now);

    const rainGain = ctx.createGain();
    rainGain.gain.setValueAtTime(0.0, now);

    rainSource.connect(rainBandpass);
    rainBandpass.connect(rainLowpass);
    rainLowpass.connect(rainPanner);
    rainPanner.connect(rainGain);
    rainGain.connect(masterGain);
    rainSource.start(now);

    this.rainSource = rainSource;
    this.rainPanner = rainPanner;
    this.rainGain = rainGain;

    // Layer B fungal drone bus (procedural + optional file)
    const dronePanner = ctx.createStereoPanner();
    dronePanner.pan.setValueAtTime(0, now);

    const droneGain = ctx.createGain();
    droneGain.gain.setValueAtTime(0.0, now);

    dronePanner.connect(droneGain);
    droneGain.connect(masterGain);

    this.dronePanner = dronePanner;
    this.droneGain = droneGain;

    // Procedural detuned sub-drone (48Hz & 50.5Hz through lowpass 135Hz)
    const procDroneFilter = ctx.createBiquadFilter();
    procDroneFilter.type = "lowpass";
    procDroneFilter.frequency.setValueAtTime(135, now);
    procDroneFilter.Q.setValueAtTime(2.2, now);

    const procDroneGain = ctx.createGain();
    procDroneGain.gain.setValueAtTime(0.32, now);

    const osc1 = ctx.createOscillator();
    osc1.type = "sawtooth";
    osc1.frequency.setValueAtTime(48.0, now);

    const osc2 = ctx.createOscillator();
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(50.5, now);

    osc1.connect(procDroneFilter);
    osc2.connect(procDroneFilter);
    procDroneFilter.connect(procDroneGain);
    procDroneGain.connect(dronePanner);

    osc1.start(now);
    osc2.start(now);

    this.droneOsc1 = osc1;
    this.droneOsc2 = osc2;
    this.procDroneGain = procDroneGain;

    // Load Stem A and optional Stem B in parallel (never throws if missing)
    void this.loadStemA();
    void this.loadOptionalDrone();
  }

  private async loadStemA(): Promise<void> {
    if (!this.ctx || !this.stemAFilter || !this.stemAGain || this.disposed) return;
    try {
      const res = await fetch("/audio/01-all-gone.mp3");
      if (!res.ok) return;
      const arrayBuf = await res.arrayBuffer();
      if (this.disposed || !this.ctx) return;

      const audioBuffer = await this.ctx.decodeAudioData(arrayBuf);
      if (this.disposed || !this.ctx || !this.stemAFilter || !this.stemAGain) return;

      const source = this.ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.loop = true;

      const safeOffset = Math.min(this.startOffset, Math.max(0, audioBuffer.duration - 4));
      source.loopStart = safeOffset;
      source.loopEnd = Math.max(safeOffset + 2, audioBuffer.duration - 1.5);

      source.connect(this.stemAFilter);
      source.start(this.ctx.currentTime, safeOffset);

      // Gentle fade-in of guitar theme
      this.stemAGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.stemAGain.gain.setValueAtTime(0.0, this.ctx.currentTime);
      this.stemAGain.gain.linearRampToValueAtTime(0.72, this.ctx.currentTime + 2.2);

      this.stemASource = source;
    } catch {
      // Missing or blocked audio should never crash the visual experience
    }
  }

  private async loadOptionalDrone(): Promise<void> {
    if (!this.ctx || !this.dronePanner || this.disposed) return;
    try {
      const res = await fetch("/audio/02-dark-drone.mp3");
      if (!res.ok) return;
      const arrayBuf = await res.arrayBuffer();
      if (this.disposed || !this.ctx) return;

      const audioBuffer = await this.ctx.decodeAudioData(arrayBuf);
      if (this.disposed || !this.ctx || !this.dronePanner) return;

      const source = this.ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.loop = true;

      const fileFilter = this.ctx.createBiquadFilter();
      fileFilter.type = "lowpass";
      fileFilter.frequency.setValueAtTime(900, this.ctx.currentTime);

      const fileGain = this.ctx.createGain();
      fileGain.gain.setValueAtTime(0.54, this.ctx.currentTime);

      source.connect(fileFilter);
      fileFilter.connect(fileGain);
      fileGain.connect(this.dronePanner);
      source.start(this.ctx.currentTime, Math.min(2, audioBuffer.duration * 0.1));

      // Keep procedural sub-drone softly underneath to reinforce depth
      if (this.procDroneGain) {
        this.procDroneGain.gain.setTargetAtTime(0.14, this.ctx.currentTime, 0.2);
      }

      this.droneFileSource = source;
    } catch {
      // Procedural drone already runs as fallback
    }
  }

  public update({ tension, mouseX, flashlightOn }: AudioUpdateParams): void {
    if (!this.ctx || !this.isUnlocked || this.disposed) return;

    const now = this.ctx.currentTime;
    const t = Math.max(0, Math.min(1, tension));
    const pan = (Math.max(0, Math.min(1, mouseX)) * 2 - 1) * 0.75;

    // Exponential lowpass sweep: 16000Hz (warm open guitar) -> 820Hz (grief without mud)
    if (this.stemASweepFilter) {
      const minFreq = 820;
      const maxFreq = 16000;
      const targetFreq = maxFreq * Math.pow(minFreq / maxFreq, Math.pow(t, 0.85));
      this.stemASweepFilter.frequency.setTargetAtTime(targetFreq, now, 0.08);
      this.stemASweepFilter.Q.setTargetAtTime(0.85 + t * 0.9, now, 0.1);
    }

    // Subtle analog decay/saturation above tension 0.45
    if (this.stemAWetGain && this.stemADryGain) {
      const wet = t > 0.45 ? Math.min(0.22, ((t - 0.45) / 0.55) * 0.22) : 0;
      this.stemAWetGain.gain.setTargetAtTime(wet, now, 0.12);
      this.stemADryGain.gain.setTargetAtTime(1.0 - wet * 0.4, now, 0.12);
    }

    // Gentle attenuation of Stem A inside Seattle so guitar remains audible
    if (this.stemAGain && this.stemASource) {
      const targetStemA = 0.74 * (1.0 - t * 0.2);
      this.stemAGain.gain.setTargetAtTime(targetStemA, now, 0.18);
    }

    // Smooth natural rain & softened tension drone (~40% lower than v1)
    if (this.rainGain && this.rainPanner) {
      const rainTarget = 0.012 + Math.pow(t, 1.15) * (flashlightOn ? 0.38 : 0.30);
      this.rainGain.gain.setTargetAtTime(rainTarget, now, 0.12);
      this.rainPanner.pan.setTargetAtTime(pan * 0.65, now, 0.18);
    }

    if (this.droneGain && this.dronePanner) {
      const droneTarget = Math.pow(t, 1.25) * 0.28;
      this.droneGain.gain.setTargetAtTime(droneTarget, now, 0.14);
      this.dronePanner.pan.setTargetAtTime(-pan * 0.45, now, 0.2);
    }
  }

  public playFlashlightToggle(on: boolean, mouseX = 0.5): void {
    if (!this.ctx || !this.masterGain || this.isMuted || this.disposed) return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const pan = (Math.max(0, Math.min(1, mouseX)) * 2 - 1) * 0.75;

    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(pan, now);
    panner.connect(this.masterGain);

    // 1. Short filtered noise burst (plastic/rubber click body)
    const burstLen = Math.floor(ctx.sampleRate * 0.018);
    const burstBuf = ctx.createBuffer(1, burstLen, ctx.sampleRate);
    const data = burstBuf.getChannelData(0);
    for (let i = 0; i < burstLen; i++) {
      const env = Math.pow(1 - i / burstLen, 2.2);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = burstBuf;

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(on ? 2400 : 1750, now);
    bp.Q.setValueAtTime(2.6, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(on ? 0.34 : 0.26, now);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(panner);
    noise.start(now);

    // 2. Dual metallic spring transient
    const freqs = on ? [1420, 2980] : [980, 1890];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      const t0 = now + idx * 0.014;
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 0.42, t0 + 0.028);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.09 : 0.055, t0 + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.032);

      osc.connect(g);
      g.connect(panner);
      osc.start(t0);
      osc.stop(t0 + 0.038);
    });

    window.setTimeout(() => panner.disconnect(), 120);
  }

  public playMemoryResonance(isTense: boolean, mouseX: number, memoryId: string): void {
    if (!this.ctx || !this.masterGain || this.isMuted || this.disposed) return;

    const nowMs = performance.now();
    if (nowMs - this.lastGlobalResonanceMs < 2500) return;
    const prevMem = this.lastMemoryResonanceMs.get(memoryId) ?? 0;
    if (nowMs - prevMem < 8000) return;

    this.lastGlobalResonanceMs = nowMs;
    this.lastMemoryResonanceMs.set(memoryId, nowMs);

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const pan = (Math.max(0, Math.min(1, mouseX)) * 2 - 1) * 0.75;

    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(pan, now);

    const lpf = ctx.createBiquadFilter();
    lpf.type = "lowpass";
    lpf.frequency.setValueAtTime(isTense ? 1500 : 2100, now);

    const masterEnv = ctx.createGain();
    masterEnv.gain.setValueAtTime(0.0001, now);
    masterEnv.gain.linearRampToValueAtTime(isTense ? 0.09 : 0.08, now + 0.28);
    masterEnv.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);

    lpf.connect(masterEnv);
    masterEnv.connect(panner);
    panner.connect(this.masterGain);

    // Warm open Dsus2 in Layer A vs eerie glass minor-second/tritone in Layer B
    const notes = isTense ? [220.0, 233.08, 311.13] : [293.66, 329.63, 440.0];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 2 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(freq, now);
      // Slight ghostly pitch drift
      osc.frequency.linearRampToValueAtTime(freq * (isTense ? 0.985 : 1.003), now + 2.7);

      const g = ctx.createGain();
      g.gain.setValueAtTime(idx === 0 ? 0.45 : 0.28, now);

      osc.connect(g);
      g.connect(lpf);
      osc.start(now + idx * 0.045);
      osc.stop(now + 2.95);
    });

    window.setTimeout(() => {
      lpf.disconnect();
      masterEnv.disconnect();
      panner.disconnect();
    }, 3200);
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.85, now, 0.08);
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    const safeStop = (node: AudioScheduledSourceNode | null) => {
      if (!node) return;
      try {
        node.stop();
      } catch {
        // already stopped
      }
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    };

    safeStop(this.stemASource);
    safeStop(this.droneFileSource);
    safeStop(this.rainSource);
    safeStop(this.droneOsc1);
    safeStop(this.droneOsc2);

    this.stemASource = null;
    this.droneFileSource = null;
    this.rainSource = null;
    this.droneOsc1 = null;
    this.droneOsc2 = null;

    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.isUnlocked = false;
  }
}
