# STATE.md — BSU Math AI Portal

## Current goal
Release the verified Arabic study UI through the existing Cloudflare Pages main-branch integration. Frontend only. No AWS restart or data migration.

## Completed
- Frontend commit `692dd0cbf561e89df611f50fdf70ca6cc5024ee6` on top of `88228791ac1ad97900c6ba8f43072037f1bc9a92` (previous Pages deployment `c975a2dc-a077-4666-9819-9a873514bd85`).
- Four palettes, control outlines and scrolling equations in `frontend/src/app/globals.css` and `frontend/src/components/MathRenderer.tsx` (MathRenderer).
- Lecture navigation, audio, guide width and footer in `frontend/src/app/lecture/page.tsx`. Video controls in `frontend/src/components/PortalVideoPlayer.tsx` (PortalVideoPlayer).
- Quiz layout, focus and answer feedback in `frontend/src/components/lecture/LectureQuizEngine.tsx` (LectureQuizEngine). Shared navigateRtlTabs in `frontend/src/lib/rtl-tabs.ts` also used by `frontend/src/components/portal/ActiveSubjectLecturesSection.tsx`.
- Guide levels, cards, map and calculator in `frontend/src/components/StudyGuideViewer.tsx`, `frontend/src/components/FlashcardsViewer.tsx`, `frontend/src/components/lecture/MindMapViewer.tsx` and `frontend/src/components/MathScratchpadModal.tsx`.
- Reporting in `frontend/src/app/layout.tsx`, `frontend/src/components/IssueReportWidget.tsx` and `frontend/src/components/MobileNavDrawer.tsx`. The trigger stays in normal flow at all widths. A floating fallback still clipped the home link at 1600px with responsive root font sizing. Notifications in `frontend/src/components/NotificationBell.tsx`.
- Local production export verified against subject 10 and lecture 89. Compared all four themes at 390, 820 and 1280 CSS pixels, with extra narrow checks at 320 and 360. Typecheck passed, Vitest 188/188 in 27 files, Next export 18/18.
- Prior maintenance context remains in `8822879:STATE.md`. Retain lecture replacements, original PDFs, progress and quiz data.

## In progress / blockers
Initial release `0baed29` (Pages `822805ad`) verified live in guest mode including audio, video, review, guide, and reporting. Follow-up footer geometry verified at 320, 390, 820, 1280, 1599, 1600 and 1920px with all frontend checks passing. Check the GitHub Cloudflare Pages result for the current main SHA before considering a manual release. Do not issue a second deployment.

## Exact next step
Confirm the latest Pages SHA on bsumath.bond in guest mode. Check /subject?id=10 → /lecture?id=89, playback, quiz, guide, report and home link. For rollback use the previous Pages deployment above.
