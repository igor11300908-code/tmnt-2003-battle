// Crisp single-hit MP3 SFX Engine with unique per-character & per-weapon audio routing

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
  page_turn: { src: '/sfx/page_turn.mp3', volume: 0.7, maxSec: 0.6 },
  pack_tear: { src: '/sfx/pack_tear.mp3', volume: 0.72, maxSec: 1.4 },
  card_flip: { src: '/sfx/card_flip.mp3', volume: 0.55, maxSec: 0.75 },
  card_place: { src: '/sfx/card_place.mp3', volume: 0.65, maxSec: 0.5 },
  sword_hit: { src: '/sfx/sword_hit.mp3', volume: 0.7, maxSec: 0.6 },
  whoosh: { src: '/sfx/whoosh.mp3', volume: 0.72, maxSec: 0.4 },
  heavy_slam: { src: '/sfx/heavy_slam.mp3', volume: 0.72, maxSec: 0.6 },
  cyber_zap: { src: '/sfx/cyber_zap.mp3', volume: 0.65, maxSec: 0.8 },
  metal_clang: { src: '/sfx/metal_clang.mp3', volume: 0.68, maxSec: 0.85 },
  gong: { src: '/sfx/gong.mp3', volume: 0.62, maxSec: 1.3 },
  tin_open: { src: '/sfx/tin_open.mp3', volume: 0.78, maxSec: 1.5 },
  buff: { src: '/sfx/buff.mp3', volume: 0.45, maxSec: 1.2 },
  kawabanga: { src: '/sfx/voices/cowabunga.mp3', volume: 0.85, maxSec: 1.8 },
  rare_drop: { src: '/sfx/rare_drop.mp3', volume: 0.78, maxSec: 1.6 },
  victory: { src: '/sfx/victory.mp3', volume: 0.65, maxSec: 2.3 },
  defeat: { src: '/sfx/defeat.mp3', volume: 0.65, maxSec: 2.0 },
  v_cowabunga: { src: '/sfx/voices/cowabunga.mp3', volume: 0.82, maxSec: 1.8 },
  v_pizza: { src: '/sfx/voices/pizza_time.mp3', volume: 0.85, maxSec: 1.0 },
  v_shredder: { src: '/sfx/voices/shredder.mp3', volume: 0.82, maxSec: 1.6 },
  v_its_shredder: { src: '/sfx/voices/its_shredder.mp3', volume: 0.82, maxSec: 1.9 },
  v_donatello: { src: '/sfx/voices/donatello.mp3', volume: 0.82, maxSec: 1.9 },
  v_bo_staff: { src: '/sfx/voices/bo_staff.mp3', volume: 0.8, maxSec: 1.8 },
  v_raphael: { src: '/sfx/voices/raphael.mp3', volume: 0.75, maxSec: 1.9 },
};

class SoundEngine {
  private muted: boolean = false;
  private cache: Map<SfxName, HTMLAudioElement> = new Map();
  private lastPlayed: Map<string, number> = new Map();
  private stopTimers: Map<SfxName, number> = new Map();
  private fadeTimers: Map<SfxName, number> = new Map();

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
    if (typeof window !== 'undefined') {
      (Object.keys(SFX_CONFIG) as SfxName[]).forEach((k) => {
        const audio = new Audio(SFX_CONFIG[k].src);
        audio.preload = 'auto';
        this.cache.set(k, audio);
      });
    }
  }

  private clearTimers(name: SfxName) {
    const s = this.stopTimers.get(name);
    if (s !== undefined) {
      window.clearTimeout(s);
      this.stopTimers.delete(name);
    }
    const f = this.fadeTimers.get(name);
    if (f !== undefined) {
      window.clearInterval(f);
      this.fadeTimers.delete(name);
    }
  }

  private stopSound(name: SfxName) {
    this.clearTimers(name);
    const el = this.cache.get(name);
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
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
    const now = performance.now();
    const prev = this.lastPlayed.get(name) ?? 0;
    if (now - prev < 160) return;
    this.lastPlayed.set(name, now);

    // Stop any previous character voice clip so voices never talk over each other
    if (name.startsWith('v_') || name === 'kawabanga') {
      (Array.from(this.cache.keys()) as SfxName[]).forEach((key) => {
        if (key.startsWith('v_') || key === 'kawabanga') {
          this.stopSound(key);
        }
      });
    }

    const cfg = SFX_CONFIG[name];
    const el = this.cache.get(name);
    if (!el) return;
    try {
      this.clearTimers(name);
      el.pause();
      el.currentTime = 0;
      const targetVol = Math.min(1, cfg.volume * volumeScale);
      el.volume = targetVol;
      el.play().catch(() => { });

      // Smoothly fade out and stop at maxSec so every sound stays crisp (<= 2s)
      const fadeMs = 260;
      const fadeStartMs = Math.max(120, cfg.maxSec * 1000 - fadeMs);
      const stopTimer = window.setTimeout(() => {
        const steps = 8;
        let step = 0;
        const fadeTimer = window.setInterval(() => {
          step += 1;
          const ratio = Math.max(0, 1 - step / steps);
          el.volume = targetVol * ratio;
          if (step >= steps) {
            this.stopSound(name);
          }
        }, fadeMs / steps);
        this.fadeTimers.set(name, fadeTimer);
      }, fadeStartMs);
      this.stopTimers.set(name, stopTimer);
    } catch {
      // ignore
    }
  }

  /**
   * Plays a unique character / weapon / faction sound for any TMNT 2003 card!
   * Also automatically plays custom cartoon voice clips if placed in /sfx/voices/{key}.mp3.
   */
  playForCard(card: CardDef) {
    if (this.muted) return;
    const n = card.name.toLowerCase();

    if (n.includes('посох')) {
      this.play('v_bo_staff');
    } else if (n.includes('донателло')) {
      this.play('v_donatello');
    } else if (n.includes('пицца')) {
      this.play('v_pizza');
    } else if (n.includes('микеланджело')) {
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
      this.play('v_cowabunga', 0.7);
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
