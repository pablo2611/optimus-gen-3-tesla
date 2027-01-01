import type { Idioma } from './textos.ts';
/** Narración, música y golpes de encaje. Nada suena hasta que la persona lo pide. */
export class Audio3 {
  private cx: AudioContext | null = null; private musica!: GainNode; private voz!: GainNode; private golpe!: GainNode;
  private pistas: GainNode[] = []; private bufs = new Map<string, Promise<AudioBuffer>>(); private sonando: AudioBufferSourceNode | null = null;
  private ultimo = 0; private ruido!: AudioBuffer; private turno = 0;
  private medida!: AnalyserNode; private onda = new Uint8Array(256);
  activo = false; hablando = false; alTerminar: () => void = () => {};
  constructor(private base: string) {}

  private traer(n: string) {
    let b = this.bufs.get(n);
    if (!b) { b = fetch(`${this.base}audio/${n}.mp3`).then((r) => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); }).then((a) => this.cx!.decodeAudioData(a)); b.catch(() => this.bufs.delete(n)); this.bufs.set(n, b); }
    return b;
  }

  async poner(si: boolean) {
    this.activo = si;
    if (si && !this.cx) {
      const c = (this.cx = new AudioContext()); const sal = c.createDynamicsCompressor(); sal.connect(c.destination);
      const g = (v: number) => { const n = c.createGain(); n.gain.value = v; n.connect(sal); return n; };
      this.musica = g(.5); this.voz = g(1); this.golpe = g(.32); this.medida = c.createAnalyser(); this.medida.fftSize = 256; this.voz.connect(this.medida);
      this.ruido = c.createBuffer(1, c.sampleRate * .12, c.sampleRate); const d = this.ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / d.length * 9);
      for (const [k, n] of ['taller', 'marcha'].entries()) {
        const p = c.createGain(); p.gain.value = 0; p.connect(this.musica); this.pistas[k] = p;
        this.traer(n).then((b) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = .03; s.loopEnd = b.duration - .03; s.connect(p); s.start(); }).catch(() => {});
      }
    }
    if (si) await this.cx?.resume(); else { this.callar(); await this.cx?.suspend(); }
  }

  ambiente(marcha: number) {
    if (!this.cx || !this.activo) return; const t = this.cx.currentTime;
    this.pistas[0]?.gain.setTargetAtTime(Math.cos(marcha * Math.PI / 2), t, .5); this.pistas[1]?.gain.setTargetAtTime(Math.sin(marcha * Math.PI / 2), t, .5);
    this.musica.gain.setTargetAtTime(this.hablando ? .17 : .5, t, .35);
  }

  callar() { this.turno++; if (this.sonando) { this.sonando.onended = null; try { this.sonando.stop(); } catch { /* ya terminó */ } this.sonando = null; } this.hablando = false; }

  /** Volumen actual de la voz, de 0 a 1: mueve la luz del visor. */
  nivel() { if (!this.hablando || !this.cx) return 0; this.medida.getByteTimeDomainData(this.onda); let m = 0; for (const v of this.onda) m += (v - 128) ** 2; return Math.min(1, Math.sqrt(m / this.onda.length) / 26); }

  private sonar(b: AudioBuffer, espera: number) {
    const s = this.cx!.createBufferSource(); s.buffer = b; s.connect(this.voz); s.onended = () => { this.hablando = false; this.sonando = null; this.alTerminar(); }; s.start(this.cx!.currentTime + espera); this.sonando = s; this.hablando = true;
  }
  /** Reproduce una narración grabada, por ejemplo `es-pecho`. */
  async decir(l: Idioma, id: string, luego?: string) {
    if (!this.activo || !this.cx) return; this.callar(); const mio = this.turno;
    try { const b = await this.traer(`${l}-${id}`); if (mio !== this.turno || !this.activo) return; this.sonar(b, id.startsWith('r-') ? .02 : .25); if (luego) void this.traer(`${l}-${luego}`); } catch { this.alTerminar(); }
  }
  /** Reproduce una voz recibida de la red. */
  async tocar(d: ArrayBuffer) { if (!this.activo || !this.cx) return; this.callar(); const mio = this.turno; const b = await this.cx.decodeAudioData(d); if (mio === this.turno) this.sonar(b, 0); }

  /** Clic metálico cuando una pieza encaja. */
  encaje(n: number) {
    if (!this.cx || !this.activo || !n) return; const c = this.cx, t = c.currentTime; if (t - this.ultimo < .035) return; this.ultimo = t;
    const f = 900 + Math.random() * 1500, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), h = c.createGain();
    s.buffer = this.ruido; b.type = 'bandpass'; b.frequency.value = f * 1.7; b.Q.value = 2.5; g.gain.value = .55; s.connect(b).connect(g).connect(this.golpe); s.start(t);
    o.frequency.setValueAtTime(f * .28, t); o.frequency.exponentialRampToValueAtTime(70, t + .07); h.gain.setValueAtTime(.35, t); h.gain.exponentialRampToValueAtTime(.001, t + .09); o.connect(h).connect(this.golpe); o.start(t); o.stop(t + .1);
  }
}
