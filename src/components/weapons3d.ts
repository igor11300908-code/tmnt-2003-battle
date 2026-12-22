import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CardDef } from '../game/types';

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
  | 'shuriken';

/** Maps every TMNT 2003 card to its signature 3D character weapon & accent color */
export function resolveCharacterWeapon(card: CardDef): {
  weapon: CharacterWeaponKind;
  color: string;
} {
  const n = card.name.toLowerCase();

  if (n.includes('пицц')) return { weapon: 'pizza', color: '#facc15' };
  if (n.includes('леонардо') || n.includes('усаги') || n.includes('меч') || n.includes('катан')) {
    return { weapon: 'katana', color: '#38bdf8' };
  }
  if (n.includes('рафаэл') || n.includes('сай')) {
    return { weapon: 'sai', color: '#ef4444' };
  }
  if (n.includes('донателло') || n.includes('посох')) {
    return { weapon: 'bo_staff', color: '#a855f7' };
  }
  if (n.includes('микеланджело') || n.includes('нунчак')) {
    return { weapon: 'nunchaku', color: '#f97316' };
  }
  if (n.includes('шред') || n.includes('ороку') || n.includes('тенгу')) {
    return { weapon: 'shredder_claws', color: '#dc2626' };
  }
  if (n.includes('сплинтер')) {
    return { weapon: 'splinter_staff', color: '#eab308' };
  }
  if (n.includes('кейси')) {
    return { weapon: 'hockey_stick', color: '#e2e8f0' };
  }
  if (n.includes('карай') || n.includes('фут')) {
    return { weapon: 'kunai', color: '#ef4444' };
  }
  if (
    n.includes('стокман') ||
    n.includes('бишоп') ||
    n.includes('эйприл') ||
    n.includes('кибер') ||
    n.includes('вайрэл') ||
    n.includes('ханикатт') ||
    card.faction === 'Робот'
  ) {
    return { weapon: 'cyber_drone', color: '#0ea5e9' };
  }
  if (n.includes('трицератон') || n.includes('утром')) {
    return { weapon: 'plasma_blaster', color: '#f97316' };
  }
  if (n.includes('кожеголов') || n.includes('мутант') || card.faction === 'Существо') {
    return { weapon: 'mutagen_canister', color: '#22c55e' };
  }
  if (n.includes('хан') || n.includes('дракон') || card.faction === 'Пурпурные драконы') {
    return { weapon: 'dragon_knuckles', color: '#a855f7' };
  }
  if (card.isSkill || card.faction === 'Бонус') {
    return { weapon: 'shuriken', color: '#facc15' };
  }
  if (card.faction === 'Злодей') {
    return { weapon: 'kunai', color: '#ef4444' };
  }
  // Default Герой: Katana in Turtle Green
  return { weapon: 'katana', color: '#22c55e' };
}

function metalMat(color: number, emissive = 0x000000, emissiveIntensity = 0.25) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: 0.85,
    roughness: 0.22,
    emissive,
    emissiveIntensity,
  });
}

function matteMat(color: number, emissive = 0x000000, emissiveIntensity = 0.15) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: 0.18,
    roughness: 0.55,
    emissive,
    emissiveIntensity,
  });
}

/** 1. Leonardo's 3D Katana (gleaming steel blade + golden tsuba + blue-wrapped hilt) */
export function buildKatana3D(accentHex: string): THREE.Group {
  const g = new THREE.Group();
  const accent = new THREE.Color(accentHex).getHex();

  // Blade
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 2.05, 0.03),
    metalMat(0xf1f5f9, accent, 0.45)
  );
  blade.position.y = 0.72;
  g.add(blade);

  // Tip bevel
  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(0.065, 0.28, 4),
    metalMat(0xffffff, accent, 0.6)
  );
  tip.position.y = 1.88;
  tip.rotation.y = Math.PI / 4;
  g.add(tip);

  // Golden Tsuba guard
  const tsuba = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 0.055, 16),
    metalMat(0xfacc15, 0xca8a04, 0.35)
  );
  tsuba.position.y = -0.32;
  g.add(tsuba);

  // Wrapped hilt (tsuka)
  const hilt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.06, 0.68, 12),
    matteMat(accent, accent, 0.3)
  );
  hilt.position.y = -0.68;
  g.add(hilt);

  // Pommel cap
  const pommel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.08, 12),
    metalMat(0xfacc15)
  );
  pommel.position.y = -1.04;
  g.add(pommel);

  return g;
}

/** 2. Raphael's Twin 3D Sai */
export function buildSai3D(): THREE.Group {
  const root = new THREE.Group();

  const makeOneSai = () => {
    const s = new THREE.Group();
    const spike = new THREE.Mesh(
      new THREE.ConeGeometry(0.06, 1.55, 8),
      metalMat(0xe2e8f0, 0xef4444, 0.35)
    );
    spike.position.y = 0.55;
    s.add(spike);

    // Crossbar
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.07, 0.07),
      metalMat(0xcbd5e1)
    );
    bar.position.y = -0.18;
    s.add(bar);

    // Left & Right prongs
    [-0.28, 0.28].forEach((px) => {
      const prong = new THREE.Mesh(
        new THREE.ConeGeometry(0.04, 0.48, 6),
        metalMat(0xe2e8f0, 0xef4444, 0.3)
      );
      prong.position.set(px, 0.06, 0);
      prong.rotation.z = px < 0 ? 0.22 : -0.22;
      s.add(prong);
    });

    // Red wrapped handle
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.05, 0.5, 10),
      matteMat(0xdc2626, 0xef4444, 0.35)
    );
    handle.position.y = -0.46;
    s.add(handle);
    return s;
  };

  const left = makeOneSai();
  left.position.x = -0.45;
  left.rotation.z = -0.35;

  const right = makeOneSai();
  right.position.x = 0.45;
  right.rotation.z = 0.35;

  root.add(left, right);
  return root;
}

/** 3. Donatello's 3D Bo Staff */
export function buildBoStaff3D(): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.065, 2.8, 12),
    matteMat(0x92400e, 0x78350f, 0.2)
  );
  g.add(shaft);

  // Center purple wrap
  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.078, 0.078, 0.65, 12),
    matteMat(0x9333ea, 0xa855f7, 0.55)
  );
  g.add(grip);

  // Glowing purple end rings
  [-1.32, 1.32].forEach((py) => {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.16, 12),
      metalMat(0xc084fc, 0xa855f7, 0.75)
    );
    cap.position.y = py;
    g.add(cap);
  });
  return g;
}

/** 4. Michelangelo's 3D Nunchaku */
export function buildNunchaku3D(): THREE.Group {
  const g = new THREE.Group();

  const stickL = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.065, 1.15, 12),
    matteMat(0xb45309, 0xf97316, 0.3)
  );
  stickL.position.set(-0.52, -0.25, 0);
  stickL.rotation.z = 0.45;

  const bandL = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082, 0.082, 0.24, 12),
    matteMat(0xf97316, 0xf97316, 0.6)
  );
  bandL.position.set(-0.62, -0.45, 0);
  bandL.rotation.z = 0.45;

  const stickR = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.065, 1.15, 12),
    matteMat(0xb45309, 0xf97316, 0.3)
  );
  stickR.position.set(0.52, -0.25, 0);
  stickR.rotation.z = -0.45;

  const bandR = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082, 0.082, 0.24, 12),
    matteMat(0xf97316, 0xf97316, 0.6)
  );
  bandR.position.set(0.62, -0.45, 0);
  bandR.rotation.z = -0.45;

  // Metallic chain arc connecting the two handles
  const chain = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.035, 8, 18, Math.PI),
    metalMat(0xf1f5f9, 0xfacc15, 0.45)
  );
  chain.position.set(0, 0.26, 0);

  g.add(stickL, bandL, stickR, bandR, chain);
  return g;
}

/** 5. 3D Pepperoni Pizza Slice! */
export function buildPizza3D(): THREE.Group {
  const g = new THREE.Group();

  const sliceShape = new THREE.Shape();
  sliceShape.moveTo(0, -0.85);
  sliceShape.lineTo(-0.72, 0.65);
  sliceShape.lineTo(0.72, 0.65);
  sliceShape.closePath();

  const cheese = new THREE.Mesh(
    new THREE.ExtrudeGeometry(sliceShape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }),
    matteMat(0xfacc15, 0xeab308, 0.35)
  );
  cheese.position.z = -0.06;
  g.add(cheese);

  // Crust bar
  const crust = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 1.5, 10),
    matteMat(0xd97706, 0xb45309, 0.2)
  );
  crust.rotation.z = Math.PI / 2;
  crust.position.set(0, 0.68, 0);
  g.add(crust);

  // 4 Pepperoni discs
  const pepGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.05, 12);
  const pepMat = matteMat(0xdc2626, 0x991b1b, 0.3);
  [
    [0, -0.22],
    [-0.24, 0.22],
    [0.26, 0.28],
    [0.02, 0.42],
  ].forEach(([px, py]) => {
    const p = new THREE.Mesh(pepGeo, pepMat);
    p.rotation.x = Math.PI / 2;
    p.position.set(px, py, 0.1);
    g.add(p);
  });

  return g;
}

/** 6. Shredder's 3D Triple Tekko-Kagi Claws */
export function buildShredderClaws3D(): THREE.Group {
  const g = new THREE.Group();

  // Armored gauntlet wrist plate
  const cuff = new THREE.Mesh(
    new THREE.BoxGeometry(0.78, 0.38, 0.24),
    metalMat(0x475569, 0x991b1b, 0.35)
  );
  cuff.position.y = -0.6;
  g.add(cuff);

  // 3 Razor-sharp chrome blades with crimson energy edge
  [-0.28, 0, 0.28].forEach((bx, idx) => {
    const h = idx === 1 ? 1.85 : 1.55;
    const blade = new THREE.Mesh(
      new THREE.ConeGeometry(0.075, h, 4),
      metalMat(0xf8fafc, 0xef4444, 0.55)
    );
    blade.position.set(bx, h * 0.5 - 0.42, 0);
    blade.rotation.z = bx * -0.18;
    g.add(blade);
  });

  return g;
}

/** 7. Master Splinter's 3D Wooden Staff + Golden Zen Halo */
export function buildSplinterStaff3D(): THREE.Group {
  const g = new THREE.Group();
  const cane = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.05, 2.5, 10),
    matteMat(0x78350f, 0xd97706, 0.25)
  );
  g.add(cane);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.65, 0.045, 10, 28),
    metalMat(0xfde047, 0xfacc15, 0.85)
  );
  halo.position.y = 0.7;
  g.add(halo);
  return g;
}

/** 8. Casey Jones's 3D Hockey Stick + Puck */
export function buildHockeyStick3D(): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 2.1, 0.07),
    matteMat(0xd97706, 0x92400e, 0.15)
  );
  shaft.position.y = 0.25;
  g.add(shaft);

  // Taped blade foot
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.22, 0.08),
    matteMat(0xf8fafc, 0x38bdf8, 0.25)
  );
  blade.position.set(0.32, -0.78, 0);
  blade.rotation.z = -0.18;
  g.add(blade);

  // Flying Hockey Puck
  const puck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.1, 16),
    metalMat(0x1e293b, 0xef4444, 0.4)
  );
  puck.rotation.x = Math.PI / 2;
  puck.position.set(0.85, -0.55, 0.2);
  g.add(puck);

  return g;
}

/** 9. Karai / Foot Clan 3D Ninja Kunai */
export function buildKunai3D(): THREE.Group {
  const g = new THREE.Group();
  const blade = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 1.35, 4),
    metalMat(0xe2e8f0, 0xef4444, 0.45)
  );
  blade.position.y = 0.48;
  g.add(blade);

  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.55, 8),
    matteMat(0x1e293b)
  );
  handle.position.y = -0.42;
  g.add(handle);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.035, 8, 16),
    metalMat(0xef4444, 0xef4444, 0.65)
  );
  ring.position.y = -0.82;
  g.add(ring);

  return g;
}

/** 10. Stockman / Bishop / April / Robots — 3D Hovering Cyber Drone */
export function buildCyberDrone3D(): THREE.Group {
  const g = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.55, 1),
    metalMat(0x334155, 0x0ea5e9, 0.55)
  );
  g.add(core);

  const eye = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  eye.position.z = 0.44;
  g.add(eye);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.82, 0.045, 8, 24),
    metalMat(0x38bdf8, 0x0ea5e9, 0.85)
  );
  ring.rotation.x = Math.PI / 2.4;
  g.add(ring);

  return g;
}

/** 11. Leatherhead / Mutants — 3D Glowing TCRI Mutagen Canister */
export function buildMutagenCanister3D(): THREE.Group {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 1.35, 16),
    metalMat(0x4ade80, 0x22c55e, 0.9)
  );
  g.add(glass);

  [-0.72, 0.72].forEach((py) => {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.38, 0.18, 16),
      metalMat(0x94a3b8, 0x1e293b, 0.2)
    );
    cap.position.y = py;
    g.add(cap);
  });

  return g;
}

/** 12. Hun / Purple Dragons — 3D Spiked Street Gauntlet Ring */
export function buildDragonKnuckles3D(): THREE.Group {
  const g = new THREE.Group();
  const torus = new THREE.Mesh(
    new THREE.TorusGeometry(0.58, 0.13, 10, 20),
    metalMat(0x9333ea, 0xa855f7, 0.7)
  );
  g.add(torus);

  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const spike = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.38, 6),
      metalMat(0xf8fafc, 0xc084fc, 0.5)
    );
    spike.position.set(Math.cos(ang) * 0.75, Math.sin(ang) * 0.75, 0);
    spike.rotation.z = ang - Math.PI / 2;
    g.add(spike);
  }
  return g;
}

/** 13. Triceraton / Utrom — 3D Sci-Fi Plasma Core */
export function buildPlasmaBlaster3D(): THREE.Group {
  const g = new THREE.Group();
  const sphere = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.42, 1),
    new THREE.MeshBasicMaterial({ color: 0xf97316 })
  );
  g.add(sphere);

  const r1 = new THREE.Mesh(
    new THREE.TorusGeometry(0.75, 0.05, 8, 24),
    metalMat(0xfacc15, 0xf97316, 0.85)
  );
  const r2 = new THREE.Mesh(
    new THREE.TorusGeometry(0.75, 0.05, 8, 24),
    metalMat(0x38bdf8, 0x0ea5e9, 0.85)
  );
  r2.rotation.y = Math.PI / 2;
  g.add(r1, r2);
  return g;
}

/** Maps each CharacterWeaponKind to its downloaded real artist-made .glb file in /models/ */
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
};

const gltfCache = new Map<string, THREE.Group>();
let preloadStarted = false;

/** Normalizes any loaded GLB scene so it is centered at origin and fits cleanly in targetSize units */
function normalizeGlbScene(raw: THREE.Object3D, targetSize = 2.15): THREE.Group {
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

/** Preloads all unique .glb 3D weapon models once into memory for instant 0ms playback in battle */
export function preloadWeaponModels(): void {
  if (preloadStarted || typeof window === 'undefined') return;
  preloadStarted = true;
  const loader = new GLTFLoader();
  const uniqueUrls = Array.from(new Set(Object.values(WEAPON_GLB_URLS)));

  uniqueUrls.forEach((url) => {
    loader.load(
      url,
      (gltf) => {
        const normalized = normalizeGlbScene(gltf.scene, 2.2);
        gltfCache.set(url, normalized);
      },
      undefined,
      () => {
        // Silent fallback to procedural geometry if offline
      }
    );
  });
}

/** Returns a fresh, independently fadeable clone of the real .glb 3D model (or procedural fallback) */
export function createWeaponMesh3D(kind: CharacterWeaponKind, accentHex: string): THREE.Group {
  const url = WEAPON_GLB_URLS[kind];
  const cached = gltfCache.get(url);
  if (cached) {
    const clone = cached.clone(true);
    const accentColor = new THREE.Color(accentHex);
    // Clone materials per instance so each animation fades opacity independently!
    clone.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material) {
        const cloneMat = (m: THREE.Material) => {
          const cm = m.clone();
          cm.transparent = true;
          cm.opacity = 0;
          if ('emissive' in cm && (cm as THREE.MeshStandardMaterial).emissive) {
            const std = cm as THREE.MeshStandardMaterial;
            std.emissive.lerp(accentColor, 0.18);
            std.emissiveIntensity = Math.max(std.emissiveIntensity || 0, 0.25);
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

  // Fallback while .glb is still downloading on first frame
  switch (kind) {
    case 'katana':
      return buildKatana3D(accentHex);
    case 'sai':
      return buildSai3D();
    case 'bo_staff':
      return buildBoStaff3D();
    case 'nunchaku':
      return buildNunchaku3D();
    case 'pizza':
      return buildPizza3D();
    case 'shredder_claws':
      return buildShredderClaws3D();
    case 'splinter_staff':
      return buildSplinterStaff3D();
    case 'hockey_stick':
      return buildHockeyStick3D();
    case 'kunai':
      return buildKunai3D();
    case 'cyber_drone':
      return buildCyberDrone3D();
    case 'mutagen_canister':
      return buildMutagenCanister3D();
    case 'dragon_knuckles':
      return buildDragonKnuckles3D();
    case 'plasma_blaster':
      return buildPlasmaBlaster3D();
    case 'shuriken':
    default:
      return buildKunai3D();
  }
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
