export interface LabPalette {
  isDark: boolean;
  canvasBg: string;
  surfaceBg: string;
  gridMain: string;
  gridSub: string;
  axisX: string;
  axisY: string;
  axisZ: string;
  text: string;
  textMuted: string;
  accent: string;
  labelBg: string;
  labelBorder: string;
  tangent: string;
  normal: string;
  binormal: string;
  vectorR: string;
  vectorF: string;
  vectorM: string;
  curve: string;
}

function readVar(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return val || fallback;
}

export function getLabPalette(): LabPalette {
  const isDark =
    typeof document !== 'undefined' &&
    (document.documentElement.classList.contains('dark') ||
      document.documentElement.getAttribute('data-mode') === 'dark');

  if (isDark) {
    return {
      isDark: true,
      canvasBg: readVar('--bg-inset', '#211E1A'),
      surfaceBg: readVar('--bg-surface', '#181613'),
      gridMain: '#4A4338',
      gridSub: '#2E2A23',
      axisX: '#EF6461',
      axisY: '#47C98E',
      axisZ: '#5FA8D3',
      text: '#F2EDE4',
      textMuted: '#A8A095',
      accent: readVar('--accent', '#E2A336'),
      labelBg: 'rgba(24, 22, 19, 0.88)',
      labelBorder: 'rgba(242, 237, 228, 0.2)',
      tangent: '#38BDF8',
      normal: '#FB7185',
      binormal: '#FBBF24',
      vectorR: '#E2A336',
      vectorF: '#FB7185',
      vectorM: '#47C98E',
      curve: '#E5DDD0',
    };
  }

  return {
    isDark: false,
    canvasBg: readVar('--bg-inset', '#EDE7DA'),
    surfaceBg: readVar('--bg-surface', '#FFFFFF'),
    gridMain: '#BFB39C',
    gridSub: '#DCD3C1',
    axisX: '#BE123C',
    axisY: '#047857',
    axisZ: '#1D4ED8',
    text: '#0F1F1F',
    textMuted: '#546B6B',
    accent: readVar('--accent', '#0F625B'),
    labelBg: 'rgba(255, 255, 255, 0.9)',
    labelBorder: 'rgba(15, 31, 31, 0.16)',
    tangent: '#0284C7',
    normal: '#BE123C',
    binormal: '#B45309',
    vectorR: '#0F625B',
    vectorF: '#BE123C',
    vectorM: '#047857',
    curve: '#1E3A3A',
  };
}

export function observeThemeChange(onChange: () => void): () => void {
  if (typeof document === 'undefined') return () => {};
  const obs = new MutationObserver(onChange);
  obs.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class', 'data-mode', 'data-persona'],
  });
  return () => obs.disconnect();
}
