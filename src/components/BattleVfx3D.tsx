import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { getRarityTier } from '../game/factions';
import { CardDef } from '../game/types';
import {
  CharacterWeaponKind,
  createWeaponMesh3D,
  disposeGroup3D,
  resolveCharacterWeapon,
} from './weapons3d';

export type AbilityVfxKind =
  | 'slash'
  | 'shield'
  | 'vortex'
  | 'cyber'
  | 'siphon'
  | 'fury'
  | 'leader'
  | 'mutagen'
  | 'shuriken'
  | 'slam';

export interface BattleVfxHandle {
  /** Plays the signature 3D animation tailored to a specific TMNT card's ability & weapon! */
  playCardAbility: (locIndex: number, card: CardDef) => void;
  /** 3D expanding GLSL shockwave ring + spark burst */
  impact: (locIndex: number, colorHex?: string, intensity?: 'sm' | 'md' | 'lg') => void;
  /** 3D vertical energy beam + sparks */
  beam: (locIndex: number, colorHex?: string) => void;
  /** Full-board 3D Mutagen Surge ("КАВАБАНГА!") */
  kawabanga: () => void;
  /** District reveal 3D portal ring */
  revealDistrict: (locIndex: number, colorHex?: string) => void;
  /** Victory 3D fireworks */
  victory: () => void;
}

interface ActiveAnim {
  age: number;
  duration: number;
  update: (p: number, dt: number, elapsed: number) => void;
  dispose: () => void;
}

const SHOCKWAVE_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHOCKWAVE_FRAG = `
  uniform vec3 uColor;
  uniform float uProgress;
  varying vec2 vUv;

  void main() {
    float dist = length(vUv - vec2(0.5)) * 2.0;
    float ring = smoothstep(0.62, 0.86, dist) * (1.0 - smoothstep(0.88, 1.0, dist));
    float core = smoothstep(0.76, 0.86, dist) * (1.0 - smoothstep(0.86, 0.94, dist));
    float fade = pow(1.0 - uProgress, 1.35);
    vec3 col = uColor * ring * 1.65 + vec3(1.0) * core * 1.1;
    float alpha = clamp((ring * 0.9 + core * 0.8) * fade, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`;

const BEAM_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BEAM_FRAG = `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uProgress;
  varying vec2 vUv;

  void main() {
    float edge = 1.0 - abs(vUv.x - 0.5) * 2.0;
    float core = pow(clamp(edge, 0.0, 1.0), 2.2);
    float wave = 0.65 + 0.35 * sin(vUv.y * 22.0 - uTime * 28.0);
    float fade = sin(uProgress * 3.14159265);
    vec3 col = uColor * core * wave * 1.9 + vec3(1.0) * pow(core, 5.0) * 1.2;
    float alpha = clamp(core * wave * fade * 0.95, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`;

function createSparkTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.22)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** Maps every Faction to its signature 3D WebGL play animation & color */
export function resolveCardVfxProfile(card: CardDef): { kind: AbilityVfxKind; color: string } {
  if (card.isSkill || card.faction === 'Бонус') {
    return { kind: 'shuriken', color: '#facc15' };
  }
  switch (card.faction) {
    case 'Герой':
      return { kind: 'slash', color: '#22c55e' };
    case 'Злодей':
      return { kind: 'fury', color: '#ef4444' };
    case 'Существо':
      return { kind: 'siphon', color: '#14b8a6' };
    case 'Робот':
      return { kind: 'cyber', color: '#0ea5e9' };
    case 'Пурпурные драконы':
      return { kind: 'vortex', color: '#a855f7' };
    default:
      return { kind: 'slam', color: '#4ade80' };
  }
}

export const BattleVfx3D = forwardRef<BattleVfxHandle>((_, ref) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const sparkTexRef = useRef<THREE.CanvasTexture | null>(null);
  const animsRef = useRef<ActiveAnim[]>([]);

  const locToWorld = (locIndex: number): [number, number] => {
    if (locIndex === 0) return [-2.15, 0.2];
    if (locIndex === 1) return [0.0, 0.2];
    if (locIndex === 2) return [2.15, 0.2];
    return [0.0, 0.15];
  };

  // 1. GLSL Shockwave Ring
  const spawnShockwave = (
    x: number,
    y: number,
    colorHex: string,
    maxScale = 2.4,
    duration = 0.58,
    tiltX = 0.35
  ) => {
    const scene = sceneRef.current;
    if (!scene) return;
    const geo = new THREE.PlaneGeometry(1.4, 1.4);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uProgress: { value: 0 },
      },
      vertexShader: SHOCKWAVE_VERT,
      fragmentShader: SHOCKWAVE_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, 0.45);
    mesh.rotation.x = tiltX;
    mesh.scale.setScalar(0.15);
    scene.add(mesh);

    animsRef.current.push({
      age: 0,
      duration,
      update: (p) => {
        const eased = 1 - Math.pow(1 - p, 2.4);
        mesh.scale.setScalar(0.15 + eased * maxScale);
        mat.uniforms.uProgress.value = p;
      },
      dispose: () => {
        scene.remove(mesh);
        geo.dispose();
        mat.dispose();
      },
    });
  };

  // 2. GLSL Energy Beam Cylinder
  const spawnBeam = (x: number, y: number, colorHex: string, duration = 0.55) => {
    const scene = sceneRef.current;
    if (!scene) return;
    const geo = new THREE.CylinderGeometry(0.24, 0.34, 4.8, 16, 1, true);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uTime: { value: 0 },
        uProgress: { value: 0 },
      },
      vertexShader: BEAM_VERT,
      fragmentShader: BEAM_FRAG,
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
        mesh.rotation.y += dt * 4.5;
      },
      dispose: () => {
        scene.remove(mesh);
        geo.dispose();
        mat.dispose();
      },
    });
  };

  // 3. 3D Spark Particle Burst
  const spawnBurst = (
    x: number,
    y: number,
    colorHex: string,
    count = 42,
    speed = 3.2,
    duration = 0.82,
    gravity = 2.6,
    size = 0.24
  ) => {
    const scene = sceneRef.current;
    const tex = sparkTexRef.current;
    if (!scene || !tex) return;

    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = x + (Math.random() - 0.5) * 0.22;
      positions[i * 3 + 1] = y + (Math.random() - 0.5) * 0.22;
      positions[i * 3 + 2] = 0.55 + (Math.random() - 0.5) * 0.3;

      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.25) * Math.PI * 0.7;
      const spd = speed * (0.45 + Math.random() * 0.85);
      velocities[i * 3] = Math.cos(theta) * Math.cos(phi) * spd;
      velocities[i * 3 + 1] = Math.sin(theta) * Math.cos(phi) * spd + 0.55;
      velocities[i * 3 + 2] = Math.sin(phi) * spd * 0.9;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: new THREE.Color(colorHex),
      map: tex,
      size,
      transparent: true,
      opacity: 1,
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
          velocities[j * 3 + 1] -= gravity * dt;
          velocities[j * 3] *= 0.975;
          velocities[j * 3 + 2] *= 0.975;
          arr[j * 3] += velocities[j * 3] * dt;
          arr[j * 3 + 1] += velocities[j * 3 + 1] * dt;
          arr[j * 3 + 2] += velocities[j * 3 + 2] * dt;
        }
        posAttr.needsUpdate = true;
        mat.opacity = Math.max(0, 1 - Math.pow(p, 1.5));
      },
      dispose: () => {
        scene.remove(points);
        geo.dispose();
        mat.dispose();
      },
    });
  };

  // 4. 3D Crossed Katana / Sai X-Slash Arcs (Execute, Ambush, Duel, Katana Skills)
  const spawnSlash3D = (x: number, y: number, colorHex: string) => {
    const scene = sceneRef.current;
    if (!scene) return;
    const group = new THREE.Group();
    group.position.set(x, y, 0.75);

    const mat1 = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const matCore = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const arcGeo1 = new THREE.TorusGeometry(0.95, 0.085, 8, 28, Math.PI * 0.95);
    const arcGeo2 = new THREE.TorusGeometry(0.95, 0.032, 8, 28, Math.PI * 0.95);

    const slashA = new THREE.Group();
    slashA.add(new THREE.Mesh(arcGeo1, mat1), new THREE.Mesh(arcGeo2, matCore));
    slashA.rotation.set(0.35, 0.25, -Math.PI * 0.75);

    const slashB = new THREE.Group();
    slashB.add(new THREE.Mesh(arcGeo1, mat1), new THREE.Mesh(arcGeo2, matCore));
    slashB.rotation.set(-0.35, -0.25, Math.PI * 0.25);

    group.add(slashA, slashB);
    scene.add(group);

    spawnBurst(x, y, colorHex, 36, 4.2, 0.65, 1.6, 0.22);

    animsRef.current.push({
      age: 0,
      duration: 0.52,
      update: (p) => {
        const sweep = 1 - Math.pow(1 - p, 3);
        slashA.rotation.z = -Math.PI * 0.95 + sweep * Math.PI * 1.15;
        slashB.rotation.z = Math.PI * 0.45 - sweep * Math.PI * 1.15;
        const sc = 0.65 + sweep * 0.85;
        group.scale.setScalar(sc);
        const fade = p < 0.2 ? p / 0.2 : Math.max(0, 1 - (p - 0.2) / 0.8);
        mat1.opacity = fade;
        matCore.opacity = fade * 0.95;
      },
      dispose: () => {
        scene.remove(group);
        arcGeo1.dispose();
        arcGeo2.dispose();
        mat1.dispose();
        matCore.dispose();
      },
    });
  };

  // 5. 3D Rotating Energy Shield Dome (Armor, Ongoing)
  const spawnShield3D = (x: number, y: number, colorHex: string) => {
    const scene = sceneRef.current;
    if (!scene) return;
    const geo = new THREE.IcosahedronGeometry(0.95, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      wireframe: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const group = new THREE.Group();
    group.position.set(x, y, 0.6);
    group.add(new THREE.Mesh(geo, wireMat), new THREE.Mesh(geo, innerMat));
    scene.add(group);

    spawnShockwave(x, y, colorHex, 2.0, 0.62, 0.15);

    animsRef.current.push({
      age: 0,
      duration: 0.85,
      update: (p, dt) => {
        group.rotation.y += dt * 2.8;
        group.rotation.x += dt * 1.4;
        const sc = p < 0.25 ? 0.3 + (p / 0.25) * 0.85 : 1.15 + (p - 0.25) * 0.25;
        group.scale.setScalar(sc);
        const fade = p < 0.2 ? p / 0.2 : Math.max(0, 1 - (p - 0.2) / 0.8);
        wireMat.opacity = fade * 0.95;
        innerMat.opacity = fade * 0.24;
      },
      dispose: () => {
        scene.remove(group);
        geo.dispose();
        wireMat.dispose();
        innerMat.dispose();
      },
    });
  };

  // 6. 3D Dimensional Vortex Portal (Teleport, Summon)
  const spawnVortex3D = (x: number, y: number, colorHex: string) => {
    const scene = sceneRef.current;
    if (!scene) return;
    const group = new THREE.Group();
    group.position.set(x, y, 0.65);

    const g1 = new THREE.TorusGeometry(0.85, 0.06, 10, 32);
    const g2 = new THREE.TorusGeometry(0.55, 0.045, 10, 28);
    const m1 = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m2 = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const r1 = new THREE.Mesh(g1, m1);
    const r2 = new THREE.Mesh(g2, m2);
    group.add(r1, r2);
    scene.add(group);

    spawnBurst(x, y, colorHex, 44, 3.4, 0.78, 0.4, 0.22);

    animsRef.current.push({
      age: 0,
      duration: 0.78,
      update: (p, dt) => {
        r1.rotation.x += dt * 6.5;
        r1.rotation.y += dt * 4.5;
        r2.rotation.x -= dt * 8.0;
        r2.rotation.z += dt * 5.2;
        const sc = Math.sin(p * Math.PI) * 1.35;
        group.scale.setScalar(Math.max(0.05, sc));
        const fade = Math.sin(p * Math.PI);
        m1.opacity = fade * 0.95;
        m2.opacity = fade * 0.85;
      },
      dispose: () => {
        scene.remove(group);
        g1.dispose();
        g2.dispose();
        m1.dispose();
        m2.dispose();
      },
    });
  };

  // 7. 3D Cyber Hack Lightning + Wireframe Data Cubes (Hack, Robot, Cyber)
  const spawnCyber3D = (x: number, y: number, colorHex: string) => {
    const scene = sceneRef.current;
    if (!scene) return;
    const group = new THREE.Group();
    group.position.set(x, y, 0.65);

    const lineMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
    });
    const cubeGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    const cubeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      wireframe: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
    });

    const disposables: THREE.BufferGeometry[] = [cubeGeo];
    const cubes: THREE.Mesh[] = [];

    // 3 jagged vertical 3D lightning bolts
    for (let b = 0; b < 3; b++) {
      const pts: THREE.Vector3[] = [];
      const bx = (b - 1) * 0.42;
      for (let s = 0; s <= 7; s++) {
        pts.push(
          new THREE.Vector3(
            bx + (Math.random() - 0.5) * 0.34,
            -1.45 + (s / 7) * 2.9,
            (Math.random() - 0.5) * 0.4
          )
        );
      }
      const lGeo = new THREE.BufferGeometry().setFromPoints(pts);
      disposables.push(lGeo);
      group.add(new THREE.Line(lGeo, lineMat));
    }

    // 6 orbiting cyber data cubes
    for (let c = 0; c < 6; c++) {
      const mesh = new THREE.Mesh(cubeGeo, cubeMat);
      const ang = (c / 6) * Math.PI * 2;
      mesh.position.set(Math.cos(ang) * 0.85, (Math.random() - 0.5) * 1.4, Math.sin(ang) * 0.6);
      cubes.push(mesh);
      group.add(mesh);
    }

    scene.add(group);
    spawnBeam(x, y, colorHex, 0.48);

    animsRef.current.push({
      age: 0,
      duration: 0.72,
      update: (p, dt) => {
        group.rotation.y += dt * 3.2;
        cubes.forEach((cb, i) => {
          cb.rotation.x += dt * (4 + i);
          cb.rotation.z += dt * 3.5;
        });
        const flicker = p < 0.7 ? 0.7 + Math.random() * 0.3 : Math.max(0, 1 - (p - 0.7) / 0.3);
        lineMat.opacity = flicker;
        cubeMat.opacity = Math.max(0, 1 - p);
      },
      dispose: () => {
        scene.remove(group);
        disposables.forEach((g) => g.dispose());
        lineMat.dispose();
        cubeMat.dispose();
      },
    });
  };

  // 8. 3D Spinning Ninja Shuriken Flying In & Exploding (Skills, OnReveal)
  const spawnShuriken3D = (x: number, y: number, colorHex: string) => {
    const scene = sceneRef.current;
    if (!scene) return;

    // 4-point star shuriken shape extruded in 3D
    const shape = new THREE.Shape();
    const outer = 0.68;
    const inner = 0.2;
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i / 8) * Math.PI * 2;
      if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false });
    geo.center();

    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y - 1.6, 3.2);
    mesh.rotation.x = 0.55;
    scene.add(mesh);

    let burstFired = false;
    animsRef.current.push({
      age: 0,
      duration: 0.68,
      update: (p, dt) => {
        mesh.rotation.z -= dt * 22;
        if (p < 0.45) {
          const t = p / 0.45;
          const ease = 1 - Math.pow(1 - t, 2);
          mesh.position.set(x, y - 1.6 * (1 - ease), 3.2 * (1 - ease) + 0.65);
          mesh.scale.setScalar(0.8 + ease * 0.45);
        } else {
          if (!burstFired) {
            burstFired = true;
            spawnShockwave(x, y, colorHex, 2.3, 0.52, 0.3);
            spawnBurst(x, y, colorHex, 44, 3.8, 0.72, 2.0, 0.22);
          }
          const t = (p - 0.45) / 0.55;
          mesh.scale.setScalar(1.25 + t * 0.7);
          mat.opacity = Math.max(0, 1 - t);
        }
      },
      dispose: () => {
        scene.remove(mesh);
        geo.dispose();
        mat.dispose();
      },
    });
  };

  // 9. 3D Helix Energy Orbs (Siphon, Meditation / EndOfTurn)
  const spawnHelix3D = (x: number, y: number, colorHex: string) => {
    const scene = sceneRef.current;
    if (!scene) return;
    const group = new THREE.Group();
    group.position.set(x, y, 0.65);

    const orbGeo = new THREE.SphereGeometry(0.13, 12, 12);
    const orbMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const orbs: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(orbGeo, orbMat);
      orbs.push(m);
      group.add(m);
    }
    scene.add(group);
    spawnShockwave(x, y, colorHex, 1.9, 0.68, 0.45);

    animsRef.current.push({
      age: 0,
      duration: 0.85,
      update: (p) => {
        orbs.forEach((orb, i) => {
          const angle = p * Math.PI * 4.5 + (i / 6) * Math.PI * 2;
          const radius = 0.8 * (1 - p * 0.55);
          orb.position.set(
            Math.cos(angle) * radius,
            -1.0 + p * 2.2 + (i % 2) * 0.25,
            Math.sin(angle) * radius
          );
          orb.scale.setScalar(1.1 - p * 0.5);
        });
        orbMat.opacity = Math.sin(p * Math.PI);
      },
      dispose: () => {
        scene.remove(group);
        orbGeo.dispose();
        orbMat.dispose();
      },
    });
  };

  // 10. Real 3D Character Weapon / Prop Flight & Impact Choreography!
  const spawnCharacterWeapon3D = (
    x: number,
    y: number,
    weapon: CharacterWeaponKind,
    colorHex: string,
    tier: number
  ) => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (weapon === 'shuriken') {
      spawnShuriken3D(x, y, colorHex);
      return;
    }

    const meshGroup = createWeaponMesh3D(weapon, colorHex);
    const baseScale = 0.85 + tier * 0.12;
    meshGroup.position.set(x, y, 2.8);
    meshGroup.scale.setScalar(baseScale);
    scene.add(meshGroup);

    let impactFired = false;
    const duration = 0.92;

    animsRef.current.push({
      age: 0,
      duration,
      update: (p, dt) => {
        if (weapon === 'katana' || weapon === 'shredder_claws' || weapon === 'hockey_stick') {
          // Dramatic diagonal 3D slash sweep across the district!
          const t = Math.min(1, p / 0.55);
          const ease = 1 - Math.pow(1 - t, 3);
          meshGroup.position.set(
            x - 1.15 + ease * 2.15,
            y + 1.05 - ease * 1.65,
            2.6 - ease * 1.45
          );
          meshGroup.rotation.set(0.35, -0.4 + ease * 0.8, 0.95 - ease * 2.55);
        } else if (weapon === 'bo_staff' || weapon === 'nunchaku' || weapon === 'dragon_knuckles') {
          // Rapid helicopter spin plunging straight into the district!
          const t = Math.min(1, p / 0.5);
          const ease = 1 - Math.pow(1 - t, 2);
          meshGroup.position.set(x, y + 0.5 * (1 - ease), 3.4 - ease * 2.1);
          meshGroup.rotation.z -= dt * 20;
          meshGroup.rotation.x = 0.55;
          meshGroup.rotation.y += dt * 7;
        } else if (weapon === 'sai' || weapon === 'kunai') {
          // Thrown straight from camera into target!
          const t = Math.min(1, p / 0.42);
          const ease = 1 - Math.pow(1 - t, 2.5);
          meshGroup.position.set(x, y - 0.9 * (1 - ease), 4.4 - ease * 3.1);
          meshGroup.rotation.set(0.75 * (1 - ease) + 0.25, ease * Math.PI * 2, 0);
        } else if (weapon === 'pizza' || weapon === 'mutagen_canister') {
          // Playful 3D tumble into district!
          const t = Math.min(1, p / 0.55);
          const ease = 1 - Math.pow(1 - t, 2);
          meshGroup.position.set(x, y + Math.sin(t * Math.PI) * 0.75, 3.2 - ease * 1.8);
          meshGroup.rotation.x += dt * 9;
          meshGroup.rotation.y += dt * 11;
          meshGroup.rotation.z += dt * 6;
        } else {
          // Hover & orbit (Cyber Drone, Splinter Staff, Plasma Blaster)
          const t = Math.min(1, p / 0.5);
          const ease = 1 - Math.pow(1 - t, 2);
          meshGroup.position.set(x, y + 0.25, 3.2 - ease * 1.85);
          meshGroup.rotation.y += dt * 8.5;
          meshGroup.rotation.x = 0.28 * Math.sin(p * Math.PI * 2);
        }

        if (p >= 0.42 && !impactFired) {
          impactFired = true;
          spawnShockwave(x, y, colorHex, 2.2 + tier * 0.25, 0.55, 0.3);
          spawnBurst(x, y, colorHex, 36 + tier * 10, 3.6, 0.78, 2.0, 0.24);
        }

        // Smooth scale-out fade on the tail end
        if (p > 0.7) {
          const out = 1 - (p - 0.7) / 0.3;
          meshGroup.scale.setScalar(Math.max(0.01, baseScale * out));
        }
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
      const { kind, color } = resolveCardVfxProfile(card);
      const { weapon, color: weaponColor } = resolveCharacterWeapon(card);
      const tier = getRarityTier(card.rarity); // 1=О, 2=Р, 3=СР, 4=УР/СП
      const scaleBoost = 0.85 + tier * 0.22;

      // Always launch the character's bespoke 3D Weapon / Prop model!
      spawnCharacterWeapon3D(x, y, weapon, weaponColor, tier);

      switch (kind) {
        // ГЕРОЙ — Emerald Katana X-Slash + Brotherhood Energy Aura
        case 'slash':
          spawnSlash3D(x, y, color);
          spawnShockwave(x, y, color, 2.0 * scaleBoost, 0.56, 0.3);
          if (tier >= 3) {
            spawnBeam(x, y, tier === 4 ? '#facc15' : '#4ade80', 0.62);
            spawnBurst(x, y, '#fde047', 42, 4.0, 0.85, 1.8, 0.26);
          }
          break;

        // ЗЛОДЕЙ — Shredder Crimson Slash + Blazing Foot Clan Shockwaves
        case 'fury':
          spawnSlash3D(x, y, '#ef4444');
          spawnShockwave(x, y, '#ef4444', 2.2 * scaleBoost, 0.6, 0.35);
          spawnBurst(x, y, '#ef4444', 32 + tier * 12, 3.6 + tier * 0.4, 0.82, 1.8, 0.26);
          if (tier >= 3) {
            spawnShockwave(x, y, '#f97316', 1.8 * scaleBoost, 0.48, -0.25);
            spawnBeam(x, y, '#dc2626', 0.58);
          }
          break;

        // СУЩЕСТВО — Mutagen DNA Helix Orbs + Emerald/Teal Mutation Burst
        case 'siphon':
          spawnHelix3D(x, y, color);
          spawnBurst(x, y, '#2dd4bf', 28 + tier * 10, 3.0 + tier * 0.35, 0.85, 1.2, 0.24);
          if (tier >= 3) {
            spawnBeam(x, y, '#14b8a6', 0.62);
            spawnShockwave(x, y, '#4ade80', 2.6, 0.64, 0.2);
          }
          break;

        // РОБОТ — Cyber Lightning Bolts + Holographic Data Cubes (+ 3D Shield at СР/УР)
        case 'cyber':
          spawnCyber3D(x, y, color);
          if (tier >= 3) {
            spawnShield3D(x, y, '#38bdf8');
          }
          break;

        // ПУРПУРНЫЕ ДРАКОНЫ — Violet Dimensional Vortex Portal + Siphon Sparks
        case 'vortex':
          spawnVortex3D(x, y, color);
          if (tier >= 3) {
            spawnHelix3D(x, y, '#d946ef');
            spawnShockwave(x, y, '#c084fc', 2.5, 0.62, 0.25);
          }
          break;

        // БОНУС (ТАКТИЧЕСКИЙ ПРИЁМ) — Spinning 3D Golden Ninja Shuriken (+ Beam at СР/УР)
        case 'shuriken':
          spawnShuriken3D(x, y, color);
          if (tier >= 3) {
            spawnBeam(x, y, '#facc15', 0.6);
          }
          break;

        default:
          spawnShockwave(x, y, color, 2.2 * scaleBoost, 0.55, 0.4);
          spawnBurst(x, y, color, 34, 3.2, 0.72, 2.8, 0.24);
          break;
      }
    },

    impact(locIndex, colorHex = '#4ade80', intensity = 'md') {
      const [x, y] = locToWorld(locIndex);
      const scale = intensity === 'lg' ? 3.2 : intensity === 'md' ? 2.2 : 1.5;
      const count = intensity === 'lg' ? 68 : intensity === 'md' ? 40 : 24;
      spawnShockwave(x, y, colorHex, scale, 0.58, 0.38);
      if (intensity === 'lg') {
        spawnShockwave(x, y, '#ffffff', scale * 0.75, 0.42, -0.25);
      }
      spawnBurst(x, y, colorHex, count, intensity === 'lg' ? 4.4 : 3.0, 0.8, 2.5, 0.25);
    },

    beam(locIndex, colorHex = '#38bdf8') {
      const [x, y] = locToWorld(locIndex);
      spawnBeam(x, y, colorHex, 0.55);
      spawnShockwave(x, y, colorHex, 2.4, 0.55, 0.55);
      spawnBurst(x, y, colorHex, 48, 3.6, 0.78, 1.8, 0.22);
    },

    kawabanga() {
      spawnShockwave(0, 0.1, '#22c55e', 6.4, 0.85, 0.15);
      spawnShockwave(0, 0.1, '#facc15', 4.8, 0.65, -0.2);
      spawnBurst(0, 0.1, '#4ade80', 95, 5.4, 1.1, 2.2, 0.3);
      spawnBurst(0, 0.1, '#fde047', 45, 4.2, 0.95, 1.6, 0.24);
    },

    revealDistrict(locIndex, colorHex = '#38bdf8') {
      const [x, y] = locToWorld(locIndex);
      spawnShockwave(x, y + 0.15, colorHex, 2.5, 0.65, 0.2);
      spawnBurst(x, y + 0.15, colorHex, 34, 2.5, 0.75, 1.0, 0.2);
    },

    victory() {
      const palette = ['#22c55e', '#facc15', '#38bdf8', '#c084fc'];
      palette.forEach((col, i) => {
        window.setTimeout(() => {
          const rx = (Math.random() - 0.5) * 4.2;
          const ry = (Math.random() - 0.2) * 2.4;
          spawnShockwave(rx, ry, col, 3.4, 0.75, 0.2);
          spawnBurst(rx, ry, col, 65, 4.6, 1.2, 2.4, 0.28);
        }, i * 220);
      });
    },
  }));

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // 3D Studio Lighting so metallic katanas, sai, claws, canisters & pizza gleam in 3D!
    scene.add(new THREE.AmbientLight(0xffffff, 1.35));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(4, 6, 8);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(0x4ade80, 2.4, 20);
    rimLight.position.set(-4, -2, 6);
    scene.add(rimLight);

    const w = container.clientWidth || 660;
    const h = container.clientHeight || 660;

    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 40);
    camera.position.set(0, 0, 8.2);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const sparkTex = createSparkTexture();
    sparkTexRef.current = sparkTex;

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
      sparkTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className="battle-vfx-3d-layer" aria-hidden="true" />;
});

BattleVfx3D.displayName = 'BattleVfx3D';
