import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface PackOpener3DProps {
  mode: 'tin' | 'foil';
  coverImg: string;
  accentColor: string;
  cardCount: number;
  opening: boolean;
  onClickOpen: () => void;
}

function makeTinLidTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 384);
  grad.addColorStop(0, '#0284c7');
  grad.addColorStop(0.5, '#0ea5e9');
  grad.addColorStop(1, '#0369a1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 384);

  // Brushed metallic horizontal streaks
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  for (let y = 0; y < 384; y += 4) {
    ctx.fillRect(0, y, 512, 1);
  }

  ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, 476, 348);

  ctx.save();
  ctx.translate(256, 192);
  ctx.rotate(-0.06);
  ctx.font = '900 116px "Russo One", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#050811';
  ctx.strokeText('TMNT', 0, -14);
  const tGrad = ctx.createLinearGradient(0, -70, 0, 45);
  tGrad.addColorStop(0, '#bef264');
  tGrad.addColorStop(0.5, '#4ade80');
  tGrad.addColorStop(1, '#15803d');
  ctx.fillStyle = tGrad;
  ctx.fillText('TMNT', 0, -14);

  ctx.font = '900 30px "Russo One", sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#050811';
  ctx.strokeText('БОЕВАЯ ЧЕТВЁРКА 2003', 0, 68);
  ctx.fillStyle = '#fde047';
  ctx.fillText('БОЕВАЯ ЧЕТВЁРКА 2003', 0, 68);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTinFrontTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 360;
  const ctx = c.getContext('2d')!;

  // Clean cobalt metallic gradient with subtle brushed metal & NY skyline silhouette
  const grad = ctx.createLinearGradient(0, 0, 512, 360);
  grad.addColorStop(0, '#0369a1');
  grad.addColorStop(0.45, '#0ea5e9');
  grad.addColorStop(1, '#075985');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 360);

  // Subtle brushed metal lines
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  for (let y = 0; y < 360; y += 3) {
    ctx.fillRect(0, y, 512, 1);
  }

  // Stylized dark-blue NYC skyline silhouette along bottom
  ctx.fillStyle = 'rgba(7, 26, 56, 0.42)';
  const buildings = [
    [0, 210, 68, 150],
    [62, 165, 58, 195],
    [115, 230, 52, 130],
    [162, 145, 72, 215],
    [228, 195, 60, 165],
    [282, 155, 64, 205],
    [340, 215, 56, 145],
    [390, 170, 68, 190],
    [452, 200, 60, 160],
  ];
  for (const [bx, by, bw, bh] of buildings) {
    ctx.fillRect(bx, by, bw, bh);
  }

  // Diagonal comic speed-stripe accent
  ctx.fillStyle = 'rgba(125, 211, 252, 0.16)';
  ctx.beginPath();
  ctx.moveTo(0, 48);
  ctx.lineTo(512, 18);
  ctx.lineTo(512, 56);
  ctx.lineTo(0, 86);
  ctx.closePath();
  ctx.fill();

  // Clean metallic embossed emblem
  ctx.save();
  ctx.translate(256, 158);
  ctx.font = '900 44px "Russo One", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(5, 12, 28, 0.85)';
  ctx.strokeText('МЕГА-НАБОР', 0, -14);
  ctx.fillStyle = '#e0f2fe';
  ctx.fillText('МЕГА-НАБОР', 0, -14);

  ctx.font = '900 22px "Russo One", sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeText('10 РАЗНЫХ КАРТ', 0, 32);
  ctx.fillStyle = '#fde047';
  ctx.fillText('10 РАЗНЫХ КАРТ', 0, 32);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const PackOpener3D: React.FC<PackOpener3DProps> = ({
  mode,
  coverImg,
  accentColor,
  cardCount,
  opening,
  onClickOpen,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const openingRef = useRef(opening);
  openingRef.current = opening;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 520;
    const height = container.clientHeight || 340;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, mode === 'tin' ? 1.55 : 0.35, mode === 'tin' ? 6.2 : 5.4);
    camera.lookAt(0, 0.1, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Studio 3-point lighting
    const ambient = new THREE.AmbientLight(0xdbeafe, 0.9);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(new THREE.Color(accentColor), 2.3);
    rimLight.position.set(-5, 3, -3);
    scene.add(rimLight);

    const innerGlowLight = new THREE.PointLight(
      mode === 'tin' ? 0x38bdf8 : 0xfacc15,
      0,
      10
    );
    innerGlowLight.position.set(0, 0.4, 0.5);
    scene.add(innerGlowLight);

    const loader = new THREE.TextureLoader();
    const coverTex = loader.load(coverImg);
    coverTex.colorSpace = THREE.SRGBColorSpace;
    const cardBackTex = loader.load('/packs/card_back.jpg');
    cardBackTex.colorSpace = THREE.SRGBColorSpace;
    const tinFrontPhotoTex = loader.load('/packs/tin_front.jpg');
    tinFrontPhotoTex.colorSpace = THREE.SRGBColorSpace;
    const tinBackPhotoTex = loader.load('/packs/tin_back.jpg');
    tinBackPhotoTex.colorSpace = THREE.SRGBColorSpace;
    const tinSidePhotoTex = loader.load('/packs/tin_side.jpg');
    tinSidePhotoTex.colorSpace = THREE.SRGBColorSpace;

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    let lidPivot: THREE.Group | null = null;
    let tearPivot: THREE.Group | null = null;
    let tearSpark: THREE.Mesh | null = null;
    const risingCards: THREE.Mesh[] = [];

    const cardGeo = new THREE.BoxGeometry(1.15, 1.58, 0.03);
    const cardEdgeMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      metalness: 0.6,
      roughness: 0.3,
    });
    const cardFaceMat = new THREE.MeshStandardMaterial({
      map: cardBackTex,
      metalness: 0.18,
      roughness: 0.35,
    });
    const cardMats = [
      cardEdgeMat,
      cardEdgeMat,
      cardEdgeMat,
      cardEdgeMat,
      cardFaceMat,
      cardFaceMat,
    ];

    const visibleStackCount = Math.min(cardCount, 7);
    for (let i = 0; i < visibleStackCount; i++) {
      const m = new THREE.Mesh(cardGeo, cardMats);
      m.position.set(0, -0.15, -0.18 + i * 0.045);
      m.visible = false;
      rootGroup.add(m);
      risingCards.push(m);
    }

    const lidTopTex = mode === 'tin' ? makeTinLidTexture() : null;

    if (mode === 'tin') {
      // === EXACT 3D REPLICA OF THE REAL TMNT 2003 COLLECTOR'S METAL TIN BOX ===
      const metalBlue = new THREE.MeshStandardMaterial({
        color: 0x1d78d8,
        metalness: 0.65,
        roughness: 0.26,
      });
      const chromeSteel = new THREE.MeshStandardMaterial({
        color: 0xd8e0ea,
        metalness: 0.94,
        roughness: 0.2,
      });
      const frontTurtlesMat = new THREE.MeshStandardMaterial({
        map: tinFrontPhotoTex,
        metalness: 0.32,
        roughness: 0.28,
      });
      const backShredderMat = new THREE.MeshStandardMaterial({
        map: tinBackPhotoTex,
        metalness: 0.32,
        roughness: 0.28,
      });
      const sideLogoMat = new THREE.MeshStandardMaterial({
        map: tinSidePhotoTex,
        metalness: 0.35,
        roughness: 0.28,
      });
      const lidTopMat = new THREE.MeshStandardMaterial({
        map: lidTopTex!,
        metalness: 0.48,
        roughness: 0.24,
      });

      const baseGroup = new THREE.Group();
      const bw = 2.65, bh = 1.92, bd = 1.72, wall = 0.08;

      // Bottom plate (chrome inside, metallic blue outside)
      const bottom = new THREE.Mesh(
        new THREE.BoxGeometry(bw, wall, bd),
        [metalBlue, metalBlue, chromeSteel, chromeSteel, metalBlue, metalBlue]
      );
      bottom.position.y = -bh / 2;
      baseGroup.add(bottom);

      // Front wall: 4 Turtles outside, bare chrome steel inside
      const frontWall = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, wall),
        [metalBlue, metalBlue, chromeSteel, metalBlue, frontTurtlesMat, chromeSteel]
      );
      frontWall.position.z = bd / 2;
      baseGroup.add(frontWall);

      // Back wall: Shredder & Foot Elite outside, bare chrome steel inside
      const backWall = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, wall),
        [metalBlue, metalBlue, chromeSteel, metalBlue, chromeSteel, backShredderMat]
      );
      backWall.position.z = -bd / 2;
      baseGroup.add(backWall);

      // Left & Right side walls: TMNT logo outside, bare chrome steel inside
      const leftWall = new THREE.Mesh(
        new THREE.BoxGeometry(wall, bh, bd),
        [chromeSteel, sideLogoMat, chromeSteel, metalBlue, metalBlue, metalBlue]
      );
      leftWall.position.x = -bw / 2;
      baseGroup.add(leftWall);

      const rightWall = new THREE.Mesh(
        new THREE.BoxGeometry(wall, bh, bd),
        [sideLogoMat, chromeSteel, chromeSteel, metalBlue, metalBlue, metalBlue]
      );
      rightWall.position.x = bw / 2;
      baseGroup.add(rightWall);

      // Rolled silver rim beads (top & bottom of real tin)
      const rimTop = new THREE.Mesh(
        new THREE.BoxGeometry(bw + 0.08, 0.07, bd + 0.08),
        chromeSteel
      );
      rimTop.position.y = bh / 2;
      baseGroup.add(rimTop);

      const rimBottom = new THREE.Mesh(
        new THREE.BoxGeometry(bw + 0.06, 0.07, bd + 0.06),
        chromeSteel
      );
      rimBottom.position.y = -bh / 2 - 0.02;
      baseGroup.add(rimBottom);

      // 2 Real Metal Cylindrical Hinges on the back rim (exact match to real tin!)
      const hingeGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.34, 12);
      hingeGeo.rotateZ(Math.PI / 2);
      const hingeLeft = new THREE.Mesh(hingeGeo, chromeSteel);
      hingeLeft.position.set(-0.78, bh / 2 + 0.03, -bd / 2 - 0.04);
      const hingeRight = new THREE.Mesh(hingeGeo, chromeSteel);
      hingeRight.position.set(0.78, bh / 2 + 0.03, -bd / 2 - 0.04);
      baseGroup.add(hingeLeft, hingeRight);

      rootGroup.add(baseGroup);

      // Hinged 3D Metallic Lid (hollow tray with shiny chrome underside, pivoted on the 2 back hinges!)
      lidPivot = new THREE.Group();
      lidPivot.position.set(0, bh / 2 + 0.03, -bd / 2);

      const lidMesh = new THREE.Mesh(
        new THREE.BoxGeometry(bw + 0.12, 0.38, bd + 0.12),
        [metalBlue, metalBlue, lidTopMat, chromeSteel, metalBlue, metalBlue]
      );
      lidMesh.position.set(0, 0.19, bd / 2);
      lidPivot.add(lidMesh);

      rootGroup.add(lidPivot);
      rootGroup.rotation.set(0.22, -0.42, 0);
    } else {
      // === REAL 3D FOIL BOOSTER PACK WITH SMOOTH LEFT-TO-RIGHT PEEL TEAR ===
      const foilBodyGeo = new THREE.BoxGeometry(2.15, 2.75, 0.22);
      const foilSideMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(accentColor),
        metalness: 0.78,
        roughness: 0.22,
      });
      const foilFrontMat = new THREE.MeshStandardMaterial({
        map: coverTex,
        metalness: 0.35,
        roughness: 0.28,
      });
      const foilBackMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.75,
        roughness: 0.25,
      });

      const bodyMesh = new THREE.Mesh(foilBodyGeo, [
        foilSideMat,
        foilSideMat,
        foilSideMat,
        foilSideMat,
        foilFrontMat,
        foilBackMat,
      ]);
      bodyMesh.position.y = -0.18;
      rootGroup.add(bodyMesh);

      const crimpMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.92,
        roughness: 0.18,
      });
      const bottomCrimp = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.22, 0.12),
        crimpMat
      );
      bottomCrimp.position.y = -1.64;
      rootGroup.add(bottomCrimp);

      // Pivot on the RIGHT corner so the left side peels up smoothly first, then glides away!
      tearPivot = new THREE.Group();
      tearPivot.position.set(1.1, 1.2, 0);

      const topCrimp = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.28, 0.14),
        crimpMat
      );
      topCrimp.position.set(-1.1, 0.14, 0);

      const tearAccent = new THREE.Mesh(
        new THREE.BoxGeometry(2.22, 0.055, 0.17),
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0xfacc15,
          emissiveIntensity: 0.7,
        })
      );
      tearAccent.position.set(-1.1, 0, 0);
      tearPivot.add(topCrimp, tearAccent);
      rootGroup.add(tearPivot);

      // Glowing spark bead that zips across the tear seam left -> right
      tearSpark = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      tearSpark.position.set(-1.1, 1.2, 0.16);
      tearSpark.visible = false;
      rootGroup.add(tearSpark);
    }

    // 3D WebGL Particle Spark Cloud
    const pCount = 96;
    const pPositions = new Float32Array(pCount * 3);
    const pVelocities: Array<[number, number, number]> = [];
    for (let i = 0; i < pCount; i++) {
      pPositions[i * 3] = 0;
      pPositions[i * 3 + 1] = 0.6;
      pPositions[i * 3 + 2] = 0;
      const theta = Math.random() * Math.PI * 2;
      const spd = 0.04 + Math.random() * 0.12;
      pVelocities.push([
        Math.cos(theta) * spd,
        0.05 + Math.random() * 0.14,
        Math.sin(theta) * spd,
      ]);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: mode === 'tin' ? 0x38bdf8 : 0xfde047,
      size: 0.15,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    let mouseX = 0;
    let mouseY = 0;
    const onPointerMove = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouseX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    };
    renderer.domElement.addEventListener('mousemove', onPointerMove);

    let rafId = 0;
    let openElapsed = 0;
    const clock = new THREE.Clock();

    const smoothstep = (x: number) => x * x * (3 - 2 * x);

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;

      if (!openingRef.current) {
        const baseRotY = mode === 'tin' ? -0.45 : 0;
        const baseRotX = mode === 'tin' ? 0.16 : 0;
        const targetY = baseRotY + mouseX * 0.45 + Math.sin(t * 1.4) * 0.12;
        const targetX = baseRotX + mouseY * 0.25 + Math.cos(t * 1.1) * 0.05;
        rootGroup.rotation.y += (targetY - rootGroup.rotation.y) * 0.08;
        rootGroup.rotation.x += (targetX - rootGroup.rotation.x) * 0.08;
        rootGroup.position.y = Math.sin(t * 2.0) * 0.08;
      } else {
        openElapsed += dt;

        if (mode === 'tin') {
          if (openElapsed < 0.22) {
            rootGroup.rotation.z = Math.sin(openElapsed * 62) * 0.06;
            innerGlowLight.intensity = openElapsed * 20;
          } else {
            const p = Math.min(1, (openElapsed - 0.22) / 0.68);
            const ease = smoothstep(p);
            rootGroup.rotation.z *= 0.85;
            innerGlowLight.intensity = 10 * (1 - p * 0.35);

            if (lidPivot) {
              // Authentic hinged lid swing: stays attached to the 2 back hinges and opens 130°!
              lidPivot.rotation.x = -ease * 2.28;
            }

            risingCards.forEach((c, idx) => {
              c.visible = true;
              const spread = (idx - (risingCards.length - 1) / 2) * 0.42;
              c.position.y = -0.1 + ease * (2.25 + (idx % 2) * 0.22);
              c.position.x = spread * ease;
              c.position.z = 0.1 + ease * 0.7;
              c.rotation.z = -spread * 0.32 * ease;
            });

            pMat.opacity = Math.max(0, 1 - p * 0.85);
            const posAttr = pGeo.getAttribute('position') as THREE.BufferAttribute;
            for (let i = 0; i < pCount; i++) {
              const [vx, vy, vz] = pVelocities[i];
              posAttr.setXYZ(i, posAttr.getX(i) + vx, posAttr.getY(i) + vy, posAttr.getZ(i) + vz);
            }
            posAttr.needsUpdate = true;
          }
        } else {
          // SMOOTH 2-STAGE FOIL PEEL TEAR (0..0.42s peel left->right, 0.42..0.95s glide off & deal cards)
          if (openElapsed < 0.44) {
            const peel = smoothstep(openElapsed / 0.44);
            innerGlowLight.intensity = peel * 8;
            if (tearSpark) {
              tearSpark.visible = true;
              tearSpark.position.x = -1.1 + peel * 2.2;
              tearSpark.position.y = 1.2 + Math.sin(peel * Math.PI) * 0.15;
            }
            if (tearPivot) {
              // Smoothly peels upward from the left edge while hinging at right!
              tearPivot.rotation.z = -peel * 0.55;
              tearPivot.rotation.x = -peel * 0.35;
              tearPivot.position.y = 1.2 + peel * 0.18;
            }
          } else {
            if (tearSpark) tearSpark.visible = false;
            const p = Math.min(1, (openElapsed - 0.44) / 0.5);
            const ease = smoothstep(p);
            innerGlowLight.intensity = 9 * (1 - p * 0.4);

            if (tearPivot) {
              tearPivot.position.x = 1.1 + ease * 2.8;
              tearPivot.position.y = 1.38 + ease * 1.1;
              tearPivot.rotation.z = -0.55 - ease * 0.95;
              tearPivot.rotation.x = -0.35 - ease * 0.6;
            }

            risingCards.forEach((c, idx) => {
              c.visible = true;
              const spread = (idx - (risingCards.length - 1) / 2) * 0.44;
              c.position.y = -0.05 + ease * (2.15 + (idx % 2) * 0.2);
              c.position.x = spread * ease;
              c.position.z = 0.1 + ease * 0.65;
              c.rotation.z = -spread * 0.32 * ease;
            });

            pMat.opacity = Math.max(0, 1 - p * 0.85);
            const posAttr = pGeo.getAttribute('position') as THREE.BufferAttribute;
            for (let i = 0; i < pCount; i++) {
              const [vx, vy, vz] = pVelocities[i];
              posAttr.setXYZ(i, posAttr.getX(i) + vx, posAttr.getY(i) + vy, posAttr.getZ(i) + vz);
            }
            posAttr.needsUpdate = true;
          }
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('mousemove', onPointerMove);
      renderer.dispose();
      pGeo.dispose();
      pMat.dispose();
      cardGeo.dispose();
      coverTex.dispose();
      cardBackTex.dispose();
      tinFrontPhotoTex.dispose();
      tinBackPhotoTex.dispose();
      tinSidePhotoTex.dispose();
      lidTopTex?.dispose();
    };
  }, [mode, coverImg, accentColor, cardCount]);

  return (
    <div
      className="webgl-opener-stage"
      ref={mountRef}
      onClick={onClickOpen}
      title="Двигай мышкой, чтобы крутить в 3D — кликни, чтобы открыть!"
    />
  );
};
