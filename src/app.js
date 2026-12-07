(() => {
  "use strict";


  /* ----------------------------------------------------------------------
     3. PERSISTENT STATE (localStorage)
     ---------------------------------------------------------------------- */
  function getTodayKey() {
    return new Date().toISOString().slice(0, 10);
  }

  function loadState() {
    const defaults = {
      xp: 0,
      completedStages: [],
      unlockedBadges: [],
      keyStats: {}, // { char: { hits: number, errors: number, totalMs: number } }
      daily: { date: getTodayKey(), chars: 0 },
      position: { stageIndex: 0, promptIndex: 0 }, // last campaign stage/lesson the player was on
      settings: { sound: true, showLegend: true }
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      const merged = { ...defaults, ...parsed };
      if (!merged.daily || merged.daily.date !== getTodayKey()) {
        merged.daily = { date: getTodayKey(), chars: 0 };
      }
      return merged;
    } catch {
      return defaults;
    }
  }

  let profile = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch (e) {
      console.warn("Unable to save progress to localStorage:", e);
    }
  }

  /* ----------------------------------------------------------------------
     4. WEB AUDIO API TACTILE SOUND SYNTHESIZER
     ---------------------------------------------------------------------- */
  class SoundEngine {
    constructor() {
      this.ctx = null;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume();
      }
    }

    playKeystroke(isSpace = false) {
      if (!profile.settings.sound) return;
      this.ensureContext();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      // Crisp mechanical switch thock + click transient
      osc.type = "triangle";
      const baseFreq = isSpace ? 135 : 210 + Math.random() * 35;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.045);

      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    }

    playError() {
      if (!profile.settings.sound) return;
      this.ensureContext();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.linearRampToValueAtTime(95, now + 0.11);

      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    }

    playMilestone() {
      if (!profile.settings.sound) return;
      this.ensureContext();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + i * 0.05);
        gain.gain.setValueAtTime(0.08, now + i * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.18);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + i * 0.05);
        osc.stop(now + i * 0.05 + 0.19);
      });
    }

    playComplete() {
      if (!profile.settings.sound) return;
      this.ensureContext();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + i * 0.075);
        gain.gain.setValueAtTime(0.12, now + i * 0.075);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.32);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + i * 0.075);
        osc.stop(now + i * 0.075 + 0.34);
      });
    }
  }

  const sound = new SoundEngine();

  /* ----------------------------------------------------------------------
     5. RUNTIME SESSION STATE
     ---------------------------------------------------------------------- */
  const session = {
    mode: "campaign",          // "campaign" | "timed" | "weak" | "custom"
    stageIndex: 0,             // restored from the saved position just after this object
    promptIndex: 0,
    sprintDuration: DEFAULT_SPRINT_SEC,
    customText: "const forgeSkill = (practice) => practice * 100;\nKeep your eyes on the screen and let your fingers find the home row.",

    prompt: "",
    charStates: [],            // "pending" | "correct" | "incorrect"
    cursor: 0,

    started: false,
    finished: false,
    startTime: 0,
    lastKeyTime: 0,
    timerInterval: null,

    totalKeystrokes: 0,
    correctKeystrokes: 0,
    errorCount: 0,
    streak: 0,
    maxStreak: 0,

    // Per-run key metrics for post-run heatmap
    runKeyMetrics: {}          // { char: { hits, errors, totalMs } }
  };

  /* ----------------------------------------------------------------------
     6. DOM REFERENCES
     ---------------------------------------------------------------------- */
  const el = {
    hudLevel: document.getElementById("hud-level"),
    hudRank: document.getElementById("hud-rank"),
    hudXpText: document.getElementById("hud-xp-text"),
    hudXpBar: document.getElementById("hud-xp-bar"),
    hudDailyText: document.getElementById("hud-daily-text"),
    hudDailyBar: document.getElementById("hud-daily-bar"),

    btnSound: document.getElementById("btn-sound"),
    soundIcon: document.getElementById("sound-icon"),
    btnLegend: document.getElementById("btn-legend"),
    btnBadges: document.getElementById("btn-badges"),
    badgeCount: document.getElementById("badge-count"),

    modeTabs: document.querySelectorAll(".mode-tab"),
    subControls: document.getElementById("sub-controls"),
    campaignStrip: document.getElementById("campaign-strip"),

    statWpm: document.getElementById("stat-wpm"),
    statRaw: document.getElementById("stat-raw"),
    statAcc: document.getElementById("stat-acc"),
    statErrors: document.getElementById("stat-errors"),
    timerLabel: document.getElementById("timer-label"),
    statTime: document.getElementById("stat-time"),
    statProgress: document.getElementById("stat-progress"),
    statMult: document.getElementById("stat-mult"),
    statStreak: document.getElementById("stat-streak"),
    statNextMilestone: document.getElementById("stat-next-milestone"),
    statHeatBar: document.getElementById("stat-heat-bar"),

    typingArena: document.getElementById("typing-arena"),
    arenaStageTag: document.getElementById("arena-stage-tag"),
    arenaLessonTitle: document.getElementById("arena-lesson-title"),
    cueDot: document.getElementById("cue-dot"),
    cueText: document.getElementById("cue-text"),
    promptViewport: document.getElementById("prompt-viewport"),
    focusOverlay: document.getElementById("focus-overlay"),
    hiddenInput: document.getElementById("hidden-input"),
    btnRestart: document.getElementById("btn-restart"),
    btnNewPrompt: document.getElementById("btn-new-prompt"),

    fingerLegend: document.getElementById("finger-legend"),
    keyboardWrapper: document.getElementById("keyboard-wrapper"),

    summaryModal: document.getElementById("summary-modal"),
    sumTitle: document.getElementById("sum-title"),
    sumSubtitle: document.getElementById("sum-subtitle"),
    sumWpm: document.getElementById("sum-wpm"),
    sumAcc: document.getElementById("sum-acc"),
    sumStreak: document.getElementById("sum-streak"),
    sumXp: document.getElementById("sum-xp"),
    sumNewBadges: document.getElementById("sum-new-badges"),
    sumBadgesList: document.getElementById("sum-badges-list"),
    sumHeatmap: document.getElementById("sum-heatmap"),
    sumBtnWeak: document.getElementById("sum-btn-weak"),
    sumBtnRetry: document.getElementById("sum-btn-retry"),
    sumBtnNext: document.getElementById("sum-btn-next"),

    badgesModal: document.getElementById("badges-modal"),
    closeBadges: document.getElementById("close-badges"),
    badgesGrid: document.getElementById("badges-grid"),

    customModal: document.getElementById("custom-modal"),
    closeCustom: document.getElementById("close-custom"),
    customTextarea: document.getElementById("custom-textarea"),
    btnSampleCode: document.getElementById("btn-sample-code"),
    btnStartCustom: document.getElementById("btn-start-custom"),

    toastContainer: document.getElementById("toast-container")
  };

  /* ----------------------------------------------------------------------
     7. UI UTILITIES & PROGRESSION CALCULATIONS
     ---------------------------------------------------------------------- */
  function showToast(message) {
    const div = document.createElement("div");
    div.className = "toast";
    div.textContent = message;
    el.toastContainer.appendChild(div);
    setTimeout(() => {
      div.style.opacity = "0";
      div.style.transform = "translateY(8px)";
      div.style.transition = "all 0.2s ease";
      setTimeout(() => div.remove(), 220);
    }, TOAST_MS);
  }

  function getLevelInfo(xp) {
    // Progressive XP curve (see XP_FIRST_LEVEL and XP_LEVEL_GROWTH in config.js)
    let level = 1;
    let remaining = xp;
    let needed = XP_FIRST_LEVEL;
    while (remaining >= needed) {
      remaining -= needed;
      level++;
      needed = Math.round(XP_FIRST_LEVEL * Math.pow(XP_LEVEL_GROWTH, level - 1));
    }
    let rank = RANKS[0].title;
    for (const r of RANKS) {
      if (level >= r.minLevel) rank = r.title;
    }
    return { level, rank, currentXp: remaining, neededXp: needed };
  }

  function updateProfileHUD() {
    const info = getLevelInfo(profile.xp);
    el.hudLevel.textContent = `LVL ${info.level}`;
    el.hudRank.textContent = info.rank;
    el.hudXpText.textContent = `${info.currentXp} / ${info.neededXp} XP`;
    el.hudXpBar.style.width = `${Math.min(100, (info.currentXp / info.neededXp) * 100)}%`;

    const dailyGoal = DAILY_GOAL_CHARS;
    const dailyChars = profile.daily.chars || 0;
    el.hudDailyText.textContent = `${dailyChars} / ${dailyGoal}`;
    el.hudDailyBar.style.width = `${Math.min(100, (dailyChars / dailyGoal) * 100)}%`;

    el.badgeCount.textContent = `${profile.unlockedBadges.length}/${BADGES.length}`;

    // Sync toggle buttons
    el.btnSound.classList.toggle("active", profile.settings.sound);
    el.soundIcon.textContent = profile.settings.sound ? "🔊" : "🔇";

    el.btnLegend.classList.toggle("active", profile.settings.showLegend);
    el.fingerLegend.classList.toggle("hidden", !profile.settings.showLegend);
    el.keyboardWrapper.classList.toggle("no-zones", !profile.settings.showLegend);
  }

  /* ----------------------------------------------------------------------
     8. BUILD INTERACTIVE KEYBOARD & FINGER LEGEND
     ---------------------------------------------------------------------- */
  const keyElementsByCode = {};

  function buildKeyboard() {
    // Finger Legend
    el.fingerLegend.innerHTML = Object.entries(FINGER_META)
      .map(([, meta]) => `
        <span class="legend-item">
          <span class="legend-swatch" style="background:${meta.color};"></span>
          <span>${meta.label}</span>
        </span>
      `).join("");

    // Keyboard Keys
    el.keyboardWrapper.innerHTML = "";
    KEYBOARD_ROWS.forEach(row => {
      const rowDiv = document.createElement("div");
      rowDiv.className = "kb-row";

      row.forEach(keyObj => {
        const cap = document.createElement("div");
        cap.className = `key-cap ${keyObj.width || ""}`;
        cap.dataset.code = keyObj.code;
        cap.style.setProperty("--zone-color", FINGER_META[keyObj.finger].color);

        if (keyObj.shift) {
          cap.innerHTML = `<span class="sub-glyph">${escapeHtml(keyObj.shift)}</span><span class="main-glyph">${escapeHtml(keyObj.main.toUpperCase())}</span>`;
        } else {
          cap.innerHTML = `<span class="main-glyph">${escapeHtml(keyObj.main.length === 1 ? keyObj.main.toUpperCase() : keyObj.main)}</span>`;
        }

        rowDiv.appendChild(cap);
        keyElementsByCode[keyObj.code] = cap;
      });

      el.keyboardWrapper.appendChild(rowDiv);
    });
  }

  function escapeHtml(str) {
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function updateTargetKeyHighlight() {
    // Remove old targets
    Object.values(keyElementsByCode).forEach(cap => cap.classList.remove("target"));

    if (session.finished || session.cursor >= session.prompt.length) {
      el.cueText.textContent = "Complete!";
      return;
    }

    const nextChar = session.prompt[session.cursor];
    const lookup = CHAR_TO_KEY[nextChar];

    if (lookup) {
      const cap = keyElementsByCode[lookup.code];
      if (cap) cap.classList.add("target");

      if (lookup.needsShift) {
        const shiftCode = lookup.finger.startsWith("l") ? "ShiftRight" : "ShiftLeft";
        if (keyElementsByCode[shiftCode]) {
          keyElementsByCode[shiftCode].classList.add("target");
        }
      }

      const fingerInfo = FINGER_META[lookup.finger];
      el.cueDot.style.background = fingerInfo.color;
      const displayChar = nextChar === " " ? "Spacebar" : `'${nextChar}'`;
      el.cueText.textContent = `Next: ${fingerInfo.label}${lookup.needsShift ? " + Shift" : ""} → ${displayChar}`;
    } else {
      el.cueDot.style.background = "var(--accent-primary)";
      el.cueText.textContent = `Next: '${nextChar}'`;
    }
  }

  function flashKeyFeedback(code, isCorrect) {
    const cap = keyElementsByCode[code];
    if (!cap) return;
    const cls = isCorrect ? "hit-ok" : "hit-err";
    cap.classList.remove("hit-ok", "hit-err");
    void cap.offsetWidth; // trigger reflow for repeated hits
    cap.classList.add(cls);
    setTimeout(() => cap.classList.remove(cls), 180);
  }

  /* ----------------------------------------------------------------------
     9. WEAK-KEY ANALYZER & ADAPTIVE DRILL GENERATOR
     ---------------------------------------------------------------------- */
  function getWeakKeys(limit = 6) {
    const entries = Object.entries(profile.keyStats)
      .filter(([ch, st]) => ch !== " " && (st.hits + st.errors) >= 3)
      .map(([ch, st]) => {
        const total = st.hits + st.errors;
        const errRate = st.errors / total;
        const avgMs = st.hits > 0 ? st.totalMs / st.hits : 400;
        // Composite weakness score: error rate weighted heavily + latency
        const weakness = errRate * 100 + Math.max(0, (avgMs - 140) / 8);
        return { char: ch, errRate, avgMs, weakness };
      })
      .sort((a, b) => b.weakness - a.weakness);

    if (entries.length === 0) {
      // Default challenging keys for new users
      return ["e", "r", "t", "i", "o", "n"];
    }
    return entries.slice(0, limit).map(e => e.char);
  }

  function generateWeakKeyDrill() {
    const weak = getWeakKeys(5);
    const anchorPool = ["a", "s", "d", "f", "j", "k", "l", "e", "t", "o"];
    const chunks = [];

    // Warm-up rhythm pairs
    weak.forEach(k => {
      const anchor = anchorPool[Math.floor(Math.random() * anchorPool.length)];
      chunks.push(`${k}${k}${anchor}${k}`, `${anchor}${k}${anchor}${k}`);
    });

    // Pseudo-word combinations emphasizing weak keys
    for (let i = 0; i < 16; i++) {
      const len = 4 + (i % 3);
      let word = "";
      for (let j = 0; j < len; j++) {
        const pool = (j % 2 === 0) ? weak : anchorPool;
        word += pool[Math.floor(Math.random() * pool.length)];
      }
      chunks.push(word);
    }

    return {
      weakKeys: weak,
      text: chunks.join(" ")
    };
  }

  function generateSprintText(wordCount) {
    const shuffled = [...SPRINT_SENTENCES].sort(() => Math.random() - 0.5);
    let combined = shuffled.join(" ");
    while (combined.split(" ").length < wordCount) {
      combined += " " + SPRINT_SENTENCES[Math.floor(Math.random() * SPRINT_SENTENCES.length)];
    }
    return combined;
  }

  /* ----------------------------------------------------------------------
     10. CAMPAIGN & MODE RENDERING
     ---------------------------------------------------------------------- */
  /* Pop-up with a stage's full name and keys, placed under its card (above it if there is no room below). */
  function showStagePop(card) {
    const st = CAMPAIGN_STAGES[Number(card.dataset.stageIdx)];
    const pop = document.getElementById("stage-pop");
    const done = profile.completedStages.includes(st.id);
    pop.innerHTML = `
      <div class="pop-num">${escapeHtml(st.num)}</div>
      <div class="pop-title">${escapeHtml(st.title)}</div>
      <div class="pop-keys">${escapeHtml(st.keysLabel)}</div>
      <div class="pop-state">${done ? "✓ Completed" : "Not completed yet"} • ${st.prompts.length} lessons</div>`;
    const r = card.getBoundingClientRect();
    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    const left = Math.min(Math.max(8, r.left + r.width / 2 - pw / 2), window.innerWidth - pw - 8);
    const below = r.bottom + 8 + ph <= window.innerHeight;
    pop.style.left = `${left}px`;
    pop.style.top = `${below ? r.bottom + 8 : r.top - ph - 8}px`;
    pop.classList.add("show");
    pop.setAttribute("aria-hidden", "false");
  }

  function hideStagePop() {
    const pop = document.getElementById("stage-pop");
    pop.classList.remove("show");
    pop.setAttribute("aria-hidden", "true");
  }

  function renderCampaignStrip() {
    if (session.mode !== "campaign") {
      el.campaignStrip.style.display = "none";
      return;
    }
    el.campaignStrip.style.display = "grid";
    el.campaignStrip.innerHTML = CAMPAIGN_STAGES.map((st, idx) => {
      const isCompleted = profile.completedStages.includes(st.id);
      const isActive = idx === session.stageIndex;
      return `
        <button class="stage-card ${isActive ? "active" : ""} ${isCompleted ? "completed" : ""}" data-stage-idx="${idx}">
          <div class="stage-num">${st.num}</div>
          <div class="stage-name">${st.title}</div>
          <div class="stage-keys">${escapeHtml(st.keysLabel)}</div>
        </button>
      `;
    }).join("");

    el.campaignStrip.querySelectorAll(".stage-card").forEach(btn => {
      btn.addEventListener("mouseenter", () => showStagePop(btn));
      btn.addEventListener("focus", () => showStagePop(btn));
      btn.addEventListener("mouseleave", hideStagePop);
      btn.addEventListener("blur", hideStagePop);
      btn.addEventListener("click", () => {
        hideStagePop();
        session.stageIndex = Number(btn.dataset.stageIdx);
        session.promptIndex = 0;
        startNewSession();
      });
    });
  }

  function renderSubControls() {
    if (session.mode === "campaign") {
      const stage = CAMPAIGN_STAGES[session.stageIndex];
      el.subControls.innerHTML = `
        <span style="font-size:0.8rem; color:var(--text-secondary);">Drill:</span>
        <select class="styled-select" id="drill-select" aria-label="Select Stage Drill">
          ${stage.prompts.map((_, i) => `
            <option value="${i}" ${i === session.promptIndex ? "selected" : ""}>Lesson ${i + 1} of ${stage.prompts.length}</option>
          `).join("")}
        </select>
      `;
      document.getElementById("drill-select").addEventListener("change", (e) => {
        session.promptIndex = Number(e.target.value);
        startNewSession();
      });
    } else if (session.mode === "timed") {
      el.subControls.innerHTML = `
        <div class="pill-group" role="group" aria-label="Sprint Duration">
          ${SPRINT_DURATIONS_SEC.map(sec => `
            <button class="pill-btn ${session.sprintDuration === sec ? "active" : ""}" data-sec="${sec}">${sec}s</button>
          `).join("")}
        </div>
      `;
      el.subControls.querySelectorAll(".pill-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          session.sprintDuration = Number(btn.dataset.sec);
          startNewSession();
        });
      });
    } else if (session.mode === "weak") {
      const weak = getWeakKeys(5);
      el.subControls.innerHTML = `
        <span style="font-size:0.8rem; color:var(--text-secondary);">Target Keys:</span>
        <span style="font-family:var(--font-mono); font-weight:800; color:var(--warning); background:rgba(245,158,11,0.14); padding:0.25rem 0.6rem; border-radius:6px;">
          ${weak.map(k => k.toUpperCase()).join("  ")}
        </span>
      `;
    } else if (session.mode === "custom") {
      el.subControls.innerHTML = `
        <button class="icon-btn" id="btn-edit-custom">✏️ Edit Custom Text</button>
      `;
      document.getElementById("btn-edit-custom").addEventListener("click", () => {
        el.customTextarea.value = session.customText;
        el.customModal.classList.add("open");
      });
    }
  }

  /* ----------------------------------------------------------------------
     11. SESSION INITIALIZATION & PROMPT RENDERING
     ---------------------------------------------------------------------- */
  function startNewSession(advancePrompt = false) {
    clearInterval(session.timerInterval);
    session.timerInterval = null;

    if (session.mode === "campaign") {
      const stage = CAMPAIGN_STAGES[session.stageIndex];
      if (advancePrompt) {
        session.promptIndex = (session.promptIndex + 1) % stage.prompts.length;
      }
      session.prompt = stage.prompts[session.promptIndex];
      el.arenaStageTag.textContent = `${stage.num} • Lesson ${session.promptIndex + 1}/${stage.prompts.length}`;
      el.arenaLessonTitle.textContent = stage.title;
      el.timerLabel.textContent = "Elapsed";
    } else if (session.mode === "timed") {
      session.prompt = generateSprintText(session.sprintDuration * SPRINT_WORDS_PER_SEC);
      el.arenaStageTag.textContent = `Timed Sprint (${session.sprintDuration}s)`;
      el.arenaLessonTitle.textContent = "Beat Your Personal Record";
      el.timerLabel.textContent = "Remaining";
    } else if (session.mode === "weak") {
      const drill = generateWeakKeyDrill();
      session.prompt = drill.text;
      el.arenaStageTag.textContent = "Adaptive AI Drill";
      el.arenaLessonTitle.textContent = `Targeting: ${drill.weakKeys.join(", ").toUpperCase()}`;
      el.timerLabel.textContent = "Elapsed";
    } else if (session.mode === "custom") {
      const clean = session.customText.replace(/\r\n/g, "\n").replace(/\n+/g, " ").trim();
      session.prompt = clean || "Type your custom passage here.";
      el.arenaStageTag.textContent = "Custom Mode";
      el.arenaLessonTitle.textContent = "User Passage";
      el.timerLabel.textContent = "Elapsed";
    }

    session.charStates = new Array(session.prompt.length).fill("pending");
    session.cursor = 0;
    session.started = false;
    session.finished = false;
    session.startTime = 0;
    session.lastKeyTime = 0;
    session.totalKeystrokes = 0;
    session.correctKeystrokes = 0;
    session.errorCount = 0;
    session.streak = 0;
    session.maxStreak = 0;
    session.runKeyMetrics = {};

    // What the "Next text" button does depends on the mode, so say so, and switch it off where it can't do anything.
    const isCustom = session.mode === "custom";
    el.btnNewPrompt.disabled = isCustom;
    el.btnNewPrompt.style.opacity = isCustom ? "0.4" : "";
    el.btnNewPrompt.title = isCustom
      ? "Custom mode has only your one passage. Use Restart, or edit the text."
      : session.mode === "campaign"
        ? "Go to the next lesson text in this stage"
        : "Generate a different random text";

    if (session.mode === "campaign") {
      // Remember where the player is, so reopening the page continues from here.
      profile.position = { stageIndex: session.stageIndex, promptIndex: session.promptIndex };
      saveState();
    }

    renderCampaignStrip();
    renderSubControls();
    renderPromptDOM();
    updateTargetKeyHighlight();
    updateLiveTelemetry();
    focusTypingInput();
  }

  function renderPromptDOM() {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < session.prompt.length; i++) {
      const span = document.createElement("span");
      span.className = `char ${session.charStates[i]}${i === session.cursor ? " current" : ""}`;
      span.textContent = session.prompt[i];
      frag.appendChild(span);
    }
    el.promptViewport.innerHTML = "";
    el.promptViewport.appendChild(frag);
  }

  function updateCharDOM(index) {
    const nodes = el.promptViewport.children;
    if (nodes[index]) {
      nodes[index].className = `char ${session.charStates[index]}${index === session.cursor ? " current" : ""}`;
    }
    if (nodes[session.cursor]) {
      nodes[session.cursor].className = `char ${session.charStates[session.cursor]} current`;
      // Auto-scroll active character smoothly into view
      const activeNode = nodes[session.cursor];
      const vp = el.promptViewport;
      const topOffset = activeNode.offsetTop - vp.offsetTop;
      if (topOffset > vp.clientHeight * 0.55 || topOffset < vp.scrollTop) {
        vp.scrollTop = Math.max(0, topOffset - 36);
      }
    }
  }

  /* ----------------------------------------------------------------------
     12. LIVE TELEMETRY & COMBO MULTIPLIER
     ---------------------------------------------------------------------- */
  function getComboMultiplier(streak) {
    let multiplier = 1.0;
    for (const tier of COMBO_TIERS) if (streak >= tier.streak) multiplier = tier.multiplier;
    return multiplier;
  }

  // The next streak to aim for, and the one before it (for the progress bar). Past the last
  // tier there is nothing further: target stays at the last tier.
  function getNextMilestone(streak) {
    let prev = 0;
    for (const tier of COMBO_TIERS) {
      if (streak < tier.streak) return { target: tier.streak, prev };
      prev = tier.streak;
    }
    return { target: COMBO_TIERS[COMBO_TIERS.length - 1].streak, prev: 0 };
  }

  function formatSeconds(sec) {
    const s = Math.max(0, Math.floor(sec));
    const mins = String(Math.floor(s / 60)).padStart(2, "0");
    const rem = String(s % 60).padStart(2, "0");
    return `${mins}:${rem}`;
  }

  function updateLiveTelemetry() {
    const now = performance.now();
    const elapsedSec = session.started ? Math.max(0.5, (now - session.startTime) / 1000) : 0;
    const elapsedMin = elapsedSec / 60;

    const netWpm = elapsedMin > 0 ? Math.round((session.correctKeystrokes / 5) / elapsedMin) : 0;
    const rawWpm = elapsedMin > 0 ? Math.round((session.totalKeystrokes / 5) / elapsedMin) : 0;
    const acc = session.totalKeystrokes > 0
      ? Math.round((session.correctKeystrokes / session.totalKeystrokes) * 100)
      : 100;

    el.statWpm.textContent = netWpm;
    el.statRaw.textContent = `Raw: ${rawWpm} WPM`;
    el.statAcc.textContent = `${acc}%`;
    el.statAcc.style.color = acc >= 95 ? "var(--success)" : acc >= 88 ? "var(--warning)" : "var(--danger)";
    el.statErrors.textContent = `${session.errorCount} error${session.errorCount === 1 ? "" : "s"}`;

    if (session.mode === "timed") {
      const rem = session.started ? Math.max(0, session.sprintDuration - elapsedSec) : session.sprintDuration;
      el.statTime.textContent = formatSeconds(rem);
      const pct = Math.min(100, Math.round(((session.sprintDuration - rem) / session.sprintDuration) * 100));
      el.statProgress.textContent = `${pct}% time elapsed`;
    } else {
      el.statTime.textContent = formatSeconds(elapsedSec);
      const pct = session.prompt.length > 0 ? Math.round((session.cursor / session.prompt.length) * 100) : 0;
      el.statProgress.textContent = `${pct}% complete`;
    }

    // Streak & Heat Meter
    const mult = getComboMultiplier(session.streak);
    el.statStreak.textContent = session.streak;
    el.statMult.textContent = `${mult.toFixed(2).replace(/\.00$/, ".0")}x XP`;
    el.statMult.classList.toggle("hot", session.streak >= 25);

    const ms = getNextMilestone(session.streak);
    if (session.streak >= COMBO_TIERS[COMBO_TIERS.length - 1].streak) {
      el.statNextMilestone.textContent = `MAX OVERDRIVE (${COMBO_TIERS[COMBO_TIERS.length - 1].streak}x+)`;
      el.statHeatBar.style.width = "100%";
    } else {
      el.statNextMilestone.textContent = `Next milestone: ${ms.target}x`;
      const fillPct = ((session.streak - ms.prev) / (ms.target - ms.prev)) * 100;
      el.statHeatBar.style.width = `${Math.min(100, Math.max(0, fillPct))}%`;
    }
  }

  /* ----------------------------------------------------------------------
     13. KEYSTROKE ENGINE & SESSION COMPLETION
     ---------------------------------------------------------------------- */
  function handleKeyInput(typedChar, physicalCode) {
    if (session.finished) return;

    // Ignore open modals
    if (
      el.summaryModal.classList.contains("open") ||
      el.badgesModal.classList.contains("open") ||
      el.customModal.classList.contains("open")
    ) {
      return;
    }

    const now = performance.now();
    if (!session.started) {
      session.started = true;
      session.startTime = now;
      session.lastKeyTime = now;
      session.timerInterval = setInterval(() => {
        updateLiveTelemetry();
        if (session.mode === "timed") {
          const elapsed = (performance.now() - session.startTime) / 1000;
          if (elapsed >= session.sprintDuration) {
            completeSession();
          }
        }
      }, 200);
    }

    const expectedChar = session.prompt[session.cursor];
    const latencyMs = Math.min(2000, Math.max(20, now - session.lastKeyTime));
    session.lastKeyTime = now;
    session.totalKeystrokes++;

    const normKey = expectedChar.toLowerCase();
    if (!profile.keyStats[normKey]) {
      profile.keyStats[normKey] = { hits: 0, errors: 0, totalMs: 0 };
    }
    if (!session.runKeyMetrics[normKey]) {
      session.runKeyMetrics[normKey] = { hits: 0, errors: 0, totalMs: 0 };
    }

    const lookupCode = physicalCode || (CHAR_TO_KEY[typedChar] && CHAR_TO_KEY[typedChar].code);

    if (typedChar === expectedChar) {
      // Accurate hit
      sound.playKeystroke(typedChar === " ");
      flashKeyFeedback(lookupCode, true);

      session.charStates[session.cursor] = "correct";
      session.correctKeystrokes++;
      session.streak++;
      if (session.streak > session.maxStreak) session.maxStreak = session.streak;

      // Milestone chime
      if ([10, 25, 50, 100].includes(session.streak)) {
        sound.playMilestone();
        showToast(`🔥 ${session.streak}x Combo Streak!`);
      }

      profile.keyStats[normKey].hits++;
      profile.keyStats[normKey].totalMs += latencyMs;
      session.runKeyMetrics[normKey].hits++;
      session.runKeyMetrics[normKey].totalMs += latencyMs;

      profile.daily.chars = (profile.daily.chars || 0) + 1;

      const prevIndex = session.cursor;
      session.cursor++;
      updateCharDOM(prevIndex);

      // Extend prompt dynamically in Timed Sprint if user nears the end
      if (session.mode === "timed" && session.cursor >= session.prompt.length - 15) {
        const extra = " " + generateSprintText(SPRINT_REFILL_WORDS);
        session.prompt += extra;
        session.charStates.push(...new Array(extra.length).fill("pending"));
        renderPromptDOM();
      }

      if (session.cursor >= session.prompt.length) {
        completeSession();
        return;
      }
    } else {
      // Mistype
      sound.playError();
      flashKeyFeedback(lookupCode, false);

      el.typingArena.classList.remove("shake");
      void el.typingArena.offsetWidth;
      el.typingArena.classList.add("shake");

      session.charStates[session.cursor] = "incorrect";
      session.errorCount++;
      session.streak = 0;

      profile.keyStats[normKey].errors++;
      session.runKeyMetrics[normKey].errors++;

      updateCharDOM(session.cursor);
    }

    updateTargetKeyHighlight();
    updateLiveTelemetry();
    updateProfileHUD();
  }

  function handleBackspace() {
    if (session.finished || !session.started || session.cursor === 0) return;
    const oldPos = session.cursor;
    session.cursor--;
    session.charStates[session.cursor] = "pending";
    updateCharDOM(oldPos);
    updateCharDOM(session.cursor);
    updateTargetKeyHighlight();
  }

  function completeSession() {
    if (session.finished) return;
    session.finished = true;
    clearInterval(session.timerInterval);
    sound.playComplete();

    const elapsedMin = Math.max(0.05, (performance.now() - session.startTime) / 60000);
    const netWpm = Math.round((session.correctKeystrokes / 5) / elapsedMin);
    const acc = session.totalKeystrokes > 0
      ? Math.round((session.correctKeystrokes / session.totalKeystrokes) * 100)
      : 100;

    // Calculate XP reward
    const mult = getComboMultiplier(session.maxStreak);
    const baseXp = Math.round((session.correctKeystrokes * 0.6) + (netWpm * 1.4) + (acc >= 96 ? 35 : 0));
    const earnedXp = Math.max(15, Math.round(baseXp * mult));
    profile.xp += earnedXp;

    // Mark campaign stage completed if accuracy >= 85%
    if (session.mode === "campaign" && acc >= 85) {
      const stageId = CAMPAIGN_STAGES[session.stageIndex].id;
      if (!profile.completedStages.includes(stageId)) {
        profile.completedStages.push(stageId);
      }
    }

    // Evaluate newly unlocked achievements
    const newlyUnlocked = [];
    const unlock = (id) => {
      if (!profile.unlockedBadges.includes(id)) {
        profile.unlockedBadges.push(id);
        const badge = BADGES.find(b => b.id === id);
        if (badge) newlyUnlocked.push(badge);
      }
    };

    if (acc === 100 && session.correctKeystrokes >= 20) unlock("first_clean");
    if (netWpm >= 40) unlock("wpm_40");
    if (netWpm >= 60) unlock("wpm_60");
    if (netWpm >= 80) unlock("wpm_80");
    if (acc >= 98 && session.correctKeystrokes >= 40) unlock("precision_98");
    if (session.maxStreak >= 50) unlock("streak_50");
    if (profile.completedStages.includes("home-row")) unlock("home_hero");
    if (session.mode === "weak" && acc >= 85) unlock("weak_conq");

    saveState();
    updateProfileHUD();
    renderCampaignStrip();

    // Populate Post-Run Summary Modal
    el.sumTitle.textContent = acc >= 95 ? "Outstanding Run!" : acc >= 85 ? "Session Complete!" : "Keep Practicing!";
    el.sumSubtitle.textContent = `${el.arenaLessonTitle.textContent} • ${session.correctKeystrokes} accurate characters`;
    el.sumWpm.textContent = netWpm;
    el.sumAcc.textContent = `${acc}%`;
    el.sumStreak.textContent = session.maxStreak;
    el.sumXp.textContent = `+${earnedXp} XP`;

    if (newlyUnlocked.length > 0) {
      el.sumNewBadges.style.display = "block";
      el.sumBadgesList.innerHTML = newlyUnlocked.map(b => `
        <span style="background:rgba(245,158,11,0.2); border:1px solid rgba(245,158,11,0.5); padding:0.25rem 0.6rem; border-radius:999px; font-size:0.78rem; font-weight:700;">
          ${b.icon} ${b.name}
        </span>
      `).join("");
    } else {
      el.sumNewBadges.style.display = "none";
    }

    // Render Per-Key Heatmap
    const entries = Object.entries(session.runKeyMetrics)
      .filter(([k]) => k !== " ")
      .sort((a, b) => a[0].localeCompare(b[0]));

    if (entries.length === 0) {
      el.sumHeatmap.innerHTML = `<span style="font-size:0.8rem; color:var(--text-secondary);">No key telemetry recorded.</span>`;
    } else {
      el.sumHeatmap.innerHTML = entries.map(([ch, m]) => {
        const total = m.hits + m.errors;
        const keyAcc = total > 0 ? Math.round((m.hits / total) * 100) : 100;
        const avgMs = m.hits > 0 ? Math.round(m.totalMs / m.hits) : 300;
        let cls = "heat-fast";
        if (keyAcc < 88 || avgMs > 250) cls = "heat-slow";
        else if (keyAcc < 96 || avgMs > 175) cls = "heat-mid";

        const mark = cls === "heat-slow" ? "⚠" : cls === "heat-mid" ? "~" : "✓";
        return { cls, mark, ch, keyAcc, avgMs };
      }).sort((a, b) => HEAT_ORDER[a.cls] - HEAT_ORDER[b.cls]).map(({ cls, mark, ch, keyAcc, avgMs }) => `
          <div class="heat-cell ${cls}" title="Accuracy: ${keyAcc}% | Avg Speed: ${avgMs}ms">
            <span class="heat-mark">${mark}</span>
            <span class="heat-key">${escapeHtml(ch.toUpperCase())}</span>
            <span class="heat-acc">${keyAcc}%</span>
            <span class="heat-speed">${avgMs} ms</span>
            <span class="heat-word">${HEAT_WORD[cls]}</span>
          </div>
        `).join("");
    }

    el.summaryModal.dataset.openedAt = String(Date.now());
    el.summaryModal.classList.add("open");
  }

  /* ----------------------------------------------------------------------
     14. FOCUS MANAGEMENT & EVENT LISTENERS
     ---------------------------------------------------------------------- */
  function focusTypingInput() {
    el.hiddenInput.focus({ preventScroll: true });
    el.typingArena.classList.add("focused");
    el.focusOverlay.classList.add("hidden");
  }

  el.typingArena.addEventListener("click", focusTypingInput);
  el.focusOverlay.addEventListener("click", focusTypingInput);

  // Pressing the mouse on the overlay must not steal focus from the page first.
  el.focusOverlay.addEventListener("mousedown", (e) => e.preventDefault());

  // Pressing the mouse must never take keyboard focus away from the hidden typing input: if it did, the
  // "click here to begin" overlay would flash on for a moment and off again (a visible flicker).
  // So a press is cancelled everywhere except on things that genuinely need focus (menus and text boxes).
  // Buttons still work: cancelling a press does not cancel the click that follows.
  document.addEventListener("mousedown", (e) => {
    if (e.target.closest("select, textarea, input, label")) return;
    e.preventDefault();
    if (e.target.closest(".typing-arena") && !document.querySelector(".modal-backdrop.open")) focusTypingInput();
  });

  el.hiddenInput.addEventListener("blur", () => {
    // Wait a moment: focus often moves away for an instant (a click, a modal closing) and comes straight back.
    setTimeout(() => {
      if (
        document.activeElement !== el.hiddenInput &&
        !document.activeElement.matches("select, textarea, input") &&
        !el.summaryModal.classList.contains("open") &&
        !el.badgesModal.classList.contains("open") &&
        !el.customModal.classList.contains("open")
      ) {
        el.typingArena.classList.remove("focused");
        el.focusOverlay.classList.remove("hidden");
      }
    }, 80);
  });

  // Global physical keyboard listener
  document.addEventListener("keydown", (e) => {
    // In the custom text box Enter must add a new line, so Ctrl/Cmd+Enter starts the practice.
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && el.customModal.classList.contains("open")) {
      e.preventDefault();
      el.btnStartCustom.click();
      return;
    }
    // Ignore if user is typing in custom text modal textarea
    if (document.activeElement === el.customTextarea) return;

    if (e.key === "Escape") {
      if (el.summaryModal.classList.contains("open")) {
        // Nothing: the results panel is left with its three buttons (or Enter for the next lesson).
      } else if (el.badgesModal.classList.contains("open")) {
        el.badgesModal.classList.remove("open");
        focusTypingInput();
      } else if (el.customModal.classList.contains("open")) {
        el.customModal.classList.remove("open");
        focusTypingInput();
      } else {
        startNewSession(false);
      }
      return;
    }

    // Enter on the results panel goes to the next lesson (ignored for a moment after it opens,
    // so a stray Enter from typing can't skip the results by accident).
    if (e.key === "Enter" && el.summaryModal.classList.contains("open")) {
      e.preventDefault();
      if (Date.now() - Number(el.summaryModal.dataset.openedAt || 0) > SUMMARY_ENTER_DELAY_MS) el.sumBtnNext.click();
      return;
    }

    // Ignore if any modal is open
    if (
      el.summaryModal.classList.contains("open") ||
      el.badgesModal.classList.contains("open") ||
      el.customModal.classList.contains("open")
    ) {
      return;
    }

    if (e.ctrlKey || e.metaKey || e.altKey) return;

    // Auto-focus if blurred when user starts typing
    // (also when the input is already focused, because the start overlay may be showing)
    if (document.activeElement !== el.hiddenInput || !el.focusOverlay.classList.contains("hidden")) {
      focusTypingInput();
    }

    if (e.key === "Backspace") {
      e.preventDefault();
      handleBackspace();
      return;
    }

    if (e.key.length === 1) {
      e.preventDefault();
      handleKeyInput(e.key, e.code);
    }
  });

  // Mobile virtual keyboard fallback via hidden input event
  el.hiddenInput.addEventListener("input", (e) => {
    const val = el.hiddenInput.value;
    if (val && val.length > 0) {
      const ch = val[val.length - 1];
      handleKeyInput(ch, null);
    }
    el.hiddenInput.value = "";
  });

  // Mode Tabs
  el.modeTabs.forEach(tab => {
    tab.addEventListener("click", () => {
      el.modeTabs.forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      session.mode = tab.dataset.mode;

      if (session.mode === "custom") {
        el.customTextarea.value = session.customText;
        el.customModal.classList.add("open");
      } else {
        startNewSession();
      }
    });
  });

  // Header Toggles
  el.btnSound.addEventListener("click", () => {
    profile.settings.sound = !profile.settings.sound;
    saveState();
    updateProfileHUD();
    if (profile.settings.sound) sound.playKeystroke(false);
    focusTypingInput();
  });

  el.btnLegend.addEventListener("click", () => {
    profile.settings.showLegend = !profile.settings.showLegend;
    saveState();
    updateProfileHUD();
    focusTypingInput();
  });

  el.btnBadges.addEventListener("click", () => {
    el.badgesGrid.innerHTML = BADGES.map(b => {
      const unlocked = profile.unlockedBadges.includes(b.id);
      return `
        <div class="badge-item ${unlocked ? "unlocked" : ""}">
          <div class="badge-icon">${b.icon}</div>
          <div>
            <div style="font-size:0.84rem; font-weight:800;">${b.name}</div>
            <div style="font-size:0.74rem; color:var(--text-secondary); margin-top:2px;">${b.desc}</div>
            <div style="font-size:0.68rem; font-weight:700; margin-top:4px; color:${unlocked ? "var(--warning)" : "var(--text-muted)"};">
              ${unlocked ? "UNLOCKED" : "LOCKED"}
            </div>
          </div>
        </div>
      `;
    }).join("");
    el.badgesModal.classList.add("open");
  });

  el.closeBadges.addEventListener("click", () => {
    el.badgesModal.classList.remove("open");
    focusTypingInput();
  });

  // Arena Control Buttons
  el.btnRestart.addEventListener("click", (e) => {
    e.stopPropagation();
    startNewSession(false);
  });

  el.btnNewPrompt.addEventListener("click", (e) => {
    e.stopPropagation();
    if (session.mode === "custom") return; // only one text in Custom mode (button is disabled)
    startNewSession(true);
    if (session.mode === "campaign") {
      const n = CAMPAIGN_STAGES[session.stageIndex].prompts.length;
      showToast(`Lesson ${session.promptIndex + 1} of ${n}`);
    } else {
      showToast("New random text");
    }
  });

  // Summary Modal Actions
  el.sumBtnRetry.addEventListener("click", () => {
    el.summaryModal.classList.remove("open");
    startNewSession(false);
  });

  el.sumBtnNext.addEventListener("click", () => {
    el.summaryModal.classList.remove("open");
    if (session.mode === "campaign") {
      const stage = CAMPAIGN_STAGES[session.stageIndex];
      if (session.promptIndex + 1 < stage.prompts.length) {
        session.promptIndex++;
      } else if (session.stageIndex + 1 < CAMPAIGN_STAGES.length) {
        session.stageIndex++;
        session.promptIndex = 0;
      } else {
        session.promptIndex = 0;
      }
      startNewSession(false);
    } else {
      startNewSession(true);
    }
  });

  el.sumBtnWeak.addEventListener("click", () => {
    el.summaryModal.classList.remove("open");
    el.modeTabs.forEach(t => t.classList.toggle("active", t.dataset.mode === "weak"));
    session.mode = "weak";
    startNewSession(false);
  });

  // Custom Text Modal Actions
  el.closeCustom.addEventListener("click", () => {
    el.customModal.classList.remove("open");
    focusTypingInput();
  });

  el.btnSampleCode.addEventListener("click", () => {
    el.customTextarea.value = `function binarySearch(arr, target) {\n  let left = 0, right = arr.length - 1;\n  while (left <= right) {\n    const mid = Math.floor((left + right) / 2);\n    if (arr[mid] === target) return mid;\n    arr[mid] < target ? (left = mid + 1) : (right = mid - 1);\n  }\n  return -1;\n}`;
  });

  el.btnStartCustom.addEventListener("click", () => {
    const val = el.customTextarea.value.trim();
    if (val) session.customText = val;
    el.customModal.classList.remove("open");
    startNewSession(false);
  });

  /* ----------------------------------------------------------------------
     15. INITIALIZE APPLICATION
     ---------------------------------------------------------------------- */
  // Continue where the player left off (ignore a saved position that no longer exists).
  const savedPos = profile.position || {};
  const savedStage = CAMPAIGN_STAGES[savedPos.stageIndex];
  if (savedStage && savedStage.prompts[savedPos.promptIndex]) {
    session.stageIndex = savedPos.stageIndex;
    session.promptIndex = savedPos.promptIndex;
  }
  buildKeyboard();
  updateProfileHUD();
  startNewSession(false);
  // Start with the "click here or press any key to begin" overlay showing (startNewSession hides it).
  el.typingArena.classList.remove("focused");
  el.focusOverlay.classList.remove("hidden");
})();
