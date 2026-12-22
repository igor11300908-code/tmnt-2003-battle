// Bulletproof Web Audio API SFX Engine (zero HTMLAudio glitches on Chrome/Safari/Render HTTPS!)

import { CardDef } from './types';

const MUTE_KEY = 'tmnt_f4_muted_v1';

type SfxName =
  | 'page_turn'
  | 'pack_tear'
  | 'card_flip'
  | 'card_place'
  | 'sword_hit'
  | 'whoosh'
  | 'heavy_slam'
  | 'cyber_zap'
  | 'metal_clang'
  | 'gong'
  | 'tin_open'
  | 'buff'
  | 'kawabanga'
  | 'rare_drop'
  | 'victory'
  | 'defeat'
  | 'v_cowabunga'
  | 'v_pizza'
  | 'v_shredder'
  | 'v_its_shredder'
  | 'v_donatello'
  | 'v_bo_staff'
  | 'v_raphael';

const SFX_CONFIG: Record<SfxName, { src: string; volume: number; maxSec: number }> = {
  page_turn: { src: '/sfx/page_turn.mp3', volume: 0.75, maxSec: 0.6 },
  pack_tear: { src: '/sfx/pack_tear.mp3', volume: 0.78, maxSec: 1.4 },
  card_flip: { src: '/sfx/card_flip.mp3', volume: 0.62, maxSec: 0.75 },
  card_place: { src: '/sfx/card_place.mp3', volume: 0.72, maxSec: 0.5 },
  sword_hit: { src: '/sfx/sword_hit.mp3', volume: 0.75, maxSec: 0.6 },
  whoosh: { src: '/sfx/whoosh.mp3', volume: 0.75, maxSec: 0.4 },
  heavy_slam: { src: '/sfx/heavy_slam.mp3', volume: 0.78, maxSec: 0.6 },
  cyber_zap: { src: '/sfx/cyber_zap.mp3', volume: 0.7, maxSec: 0.8 },
  metal_clang: { src: '/sfx/metal_clang.mp3', volume: 0.72, maxSec: 0.85 },
  gong: { src: '/sfx/gong.mp3', volume: 0.68, maxSec: 1.3 },
  tin_open: { src: '/sfx/tin_open.mp3', volume: 0.82, maxSec: 1.5 },
  buff: { src: '/sfx/buff.mp3', volume: 0.52, maxSec: 1.2 },
  kawabanga: { src: '/sfx/voices/cowabunga.mp3', volume: 0.9, maxSec: 1.8 },
  rare_drop: { src: '/sfx/rare_drop.mp3', volume: 0.82, maxSec: 1.6 },
  victory: { src: '/sfx/victory.mp3', volume: 0.7, maxSec: 2.3 },
  defeat: { src: '/sfx/defeat.mp3', volume: 0.7, maxSec: 2.0 },
  v_cowabunga: { src: '/sfx/voices/cowabunga.mp3', volume: 0.86, maxSec: 1.8 },
  v_pizza: { src: '/sfx/voices/pizza_time.mp3', volume: 0.9, maxSec: 1.0 },
  v_shredder: { src: '/sfx/voices/shredder.mp3', volume: 0.86, maxSec: 1.6 },
  v_its_shredder: { src: '/sfx/voices/its_shredder.mp3', volume: 0.86, maxSec: 1.9 },
  v_donatello: { src: '/sfx/voices/donatello.mp3', volume: 0.86, maxSec: 1.9 },
  v_bo_staff: { src: '/sfx/voices/bo_staff.mp3', volume: 0.84, maxSec: 1.8 },
  v_raphael: { src: '/sfx/voices/raphael.mp3', volume: 0.8, maxSec: 1.9 },
};

class SoundEngine {
  private muted: boolean = false;
  private ctx: AudioContext | null = null;
  private buffers: Map<string, AudioBuffer> = new Map();
  private loading: Map<string, Promise<AudioBuffer | null>> = new Map();
  private lastPlayed: Map<string, number> = new Map();
  private activeVoiceSource: AudioBufferSourceNode | null = null;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }

    if (typeof window !== 'undefined') {
      const unlock = () => {
        const c = this.ensureContext();
        if (c && c.state === 'suspended') {
          c.resume().catch(() => {});
        }
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    return this.ctx;
  }

  private async loadBuffer(src: string): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(src);
    if (cached) return cached;
    const inflight = this.loading.get(src);
    if (inflight) return inflight;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    const promise = fetch(src)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject()))
      .then((arr) => ctx.decodeAudioData(arr))
      .then((buf) => {
        this.buffers.set(src, buf);
        this.loading.delete(src);
        return buf;
      })
      .catch(() => {
        this.loading.delete(src);
        return null;
      });

    this.loading.set(src, promise);
    return promise;
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    return this.muted;
  }

  private play(name: SfxName, volumeScale = 1) {
    if (this.muted || typeof window === 'undefined') return;
    const nowMs = performance.now();
    const prev = this.lastPlayed.get(name) ?? 0;
    if (nowMs - prev < 150) return;
    this.lastPlayed.set(name, nowMs);

    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const cfg = SFX_CONFIG[name];
    const isVoice = name.startsWith('v_') || name === 'kawabanga';

    this.loadBuffer(cfg.src).then((buffer) => {
      if (!buffer || this.muted) return;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      if (isVoice && this.activeVoiceSource) {
        try {
          this.activeVoiceSource.stop();
        } catch {
          // already stopped
        }
        this.activeVoiceSource = null;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const gain = ctx.createGain();
      const vol = Math.min(1, cfg.volume * volumeScale);
      const t0 = ctx.currentTime;
      const dur = Math.min(buffer.duration, cfg.maxSec);
      const fadeSec = Math.min(0.24, dur * 0.35);

      gain.gain.setValueAtTime(vol, t0);
      gain.gain.setValueAtTime(vol, Math.max(t0, t0 + dur - fadeSec));
      gain.gain.linearRampToValueAtTime(0.001, t0 + dur);

      source.connect(gain);
      gain.connect(ctx.destination);

      if (isVoice) {
        this.activeVoiceSource = source;
        source.onended = () => {
          if (this.activeVoiceSource === source) this.activeVoiceSource = null;
        };
      }

      try {
        source.start(t0, 0, dur);
      } catch {
        // ignore
      }
    });
  }

  playForCard(card: CardDef) {
    if (this.muted) return;
    const n = card.name.toLowerCase();

    if (n.includes('посох')) {
      this.play('v_bo_staff');
    } else if (n.includes('донателло')) {
      this.play('v_donatello');
    } else if (n.includes('пицца')) {
      this.play('v_pizza');
    } else if (n.includes('микеланджело') || n.includes('майки')) {
      this.play('v_cowabunga');
    } else if (n.includes('шред') || n.includes('ороку') || n.includes('тенгу')) {
      this.play(card.rarity === 'УР' ? 'v_its_shredder' : 'v_shredder');
    } else if (n.includes('рафаэл')) {
      this.play('v_raphael');
    } else if (n.includes('леонардо') || n.includes('меч') || n.includes('катан') || n.includes('карай')) {
      this.play('sword_hit');
    } else if (
      n.includes('стокман') ||
      n.includes('кибер') ||
      n.includes('вайрэл') ||
      n.includes('бишоп') ||
      card.faction === 'Робот'
    ) {
      this.play('cyber_zap');
    } else if (
      n.includes('кожеголов') ||
      n.includes('камнеглот') ||
      n.includes('хан') ||
      card.faction === 'Существо'
    ) {
      this.play('heavy_slam');
    } else if (n.includes('сплинтер') || n.includes('усаги') || n.includes('додзё')) {
      this.play('gong');
    } else if (n.includes('нунчак') || card.faction === 'Пурпурные драконы') {
      this.play('whoosh');
    } else if (card.isSkill) {
      this.play('v_cowabunga', 0.72);
    } else {
      this.play('card_place');
    }
  }

  cardPlace() {
    this.play('card_place');
  }

  cardFlip() {
    this.play('card_flip');
  }

  buff() {
    this.play('whoosh', 0.85);
  }

  hit() {
    this.play('heavy_slam');
  }

  kawabanga() {
    this.play('kawabanga');
  }

  packTear() {
    this.play('pack_tear');
  }

  tinOpen() {
    this.play('tin_open');
  }

  rareDrop() {
    this.play('rare_drop');
  }

  pageTurn() {
    this.play('page_turn');
  }

  victory() {
    this.play('victory');
  }

  defeat() {
    this.play('defeat');
  }
}

export const sfx = new SoundEngine();
