import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CardDef, Faction } from '../game/types';

export type CharacterWeaponKind =
  | 'katana'
  | 'sai'
  | 'bo_staff'
  | 'nunchaku'
  | 'pizza'
  | 'shredder_claws'
  | 'splinter_staff'
  | 'hockey_stick'
  | 'kunai'
  | 'cyber_drone'
  | 'mutagen_canister'
  | 'dragon_knuckles'
  | 'plasma_blaster'
  | 'shuriken'
  | 'shield'
  | 'axe'
  | 'hammer'
  | 'spear'
  | 'bow'
  | 'bomb'
  | 'crystal'
  | 'skull'
  | 'robot'
  | 'helmet'
  | 'motorcycle'
  | 'tank'
  | 'skateboard'
  | 'crown'
  | 'trophy'
  | 'lightning'
  | 'flame'
  | 'spider';

/** All 31 real artist-made .glb 3D models in public/models/ */
export const WEAPON_GLB_URLS: Record<CharacterWeaponKind, string> = {
  katana: '/models/katana.glb',
  sai: '/models/sai.glb',
  bo_staff: '/models/bo_staff.glb',
  nunchaku: '/models/nunchaku.glb',
  pizza: '/models/pizza.glb',
  shredder_claws: '/models/claw.glb',
  splinter_staff: '/models/bo_staff.glb',
  hockey_stick: '/models/hockey.glb',
  kunai: '/models/kunai.glb',
  cyber_drone: '/models/drone.glb',
  mutagen_canister: '/models/mutagen.glb',
  dragon_knuckles: '/models/sword.glb',
  plasma_blaster: '/models/blaster.glb',
  shuriken: '/models/shuriken.glb',
  shield: '/models/shield.glb',
  axe: '/models/axe.glb',
  hammer: '/models/hammer.glb',
  spear: '/models/spear.glb',
  bow: '/models/bow.glb',
  bomb: '/models/bomb.glb',
  crystal: '/models/crystal.glb',
  skull: '/models/skull.glb',
  robot: '/models/robot.glb',
  helmet: '/models/helmet.glb',
  motorcycle: '/models/motorcycle.glb',
  tank: '/models/tank.glb',
  skateboard: '/models/skateboard.glb',
  crown: '/models/crown.glb',
  trophy: '/models/trophy.glb',
  lightning: '/models/lightning.glb',
  flame: '/models/flame.glb',
  spider: '/models/spider.glb',
};

const FACTION_MODEL_POOLS: Record<Faction, CharacterWeaponKind[]> = {
  Герой: ['katana', 'shield', 'skateboard', 'trophy', 'helmet', 'spear'],
  Злодей: ['kunai', 'shredder_claws', 'skull', 'bomb', 'axe', 'flame'],
  Существо: ['mutagen_canister', 'spider', 'skull', 'flame', 'hammer'],
  Робот: ['robot', 'cyber_drone', 'plasma_blaster', 'lightning', 'tank'],
  'Пурпурные драконы': ['motorcycle', 'hammer', 'bomb', 'dragon_knuckles', 'flame'],
  Бонус: ['shuriken', 'crystal', 'shield', 'bomb', 'lightning', 'pizza'],
};

function stableHash(str: string): number {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = (h * 33) ^ str.charCodeAt(i);
  }
  return Math.abs(h);
}

/**
 * Matches EVERY SINGLE ONE of the 677 TMNT 2003 cards to its most fitting real .glb 3D model!
 */
export function resolveCharacterWeapon(card: CardDef): {
  weapon: CharacterWeaponKind;
  color: string;
} {
  const n = card.name.toLowerCase();

  // 1. Exact TMNT 2003 characters & iconic props
  if (n.includes('пицц')) return { weapon: 'pizza', color: '#facc15' };
  if (n.includes('леонардо') || n.includes('усаги') || n.includes('катан')) {
    return { weapon: 'katana', color: '#38bdf8' };
  }
  if (n.includes('рафаэл') || n.includes('сай')) return { weapon: 'sai', color: '#ef4444' };
  if (n.includes('донателло') || n.includes('посох')) return { weapon: 'bo_staff', color: '#a855f7' };
  if (n.includes('микеланджело') || n.includes('майки') || n.includes('нунчак')) {
    return { weapon: 'nunchaku', color: '#f97316' };
  }
  if (n.includes('шред') || n.includes('ороку') || n.includes('тенгу')) {
    return { weapon: 'shredder_claws', color: '#dc2626' };
  }
  if (n.includes('сплинтер')) return { weapon: 'splinter_staff', color: '#eab308' };
  if (n.includes('кейси') || n.includes('клюшк') || n.includes('хокке')) {
    return { weapon: 'hockey_stick', color: '#e2e8f0' };
  }
  if (n.includes('карай') || n.includes('кунай')) return { weapon: 'kunai', color: '#ef4444' };

  // 2. Vehicles, Gear, Weapons, Magic & Monsters across all 677 cards
  if (n.includes('танк') || n.includes('перевозчик') || n.includes('фургон') || n.includes('бронев')) {
    return { weapon: 'tank', color: '#22c55e' };
  }
  if (n.includes('мотоцикл') || n.includes('байк') || n.includes('гонк')) {
    return { weapon: 'motorcycle', color: '#a855f7' };
  }
  if (n.includes('скейт') || n.includes('доск') || n.includes('канализац')) {
    return { weapon: 'skateboard', color: '#22c55e' };
  }
  if (n.includes('щит') || n.includes('защит') || n.includes('брон') || n.includes('страж') || n.includes('плащ')) {
    return { weapon: 'shield', color: '#38bdf8' };
  }
  if (n.includes('шлем') || n.includes('рыцар') || n.includes('самура') || n.includes('генерал') || n.includes('офицер')) {
    return { weapon: 'helmet', color: '#94a3b8' };
  }
  if (n.includes('секир') || n.includes('топор') || n.includes('палач')) {
    return { weapon: 'axe', color: '#ef4444' };
  }
  if (n.includes('молот') || n.includes('рокстеди') || n.includes('бибоп') || n.includes('камен') || n.includes('крушит')) {
    return { weapon: 'hammer', color: '#f97316' };
  }
  if (n.includes('копь') || n.includes('трезуб') || n.includes('нагинат') || n.includes('алебард')) {
    return { weapon: 'spear', color: '#38bdf8' };
  }
  if (n.includes('лук') || n.includes('стрел') || n.includes('арбалет')) {
    return { weapon: 'bow', color: '#4ade80' };
  }
  if (n.includes('бомб') || n.includes('гранат') || n.includes('дымов') || n.includes('взрыв')) {
    return { weapon: 'bomb', color: '#f59e0b' };
  }
  if (n.includes('молн') || n.includes('ток') || n.includes('электр') || n.includes('шок') || n.includes('гроз')) {
    return { weapon: 'lightning', color: '#38bdf8' };
  }
  if (n.includes('огон') || n.includes('плам') || n.includes('вулкан') || n.includes('жар')) {
    return { weapon: 'flame', color: '#f97316' };
  }
  if (n.includes('паук') || n.includes('укус') || n.includes('крыс') || n.includes('биомыш') || n.includes('жук')) {
    return { weapon: 'spider', color: '#14b8a6' };
  }
  if (n.includes('кристалл') || n.includes('медальон') || n.includes('инь-ян') || n.includes('суперквест') || n.includes('маги') || n.includes('амулет')) {
    return { weapon: 'crystal', color: '#c084fc' };
  }
  if (n.includes('корон') || n.includes('корол') || n.includes('принц') || n.includes('свадьб') || n.includes('лорд') || n.includes('император')) {
    return { weapon: 'crown', color: '#facc15' };
  }
  if (n.includes('кубок') || n.includes('чемпион') || n.includes('суперигрок') || n.includes('нексус') || n.includes('турнир')) {
    return { weapon: 'trophy', color: '#fde047' };
  }
  if (n.includes('череп') || n.includes('темный') || n.includes('тёмный') || n.includes('монстр') || n.includes('призрак') || n.includes('кошмар')) {
    return { weapon: 'skull', color: '#ef4444' };
  }
  if (n.includes('фуджитоид') || n.includes('ханикатт') || n.includes('серлинг') || n.includes('нано') || n.includes('робот') || n.includes('меха')) {
    return { weapon: 'robot', color: '#0ea5e9' };
  }
  if (n.includes('стокман') || n.includes('бишоп') || n.includes('эйприл') || n.includes('кибер') || n.includes('вайрэл') || n.includes('дрон')) {
    return { weapon: 'cyber_drone', color: '#0ea5e9' };
  }
  if (n.includes('трицератон') || n.includes('утром') || n.includes('лазер') || n.includes('пушк') || n.includes('бластер')) {
    return { weapon: 'plasma_blaster', color: '#f97316' };
  }
  if (n.includes('кожеголов') || n.includes('мутант') || n.includes('слиз')) {
    return { weapon: 'mutagen_canister', color: '#22c55e' };
  }
  if (n.includes('фут')) return { weapon: 'kunai', color: '#ef4444' };
  if (n.includes('меч') || n.includes('клинок') || n.includes('трибунал')) {
    return { weapon: 'dragon_knuckles', color: '#38bdf8' };
  }
  if (n.includes('хан') || n.includes('дракон')) {
    return { weapon: 'flame', color: '#a855f7' };
  }
  if (n.includes('сюрикен')) return { weapon: 'shuriken', color: '#facc15' };

  // 3. Deterministic thematic pick per card ID from its Faction's curated 3D arsenal!
  const pool = FACTION_MODEL_POOLS[card.faction] ?? FACTION_MODEL_POOLS['Герой'];
  const weapon = pool[stableHash(card.id) % pool.length];
  const colorByFaction: Record<Faction, string> = {
    Герой: '#22c55e',
    Злодей: '#ef4444',
    Существо: '#14b8a6',
    Робот: '#0ea5e9',
    'Пурпурные драконы': '#a855f7',
    Бонус: '#facc15',
  };
  return { weapon, color: colorByFaction[card.faction] ?? '#4ade80' };
}

const gltfCache = new Map<string, THREE.Group>();
const loadingUrls = new Set<string>();
const sharedLoader = new GLTFLoader();
let preloadStarted = false;

function normalizeGlbScene(raw: THREE.Object3D, targetSize = 2.2): THREE.Group {
  const wrapper = new THREE.Group();
  const box = new THREE.Box3().setFromObject(raw);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = targetSize / maxDim;

  raw.position.sub(center);
  const inner = new THREE.Group();
  inner.add(raw);
  inner.scale.setScalar(scale);
  wrapper.add(inner);
  return wrapper;
}

function loadOneGlb(url: string): void {
  if (gltfCache.has(url) || loadingUrls.has(url)) return;
  loadingUrls.add(url);
  sharedLoader.load(
    url,
    (gltf) => {
      gltfCache.set(url, normalizeGlbScene(gltf.scene, 2.25));
      loadingUrls.delete(url);
    },
    undefined,
    () => {
      loadingUrls.delete(url);
    }
  );
}

/** Staggered background preload of all 31 real .glb 3D models so gameplay stays 60fps */
export function preloadWeaponModels(): void {
  if (preloadStarted || typeof window === 'undefined') return;
  preloadStarted = true;
  const uniqueUrls = Array.from(new Set(Object.values(WEAPON_GLB_URLS)));
  uniqueUrls.forEach((url, idx) => {
    window.setTimeout(() => loadOneGlb(url), idx * 45);
  });
}

function buildFallbackCrystal(accentHex: string): THREE.Group {
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.65, 0),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(accentHex),
      emissive: new THREE.Color(accentHex),
      emissiveIntensity: 0.55,
      metalness: 0.7,
      roughness: 0.2,
      transparent: true,
      opacity: 0,
    })
  );
  g.add(mesh);
  return g;
}

/** Returns a fresh, independently fadeable clone of the real .glb 3D model */
export function createWeaponMesh3D(kind: CharacterWeaponKind, accentHex: string): THREE.Group {
  const url = WEAPON_GLB_URLS[kind];
  const cached = gltfCache.get(url);
  if (!cached) {
    // Trigger immediate priority load if not yet preloaded
    loadOneGlb(url);
    return buildFallbackCrystal(accentHex);
  }

  const clone = cached.clone(true);
  const accentColor = new THREE.Color(accentHex);
  clone.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material) {
      const cloneMat = (m: THREE.Material) => {
        const cm = m.clone();
        cm.transparent = true;
        cm.opacity = 0;
        if ('emissive' in cm && (cm as THREE.MeshStandardMaterial).emissive) {
          const std = cm as THREE.MeshStandardMaterial;
          std.emissive.lerp(accentColor, 0.16);
          std.emissiveIntensity = Math.max(std.emissiveIntensity || 0, 0.22);
        }
        return cm;
      };
      obj.material = Array.isArray(obj.material)
        ? obj.material.map(cloneMat)
        : cloneMat(obj.material);
    }
  });
  return clone;
}

/** Safely disposes cloned materials (preserving shared cached GLB geometries!) */
export function disposeGroup3D(group: THREE.Group): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else if (obj.material) {
        obj.material.dispose();
      }
    }
  });
}
