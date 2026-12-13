const createLiveNotes = (kit) => {
  const MAX_PINS = 12;
  const MAX_STROKES = 24;
  const MAX_POINTS = 300;
  const DRAG_PX = 5;
  const POINT_GAP_PX = 3;
  const FRACTION_DIGITS = 4;
  const PIN_RADIUS = 12;
  const MAX_CLONED = 1500;
  const MAX_SIDE_PX = 1600;
  const MAX_SCALE = 2;
  const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
  const UNSUPPORTED = 'unsupported';
  const DROPPED_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'LINK', 'META']);
  const OPAQUE_TAGS = new Set(['VIDEO', 'AUDIO', 'IFRAME', 'OBJECT', 'EMBED']);
  const ROOT_RESET = 'margin:0;position:relative;inset:auto;transform:none;translate:none;';
  const { h, on, svgNs, host } = kit;

  const state = { target: null, pins: [], strokes: [], marking: false, cursor: null, drawing: null };
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  const cursorBox = h('div', { class: 'cursor', hidden: true });
  const surface = h('div', {
    class: 'surface', hidden: true, role: 'application', tabindex: '-1',
    'aria-label': 'Marking area. Click to drop a pin, drag to draw. Arrow keys move between parts of the element; Enter or P drops a pin there.',
  }, svg, cursorBox);

  const round = (value) => Number(Math.min(1, Math.max(0, value)).toFixed(FRACTION_DIGITS));
  const totalPoints = () => state.strokes.reduce((sum, stroke) => sum + stroke.points.length, 0) + (state.drawing?.points.length ?? 0);

  function box() {
    return state.target?.isConnected ? state.target.getBoundingClientRect() : null;
  }

  function fractionAt(event) {
    const rect = box();
    return rect ? [round((event.clientX - rect.left) / rect.width), round((event.clientY - rect.top) / rect.height)] : [0, 0];
  }

  function pathFor(points, w, hgt) {
    return points.map(([x, y], i) => `${i ? 'L' : 'M'}${(x * w).toFixed(1)} ${(y * hgt).toFixed(1)}`).join(' ');
  }

  function strokePaths(points, w, hgt) {
    const d = pathFor(points, w, hgt);
    return ['stroke-edge', 'stroke-line'].map((name) => {
      const path = document.createElementNS(svgNs, 'path');
      path.setAttribute('class', name);
      path.setAttribute('d', d);
      return path;
    });
  }

  function drawCursor(rect) {
    const node = state.cursor;
    cursorBox.hidden = !(state.marking && node?.isConnected && rect);
    if (cursorBox.hidden) return;
    const inner = node.getBoundingClientRect();
    cursorBox.style.transform = `translate(${Math.round(inner.left - rect.left)}px, ${Math.round(inner.top - rect.top)}px)`;
    cursorBox.style.width = `${Math.round(inner.width)}px`;
    cursorBox.style.height = `${Math.round(inner.height)}px`;
  }

  function place() {
    const rect = box();
    const shown = Boolean(rect) && (state.marking || state.pins.length > 0 || state.strokes.length > 0);
    surface.hidden = !shown;
    surface.toggleAttribute('data-marking', state.marking);
    surface.tabIndex = state.marking ? 0 : -1;
    if (!shown) return;
    surface.style.transform = `translate(${Math.round(rect.left)}px, ${Math.round(rect.top)}px)`;
    surface.style.width = `${Math.round(rect.width)}px`;
    surface.style.height = `${Math.round(rect.height)}px`;
    const lines = [...state.strokes, ...(state.drawing?.moved ? [state.drawing] : [])].flatMap((stroke) => strokePaths(stroke.points, rect.width, rect.height));
    svg.replaceChildren(...lines);
    for (const old of surface.querySelectorAll('.pin')) old.remove();
    surface.append(...state.pins.map((pin) => h('span', { class: 'pin', style: `left: ${pin.x * 100}%; top: ${pin.y * 100}%`, text: String(pin.n) })));
    drawCursor(rect);
  }

  function elementAt(x, y) {
    const hit = document.elementsFromPoint(x, y).find((node) => node !== host && state.target.contains(node));
    return hit ?? state.target;
  }

  function addPin(x, y, node) {
    if (state.pins.length >= MAX_PINS) return kit.hint('Twelve pins is the most. Remove one first.');
    const used = new Set(state.pins.map((pin) => pin.n));
    const n = Array.from({ length: MAX_PINS }, (_, i) => i + 1).find((value) => !used.has(value));
    state.pins.push({ n, x, y, text: '', target: kit.describeNode(node) });
    place();
    kit.changed({ focusPin: n });
  }

  function finishDrawing(event) {
    const drawing = state.drawing;
    state.drawing = null;
    if (!drawing) return;
    if (drawing.moved && drawing.points.length >= 2) {
      if (state.strokes.length >= MAX_STROKES) kit.hint('That is the most strokes. Clear the marks to draw again.');
      else state.strokes.push({ points: drawing.points });
      place();
      kit.changed({});
      return;
    }
    const [x, y] = fractionAt(event);
    addPin(x, y, elementAt(event.clientX, event.clientY));
  }

  function onPointerDown(event) {
    if (!state.marking || event.button !== 0) return;
    event.preventDefault();
    surface.setPointerCapture(event.pointerId);
    state.drawing = { start: [event.clientX, event.clientY], last: [event.clientX, event.clientY], points: [fractionAt(event)], moved: false };
  }

  function onPointerMove(event) {
    const drawing = state.drawing;
    if (!drawing) return;
    const far = (from, gap) => Math.hypot(event.clientX - from[0], event.clientY - from[1]) > gap;
    if (!drawing.moved && far(drawing.start, DRAG_PX)) drawing.moved = true;
    if (!drawing.moved || !far(drawing.last, POINT_GAP_PX)) return;
    if (totalPoints() >= MAX_POINTS) return kit.hint('The strokes hold as many points as a request can carry.');
    drawing.points.push(fractionAt(event));
    drawing.last = [event.clientX, event.clientY];
    place();
  }

  function visibleChild(node, pick) {
    const children = [...node.children].filter((child) => child.getBoundingClientRect().width > 0);
    return pick(children) ?? null;
  }

  function siblingOf(node, direction) {
    for (let next = node[direction]; next; next = next[direction]) if (next.getBoundingClientRect().width > 0) return next;
    return null;
  }

  const MOVES = {
    ArrowDown: (node) => visibleChild(node, (list) => list[0]),
    ArrowUp: (node) => (node !== state.target && state.target.contains(node.parentElement) ? node.parentElement : null),
    ArrowLeft: (node) => (node === state.target ? null : siblingOf(node, 'previousElementSibling')),
    ArrowRight: (node) => (node === state.target ? null : siblingOf(node, 'nextElementSibling')),
  };

  function onKey(event) {
    if (!state.marking || !state.target) return false;
    const current = state.cursor?.isConnected ? state.cursor : state.target;
    if (event.key in MOVES) {
      state.cursor = MOVES[event.key](current) ?? current;
      place();
      kit.hint(`Pin goes on ${kit.describeNode(state.cursor)}`);
      return true;
    }
    if (event.key === 'Enter' || event.key === 'p' || event.key === 'P') {
      const rect = box();
      const inner = current.getBoundingClientRect();
      addPin(round((inner.left + inner.width / 2 - rect.left) / rect.width), round((inner.top + inner.height / 2 - rect.top) / rect.height), current);
      return true;
    }
    return false;
  }

  on(surface, 'pointerdown', onPointerDown);
  on(surface, 'pointermove', onPointerMove);
  on(surface, 'pointerup', finishDrawing);
  on(surface, 'pointercancel', () => {
    state.drawing = null;
    place();
  });
  on(surface, 'keydown', (event) => {
    if (onKey(event)) {
      event.preventDefault();
      event.stopPropagation();
    }
  });

  function attach(node) {
    if (node !== state.target) clear();
    state.target = node;
  }

  function clear() {
    state.pins = [];
    state.strokes = [];
    state.drawing = null;
    state.cursor = null;
    place();
  }

  function restore(marks) {
    if (!state.target || !marks) return;
    state.pins = (marks.pins ?? []).slice(0, MAX_PINS);
    state.strokes = (marks.strokes ?? []).slice(0, MAX_STROKES);
    place();
  }

  function setMarking(on) {
    state.marking = Boolean(on) && Boolean(state.target);
    if (!state.marking) state.cursor = null;
    place();
    if (state.marking) surface.focus({ preventScroll: true });
  }

  function setText(n, text) {
    const pin = state.pins.find((item) => item.n === n);
    if (pin) pin.text = text;
  }

  function remove(n) {
    state.pins = state.pins.filter((pin) => pin.n !== n);
    place();
  }

  function payload() {
    return {
      pins: state.pins.map(({ n, x, y, text, target }) => ({ n, x, y, text: text.trim(), target })),
      strokes: state.strokes.map(({ points }) => ({ points })),
    };
  }

  function inlineStyle(node, root) {
    const style = getComputedStyle(node);
    let css = '';
    for (let i = 0; i < style.length; i += 1) {
      const name = style[i];
      if (!name.startsWith('--')) css += `${name}:${style.getPropertyValue(name)};`;
    }
    return root ? css + ROOT_RESET : css;
  }

  function imageData(node) {
    if (!node.complete || !node.naturalWidth) return null;
    const canvas = document.createElement('canvas');
    canvas.width = node.naturalWidth;
    canvas.height = node.naturalHeight;
    canvas.getContext('2d').drawImage(node, 0, 0);
    return canvas.toDataURL('image/png');
  }

  function cloneStyled(node, budget, root = false) {
    if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.data);
    if (node.nodeType !== Node.ELEMENT_NODE || node === host || DROPPED_TAGS.has(node.tagName)) return null;
    if (OPAQUE_TAGS.has(node.tagName)) throw new Error(UNSUPPORTED);
    budget.count += 1;
    if (budget.count > MAX_CLONED) throw new Error(UNSUPPORTED);
    if (getComputedStyle(node).display === 'none') return null;
    const copy = node.tagName === 'CANVAS' ? document.createElement('img') : node.cloneNode(false);
    for (const attr of [...copy.attributes]) if (/^on/i.test(attr.name) || attr.name === 'srcset') copy.removeAttribute(attr.name);
    copy.style.cssText = inlineStyle(node, root);
    if (node.tagName === 'CANVAS') copy.setAttribute('src', node.toDataURL('image/png'));
    if (node.tagName === 'IMG') {
      const data = imageData(node);
      if (data) copy.setAttribute('src', data);
      else copy.removeAttribute('src');
    }
    if ('value' in node && /^(INPUT|TEXTAREA)$/.test(node.tagName)) copy.setAttribute('value', node.value);
    for (const child of node.childNodes) {
      const inner = cloneStyled(child, budget);
      if (inner) copy.append(inner);
    }
    return copy;
  }

  function drawMarks(context, w, hgt, colors) {
    context.lineCap = 'round';
    context.lineJoin = 'round';
    for (const stroke of state.strokes) {
      for (const [color, width] of [[colors.edge, 6], [colors.accent, 3]]) {
        context.strokeStyle = color;
        context.lineWidth = width;
        context.beginPath();
        stroke.points.forEach(([x, y], i) => (i ? context.lineTo(x * w, y * hgt) : context.moveTo(x * w, y * hgt)));
        context.stroke();
      }
    }
    context.font = '700 12px system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (const pin of state.pins) {
      context.beginPath();
      context.arc(pin.x * w, pin.y * hgt, PIN_RADIUS, 0, Math.PI * 2);
      context.fillStyle = colors.accent;
      context.fill();
      context.lineWidth = 2;
      context.strokeStyle = colors.edge;
      context.stroke();
      context.fillStyle = colors.ink;
      context.fillText(String(pin.n), pin.x * w, pin.y * hgt + 0.5);
    }
  }

  function toBlob(canvas) {
    return new Promise((resolve, reject) => {
      try { canvas.toBlob(resolve, 'image/png'); } catch (error) { reject(error); }
    });
  }

  async function rasterize(colors) {
    const node = state.target;
    const rect = box();
    if (!node || !rect || !rect.width || !rect.height) return { reason: UNSUPPORTED };
    try {
      const w = Math.ceil(rect.width);
      const hgt = Math.ceil(rect.height);
      const markup = new XMLSerializer().serializeToString(cloneStyled(node, { count: 0 }, true));
      const picture = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hgt}"><foreignObject x="0" y="0" width="100%" height="100%">${markup}</foreignObject></svg>`;
      const image = new Image();
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(picture)}`;
      await image.decode();
      const scale = Math.min(MAX_SCALE, window.devicePixelRatio || 1, MAX_SIDE_PX / Math.max(w, hgt));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(hgt * scale);
      const context = canvas.getContext('2d');
      context.scale(scale, scale);
      context.drawImage(image, 0, 0, w, hgt);
      drawMarks(context, w, hgt, colors);
      const blob = await toBlob(canvas);
      if (!blob) return { reason: 'failed' };
      if (blob.size > MAX_IMAGE_BYTES) return { reason: 'too-large' };
      return { blob };
    } catch (error) {
      if (error?.name === 'SecurityError') return { reason: 'tainted' };
      return { reason: error?.message === UNSUPPORTED ? UNSUPPORTED : 'failed' };
    }
  }

  function randomKey() {
    return [...crypto.getRandomValues(new Uint8Array(4))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  async function upload(blob) {
    const key = randomKey();
    const url = `${kit.helper}/notes-image?t=${encodeURIComponent(kit.token)}&upload=${key}`;
    const response = await fetch(url, { method: 'POST', headers: { 'content-type': 'image/png' }, body: blob }).catch(() => null);
    return response?.ok ? key : null;
  }

  async function prepare(colors) {
    const marks = payload();
    if (!marks.pins.length && !marks.strokes.length) return { notes: { ...marks, upload: null }, refused: null };
    const picture = await rasterize(colors);
    const key = picture.blob ? await upload(picture.blob) : null;
    return { notes: { ...marks, upload: key }, refused: key ? null : picture.reason ?? 'upload' };
  }

  return {
    surface, attach, prepare, clear, restore, setMarking, setText, remove, place,
    get marks() { return { pins: state.pins, strokes: state.strokes }; },
    get marking() { return state.marking; },
    get pins() { return state.pins; },
    get strokeCount() { return state.strokes.length; },
    get hasMarks() { return state.pins.length > 0 || state.strokes.length > 0; },
  };
};
