'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Play, Pause } from 'lucide-react';
import LabCanvas, {
  LabSceneContext,
  buildVectorArrow,
  makeTextSprite,
  mathToThree,
} from '../LabCanvas';
import { renderKaTeXCached } from '@/components/MathRenderer';

type CurveId = 'helix' | 'trefoil' | 'lissajous';

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function evalCurve(id: CurveId, t: number, a: number, b: number): Vec3 {
  if (id === 'helix') {
    // Centered visually by constant z-shift (does not affect T, N, B, κ, τ)
    return { x: a * Math.cos(t), y: a * Math.sin(t), z: b * (t - Math.PI * 1.5) };
  }
  if (id === 'trefoil') {
    const s = 0.72 * (a / 1.8);
    return {
      x: s * (Math.sin(t) + 2 * Math.sin(2 * t)),
      y: s * (Math.cos(t) - 2 * Math.cos(2 * t)),
      z: s * (-Math.sin(3 * t)) * (b / 0.55) * 0.65,
    };
  }
  // 3D Lissajous curve
  return {
    x: a * Math.sin(2 * t + 0.5),
    y: a * Math.sin(3 * t),
    z: Math.max(0.6, b * 2.2) * Math.sin(t),
  };
}

function sub(p: Vec3, q: Vec3): Vec3 {
  return { x: p.x - q.x, y: p.y - q.y, z: p.z - q.z };
}

function cross(u: Vec3, v: Vec3): Vec3 {
  return {
    x: u.y * v.z - u.z * v.y,
    y: u.z * v.x - u.x * v.z,
    z: u.x * v.y - u.y * v.x,
  };
}

function dot(u: Vec3, v: Vec3): number {
  return u.x * v.x + u.y * v.y + u.z * v.z;
}

function norm(u: Vec3): number {
  return Math.sqrt(dot(u, u));
}

function scale(u: Vec3, s: number): Vec3 {
  return { x: u.x * s, y: u.y * s, z: u.z * s };
}

function normalize(u: Vec3): Vec3 {
  const n = norm(u);
  return n < 1e-8 ? { x: 0, y: 0, z: 0 } : scale(u, 1 / n);
}

interface FrenetData {
  p: Vec3;
  T: Vec3;
  N: Vec3;
  B: Vec3;
  kappa: number;
  tau: number;
  rho: number;
}

function computeFrenet(id: CurveId, t: number, a: number, b: number): FrenetData {
  const h = 1e-3;
  const p = evalCurve(id, t, a, b);
  const p1 = evalCurve(id, t + h, a, b);
  const m1 = evalCurve(id, t - h, a, b);
  const p2 = evalCurve(id, t + 2 * h, a, b);
  const m2 = evalCurve(id, t - 2 * h, a, b);

  // Central finite differences
  const r1: Vec3 = scale(sub(p1, m1), 1 / (2 * h));
  const r2: Vec3 = scale(
    { x: p1.x - 2 * p.x + m1.x, y: p1.y - 2 * p.y + m1.y, z: p1.z - 2 * p.z + m1.z },
    1 / (h * h)
  );
  const r3: Vec3 = scale(
    {
      x: p2.x - 2 * p1.x + 2 * m1.x - m2.x,
      y: p2.y - 2 * p1.y + 2 * m1.y - m2.y,
      z: p2.z - 2 * p1.z + 2 * m1.z - m2.z,
    },
    1 / (2 * h * h * h)
  );

  const c12 = cross(r1, r2);
  const v = norm(r1);
  const cNorm = norm(c12);
  const T = normalize(r1);
  const B = cNorm > 1e-6 ? normalize(c12) : { x: 0, y: 0, z: 1 };
  const N = normalize(cross(B, T));
  const kappa = v > 1e-6 ? cNorm / (v * v * v) : 0;
  const tau = cNorm > 1e-6 ? dot(c12, r3) / (cNorm * cNorm) : 0;
  const rho = kappa > 1e-4 ? 1 / kappa : Infinity;

  return { p, T, N, B, kappa, tau, rho };
}

const CURVE_META: Record<CurveId, { label: string; tMax: number; closed: boolean; formula: string }> = {
  helix: {
    label: 'حلزون دائري (Helix)',
    tMax: Math.PI * 3,
    closed: false,
    formula: '\\underliner(t) = (a\\cos t,\\; a\\sin t,\\; b t)',
  },
  trefoil: {
    label: 'عقدة ثلاثية (Trefoil)',
    tMax: Math.PI * 2,
    closed: true,
    formula: '\\underliner(t) = (\\sin t + 2\\sin 2t,\\; \\cos t - 2\\cos 2t,\\; -\\sin 3t)',
  },
  lissajous: {
    label: 'منحنى ليساجو (Lissajous)',
    tMax: Math.PI * 2,
    closed: true,
    formula: '\\underliner(t) = (a\\sin(2t+0.5),\\; a\\sin 3t,\\; c\\sin t)',
  },
};

function fmt(n: number): string {
  if (!Number.isFinite(n)) return '\\infty';
  return (Math.abs(n) < 0.005 ? 0 : n).toFixed(2);
}

export default function FrenetLab() {
  const [curveId, setCurveId] = useState<CurveId>('helix');
  const [tParam, setTParam] = useState(2.2);
  const [radius, setRadius] = useState(1.9);
  const [pitch, setPitch] = useState(0.55);
  const [playing, setPlaying] = useState(false);

  const meta = CURVE_META[curveId];
  const stateRef = useRef({ curveId, tParam, radius, pitch, playing });
  stateRef.current = { curveId, tParam, radius, pitch, playing };

  // Respect prefers-reduced-motion automatically
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPlaying(false);
    }
  }, []);

  // Smooth slider update loop when playing
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - prev) / 1000, 0.05);
      prev = now;
      const maxT = CURVE_META[stateRef.current.curveId].tMax;
      setTParam((cur) => {
        const next = cur + dt * 0.7;
        return next > maxT ? 0 : next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const frenet = useMemo(
    () => computeFrenet(curveId, tParam, radius, pitch),
    [curveId, tParam, radius, pitch]
  );

  const buildScene = useCallback(({ dynamicRoot, palette }: LabSceneContext) => {
    const { curveId: cid, tParam: tv, radius: rVal, pitch: pVal } = stateRef.current;
    const info = CURVE_META[cid];
    const samples = 180;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= samples; i++) {
      const u = (i / samples) * info.tMax;
      const q = evalCurve(cid, u, rVal, pVal);
      pts.push(mathToThree(q.x, q.y, q.z));
    }

    const curve = new THREE.CatmullRomCurve3(pts, info.closed);
    const tubeGeo = new THREE.TubeGeometry(curve, 180, 0.048, 12, info.closed);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.curve),
      roughness: 0.42,
      metalness: 0.15,
      transparent: true,
      opacity: 0.85,
    });
    dynamicRoot.add(new THREE.Mesh(tubeGeo, tubeMat));

    const data = computeFrenet(cid, tv, rVal, pVal);
    const P = mathToThree(data.p.x, data.p.y, data.p.z);
    const T = mathToThree(data.T.x, data.T.y, data.T.z);
    const N = mathToThree(data.N.x, data.N.y, data.N.z);
    const B = mathToThree(data.B.x, data.B.y, data.B.z);

    // Current point bead
    const bead = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 24, 24),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(palette.accent),
        emissive: new THREE.Color(palette.accent),
        emissiveIntensity: 0.28,
        roughness: 0.25,
      })
    );
    bead.position.copy(P);
    dynamicRoot.add(bead);

    // Frenet-Serret orthonormal vectors (scaled up for visual legibility)
    const vecLen = 1.45;
    const arrowT = buildVectorArrow(P, T.clone().multiplyScalar(vecLen), palette.tangent, 0.052, 0.3, 0.125);
    const arrowN = buildVectorArrow(P, N.clone().multiplyScalar(vecLen), palette.normal, 0.052, 0.3, 0.125);
    const arrowB = buildVectorArrow(P, B.clone().multiplyScalar(vecLen), palette.binormal, 0.052, 0.3, 0.125);
    dynamicRoot.add(arrowT, arrowN, arrowB);

    const lblT = makeTextSprite('T', palette.tangent, palette, 0.42);
    lblT.position.copy(P).addScaledVector(T, vecLen + 0.3);
    const lblN = makeTextSprite('N', palette.normal, palette, 0.42);
    lblN.position.copy(P).addScaledVector(N, vecLen + 0.3);
    const lblB = makeTextSprite('B', palette.binormal, palette, 0.42);
    lblB.position.copy(P).addScaledVector(B, vecLen + 0.3);
    dynamicRoot.add(lblT, lblN, lblB);

    // Translucent osculating plane patch spanned by T & N
    const planeSize = 1.6;
    const planeGeo = new THREE.PlaneGeometry(planeSize, planeSize);
    const planeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(palette.tangent),
      transparent: true,
      opacity: palette.isDark ? 0.16 : 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const planeMesh = new THREE.Mesh(planeGeo, planeMat);
    const basis = new THREE.Matrix4().makeBasis(T, N, B);
    planeMesh.quaternion.setFromRotationMatrix(basis);
    planeMesh.position.copy(P);
    dynamicRoot.add(planeMesh);

    // Osculating circle (clamped so straight sections don't blow up to infinity)
    if (Number.isFinite(data.rho) && data.rho > 0.12 && data.rho < 4.5) {
      const circlePts: THREE.Vector3[] = [];
      const center = P.clone().addScaledVector(N, data.rho);
      const segs = 64;
      for (let i = 0; i <= segs; i++) {
        const ang = (i / segs) * Math.PI * 2;
        const pt = center
          .clone()
          .addScaledVector(T, data.rho * Math.cos(ang))
          .addScaledVector(N, data.rho * Math.sin(ang));
        circlePts.push(pt);
      }
      const cGeo = new THREE.BufferGeometry().setFromPoints(circlePts);
      const cMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(palette.normal),
        transparent: true,
        opacity: 0.72,
      });
      dynamicRoot.add(new THREE.Line(cGeo, cMat));

      const centerDot = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 16, 16),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(palette.normal) })
      );
      centerDot.position.copy(center);
      dynamicRoot.add(centerDot);
    }
  }, []);

  const rebuildKey = `${curveId}|${tParam.toFixed(3)}|${radius.toFixed(2)}|${pitch.toFixed(2)}`;

  const formulaHtml = useMemo(
    () => renderKaTeXCached(meta.formula, true),
    [meta.formula]
  );

  const metricsHtml = useMemo(
    () =>
      renderKaTeXCached(
        `\\kappa = ${fmt(frenet.kappa)},\\quad \\tau = ${fmt(frenet.tau)},\\quad \\rho = ${fmt(frenet.rho)}`,
        true
      ),
    [frenet.kappa, frenet.tau, frenet.rho]
  );

  const tnbHtml = useMemo(
    () =>
      renderKaTeXCached(
        `\\underlinet = (${fmt(frenet.T.x)},\\,${fmt(frenet.T.y)},\\,${fmt(frenet.T.z)})`,
        false
      ),
    [frenet.T.x, frenet.T.y, frenet.T.z]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Viewport */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-3">
        <LabCanvas
          cameraPosition={[7.4, 5.4, 7.6]}
          cameraTarget={[0, 0.55, 0]}
          heightClass="h-[360px] sm:h-[440px] lg:h-[490px]"
          rebuildKey={rebuildKey}
          onBuildScene={buildScene}
        />

        {/* Legend chips */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
            T المماس (Tangent)
          </span>
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            N العمودي الرئيسي (Normal)
          </span>
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            B ثنائي العمودي (Binormal)
          </span>
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            ○ دائرة الانحناء والمستوى الملاصق
          </span>
        </div>
      </div>

      {/* Controls & Live Readout */}
      <aside className="lg:col-span-5 xl:col-span-4 space-y-4">
        <div
          className="rounded-[14px] border p-4 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--card-shadow)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold" style={{ color: 'var(--text-primary)' }}>
                إطار فرينيه (Frenet–Serret)
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                هندسة تفاضلية — المنحنيات الفراغية
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-[8px] text-xs font-extrabold cursor-pointer transition-opacity hover:opacity-90"
              style={{
                backgroundColor: playing ? 'var(--bg-inset)' : 'var(--accent)',
                color: playing ? 'var(--text-primary)' : 'var(--accent-fg)',
                border: playing ? '1px solid var(--border-strong)' : 'none',
              }}
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{playing ? 'إيقاف' : 'تحريك'}</span>
            </button>
          </div>

          {/* Curve selector */}
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
            {(Object.keys(CURVE_META) as CurveId[]).map((cid) => {
              const active = curveId === cid;
              return (
                <button
                  key={cid}
                  type="button"
                  onClick={() => {
                    setCurveId(cid);
                    setTParam(Math.min(tParam, CURVE_META[cid].tMax * 0.6));
                  }}
                  className="text-right px-3 min-h-[38px] rounded-[8px] border text-xs font-bold transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-inset)',
                    borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                    color: active ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  {CURVE_META[cid].label}
                </button>
              );
            })}
          </div>

          {/* Sliders */}
          <div className="space-y-3 pt-1">
            <label className="block space-y-1">
              <div className="flex justify-between text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                <span>البارامتر t</span>
                <span className="tabular-nums" dir="ltr">
                  {tParam.toFixed(2)} rad
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={meta.tMax}
                step={0.02}
                value={Math.min(tParam, meta.tMax)}
                onChange={(e) => {
                  setPlaying(false);
                  setTParam(Number(e.target.value));
                }}
                className="w-full accent-[var(--accent)]"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                <span>نصف القطر / الاتساع a</span>
                <span className="tabular-nums" dir="ltr">
                  {radius.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.9}
                max={2.6}
                step={0.05}
                value={radius}
                onChange={(e) => setRadius(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                <span>معامل الارتفاع / الالتواء b</span>
                <span className="tabular-nums" dir="ltr">
                  {pitch.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.15}
                max={1.15}
                step={0.05}
                value={pitch}
                onChange={(e) => setPitch(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </label>
          </div>
        </div>

        {/* Formula & Live Readout */}
        <div
          className="rounded-[14px] border p-3.5 space-y-2"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div
            className="rounded-[8px] border px-2.5 py-1.5 text-center overflow-x-auto text-sm"
            dir="ltr"
            style={{
              backgroundColor: 'var(--math-block-bg)',
              borderColor: 'var(--math-block-border)',
              color: 'var(--math-formula-color)',
            }}
            dangerouslySetInnerHTML={{ __html: formulaHtml }}
          />
          <div
            className="rounded-[8px] border px-2.5 py-1.5 text-center overflow-x-auto text-sm"
            dir="ltr"
            style={{
              backgroundColor: 'var(--math-block-bg)',
              borderColor: 'var(--math-block-border)',
              color: 'var(--math-formula-color)',
            }}
            dangerouslySetInnerHTML={{ __html: metricsHtml }}
          />
          <div
            className="text-xs text-center pt-0.5"
            dir="ltr"
            style={{ color: 'var(--text-secondary)' }}
            dangerouslySetInnerHTML={{ __html: tnbHtml }}
          />
          <p className="text-[12px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            لاحظ: عند ثبات <strong>a</strong> وزيادة <strong>b</strong> في الحلزون، يقل الانحناء{' '}
            <strong dir="ltr">κ</strong> ويزداد نصف قطر الانحناء <strong dir="ltr">ρ = 1/κ</strong>{' '}
            (وتكبر الدائرة الحمراء الملاصقة للمنحنى!).
          </p>
        </div>
      </aside>
    </div>
  );
}
