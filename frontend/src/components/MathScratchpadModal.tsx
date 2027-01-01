'use client';

import React, { useRef, useState, useEffect } from 'react';
import { 
  Edit3, 
  X, 
  Trash2, 
  RotateCcw, 
  Calculator, 
  Palette, 
  Sparkles,
  Maximize2,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { playSound } from '@/lib/audio/soundEngine';

interface MathScratchpadModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDark?: boolean;
  isGirls?: boolean;
}

export default function MathScratchpadModal({
  isOpen,
  onClose,
  isDark = true,
}: MathScratchpadModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [penColor, setPenColor] = useState<string>('#60A5FA'); // Default sky blue
  const [penWidth, setPenWidth] = useState<number>(3);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  
  // Calculator Drawer State
  const [isCalcOpen, setIsCalcOpen] = useState(false);
  const [calcInput, setCalcInput] = useState<string>('');
  const [calcResult, setCalcResult] = useState<string>('');

  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, [isOpen]);

  // Setup Canvas Size and Initial State
  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(dpr, dpr);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Dark ruled background or grid lines
        drawCanvasGrid(ctx, rect.width, rect.height, isDark);

        // Save initial blank state
        setUndoStack([canvas.toDataURL()]);
      }
    }, 100);

    return () => clearTimeout(timer);
  }, [isOpen, isDark]);

  const drawCanvasGrid = (ctx: CanvasRenderingContext2D, width: number, height: number, dark: boolean) => {
    ctx.fillStyle = dark ? '#151310' : '#F6F2E9';
    ctx.fillRect(0, 0, width, height);

    // Subtle math graph paper grid
    ctx.strokeStyle = dark ? 'rgba(242, 237, 228, 0.05)' : 'rgba(15, 31, 31, 0.06)';
    ctx.lineWidth = 1;

    const gridSize = 24;
    for (let x = 0; x < width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  };

  const getCoordinates = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const startDrawing = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsDrawing(true);
    const { x, y } = getCoordinates(e);

    ctx.beginPath();
    ctx.moveTo(x, y);

    if (tool === 'eraser') {
      ctx.strokeStyle = isDark ? '#151310' : '#F6F2E9';
      ctx.lineWidth = penWidth * 5;
    } else {
      ctx.strokeStyle = penColor;
      ctx.lineWidth = penWidth;
    }
  };

  const draw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);

    const canvas = canvasRef.current;
    if (!canvas) return;
    // Save snapshot for undo
    setUndoStack(prev => [...prev.slice(-12), canvas.toDataURL()]);
  };

  const handleUndo = () => {
    if (undoStack.length <= 1) return;
    playSound('button_click' as any);

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const nextStack = [...undoStack];
    nextStack.pop(); // Remove current
    const prevImage = nextStack[nextStack.length - 1];

    if (prevImage) {
      const img = new Image();
      img.src = prevImage;
      img.onload = () => {
        const dpr = window.devicePixelRatio || 1;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        setUndoStack(nextStack);
      };
    }
  };

  const handleClear = () => {
    playSound('button_click' as any);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    drawCanvasGrid(ctx, rect.width, rect.height, isDark);
    setUndoStack([canvas.toDataURL()]);
  };

  // Safe Calculator Evaluation
  const evaluateCalculator = () => {
    if (!calcInput.trim()) return;
    try {
      // Replace friendly math symbols with JS Math equivalents
      let expr = calcInput
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/π/g, 'Math.PI')
        .replace(/e/g, 'Math.E')
        .replace(/sin\(/g, 'Math.sin(')
        .replace(/cos\(/g, 'Math.cos(')
        .replace(/tan\(/g, 'Math.tan(')
        .replace(/sqrt\(/g, 'Math.sqrt(')
        .replace(/ln\(/g, 'Math.log(')
        .replace(/\^/g, '**');

      // Sanitization: only allow digits, Math functions, operators and parens
      if (/[^0-9\.\+\-\*\/\(\)\sMathPIEsqrtlnsincoag\^]/.test(expr)) {
        setCalcResult('خطأ');
        return;
      }

      // Safe Function evaluation
      const res = Function(`"use strict"; return (${expr});`)();
      if (typeof res === 'number' && !isNaN(res)) {
        if (!isFinite(res)) {
          setCalcResult('غير معرّف (∞)');
          return;
        }
        // Format to 6 decimal places if needed
        const formatted = Number.isInteger(res) ? res.toString() : parseFloat(res.toFixed(6)).toString();
        setCalcResult(formatted);
      } else {
        setCalcResult('خطأ');
      }
    } catch {
      setCalcResult('خطأ');
    }
  };

  const appendCalc = (val: string) => {
    setCalcInput(prev => prev + val);
  };

  if (!isOpen) return null;

  const penColors = isDark
    ? ['#F2EDE4', '#E2A336', '#47C98E', '#E5738A', '#EF6461']
    : ['#0F1F1F', '#0F625B', '#047857', '#B03E5B', '#B45309'];

  return (
    <dialog
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="المسودة الرياضية التفاعلية"
      onCancel={onClose}
      className="fixed inset-0 m-0 w-full max-w-none h-dvh max-h-none open:flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200 text-[var(--text-primary)]"
      style={{
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        backdropFilter: 'blur(8px)',
      }}
    >
      <div 
        className="w-full max-w-4xl h-[94dvh] rounded-3xl border shadow-2xl flex flex-col overflow-hidden transition-all relative"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--card-shadow-hover)',
        }}
        dir="rtl"
      >
        {/* Header Toolbar */}
        <div 
          className="p-3 sm:p-4 border-b flex items-center justify-between shrink-0 gap-2 flex-wrap"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-inset)',
          }}
        >
          {/* Title & Info */}
          <div className="flex items-center gap-2">
            <div 
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border-strong)',
                color: 'var(--accent)',
              }}
            >
              <Edit3 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black truncate" style={{ color: 'var(--text-primary)' }}>
                المسودة الرياضية التفاعلية
              </h2>
              <span className="text-xs font-semibold block" style={{ color: 'var(--text-muted)' }}>
                حل المسائل بيدك بالقلم أو اللمس دون مغادرة المنصة
              </span>
            </div>
          </div>

          {/* Tools Palette */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            {/* Pen Tool */}
            <button
              type="button"
              onClick={() => setTool('pen')}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-black transition-colors cursor-pointer flex items-center gap-1"
              style={{
                backgroundColor: tool === 'pen' ? 'var(--accent-soft)' : 'var(--bg-surface)',
                borderColor: tool === 'pen' ? 'var(--accent)' : 'var(--border-subtle)',
                color: tool === 'pen' ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">قلم</span>
            </button>

            {/* Eraser Tool */}
            <button
              type="button"
              onClick={() => setTool('eraser')}
              className="px-2.5 py-1.5 rounded-xl border text-xs font-black transition-all cursor-pointer flex items-center gap-1"
              style={{
                backgroundColor: tool === 'eraser'
                  ? 'rgba(239, 68, 68, 0.2)'
                  : (isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.04)'),
                borderColor: tool === 'eraser'
                  ? '#EF4444'
                  : (isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)'),
                color: tool === 'eraser' ? 'var(--status-urgent)' : (isDark ? '#CBD5E1' : '#475569'),
              }}
            >
              <span>🧹</span>
              <span className="hidden sm:inline">ممحاة</span>
            </button>

            {/* Colors */}
            <div className="flex items-center gap-1 px-1">
              {penColors.map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setPenColor(c);
                    setTool('pen');
                  }}
                  aria-label={`لون القلم ${c}`}
                  className="w-6 h-6 rounded-full border transition-transform hover:scale-110 cursor-pointer"
                  style={{
                    backgroundColor: c,
                    borderColor: penColor === c ? 'var(--bg-surface)' : 'transparent',
                    boxShadow: penColor === c ? '0 0 0 2px var(--accent)' : 'none',
                  }}
                />
              ))}
            </div>

            {/* Undo */}
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length <= 1}
              className="min-w-[38px] min-h-[38px] p-1.5 rounded-xl border transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
              title="تراجع"
              aria-label="تراجع"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            {/* Clear */}
            <button
              type="button"
              onClick={handleClear}
              className="min-w-[38px] min-h-[38px] p-1.5 rounded-xl border transition-all hover:text-[var(--status-urgent)] cursor-pointer flex items-center justify-center"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
              title="مسح المسودة بالكامل"
              aria-label="مسح المسودة بالكامل"
            >
              <Trash2 className="w-4 h-4" />
            </button>

            {/* Calculator Toggle */}
            <button
              type="button"
              aria-expanded={isCalcOpen}
              onClick={() => setIsCalcOpen(!isCalcOpen)}
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-black transition-all cursor-pointer flex items-center gap-1.5"
              style={{
                backgroundColor: isCalcOpen ? 'var(--accent-soft)' : 'var(--bg-surface)',
                borderColor: isCalcOpen ? 'var(--accent)' : 'var(--border-subtle)',
                color: isCalcOpen ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>الحاسبة {isCalcOpen ? '▲' : '▼'}</span>
            </button>

            {/* Close Modal */}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="min-w-[38px] min-h-[38px] p-1.5 rounded-xl border transition-all hover:opacity-80 cursor-pointer mr-1 flex items-center justify-center"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Embedded Calculator Drawer */}
        {isCalcOpen && (
          <div 
            className="p-3 border-b animate-in slide-in-from-top duration-200 max-h-[55dvh] overflow-y-auto shrink-0"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="max-w-md mx-auto space-y-2">
              {/* Calculator Screen */}
              <div 
                className="p-2.5 rounded-xl border flex flex-col items-end justify-center min-h-[48px]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)',
                }}
              >
                <div className="text-sm font-mono text-[var(--text-secondary)] overflow-x-auto w-full text-left" dir="ltr">
                  {calcInput || '0'}
                </div>
                <div className="text-lg font-bold font-mono max-w-full overflow-x-auto" style={{ color: 'var(--accent)' }} dir="ltr">
                  {calcResult ? `= ${calcResult}` : ''}
                </div>
              </div>

              {/* Calculator Keypad */}
              <div className="grid grid-cols-7 gap-1 text-xs font-bold" dir="ltr">
                {['sin(', 'cos(', 'tan(', 'sqrt(', '^', '(', ')'].map(k => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => appendCalc(k)}
                    className="px-0.5 min-h-10 rounded-lg border text-center transition-colors hover:brightness-110 active:scale-95 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--accent)',
                    }}
                  >
                    {k}
                  </button>
                ))}

                {['7', '8', '9', '÷', 'π', 'ln(', 'C'].map(k => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      if (k === 'C') { setCalcInput(''); setCalcResult(''); }
                      else appendCalc(k);
                    }}
                    className="px-0.5 min-h-10 rounded-lg border text-center transition-colors hover:brightness-110 active:scale-95 cursor-pointer font-black"
                    style={{
                      backgroundColor: k === 'C' ? 'var(--status-urgent-bg)' : 'var(--bg-inset)',
                      borderColor: 'var(--border-subtle)',
                      color: k === 'C' ? 'var(--status-urgent)' : 'var(--text-primary)',
                    }}
                  >
                    {k}
                  </button>
                ))}

                {['4', '5', '6', '×', 'e', 'DEL', '='].map(k => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      if (k === 'DEL') setCalcInput(p => p.slice(0, -1));
                      else if (k === '=') evaluateCalculator();
                      else appendCalc(k);
                    }}
                    className="px-0.5 min-h-10 rounded-lg border text-center transition-colors hover:brightness-110 active:scale-95 cursor-pointer font-black"
                    style={{
                      backgroundColor: k === '=' 
                        ? 'var(--accent)'
                        : 'var(--bg-inset)',
                      borderColor: 'var(--border-subtle)',
                      color: k === '=' ? 'var(--accent-fg)' : 'var(--text-primary)',
                    }}
                  >
                    {k}
                  </button>
                ))}

                {['1', '2', '3', '-', '0', '.', '+'].map(k => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => appendCalc(k)}
                    className="px-0.5 min-h-10 rounded-lg border text-center transition-colors hover:brightness-110 active:scale-95 cursor-pointer font-black"
                    style={{
                      backgroundColor: 'var(--bg-inset)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {k}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Canvas Drawing Surface */}
        <div className="flex-1 w-full h-full relative overflow-hidden bg-slate-900 cursor-crosshair">
          <canvas
            ref={canvasRef}
            onPointerDown={startDrawing}
            onPointerMove={draw}
            onPointerUp={stopDrawing}
            onPointerLeave={stopDrawing}
            className="w-full h-full touch-none"
          />
        </div>
      </div>
    </dialog>
  );
}
