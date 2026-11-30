import type { CardRarity } from '../data/cards';

interface AudioManifest {
  music: string[];
  swooshes: string[];
}

/**
 * Moteur audio hybride pour Maestro Cards :
 * 1. Charge /audio/manifest.json dès le démarrage.
 * 2. Diffuse aléatoirement les musiques (avec point de départ aléatoire pour les longs mixes).
 * 3. Extrait des tranches aléatoires courtes si un fichier SFX est une compilation (ex: 15SOUNDFX.mp3).
 */
class MaestroSoundEngine {
  private ctx: AudioContext | null = null;
  private isMuted = false;
  private ambientRunning = false;
  private manifestPromise: Promise<void> | null = null;
  private musicTracks: string[] = [];
  private swooshTracks: string[] = [];
  private currentMusicEl: HTMLAudioElement | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientNodes: AudioNode[] = [];
  private lastHoverAt = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      void this.loadManifest();
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.isMuted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private loadManifest(): Promise<void> {
    if (this.manifestPromise) return this.manifestPromise;
    this.manifestPromise = (async () => {
      try {
        const res = await fetch('/audio/manifest.json');
        if (!res.ok) return;
        const data = (await res.json()) as AudioManifest;
        if (Array.isArray(data.music)) this.musicTracks = data.music;
        if (Array.isArray(data.swooshes)) this.swooshTracks = data.swooshes;
      } catch {
        // Fallback silencieux sur la synthèse locale
      }
    })();
    return this.manifestPromise;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = ctx.sampleRate * 1.2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playFilteredSwoosh(
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.4;
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + duration * 0.28);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  private playRandomSfx(files: string[], volume: number, maxDurationMs = 1400): boolean {
    if (this.isMuted || files.length === 0) return false;
    const picked = files[Math.floor(Math.random() * files.length)];
    const audio = new Audio(picked);
    audio.volume = volume;

    audio.addEventListener('loadedmetadata', () => {
      // Si c'est un pack de plusieurs SFX (ex: 15SOUNDFX.mp3 = 81s), saute à un effet aléatoire et coupe proprement
      if (Number.isFinite(audio.duration) && audio.duration > 4) {
        const sliceStart = Math.random() * Math.max(0, audio.duration - 2.5);
        audio.currentTime = sliceStart;
        window.setTimeout(() => {
          audio.pause();
          audio.src = '';
        }, maxDurationMs);
      }
    });

    void audio.play().catch(() => {});
    return true;
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (muted) {
      this.stopAmbient();
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public playHover() {
    if (this.isMuted) return;
    const now = performance.now();
    if (now - this.lastHoverAt < 180) return;
    this.lastHoverAt = now;

    if (this.playRandomSfx(this.swooshTracks, 0.35, 900)) return;
    this.playFilteredSwoosh(420, 1650, 0.14, 0.06);
  }

  public playCardPlay(rarity: CardRarity) {
    if (this.isMuted) return;
    if (this.playRandomSfx(this.swooshTracks, 0.65, 1400)) return;
    const power = rarity === 'inestimable' || rarity === 'legendaire' ? 0.22 : 0.14;
    this.playFilteredSwoosh(220, 2400, 0.34, power);
  }

  public playAttack(isVictoryClash: boolean) {
    if (this.isMuted) return;
    if (this.playRandomSfx(this.swooshTracks, 0.8, 1600)) return;
    this.playFilteredSwoosh(isVictoryClash ? 1800 : 1100, 180, 0.32, 0.24);
  }

  public playFusionCinematic() {
    if (this.isMuted) return;
    if (this.playRandomSfx(this.swooshTracks, 0.9, 2200)) return;
    this.playFilteredSwoosh(150, 3200, 0.9, 0.28);
  }

  private playNextRandomMusic() {
    if (this.isMuted || !this.ambientRunning || this.musicTracks.length === 0) {
      return;
    }
    const picked =
      this.musicTracks[Math.floor(Math.random() * this.musicTracks.length)];
    const audio = new Audio(picked);
    audio.volume = 0.42;

    audio.addEventListener('loadedmetadata', () => {
      // Pour un long mix (ex: cosmic.mp3 de 3h12), démarre à un moment aléatoire
      if (Number.isFinite(audio.duration) && audio.duration > 180) {
        audio.currentTime = Math.random() * Math.max(0, audio.duration - 120);
      }
    });

    audio.onended = () => {
      if (this.ambientRunning && !this.isMuted) {
        this.playNextRandomMusic();
      }
    };
    this.currentMusicEl = audio;
    void audio.play().catch(() => {});
  }

  public startAmbient(): boolean {
    if (this.ambientRunning) return true;
    if (this.isMuted) return false;

    this.ambientRunning = true;
    void this.loadManifest().then(() => {
      if (!this.ambientRunning || this.isMuted) return;
      if (this.musicTracks.length > 0) {
        this.playNextRandomMusic();
        return;
      }
      const ctx = this.ensureContext();
      if (!ctx) return;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.035, ctx.currentTime);
      master.connect(ctx.destination);
      this.ambientNodes.push(master);

      [55, 82.41].forEach((freq) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        osc.type = 'sine';
        osc.frequency.value = freq;
        filter.type = 'lowpass';
        filter.frequency.value = 180;
        osc.connect(filter);
        filter.connect(master);
        osc.start();
        this.ambientNodes.push(osc);
      });
    });

    return true;
  }

  public toggleAmbient(): boolean {
    if (this.ambientRunning) {
      this.stopAmbient();
      return false;
    }
    return this.startAmbient();
  }

  public stopAmbient() {
    this.ambientRunning = false;
    if (this.currentMusicEl) {
      this.currentMusicEl.pause();
      this.currentMusicEl.src = '';
      this.currentMusicEl = null;
    }
    this.ambientNodes.forEach((node) => {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore
      }
    });
    this.ambientNodes = [];
  }
}

export const soundEngine = new MaestroSoundEngine();
