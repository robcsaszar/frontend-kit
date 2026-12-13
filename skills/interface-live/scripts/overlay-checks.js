const createLiveChecks = ({ host, describeNode }) => {
  const SLICE_MS = 12;
  const MAX_ELEMENTS = 6000;
  const MAX_FINDINGS = 400;
  const MAX_RULES = 6000;
  const MAX_OVERFLOW = 5;
  const NORMAL_RATIO = 4.5;
  const LARGE_RATIO = 3;
  const LARGE_PX = 24;
  const LARGE_BOLD_PX = 18.66;
  const BOLD_WEIGHT = 700;
  const TARGET_PX = 44;
  const TARGET_MIN_PX = 24;
  const MIN_TEXT_PX = 12;
  const MIN_CONTROL_PX = 16;
  const OPAQUE = 0.99;
  const INVISIBLE_OPACITY = 0.05;
  const INTERACTIVE = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="switch"], [role="tab"], [role="menuitem"], [tabindex]:not([tabindex="-1"])';
  const TEXT_INPUT = /^(?:text|email|search|tel|url|password|number|date|datetime-local|month|time|week)$/;
  const SKIPPED = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'HEAD', 'META', 'LINK', 'TITLE']);

  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const colors = new Map();

  function rgba(color) {
    if (colors.has(color)) return colors.get(color);
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = 'rgba(0, 0, 0, 0)';
    probe.fillStyle = color;
    probe.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
    const value = { r, g, b, a: a / 255 };
    colors.set(color, value);
    return value;
  }

  function blend(top, bottom) {
    const mix = (key) => top[key] * top.a + bottom[key] * (1 - top.a);
    return { r: mix('r'), g: mix('g'), b: mix('b'), a: 1 };
  }

  function luminance({ r, g, b }) {
    const lin = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }

  function ratio(a, b) {
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (high + 0.05) / (low + 0.05);
  }

  function hex({ r, g, b }) {
    return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
  }

  function backdrop(node) {
    const layers = [];
    for (let current = node; current; current = current.parentElement) {
      const style = getComputedStyle(current);
      if (style.backgroundImage !== 'none') return null;
      const color = rgba(style.backgroundColor);
      if (color.a > 0) layers.push(color);
      if (color.a >= OPAQUE) break;
    }
    let base = { r: 255, g: 255, b: 255, a: 1 };
    for (const layer of layers.reverse()) base = blend(layer, base);
    return base;
  }

  function ownText(node) {
    for (const child of node.childNodes) if (child.nodeType === Node.TEXT_NODE && child.data.trim()) return true;
    return false;
  }

  function finding(node, rule, level, label, detail) {
    return { node, rule, level, label, target: describeNode(node), detail };
  }

  function checkContrast(node, style, opacity) {
    const behind = backdrop(node);
    if (!behind) return null;
    const ink = rgba(style.color);
    const shown = blend({ ...ink, a: ink.a * opacity }, behind);
    const size = Number.parseFloat(style.fontSize);
    const large = size >= LARGE_PX || (size >= LARGE_BOLD_PX && Number(style.fontWeight) >= BOLD_WEIGHT);
    const needed = large ? LARGE_RATIO : NORMAL_RATIO;
    const measured = ratio(shown, behind);
    if (measured >= needed) return null;
    const value = measured.toFixed(2);
    return finding(node, 'contrast', 'issue', `Contrast ${value}:1`, `${value}:1, needs ${needed}:1 (${hex(shown)} on ${hex(behind)}, ${Math.round(size)} px)`);
  }

  function inlineLink(node, style) {
    if (node.tagName !== 'A' || !style.display.startsWith('inline') || style.display === 'inline-block') return false;
    const parent = node.parentElement;
    return Boolean(parent) && (parent.textContent ?? '').trim().length > (node.textContent ?? '').trim().length;
  }

  function targetBox(node) {
    const rect = node.getBoundingClientRect();
    const label = node.labels?.[0];
    if (!label) return rect;
    const outer = label.getBoundingClientRect();
    return outer.width * outer.height > rect.width * rect.height ? outer : rect;
  }

  function checkTarget(node, style) {
    if (node.disabled || inlineLink(node, style)) return null;
    const box = targetBox(node);
    const [w, h] = [Math.round(box.width), Math.round(box.height)];
    if (w >= TARGET_PX && h >= TARGET_PX) return null;
    if (w < TARGET_MIN_PX || h < TARGET_MIN_PX) return finding(node, 'target-size', 'issue', `Target ${w}×${h}`, `${w} by ${h} px, under the ${TARGET_MIN_PX} by ${TARGET_MIN_PX} minimum`);
    return finding(node, 'target-size', 'note', `Target ${w}×${h}`, `${w} by ${h} px, under ${TARGET_PX} by ${TARGET_PX} for touch (note)`);
  }

  function checkControlText(node, style) {
    const tag = node.tagName;
    const textual = tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'INPUT' && TEXT_INPUT.test(node.type));
    const size = Number.parseFloat(style.fontSize);
    if (!textual || size >= MIN_CONTROL_PX) return null;
    return finding(node, 'input-text-size', 'issue', `Field text ${Math.round(size)} px`, `${size} px form text, phones zoom in under ${MIN_CONTROL_PX} px`);
  }

  function splitSelectors(text) {
    const parts = [];
    let depth = 0;
    let from = 0;
    for (let i = 0; i < text.length; i += 1) {
      if (text[i] === '(') depth += 1;
      else if (text[i] === ')') depth -= 1;
      else if (text[i] === ',' && depth === 0) {
        parts.push(text.slice(from, i));
        from = i + 1;
      }
    }
    return [...parts, text.slice(from)].map((part) => part.trim()).filter(Boolean);
  }

  function withoutFocus(selector) {
    const bare = selector.replace(/:focus(?:-visible|-within)?(?:\(\))?/g, '').trim();
    if (!bare) return '*';
    return /[\s>+~]$/.test(bare) ? `${bare}*` : bare;
  }

  function showsFocus(style) {
    const outline = style.outlineStyle && style.outlineStyle !== 'none' && style.outlineWidth !== '0px' && style.outlineWidth !== '0';
    const shadow = style.boxShadow && style.boxShadow !== 'none';
    return Boolean(outline || shadow || style.borderColor || style.borderStyle || style.backgroundColor || style.backgroundImage || style.textDecorationLine || style.color);
  }

  function focusRules() {
    const removers = [];
    const styled = [];
    let skipped = 0;
    let seen = 0;
    const visit = (rules) => {
      for (const rule of rules) {
        if (seen >= MAX_RULES) return;
        seen += 1;
        if (rule.cssRules && !(rule instanceof CSSStyleRule)) {
          visit(rule.cssRules);
          continue;
        }
        if (!(rule instanceof CSSStyleRule)) continue;
        const style = rule.style;
        const removes = style.outlineStyle === 'none' || style.outlineWidth === '0px' || style.outlineWidth === '0';
        const focusy = /:focus/.test(rule.selectorText);
        for (const part of splitSelectors(rule.selectorText)) {
          if (removes) removers.push(withoutFocus(part));
          if (focusy && /:focus/.test(part) && showsFocus(style)) styled.push(withoutFocus(part));
        }
      }
    };
    for (const sheet of document.styleSheets) {
      try {
        visit(sheet.cssRules);
      } catch {
        skipped += 1;
      }
    }
    return { removers, styled, skipped };
  }

  function matchesAny(node, selectors) {
    return selectors.some((selector) => {
      try { return node.matches(selector); } catch { return false; }
    });
  }

  function checkFocus(node, rules) {
    if (!rules.removers.length || !matchesAny(node, rules.removers) || matchesAny(node, rules.styled)) return null;
    return finding(node, 'focus-style', 'issue', 'No focus style', 'outline removed and no other focus style found in readable stylesheets');
  }

  function clipped(node) {
    for (let current = node.parentElement; current && current !== document.body; current = current.parentElement) {
      if (getComputedStyle(current).overflowX !== 'visible') return true;
    }
    return false;
  }

  function checkOverflow(node, style, width, state) {
    if (!state.pageOverflows || state.overflow >= MAX_OVERFLOW || style.position === 'fixed') return null;
    const right = node.getBoundingClientRect().right;
    const parentRight = node.parentElement?.getBoundingClientRect().right ?? 0;
    if (right <= width + 1 || parentRight > width + 1 || clipped(node)) return null;
    state.overflow += 1;
    const past = Math.round(right - width);
    return finding(node, 'overflow', 'issue', `Overflows ${past} px`, `extends ${past} px past the viewport and makes the page scroll sideways`);
  }

  function checkElement(node, style, opacity, rules, state) {
    const found = [];
    const add = (item) => item && found.push(item);
    const width = document.documentElement.clientWidth;
    if (ownText(node)) {
      add(checkContrast(node, style, opacity));
      const size = Number.parseFloat(style.fontSize);
      if (size < MIN_TEXT_PX) add(finding(node, 'text-size', 'issue', `Text ${Math.round(size * 10) / 10} px`, `${size} px text, under ${MIN_TEXT_PX} px`));
      const clip = style.backgroundClip === 'text' || style.webkitBackgroundClip === 'text';
      if (clip && style.backgroundImage.includes('gradient')) add(finding(node, 'gradient-text', 'issue', 'Gradient text', 'gradient-clipped text fails contrast at its light end and vanishes in forced colors'));
    }
    if (node.matches(INTERACTIVE)) {
      add(checkTarget(node, style));
      add(checkFocus(node, rules));
    }
    add(checkControlText(node, style));
    if (node.tagName === 'IMG' && !node.hasAttribute('alt')) add(finding(node, 'img-alt', 'issue', 'No alt', 'image without an alt attribute; use alt="" when it is decorative'));
    add(checkOverflow(node, style, width, state));
    return found;
  }

  function walker(root) {
    return document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
      acceptNode: (node) => {
        if (node === host || SKIPPED.has(node.tagName)) return NodeFilter.FILTER_REJECT;
        return getComputedStyle(node).display === 'none' ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      },
    });
  }

  function opacityOf(node, cache) {
    if (!node || node === document.documentElement) return 1;
    if (cache.has(node)) return cache.get(node);
    const value = Number(getComputedStyle(node).opacity) * opacityOf(node.parentElement, cache);
    cache.set(node, value);
    return value;
  }

  function visible(node, style, opacity) {
    if (style.visibility !== 'visible' || opacity < INVISIBLE_OPACITY) return false;
    const rect = node.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function pageOverflow() {
    const root = document.documentElement;
    return root.scrollWidth - root.clientWidth;
  }

  function startState() {
    return { rules: focusRules(), state: { overflow: 0, pageOverflows: pageOverflow() > 1 }, opacities: new Map(), findings: [], visited: 0 };
  }

  function step(walk, run) {
    const node = walk.nextNode();
    if (!node) return false;
    run.visited += 1;
    const style = getComputedStyle(node);
    const opacity = opacityOf(node, run.opacities);
    if (visible(node, style, opacity)) run.findings.push(...checkElement(node, style, opacity, run.rules, run.state));
    return run.visited < MAX_ELEMENTS && run.findings.length < MAX_FINDINGS;
  }

  function summary(run, startedAt) {
    const extra = pageOverflow();
    if (run.state.pageOverflows && !run.state.overflow) {
      run.findings.push(finding(document.documentElement, 'overflow', 'issue', `Overflows ${extra} px`, `the page scrolls sideways by ${extra} px`));
    }
    return {
      findings: run.findings,
      visited: run.visited,
      truncated: run.visited >= MAX_ELEMENTS || run.findings.length >= MAX_FINDINGS,
      skippedSheets: run.rules.skipped,
      ms: Math.round(performance.now() - startedAt),
    };
  }

  function scan(root, onDone) {
    const run = startState();
    const walk = walker(root);
    const startedAt = performance.now();
    let cancelled = false;
    const slice = () => {
      if (cancelled) return;
      const until = performance.now() + SLICE_MS;
      let more = true;
      while (more && performance.now() < until) more = step(walk, run);
      if (more) setTimeout(slice, 0);
      else onDone(summary(run, startedAt));
    };
    setTimeout(slice, 0);
    return () => {
      cancelled = true;
    };
  }

  function scanWithin(node, budgetMs) {
    const run = startState();
    const walk = walker(node);
    const until = performance.now() + budgetMs;
    const style = getComputedStyle(node);
    const opacity = opacityOf(node, run.opacities);
    if (visible(node, style, opacity)) run.findings.push(...checkElement(node, style, opacity, run.rules, run.state));
    while (performance.now() < until && step(walk, run));
    return run.findings;
  }

  return { scan, scanWithin };
};

const createLiveCheckView = ({ h, checks, layer, boxOf, clip, labelRoom, notify, render }) => {
  const RECHECK_DELAY_MS = 800;
  const DRAWN_FINDINGS = 150;
  const state = { on: false, running: false, findings: [] };
  let cancel = null;
  let timer = 0;
  let drawn = [];

  function place() {
    for (const { box, node } of drawn) {
      const shown = clip(boxOf(node));
      box.hidden = !shown;
      if (!shown) continue;
      box.style.transform = `translate(${Math.round(shown.left)}px, ${Math.round(shown.top)}px)`;
      box.style.width = `${Math.round(shown.width)}px`;
      box.style.height = `${Math.round(shown.height)}px`;
      box.toggleAttribute('data-below', shown.rawTop < labelRoom);
    }
  }

  function draw() {
    drawn = state.findings.slice(0, DRAWN_FINDINGS).map((item) => ({
      node: item.node,
      box: h('div', { class: 'finding', 'data-level': item.level, hidden: true }, h('span', { class: 'finding-label', text: item.label })),
    }));
    layer.replaceChildren(...drawn.map((item) => item.box));
    place();
  }

  function summary(result) {
    const notes = result.findings.filter((item) => item.level === 'note').length;
    const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
    const counts = `${plural(result.findings.length - notes, 'issue')} and ${plural(notes, 'note')}`;
    const caveats = [result.truncated && 'the scan stopped early on this large page', result.skippedSheets && `${result.skippedSheets} stylesheets from other sites were not read`].filter(Boolean).join('; ');
    return `Checks found ${counts}.${caveats ? ` Note: ${caveats}.` : ''} Dotted outlines mark them; Escape hides them.`;
  }

  function run() {
    cancel?.();
    state.running = true;
    render();
    cancel = checks.scan(document.body, (result) => {
      cancel = null;
      state.running = false;
      state.findings = result.findings;
      draw();
      notify(summary(result));
      render();
    });
  }

  function stop() {
    cancel?.();
    cancel = null;
    clearTimeout(timer);
    Object.assign(state, { on: false, running: false, findings: [] });
    draw();
    render();
  }

  function toggle() {
    if (state.on) return stop();
    state.on = true;
    run();
  }

  function recheck() {
    if (!state.on || state.running) return;
    clearTimeout(timer);
    timer = setTimeout(() => state.on && run(), RECHECK_DELAY_MS);
  }

  return { state, place, toggle, stop, recheck };
};
