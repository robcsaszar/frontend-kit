const createLiveLoader = ({ h, on, svgNs }) => {
  const CAMERA = { scale: 0.7071, squash: 0.5, rise: 0.866 };
  const CARD = { width: 64, height: 46, thick: 1.6, corner: 3 };
  const BAR = { strong: [['line', 5, 41, 16]], faint: [['line', 0, 37, 64], ['line', 50, 41, 59]] };
  const SCREENS = [
    { strong: [['line', 6, 29, 38], ['box', 6, 6, 26, 13]], faint: [['line', 6, 23, 52], ['line', 6, 18, 46]] },
    { strong: [['line', 34, 29, 58], ['box', 34, 6, 52, 13]], faint: [['box', 6, 6, 28, 31], ['line', 34, 23, 58], ['line', 34, 18, 52]] },
    { strong: [['line', 6, 30, 30], ['line', 6, 7, 22]], faint: [['box', 6, 12, 22, 25], ['box', 24, 12, 40, 25], ['box', 42, 12, 58, 25]] },
  ];
  const GAP = { room: 62, least: 9, most: 16 };
  const TRAY = { sideX: 7, sideY: 9, apron: 34, depth: 5, corner: 7, inset: 2, cornerSteps: 5 };
  const POSE = {
    pending: { leanDeg: -42, lift: 0 },
    active: { leanDeg: -14, lift: 16 },
    landed: { leanDeg: 0, lift: 0 },
  };
  const MOVE_MS = 700;
  const STAGGER_MS = 45;
  const HOVER = { lift: 8, perSecond: 14, settled: 0.05 };
  const DECK_PX = { least: 130, most: 300, outside: 170 };
  const PLATE_PAD_PX = { x: 0, y: 0, around: 32, aroundY: 72, outside: 60 };
  const VIEW_PAD = 5;
  const PLATE_GAP_PX = 10;

  function shape(tag, attrs, parent) {
    const node = document.createElementNS(svgNs, tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
    parent?.append(node);
    return node;
  }

  const deck = shape('svg', { class: 'deck' });
  const chip = h('p', { class: 'caption' });
  const plate = h('div', { class: 'deck-plate' }, deck);
  const node = h('div', { class: 'veil', hidden: true, 'aria-hidden': 'true' }, h('div', { class: 'sheen-clip' }, h('div', { class: 'sheen' })), plate, chip);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let cards = [];
  let gap = 0;
  let aspect = 1;
  let frame = 0;
  let hovered = -1;
  let lastStep = 0;

  const project = (x, y, z) => [(x - y) * CAMERA.scale, (x + y) * CAMERA.scale * CAMERA.squash - z * CAMERA.rise];
  const text = (point) => `${point[0].toFixed(2)} ${point[1].toFixed(2)}`;
  const ease = (t) => 1 - (1 - t) ** 4;

  function hull(points) {
    const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (list) => {
      const chain = [];
      for (const point of list) {
        while (chain.length > 1 && turn(chain[chain.length - 2], chain[chain.length - 1], point) <= 0) chain.pop();
        chain.push(point);
      }
      return chain.slice(0, -1);
    };
    return [...half(sorted), ...half(sorted.reverse())];
  }

  function trayRing(inset, z) {
    const [x0, y0] = [-TRAY.sideX + inset, -TRAY.sideY - TRAY.apron + inset];
    const [x1, y1] = [CARD.width + TRAY.sideX - inset, (cards.length - 1) * gap + TRAY.sideY - inset];
    const radius = TRAY.corner - inset;
    const centres = [[x1 - radius, y1 - radius, 0], [x0 + radius, y1 - radius, 1], [x0 + radius, y0 + radius, 2], [x1 - radius, y0 + radius, 3]];
    return centres.flatMap(([cx, cy, quarter]) => Array.from({ length: TRAY.cornerSteps + 1 }, (_, index) => {
      const angle = (quarter + index / TRAY.cornerSteps) * (Math.PI / 2);
      return project(cx + radius * Math.cos(angle), cy + radius * Math.sin(angle), z);
    }));
  }

  const closed = (points) => `M${points.map(text).join('L')}Z`;

  const SHEET = [[0, 0], [CARD.width, 0], [CARD.width, CARD.height], [0, CARD.height]];

  function sketch(marks, place) {
    return marks.map(([kind, u0, v0, u1, v1]) => (kind === 'line'
      ? `M${text(place([u0, v0]))}L${text(place([u1, v0]))}`
      : `M${[[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map((corner) => text(place(corner))).join('L')}Z`)).join('');
  }

  function rounded(corners, place) {
    const cut = (from, to) => {
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const reach = Math.min(CARD.corner, length / 2) / length;
      return [from[0] + (to[0] - from[0]) * reach, from[1] + (to[1] - from[1]) * reach];
    };
    return `${corners.map((corner, index) => {
      const before = corners[(index + corners.length - 1) % corners.length];
      const after = corners[(index + 1) % corners.length];
      return `${index ? 'L' : 'M'}${text(place(cut(corner, before)))}Q${text(place(corner))} ${text(place(cut(corner, after)))}`;
    }).join('')}Z`;
  }

  function drawCard(card, leanDeg, lift) {
    const lean = (leanDeg * Math.PI) / 180;
    const [sin, cos] = [Math.sin(lean), Math.cos(lean)];
    const base = card.index * gap;
    const face = ([u, v]) => project(u, base + v * sin, v * cos + lift);
    const back = ([u, v]) => project(u, base + v * sin - CARD.thick * cos, v * cos + CARD.thick * sin + lift);
    card.back.setAttribute('d', rounded(SHEET, back));
    card.face.setAttribute('d', rounded(SHEET, face));
    card.head.setAttribute('d', sketch([...BAR.strong, ...card.screen.strong], face));
    card.rules.setAttribute('d', sketch([...BAR.faint, ...card.screen.faint], face));
  }

  function frameView() {
    const reach = [];
    for (const z of [-TRAY.depth, 0]) reach.push(...trayRing(0, z));
    const top = CARD.height + POSE.active.lift + HOVER.lift;
    const back = Math.sin((POSE.pending.leanDeg * Math.PI) / 180) * top;
    for (const x of [0, CARD.width]) reach.push(project(x, back, top));
    const xs = reach.map((point) => point[0]);
    const ys = reach.map((point) => point[1]);
    const [left, topEdge] = [Math.min(...xs) - VIEW_PAD, Math.min(...ys) - VIEW_PAD];
    const [width, height] = [Math.max(...xs) + VIEW_PAD - left, Math.max(...ys) + VIEW_PAD - topEdge];
    deck.setAttribute('viewBox', `${left.toFixed(1)} ${topEdge.toFixed(1)} ${width.toFixed(1)} ${height.toFixed(1)}`);
    aspect = width / height;
  }

  function build(count) {
    deck.replaceChildren();
    gap = count > 1 ? Math.min(GAP.most, Math.max(GAP.least, GAP.room / (count - 1))) : 0;
    cards = Array.from({ length: count }, (_, index) => ({ index, state: '', rise: 0, lean: { ...POSE.pending, from: POSE.pending, start: 0 } }));
    shape('path', { class: 'plate edge', d: closed(hull([...trayRing(0, -TRAY.depth), ...trayRing(0, 0)])) }, deck);
    shape('path', { class: 'line dim', d: closed(trayRing(TRAY.inset, 0)) }, deck);
    for (const card of cards) {
      const group = shape('g', { class: 'card' }, deck);
      card.group = group;
      card.screen = SCREENS[(count - 1 - card.index) % SCREENS.length];
      card.back = shape('path', { class: 'plate dim' }, group);
      card.face = shape('path', { class: 'plate edge tint' }, group);
      card.head = shape('path', { class: 'line tint' }, group);
      card.rules = shape('path', { class: 'line dim' }, group);
    }
    frameView();
  }

  function valueOf(card, now) {
    const { from, start, leanDeg, lift } = card.lean;
    const t = still.matches ? 1 : Math.min(1, Math.max(0, (now - start) / MOVE_MS));
    const k = ease(t);
    return { leanDeg: from.leanDeg + (leanDeg - from.leanDeg) * k, lift: from.lift + (lift - from.lift) * k, moving: t < 1 };
  }

  function step(now) {
    const blend = still.matches ? 1 : 1 - Math.exp((-HOVER.perSecond * Math.min(now - lastStep, 50)) / 1000);
    lastStep = now;
    let moving = false;
    for (const card of cards) {
      const value = valueOf(card, now);
      const goal = card.index === hovered ? HOVER.lift : 0;
      card.rise = Math.abs(goal - card.rise) < HOVER.settled ? goal : card.rise + (goal - card.rise) * blend;
      drawCard(card, value.leanDeg, value.lift + card.rise);
      if (value.moving || card.rise !== goal) moving = true;
    }
    frame = moving ? requestAnimationFrame(step) : 0;
  }

  function run() {
    if (frame) return;
    lastStep = performance.now();
    frame = requestAnimationFrame(step);
  }

  function rest() {
    cancelAnimationFrame(frame);
    frame = 0;
    hovered = -1;
  }

  function cardAt(event) {
    const view = deck.viewBox.baseVal;
    const box = deck.getBoundingClientRect();
    const point = [view.x + ((event.clientX - box.left) / box.width) * view.width, view.y + ((event.clientY - box.top) / box.height) * view.height];
    const inside = (quad) => quad.every((corner, index) => {
      const next = quad[(index + 1) % quad.length];
      return (next[0] - corner[0]) * (point[1] - corner[1]) - (next[1] - corner[1]) * (point[0] - corner[0]) >= 0;
    });
    for (const card of [...cards].reverse()) {
      const lean = (card.lean.leanDeg * Math.PI) / 180;
      const quad = SHEET.map(([u, v]) => project(u, card.index * gap + v * Math.sin(lean), v * Math.cos(lean) + card.lean.lift));
      if (inside(quad) || inside([...quad].reverse())) return card.index;
    }
    return -1;
  }

  function retarget(card, state, delay) {
    const now = performance.now();
    const current = valueOf(card, now);
    card.state = state;
    card.lean = { ...POSE[state], from: { leanDeg: current.leanDeg, lift: current.lift }, start: now + delay };
    card.group.dataset.state = state;
  }

  function place(box) {
    const room = Math.min(DECK_PX.most, box.width - PLATE_PAD_PX.x - PLATE_PAD_PX.around, (box.height - PLATE_PAD_PX.y - PLATE_PAD_PX.aroundY) * aspect);
    const fits = room >= DECK_PX.least;
    const width = Math.round(fits ? room : DECK_PX.outside);
    const height = Math.round(width / aspect);
    const roomBelow = innerHeight - (box.top + box.height) >= height + PLATE_PAD_PX.outside + PLATE_GAP_PX;
    const fit = fits ? 'inside' : roomBelow ? 'below' : 'above';
    if (deck.getAttribute('width') !== String(width)) {
      deck.setAttribute('width', width);
      deck.setAttribute('height', height);
    }
    if (node.dataset.fit === fit) return;
    node.dataset.fit = fit;
    (fits ? node : plate).append(chip);
  }

  function update({ frame: box, count, landed }) {
    if (cards.length !== count) build(count);
    const done = cards.map((card) => landed(count - 1 - card.index));
    const active = done.lastIndexOf(false);
    const states = cards.map((card) => (done[card.index] ? 'landed' : card.index === active ? 'active' : 'pending'));
    const changed = cards.findIndex((card) => card.state !== states[card.index]);
    if (changed >= 0) for (const card of cards) if (card.state !== states[card.index]) retarget(card, states[card.index], Math.abs(card.index - changed) * STAGGER_MS);
    run();
    place(box);
  }

  function caption(heading, detail) {
    const line = [heading, detail].filter(Boolean).join(' · ');
    if (chip.textContent !== line) chip.textContent = line;
  }

  const point = (event) => {
    const next = cardAt(event);
    if (next === hovered) return;
    hovered = next;
    run();
  };
  on(deck, 'pointermove', point, { passive: true });
  on(deck, 'pointerdown', point, { passive: true });
  on(deck, 'pointerleave', (event) => {
    if (event.pointerType === 'touch') return;
    hovered = -1;
    run();
  });

  return { node, update, caption, rest };
};
