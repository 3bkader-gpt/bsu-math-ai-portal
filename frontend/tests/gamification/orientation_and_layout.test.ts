import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Orientation & Mobile Landscape Resilience (Phase 7)', () => {
  const ethicalModalPath = path.resolve(__dirname, '../../src/modules/gamification/ui/EthicalWrapUpModal.tsx');
  const burnoutModalPath = path.resolve(__dirname, '../../src/modules/gamification/ui/BurnoutReliefModal.tsx');
  const mistakeModalPath = path.resolve(__dirname, '../../src/modules/gamification/ui/MistakeNotebookModal.tsx');
  const pillPath = path.resolve(__dirname, '../../src/components/gamification/StudentGamificationPill.tsx');
  const pagePath = path.resolve(__dirname, '../../src/app/page.tsx');
  const globalsCssPath = path.resolve(__dirname, '../../src/app/globals.css');

  describe('Modal Landscape Viewport Safety (Prevent clipping & enable closure)', () => {
    it('EthicalWrapUpModal has scrollable backdrop and max-height guard for landscape', () => {
      const code = fs.readFileSync(ethicalModalPath, 'utf8');
      expect(code).toContain('overflow-y-auto');
      expect(code).toContain('overscroll-contain');
      expect(code).toContain('max-h-[92dvh]');
      expect(code).toContain('onClick={onClose}');
    });

    it('keeps the burnout toast nonblocking, dismissible and accessible', () => {
      const code = fs.readFileSync(burnoutModalPath, 'utf8');
      expect(code).toMatch(/fixed bottom-[^"]*pointer-events-none/);
      expect(code).toContain('role="status"');
      expect(code).toContain('aria-live="polite"');
      expect(code).toContain('pointer-events-auto');
      expect(code).toContain('onClick={onOpenHint}');
      expect(code).toContain('onClick={onClose}');
    });

    it('MistakeNotebookModal has scrollable backdrop and max-height guard', () => {
      const code = fs.readFileSync(mistakeModalPath, 'utf8');
      expect(code).toContain('overflow-y-auto');
      expect(code).toContain('overscroll-contain');
      expect(code).toContain('max-h-[92dvh]');
      expect(code).toContain('onClick={onClose}');
    });

    it('StudentGamificationPill modal is safe in landscape rotation', () => {
      const code = fs.readFileSync(pillPath, 'utf8');
      expect(code).toContain('overflow-y-auto');
      expect(code).toContain('overscroll-contain');
      expect(code).toContain('max-h-[92dvh]');
    });
  });

  describe('Header Anti-Collision in Mobile Landscape', () => {
    it('keeps secondary tools in the drawer and the menu visible at every width', () => {
      const code = fs.readFileSync(pagePath, 'utf8');
      const header = code.slice(code.indexOf('<header'), code.indexOf('</header>'));
      expect(header).toContain('<NotificationBell');
      expect(header).toContain('<ThemeToggle');
      expect(header.match(/<button\b/g)).toHaveLength(1);
      expect(header).toContain('setIsMobileNavOpen(true)');
      expect(header).toContain('<Menu ');
      expect(header.slice(header.indexOf('<button'), header.indexOf('</button>'))).not.toContain('hidden');
      expect(code).toMatch(/<MobileNavDrawer\s+isOpen=\{isMobileNavOpen\}/);
    });
  });

  describe('Course Rail Touch-Action & Vertical Page Scroll', () => {
    it('uses a responsive vertical grid without touch-pan-x so vertical swipes always scroll the page', () => {
      const catalogSectionPath = path.resolve(__dirname, '../../src/components/portal/SubjectsCatalogSection.tsx');
      const code =
        fs.readFileSync(pagePath, 'utf8') +
        '\n' +
        (fs.existsSync(catalogSectionPath) ? fs.readFileSync(catalogSectionPath, 'utf8') : '');
      expect(code.match(/grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3/g)).toHaveLength(2);
      expect(code).not.toContain('touch-pan-x');
    });
  });

  describe('Arabic Responsive Typography Scale (Device-Aware Tablet & Desktop & Mobile)', () => {
    it('configures device-aware root font-size scale in globals.css', () => {
      const css = fs.readFileSync(globalsCssPath, 'utf8');
      expect(css).toMatch(/^html\s*\{[^}]*font-size: 14\.5px;/m);
      expect(css).toContain('font-size: 17px;');
      expect(css).toContain('font-size: 18px;');
      expect(css).toContain('font-size: 19px;');
      expect(css).toContain('font-size: 20.5px;');
      expect(css).toContain('pointer: coarse');
    });
  });

  describe('Smart Auto-Hiding Header (Maximize Screen Real Estate)', () => {
    const smartHeaderPath = path.resolve(__dirname, '../../src/lib/useSmartHeaderVisibility.ts');
    const lecturePagePath = path.resolve(__dirname, '../../src/app/lecture/page.tsx');

    it('implements useSmartHeaderVisibility with RAF throttling, delta threshold, and top boundary', () => {
      const code = fs.readFileSync(smartHeaderPath, 'utf8');
      expect(code).toContain('export function useSmartHeaderVisibility');
      expect(code).toContain('requestAnimationFrame');
      expect(code).toContain('delta > threshold');
      expect(code).toContain('delta < -threshold');
      expect(code).toContain('currentScrollY <= topBoundary');
    });

    it('applies smart auto-hiding and reveal transitions to header in page.tsx', () => {
      const code = fs.readFileSync(pagePath, 'utf8');
      expect(code).toContain('useSmartHeaderVisibility');
      expect(code).toContain('translate-y-0 opacity-100');
      expect(code).toContain('-translate-y-full opacity-0 pointer-events-none');
    });

    it('applies smart auto-hiding and reveal transitions to header in lecture/page.tsx', () => {
      const code = fs.readFileSync(lecturePagePath, 'utf8');
      expect(code).toContain('useSmartHeaderVisibility');
      expect(code).toContain('translate-y-0 opacity-100');
      expect(code).toContain('-translate-y-full opacity-0 pointer-events-none');
      const menu = code.match(/<button[^]*?onClick=\{\(\) => setIsMobileNavOpen\(true\)\}([^]*?)<Menu /);
      expect(menu?.[1]).toContain('min-w-[44px] min-h-[44px]');
      expect(menu?.[1]).not.toContain('hidden');
      expect(menu?.[1]).toContain('aria-label=');
    });
  });
});

