const createLiveDom = ({ host }) => {
  const TEXT_LIMIT = 400;
  const HTML_LIMIT = 8000;
  const PATH_LIMIT = 1000;
  const ID_LIMIT = 256;
  const CLASS_LIMIT = 64;
  const CLASS_NAME_LIMIT = 256;
  const ATTR_VALUE_LIMIT = 300;
  const TARGET_LIMIT = 160;
  const TARGET_TEXT = 60;
  const TARGET_CLASSES = 3;
  const MIN_PICK_PX = 8;
  const LIGHT_LUMINANCE = 0.4;
  const SENT_ATTRIBUTES = ['role', 'aria-label', 'name', 'type', 'href', 'src', 'alt', 'placeholder', 'title', 'for', 'action', 'value'];
  const SKIPPED_TAGS = new Set(['HTML', 'HEAD', 'BODY', 'SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'BR', 'WBR', 'TEMPLATE', 'SOURCE', 'TRACK']);

  function collapse(text) {
    return (text ?? '').replace(/\s+/g, ' ').trim();
  }

  function labelOf({ tag, id, classes }) {
    if (id) return `${tag}#${id}`;
    return classes?.length ? `${tag}.${classes[0]}${classes.length > 1 ? '…' : ''}` : tag;
  }

  function labelOfNode(node) {
    return labelOf({ tag: node.tagName.toLowerCase(), id: node.id, classes: [...node.classList] });
  }

  function describeNode(node) {
    if (!(node instanceof Element)) return '';
    const tag = node.tagName.toLowerCase();
    const id = node.id ? `#${node.id}` : '';
    const classes = [...node.classList].slice(0, TARGET_CLASSES).map((name) => `.${name}`).join('');
    const text = collapse(node.innerText ?? node.textContent).slice(0, TARGET_TEXT);
    const alt = !text && node.getAttribute('aria-label') ? node.getAttribute('aria-label') : '';
    const words = text || alt;
    return `${tag}${id}${classes}${words ? ` "${words}"` : ''}`.slice(0, TARGET_LIMIT);
  }

  function boxOf(node) {
    if (!node?.isConnected) return null;
    if (getComputedStyle(node).display !== 'contents') {
      const rect = node.getBoundingClientRect();
      return rect.width || rect.height ? { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom } : null;
    }
    const boxes = [...node.children].map(boxOf).filter(Boolean);
    if (!boxes.length) return null;
    const edge = (pick, key) => pick(...boxes.map((box) => box[key]));
    return { left: edge(Math.min, 'left'), top: edge(Math.min, 'top'), right: edge(Math.max, 'right'), bottom: edge(Math.max, 'bottom') };
  }

  function clip(box) {
    if (!box) return null;
    const [left, top, right, bottom] = [Math.max(0, box.left), Math.max(0, box.top), Math.min(innerWidth, box.right), Math.min(innerHeight, box.bottom)];
    return right > left && bottom > top ? { left, top, width: right - left, height: bottom - top, rawTop: box.top, rawBottom: box.bottom } : null;
  }

  function candidate(node) {
    if (!(node instanceof Element) || node === host || SKIPPED_TAGS.has(node.tagName)) return false;
    if (node.hasAttribute('data-live-set') || node.hasAttribute('data-live-option')) return false;
    if (node.parentElement?.closest('svg')) return false;
    const box = boxOf(node);
    return Boolean(box) && box.right - box.left >= MIN_PICK_PX && box.bottom - box.top >= MIN_PICK_PX;
  }

  function pickable(node) {
    let current = node instanceof Element ? node : node?.parentElement ?? null;
    while (current && current !== document.body && current !== document.documentElement) {
      if (current === host) return null;
      if (candidate(current)) return current;
      current = current.parentElement;
    }
    return null;
  }

  function firstPickable(node) {
    for (const child of node.children) {
      if (child === host || child.closest('svg') !== null && child.tagName.toLowerCase() !== 'svg') continue;
      if (candidate(child)) return child;
      const inner = firstPickable(child);
      if (inner) return inner;
    }
    return null;
  }

  function siblingPickable(node, direction) {
    for (let sibling = node[direction]; sibling; sibling = sibling[direction]) if (candidate(sibling)) return sibling;
    return null;
  }

  const STEPS = {
    ArrowUp: (node) => pickable(node.parentElement) ?? node,
    ArrowDown: (node) => firstPickable(node) ?? node,
    ArrowLeft: (node) => siblingPickable(node, 'previousElementSibling') ?? node,
    ArrowRight: (node) => siblingPickable(node, 'nextElementSibling') ?? node,
  };

  function startNode() {
    const active = document.activeElement;
    if (active && active !== document.body && candidate(active)) return active;
    return firstPickable(document.querySelector('main') ?? document.body);
  }

  function pathOf(node) {
    const parts = [];
    for (let current = node; current && current !== document.documentElement; current = current.parentElement) {
      if (current.id) {
        parts.unshift(`#${CSS.escape(current.id)}`);
        break;
      }
      const tag = current.tagName.toLowerCase();
      const same = current.parentElement ? [...current.parentElement.children].filter((child) => child.tagName === current.tagName) : [];
      parts.unshift(same.length > 1 ? `${tag}:nth-of-type(${same.indexOf(current) + 1})` : tag);
    }
    while (parts.length > 1 && parts.join(' > ').length > PATH_LIMIT) parts.shift();
    return parts.join(' > ').slice(0, PATH_LIMIT);
  }

  function findByPath(element) {
    let found = null;
    try { found = document.querySelector(element.path); } catch { return null; }
    return found && found.tagName.toLowerCase() === element.tag ? found : null;
  }

  function describe(node) {
    const attrs = {};
    for (const name of SENT_ATTRIBUTES) {
      const value = node.getAttribute(name);
      if (value != null) attrs[name] = value.slice(0, ATTR_VALUE_LIMIT);
    }
    const box = boxOf(node);
    return {
      tag: node.tagName.toLowerCase(),
      id: node.id.slice(0, ID_LIMIT),
      classes: [...node.classList].filter((name) => name.length <= CLASS_NAME_LIMIT).slice(0, CLASS_LIMIT),
      text: collapse(node.innerText ?? node.textContent).slice(0, TEXT_LIMIT),
      html: node.outerHTML.slice(0, HTML_LIMIT),
      path: pathOf(node),
      attrs,
      size: { w: Math.round(box ? box.right - box.left : 0), h: Math.round(box ? box.bottom - box.top : 0) },
    };
  }

  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });

  function opaqueRgb(color) {
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = 'rgba(0, 0, 0, 0)';
    probe.fillStyle = color;
    probe.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
    return a > 127 ? [r, g, b] : null;
  }

  function luminance(rgb) {
    const [r, g, b] = rgb.map((channel) => (channel / 255 <= 0.04045 ? channel / 255 / 12.92 : ((channel / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function pageTone() {
    for (const node of [document.body, document.documentElement]) {
      if (!node) continue;
      const rgb = opaqueRgb(getComputedStyle(node).backgroundColor);
      if (rgb) return luminance(rgb) > LIGHT_LUMINANCE ? 'light' : 'dark';
    }
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  return { pageTone, collapse, labelOf, labelOfNode, describeNode, boxOf, clip, candidate, pickable, STEPS, startNode, pathOf, findByPath, describe };
};
