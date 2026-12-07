# KeyForge Typing Tutor

*Learn touch typing by playing it.*

<p align="center">
  <img src="docs/media/keyforge.webp" width="900"
       alt="A tour of KeyForge Typing Tutor: typing a lesson with live speed and accuracy, the results panel with a per-key heatmap, the seven campaign stages, Timed Sprint, Weak-Key Drill and Custom Text">
</p>

<p align="center">
  <b><a href="https://ubeast.github.io/keyforge-typing-tutor/">Play it now in your browser</a></b>
  &nbsp;·&nbsp; free &nbsp;·&nbsp; no install &nbsp;·&nbsp; no account &nbsp;·&nbsp; nothing leaves your computer
</p>

<p align="center">
  <b>Want it on your own computer?</b> Open the game and click <b>↓ Download</b>.
  You get one file, <code>keyforge.html</code>: double-click it to play, even without internet.
</p>

KeyForge turns learning to type into a game. You type real text while the screen shows your speed,
accuracy and a combo streak, and a colour-coded keyboard shows which finger presses each key. Earn XP,
climb ranks, hit your daily goal and unlock badges. After every run, a per-key heatmap shows which
keys were slow or missed, and the Weak-Key Drill builds practice from exactly those keys.

## A look around

| | |
|---|---|
| ![Typing a lesson with live speed, accuracy and combo, and the finger-colour keyboard](docs/media/play.jpg) | ![The results panel with speed, accuracy, XP, badges and a per-key heatmap](docs/media/results.jpg) |
| **Play.** Type the highlighted text. The next key lights up on the keyboard, coloured by finger. | **Results.** Speed, accuracy and XP, new badges, and a heatmap of every key you used. |
| ![Hovering a campaign stage shows the keys it teaches](docs/media/stages.jpg) | ![Timed Sprint mode](docs/media/sprint.jpg) |
| **Campaign.** Seven stages from the home row to numbers, symbols and code. Hover a stage to see its keys. | **Timed Sprint.** As much as you can in a minute. |
| ![Weak-Key Drill mode](docs/media/weak-key.jpg) | ![Custom Text mode with a box to paste your own text](docs/media/custom.jpg) |
| **Weak-Key Drill.** Practice built from the keys you miss. | **Custom Text.** Paste your own words or code and practice on those. |

## Play it online
https://ubeast.github.io/keyforge-typing-tutor/ (GitHub Pages, served from `index.html` on `main`).
To play offline, click **Download** at the top of the online game. You get one file, `keyforge.html`:
double-click it. No install, no server, no internet. Progress made online does not move to that copy.
Progress is saved in that browser only (`localStorage`, key `keyforge_save_v1`); nothing is sent anywhere.

## How it is built
Plain HTML, CSS and JavaScript, with no build step, no packages and no outside requests:

| File | What it holds |
|---|---|
| `index.html` | The page's markup |
| `src/styles.css` | All styling |
| `src/config.js` | Every setting you might tune: daily goal, XP curve, sprint lengths, combo steps, timings |
| `src/data.js` | The keyboard, finger zones, campaign stages and lessons, sprint sentences, ranks and badges |
| `src/app.js` | The game logic |
| `src/download.js` | The online **Download** button: packs the files above into one `keyforge.html` in the player's browser |

Open `index.html` straight from disk, or serve the folder; both work.

## Test it
`node --test tests/` (Node 18+). The tests read `index.html` as text and check its syntax, that it makes
no network calls (apart from the Download button reading its own site's files), that the single-file
download is complete, and that its stage, key, badge and rank data are consistent (for example that every
character in every prompt can actually be typed).

## Licence
MIT. See `LICENSE`.
