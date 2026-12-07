/* KeyForge game data: the finger zones, keyboard layout, campaign stages and their lessons, sprint
   sentences, ranks and badges. Plain data, no logic. Loaded by index.html before app.js, which uses
   these top-level names; tests/keyforge.test.js also reads this file. */
"use strict";

/* ----------------------------------------------------------------------
   1. FINGER ZONES & KEYBOARD GEOMETRY
   ---------------------------------------------------------------------- */
const FINGER_META = {
  lpinky:  { label: "Left Pinky",   color: "var(--f-lpinky)" },
  lring:   { label: "Left Ring",    color: "var(--f-lring)" },
  lmiddle: { label: "Left Middle",  color: "var(--f-lmiddle)" },
  lindex:  { label: "Left Index",   color: "var(--f-lindex)" },
  rindex:  { label: "Right Index",  color: "var(--f-rindex)" },
  rmiddle: { label: "Right Middle", color: "var(--f-rmiddle)" },
  rring:   { label: "Right Ring",   color: "var(--f-rring)" },
  rpinky:  { label: "Right Pinky",  color: "var(--f-rpinky)" },
  thumb:   { label: "Thumbs",       color: "var(--f-thumb)" }
};

const KEYBOARD_ROWS = [
  [
    { code: "Backquote", main: "`", shift: "~", finger: "lpinky" },
    { code: "Digit1", main: "1", shift: "!", finger: "lpinky" },
    { code: "Digit2", main: "2", shift: "@", finger: "lring" },
    { code: "Digit3", main: "3", shift: "#", finger: "lmiddle" },
    { code: "Digit4", main: "4", shift: "$", finger: "lindex" },
    { code: "Digit5", main: "5", shift: "%", finger: "lindex" },
    { code: "Digit6", main: "6", shift: "^", finger: "rindex" },
    { code: "Digit7", main: "7", shift: "&", finger: "rindex" },
    { code: "Digit8", main: "8", shift: "*", finger: "rmiddle" },
    { code: "Digit9", main: "9", shift: "(", finger: "rring" },
    { code: "Digit0", main: "0", shift: ")", finger: "rpinky" },
    { code: "Minus", main: "-", shift: "_", finger: "rpinky" },
    { code: "Equal", main: "=", shift: "+", finger: "rpinky" },
    { code: "Backspace", main: "⌫", shift: "", finger: "rpinky", width: "w-2" }
  ],
  [
    { code: "Tab", main: "Tab", shift: "", finger: "lpinky", width: "w-1-5" },
    { code: "KeyQ", main: "q", shift: "Q", finger: "lpinky" },
    { code: "KeyW", main: "w", shift: "W", finger: "lring" },
    { code: "KeyE", main: "e", shift: "E", finger: "lmiddle" },
    { code: "KeyR", main: "r", shift: "R", finger: "lindex" },
    { code: "KeyT", main: "t", shift: "T", finger: "lindex" },
    { code: "KeyY", main: "y", shift: "Y", finger: "rindex" },
    { code: "KeyU", main: "u", shift: "U", finger: "rindex" },
    { code: "KeyI", main: "i", shift: "I", finger: "rmiddle" },
    { code: "KeyO", main: "o", shift: "O", finger: "rring" },
    { code: "KeyP", main: "p", shift: "P", finger: "rpinky" },
    { code: "BracketLeft", main: "[", shift: "{", finger: "rpinky" },
    { code: "BracketRight", main: "]", shift: "}", finger: "rpinky" },
    { code: "Backslash", main: "\\", shift: "|", finger: "rpinky", width: "w-1-5" }
  ],
  [
    { code: "CapsLock", main: "Caps", shift: "", finger: "lpinky", width: "w-1-75" },
    { code: "KeyA", main: "a", shift: "A", finger: "lpinky" },
    { code: "KeyS", main: "s", shift: "S", finger: "lring" },
    { code: "KeyD", main: "d", shift: "D", finger: "lmiddle" },
    { code: "KeyF", main: "f", shift: "F", finger: "lindex" },
    { code: "KeyG", main: "g", shift: "G", finger: "lindex" },
    { code: "KeyH", main: "h", shift: "H", finger: "rindex" },
    { code: "KeyJ", main: "j", shift: "J", finger: "rindex" },
    { code: "KeyK", main: "k", shift: "K", finger: "rmiddle" },
    { code: "KeyL", main: "l", shift: "L", finger: "rring" },
    { code: "Semicolon", main: ";", shift: ":", finger: "rpinky" },
    { code: "Quote", main: "'", shift: '"', finger: "rpinky" },
    { code: "Enter", main: "Enter", shift: "", finger: "rpinky", width: "w-2-25" }
  ],
  [
    { code: "ShiftLeft", main: "Shift", shift: "", finger: "lpinky", width: "w-2-25" },
    { code: "KeyZ", main: "z", shift: "Z", finger: "lpinky" },
    { code: "KeyX", main: "x", shift: "X", finger: "lring" },
    { code: "KeyC", main: "c", shift: "C", finger: "lmiddle" },
    { code: "KeyV", main: "v", shift: "V", finger: "lindex" },
    { code: "KeyB", main: "b", shift: "B", finger: "lindex" },
    { code: "KeyN", main: "n", shift: "N", finger: "rindex" },
    { code: "KeyM", main: "m", shift: "M", finger: "rindex" },
    { code: "Comma", main: ",", shift: "<", finger: "rmiddle" },
    { code: "Period", main: ".", shift: ">", finger: "rring" },
    { code: "Slash", main: "/", shift: "?", finger: "rpinky" },
    { code: "ShiftRight", main: "Shift", shift: "", finger: "rpinky", width: "w-2-25" }
  ],
  [
    { code: "Space", main: "Space", shift: "", finger: "thumb", width: "w-space" }
  ]
];

// Build fast character -> key lookup map
const CHAR_TO_KEY = {};
KEYBOARD_ROWS.flat().forEach(k => {
  if (k.code === "Space") {
    CHAR_TO_KEY[" "] = { ...k, needsShift: false };
  } else if (k.main.length === 1) {
    CHAR_TO_KEY[k.main] = { ...k, needsShift: false };
    if (k.shift) {
      CHAR_TO_KEY[k.shift] = { ...k, needsShift: true };
    }
  }
});

/* ----------------------------------------------------------------------
   2. CURRICULUM STAGES, SPRINT CORPUS & ACHIEVEMENT DEFINITIONS
   ---------------------------------------------------------------------- */
const CAMPAIGN_STAGES = [
  {
    id: "home-row",
    num: "Stage 1",
    title: "Home Row Foundation",
    keysLabel: "a s d f j k l ;",
    prompts: [
      "fff jjj ddd kkk sss lll aaa ;;; fff jjj ddd kkk sss lll aaa ;;;",
      "asdf jkl; asdf jkl; dad sad lad fad; ask all fall salad; salsa flask;",
      "a sad lad asks dad; all fall salads add a dash; jada falls; flask;",
      "glad half shall glass; ask a lass; dad had a salad; add all flasks;"
    ]
  },
  {
    id: "top-row",
    num: "Stage 2",
    title: "Top Row Reach",
    keysLabel: "q w e r t y u i o p",
    prompts: [
      "frf juj ded kik sws lol aqa ;p; ftf jyj fvf jmj",
      "we were quiet; write your poetry; try to type with pure poise;",
      "our power tower requires true effort; quit your worry; keep typing;",
      "jupiter orbits quietly; four reporters wrote witty stories today;"
    ]
  },
  {
    id: "bottom-row",
    num: "Stage 3",
    title: "Bottom Row Reach",
    keysLabel: "z x c v b n m , . /",
    prompts: [
      "fvf jmj fbf jnj dcd k,k sxs l.l aza ;/; calm zoom box",
      "zebra cubs climb five vibrant mountains; brave men move bronze boxes;",
      "civic banners cover every avenue; next November brings crisp breezes;",
      "amazing jazz bands combine saxophone, bass, and vibrant percussion;"
    ]
  },
  {
    id: "shift-punct",
    num: "Stage 4",
    title: "Shift & Punctuation",
    keysLabel: "A-Z , . ? ! ' \" :",
    prompts: [
      "Hello, World! Practice makes permanent, so focus on clean rhythm.",
      '"Where are we going?" asked Maya. "To master touch typing!" replied Leo.',
      "Note: Precision first, speed second; don't look down at your hands!",
      "New York, Tokyo, and London: three vibrant cities that never sleep."
    ]
  },
  {
    id: "numbers-symbols",
    num: "Stage 5",
    title: "Numbers & Symbols",
    keysLabel: "1-0 @ # $ % & * ( )",
    prompts: [
      "1024 + 2048 = 3072; Order #8492 costs $49.95 (including 8% tax).",
      "Use 2FA & strong passwords like Tr0ub4dor&3! to protect 100% of accounts.",
      "Flight #742 departs at 08:45 AM from Gate B12 - arrive 90 mins early!",
      "Discount code SAVE25 gives 25% off orders over $150.00 @ checkout."
    ]
  },
  {
    id: "code-brackets",
    num: "Stage 6",
    title: "Code & Brackets",
    keysLabel: "{ } [ ] ( ) => ; <>",
    prompts: [
      "const calcWpm = (chars, mins) => Math.round((chars / 5) / mins);",
      "if (score >= 95 && errors === 0) { unlockBadge('precision'); }",
      "const keys = ['a', 's', 'd', 'f'].map((k) => k.toUpperCase());",
      "export default function App({ user }) { return <div>{user.name}</div>; }"
    ]
  },
  {
    id: "speed-mastery",
    num: "Stage 7",
    title: "Speed Mastery",
    keysLabel: "Full Fluency Flow",
    prompts: [
      "Touch typing transforms your keyboard from an obstacle into a direct conduit for thought and creativity.",
      "Rhythm and relaxation unlock top velocity; keep your wrists neutral, shoulders loose, and eyes fixed ahead.",
      "Every deliberate keystroke reinforces neural pathways until complex words flow effortlessly at eighty words per minute.",
      "True mastery balances blazing speed with surgical accuracy under pressure, turning practice into instinct."
    ]
  }
];

const SPRINT_SENTENCES = [
  "The quick brown fox jumps over the lazy dog while keeping steady posture and relaxed wrists.",
  "Consistent daily practice builds lasting muscle memory faster than occasional marathon sessions.",
  "Great typists read one word ahead of their fingers, letting rhythm carry them across every line.",
  "Accuracy is the foundation of speed; when you eliminate backspaces, your net pace surges naturally.",
  "Modern software engineering blends clear problem solving with fluent, expressive keyboard control.",
  "Focus on returning your index fingers to the tactile bumps on F and J after every reach.",
  "Small improvements compounded over thirty days produce dramatic gains in fluency and confidence.",
  "Keep your elbows comfortably at your sides and let your fingers curve naturally over the home row."
];

const RANKS = [
  { minLevel: 1,  title: "Novice Typist" },
  { minLevel: 3,  title: "Apprentice" },
  { minLevel: 6,  title: "Swift Keystroker" },
  { minLevel: 10, title: "Rhythm Virtuoso" },
  { minLevel: 15, title: "Touch Master" },
  { minLevel: 22, title: "Grandmaster Typist" }
];

const BADGES = [
  { id: "first_clean", icon: "✨", name: "First Clean Run", desc: "Complete any exercise with 100% accuracy." },
  { id: "wpm_40",      icon: "🚀", name: "40 WPM Club", desc: "Reach 40+ Net WPM in a session." },
  { id: "wpm_60",      icon: "⚡", name: "60 WPM Velocity", desc: "Reach 60+ Net WPM in a session." },
  { id: "wpm_80",      icon: "🔥", name: "80 WPM Blazing", desc: "Reach 80+ Net WPM in a session." },
  { id: "precision_98",icon: "🎯", name: "Surgical Precision", desc: "Finish a run with 98%+ accuracy (min 40 chars)." },
  { id: "streak_50",   icon: "⛓️", name: "50-Key Streak", desc: "Hit 50 consecutive keys without an error." },
  { id: "home_hero",   icon: "🏠", name: "Home Row Hero", desc: "Complete Stage 1: Home Row Foundation." },
  { id: "weak_conq",   icon: "🧠", name: "Weak-Key Conqueror", desc: "Complete an adaptive Weak-Key Drill." }
];
