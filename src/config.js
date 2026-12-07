/* KeyForge settings: every number or key you might want to tune lives here, not in the game logic.
   Loaded by index.html first; src/data.js and src/app.js use these top-level names. */
"use strict";

// Browser storage key for saved progress. Changing it starts every player from zero, so don't,
// unless the saved shape changes in a way old saves can't be read.
const STORAGE_KEY = "keyforge_save_v1";

// Name of the single file the online "Download" button saves.
const DOWNLOAD_FILE_NAME = "keyforge.html";

// Enter is ignored this long after the results panel opens, so a key still being held from the
// lesson doesn't skip the results.
const SUMMARY_ENTER_DELAY_MS = 400;

// How long a pop-up message ("toast") stays on screen.
const TOAST_MS = 2800;

// Characters typed per day that fill the daily goal bar.
const DAILY_GOAL_CHARS = 1500;

// XP needed for level 1, and the growth of each later level (250, 295, 348, ...).
const XP_FIRST_LEVEL = 250;
const XP_LEVEL_GROWTH = 1.18;

// Timed Sprint: the lengths offered (seconds), the one chosen first, and how many words of text
// to prepare per second (more than anyone can type, so the text never runs out).
const SPRINT_DURATIONS_SEC = [30, 60, 120];
const DEFAULT_SPRINT_SEC = 30;
const SPRINT_WORDS_PER_SEC = 2;
// If a sprint's text is nearly used up, this many more words are added.
const SPRINT_REFILL_WORDS = 35;

// Combo streak (keys in a row without a mistake): at each step the XP multiplier rises.
// Must be in ascending order. The last step is "max overdrive".
const COMBO_TIERS = [
  { streak: 10, multiplier: 1.25 },
  { streak: 25, multiplier: 1.5 },
  { streak: 50, multiplier: 2.0 },
  { streak: 100, multiplier: 2.5 },
];

// Results heatmap: keys that need practice first, and the word under each tile. "Slow" is used
// because a key can be 100% accurate and still slow.
const HEAT_ORDER = { "heat-slow": 0, "heat-mid": 1, "heat-fast": 2 };
const HEAT_WORD = { "heat-slow": "slow", "heat-mid": "okay", "heat-fast": "fast" };
