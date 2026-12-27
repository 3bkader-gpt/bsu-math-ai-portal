'use client';

import React, { useCallback, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import LabCanvas, {
  LabSceneContext,
  buildVectorArrow,
  makeTextSprite,
  mathToThree,
} from '../LabCanvas';
import { renderKaTeXCached } from '@/components/MathRenderer';

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function fmt(n: number): string {
  return (Math.abs(n) < 0.005 ? 0 : n).toFixed(2);
}

function computeCross(r: Vec3, f: Vec3) {
  const m: Vec3 = {
    x: r.y * f.z - r.z * f.y,
    y: r.z * f.x - r.x * f.z,
    z: r.x * f.y - r.y * f.x,
  };
  const magR = Math.sqrt(r.x * r.x + r.y * r.y + r.z * r.z);
  const magF = Math.sqrt(f.x * f.x + f.y * f.y + f.z * f.z);
  const magM = Math.sqrt(m.x * m.x + m.y * m.y + m.z * m.z);
  const dot = r.x * f.x + r.y * f.y + r.z * f.z;
  const cosTheta = magR * magF > 1e-6 ? Math.max(-1, Math.min(1, dot / (magR * magF))) : 0;
  const thetaDeg = (Math.acos(cosTheta) * 180) / Math.PI;
  return { m, magR, magF, magM, thetaDeg };
}

const PRESETS: { label: string; r: Vec3; f: Vec3 }[] = [
  { label: 'عزم رأسي (المستوى xy)', r: { x: 2.4, y: 0.4, z: 0 }, f: { x: 0, y: 2.2, z: 0 } },
  { label: 'قوة موازية (عزم = 0)', r: { x: 2.0, y: 1.0, z: 0 }, f: { x: 2.0, y: 1.0, z: 0 } },
  { label: 'عزم مائل في الفراغ', r: { x: 2.0, y: 0.6, z: 0.8 }, f: { x: -0.4, y: 1.8, z: 1.4 } },
];

export default function TorqueLab() {
  const [rVec, setRVec] = useState<Vec3>({ x: 2.4, y: 0.4, z: 0 });
  const [fVec, setFVec] = useState<Vec3>({ x: 0, y: 2.2, z: 0 });

  const stateRef = useRef({ rVec, fVec });
  stateRef.current = { rVec, fVec };

  const res = useMemo(() => computeCross(rVec, fVec), [rVec, fVec]);

  const buildScene = useCallback(({ dynamicRoot, palette }: LabSceneContext) => {
    const { rVec: rv, fVec: fv } = stateRef.current;
    const { m, magM } = computeCross(rv, fv);

    const O = new THREE.Vector3(0, 0, 0);
    const R = mathToThree(rv.x, rv.y, rv.z);
    const F = mathToThree(fv.x, fv.y, fv.z);
    // Clamp drawn M length visually so vector & label always stay framed inside the studio box
    const mScale = magM > 2.9 ? 2.9 / magM : 1.0;
    const M = mathToThree(m.x * mScale, m.y * mScale, m.z * mScale);

    // Draw r from origin, F from origin AND ghost F at tip of r (true line of action!)
    dynamicRoot.add(buildVectorArrow(O, R, palette.vectorR, 0.06, 0.34, 0.135));
    dynamicRoot.add(buildVectorArrow(O, F, palette.vectorF, 0.06, 0.34, 0.135));

    // Tip-mounted F (line of action at point of application)
    if (F.length() > 0.05) {
      dynamicRoot.add(buildVectorArrow(R, F, palette.vectorF, 0.04, 0.28, 0.105));
    }

    // Torque vector M = r × F
    if (magM > 0.05) {
      dynamicRoot.add(buildVectorArrow(O, M, palette.vectorM, 0.072, 0.38, 0.155));
    }

    // Translucent parallelogram spanned by r and F (area = |M|)
    if (magM > 0.05) {
      const p0 = O;
      const p1 = R;
      const p2 = R.clone().add(F);
      const p3 = F;
      const verts = new Float32Array([
        p0.x, p0.y, p0.z,
        p1.x, p1.y, p1.z,
        p2.x, p2.y, p2.z,
        p0.x, p0.y, p0.z,
        p2.x, p2.y, p2.z,
        p3.x, p3.y, p3.z,
      ]);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(palette.vectorM),
        transparent: true,
        opacity: palette.isDark ? 0.22 : 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      dynamicRoot.add(new THREE.Mesh(geo, mat));

      // Crisp border of parallelogram
      const edgeGeo = new THREE.BufferGeometry().setFromPoints([p0, p1, p2, p3, p0]);
      const edgeMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(palette.vectorM),
        transparent: true,
        opacity: 0.65,
      });
      dynamicRoot.add(new THREE.Line(edgeGeo, edgeMat));
    }

    // Labels
    if (R.length() > 0.2) {
      const lR = makeTextSprite('r', palette.vectorR, palette, 0.45);
      lR.position.copy(R).multiplyScalar(1.13);
      dynamicRoot.add(lR);
    }
    if (F.length() > 0.2) {
      const lF = makeTextSprite('F', palette.vectorF, palette, 0.45);
      lF.position.copy(F).multiplyScalar(1.13);
      dynamicRoot.add(lF);
    }
    if (magM > 0.1) {
      const lM = makeTextSprite('M = r×F', palette.vectorM, palette, 0.42);
      lM.position.copy(M).add(new THREE.Vector3(0, 0.35, 0));
      dynamicRoot.add(lM);
    }
  }, []);

  const rebuildKey = `${rVec.x},${rVec.y},${rVec.z}|${fVec.x},${fVec.y},${fVec.z}`;

  const eqHtml = useMemo(
    () =>
      renderKaTeXCached(
        `\\mathbf{M} = \\mathbf{r} \\times \\mathbf{F} = (${fmt(res.m.x)},\\; ${fmt(res.m.y)},\\; ${fmt(res.m.z)})`,
        true
      ),
    [res.m.x, res.m.y, res.m.z]
  );

  const detHtml = useMemo(
    () =>
      renderKaTeXCached(
        `\\begin{vmatrix} \\hat{\\mathbf{i}} & \\hat{\\mathbf{j}} & \\hat{\\mathbf{k}} \\\\ ${fmt(rVec.x)} & ${fmt(rVec.y)} & ${fmt(rVec.z)} \\\\ ${fmt(fVec.x)} & ${fmt(fVec.y)} & ${fmt(fVec.z)} \\end{vmatrix}`,
        true
      ),
    [rVec, fVec]
  );

  const magHtml = useMemo(
    () =>
      renderKaTeXCached(
        `|\\mathbf{M}| = |\\mathbf{r}|\\,|\\mathbf{F}|\\sin\\theta = ${fmt(res.magM)},\\quad \\theta = ${res.thetaDeg.toFixed(1)}^\\circ`,
        true
      ),
    [res.magM, res.thetaDeg]
  );

  const updateR = (k: keyof Vec3, v: number) => setRVec((prev) => ({ ...prev, [k]: v }));
  const updateF = (k: keyof Vec3, v: number) => setFVec((prev) => ({ ...prev, [k]: v }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 xl:col-span-8 space-y-3">
        <LabCanvas
          cameraPosition={[7.4, 5.4, 7.6]}
          cameraTarget={[0.4, 0.85, -0.3]}
          heightClass="h-[360px] sm:h-[440px] lg:h-[490px]"
          rebuildKey={rebuildKey}
          onBuildScene={buildScene}
        />

        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: 'var(--accent)' }} />
            r متجه الموضع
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
            F القوة (عند الأصل ونقطة التأثير)
          </span>
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            M = r × F (مساحة متوازي الأضلاع = |M|)
          </span>
        </div>
      </div>

      <aside className="lg:col-span-5 xl:col-span-4 space-y-4">
        <div
          className="rounded-[14px] border p-4 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--card-shadow)',
          }}
        >
          <div>
            <h2 className="text-base font-extrabold" style={{ color: 'var(--text-primary)' }}>
              عزم القوة والضرب الاتجاهي
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              استاتيكا (٢) — التحليل الاتجاهي (قاعدة اليد اليمنى)
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setRVec(p.r);
                  setFVec(p.f);
                }}
                className="px-2.5 min-h-[34px] rounded-[8px] border text-[11px] font-bold cursor-pointer transition-colors hover:border-[var(--accent)]"
                style={{
                  backgroundColor: 'var(--bg-inset)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* r sliders */}
          <div className="space-y-1.5">
            <p className="text-xs font-extrabold" style={{ color: 'var(--accent)' }}>
              متجه الموضع r
            </p>
            <div className="grid grid-cols-3 gap-3">
              {(['x', 'y', 'z'] as (keyof Vec3)[]).map((axis) => (
                <label key={`r-${axis}`} className="block space-y-1 px-0.5">
                  <span className="flex justify-between text-[11px] font-bold tabular-nums" dir="ltr" style={{ color: 'var(--text-secondary)' }}>
                    <span>r{axis}</span>
                    <span>{rVec[axis].toFixed(1)}</span>
                  </span>
                  <input
                    type="range"
                    min={-3}
                    max={3}
                    step={0.2}
                    value={rVec[axis]}
                    onChange={(e) => updateR(axis, Number(e.target.value))}
                    className="w-full accent-[var(--accent)]"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* F sliders */}
          <div className="space-y-1.5">
            <p className="text-xs font-extrabold text-rose-500">متجه القوة F</p>
            <div className="grid grid-cols-3 gap-3">
              {(['x', 'y', 'z'] as (keyof Vec3)[]).map((axis) => (
                <label key={`f-${axis}`} className="block space-y-1 px-0.5">
                  <span className="flex justify-between text-[11px] font-bold tabular-nums" dir="ltr" style={{ color: 'var(--text-secondary)' }}>
                    <span>F{axis}</span>
                    <span>{fVec[axis].toFixed(1)}</span>
                  </span>
                  <input
                    type="range"
                    min={-3}
                    max={3}
                    step={0.2}
                    value={fVec[axis]}
                    onChange={(e) => updateF(axis, Number(e.target.value))}
                    className="w-full accent-rose-500"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Live Math Output */}
        <div
          className="rounded-[14px] border p-3.5 space-y-2"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div
            className="rounded-[8px] border px-2.5 py-1.5 text-center overflow-x-auto text-xs sm:text-sm"
            dir="ltr"
            style={{
              backgroundColor: 'var(--math-block-bg)',
              borderColor: 'var(--math-block-border)',
              color: 'var(--math-formula-color)',
            }}
            dangerouslySetInnerHTML={{ __html: detHtml }}
          />
          <div
            className="rounded-[8px] border px-2.5 py-1.5 text-center overflow-x-auto text-sm"
            dir="ltr"
            style={{
              backgroundColor: 'var(--math-block-bg)',
              borderColor: 'var(--math-block-border)',
              color: 'var(--math-formula-color)',
            }}
            dangerouslySetInnerHTML={{ __html: eqHtml }}
          />
          <div
            className="rounded-[8px] border px-2.5 py-1.5 text-center overflow-x-auto text-xs"
            dir="ltr"
            style={{
              backgroundColor: 'var(--math-block-bg)',
              borderColor: 'var(--math-block-border)',
              color: 'var(--text-secondary)',
            }}
            dangerouslySetInnerHTML={{ __html: magHtml }}
          />
          {res.magM < 0.05 && (
            <p
              className="text-xs font-bold rounded-[8px] px-3 py-2 border"
              style={{
                backgroundColor: 'var(--status-warn-bg)',
                borderColor: 'var(--status-warn)',
                color: 'var(--status-warn)',
              }}
            >
              ⚠️ العزم = صفر لأن خط عمل القوة يمر بنقطة الأصل (r و F متوازيان).
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}
