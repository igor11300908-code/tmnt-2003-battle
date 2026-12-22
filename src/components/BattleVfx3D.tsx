import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { getRarityTier } from '../game/factions';
import { CardDef } from '../game/types';
import {
  CharacterWeaponKind,
  createWeaponMesh3D,
  disposeGroup3D,
  preloadWeaponModels,
  resolveCharacterWeapon,
} from './weapons3d';

export interface BattleVfxHandle {
  /** Silky, choreographed 3D weapon + GLSL energy ribbon + soft bokeh sparks for any card */
  playCardAbility: (locIndex: number, card: CardDef) => void;
  /** Soft 3D expanding GLSL glow ripple + floating bokeh embers */
  impact: (locIndex: number, colorHex?: string, intensity?: 'sm' | 'md' | 'lg') => void;
  /** Smooth vertical GLSL light pillar */
  beam: (locIndex: number, colorHex?: string) => void;
  /** Full-board emerald + gold Mutagen Surge ("КАВАБАНГА!") */
  kawabanga: () => void;
  /** District reveal 3D portal ring */
  revealDistrict: (locIndex: number, colorHex?: string) => void;
  /** Victory 3D golden + emerald aurora fireworks */
  victory: () => void;
}

interface ActiveAnim {
  age: number;
  duration: number;
  update: (p: number, dt: number, elapsed: number) => void;
  dispose: () => void;
}

// Smooth cubic/quintic easing helpers for AAA-feel motion
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeOutQuint = (t: number) => 1 - Math.pow(1 - t, 5);
const smoothFade = (p: number, fadeInEnd = 0.18, fadeOutStart = 0.68) => {
  if (p < fadeInEnd) return easeOutCubic(p / fadeInEnd);
  if (p > fadeOutStart) return Math.max(0, 1 - easeOutCubic((p - fadeOutStart) / (1 - fadeOutStart)));
  return 1;
};

// 1. Progressive GLSL Energy Ribbon Shader (draws a silky luminous trail along a 3D Bezier tube!)
const RIBBON_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RIBBON_FRAG = `
  uniform vec3 uColor;
  uniform float uProgress;
  varying vec2 vUv;

  void main() {
    // Head sweeps smoothly from 0.0 -> 1.45 while tail follows gracefully behind
    float head = uProgress * 1.45;
    float tail = max(0.0, head - 0.65);

    float inTrail = smoothstep(tail, tail + 0.22, vUv.x) * (1.0 - smoothstep(head - 0.08, head, vUv.x));
    // Soft tapered core across tube width
    float tubeCore = sin(vUv.y * 3.14159265);
    tubeCore = pow(clamp(tubeCore, 0.0, 1.0), 1.35);

    // Bright white-hot leading tip fading into rich faction color
    float hotTip = smoothstep(head - 0.22, head - 0.04, vUv.x) * (1.0 - smoothstep(head - 0.04, head, vUv.x));
    float overallFade = 1.0 - smoothstep(0.72, 1.0, uProgress);

    vec3 col = uColor * 1.55 + vec3(1.0) * (hotTip * 1.35 + pow(tubeCore, 3.0) * 0.55);
    float alpha = clamp(inTrail * tubeCore * overallFade * 0.95, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`;

// 2. Soft Luminous Shockwave Ring Shader (zero jagged edges, smooth bloom falloff)
const RIPPLE_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RIPPLE_FRAG = `
  uniform vec3 uColor;
  uniform float uProgress;
  varying vec2 vUv;

  void main() {
    float dist = length(vUv - vec2(0.5)) * 2.0;
    float ring = exp(-pow((dist - 0.78) * 7.5, 2.0));
    float softHalo = exp(-pow((dist - 0.72) * 3.2, 2.0)) * 0.42;
    float fade = sin(clamp(uProgress, 0.0, 1.0) * 3.14159265);
    fade = pow(fade, 0.75) * (1.0 - smoothstep(0.65, 1.0, uProgress));
    vec3 col = uColor * (ring * 1.4 + softHalo) + vec3(1.0) * pow(ring, 3.0) * 0.85;
    float alpha = clamp((ring * 0.85 + softHalo * 0.6) * fade, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`;

// 3. Silky Vertical Light Pillar Shader
const PILLAR_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PILLAR_FRAG = `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uProgress;
  varying vec2 vUv;

  void main() {
    float edge = 1.0 - abs(vUv.x - 0.5) * 2.0;
    float core = pow(clamp(edge, 0.0, 1.0), 2.4);
    float vFade = sin(vUv.y * 3.14159265);
    float shimmer = 0.8 + 0.2 * sin(vUv.y * 14.0 - uTime * 16.0);
    float fade = sin(clamp(uProgress, 0.0, 1.0) * 3.14159265);
    vec3 col = uColor * core * shimmer * 1.45 + vec3(1.0) * pow(core, 5.0) * 0.85;
    float alpha = clamp(core * vFade * fade * 0.72, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`;

function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.22, 'rgba(255,255,255,0.75)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.18)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** Enables smooth alpha fading on all meshes inside a 3D weapon group */
function prepareGroupForFade(group: THREE.Group): THREE.Material[] {
  const mats: THREE.Material[] = [];
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      list.forEach((m) => {
        m.transparent = true;
        m.opacity = 0;
        mats.push(m);
      });
    }
  });
  return mats;
}

export const BattleVfx3D = forwardRef<BattleVfxHandle>((_, ref) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const glowTexRef = useRef<THREE.CanvasTexture | null>(null);
  const animsRef = useRef<ActiveAnim[]>([]);

  const locToWorld = (locIndex: number): [number, number] => {
    if (locIndex === 0) return [-2.15, 0.22];
    if (locIndex === 1) return [0.0, 0.22];
    if (locIndex === 2) return [2.15, 0.22];
    return [0.0, 0.15];
  };

  // Soft Bloom Sprite Flash behind every effect (gives genuine HDR glow feel!)
  const spawnSoftHalo = (x: number, y: number, colorHex: string, maxScale = 2.6, duration = 0.95) => {
    const scene = sceneRef.current;
    const tex = glowTexRef.current;
    if (!scene || !tex) return;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, 0.2);
    scene.add(sprite);

    animsRef.current.push({
      age: 0,
      duration,
      update: (p) => {
        const sc = 0.6 + easeOutCubic(p) * maxScale;
        sprite.scale.set(sc, sc, 1);
        mat.opacity = smoothFade(p, 0.2, 0.45) * 0.52;
      },
      dispose: () => {
        scene.remove(sprite);
        mat.dispose();
      },
    });
  };

  // Smooth GLSL Bezier Energy Ribbon Arc
  const spawnEnergyRibbon = (
    points: THREE.Vector3[],
    colorHex: string,
    radius = 0.085,
    duration = 0.85
  ) => {
    const scene = sceneRef.current;
    if (!scene) return;
    const curve = new THREE.CatmullRomCurve3(points);
    const geo = new THREE.TubeGeometry(curve, 36, radius, 8, false);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uProgress: { value: 0 },
      },
      vertexShader: RIBBON_VERT,
      fragmentShader: RIBBON_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    scene.add(mesh);

    animsRef.current.push({
      age: 0,
      duration,
      update: (p) => {
        mat.uniforms.uProgress.value = easeOutCubic(p);
      },
      dispose: () => {
        scene.remove(mesh);
        geo.dispose();
        mat.dispose();
      },
    });
  };

  // Smooth Luminous Ripple Ring
  const spawnRipple = (
    x: number,
    y: number,
    colorHex: string,
    maxScale = 2.4,
    duration = 0.85,
    tiltX = 0.4
  ) => {
    const scene = sceneRef.current;
    if (!scene) return;
    const geo = new THREE.PlaneGeometry(1.5, 1.5);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uProgress: { value: 0 },
      },
      vertexShader: RIPPLE_VERT,
      fragmentShader: RIPPLE_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, 0.35);
    mesh.rotation.x = tiltX;
    scene.add(mesh);

    animsRef.current.push({
      age: 0,
      duration,
      update: (p) => {
        const eased = easeOutQuint(p);
        mesh.scale.setScalar(0.25 + eased * maxScale);
        mat.uniforms.uProgress.value = p;
      },
      dispose: () => {
        scene.remove(mesh);
        geo.dispose();
        mat.dispose();
      },
    });
  };

  // Silky Vertical Light Pillar
  const spawnPillar = (x: number, y: number, colorHex: string, duration = 0.85) => {
    const scene = sceneRef.current;
    if (!scene) return;
    const geo = new THREE.CylinderGeometry(0.22, 0.32, 4.4, 20, 1, true);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uTime: { value: 0 },
        uProgress: { value: 0 },
      },
      vertexShader: PILLAR_VERT,
      fragmentShader: PILLAR_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, 0.25);
    scene.add(mesh);

    animsRef.current.push({
      age: 0,
      duration,
      update: (p, dt, elapsed) => {
        mat.uniforms.uTime.value = elapsed;
        mat.uniforms.uProgress.value = p;
        mesh.rotation.y += dt * 2.2;
      },
      dispose: () => {
        scene.remove(mesh);
        geo.dispose();
        mat.dispose();
      },
    });
  };

  // Graceful Floating Bokeh Embers (smooth upward drift + gentle drag)
  const spawnBokehEmbers = (
    x: number,
    y: number,
    colorHex: string,
    count = 26,
    spread = 2.0,
    duration = 1.15,
    size = 0.24
  ) => {
    const scene = sceneRef.current;
    const tex = glowTexRef.current;
    if (!scene || !tex) return;

    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = x + (Math.random() - 0.5) * 0.35;
      positions[i * 3 + 1] = y + (Math.random() - 0.5) * 0.35;
      positions[i * 3 + 2] = 0.55 + (Math.random() - 0.5) * 0.3;

      const angle = Math.random() * Math.PI * 2;
      const spd = spread * (0.35 + Math.random() * 0.75);
      velocities[i * 3] = Math.cos(angle) * spd;
      velocities[i * 3 + 1] = Math.sin(angle) * spd + 0.55;
      velocities[i * 3 + 2] = (Math.random() - 0.3) * 1.1;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: new THREE.Color(colorHex),
      map: tex,
      size,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    scene.add(points);

    animsRef.current.push({
      age: 0,
      duration,
      update: (p, dt) => {
        const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        for (let j = 0; j < count; j++) {
          velocities[j * 3] *= 0.94;
          velocities[j * 3 + 1] = velocities[j * 3 + 1] * 0.95 + 0.18 * dt;
          velocities[j * 3 + 2] *= 0.94;
          arr[j * 3] += velocities[j * 3] * dt;
          arr[j * 3 + 1] += velocities[j * 3 + 1] * dt;
          arr[j * 3 + 2] += velocities[j * 3 + 2] * dt;
        }
        posAttr.needsUpdate = true;
        mat.opacity = smoothFade(p, 0.12, 0.45) * 0.92;
      },
      dispose: () => {
        scene.remove(points);
        geo.dispose();
        mat.dispose();
      },
    });
  };

  // Cohesive, Silky 3D Character Weapon + Matching GLSL Bezier Ribbon!
  const spawnSilkyCharacterShow = (
    x: number,
    y: number,
    weapon: CharacterWeaponKind,
    colorHex: string,
    tier: number
  ) => {
    const scene = sceneRef.current;
    if (!scene) return;

    const meshGroup = createWeaponMesh3D(weapon, colorHex);
    const mats = prepareGroupForFade(meshGroup);
    const baseScale = 0.88 + tier * 0.08;
    meshGroup.scale.setScalar(baseScale);
    scene.add(meshGroup);

    // 1. Soft HDR-like Halo + Gentle Bokeh Embers
    spawnSoftHalo(x, y, colorHex, 2.5 + tier * 0.35, 1.05);
    spawnRipple(x, y, colorHex, 2.0 + tier * 0.28, 0.95, 0.42);
    spawnBokehEmbers(x, y, colorHex, 20 + tier * 6, 1.85, 1.15, 0.25);

    // 2. Signature GLSL Bezier Ribbon Arc tailored to the character's weapon!
    if (weapon === 'katana' || weapon === 'axe' || weapon === 'spear' || weapon === 'dragon_knuckles') {
      // Sweeping curved blade arc
      spawnEnergyRibbon(
        [
          new THREE.Vector3(x - 1.35, y + 0.95, 0.85),
          new THREE.Vector3(x - 0.25, y + 0.45, 1.25),
          new THREE.Vector3(x + 0.55, y - 0.2, 1.1),
          new THREE.Vector3(x + 1.35, y - 0.95, 0.7),
        ],
        colorHex,
        0.1,
        0.82
      );
      if (tier >= 3) {
        spawnEnergyRibbon(
          [
            new THREE.Vector3(x + 1.25, y + 0.85, 0.85),
            new THREE.Vector3(x + 0.15, y + 0.25, 1.2),
            new THREE.Vector3(x - 1.25, y - 0.85, 0.75),
          ],
          '#fde047',
          0.075,
          0.9
        );
      }
    } else if (weapon === 'shredder_claws') {
      // 3 parallel razor-sharp Shredder claw ribbons!
      [-0.32, 0, 0.32].forEach((offset) => {
        spawnEnergyRibbon(
          [
            new THREE.Vector3(x - 1.2 + offset, y + 0.95, 0.9),
            new THREE.Vector3(x + offset * 0.6, y + 0.1, 1.2),
            new THREE.Vector3(x + 1.2 + offset, y - 0.95, 0.8),
          ],
          '#ef4444',
          0.065,
          0.85
        );
      });
    } else if (weapon === 'sai' || weapon === 'kunai' || weapon === 'bow' || weapon === 'lightning') {
      // Crisp crossed strike ribbons
      spawnEnergyRibbon(
        [
          new THREE.Vector3(x - 1.1, y + 0.85, 0.9),
          new THREE.Vector3(x, y, 1.2),
          new THREE.Vector3(x + 1.1, y - 0.85, 0.8),
        ],
        colorHex,
        0.075,
        0.78
      );
      spawnEnergyRibbon(
        [
          new THREE.Vector3(x + 1.1, y + 0.85, 0.9),
          new THREE.Vector3(x, y, 1.2),
          new THREE.Vector3(x - 1.1, y - 0.85, 0.8),
        ],
        colorHex,
        0.075,
        0.78
      );
    } else if (
      weapon === 'bo_staff' ||
      weapon === 'nunchaku' ||
      weapon === 'hammer' ||
      weapon === 'shuriken' ||
      weapon === 'shield'
    ) {
      // Smooth 3D orbital spin ring ribbon!
      const ringPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 12; i++) {
        const a = (i / 12) * Math.PI * 2.15;
        ringPts.push(new THREE.Vector3(x + Math.cos(a) * 1.05, y + Math.sin(a) * 0.72, 0.95 + Math.sin(a) * 0.35));
      }
      spawnEnergyRibbon(ringPts, colorHex, 0.085, 0.92);
    } else {
      // Ascending spiral ribbon (Vehicles, Robots, Mutagen, Magic, Flames, Monsters, Pizza, Trophies)
      const spiralPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const a = t * Math.PI * 3.0;
        const r = 0.95 * (1 - t * 0.45);
        spiralPts.push(new THREE.Vector3(x + Math.cos(a) * r, y - 0.85 + t * 1.9, 0.85 + Math.sin(a) * r * 0.5));
      }
      spawnEnergyRibbon(spiralPts, colorHex, 0.08, 0.98);
      if (tier >= 3) {
        spawnPillar(x, y, colorHex, 0.95);
      }
    }

    // 3. Silky Eased 3D Model Glide with True Alpha Fade-In & Fade-Out
    const duration = 1.08;
    animsRef.current.push({
      age: 0,
      duration,
      update: (p, dt) => {
        const alpha = smoothFade(p, 0.16, 0.62);
        for (const m of mats) m.opacity = alpha;

        const move = easeOutCubic(Math.min(1, p / 0.78));
        if (
          weapon === 'katana' ||
          weapon === 'shredder_claws' ||
          weapon === 'hockey_stick' ||
          weapon === 'axe' ||
          weapon === 'hammer' ||
          weapon === 'dragon_knuckles'
        ) {
          // Graceful sweeping diagonal arc
          meshGroup.position.set(
            x - 0.95 + move * 1.85,
            y + 0.75 - move * 1.25,
            2.2 - move * 0.95
          );
          meshGroup.rotation.set(0.28, -0.35 + move * 0.7, 0.85 - move * 2.1);
        } else if (weapon === 'motorcycle' || weapon === 'tank' || weapon === 'skateboard') {
          // Smooth drive-by glide across the district!
          meshGroup.position.set(
            x - 1.25 + move * 2.4,
            y - 0.08 + Math.sin(p * Math.PI) * 0.18,
            2.15 - move * 0.65
          );
          meshGroup.rotation.set(0.18, Math.PI * 0.35, -0.08 + Math.sin(p * Math.PI) * 0.12);
        } else if (weapon === 'bo_staff' || weapon === 'nunchaku' || weapon === 'shuriken') {
          // Smooth decelerating 3D spin
          const spinSpeed = 12 * (1 - p * 0.55);
          meshGroup.position.set(x, y + 0.18 * (1 - move), 2.4 - move * 1.0);
          meshGroup.rotation.z -= dt * spinSpeed;
          meshGroup.rotation.x = 0.45;
          meshGroup.rotation.y += dt * 3.5;
        } else if (weapon === 'sai' || weapon === 'kunai' || weapon === 'spear' || weapon === 'bow' || weapon === 'bomb') {
          // Clean smooth flight forward into target
          meshGroup.position.set(x, y - 0.45 * (1 - move), 3.4 - move * 2.0);
          meshGroup.rotation.set(0.55 * (1 - move) + 0.18, move * Math.PI * 1.5, 0);
        } else {
          // Floating hover & gentle 3D showcase rotation (Robots, Pizza, Mutagen, Crystal, Crown, Trophy, Skull, Flame, Spider)
          meshGroup.position.set(x, y + Math.sin(p * Math.PI) * 0.32, 2.35 - move * 0.9);
          meshGroup.rotation.y += dt * 4.5;
          meshGroup.rotation.x = 0.22 * Math.cos(p * Math.PI);
          meshGroup.rotation.z = 0.12 * Math.sin(p * Math.PI * 2);
        }

        const scalePulse = baseScale * (0.78 + easeOutCubic(Math.min(1, p / 0.28)) * 0.28);
        meshGroup.scale.setScalar(scalePulse);
      },
      dispose: () => {
        scene.remove(meshGroup);
        disposeGroup3D(meshGroup);
      },
    });
  };

  useImperativeHandle(ref, () => ({
    playCardAbility(locIndex, card) {
      const [x, y] = locToWorld(locIndex);
      const { weapon, color } = resolveCharacterWeapon(card);
      const tier = getRarityTier(card.rarity);
      spawnSilkyCharacterShow(x, y, weapon, color, tier);
    },

    impact(locIndex, colorHex = '#4ade80', intensity = 'md') {
      const [x, y] = locToWorld(locIndex);
      const scale = intensity === 'lg' ? 2.8 : intensity === 'md' ? 2.1 : 1.5;
      const count = intensity === 'lg' ? 38 : intensity === 'md' ? 24 : 16;
      spawnSoftHalo(x, y, colorHex, scale * 1.15, 0.85);
      spawnRipple(x, y, colorHex, scale, 0.82, 0.38);
      spawnBokehEmbers(x, y, colorHex, count, intensity === 'lg' ? 2.8 : 1.9, 1.0, 0.24);
    },

    beam(locIndex, colorHex = '#38bdf8') {
      const [x, y] = locToWorld(locIndex);
      spawnPillar(x, y, colorHex, 0.85);
      spawnSoftHalo(x, y, colorHex, 2.4, 0.9);
      spawnRipple(x, y, colorHex, 2.2, 0.85, 0.5);
    },

    kawabanga() {
      spawnSoftHalo(0, 0.1, '#22c55e', 6.2, 1.2);
      spawnRipple(0, 0.1, '#4ade80', 5.8, 1.15, 0.18);
      spawnRipple(0, 0.1, '#fde047', 4.4, 0.95, -0.18);
      spawnBokehEmbers(0, 0.1, '#4ade80', 55, 3.6, 1.35, 0.3);
      spawnBokehEmbers(0, 0.1, '#fde047', 30, 3.0, 1.25, 0.25);
    },

    revealDistrict(locIndex, colorHex = '#38bdf8') {
      const [x, y] = locToWorld(locIndex);
      spawnSoftHalo(x, y + 0.12, colorHex, 2.5, 0.95);
      spawnRipple(x, y + 0.12, colorHex, 2.4, 0.9, 0.25);
      spawnBokehEmbers(x, y + 0.12, colorHex, 22, 1.8, 1.0, 0.22);
    },

    victory() {
      const palette = ['#22c55e', '#facc15', '#38bdf8', '#c084fc'];
      palette.forEach((col, i) => {
        window.setTimeout(() => {
          const rx = (Math.random() - 0.5) * 3.8;
          const ry = (Math.random() - 0.2) * 2.1;
          spawnSoftHalo(rx, ry, col, 3.2, 1.1);
          spawnRipple(rx, ry, col, 3.0, 1.0, 0.22);
          spawnBokehEmbers(rx, ry, col, 42, 3.2, 1.35, 0.28);
        }, i * 260);
      });
    },
  }));

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Preload all 13 real artist-made .glb 3D models into GPU memory!
    preloadWeaponModels();

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // Soft studio 3-point lighting for silky metallic highlights
    scene.add(new THREE.AmbientLight(0xffffff, 1.45));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
    keyLight.position.set(4, 6, 8);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(0x4ade80, 2.6, 22);
    rimLight.position.set(-4, -2, 6);
    scene.add(rimLight);
    const coolFill = new THREE.PointLight(0x38bdf8, 1.8, 22);
    coolFill.position.set(4, -3, 5);
    scene.add(coolFill);

    const w = container.clientWidth || 660;
    const h = container.clientHeight || 660;

    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 40);
    camera.position.set(0, 0, 8.2);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const glowTex = createSoftGlowTexture();
    glowTexRef.current = glowTex;

    const handleResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 660;
      const nh = container.clientHeight || 660;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', handleResize);

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      const list = animsRef.current;
      if (list.length === 0) {
        renderer.clear();
        return;
      }

      for (let i = list.length - 1; i >= 0; i--) {
        const a = list[i];
        a.age += dt;
        const p = Math.min(1, a.age / a.duration);
        a.update(p, dt, elapsed);
        if (p >= 1) {
          a.dispose();
          list.splice(i, 1);
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      animsRef.current.forEach((a) => a.dispose());
      animsRef.current = [];
      glowTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className="battle-vfx-3d-layer" aria-hidden="true" />;
});

BattleVfx3D.displayName = 'BattleVfx3D';
