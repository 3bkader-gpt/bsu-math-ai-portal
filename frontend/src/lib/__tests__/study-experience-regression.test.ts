import { describe, it, expect, beforeEach, vi } from 'vitest';
import { parseFlashcardsMarkdown, downloadPdfFile } from '@/lib/lecture-utils';
import {
  getLocalResumeState,
  recordImmediateTransition,
  recordPlaybackProgress,
  saveResumeState,
} from '@/modules/gamification/resume';

describe('parseFlashcardsMarkdown — Arabic + LaTeX + NotebookLM Python repr', () => {
  it('unwraps flashcardContentBlock and unescapes LaTeX commands and newlines', () => {
    const md = `# الإحداثيات القطبية

## Card 1

**Q:** {'flashcardContentBlock': [{'type': 'text', 'content': 'ما هما معادلتا التحويل من الإحداثيات القطبية $(r, \\\\theta)$ إلى $(x, y)$؟'}]}

**A:** {'flashcardContentBlock': [{'type': 'text', 'content': '$x = r \\\\cos \\\\theta$\\n$y = r \\\\sin \\\\theta$'}]}

---

## Card 2

**Q:** {'flashcardContentBlock': [{'type': 'text', 'content': 'كيف يُكتب متجه الموضع $\\\\vec{r}$ بدلالة $\\\\hat{e}_r$؟'}]}

**A:** {'flashcardContentBlock': [{'type': 'text', 'content': '$\\\\vec{r} = r \\\\hat{e}_r$'}]}
`;

    const cards = parseFlashcardsMarkdown(md);
    expect(cards).toHaveLength(2);
    expect(cards[0].question).toBe('ما هما معادلتا التحويل من الإحداثيات القطبية $(r, \\theta)$ إلى $(x, y)$؟');
    expect(cards[0].answer).toBe('$x = r \\cos \\theta$\n$y = r \\sin \\theta$');
    expect(cards[1].question).toBe('كيف يُكتب متجه الموضع $\\vec{r}$ بدلالة $\\hat{e}_r$؟');
    expect(cards[1].answer).toBe('$\\vec{r} = r \\hat{e}_r$');
  });

  it('preserves escaped LaTeX commands (theta, neq, nabla, rho, times) without corrupting valid math while decoding newlines', () => {
    const md = `## Card 1
**Q:** {'flashcardContentBlock': [{'type': 'text', 'content': 'قارن بين $\\\\theta \\\\neq 0$ و $\\\\nabla f$ مع $\\\\rho \\\\times \\\\vec{r}$'}]}
**A:** {'flashcardContentBlock': [{'type': 'text', 'content': '$\\\\theta \\\\neq 0$\\n$\\\\nabla f = 0$'}]}

## Card 2
**Q:** {'flashcardContentBlock': [{'type': 'text', 'content': 'حالة شرطة مفردة: $\\theta \\neq 0$ و $\\nabla f$ و $\\rho \\times v$'}]}
**A:** {'flashcardContentBlock': [{'type': 'text', 'content': '$\\theta \\neq 0$\\n$\\nabla f = 0$'}]}
`;

    const cards = parseFlashcardsMarkdown(md);
    expect(cards).toHaveLength(2);
    // Double-escaped Python repr
    expect(cards[0].question).toBe('قارن بين $\\theta \\neq 0$ و $\\nabla f$ مع $\\rho \\times \\vec{r}$');
    expect(cards[0].answer).toBe('$\\theta \\neq 0$\n$\\nabla f = 0$');
    // Single-escaped LaTeX inside block (must NOT turn \t, \n, \r into tab/newline/CR)
    expect(cards[1].question).toBe('حالة شرطة مفردة: $\\theta \\neq 0$ و $\\nabla f$ و $\\rho \\times v$');
    expect(cards[1].answer).toBe('$\\theta \\neq 0$\n$\\nabla f = 0$');
  });

  it('supports Arabic card headings and multiline math answers', () => {
    const md = `## بطاقة 1
**Q:** ما هي مشتقة $\\sin(x)$؟
**A:**
$$\\frac{d}{dx}\\sin(x) = \\cos(x)$$
مع ملاحظة أن $x$ بالتقدير الدائري.
`;

    const cards = parseFlashcardsMarkdown(md);
    expect(cards).toHaveLength(1);
    expect(cards[0].question).toBe('ما هي مشتقة $\\sin(x)$؟');
    expect(cards[0].answer).toContain('$$\\frac{d}{dx}\\sin(x) = \\cos(x)$$');
    expect(cards[0].answer).toContain('بالتقدير الدائري');
  });
});

describe('resumeManager — cross-lecture isolation', () => {
  const mockStorage: Record<string, string> = {};

  beforeEach(() => {
    Object.keys(mockStorage).forEach((k) => delete mockStorage[k]);
    const mockLs = {
      getItem: (key: string) => mockStorage[key] || null,
      setItem: (key: string, val: string) => {
        mockStorage[key] = val;
      },
      removeItem: (key: string) => {
        delete mockStorage[key];
      },
      clear: () => {
        Object.keys(mockStorage).forEach((k) => delete mockStorage[k]);
      },
    };

    vi.stubGlobal('window', {
      localStorage: mockLs,
      dispatchEvent: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal('localStorage', mockLs);
    vi.stubGlobal(
      'CustomEvent',
      class {
        type: string;
        detail: unknown;
        constructor(type: string, params?: { detail?: unknown }) {
          this.type = type;
          this.detail = params?.detail;
        }
      }
    );
  });

  it('does not leak quiz/media positions when switching to a different lecture', () => {
    saveResumeState(
      {
        lectureId: 124,
        lastTab: 'quiz',
        quizQuestionIndex: 14,
        quizTotal: 35,
        videoSec: 420,
        cardIndex: 7,
        updatedAt: Date.now(),
      },
      false
    );

    recordImmediateTransition(15, 'guide', { lectureTitle: 'الحركة المستوية' });
    const afterSwitch = getLocalResumeState();
    expect(afterSwitch?.lectureId).toBe(15);
    expect(afterSwitch?.lastTab).toBe('guide');
    expect(afterSwitch?.quizQuestionIndex).toBeUndefined();
    expect(afterSwitch?.quizTotal).toBeUndefined();
    expect(afterSwitch?.videoSec).toBeUndefined();
    expect(afterSwitch?.cardIndex).toBeUndefined();

    recordPlaybackProgress(15, 'video', 95.4);
    const afterVideo = getLocalResumeState();
    expect(afterVideo?.lectureId).toBe(15);
    expect(afterVideo?.videoSec).toBe(95);
    expect(afterVideo?.audioSec).toBeUndefined();
  });
});

describe('downloadPdfFile — HTTP error reporting', () => {
  it('surfaces server HTTP errors via setError instead of silently opening a broken tab', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ detail: 'الملف غير متاح حالياً' }),
    });
    const openMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('window', { open: openMock });

    const setDownloading = vi.fn();
    const setError = vi.fn();

    await downloadPdfFile('/api/study-guides/999/pdf', 'test.pdf', 'study-guide', setDownloading, setError);

    expect(openMock).not.toHaveBeenCalled();
    expect(setError).toHaveBeenCalledWith('الملف غير متاح حالياً');
    expect(setDownloading).toHaveBeenLastCalledWith(null);
  });
});
