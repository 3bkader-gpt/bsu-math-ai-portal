/**
 * Formula & Theorem Extractor (Deterministic AST / Regex Pipeline)
 * 
 * Ingests lecture study guide markdown ("الزتونة") and extracts:
 * - Display Math ($$...$$)
 * - Labeled Theorems, Laws, Definitions (قانون, نظرية, تعريف, خاصية, نتيجة)
 * - Explanations and context
 * Fully client-side, zero compute overhead.
 */

export interface FormulaItem {
  id: string;
  lectureId: number;
  lectureNum: number;
  lectureTitle: string;
  category: 'قانون' | 'نظرية' | 'تعريف' | 'نتيجة' | 'خاصية' | 'صيغة رياضية';
  title: string;
  formula: string; // Raw KaTeX / LaTeX or text
  explanation: string;
  rawText: string;
}

const VALID_CATEGORIES = new Set<FormulaItem['category']>([
  'قانون',
  'نظرية',
  'تعريف',
  'نتيجة',
  'خاصية',
  'صيغة رياضية',
]);

/**
 * Parses a structured `formulas_json` media asset (preferred source of truth).
 * Returns [] if the JSON is empty, invalid, or contains no usable entries so the
 * caller can cleanly fall back to markdown extraction.
 */
export function parseFormulasJson(
  jsonText: string,
  lectureId: number,
  lectureNum: number,
  lectureTitle: string
): FormulaItem[] {
  if (!jsonText || !jsonText.trim()) return [];
  try {
    const parsed = JSON.parse(jsonText);
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.formulas)
      ? parsed.formulas
      : [];

    const out: FormulaItem[] = [];
    list.forEach((entry: any, idx: number) => {
      if (!entry || typeof entry !== 'object') return;
      const title = typeof entry.title === 'string' ? entry.title.trim() : '';
      const formula = typeof entry.formula === 'string' ? entry.formula.trim() : '';
      if (!title && !formula) return;

      const rawCat = typeof entry.category === 'string' ? entry.category.trim() : '';
      const category: FormulaItem['category'] = VALID_CATEGORIES.has(rawCat as FormulaItem['category'])
        ? (rawCat as FormulaItem['category'])
        : 'صيغة رياضية';

      const explanation =
        typeof entry.explanation === 'string' ? entry.explanation.trim() : '';

      out.push({
        id: `form_json_${lectureId}_${idx + 1}`,
        lectureId,
        lectureNum,
        lectureTitle,
        category,
        title: title || `${category} (${lectureNum})`,
        formula: formula || title,
        explanation,
        rawText: `${title}\n${formula}\n${explanation}`,
      });
    });
    return out;
  } catch {
    return [];
  }
}

/**
 * Extracts math formulas and labeled laws/theorems from a study guide markdown string
 */
export function extractFormulasFromMarkdown(
  markdownText: string,
  lectureId: number,
  lectureNum: number,
  lectureTitle: string
): FormulaItem[] {
  if (!markdownText) return [];

  const items: FormulaItem[] = [];
  const lines = markdownText.split('\n');
  let currentSectionTitle = `المحاضرة ${lectureNum}`;
  let itemCounter = 0;

  // 1. AST-like line-by-line block scanner
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    // Track heading context
    if (line.startsWith('#')) {
      const headingClean = line.replace(/^#+\s*/, '').trim();
      currentSectionTitle = headingClean;
      continue;
    }

    // Check for explicit law / theorem / definition labels
    const matchCategory = line.match(/^(?:###|##|\*\*|[-*])?\s*(قانون|نظرية|تعريف|خاصية|نتيجة|صيغة)(?:\s*[:\-–—]\s*|\s+)(.*)$/i);
    if (matchCategory) {
      const rawCat = matchCategory[1];
      const category: FormulaItem['category'] = (
        rawCat.includes('قانون') ? 'قانون' :
        rawCat.includes('نظرية') ? 'نظرية' :
        rawCat.includes('تعريف') ? 'تعريف' :
        rawCat.includes('خاصية') ? 'خاصية' :
        rawCat.includes('نتيجة') ? 'نتيجة' : 'صيغة رياضية'
      );

      const titleRaw = matchCategory[2].replace(/\*\*|__/g, '').trim();
      const title = titleRaw || `${category} في ${currentSectionTitle}`;

      // Lookahead for formula block ($$...$$ or subsequent lines)
      let formula = '';
      let explanation = '';
      let j = i + 1;
      
      // Look forward up to 8 lines for associated formula and notes
      while (j < lines.length && j <= i + 8) {
        const nextLine = lines[j].trim();
        if (
          nextLine.startsWith('#') ||
          /^(?:###|##|\*\*|[-*])?\s*(قانون|نظرية|تعريف|تمهيدية|نتيجة|مثال|إجابة السؤال)/.test(nextLine) ||
          /^\d+\.\s+(?:\*\*|إجابة|تمهيدية|نظرية|تعريف)/.test(nextLine)
        ) {
          break; // Next block encountered
        }

        // Check for display math $$...$$
        const displayMatch = nextLine.match(/\$\$([\s\S]*?)\$\$/);
        if (displayMatch) {
          formula = displayMatch[1].trim();
        } else if (nextLine.startsWith('$$')) {
          // Multiline $$ block
          let blockLines = [nextLine.replace(/^\$\$/, '')];
          j++;
          while (j < lines.length && !lines[j].includes('$$')) {
            blockLines.push(lines[j]);
            j++;
          }
          if (j < lines.length) {
            blockLines.push(lines[j].replace(/\$\$/, ''));
          }
          formula = blockLines.join('\n').trim();
        } else if (!formula && nextLine.includes('$')) {
          // Inline math
          const inlineMatch = nextLine.match(/\$([^\$\n]+?)\$/);
          if (inlineMatch) {
            formula = inlineMatch[1].trim();
          }
        }

        // Explanation text (concise, avoid swallowing unrelated sections)
        if (nextLine && !nextLine.startsWith('$$') && !nextLine.startsWith('```') && explanation.length < 220) {
          const cleanExpl = nextLine.replace(/^[-*•]\s*/, '').replace(/\*\*|__/g, '').trim();
          if (cleanExpl && !cleanExpl.includes('$$')) {
            const candidate = explanation ? `${explanation} — ${cleanExpl}` : cleanExpl;
            if (candidate.length <= 240) {
              explanation = candidate;
            }
          }
        }

        j++;
      }

      itemCounter++;
      items.push({
        id: `form_${lectureId}_${itemCounter}`,
        lectureId,
        lectureNum,
        lectureTitle,
        category,
        title,
        formula: formula || title,
        explanation,
        rawText: `${title}\n${formula}\n${explanation}`,
      });
    }
  }

  // 2. Fallback: Search for standalone display math blocks ($$...$$) not captured by explicit keywords
  const displayRegex = /\$\$([\s\S]*?)\$\$/g;
  let match: RegExpExecArray | null;
  while ((match = displayRegex.exec(markdownText)) !== null) {
    const rawFormula = match[1].trim();
    if (!rawFormula || rawFormula.length < 3) continue;

    // Check if formula is already in items
    const alreadyFound = items.some(it => it.formula.includes(rawFormula) || rawFormula.includes(it.formula));
    if (!alreadyFound) {
      // Derive the most specific label right at/above match.index:
      // 1. Same markdown table row cell before $$...$$
      // 2. Same line text before $$...$$
      // 3. Nearest short bold/label line above (stopping at another $$ or heading)
      // 4. Nearest preceding Markdown heading (#...)
      const beforeText = markdownText.slice(0, match.index);
      const beforeLines = beforeText.split('\n');
      const currentPrefix = (beforeLines[beforeLines.length - 1] || '').trim();
      const cleanLabel = (s: string) =>
        s
          .replace(/^#+\s*/, '')
          .replace(/^[-*•|\d.)]+\s*/, '')
          .replace(/\*\*|__/g, '')
          .replace(/[:\-–—|]+$/g, '')
          .replace(/^\s*[:\-–—|]+/g, '')
          .trim();

      let nearestTitle = '';

      // 1 & 2. Check current line prefix (e.g. table cell "| متجه المماس | $$...$$" or "القانون: $$...$$")
      if (currentPrefix) {
        const parts = currentPrefix.split('|').map(p => cleanLabel(p)).filter(p => p.length >= 2);
        const candidate = parts.length > 0 ? parts[parts.length - 1] : cleanLabel(currentPrefix);
        if (candidate.length >= 2 && candidate.length <= 90 && !candidate.includes('$') && !candidate.startsWith('\\')) {
          nearestTitle = candidate;
        }
      }

      // 3. Check up to 3 non-empty lines above before another $$ or #
      if (!nearestTitle) {
        let checked = 0;
        for (let k = beforeLines.length - 2; k >= 0 && checked < 3; k--) {
          const trimmed = beforeLines[k].trim();
          if (!trimmed || trimmed === '---' || trimmed === '***') continue;
          if (trimmed.includes('$$')) break;
          if (trimmed.startsWith('#')) {
            const cleaned = cleanLabel(trimmed);
            if (cleaned) nearestTitle = cleaned;
            break;
          }
          // Prefer short caption/bold lines (exclude long paragraphs)
          const cleaned = cleanLabel(trimmed);
          const isBoldOrBullet = trimmed.startsWith('**') || trimmed.startsWith('- ') || trimmed.startsWith('* ') || trimmed.endsWith(':') || trimmed.endsWith('：');
          if (isBoldOrBullet && cleaned.length >= 3 && cleaned.length <= 90 && !cleaned.includes('$') && !cleaned.startsWith('\\')) {
            nearestTitle = cleaned;
            break;
          }
          checked++;
        }
      }

      // 4. Fallback to nearest preceding # heading
      if (!nearestTitle) {
        nearestTitle = `المحاضرة ${lectureNum}`;
        for (let k = beforeLines.length - 1; k >= 0; k--) {
          const trimmed = beforeLines[k].trim();
          if (trimmed.startsWith('#')) {
            const cleaned = cleanLabel(trimmed);
            if (cleaned) {
              nearestTitle = cleaned;
              break;
            }
          }
        }
      }

      itemCounter++;
      items.push({
        id: `form_math_${lectureId}_${itemCounter}`,
        lectureId,
        lectureNum,
        lectureTitle,
        category: 'صيغة رياضية',
        title: nearestTitle,
        formula: rawFormula,
        explanation: `صيغة معتمدة من المحاضرة ${lectureNum}`,
        rawText: rawFormula,
      });
    }
  }

  return items;
}

/**
 * Deduplicates and normalizes extracted formula items
 */
export function deduplicateFormulas(items: FormulaItem[]): FormulaItem[] {
  const seen = new Set<string>();
  const result: FormulaItem[] = [];

  for (const item of items) {
    // Normalize formula for comparison
    const normKey = (item.title + '_' + item.formula.replace(/\s+/g, '')).toLowerCase();
    if (!seen.has(normKey)) {
      seen.add(normKey);
      result.push(item);
    }
  }

  return result;
}
