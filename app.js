'use strict';

(() => {
  const el = id => document.getElementById(id);
  const STORAGE_LANG = 'swatch-fan.language';
  const STORAGE_SOUND = 'swatch-fan.sound';
  const STORAGE_STATE = 'swatch-fan.state';
  const SCHEMA_VERSION = 1;
  const MAX_TRAY = 4;
  const MAX_CUSTOM = 4;
  const DEFAULT_DECK = 'studio';
  const DEFAULT_TRAY = ['ST-11', 'ST-08', 'ST-02'];
  const DEFAULT_FOCUS = 'ST-11';
  const MORE_APPS_URL = 'https:' + '//peterkuo.github.io/webApps/';
  const OFFICIAL_URL = 'https:' + '//peterkuo.github.io/swatch-fan/';

  // Safe storage wrapper (only getItem/setItem/removeItem for archive isolation compatibility).
  function readStore(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function writeStore(key, value) {
    try { localStorage.setItem(key, value); } catch { /* private mode or quota */ }
  }
  function removeStore(key) {
    try { localStorage.removeItem(key); } catch { /* ignore */ }
  }

  // Global error escape hatch.
  const errorBanner = el('errorBanner');
  let errorShown = false;
  function showErrorBanner() {
    if (errorShown || !errorBanner) return;
    errorShown = true;
    errorBanner.hidden = false;
  }
  window.addEventListener('error', showErrorBanner);
  window.addEventListener('unhandledrejection', showErrorBanner);
  el('errorReload').onclick = () => { history.go(0); };
  el('errorReset').onclick = () => {
    removeStore(STORAGE_STATE);
    removeStore(STORAGE_SOUND);
    history.go(0);
  };

  // Language setup (18 languages, primary-language fallback to English).
  const languageSelect = el('language');
  let langChoice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  if (!langChoice) langChoice = matchLanguage(readStore(STORAGE_LANG));
  languageSelect.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) {
    languageSelect.add(new Option(text.name, code));
  }

  function currentLang() {
    return langChoice || detectLanguage(navigator.languages, navigator.language);
  }
  function dict() {
    return messages[currentLang()] || messages.en;
  }

  // State
  let soundEnabled = readStore(STORAGE_SOUND) !== '0';
  let activeDeckId = DEFAULT_DECK;
  let spread = 84; // 0..100
  let focusedId = DEFAULT_FOCUS;
  let trayIds = DEFAULT_TRAY.slice();
  let customSwatches = []; // [{ id: 'CS-1', hex, custom: true, labelIndex }]
  let customSeq = 1;
  let undoStack = null; // saved trayIds before last clear
  let sampleHex = '#7B9481';
  let cameraStream = null;
  let cameraRaf = 0;
  let cameraFrozen = false;
  let photoObjectUrl = null;
  let photoLoaded = false;
  let photoDragging = false;
  let exportBlob = null;
  let toastTimer = 0;
  let lastBrushIndex = -1;
  let lastBrushAt = 0;
  let dragging = false;
  let dragMoved = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let pointerIdActive = null;

  // Paper friction Web Audio synthesizer (lazy init, auto-suspend when hidden).
  let audioCtx = null;
  let noiseBuffer = null;

  function ensureAudio() {
    if (!soundEnabled) return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      try {
        audioCtx = new Ctx();
        const len = Math.floor(audioCtx.sampleRate * 0.25);
        noiseBuffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        // Slightly pink-ish matte paper grain noise
        let b0 = 0, b1 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.72 * b0 + white * 0.28;
          b1 = 0.4 * b1 + white * 0.6;
          data[i] = (b0 + b1) * 0.5;
        }
      } catch {
        return null;
      }
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playPaperBrush(velocity = 0.5, indexRatio = 0.5) {
    if (!soundEnabled) return;
    const nowMs = performance.now();
    if (nowMs - lastBrushAt < 26) return;
    lastBrushAt = nowMs;
    const ctx = ensureAudio();
    if (!ctx || !noiseBuffer) return;
    try {
      const now = ctx.currentTime;
      const noiseNode = ctx.createBufferSource();
      noiseNode.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      const clampedV = Math.max(0.15, Math.min(1, velocity));
      filter.frequency.setValueAtTime(1100 + indexRatio * 750 + clampedV * 520, now);
      filter.Q.setValueAtTime(2.6, now);

      const gain = ctx.createGain();
      const peak = 0.032 + clampedV * 0.04;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.034);

      noiseNode.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      const offset = Math.random() * 0.14;
      noiseNode.start(now, offset, 0.04);
      noiseNode.stop(now + 0.042);
    } catch { /* ignore audio errors */ }
  }

  function playCardPull(puttingBack = false) {
    if (!soundEnabled) return;
    const ctx = ensureAudio();
    if (!ctx || !noiseBuffer) return;
    try {
      const now = ctx.currentTime;
      const noiseNode = ctx.createBufferSource();
      noiseNode.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(puttingBack ? 950 : 1450, now);
      filter.frequency.exponentialRampToValueAtTime(puttingBack ? 620 : 2100, now + 0.065);
      filter.Q.setValueAtTime(1.8, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.058, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

      noiseNode.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noiseNode.start(now, Math.random() * 0.1, 0.09);
      noiseNode.stop(now + 0.095);
    } catch { /* ignore audio errors */ }
  }

  function suspendAudio() {
    if (audioCtx && audioCtx.state === 'running') {
      audioCtx.suspend().catch(() => {});
    }
  }
  function closeAudio() {
    if (audioCtx) {
      const closing = audioCtx;
      audioCtx = null;
      noiseBuffer = null;
      closing.close().catch(() => {});
    }
  }

  function vibrateTick() {
    try {
      if (soundEnabled && typeof navigator.vibrate === 'function') navigator.vibrate(4);
    } catch { /* unsupported */ }
  }

  // Swatch lookup helpers
  function swatchById(id) {
    if (SWATCH_BY_ID[id]) return SWATCH_BY_ID[id];
    return customSwatches.find(item => item.id === id) || null;
  }

  function swatchName(swatch) {
    if (!swatch) return '';
    if (swatch.custom) return `${dict().customSwatch} ${swatch.hex}`;
    const lang = currentLang();
    return (lang === 'zh-TW' || lang === 'zh-CN') ? swatch.zh : swatch.en;
  }

  function activeDeck() {
    return SWATCH_DECKS.find(d => d.id === activeDeckId) || SWATCH_DECKS[0];
  }

  function deckSwatches() {
    return activeDeck().swatches;
  }

  function saveState() {
    const payload = {
      schemaVersion: SCHEMA_VERSION,
      deck: activeDeckId,
      spread,
      focus: focusedId,
      tray: trayIds.slice(0, MAX_TRAY),
      custom: customSwatches.slice(0, MAX_CUSTOM).map(c => ({ id: c.id, hex: c.hex, seq: c.seq }))
    };
    writeStore(STORAGE_STATE, JSON.stringify(payload));
  }

  function loadPersistedState() {
    const raw = readStore(STORAGE_STATE);
    if (!raw) return;
    let parsed = null;
    try { parsed = JSON.parse(raw); } catch { return; }
    if (!parsed || typeof parsed !== 'object') return;
    if (Array.isArray(parsed.custom)) {
      const validCustom = [];
      let maxSeq = 0;
      for (const item of parsed.custom.slice(0, MAX_CUSTOM)) {
        const hex = SwatchColor.normalizeHex(item?.hex);
        const id = typeof item?.id === 'string' && /^CS-\d+$/.test(item.id) ? item.id : null;
        if (!hex || !id) continue;
        const seqNum = Number(id.slice(3)) || 1;
        if (seqNum > maxSeq) maxSeq = seqNum;
        validCustom.push({ id, hex, custom: true, seq: seqNum });
      }
      customSwatches = validCustom;
      customSeq = maxSeq + 1;
    }
    if (SWATCH_DECKS.some(d => d.id === parsed.deck)) activeDeckId = parsed.deck;
    if (Number.isFinite(parsed.spread)) spread = Math.max(0, Math.min(100, Math.round(parsed.spread)));
    if (Array.isArray(parsed.tray)) {
      trayIds = [...new Set(parsed.tray.filter(id => Boolean(swatchById(id))))].slice(0, MAX_TRAY);
    }
    if (typeof parsed.focus === 'string' && swatchById(parsed.focus)) focusedId = parsed.focus;
  }

  function applyHashParams() {
    const rawHash = location.hash.replace(/^#/, '');
    if (!rawHash) return;
    const params = new URLSearchParams(rawHash);
    const deckParam = params.get('deck');
    if (deckParam && SWATCH_DECKS.some(d => d.id === deckParam)) {
      activeDeckId = deckParam;
    }
    const cardsParam = params.get('cards');
    if (cardsParam) {
      const nextTray = [];
      let seq = customSeq;
      for (const token of cardsParam.split(',')) {
        const trimmed = token.trim();
        if (!trimmed || nextTray.length >= MAX_TRAY) continue;
        if (SWATCH_BY_ID[trimmed]) {
          if (!nextTray.includes(trimmed)) nextTray.push(trimmed);
        } else if (/^[0-9a-fA-F]{6}$/.test(trimmed)) {
          const hex = '#' + trimmed.toUpperCase();
          let existing = customSwatches.find(c => c.hex === hex);
          if (!existing && customSwatches.length < MAX_CUSTOM) {
            existing = { id: 'CS-' + seq, hex, custom: true, seq: seq++ };
            customSwatches.push(existing);
          }
          if (existing && !nextTray.includes(existing.id)) nextTray.push(existing.id);
        }
      }
      customSeq = seq;
      if (nextTray.length) {
        trayIds = nextTray;
        focusedId = nextTray[0];
        if (SWATCH_BY_ID[focusedId]) activeDeckId = SWATCH_BY_ID[focusedId].deckId;
      }
    }
  }

  // Toast helper (Top Layer via popover="manual" when supported, non-shifting, ~1.8s fade).
  function showToast(text) {
    const toast = el('toast');
    if (!toast) return;
    toast.textContent = text;
    if (typeof toast.showPopover === 'function') {
      try {
        if (!toast.matches(':popover-open')) toast.showPopover();
      } catch { /* fallback to fixed */ }
    }
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
      if (typeof toast.hidePopover === 'function') {
        setTimeout(() => {
          if (!toast.classList.contains('show')) {
            try {
              if (toast.matches(':popover-open')) toast.hidePopover();
            } catch { /* ignore */ }
          }
        }, 180);
      }
    }, 1800);
  }

  // Safe clipboard helper with fallback.
  async function copyText(text, successMsg) {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        showToast(successMsg);
        return true;
      }
    } catch { /* fallback below */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (ok) { showToast(successMsg); return true; }
    } catch { /* ignore */ }
    showToast(dict().shareFailed);
    return false;
  }

  // Rich inline bold renderer (safe DOM nodes, no innerHTML).
  function renderRichParagraph(node, text) {
    node.replaceChildren();
    const parts = String(text || '').split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    for (const part of parts) {
      if (part.startsWith('**') && part.endsWith('**')) {
        const strong = document.createElement('strong');
        strong.textContent = part.slice(2, -2);
        node.append(strong);
      } else if (part.startsWith('`') && part.endsWith('`')) {
        const code = document.createElement('code');
        code.textContent = part.slice(1, -1);
        code.dir = 'ltr';
        node.append(code);
      } else if (part) {
        node.append(document.createTextNode(part));
      }
    }
  }

  // R042: version label (v001 · Beta by TaiOne) + footer directory link created via DOM.
  function renderVersionAndFooterLink() {
    const versionEl = el('version');
    if (versionEl) {
      versionEl.replaceChildren();
      versionEl.append(document.createTextNode(RELEASE + ' · Beta '));
      const author = document.createElement('span');
      author.className = 'author-tag';
      author.textContent = 'by TaiOne';
      versionEl.append(author);
    }
    const slot = el('moreAppsSlot');
    if (slot) {
      let link = slot.querySelector('a');
      if (!link) {
        link = document.createElement('a');
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
        link.setAttribute('href', MORE_APPS_URL);
        slot.replaceChildren(link);
      }
      link.textContent = dict().helpMoreLink;
      link.setAttribute('aria-label', dict().helpMoreLink + ' (new tab)');
    }
  }

  // Render deck tabs
  function renderDeckTabs() {
    const tabs = document.querySelectorAll('.deck-tab');
    for (const tab of tabs) {
      const selected = tab.dataset.deck === activeDeckId;
      tab.setAttribute('aria-selected', selected ? 'true' : 'false');
    }
  }

  // Build & update the physical swatch fan blades.
  const fanDeck = el('fanDeck');
  const fanStage = el('fanStage');
  let renderedDeckId = null;

  function cardAngles(count, spreadPct) {
    // 0% -> compact stack (±3°); 100% -> generous 112° fan (±56°)
    const maxSpan = 6 + (spreadPct / 100) * 108;
    const angles = [];
    for (let i = 0; i < count; i++) {
      const ratio = count <= 1 ? 0 : (i / (count - 1)) - 0.5;
      angles.push(ratio * maxSpan);
    }
    return angles;
  }

  function renderFan() {
    const swatches = deckSwatches();
    const angles = cardAngles(swatches.length, spread);
    const rebuild = renderedDeckId !== activeDeckId || fanDeck.children.length !== swatches.length;
    if (rebuild) {
      renderedDeckId = activeDeckId;
      const frag = document.createDocumentFragment();
      swatches.forEach((swatch, i) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'swatch-card';
        card.dataset.id = swatch.id;
        card.dataset.index = String(i);
        card.style.setProperty('--swatch', swatch.hex);
        card.style.zIndex = String(i + 1);

        const chip = document.createElement('span');
        chip.className = 'swatch-chip';
        chip.setAttribute('aria-hidden', 'true');

        const label = document.createElement('span');
        label.className = 'swatch-label';
        const code = document.createElement('span');
        code.className = 'swatch-code';
        code.textContent = swatch.id;
        const hex = document.createElement('span');
        hex.className = 'swatch-hex';
        hex.textContent = swatch.hex;
        const title = document.createElement('span');
        title.className = 'swatch-title';
        title.textContent = swatchName(swatch);

        label.append(code, hex, title);
        card.append(chip, label);
        frag.append(card);
      });
      fanDeck.replaceChildren(frag);
    }

    const focusIdx = swatches.findIndex(s => s.id === focusedId);
    const nodes = fanDeck.children;
    for (let i = 0; i < nodes.length; i++) {
      const card = nodes[i];
      const sw = swatches[i];
      card.style.setProperty('--angle', angles[i].toFixed(2) + 'deg');
      const isFocused = sw.id === focusedId;
      const inTray = trayIds.includes(sw.id);
      card.classList.toggle('focused', isFocused);
      card.classList.toggle('in-tray', inTray);
      const lift = isFocused ? -12 : (focusIdx >= 0 && Math.abs(i - focusIdx) === 1 ? -4 : 0);
      card.style.setProperty('--lift', lift + 'px');
      card.style.zIndex = isFocused ? '35' : String(i + 1);
      card.setAttribute('aria-label', `${sw.id} ${swatchName(sw)} ${sw.hex}`);
      card.setAttribute('aria-pressed', isFocused ? 'true' : 'false');
      const titleNode = card.querySelector('.swatch-title');
      if (titleNode) titleNode.textContent = swatchName(sw);
    }

    el('spreadRange').value = String(spread);
    el('spreadToggle').textContent = spread >= 35 ? dict().fanCollapse : dict().fanExpand;
  }

  function renderReadout() {
    const sw = swatchById(focusedId) || deckSwatches()[0];
    if (!sw) return;
    const data = SwatchColor.formatReadouts(sw.hex);
    el('activeChip').style.background = data.hex;
    el('activeCode').textContent = sw.id;
    el('activeName').textContent = swatchName(sw);
    el('valHex').textContent = data.hexText;
    el('valRgb').textContent = data.rgbText;
    el('valHsl').textContent = data.hslText;
    el('valCmyk').textContent = data.cmykText;

    el('wcagWhite').textContent = data.onWhite.toFixed(1) + ':1';
    const wTag = el('wcagWhiteGrade');
    wTag.textContent = data.onWhiteGrade.code;
    wTag.className = 'grade-tag ' + (data.onWhiteGrade.pass ? 'pass' : 'fail');

    el('wcagBlack').textContent = data.onBlack.toFixed(1) + ':1';
    const bTag = el('wcagBlackGrade');
    bTag.textContent = data.onBlackGrade.code;
    bTag.className = 'grade-tag ' + (data.onBlackGrade.pass ? 'pass' : 'fail');

    const pulled = trayIds.includes(sw.id);
    el('pullLabel').textContent = pulled ? dict().pulledCard : dict().pullCard;
    el('pullBtn').setAttribute('aria-pressed', pulled ? 'true' : 'false');
  }

  function renderTray() {
    const slot = el('traySlots');
    const panel = slot.parentElement;
    const existingPairs = panel.querySelector('.tray-pair-bar');
    if (existingPairs) existingPairs.remove();

    const valid = trayIds.map(swatchById).filter(Boolean);
    el('clearTrayBtn').disabled = valid.length === 0;
    el('undoBtn').hidden = !undoStack || undoStack.length === 0;
    el('trayHint').hidden = valid.length >= 2;

    if (!valid.length) {
      const empty = document.createElement('div');
      empty.className = 'tray-empty';
      empty.textContent = dict().trayEmpty;
      slot.replaceChildren(empty);
      return;
    }

    const frag = document.createDocumentFragment();
    valid.forEach((sw, idx) => {
      const ink = SwatchColor.inkFor(sw.hex);
      const item = document.createElement('div');
      item.className = 'tray-item' + (sw.id === focusedId ? ' active' : '');
      item.style.setProperty('--swatch', sw.hex);
      item.style.setProperty('--swatch-ink', ink);
      item.setAttribute('role', 'button');
      item.setAttribute('tabindex', '0');
      item.setAttribute('aria-label', `${sw.id} ${swatchName(sw)} ${sw.hex}`);

      const selectThis = () => {
        focusedId = sw.id;
        if (SWATCH_BY_ID[sw.id]) activeDeckId = SWATCH_BY_ID[sw.id].deckId;
        playPaperBrush(0.35, 0.5);
        renderAll();
        saveState();
      };
      item.onclick = selectThis;
      item.onkeydown = e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectThis();
        }
      };

      const top = document.createElement('div');
      top.className = 'tray-item-top';
      const code = document.createElement('span');
      code.className = 'tray-code';
      code.textContent = sw.id;

      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'tray-remove';
      rm.textContent = '×';
      rm.setAttribute('aria-label', `${dict().removeCard} ${sw.id}`);
      rm.onclick = e => {
        e.stopPropagation();
        undoStack = trayIds.slice();
        trayIds = trayIds.filter(id => id !== sw.id);
        playCardPull(true);
        renderAll();
        saveState();
      };
      top.append(code, rm);

      const bottom = document.createElement('div');
      bottom.className = 'tray-item-bottom';
      const hex = document.createElement('span');
      hex.className = 'tray-hex';
      hex.dir = 'ltr';
      hex.textContent = sw.hex;
      const name = document.createElement('span');
      name.className = 'tray-name';
      name.textContent = swatchName(sw);
      bottom.append(hex, name);

      item.append(top, bottom);
      frag.append(item);
      void idx;
    });
    slot.replaceChildren(frag);

    if (valid.length >= 2) {
      const pairBar = document.createElement('div');
      pairBar.className = 'tray-pair-bar';
      pairBar.dir = 'ltr';
      const anchor = valid.find(s => s.id === focusedId) || valid[0];
      const others = valid.filter(s => s.id !== anchor.id);
      for (const other of others) {
        const ratio = SwatchColor.contrastRatio(anchor.hex, other.hex);
        const grade = SwatchColor.wcagGrade(ratio);
        const pill = document.createElement('span');
        pill.className = 'pair-pill';
        const pairSummary = `${anchor.id} ↔ ${other.id} · ${ratio.toFixed(1)}:1 ${grade.code}`;
        pill.title = pairSummary;
        pill.setAttribute('aria-label', pairSummary);

        const dots = document.createElement('span');
        dots.className = 'pair-swatches';
        const d1 = document.createElement('i');
        d1.style.background = anchor.hex;
        const d2 = document.createElement('i');
        d2.style.background = other.hex;
        dots.append(d1, d2);

        const label = document.createElement('span');
        label.className = 'mono';
        label.textContent = `${ratio.toFixed(1)}:1`;

        const tag = document.createElement('span');
        tag.className = 'pair-grade ' + (grade.pass ? 'pass' : 'fail');
        tag.textContent = grade.code;

        pill.append(dots, label, tag);
        pairBar.append(pill);
      }
      slot.after(pairBar);
    }
  }

  function renderSoundButton() {
    const btn = el('soundToggle');
    btn.setAttribute('aria-pressed', soundEnabled ? 'true' : 'false');
    btn.setAttribute('aria-label', soundEnabled ? dict().soundOn : dict().soundOff);
  }

  function renderAll() {
    renderDeckTabs();
    renderFan();
    renderTray();
    renderReadout();
    renderSoundButton();
  }

  function toggleTray(id) {
    if (!swatchById(id)) return;
    if (trayIds.includes(id)) {
      trayIds = trayIds.filter(x => x !== id);
      playCardPull(true);
    } else {
      if (trayIds.length >= MAX_TRAY) {
        showToast(dict().trayFull);
        return;
      }
      trayIds.push(id);
      playCardPull(false);
    }
    undoStack = null;
    vibrateTick();
    renderAll();
    saveState();
  }

  function focusIndex(idx, playSound = true) {
    const swatches = deckSwatches();
    const clamped = Math.max(0, Math.min(swatches.length - 1, idx));
    const sw = swatches[clamped];
    if (!sw) return;
    if (focusedId === sw.id && clamped === lastBrushIndex) return;
    const speed = lastBrushIndex >= 0 ? Math.min(1, Math.abs(clamped - lastBrushIndex) * 0.45 + 0.25) : 0.45;
    lastBrushIndex = clamped;
    focusedId = sw.id;
    if (playSound) {
      playPaperBrush(speed, clamped / Math.max(1, swatches.length - 1));
      vibrateTick();
    }
    renderFan();
    renderReadout();
    renderTray();
  }

  // Pointer scrubbing & tap-to-pull on the fan stage.
  function indexFromPointer(clientX) {
    const rect = fanStage.getBoundingClientRect();
    const swatches = deckSwatches();
    const usable = rect.width * 0.86;
    const start = rect.left + (rect.width - usable) / 2;
    const ratio = Math.max(0, Math.min(1, (clientX - start) / usable));
    return Math.round(ratio * (swatches.length - 1));
  }

  fanStage.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragging = true;
    dragMoved = false;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    pointerIdActive = e.pointerId;
    fanStage.classList.add('dragging');
    try { fanStage.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  });

  fanStage.addEventListener('pointermove', e => {
    if (!dragging || e.pointerId !== pointerIdActive) return;
    const dx = Math.abs(e.clientX - dragStartX);
    const dy = Math.abs(e.clientY - dragStartY);
    if (dx > 7 || dy > 7) dragMoved = true;
    if (dragMoved) {
      if (spread < 30) {
        spread = Math.min(92, spread + 28);
      }
      focusIndex(indexFromPointer(e.clientX), true);
    }
  });

  function finishDrag(e) {
    if (!dragging || (pointerIdActive !== null && e.pointerId !== pointerIdActive)) return;
    dragging = false;
    fanStage.classList.remove('dragging');
    try { fanStage.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    pointerIdActive = null;

    if (!dragMoved) {
      if (spread < 15) {
        spread = 84;
        playCardPull(false);
        renderFan();
        saveState();
        return;
      }
      // Determine which card was tapped using elementFromPoint or fallback to nearest index.
      const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.swatch-card');
      const cardId = hit?.dataset?.id || deckSwatches()[indexFromPointer(e.clientX)]?.id;
      if (cardId) {
        if (cardId === focusedId) {
          toggleTray(cardId);
        } else {
          const idx = deckSwatches().findIndex(s => s.id === cardId);
          focusIndex(idx, true);
          saveState();
        }
      }
    } else {
      saveState();
    }
  }
  fanStage.addEventListener('pointerup', finishDrag);
  fanStage.addEventListener('pointercancel', finishDrag);

  // Keyboard navigation on the fan stage.
  fanStage.addEventListener('keydown', e => {
    const swatches = deckSwatches();
    const cur = swatches.findIndex(s => s.id === focusedId);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      focusIndex((cur >= 0 ? cur : 0) + 1, true);
      saveState();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      focusIndex((cur >= 0 ? cur : 0) - 1, true);
      saveState();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleTray(focusedId);
    } else if (e.key === '[') {
      e.preventDefault();
      spread = Math.max(0, spread - 12);
      playPaperBrush(0.4, spread / 100);
      renderFan();
      saveState();
    } else if (e.key === ']') {
      e.preventDefault();
      spread = Math.min(100, spread + 12);
      playPaperBrush(0.4, spread / 100);
      renderFan();
      saveState();
    }
  });

  // Deck tab switching
  for (const tab of document.querySelectorAll('.deck-tab')) {
    tab.onclick = () => {
      const next = tab.dataset.deck;
      if (!next || next === activeDeckId) return;
      activeDeckId = next;
      const list = deckSwatches();
      focusedId = list[Math.floor(list.length / 2)].id;
      lastBrushIndex = -1;
      playCardPull(false);
      renderAll();
      saveState();
    };
  }

  // Spread slider & fold/expand button
  el('spreadRange').addEventListener('input', e => {
    const next = Number(e.target.value);
    const delta = Math.abs(next - spread);
    spread = next;
    if (delta >= 4) playPaperBrush(Math.min(1, delta / 14), spread / 100);
    renderFan();
  });
  el('spreadRange').addEventListener('change', saveState);

  el('spreadToggle').onclick = () => {
    spread = spread >= 35 ? 0 : 88;
    playCardPull(spread === 0);
    renderFan();
    saveState();
  };

  el('pullBtn').onclick = () => toggleTray(focusedId);

  el('clearTrayBtn').onclick = () => {
    if (!trayIds.length) return;
    undoStack = trayIds.slice();
    trayIds = [];
    playCardPull(true);
    showToast(dict().clearedToast);
    renderAll();
    saveState();
  };

  el('undoBtn').onclick = () => {
    if (!undoStack || !undoStack.length) return;
    trayIds = undoStack.slice(0, MAX_TRAY);
    undoStack = null;
    playCardPull(false);
    renderAll();
    saveState();
  };

  // Copy value buttons
  const copyMap = {
    'copyHex': () => el('valHex').textContent,
    'copyRgb': () => `rgb(${el('valRgb').textContent})`,
    'copyHsl': () => `hsl(${el('valHsl').textContent})`,
    'copyCmyk': () => `cmyk(${el('valCmyk').textContent})`
  };
  for (const [btnId, getter] of Object.entries(copyMap)) {
    el(btnId).onclick = () => {
      const value = getter();
      copyText(value, dict().copiedToast.replace('{value}', value));
    };
  }

  // Sound toggle
  el('soundToggle').onclick = () => {
    soundEnabled = !soundEnabled;
    writeStore(STORAGE_SOUND, soundEnabled ? '1' : '0');
    if (soundEnabled) playPaperBrush(0.45, 0.5);
    else suspendAudio();
    renderSoundButton();
  };

  // Share palette link (R053: outcome/parameterized tool places Share on main bar).
  function buildShareUrl() {
    const base = location.protocol === 'file:' ? OFFICIAL_URL : (location.origin + location.pathname);
    const ids = (trayIds.length ? trayIds : [focusedId]).map(id => {
      const sw = swatchById(id);
      if (!sw) return null;
      return sw.custom ? sw.hex.slice(1) : sw.id;
    }).filter(Boolean);
    const hash = '#deck=' + encodeURIComponent(activeDeckId) + '&cards=' + encodeURIComponent(ids.join(','));
    return base + hash;
  }

  el('shareBtn').onclick = async () => {
    const url = buildShareUrl();
    if (navigator.share) {
      try {
        await navigator.share({ title: dict().appTitle, text: dict().shareText, url });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    await copyText(url, dict().shareCopied);
  };

  // ---------- Reference Picker (Camera / Local Photo / Screen Eyedropper / Manual Hex) ----------
  const pickerDialog = el('pickerDialog');
  const cameraBox = el('cameraBox');
  const cameraVideo = el('cameraVideo');
  const photoCanvas = el('photoCanvas');
  const reticle = el('reticle');
  const cameraBadge = el('cameraBadge');
  const pickerPlaceholder = el('pickerPlaceholder');
  const pickerStatus = el('pickerStatus');
  const cameraToggleBtn = el('cameraToggleBtn');
  const cameraFreezeBtn = el('cameraFreezeBtn');
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = 5;
  sampleCanvas.height = 5;
  const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

  function updateSamplePreview(hex) {
    const norm = SwatchColor.normalizeHex(hex);
    if (!norm) return;
    sampleHex = norm;
    el('sampleSwatchBig').style.background = norm;
    el('nativeColorInput').value = norm;
    if (document.activeElement !== el('manualHexInput')) {
      el('manualHexInput').value = norm;
    }
    const matches = SwatchColor.nearestSwatches(norm, ALL_SWATCHES, 3);
    const list = el('nearestList');
    const frag = document.createDocumentFragment();
    for (const { swatch } of matches) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nearest-btn';
      btn.onclick = () => {
        activeDeckId = swatch.deckId;
        focusedId = swatch.id;
        if (!trayIds.includes(swatch.id) && trayIds.length < MAX_TRAY) {
          trayIds.push(swatch.id);
        }
        stopCamera();
        pickerDialog.close();
        playCardPull(false);
        renderAll();
        saveState();
      };
      const dot = document.createElement('span');
      dot.className = 'nearest-dot';
      dot.style.background = swatch.hex;
      const code = document.createElement('span');
      code.className = 'nearest-code';
      code.textContent = swatch.id;
      const name = document.createElement('span');
      name.className = 'nearest-name';
      name.textContent = swatchName(swatch);
      btn.append(dot, code, name);
      frag.append(btn);
    }
    list.replaceChildren(frag);
  }

  function updateCameraFreezeUI() {
    const active = Boolean(cameraStream);
    cameraFreezeBtn.hidden = !active;
    cameraFreezeBtn.textContent = cameraFrozen ? dict().cameraResume : dict().cameraFreeze;
    cameraFreezeBtn.setAttribute('aria-pressed', cameraFrozen ? 'true' : 'false');
    reticle.classList.toggle('frozen', active && cameraFrozen);
    cameraBadge.hidden = !active;
    cameraBadge.classList.toggle('frozen', active && cameraFrozen);
    cameraBadge.textContent = cameraFrozen ? dict().cameraFrozenStatus : dict().cameraLiveHint;
  }

  function stopCamera() {
    if (cameraRaf) {
      cancelAnimationFrame(cameraRaf);
      cameraRaf = 0;
    }
    cameraFrozen = false;
    if (cameraStream) {
      for (const track of cameraStream.getTracks()) {
        try { track.stop(); } catch { /* ignore */ }
      }
      cameraStream = null;
    }
    cameraVideo.srcObject = null;
    cameraVideo.hidden = true;
    reticle.hidden = !photoLoaded;
    reticle.classList.remove('frozen');
    if (!photoLoaded) {
      reticle.style.left = '';
      reticle.style.top = '';
    }
    cameraToggleBtn.textContent = dict().cameraStart;
    updateCameraFreezeUI();
    if (!photoLoaded) {
      pickerPlaceholder.hidden = false;
    }
  }

  function sampleCameraFrame() {
    if (!cameraStream || cameraFrozen) return;
    if (cameraVideo.readyState < 2) {
      cameraRaf = requestAnimationFrame(sampleCameraFrame);
      return;
    }
    const vw = cameraVideo.videoWidth;
    const vh = cameraVideo.videoHeight;
    if (vw > 0 && vh > 0 && sampleCtx) {
      const size = Math.max(5, Math.floor(Math.min(vw, vh) * 0.05));
      sampleCtx.drawImage(cameraVideo, (vw - size) / 2, (vh - size) / 2, size, size, 0, 0, 5, 5);
      const pixels = sampleCtx.getImageData(0, 0, 5, 5).data;
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        r += pixels[i];
        g += pixels[i + 1];
        b += pixels[i + 2];
      }
      const hex = SwatchColor.rgbToHex(r / 25, g / 25, b / 25);
      if (hex !== sampleHex) updateSamplePreview(hex);
    }
    cameraRaf = requestAnimationFrame(sampleCameraFrame);
  }

  function toggleCameraFreeze() {
    if (!cameraStream) return;
    cameraFrozen = !cameraFrozen;
    if (cameraFrozen) {
      if (cameraRaf) {
        cancelAnimationFrame(cameraRaf);
        cameraRaf = 0;
      }
      try { cameraVideo.pause(); } catch { /* ignore */ }
      playPaperBrush(0.3, 0.5);
    } else {
      cameraVideo.play().catch(() => {});
      cameraRaf = requestAnimationFrame(sampleCameraFrame);
    }
    updateCameraFreezeUI();
  }

  async function startCamera() {
    if (cameraStream) {
      stopCamera();
      return;
    }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      pickerStatus.textContent = dict().cameraUnavailable;
      return;
    }
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false
      });
      photoLoaded = false;
      cameraFrozen = false;
      photoCanvas.hidden = true;
      el('photoHint').hidden = true;
      pickerPlaceholder.hidden = true;
      cameraVideo.hidden = false;
      reticle.style.left = '';
      reticle.style.top = '';
      reticle.hidden = false;
      cameraVideo.srcObject = cameraStream;
      await cameraVideo.play().catch(() => {});
      cameraToggleBtn.textContent = dict().cameraStop;
      pickerStatus.textContent = '';
      updateCameraFreezeUI();
      cameraRaf = requestAnimationFrame(sampleCameraFrame);
    } catch (err) {
      stopCamera();
      pickerStatus.textContent = err?.name === 'NotAllowedError'
        ? dict().cameraDenied
        : dict().cameraUnavailable;
    }
  }

  cameraToggleBtn.onclick = startCamera;
  cameraFreezeBtn.onclick = toggleCameraFreeze;
  cameraVideo.onclick = toggleCameraFreeze;

  // Local photo sampling (never uploaded) with continuous drag + reticle tracking.
  function pickFromPhotoEvent(e) {
    if (!photoLoaded) return;
    const rect = photoCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const clampedX = Math.max(rect.left, Math.min(rect.right, e.clientX));
    const clampedY = Math.max(rect.top, Math.min(rect.bottom, e.clientY));
    const x = Math.max(0, Math.min(photoCanvas.width - 1, Math.round((clampedX - rect.left) * (photoCanvas.width / rect.width))));
    const y = Math.max(0, Math.min(photoCanvas.height - 1, Math.round((clampedY - rect.top) * (photoCanvas.height / rect.height))));
    const ctx = photoCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const sx = Math.max(0, x - 2);
    const sy = Math.max(0, y - 2);
    const sw = Math.min(5, photoCanvas.width - sx);
    const sh = Math.min(5, photoCanvas.height - sy);
    const pixels = ctx.getImageData(sx, sy, sw, sh).data;
    const count = Math.max(1, pixels.length / 4);
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      r += pixels[i]; g += pixels[i + 1]; b += pixels[i + 2];
    }
    const boxRect = cameraBox.getBoundingClientRect();
    reticle.style.left = (clampedX - boxRect.left) + 'px';
    reticle.style.top = (clampedY - boxRect.top) + 'px';
    reticle.hidden = false;
    updateSamplePreview(SwatchColor.rgbToHex(r / count, g / count, b / count));
  }
  photoCanvas.addEventListener('pointerdown', e => {
    photoDragging = true;
    try { photoCanvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    pickFromPhotoEvent(e);
  });
  photoCanvas.addEventListener('pointermove', e => {
    if (!photoDragging) return;
    pickFromPhotoEvent(e);
  });
  const endPhotoDrag = e => {
    if (!photoDragging) return;
    photoDragging = false;
    try { photoCanvas.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
  };
  photoCanvas.addEventListener('pointerup', endPhotoDrag);
  photoCanvas.addEventListener('pointercancel', endPhotoDrag);

  el('photoInput').addEventListener('change', e => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    if (photoObjectUrl) URL.revokeObjectURL(photoObjectUrl);
    photoObjectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const maxDim = 960;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      photoCanvas.width = Math.max(1, Math.round(img.width * scale));
      photoCanvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = photoCanvas.getContext('2d');
      ctx.drawImage(img, 0, 0, photoCanvas.width, photoCanvas.height);
      photoLoaded = true;
      pickerPlaceholder.hidden = true;
      cameraVideo.hidden = true;
      reticle.style.left = '';
      reticle.style.top = '';
      reticle.classList.remove('frozen');
      reticle.hidden = false;
      photoCanvas.hidden = false;
      el('photoHint').hidden = false;
      URL.revokeObjectURL(photoObjectUrl);
      photoObjectUrl = null;
    };
    img.onerror = () => {
      URL.revokeObjectURL(photoObjectUrl);
      photoObjectUrl = null;
      pickerStatus.textContent = dict().cameraUnavailable;
    };
    img.setAttribute('src', photoObjectUrl);
    e.target.value = '';
  });

  // Optional Screen EyeDropper (Chromium desktop only).
  if (typeof window.EyeDropper === 'function') {
    const dropBtn = el('screenDropperBtn');
    dropBtn.hidden = false;
    dropBtn.onclick = async () => {
      try {
        const dropper = new window.EyeDropper();
        const res = await dropper.open();
        if (res?.sRGBHex) updateSamplePreview(res.sRGBHex);
      } catch { /* cancelled */ }
    };
  }

  el('nativeColorInput').addEventListener('input', e => {
    updateSamplePreview(e.target.value);
    el('manualHexInput').value = sampleHex;
  });
  el('manualHexInput').addEventListener('input', e => {
    const norm = SwatchColor.normalizeHex(e.target.value);
    if (norm) updateSamplePreview(norm);
  });

  el('addSampleBtn').onclick = () => {
    const norm = SwatchColor.normalizeHex(sampleHex);
    if (!norm) return;
    let sw = customSwatches.find(c => c.hex === norm);
    let droppedFromTray = false;
    if (!sw) {
      if (customSwatches.length >= MAX_CUSTOM) {
        const dropped = customSwatches.shift();
        droppedFromTray = trayIds.includes(dropped.id);
        trayIds = trayIds.filter(id => id !== dropped.id);
      }
      sw = { id: 'CS-' + customSeq++, hex: norm, custom: true, seq: customSeq - 1 };
      customSwatches.push(sw);
    }
    if (!trayIds.includes(sw.id)) {
      if (trayIds.length >= MAX_TRAY) trayIds.shift();
      trayIds.push(sw.id);
    }
    focusedId = sw.id;
    stopCamera();
    pickerDialog.close();
    playCardPull(false);
    showToast(droppedFromTray ? dict().customCapNote : dict().sampleAdded);
    renderAll();
    saveState();
  };

  el('pickerBtn').onclick = () => {
    const cur = swatchById(focusedId);
    if (!cameraStream && !photoLoaded) {
      pickerStatus.textContent = dict().pickerIdleHint;
    }
    updateSamplePreview(cur?.hex || sampleHex);
    pickerDialog.showModal();
  };
  pickerDialog.addEventListener('close', () => {
    stopCamera();
  });

  // ---------- Minimal PNG Palette Card Exporter (1200×1500 offline Canvas) ----------
  const exportDialog = el('exportDialog');
  const exportCanvas = el('exportCanvas');

  function exportSwatchesList() {
    const pulled = trayIds.map(swatchById).filter(Boolean);
    if (pulled.length) return pulled;
    const deck = deckSwatches();
    const idx = Math.max(0, deck.findIndex(s => s.id === focusedId));
    const slice = [deck[Math.max(0, idx - 1)], deck[idx], deck[Math.min(deck.length - 1, idx + 1)]];
    return [...new Map(slice.map(s => [s.id, s])).values()];
  }

  function fitCanvasText(ctx, text, maxW) {
    const raw = String(text || '');
    if (ctx.measureText(raw).width <= maxW) return raw;
    let end = raw.length;
    while (end > 1 && ctx.measureText(raw.slice(0, end) + '…').width > maxW) {
      end--;
    }
    return raw.slice(0, end).trimEnd() + '…';
  }

  function renderPaletteCardCanvas() {
    const ctx = exportCanvas.getContext('2d');
    const W = 1200;
    const H = 1500;
    const items = exportSwatchesList();
    const hasCustom = items.some(s => s.custom);
    const today = new Date().toISOString().slice(0, 10);

    // Warm matte paper background
    ctx.fillStyle = '#f3f1eb';
    ctx.fillRect(0, 0, W, H);
    // Subtle cotton paper grain
    for (let i = 0; i < 4200; i++) {
      const gx = (i * 197 + 13) % W;
      const gy = (i * 353 + 29) % H;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(30,32,30,0.024)' : 'rgba(255,255,255,0.06)';
      ctx.fillRect(gx, gy, 2, 2);
    }

    // Outer hairline border
    ctx.strokeStyle = 'rgba(46, 61, 53, 0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, W - 96, H - 96);

    // Header
    ctx.fillStyle = '#1f2421';
    ctx.font = '600 44px system-ui, -apple-system, sans-serif';
    ctx.fillText(dict().appTitle, 92, 134);
    ctx.fillStyle = '#5c645e';
    ctx.font = '500 24px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(today, W - 92, 132);
    ctx.textAlign = 'left';

    // Subtitle: exact deck name when all cards belong to one deck; otherwise clean count label.
    const deckIds = new Set(items.map(s => s.deckId || 'custom'));
    const singleDeck = deckIds.size === 1 ? SWATCH_DECKS.find(d => deckIds.has(d.id)) : null;
    ctx.fillStyle = '#5c645e';
    ctx.font = '500 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(singleDeck ? dict()[singleDeck.labelKey] : `${items.length} × ${dict().trayTitle}`, 92, 178);

    // Swatch cards row
    const padX = 92;
    const gap = 22;
    const availW = W - padX * 2 - gap * (items.length - 1);
    const cardW = availW / items.length;
    const cardY = 232;
    const cardH = 820;

    items.forEach((sw, i) => {
      const x = padX + i * (cardW + gap);
      const data = SwatchColor.formatReadouts(sw.hex);

      // Soft drop shadow
      ctx.fillStyle = 'rgba(30, 34, 30, 0.08)';
      ctx.fillRect(x + 4, cardY + 10, cardW, cardH);

      // White cotton card frame
      ctx.fillStyle = '#faf9f5';
      ctx.fillRect(x, cardY, cardW, cardH);
      ctx.strokeStyle = 'rgba(31, 36, 33, 0.12)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, cardY, cardW, cardH);

      // Pigment block
      const chipH = 540;
      ctx.fillStyle = data.hex;
      ctx.fillRect(x, cardY, cardW, chipH);

      // Subtle matte sheen
      const sheen = ctx.createLinearGradient(x, cardY, x + cardW, cardY + chipH);
      sheen.addColorStop(0, 'rgba(255,255,255,0.1)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
      sheen.addColorStop(1, 'rgba(0,0,0,0.05)');
      ctx.fillStyle = sheen;
      ctx.fillRect(x, cardY, cardW, chipH);

      // Labels below chip
      const smallCard = items.length >= 4;
      const padInner = smallCard ? 16 : 22;
      const tx = x + padInner;
      const maxTextW = cardW - padInner * 2;
      let ty = cardY + chipH + 46;
      ctx.fillStyle = '#1f2421';
      ctx.font = `700 ${smallCard ? 21 : 26}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.fillText(sw.id, tx, ty, maxTextW);

      ty += 36;
      ctx.font = `600 ${smallCard ? 20 : 25}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(fitCanvasText(ctx, swatchName(sw), maxTextW), tx, ty, maxTextW);

      ty += 42;
      ctx.fillStyle = '#2e3d35';
      ctx.font = `600 ${smallCard ? 19 : 24}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.fillText(data.hexText, tx, ty, maxTextW);

      ty += 34;
      ctx.fillStyle = '#5c645e';
      ctx.font = `400 ${smallCard ? 14 : 18}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.fillText('RGB ' + data.rgbText, tx, ty, maxTextW);
      ty += 28;
      ctx.fillText('HSL ' + data.hslText, tx, ty, maxTextW);
      ty += 28;
      ctx.fillText('CMYK≈ ' + data.cmykText, tx, ty, maxTextW);
    });

    // WCAG contrast strip (1 card: vs White & Ink; 2-4 cards: active/anchor vs remaining cards)
    let py = 1126;
    ctx.strokeStyle = 'rgba(46, 61, 53, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(92, py - 28);
    ctx.lineTo(W - 92, py - 28);
    ctx.stroke();

    ctx.fillStyle = '#5c645e';
    ctx.font = '600 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('WCAG 2.1', 92, py + 8);

    const wcagPairs = [];
    if (items.length === 1) {
      const only = items[0];
      wcagPairs.push({ hexA: only.hex, hexB: '#FFFFFF' });
      wcagPairs.push({ hexA: only.hex, hexB: '#1A1C1A' });
    } else {
      const anchor = items.find(s => s.id === focusedId) || items[0];
      for (const other of items) {
        if (other.id !== anchor.id) wcagPairs.push({ hexA: anchor.hex, hexB: other.hex });
      }
    }

    let cx = 240;
    for (const pair of wcagPairs) {
      const ratio = SwatchColor.contrastRatio(pair.hexA, pair.hexB);
      const grade = SwatchColor.wcagGrade(ratio);
      ctx.fillStyle = pair.hexA;
      ctx.fillRect(cx, py - 14, 24, 24);
      ctx.strokeStyle = 'rgba(31, 36, 33, 0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx, py - 14, 24, 24);
      ctx.fillStyle = pair.hexB;
      ctx.fillRect(cx + 28, py - 14, 24, 24);
      ctx.strokeRect(cx + 28, py - 14, 24, 24);
      ctx.fillStyle = '#1f2421';
      ctx.font = '600 24px ui-monospace, Menlo, Consolas, monospace';
      ctx.fillText(`${ratio.toFixed(1)}:1 ${grade.code}`, cx + 64, py + 7);
      cx += 290;
    }

    // Footer notes
    ctx.fillStyle = '#6c746e';
    ctx.font = '400 21px system-ui, -apple-system, sans-serif';
    ctx.fillText(dict().exportFooterNote + (hasCustom ? '  ·  ' + dict().exportFooterRef : ''), 92, H - 104);
    ctx.textAlign = 'right';
    ctx.font = '500 21px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(`swatch-fan ${RELEASE} · TaiOne`, W - 92, H - 104);
    ctx.textAlign = 'left';

    exportBlob = null;
    exportCanvas.toBlob(blob => {
      exportBlob = blob;
      const shareBtn = el('sharePngBtn');
      if (blob && navigator.canShare && navigator.share) {
        try {
          const file = new File([blob], 'swatch-fan-palette.png', { type: 'image/png' });
          shareBtn.hidden = !navigator.canShare({ files: [file] });
        } catch {
          shareBtn.hidden = true;
        }
      } else {
        shareBtn.hidden = true;
      }
    }, 'image/png');
  }

  el('exportBtn').onclick = () => {
    renderPaletteCardCanvas();
    exportDialog.showModal();
  };

  el('downloadPngBtn').onclick = () => {
    const triggerDownload = blob => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.setAttribute('href', url);
      a.download = 'swatch-fan-palette.png';
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(dict().exportDone);
    };
    if (exportBlob) triggerDownload(exportBlob);
    else exportCanvas.toBlob(triggerDownload, 'image/png');
  };

  el('sharePngBtn').onclick = async () => {
    if (!exportBlob || !navigator.share) return;
    try {
      const file = new File([exportBlob], 'swatch-fan-palette.png', { type: 'image/png' });
      await navigator.share({ title: dict().appTitle, files: [file] });
    } catch { /* cancelled */ }
  };

  // Help dialog & global shortcuts
  const helpDialog = el('helpDialog');
  el('help').onclick = () => helpDialog.showModal();
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === '?' || (e.shiftKey && e.key === '/')) {
      if (!helpDialog.open && !pickerDialog.open && !exportDialog.open) {
        e.preventDefault();
        helpDialog.showModal();
      }
    }
  });

  // Translation
  function translate() {
    const code = currentLang();
    const t = messages[code] || messages.en;
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = t.appTitle;
    languageSelect.options[0].textContent = t.auto;
    languageSelect.value = langChoice || 'auto';
    el('language').setAttribute('aria-label', t.language);
    el('help').setAttribute('aria-label', t.help);
    el('close').setAttribute('aria-label', t.close);
    el('pickerClose').setAttribute('aria-label', t.close);
    el('exportClose').setAttribute('aria-label', t.close);
    el('fanStage').setAttribute('aria-label', t.fanStageLabel);
    el('spreadRange').setAttribute('aria-label', t.fanSpread);

    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (t[key] !== undefined) node.textContent = t[key];
    }
    for (const node of document.querySelectorAll('[data-rich]')) {
      const key = node.dataset.rich;
      if (t[key] !== undefined) renderRichParagraph(node, t[key]);
    }
    cameraToggleBtn.textContent = cameraStream ? t.cameraStop : t.cameraStart;
    updateCameraFreezeUI();
    if (!cameraStream && !photoLoaded && pickerDialog.open) {
      pickerStatus.textContent = t.pickerIdleHint;
    }
    renderVersionAndFooterLink();
    renderAll();
  }

  languageSelect.onchange = () => {
    langChoice = matchLanguage(languageSelect.value);
    if (langChoice) writeStore(STORAGE_LANG, langChoice);
    else removeStore(STORAGE_LANG);
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  };

  window.addEventListener('languagechange', () => {
    if (!langChoice) translate();
  });
  window.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      suspendAudio();
      stopCamera();
    }
  });
  window.addEventListener('pagehide', () => {
    stopCamera();
    closeAudio();
    if (photoObjectUrl) {
      URL.revokeObjectURL(photoObjectUrl);
      photoObjectUrl = null;
    }
  });

  // Expose update guard for site.js (manual PWA update won't disrupt active work).
  window.swatchFanCanReload = () =>
    customSwatches.length === 0 && !pickerDialog.open && !exportDialog.open;

  // Initialize
  loadPersistedState();
  applyHashParams();
  translate();
})();
