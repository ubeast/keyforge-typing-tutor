# Handoff: keyforge-typing-tutor

_Last updated: 2026-12-07 (end of session). Rewritten at the end of each session; history is in `CHANGELOG.md` and git._

## Where things stand
- The game is `index.html` plus `src/` (`styles.css`, `config.js`, `data.js`, `app.js`), split from one file on 2026-12-06 at the user's request. Settings live in `src/config.js`. Modes: Campaign (7 stages), Timed Sprint, Weak-Key Drill, Custom Text. English only.
- `node --test tests/`: 10 pass (single-file download is complete; every script parses; files load in order; settings consistent; no network or eval; stage data; every prompt character is typable; finger map; badges and ranks; no duplicate close button on the results panel). The test found and fixed one real bug: Stage 5 had an em dash (—) that can't be typed.
- Fixes made after the user's feedback on 2026-12-06: fits the screen without scrolling at laptop sizes; start overlay and any-key start; Enter = next lesson on results; Ctrl/Cmd+Enter starts Custom Text; read-outs ignore the mouse; no flicker on click (a mouse press no longer steals focus); heatmap as clean tiles; stage pop-up on hover; results panel has no duplicate X; last stage/lesson is remembered.
- After the split the real game was played in headless Chrome (typing a lesson, results, Enter for next lesson, stage pop-up, all four modes): no page errors, same screens.
- **Download button** (2026-12-07): online only; saves the game as one `keyforge.html` (`src/download.js`). Pushed 2026-12-07. Its brighter restyle is **committed, not pushed**. The user found and saw the button on the live page; a stale cached `config.js` made the first click fail (clears in about 10 minutes). Checked in headless Chrome with a stand-in web address; not yet clicked on the real page by the user, or tried in Safari.
- Checked in headless Chrome only. **The user's own browser is the real test.** Not checked: Timed Sprint, Weak-Key Drill and sound by eye, phone screens, other browsers, a real person typing a whole stage.
- Media (2026-12-06; the scripts that make it are in `demo/`, git-ignored, on this Mac only): `docs/media/` has the README clip and six screenshots; the animated social image is `docs/social-preview.gif` (717 KB, same style as the Genie playbook's); the 56-second demo video is `output/demo/keyforge-demo.mp4` (git-ignored, 1.5 MB). About text and ten topics are set on GitHub. The social image was uploaded by the user (2026-12-06). The demo video is not published anywhere yet (ask before attaching it to a release).
- Live page: https://ubeast.github.io/keyforge-typing-tutor/ (GitHub Pages from `main`, root; checked identical to `index.html`). License: MIT.
- Git: `main` is pushed to `https://github.com/ubeast/keyforge-typing-tutor` (**public**, the user's decision 2026-12-06). Push guard installed; commits carry the GitHub noreply address, not a personal email.

## Known limits
- English only. The finger guide and keyboard are a US layout.
- Timed Sprint, Weak-Key Drill and Custom Text screens were seen; nobody has typed a full run in them. Sound, phone screens and other browsers not checked.

## Next steps (in order)
1. Push the restyle when the user says so. Then the user: click Download on the live page (and in Safari if handy) and open the saved file.
2. The user's call: add a gentler beginner mode? Publish the demo video?

## Questions for the user
- Add a gentler beginner mode for absolute beginners (KeyForge's first lessons may feel like a lot)?
- Add a backlog row (the AI never edits the Sheet).

## How to run and test
Open `index.html`. `node --test tests/`.
