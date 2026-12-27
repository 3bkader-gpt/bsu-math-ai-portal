'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RotateCcw, AlertTriangle } from 'lucide-react';
import { getLabPalette, LabPalette, observeThemeChange } from './sceneTheme';

/**
 * Helper to create a crisp pill-shaped sprite label for 3D vectors & axes.
 */
export function makeTextSprite(
  text: string,
  color: string,
  palette: LabPalette,
  scale = 0.45
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const fontSize = 56;
  ctx.font = `800 ${fontSize}px system-ui, -apple-system, sans-serif`;
  const metrics = ctx.measureText(text);
  const padX = 28;
  const padY = 18;
  canvas.width = Math.max(88, Math.ceil(metrics.width + padX * 2));
  canvas.height = fontSize + padY * 2;

  // Background pill
  const r = canvas.height / 2;
  ctx.fillStyle = palette.labelBg;
  ctx.strokeStyle = palette.labelBorder;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(r, 4);
  ctx.lineTo(canvas.width - r, 4);
  ctx.quadraticCurveTo(canvas.width - 4, 4, canvas.width - 4, r);
  ctx.quadraticCurveTo(canvas.width - 4, canvas.height - 4, canvas.width - r, canvas.height - 4);
  ctx.lineTo(r, canvas.height - 4);
  ctx.quadraticCurveTo(4, canvas.height - 4, 4, r);
  ctx.quadraticCurveTo(4, 4, r, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Text
  ctx.font = `800 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  const aspect = canvas.width / canvas.height;
  sprite.scale.set(scale * aspect, scale, 1);
  sprite.renderOrder = 20;
  return sprite;
}

/**
 * Helper to create a clean cylindrical vector arrow with specular cone head.
 */
export function buildVectorArrow(
  origin: THREE.Vector3,
  direction: THREE.Vector3,
  colorHex: string,
  shaftRadius = 0.055,
  headLength = 0.34,
  headRadius = 0.135
): THREE.Group {
  const group = new THREE.Group();
  const len = direction.length();
  if (len < 1e-4) return group;

  const dir = direction.clone().normalize();
  const actualHeadLen = Math.min(headLength, len * 0.45);
  const shaftLen = Math.max(0.01, len - actualHeadLen);

  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    roughness: 0.32,
    metalness: 0.18,
  });

  const shaftGeo = new THREE.CylinderGeometry(shaftRadius, shaftRadius, shaftLen, 18);
  const shaft = new THREE.Mesh(shaftGeo, mat);
  shaft.position.y = shaftLen / 2;
  group.add(shaft);

  const headGeo = new THREE.ConeGeometry(headRadius, actualHeadLen, 24);
  const head = new THREE.Mesh(headGeo, mat);
  head.position.y = shaftLen + actualHeadLen / 2;
  group.add(head);

  group.position.copy(origin);
  const up = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion().setFromUnitVectors(up, dir);
  group.quaternion.copy(quat);
  return group;
}

/**
 * Converts right-handed mathematical coordinates (x right, y forward/in, z up)
 * to Three.js Y-up coordinates (x, z, -y).
 * Preserves the right-hand rule: i × j = (1,0,0) × (0,0,-1) = (0,1,0) = k.
 */
export function mathToThree(x: number, y: number, z: number): THREE.Vector3 {
  return new THREE.Vector3(x, z, -y);
}

/**
 * Recursively disposes geometries, materials, and textures in a Three.js group.
 */
export function disposeGroup(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh | THREE.Line | THREE.Sprite;
    if ('geometry' in mesh && mesh.geometry) {
      mesh.geometry.dispose();
    }
    if ('material' in mesh && mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if ('map' in m && m.map && typeof (m.map as THREE.Texture).dispose === 'function') {
          (m.map as THREE.Texture).dispose();
        }
        m.dispose();
      }
    }
  });
}

export interface LabSceneContext {
  scene: THREE.Scene;
  dynamicRoot: THREE.Group;
  palette: LabPalette;
}

export interface LabCanvasProps {
  cameraPosition?: [number, number, number];
  cameraTarget?: [number, number, number];
  hint?: string;
  heightClass?: string;
  rebuildKey?: string | number;
  onBuildScene: (ctx: LabSceneContext) => void;
  onFrame?: (dt: number, ctx: LabSceneContext) => void;
}

export default function LabCanvas({
  cameraPosition = [6.2, 4.6, 6.2],
  cameraTarget = [0, 0.4, 0],
  hint = 'اسحب للتدوير • قرّب بإصبعين أو العجلة',
  heightClass = 'h-[360px] sm:h-[440px] lg:h-[520px]',
  rebuildKey = 0,
  onBuildScene,
  onFrame,
}: LabCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const resetRef = useRef<(() => void) | null>(null);
  const rebuildDynamicRef = useRef<(() => void) | null>(null);
  const buildRef = useRef(onBuildScene);
  const frameRef = useRef(onFrame);
  const [webglError, setWebglError] = useState(false);

  buildRef.current = onBuildScene;
  frameRef.current = onFrame;

  const camPosKey = cameraPosition.join(',');
  const camTargetKey = cameraTarget.join(',');

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    const [cx, cy, cz] = cameraPosition;
    const [tx, ty, tz] = cameraTarget;
    camera.position.set(cx, cy, cz);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.6;
    controls.maxDistance = 22;
    controls.target.set(tx, ty, tz);
    controls.update();

    // 3-point studio lighting + hemisphere ambient fill
    const hemi = new THREE.HemisphereLight(0xfffdf8, 0x7c7468, 0.95);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff8ec, 1.35);
    key.position.set(8, 12, 7);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xbcd7f0, 0.55);
    rim.position.set(-7, 4, -8);
    scene.add(rim);

    const envRoot = new THREE.Group();
    const dynamicRoot = new THREE.Group();
    scene.add(envRoot);
    scene.add(dynamicRoot);

    const currentCtx: LabSceneContext = {
      scene,
      dynamicRoot,
      palette: getLabPalette(),
    };

    const rebuildEnvironment = () => {
      const palette = getLabPalette();
      currentCtx.palette = palette;
      scene.background = new THREE.Color(palette.canvasBg);
      scene.fog = new THREE.Fog(palette.canvasBg, 18, 34);

      disposeGroup(envRoot);
      envRoot.clear();

      // Subtle reference grid on ground plane (XZ represents mathematical XY? No, keep Y-up standard for camera clarity, label clearly)
      const grid = new THREE.GridHelper(10, 10, palette.gridMain, palette.gridSub);
      grid.position.y = 0;
      (grid.material as THREE.Material).transparent = true;
      (grid.material as THREE.Material).opacity = palette.isDark ? 0.55 : 0.65;
      envRoot.add(grid);

      // Rebuild right-handed math axes using mathToThree: x=(1,0,0), y=(0,0,-1), z=(0,1,0)
      const axisLen = 3.5;
      const xAxis = buildVectorArrow(new THREE.Vector3(0, 0, 0), mathToThree(axisLen, 0, 0), palette.axisX, 0.022, 0.2, 0.068);
      const yAxis = buildVectorArrow(new THREE.Vector3(0, 0, 0), mathToThree(0, axisLen, 0), palette.axisY, 0.022, 0.2, 0.068);
      const zAxis = buildVectorArrow(new THREE.Vector3(0, 0, 0), mathToThree(0, 0, axisLen), palette.axisZ, 0.022, 0.2, 0.068);
      envRoot.add(xAxis, yAxis, zAxis);

      const lblX = makeTextSprite('x', palette.axisX, palette, 0.4);
      lblX.position.copy(mathToThree(axisLen + 0.34, 0, 0));
      const lblY = makeTextSprite('y', palette.axisY, palette, 0.4);
      lblY.position.copy(mathToThree(0, axisLen + 0.34, 0));
      const lblZ = makeTextSprite('z', palette.axisZ, palette, 0.4);
      lblZ.position.copy(mathToThree(0, 0, axisLen + 0.34));
      envRoot.add(lblX, lblY, lblZ);

      // Negative hairline stubs for depth perception
      const lineMat = new THREE.LineBasicMaterial({
        color: palette.gridMain,
        transparent: true,
        opacity: 0.45,
      });
      const stubs: [THREE.Vector3, THREE.Vector3][] = [
        [mathToThree(-axisLen * 0.75, 0, 0), new THREE.Vector3(0, 0, 0)],
        [mathToThree(0, -axisLen * 0.75, 0), new THREE.Vector3(0, 0, 0)],
        [mathToThree(0, 0, -axisLen * 0.45), new THREE.Vector3(0, 0, 0)],
      ];
      for (const [a, b] of stubs) {
        const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
        envRoot.add(new THREE.Line(geo, lineMat));
      }

      // Origin sphere
      const origin = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 16, 16),
        new THREE.MeshStandardMaterial({ color: palette.text, roughness: 0.4 })
      );
      envRoot.add(origin);

      // Ask active lab to rebuild with fresh palette
      disposeGroup(dynamicRoot);
      dynamicRoot.clear();
      buildRef.current(currentCtx);
    };

    const rebuildDynamic = () => {
      disposeGroup(dynamicRoot);
      dynamicRoot.clear();
      buildRef.current(currentCtx);
    };
    rebuildDynamicRef.current = rebuildDynamic;

    const resize = () => {
      const w = host.clientWidth || 320;
      const h = host.clientHeight || 320;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };

    rebuildEnvironment();
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const stopThemeObs = observeThemeChange(rebuildEnvironment);

    resetRef.current = () => {
      camera.position.set(cx, cy, cz);
      controls.target.set(tx, ty, tz);
      controls.update();
    };

    // Context loss safety
    const onLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const onRestored = () => {
      setWebglError(false);
      rebuildEnvironment();
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    let rafId = 0;
    let lastTime = performance.now();
    const animate = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (frameRef.current) {
        frameRef.current(dt, currentCtx);
      }
      controls.update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      stopThemeObs();
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      controls.dispose();
      disposeGroup(envRoot);
      disposeGroup(dynamicRoot);
      rebuildDynamicRef.current = null;
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camPosKey, camTargetKey]);

  // Rebuild dynamic scene smoothly when sliders/params change without recreating WebGL context
  useEffect(() => {
    rebuildDynamicRef.current?.();
  }, [rebuildKey]);

  if (webglError) {
    return (
      <div
        className={`w-full ${heightClass} rounded-[14px] border flex flex-col items-center justify-center gap-2 p-6 text-center`}
        style={{
          backgroundColor: 'var(--bg-inset)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-secondary)',
        }}
      >
        <AlertTriangle className="w-7 h-7" style={{ color: 'var(--status-warn)' }} />
        <p className="text-sm font-bold">تعذّر تشغيل WebGL على هذا المتصفح</p>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          جرّب فتح الصفحة من Chrome أو Safari محدّث لعرض النموذج ثلاثي الأبعاد.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full ${heightClass} rounded-[14px] border overflow-hidden select-none`}
      style={{
        backgroundColor: 'var(--bg-inset)',
        borderColor: 'var(--border-strong)',
      }}
    >
      <div ref={hostRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top-left overlay: Reset camera button */}
      <button
        type="button"
        onClick={() => resetRef.current?.()}
        title="إعادة ضبط زاوية الكاميرا"
        aria-label="إعادة ضبط زاوية الكاميرا"
        className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-[8px] border text-xs font-bold backdrop-blur-md transition-opacity hover:opacity-90 cursor-pointer"
        style={{
          backgroundColor: 'var(--bg-surface-translucent)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-primary)',
        }}
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>إعادة الكاميرا</span>
      </button>

      {/* Bottom hint pill */}
      <div
        className="pointer-events-none absolute bottom-3 right-3 px-2.5 py-1 rounded-full border text-[11px] font-semibold backdrop-blur-md"
        style={{
          backgroundColor: 'var(--bg-surface-translucent)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        {hint}
      </div>
    </div>
  );
}
