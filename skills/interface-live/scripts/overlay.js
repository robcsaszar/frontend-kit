(() => {
  const script = document.currentScript;
  if (!script || document.querySelector('live-variants-overlay')) return;

  const source = new URL(script.src);
  const HELPER = source.origin;
  const TOKEN = source.searchParams.get('t') ?? '';
  const STORE_PREFIX = 'live-overlay:';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const MIN_COUNT = 1;
  const MAX_COUNT = 6;
  const DEFAULT_COUNT = 3;
  const PROMPT_LIMIT = 2000;
  const PIN_TEXT_LIMIT = 200;
  const URL_LIMIT = 2048;
  const TITLE_LIMIT = 300;
  const SENT_CHECKS = 16;
  const CHECK_TEXT_LIMIT = 160;
  const CHECK_BUDGET_MS = 60;
  const ACTIVE_MODES = new Set(['writing', 'comparing', 'refining', 'closing', 'away']);
  const PENDING_DELAY_MS = 300;
  const PENDING_MIN_MS = 500;
  const CONFIRM_WINDOW_MS = 4000;
  const DONE_HOLD_MS = 2400;
  const INFO_HOLD_MS = 6000;
  const ARRIVAL_GRACE_MS = 1500;
  const OFFLINE_GRACE_MS = 4000;
  const NOTE_FRESH_MS = 15000;
  const RETRY_MS = { first: 1000, most: 10000 };
  const WORK_KEY = 'work';
  const ELAPSED_AFTER_S = 10;
  const TICK_MS = 1000;
  const BAR_GAP_PX = 16;
  const LABEL_ROOM_PX = 28;
  const TIP_GAP_PX = 8;
  const TIP_DELAY_MS = 450;
  const FLASH_HOLD_MS = 4000;
  const { BRIEFS, IMAGE_REFUSALS, MODE_HINTS, HINTS, REFUSALS } = liveOverlayText;

  const life = new AbortController();
  let pickLife = null;
  let stream = null;
  let ticker = 0;
  let lastKey = '';
  let lastNoteSeq = Number(readStore(sessionStorage, 'note')) || 0;
  let retryTimer = 0;
  let retryMs = RETRY_MS.first;
  const saved = readWork();

  const ui = {
    mode: 'idle',
    session: null,
    hovered: null,
    picked: null,
    pickedPath: '',
    view: 0,
    arrived: 0,
    draft: '',
    refineDraft: '',
    brief: null,
    count: clampCount(Number(readStore(localStorage, 'count'))),
    notice: null,
    hint: null,
    busy: null,
    pendingShown: false,
    confirm: null,
    offline: false,
    readyAt: 0,
    doneText: '',
    hidden: false,
    tone: 'light',
    tuneOpen: false,
    briefOpen: false,
    flash: null,
  };

  function readStore(storage, key) {
    try { return storage.getItem(STORE_PREFIX + key); } catch { return null; }
  }

  function readWork() {
    try { return JSON.parse(readStore(sessionStorage, WORK_KEY)) ?? {}; } catch { return {}; }
  }

  function writeStore(storage, key, value) {
    try { storage.setItem(STORE_PREFIX + key, value); } catch { return; }
  }

  function clampCount(value) {
    return Number.isInteger(value) && value >= MIN_COUNT && value <= MAX_COUNT ? value : DEFAULT_COUNT;
  }

  function on(target, type, handler, options = {}) {
    target.addEventListener(type, handler, { ...options, signal: options.signal ?? life.signal });
  }

  function h(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value == null || value === false) continue;
      if (key === 'text') node.textContent = value;
      else if (key === 'style') node.style.cssText = value;
      else node.setAttribute(key, value === true ? '' : String(value));
    }
    node.append(...children.flat().filter((child) => child != null && child !== false));
    return node;
  }

  function icon(path) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    for (const [name, value] of Object.entries({ viewBox: '0 0 16 16', width: '16', height: '16', 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.75', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) svg.setAttribute(name, value);
    const line = document.createElementNS(SVG_NS, 'path');
    line.setAttribute('d', path);
    svg.append(line);
    return svg;
  }

  const ICON_PATH = {
    previous: 'M10 3 5 8l5 5',
    next: 'M6 3l5 5-5 5',
    check: 'M3 8.5 6.5 12 13 4.5',
    pick: 'M12.5 8a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM8 1.5v3M8 11.5v3M1.5 8h3M11.5 8h3',
    design: 'M2.5 2.5H7V7H2.5zM9 2.5h4.5V7H9zM2.5 9H7v4.5H2.5zM13.5 11.25a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Z',
    checks: 'M2 5V3a1 1 0 0 1 1-1h2M11 2h2a1 1 0 0 1 1 1v2M14 11v2a1 1 0 0 1-1 1h-2M5 14H3a1 1 0 0 1-1-1v-2M5.5 8.2l1.8 1.8 3.2-3.8',
    exit: 'M8 2v5.5M4.6 4.2a5 5 0 1 0 6.8 0',
    close: 'M4 4l8 8M12 4l-8 8',
    tune: 'M2 5h6M12 5h2M2 11h2M8 11h6M12 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM8 11a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
    mark: 'M2.5 13.5l.7-3.2 7.6-7.6a1.4 1.4 0 0 1 2 0l.5.5a1.4 1.4 0 0 1 0 2l-7.6 7.6-3.2.7ZM9.5 4 12 6.5',
    brief: 'M2.5 4h1M6 4h7.5M2.5 8h1M6 8h7.5M2.5 12h1M6 12h5',
    send: 'M8 13V3M3.5 7.5 8 3l4.5 4.5',
    discard: 'M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5',
    stop: 'M4.5 4.5h7v7h-7z',
    fewer: 'M4 8h8',
    more: 'M4 8h8M8 4v8',
    open: 'M4 6l4 4 4-4',
  };

  const host = document.createElement('live-variants-overlay');
  host.style.cssText = 'all: initial; position: fixed; left: 0; top: 0; width: 0; height: 0; z-index: 2147483647;';
  const root = host.attachShadow({ mode: 'open' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(liveOverlayCss({ barGap: BAR_GAP_PX, pendingDelay: PENDING_DELAY_MS }));
  root.adoptedStyleSheets = [sheet];
  const dom = createLiveDom({ host });
  const { labelOf, labelOfNode, boxOf, clip, pickable, STEPS, startNode, pathOf, findByPath, describe, pageTone } = dom;
  const layer = h('div', { class: 'layer' });
  const mark = h('div', { class: 'mark', hidden: true }, h('span', { class: 'mark-label' }));
  const loader = createLiveLoader({ h, on, svgNs: SVG_NS, boxOf });
  const veil = loader.node;
  const findingsLayer = h('div', { class: 'findings', 'aria-hidden': 'true' });
  const bar = h('section', { class: 'bar', 'aria-label': 'Live variants' });
  const tip = h('div', { class: 'tip', role: 'tooltip', hidden: true });
  let tipTimer = 0;
  const checks = createLiveChecks({ host, describeNode: dom.describeNode });
  const checkView = createLiveCheckView({ h, checks, layer: findingsLayer, boxOf, clip, labelRoom: LABEL_ROOM_PX, notify: (text) => notify('info', text), render: () => render() });
  const notes = createLiveNotes({
    h, on, host, svgNs: SVG_NS, describeNode: dom.describeNode, helper: HELPER, token: TOKEN,
    hint: (text) => flashHint(text, null),
    changed: ({ focusPin } = {}) => {
      saveWork();
      render();
      if (focusPin) bar.querySelector(`[data-ref="pin-${focusPin}"]`)?.focus();
    },
  });
  const panels = createLivePanels({
    h, on, bar, icon, closePath: ICON_PATH.close, helper: HELPER, token: TOKEN,
    changed: ({ focus } = {}) => {
      render();
      if (focus) bar.querySelector(`[data-ref="${focus}"]`)?.focus();
    },
  });
  layer.append(findingsLayer, mark, notes.surface, veil, bar, panels.panel, tip);
  root.append(layer);

  function updateTone() {
    ui.tone = pageTone();
    layer.dataset.tone = ui.tone;
  }

  function markColors() {
    const style = getComputedStyle(layer);
    const read = (name) => style.getPropertyValue(name).trim();
    return { accent: read('--accent'), edge: read('--edge'), ink: read('--accent-ink') };
  }

  function variants(count) {
    return `${count} variant${count === 1 ? '' : 's'}`;
  }

  function setNode() {
    return ui.session ? document.querySelector(`[data-live-set="${ui.session.id}"]`) : null;
  }

  function optionNumber(node) {
    return Number(node.getAttribute('data-live-option'));
  }

  function optionNodes(set) {
    return [...set.children].filter((child) => child.hasAttribute('data-live-option')).sort((a, b) => optionNumber(a) - optionNumber(b));
  }

  function shownView() {
    return ui.mode === 'comparing' || ui.mode === 'refining' || ui.mode === 'closing' ? ui.view : 0;
  }

  function targetNode() {
    const set = setNode();
    if (set) return optionNodes(set).find((node) => optionNumber(node) === shownView()) ?? set;
    return ui.session ? findByPath(ui.session.element) : null;
  }

  function currentControls() {
    return ui.session?.knobs?.[ui.view] ?? [];
  }

  function knobKey() {
    return `${ui.session?.id}:${ui.view}`;
  }

  function syncKnobs() {
    const before = panels.tuner.key;
    panels.tuner.sync(knobKey(), currentControls());
    if (panels.tuner.key !== before && saved.knobs?.[knobKey()]) panels.tuner.restore(saved.knobs[knobKey()]);
  }

  function composeWork() {
    return { path: ui.pickedPath, draft: ui.draft, brief: ui.brief, marks: notes.marks };
  }

  function saveWork() {
    const id = ui.session?.id;
    saved.compose = ui.mode === 'composing' && ui.pickedPath ? composeWork() : saved.waiting ? saved.compose : null;
    if (id) saved.refine = ui.refineDraft ? { id, text: ui.refineDraft } : null;
    if (id) saved.knobs = Object.fromEntries(Object.entries(saved.knobs ?? {}).filter(([key]) => key.startsWith(`${id}:`)));
    writeStore(sessionStorage, WORK_KEY, JSON.stringify({ ...saved, waiting: undefined }));
  }

  function resumeCompose() {
    const work = saved.compose;
    if (!saved.waiting || !work || ui.session || ui.mode !== 'idle') return;
    const node = document.querySelector(work.path);
    if (!node) return;
    saved.waiting = false;
    ui.picked = node;
    ui.pickedPath = work.path;
    ui.brief = work.brief ?? null;
    notes.attach(node);
    notes.restore(work.marks);
    setMode('composing');
  }

  function showOption(set) {
    syncKnobs();
    for (const node of optionNodes(set)) {
      const shown = optionNumber(node) === shownView();
      const wanted = shown ? 'contents' : 'none';
      if (node.style.display !== wanted) node.style.display = wanted;
      if (shown && shownView() > 0) panels.applyKnobs(node, currentControls(), panels.tuner.values);
    }
  }

  function position(node, box) {
    node.hidden = !box;
    if (!box) return;
    node.style.transform = `translate(${Math.round(box.left)}px, ${Math.round(box.top)}px)`;
    node.style.width = `${Math.round(box.width)}px`;
    node.style.height = `${Math.round(box.height)}px`;
  }

  function positionLabel() {
    if (ui.mode === 'picking' && ui.hovered) return labelOfNode(ui.hovered);
    if (ui.mode === 'composing' && ui.picked) return labelOfNode(ui.picked);
    if (ui.mode === 'comparing') return ui.view === 0 ? 'Original' : `Variant ${ui.view}`;
    return '';
  }

  function place() {
    if (life.signal.aborted) return;
    const marked = { picking: ui.hovered, composing: ui.picked, comparing: targetNode() }[ui.mode] ?? null;
    const markBox = clip(boxOf(marked));
    position(mark, markBox);
    mark.dataset.look = ui.mode === 'comparing' ? 'dashed' : 'solid';
    mark.toggleAttribute('data-below', Boolean(markBox) && markBox.rawTop < LABEL_ROOM_PX);
    mark.firstChild.textContent = positionLabel();
    if (ui.mode !== 'composing' && notes.marking) notes.setMarking(false);
    notes.place();
    checkView.place();
    const working = ui.mode === 'writing' || ui.mode === 'refining' ? targetNode() : null;
    const veiled = clip(boxOf(working));
    position(veil, veiled);
    if (!veiled) loader.rest();
    if (veiled) {
      const refined = ui.mode === 'refining' ? ui.session.option : 0;
      loader.update({ frame: veiled, target: working, count: ui.session.count, landed: (index) => (refined ? index + 1 !== refined : index < ui.arrived) });
    }
    const focus = markBox ?? veiled;
    const barHeight = bar.getBoundingClientRect().height + BAR_GAP_PX * 2;
    const overBottom = focus ? focus.rawBottom - (innerHeight - barHeight) : 0;
    const overTop = focus ? barHeight - focus.rawTop : 0;
    bar.dataset.dock = overBottom > 0 && overTop < overBottom ? 'top' : 'bottom';
  }

  const queued = new Set();
  function onNextFrame(run) {
    if (queued.has(run)) return;
    queued.add(run);
    requestAnimationFrame(() => {
      queued.delete(run);
      if (!life.signal.aborted) run();
    });
  }

  const schedulePlace = () => onNextFrame(place);
  const scheduleSync = () => onNextFrame(sync);

  function elapsedText() {
    const seconds = Math.floor((Date.now() - Date.parse(ui.session?.since ?? '')) / 1000);
    return Number.isFinite(seconds) && seconds >= ELAPSED_AFTER_S ? `${seconds} s` : '';
  }

  function progressText() {
    return [ui.mode === 'writing' && `${ui.arrived} of ${ui.session.count} in source`, elapsedText()].filter(Boolean).join(' · ');
  }

  function workLabel() {
    return ui.mode === 'refining' ? `Refining variant ${ui.session.option}` : `Writing ${variants(ui.session.count)}`;
  }

  function tick() {
    const meta = bar.querySelector('[data-ref="progress"]');
    if (meta) meta.textContent = progressText();
    if (ui.session) loader.caption(workLabel(), progressText() || (ui.mode === 'refining' ? 'The other variants stay as they are' : ''));
  }

  function syncTicker() {
    const working = ui.mode === 'writing' || ui.mode === 'refining';
    if (working && !ticker) ticker = setInterval(tick, TICK_MS);
    if (!working) ticker = clearInterval(ticker) ?? 0;
    if (working) tick();
  }

  function button(content, action, { primary = false, soft = false, iconOnly = false, target = false, choice = false, shrink = false, confirming = false, label = null, hint = null, pendingText = null, pressed = null, value = null, ref = null } = {}) {
    const busy = ui.busy === action;
    const node = h('button', {
      type: 'button',
      class: [primary && 'primary', soft && 'soft', iconOnly && 'icon', target && 'target', choice && 'choice', shrink && 'shrink'].filter(Boolean).join(' ') || null,
      'data-action': action,
      'data-ref': ref ?? action,
      'data-value': value,
      'data-hint': hint ?? HINTS[action],
      'data-confirming': confirming,
      'aria-label': label,
      'aria-pressed': pressed === null ? null : String(pressed),
      'aria-busy': busy ? 'true' : null,
    });
    const shown = busy && ui.pendingShown ? [h('span', { class: 'spinner', 'aria-hidden': 'true' }), pendingText ?? content] : [content];
    node.append(...shown.flat().filter((part) => part != null && part !== false));
    return node;
  }

  const spacer = () => h('span', { class: 'spacer' });
  const divider = () => h('span', { class: 'sep', 'aria-hidden': 'true' });
  const row = (...children) => h('div', { class: 'row' }, ...children);
  const key = (text) => h('kbd', { text });

  function exitButton() {
    return ui.confirm === 'exit'
      ? button('End and discard?', 'exit', { confirming: true })
      : button(icon(ICON_PATH.exit), 'exit', { iconOnly: true, label: 'Exit live mode' });
  }

  function discardButton(compact = false) {
    if (ui.confirm === 'discard') return button(compact ? 'Discard all?' : `Discard ${variants(ui.session.count)}?`, 'discard', { confirming: true });
    return compact
      ? button(icon(ICON_PATH.discard), 'discard', { iconOnly: true, label: 'Discard all variants' })
      : button('Discard all', 'discard', { soft: true });
  }

  function checksButton() {
    const { on: active, running, findings } = checkView.state;
    const badge = active && !running ? h('span', { class: 'badge', text: String(findings.length) }) : null;
    const label = running ? 'Checks, running' : active ? `Checks, ${findings.length} found` : 'Checks';
    return button([icon(ICON_PATH.checks), badge], 'checks', { iconOnly: !badge, pressed: active, label });
  }

  const tools = () => [divider(), button(icon(ICON_PATH.design), 'design', { iconOnly: true, pressed: panels.designOpen, label: 'Design context' }), checksButton()];

  function field(ref, labelText, value, placeholder) {
    const input = h('textarea', { 'data-ref': ref, rows: 1, maxlength: PROMPT_LIMIT, placeholder, enterkeyhint: 'send', 'aria-label': labelText });
    input.value = value;
    return input;
  }

  function briefButton() {
    const chosen = BRIEFS.find((brief) => brief.id === ui.brief);
    return button([icon(ICON_PATH.brief), h('span', { class: 'clip', text: chosen ? chosen.label : 'Brief' }), icon(ICON_PATH.open)], 'briefs', {
      shrink: true, soft: !chosen, pressed: chosen ? true : null, label: chosen ? `Starting brief: ${chosen.label}. Change it` : 'Choose a starting brief',
    });
  }

  function briefChoices() {
    if (!ui.briefOpen) return null;
    return h('div', { class: 'choices', role: 'group', 'aria-label': 'Starting brief, optional, one at most' },
      BRIEFS.map((brief) => button([h('span', { text: brief.label }), h('span', { class: 'choice-hint', text: brief.hint })], 'brief', {
        choice: true, pressed: ui.brief === brief.id, value: brief.id, ref: `brief-${brief.id}`, hint: '',
      })));
  }

  function marksSummary() {
    const pins = notes.pins.length;
    const strokes = notes.strokeCount;
    if (!pins && !strokes) return notes.marking ? 'Click to pin, drag to draw' : '';
    const part = (n, word) => n && `${n} ${word}${n === 1 ? '' : 's'}`;
    return [part(pins, 'pin'), part(strokes, 'stroke')].filter(Boolean).join(', ');
  }

  function pinRows() {
    if (!notes.pins.length) return null;
    return h('div', { class: 'pins' }, notes.pins.map((pin) => {
      const input = h('input', { type: 'text', 'data-pin': pin.n, 'data-ref': `pin-${pin.n}`, maxlength: PIN_TEXT_LIMIT, 'aria-label': `Note for pin ${pin.n}`, placeholder: pin.target || 'What should change here' });
      input.value = pin.text;
      return h('div', { class: 'pin-row' }, h('span', { class: 'pin-no', 'aria-hidden': 'true', text: String(pin.n) }), input,
        button(icon(ICON_PATH.close), 'removePin', { iconOnly: true, value: pin.n, ref: `remove-${pin.n}`, label: `Remove pin ${pin.n}` }));
    }));
  }

  function tuneRow() {
    const controls = currentControls();
    return ui.tuneOpen && controls.length ? panels.knobControls(controls, panels.tuner.values) : null;
  }

  function tuneButton() {
    const controls = currentControls();
    if (!controls.length || ui.view === 0) return null;
    return button([icon(ICON_PATH.tune), h('span', { class: 'badge', text: String(controls.length) })], 'tune', { pressed: ui.tuneOpen, label: `Tune, ${controls.length} controls` });
  }

  function positionDots() {
    return h('span', { class: 'dots', 'aria-hidden': 'true' },
      Array.from({ length: ui.session.count + 1 }, (_, i) => h('span', { class: 'dot', 'data-origin': i === 0, 'data-on': i === ui.view })));
  }

  function stopButton() {
    return ui.confirm === 'cancelSession'
      ? button('Stop and restore?', 'cancelSession', { confirming: true })
      : button([icon(ICON_PATH.stop), 'Stop'], 'cancelSession', { soft: true });
  }

  const VIEWS = {
    idle: () => [row(button([icon(ICON_PATH.pick), 'Pick element'], 'pick', { primary: true }), ...tools(), exitButton())],
    picking: () => [row(
      h('p', { class: 'status', text: 'Pick an element' }),
      h('span', { class: 'chip', text: ui.hovered ? labelOfNode(ui.hovered) : 'none yet' }),
      h('span', { class: 'keys', 'aria-hidden': 'true' }, key('↑↓←→'), 'move', key('↵'), 'pick', key('esc'), 'stop'),
      divider(),
      button(icon(ICON_PATH.close), 'stopPick', { iconOnly: true, label: 'Stop picking' }),
    )],
    composing: () => {
      const summary = marksSummary();
      return [
        row(
          button([icon(ICON_PATH.pick), h('span', { class: 'chip', text: labelOfNode(ui.picked) })], 'repick', { target: true, label: `Picked ${labelOfNode(ui.picked)}. Pick another` }),
          spacer(),
          ...tools(),
          divider(),
          button(icon(ICON_PATH.close), 'cancel', { iconOnly: true, label: 'Close without sending' }),
        ),
        briefChoices(),
        pinRows(),
        field('prompt', 'What should change', ui.draft, ui.brief ? 'Anything to add? Optional' : 'What should change? Enter sends'),
        row(
          briefButton(),
          button([icon(ICON_PATH.mark), notes.marking ? 'Done' : 'Mark'], 'mark', { soft: !notes.marking, pressed: notes.marking ? true : null, label: notes.marking ? 'Done marking' : 'Mark up the element' }),
          summary && h('span', { class: 'meta', 'aria-live': 'polite', text: summary }),
          notes.hasMarks && button(icon(ICON_PATH.discard), 'clearMarks', { iconOnly: true, label: 'Clear marks' }),
          spacer(),
          h('div', { class: 'count', role: 'group', 'aria-label': 'Number of variants' },
            button(icon(ICON_PATH.fewer), 'fewer', { iconOnly: true, label: 'Fewer variants' }),
            h('output', { 'aria-live': 'polite', text: String(ui.count) }),
            button(icon(ICON_PATH.more), 'more', { iconOnly: true, label: 'More variants' })),
          button(`Make ${variants(ui.count)}`, 'submit', { primary: true, pendingText: 'Sending' }),
        ),
      ];
    },
    writing: () => [row(
      h('span', { class: 'spinner', 'aria-hidden': 'true' }),
      h('p', { class: 'status', text: workLabel() }),
      h('span', { class: 'dots', 'aria-hidden': 'true' }, Array.from({ length: ui.session.count }, (_, i) => h('span', { class: 'dot', 'data-on': i < ui.arrived }))),
      h('span', { class: 'meta', 'data-ref': 'progress', text: progressText() }),
      spacer(),
      stopButton(),
      divider(),
      exitButton(),
    )],
    comparing: () => {
      const shown = ui.view;
      return [
        row(
          button(icon(ICON_PATH.previous), 'prev', { iconOnly: true, label: 'Previous variant' }),
          positionDots(),
          button(icon(ICON_PATH.next), 'next', { iconOnly: true, label: 'Next variant' }),
          h('p', { class: 'status', 'aria-live': 'polite', text: shown === 0 ? 'Original' : `Variant ${shown} of ${ui.session.count}` }),
          ui.confirm !== 'discard' && tuneButton(),
          spacer(),
          discardButton(true),
          shown === 0
            ? button([icon(ICON_PATH.check), 'Keep original'], 'keep', { primary: true, hint: HINTS.keepOriginal, pendingText: 'Saving' })
            : button([icon(ICON_PATH.check), `Keep ${shown}`], 'keep', { primary: true, pendingText: 'Saving', label: `Keep variant ${shown}` }),
          ...tools(),
          exitButton(),
        ),
        tuneRow(),
        shown > 0 && h('div', { class: 'entry' },
          field('refine', `Refine variant ${shown}`, ui.refineDraft, `Refine variant ${shown}: say what to change`),
          button(icon(ICON_PATH.send), 'refine', { soft: true, iconOnly: true, label: `Send the change for variant ${shown}`, pendingText: '' })),
      ];
    },
    refining: () => [row(
      h('span', { class: 'spinner', 'aria-hidden': 'true' }),
      h('p', { class: 'status', text: workLabel() }),
      h('span', { class: 'meta', 'data-ref': 'progress', text: progressText() }),
      spacer(),
      divider(),
      exitButton(),
    )],
    closing: () => [row(
      h('span', { class: 'spinner reveal', 'aria-hidden': 'true' }),
      h('p', { class: 'status', text: ui.session.option ? `Saving variant ${ui.session.option}` : 'Restoring the original' }),
    )],
    away: () => {
      const label = labelOf(ui.session.element);
      const here = Boolean(setNode() || findByPath(ui.session.element));
      let text = `Variants of ${label} are being written, but that element is not on this page. Open the page that shows it to watch them arrive.`;
      if (ui.session.phase === 'comparing') {
        text = here
          ? `${variants(ui.session.count)} are ready in your source, but this page has not shown them yet. Reload the page if they do not appear.`
          : `${variants(ui.session.count)} of ${label} are ready, but that element is not on this page. Open the page that shows it to compare them.`;
      }
      return [h('p', { class: 'away', text }), row(spacer(), button('Hide', 'hide'), discardButton())];
    },
    collapsed: () => [row(h('p', { class: 'meta', text: 'Variants waiting' }), button('Show', 'show', { soft: true }))],
    done: () => [row(icon(ICON_PATH.check), h('p', { class: 'status', text: ui.doneText }))],
  };

  function hideTip() {
    clearTimeout(tipTimer);
    tip.hidden = true;
  }

  function showTip(anchor, text, kind = 'help') {
    clearTimeout(tipTimer);
    if (!anchor?.isConnected || !text) return hideTip();
    tip.textContent = text;
    tip.dataset.kind = kind;
    tip.hidden = false;
    const at = anchor.getBoundingClientRect();
    const size = tip.getBoundingClientRect();
    const left = Math.max(TIP_GAP_PX, Math.min(innerWidth - size.width - TIP_GAP_PX, at.left + at.width / 2 - size.width / 2));
    const above = at.top - size.height - TIP_GAP_PX;
    tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(above >= TIP_GAP_PX ? above : at.bottom + TIP_GAP_PX)}px)`;
  }

  function showFlash() {
    if (!ui.flash) return;
    if (Date.now() >= ui.flash.until) return void (ui.flash = null);
    showTip((ui.flash.ref && bar.querySelector(`[data-ref="${ui.flash.ref}"]`)) || bar, ui.flash.text, 'warn');
  }

  function currentHint() {
    return ui.hint ?? MODE_HINTS[ui.mode] ?? '';
  }

  function render() {
    if (life.signal.aborted) return;
    layer.dataset.tone = ui.tone;
    const active = root.activeElement;
    const ref = bar.contains(active) ? active?.dataset.ref ?? null : null;
    const selection = ref && typeof active.selectionStart === 'number' ? [active.selectionStart, active.selectionEnd] : null;
    const view = ui.hidden && ui.mode === 'away' ? 'collapsed' : ui.mode;
    if (view !== 'composing') ui.briefOpen = false;
    bar.dataset.mode = view;
    const children = VIEWS[view]();
    if (ui.offline) children.unshift(h('p', { class: 'meta', role: 'status', text: 'Lost contact with the helper. Retrying. Your text and marks are kept.' }));
    if (ui.notice) {
      children.unshift(h('div', { class: 'notice', 'data-kind': ui.notice.kind, role: ui.notice.kind === 'error' ? 'alert' : 'status' },
        h('p', { text: ui.notice.text }),
        button(icon(ICON_PATH.close), 'dismissNotice', { iconOnly: true, label: 'Dismiss' })));
    }
    if (ui.mode !== 'done') children.push(h('p', { class: 'hint sr', 'aria-live': 'polite', text: currentHint() }));
    hideTip();
    bar.replaceChildren(...children.filter(Boolean));
    if (ref) {
      const again = bar.querySelector(`[data-ref="${ref}"]`);
      if (again) {
        again.focus({ preventScroll: true });
        if (selection && again.setSelectionRange) again.setSelectionRange(...selection);
      }
    }
    lastKey = renderKey();
    showFlash();
    schedulePlace();
    syncTicker();
  }

  function renderKey() {
    return JSON.stringify([
      ui.mode, ui.session?.id, ui.session?.phase, ui.view, ui.arrived, ui.notice?.text, ui.hidden, ui.offline, ui.confirm, ui.busy, ui.pendingShown, ui.count,
      ui.brief, ui.briefOpen, ui.tuneOpen, panels.tuner.key, checkView.state.on, checkView.state.running, checkView.state.findings.length, panels.designOpen,
    ]);
  }

  function setMode(mode) {
    ui.mode = mode;
    ui.confirm = null;
    ui.hint = null;
    render();
  }

  function sync(force = false) {
    const session = ui.session;
    if (!session) {
      if (ACTIVE_MODES.has(ui.mode)) ui.mode = 'idle';
    } else {
      const set = setNode();
      ui.arrived = set ? optionNodes(set).filter((node) => optionNumber(node) > 0).length : 0;
      if (session.phase === 'writing') ui.mode = targetNode() ? 'writing' : 'away';
      else if (session.phase === 'refining') ui.mode = set ? 'refining' : 'away';
      else if (session.phase === 'closing') ui.mode = 'closing';
      else if (set && ui.arrived >= session.count) ui.mode = 'comparing';
      else ui.mode = Date.now() - ui.readyAt < ARRIVAL_GRACE_MS && targetNode() ? 'writing' : 'away';
      if (ui.mode !== 'away') ui.hidden = false;
      if (set) showOption(set);
    }
    if (ui.mode !== 'comparing') ui.tuneOpen = false;
    if (force || renderKey() !== lastKey) render();
    else schedulePlace();
  }

  function notify(kind, text) {
    const notice = { kind, text };
    ui.notice = notice;
    if (kind === 'info') setTimeout(() => ui.notice === notice && ACTIONS.dismissNotice(), INFO_HOLD_MS);
  }

  function finish(text) {
    ui.mode = 'done';
    ui.doneText = text;
    setTimeout(() => ui.mode === 'done' && setMode('idle'), DONE_HOLD_MS);
  }

  function handleNote(note, previous) {
    if (note.kind === 'ready') {
      ui.readyAt = Date.now();
      ui.view = 1;
      setTimeout(scheduleSync, ARRIVAL_GRACE_MS + 50);
    } else if (note.kind === 'refined') {
      ui.view = note.option;
      notify('info', `Variant ${note.option} is updated.`);
    } else if (note.kind === 'failed') {
      notify('error', `The agent could not finish: ${note.message}`);
      const sent = saved.sent;
      saved.sent = null;
      if (previous?.phase === 'writing' || sent) {
        const node = previous?.phase === 'writing' ? findByPath(previous.element) : document.querySelector(sent.path);
        ui.picked = node;
        ui.pickedPath = previous?.element?.path ?? sent.path;
        ui.draft = previous?.prompt ?? sent?.draft ?? ui.draft;
        ui.brief = previous?.brief ?? sent?.brief ?? null;
        if (node) notes.attach(node);
        if (node) notes.restore(sent?.marks);
        ui.mode = node ? 'composing' : 'idle';
      }
    } else if (note.kind === 'kept') {
      finish(`Kept variant ${note.option}. The agent is tidying the source.`);
    } else if (note.kind === 'restored') {
      finish('Restored the original.');
    }
  }

  function applySnapshot(view) {
    const previous = ui.session;
    ui.session = view.session;
    if (ui.session && ui.session.id !== previous?.id) ui.view = Number(readStore(localStorage, `view:${ui.session.id}`)) || 0;
    if (ui.session?.phase === 'writing') ui.view = 0;
    if (saved.refine && ui.session?.id !== previous?.id) {
      if (saved.refine.id === ui.session?.id) ui.refineDraft = saved.refine.text;
      saved.refine = null;
    }
    if (view.note && view.note.seq > lastNoteSeq) {
      lastNoteSeq = view.note.seq;
      writeStore(sessionStorage, 'note', String(lastNoteSeq));
      if (view.note.kind === 'failed' || Date.now() - view.note.at < NOTE_FRESH_MS) handleNote(view.note, previous);
    }
    if (ui.session && (ui.view < 0 || ui.view > ui.session.count)) ui.view = 0;
    if (ui.session) writeStore(localStorage, `view:${ui.session.id}`, String(ui.view));
    sync(true);
  }

  async function send(body) {
    const response = await fetch(`${HELPER}/signal?t=${encodeURIComponent(TOKEN)}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    }).catch(() => {
      throw new Error('Could not reach the helper. Ask the agent whether live mode is still running.');
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(REFUSALS[data.error] ?? data.message ?? `The helper refused this (${response.status}).`);
    return data;
  }

  async function act(action, run) {
    if (ui.busy) return;
    ui.busy = action;
    render();
    let shownAt = 0;
    const timer = setTimeout(() => {
      shownAt = performance.now();
      ui.pendingShown = true;
      render();
    }, PENDING_DELAY_MS);
    try {
      await run();
    } catch (error) {
      notify('error', error.message);
    } finally {
      clearTimeout(timer);
      if (shownAt) await new Promise((resolve) => setTimeout(resolve, Math.max(0, PENDING_MIN_MS - (performance.now() - shownAt))));
      ui.busy = null;
      ui.pendingShown = false;
      render();
    }
  }

  function flashHint(text, ref) {
    ui.hint = text;
    const line = bar.querySelector('.hint');
    if (line) line.textContent = text;
    if (ref) bar.querySelector(`[data-ref="${ref}"]`)?.focus();
    const flash = { text, ref, until: Date.now() + FLASH_HOLD_MS };
    ui.flash = flash;
    showFlash();
    setTimeout(() => ui.flash === flash && ((ui.flash = null), hideTip()), FLASH_HOLD_MS);
  }

  function confirmThen(action, run) {
    if (ui.confirm === action) {
      ui.confirm = null;
      return run();
    }
    ui.confirm = action;
    render();
    setTimeout(() => ui.confirm === action && ((ui.confirm = null), render()), CONFIRM_WINDOW_MS);
  }

  function hover(node, fromKeyboard = false) {
    if (node === ui.hovered) return;
    ui.hovered = node;
    if (fromKeyboard && node) node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const chip = bar.querySelector('.chip');
    if (chip && node) chip.textContent = labelOfNode(node);
    else render();
    schedulePlace();
  }

  function swallow(event) {
    if (event.composedPath().includes(host)) return false;
    event.preventDefault();
    event.stopPropagation();
    return true;
  }

  function startPicking() {
    pickLife?.abort();
    pickLife = new AbortController();
    const signal = AbortSignal.any([life.signal, pickLife.signal]);
    on(document, 'pointermove', (event) => {
      if (event.pointerType !== 'touch') hover(pickable(event.target));
    }, { capture: true, passive: true, signal });
    on(document, 'click', (event) => {
      const node = swallow(event) && pickable(event.target);
      if (node) choose(node);
    }, { capture: true, signal });
    for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) on(document, type, swallow, { capture: true, signal });
    notes.setMarking(false);
    notes.attach(null);
    ui.picked = null;
    ui.hovered = null;
    setMode('picking');
  }

  function stopPicking() {
    pickLife?.abort();
    pickLife = null;
    ui.hovered = null;
  }

  function choose(node) {
    stopPicking();
    saved.waiting = false;
    ui.picked = node;
    ui.pickedPath = pathOf(node);
    ui.brief = null;
    if (ui.notice?.kind === 'info') ui.notice = null;
    notes.attach(node);
    setMode('composing');
    bar.querySelector('[data-ref="prompt"]')?.focus();
  }

  function cycle(delta) {
    const total = ui.session.count + 1;
    ui.view = (ui.view + delta + total) % total;
    writeStore(localStorage, `view:${ui.session.id}`, String(ui.view));
    const set = setNode();
    if (set) showOption(set);
    else syncKnobs();
    render();
  }

  function setCount(next) {
    if (next < MIN_COUNT || next > MAX_COUNT) {
      flashHint(next < MIN_COUNT ? 'One variant is the fewest.' : 'Six variants is the most.', next < MIN_COUNT ? 'fewer' : 'more');
      return;
    }
    ui.count = next;
    writeStore(localStorage, 'count', String(next));
    render();
  }

  function checksWithin(node) {
    return checks.scanWithin(node, CHECK_BUDGET_MS).slice(0, SENT_CHECKS)
      .map(({ rule, target, detail }) => ({ rule, target: target.slice(0, CHECK_TEXT_LIMIT), detail: detail.slice(0, CHECK_TEXT_LIMIT) }));
  }

  async function submitRequest() {
    const prompt = ui.draft.trim();
    if (!prompt && !ui.brief) return flashHint('Choose a starting brief or type what should change first.', 'prompt');
    const node = ui.picked?.isConnected ? ui.picked : document.querySelector(ui.pickedPath);
    if (!node) {
      notify('error', 'The picked element is no longer on the page. Pick it again.');
      return startPicking();
    }
    notes.setMarking(false);
    await act('submit', async () => {
      const { notes: marks, refused } = await notes.prepare(markColors());
      const view = await send({
        type: 'request',
        prompt: prompt.slice(0, PROMPT_LIMIT),
        brief: ui.brief,
        count: ui.count,
        element: describe(node),
        page: { url: location.href.slice(0, URL_LIMIT), title: document.title.slice(0, TITLE_LIMIT) },
        notes: marks,
        checks: checksWithin(node),
      });
      saved.sent = composeWork();
      ui.draft = '';
      ui.brief = null;
      ui.notice = null;
      notes.clear();
      if (refused) notify('info', `Your marks were sent to the agent as text, without a picture, because ${IMAGE_REFUSALS[refused]}.`);
      applySnapshot(view);
      saveWork();
    });
  }

  function knobsField() {
    return currentControls().length ? { knobs: { ...panels.tuner.values } } : {};
  }

  async function submitRefine() {
    const prompt = ui.refineDraft.trim();
    if (!prompt) return flashHint('Type the change for this variant first.', 'refine');
    const option = ui.view;
    await act('refine', async () => {
      const view = await send({ type: 'refine', id: ui.session.id, option, prompt: prompt.slice(0, PROMPT_LIMIT), ...knobsField() });
      ui.refineDraft = '';
      applySnapshot(view);
      saveWork();
    });
  }

  async function keep() {
    if (ui.view === 0) return discardSession();
    const option = ui.view;
    await act('keep', async () => applySnapshot(await send({ type: 'accept', id: ui.session.id, option, ...knobsField() })));
  }

  async function discardSession() {
    ui.view = 0;
    const set = setNode();
    if (set) showOption(set);
    await act('discard', async () => applySnapshot(await send({ type: 'discard', id: ui.session.id })));
  }

  async function exitLive() {
    await act('exit', async () => {
      await send({ type: 'exit' });
      writeStore(sessionStorage, WORK_KEY, '{}');
      teardown();
    });
  }

  function closeExtra() {
    if (panels.designOpen) return panels.closeDesign();
    if (ui.briefOpen) {
      ui.briefOpen = false;
      render();
      bar.querySelector('[data-ref="briefs"]')?.focus();
      return true;
    }
    if (ui.tuneOpen) {
      ui.tuneOpen = false;
      render();
      bar.querySelector('[data-ref="tune"]')?.focus();
      return true;
    }
    if (notes.marking) {
      notes.setMarking(false);
      render();
      bar.querySelector('[data-ref="mark"]')?.focus();
      return true;
    }
    if (checkView.state.on) {
      checkView.stop();
      return true;
    }
    return false;
  }

  function resetCompose() {
    notes.setMarking(false);
    notes.clear();
    ui.brief = null;
    ui.briefOpen = false;
  }

  const ACTIONS = {
    pick: startPicking,
    stopPick: () => (stopPicking(), setMode('idle')),
    repick: () => (resetCompose(), startPicking()),
    cancel: () => (resetCompose(), (ui.picked = null), setMode('idle')),
    fewer: () => setCount(ui.count - 1),
    more: () => setCount(ui.count + 1),
    submit: submitRequest,
    briefs: () => ((ui.briefOpen = !ui.briefOpen), render()),
    brief: (node) => ((ui.brief = ui.brief === node.dataset.value ? null : node.dataset.value), (ui.briefOpen = false), render(), bar.querySelector('[data-ref="prompt"]')?.focus()),
    mark: () => (notes.setMarking(!notes.marking), render(), notes.marking && notes.surface.focus({ preventScroll: true })),
    clearMarks: () => (notes.clear(), render(), bar.querySelector('[data-ref="mark"]')?.focus()),
    removePin: (node) => (notes.remove(Number(node.dataset.value)), render(), bar.querySelector('[data-ref="mark"]')?.focus()),
    design: () => (panels.designOpen ? panels.closeDesign() : panels.openDesign()),
    checks: () => checkView.toggle(),
    tune: () => ((ui.tuneOpen = !ui.tuneOpen), render()),
    prev: () => cycle(-1),
    next: () => cycle(1),
    keep,
    discard: () => confirmThen('discard', discardSession),
    cancelSession: () => confirmThen('cancelSession', discardSession),
    refine: submitRefine,
    exit: () => (ui.session ? confirmThen('exit', exitLive) : exitLive()),
    hide: () => ((ui.hidden = true), render()),
    show: () => ((ui.hidden = false), render()),
    dismissNotice: () => ((ui.notice = null), render()),
  };

  function setKnob(name, value) {
    panels.tuner.set(name, value);
    saved.knobs = { ...saved.knobs, [knobKey()]: { ...panels.tuner.values } };
    saveWork();
    const set = setNode();
    if (set) showOption(set);
    schedulePlace();
  }

  function showHint(node) {
    ui.hint = node?.dataset.hint ?? null;
    const line = bar.querySelector('.hint');
    if (line) line.textContent = currentHint();
    if (ui.flash) return;
    const text = node?.tagName === 'BUTTON' ? node.dataset.hint : '';
    if (!text) return hideTip();
    if (!tip.hidden) return showTip(node, text);
    clearTimeout(tipTimer);
    tipTimer = setTimeout(() => showTip(node, text), TIP_DELAY_MS);
  }

  function keyboardFocused() {
    const focused = root.activeElement;
    return focused?.matches(':focus-visible') ? focused.closest('[data-hint]') : null;
  }

  function onKey(event) {
    const path = event.composedPath();
    const origin = path[0];
    const fromOverlay = path.includes(host);
    const typing = origin instanceof HTMLElement && (origin.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(origin.tagName)) && origin.type !== 'range';
    const claim = (run) => (event.preventDefault(), event.stopPropagation(), run());
    const escape = event.key === 'Escape' && (fromOverlay || !typing);
    if (escape && closeExtra()) return claim(() => null);
    if (ui.mode === 'picking') {
      if (escape) claim(ACTIONS.stopPick);
      else if (typing || fromOverlay) return;
      else if (event.key in STEPS) claim(() => hover(ui.hovered ? STEPS[event.key](ui.hovered) : startNode(), true));
      else if (event.key === 'Enter' && ui.hovered) claim(() => choose(ui.hovered));
    } else if (ui.mode === 'composing' && escape) {
      claim(ACTIONS.repick);
    } else if (ui.mode === 'comparing' && typing && fromOverlay && event.key === 'Escape') {
      claim(() => origin.blur());
    } else if (ui.mode === 'comparing' && !typing && origin?.type !== 'range' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      claim(() => cycle(event.key === 'ArrowRight' ? 1 : -1));
    }
  }

  function connect() {
    clearTimeout(retryTimer);
    stream?.close();
    const current = new EventSource(`${HELPER}/stream?t=${encodeURIComponent(TOKEN)}`);
    stream = current;
    const setOffline = (value) => ui.offline !== value && ((ui.offline = value), render());
    on(current, 'state', (event) => applySnapshot(JSON.parse(event.data)));
    on(current, 'open', () => {
      retryMs = RETRY_MS.first;
      setOffline(false);
    });
    on(current, 'error', () => {
      setTimeout(() => stream.readyState !== EventSource.OPEN && setOffline(true), OFFLINE_GRACE_MS);
      if (current !== stream || current.readyState !== EventSource.CLOSED) return;
      retryTimer = setTimeout(connect, retryMs);
      retryMs = Math.min(retryMs * 2, RETRY_MS.most);
    });
  }

  function reconnectIfDown() {
    if (stream && stream.readyState !== EventSource.OPEN) connect();
  }

  const pageObserver = new MutationObserver((records) => {
    if (records.every((record) => host.contains(record.target) || record.target === document.documentElement && [...record.addedNodes].includes(host))) return;
    if (ui.session || ui.mode === 'picking' || ui.mode === 'composing') scheduleSync();
    resumeCompose();
    checkView.recheck();
  });
  const toneObserver = new MutationObserver(updateTone);

  function teardown() {
    stopPicking();
    checkView.stop();
    life.abort();
    stream?.close();
    pageObserver.disconnect();
    toneObserver.disconnect();
    clearInterval(ticker);
    clearTimeout(tipTimer);
    clearTimeout(retryTimer);
    loader.rest();
    host.remove();
  }

  function boot() {
    document.documentElement.append(host);
    updateTone();
    for (const type of ['pointerdown', 'mousedown', 'touchstart', 'focusin', 'keydown']) on(host, type, (event) => event.stopPropagation());
    on(bar, 'click', (event) => {
      const knob = event.target.closest('button[data-knob]');
      if (knob) return setKnob(knob.dataset.knob, panels.pressKnob(knob));
      const node = event.target.closest('[data-action]');
      if (!node || node.getAttribute('aria-busy') === 'true') return;
      ACTIONS[node.dataset.action](node);
    });
    on(bar, 'input', (event) => {
      const target = event.target;
      if (target.dataset.ref === 'prompt') ui.draft = target.value;
      if (target.dataset.ref === 'refine') ui.refineDraft = target.value;
      if (target.dataset.pin) notes.setText(Number(target.dataset.pin), target.value);
      if (target.dataset.knob && target.type === 'range') setKnob(target.dataset.knob, Number(target.value));
      saveWork();
    });
    on(bar, 'keydown', (event) => {
      if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.target.tagName !== 'TEXTAREA') return;
      event.preventDefault();
      ACTIONS[event.target.dataset.ref === 'prompt' ? 'submit' : 'refine']();
    });
    on(bar, 'pointerover', (event) => showHint(event.target.closest('[data-hint]')));
    on(bar, 'pointerdown', hideTip);
    on(bar, 'pointerleave', () => showHint(keyboardFocused()));
    on(bar, 'focusin', () => showHint(keyboardFocused()));
    on(bar, 'focusout', (event) => {
      if (!bar.contains(event.relatedTarget)) showHint(null);
    });
    on(window, 'keydown', onKey, { capture: true });
    on(window, 'scroll', schedulePlace, { capture: true, passive: true });
    on(window, 'resize', schedulePlace);
    on(window, 'pagehide', saveWork);
    on(window, 'online', reconnectIfDown);
    on(document, 'visibilitychange', () => (document.hidden ? saveWork() : reconnectIfDown()));
    on(matchMedia('(prefers-color-scheme: dark)'), 'change', updateTone);
    pageObserver.observe(document.documentElement, { childList: true, subtree: true });
    const toneAttributes = { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-mode'] };
    toneObserver.observe(document.documentElement, toneAttributes);
    if (document.body) toneObserver.observe(document.body, toneAttributes);
    if (saved.compose) {
      saved.waiting = true;
      ui.draft = saved.compose.draft ?? '';
    }
    render();
    resumeCompose();
    connect();
  }

  if (document.readyState === 'loading') on(document, 'DOMContentLoaded', boot, { once: true });
  else boot();
})();
