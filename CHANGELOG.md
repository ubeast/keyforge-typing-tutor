# Changelog: keyforge-typing-tutor

What changed in this project and why, newest first. Add a dated entry at the end of each work
session that changed something. A Mac app build or an artifact publish also gets a line with
its version (standard §1, "App versions"). Never rewrite old entries.

---

## 2026-12-07
- **Download button** on the online game, at the user's request: players get a single `keyforge.html` instead of a ZIP of several files (the user's concern was that would confuse people). The player's browser builds it on click (`src/download.js`), so there is no build step or second copy to keep current. The button is hidden when the game is opened from disk and left out of the download. Below 1180 px wide it shows only the icon, so the header stays on one line. 10 tests pass; clicked in headless Chrome against a stand-in web address, and the saved file opened from disk and accepted typing.
- **Download button made noticeable** (the user found it too easy to overlook): solid blue-purple, with the word showing at every width (replaces the icon-only rule above). The header is tightened below 1180 px to stay on one line at the user's window width (about 1090 px); at 1024 px and narrower it takes two lines.
- README: a note near the top that the game can be downloaded and run on the player's own computer, at the user's request.
- Demo video published as GitHub release `v1.0.0`, then the release and tag **deleted** the same day at the user's request: it only downloaded and didn't play in the browser.
- **Project marked done** and `main` on GitHub locked read-only, at the user's request.

## 2026-12-06
- **Started** as a typing tutor project; the game is KeyForge, a single-file browser game.
- **Edited** on the user's feedback:
  - fits the screen without scrolling at laptop sizes (compact one-line stage cards; the stage's keys moved into a hover pop-up);
  - "click here or press any key to begin" overlay; a mouse press no longer takes focus from the typing box (that caused a flicker on every click);
  - read-outs (level, daily goal, stat cards, keyboard) ignore the mouse; text isn't selectable except in the custom-text box;
  - results panel: Enter = next lesson, the duplicate X and Esc-to-retry removed, per-key heatmap redone as tiles (✓ ~ ⚠ plus the words fast / okay / slow);
  - Custom Text: Ctrl/Cmd+Enter starts; "Restart this text" and "Next text" buttons explained (Next text is off in Custom mode);
  - the last campaign stage and lesson are saved and restored;
  - fixed an untypable em dash in a Stage 5 prompt (found by the new tests).
- **Promoted** to `active/`: git, push guard, `AGENTS.md`, `HANDOFF.md`, `tests/keyforge.test.js` (7 tests).
- **Published** to GitHub as a public repo, `ubeast/typing-tutor`, at the user's request. The first commit was rewritten before pushing to use the GitHub noreply address instead of a personal email. No LICENSE file.
- **Renamed** to `keyforge-typing-tutor` so the folder, the GitHub repo (`ubeast/keyforge-typing-tutor`; the old address redirects), the README title and the page title all use one name. The entry above says `typing-tutor` because that was its name when it was published.
- **Licensed MIT** and turned on **GitHub Pages**: the game now runs in a browser at https://ubeast.github.io/keyforge-typing-tutor/.
- **Marketing media:** README now opens with an animated clip of the real game, six captioned screenshots, an animated social preview GIF (`docs/social-preview.gif`) and a 56-second demo video, all made by `demo/record.mjs`, `demo/social_frames.mjs` and `demo/make_media.py`. Repo About text and ten topics set.
- **Split** the single `index.html` into `index.html` + `src/styles.css`, `src/config.js` (daily goal, XP curve, sprint lengths, combo tiers, timings, storage key), `src/data.js` and `src/app.js`, at the user's request (code standard). Plain script tags, so double-click and GitHub Pages still work. Tests rewritten for the new files (9 pass); a real-browser run showed no page errors and the same screens. `NOTES.md` deleted (a scratch-stage file; HANDOFF.md replaces it). Media re-recorded.
- `demo/` (the scripts that make the README pictures and video) is now git-ignored and removed from the repo, at the user's request. The files stay on the user's Mac; the pictures themselves (`docs/`) stay in the repo.
