const createLivePanels = (kit) => {
  const SPECIMEN = 'Sphinx of black quartz, judge my vow';
  const MAX_SPECIMEN_PX = 40;
  const MAX_BAR_PX = 160;
  const { h, on } = kit;

  const design = { open: false, data: null, loading: false, error: null, status: '' };
  const title = h('h2', { id: 'live-panel-title', text: 'Design context' });
  const status = h('p', { class: 'meta', role: 'status', 'aria-live': 'polite' });
  const closeButton = h('button', { type: 'button', class: 'icon', 'data-panel': 'close', 'aria-label': 'Close design context' }, kit.icon(kit.closePath));
  const body = h('div', { class: 'panel-body' });
  const panel = h('section', { class: 'panel', hidden: true, role: 'dialog', 'aria-labelledby': 'live-panel-title' },
    h('div', { class: 'panel-head' }, title, closeButton), body);

  function section(heading, ...children) {
    return h('section', {}, h('h3', { text: heading }), ...children);
  }

  function tokenButton(name, value, lead, extra = null) {
    return h('li', {}, h('button', { type: 'button', class: 'token', 'data-copy': name, 'aria-label': `Copy ${name}, ${value}` },
      lead,
      h('span', { class: 'token-text' }, h('span', { class: 'token-name', text: name }), h('span', { class: 'token-value', text: value }), extra)));
  }

  function colorItem(color) {
    const value = color.resolved ?? color.value ?? '';
    const valid = CSS.supports('color', value);
    const swatch = h('span', { class: 'swatch', 'aria-hidden': 'true', style: valid ? `background: ${value}` : null });
    const shown = color.value === value ? value : `${color.value} → ${value}`;
    return tokenButton(color.name, valid ? shown : `${shown} (not a color)`, swatch);
  }

  function specimenSize(size) {
    const px = Number.parseFloat(size);
    if (!size || !Number.isFinite(px)) return 'inherit';
    return String(size).endsWith('px') ? `${Math.min(px, MAX_SPECIMEN_PX)}px` : size;
  }

  function typeItem(role) {
    const style = [
      role.fontFamily && `font-family: ${role.fontFamily}`,
      `font-size: ${specimenSize(role.fontSize)}`,
      role.fontWeight && `font-weight: ${role.fontWeight}`,
      role.letterSpacing && `letter-spacing: ${role.letterSpacing}`,
      'line-height: 1.25',
    ].filter(Boolean).join('; ');
    const facts = [role.fontSize, role.fontWeight, role.lineHeight && `line ${role.lineHeight}`].filter(Boolean).join(' · ');
    const purpose = role.purpose ? h('span', { class: 'token-value', text: role.purpose }) : null;
    const specimen = h('span', { class: 'specimen', style, text: SPECIMEN });
    return h('li', {}, h('button', { type: 'button', class: 'token', 'data-copy': role.name, 'aria-label': `Copy ${role.name}` },
      h('span', { class: 'token-text' }, specimen, h('span', { class: 'token-name', text: role.name }), h('span', { class: 'token-value', text: facts }), purpose)));
  }

  function scaleItem(item, kind) {
    const value = item.resolved ?? item.value ?? '';
    const px = Number.parseFloat(value);
    const pixels = String(value).endsWith('px') && Number.isFinite(px);
    const lead = kind === 'radius'
      ? h('span', { class: 'radius-box', 'aria-hidden': 'true', style: `border-radius: ${pixels ? `${Math.min(px, 14)}px` : '0'}` })
      : h('span', { class: 'scale-bar', 'aria-hidden': 'true', style: `width: ${pixels ? Math.max(2, Math.min(px, MAX_BAR_PX)) : 2}px` });
    return tokenButton(item.name, item.value === value ? value : `${item.value} → ${value}`, lead);
  }

  function componentItem(item) {
    return h('li', { class: 'component' },
      h('span', { class: 'token-name', text: item.title ? `${item.title} (${item.name})` : item.name }),
      item.description && h('span', { class: 'token-value', text: item.description }));
  }

  function list(className, items) {
    return h('ul', { class: className }, items);
  }

  function problemsBlock(problems) {
    if (!problems.length) return null;
    const lines = problems.map((item) => `${item.key ?? 'file'}${item.line ? ` (line ${item.line})` : ''}: ${item.message}`);
    return h('div', { class: 'problems', role: 'note' }, h('p', { text: 'Some entries could not be read, so they are missing below:' }), h('ul', {}, lines.map((line) => h('li', { text: line }))));
  }

  function sections(data) {
    const sources = [data.sources.design, data.sources.sidecar].filter(Boolean).join(' and ');
    return [
      h('p', { class: 'meta', text: `From ${sources}. Select a token to copy its name.` }),
      problemsBlock(data.problems),
      data.colors.length && section('Colors', list('swatches', data.colors.map(colorItem))),
      data.typography.length && section('Type roles', list('', data.typography.map(typeItem))),
      data.spacing.length && section('Spacing', list('', data.spacing.map((item) => scaleItem(item, 'spacing')))),
      data.rounded.length && section('Radius', list('', data.rounded.map((item) => scaleItem(item, 'radius')))),
      data.components.length && section('Components', list('', data.components.map(componentItem))),
    ];
  }

  function renderDesign() {
    status.textContent = design.status;
    if (design.loading) return body.replaceChildren(h('p', { class: 'meta', text: 'Reading the design context.' }));
    if (design.error) return body.replaceChildren(h('p', { class: 'problems', text: `Could not read the design context: ${design.error}` }));
    if (!design.data) return body.replaceChildren();
    if (!design.data.present) {
      return body.replaceChildren(h('p', { text: `This project has no DESIGN.md and no .interface/design.json. The ${design.data.createWith} skill creates them; ask the agent to run it.` }));
    }
    body.replaceChildren(status, ...sections(design.data));
  }

  async function load() {
    design.loading = true;
    design.error = null;
    renderDesign();
    try {
      const response = await fetch(`${kit.helper}/design?t=${encodeURIComponent(kit.token)}`);
      if (!response.ok) throw new Error(`the helper answered ${response.status}`);
      design.data = await response.json();
    } catch (error) {
      design.error = error.message === 'Failed to fetch' ? 'the helper did not answer' : error.message;
    } finally {
      design.loading = false;
      renderDesign();
    }
  }

  function openDesign() {
    design.open = true;
    design.status = '';
    panel.hidden = false;
    if (!design.data) load();
    else renderDesign();
    closeButton.focus({ preventScroll: true });
    kit.changed();
  }

  function closeDesign() {
    if (!design.open) return false;
    design.open = false;
    panel.hidden = true;
    kit.changed({ focus: 'design' });
    return true;
  }

  async function copy(name) {
    try {
      await navigator.clipboard.writeText(name);
      design.status = `Copied ${name}`;
    } catch {
      design.status = `Copying is blocked on this page. The name is ${name}`;
    }
    status.textContent = design.status;
  }

  on(panel, 'click', (event) => {
    const target = event.target.closest('[data-copy], [data-panel]');
    if (!target) return;
    if (target.dataset.panel === 'close') closeDesign();
    else copy(target.dataset.copy);
  });

  function decimals(step) {
    const text = String(step);
    return text.includes('.') ? Math.min(text.split('.')[1].length, 3) : 0;
  }

  function shownValue(control, value) {
    if (control.kind === 'range') return `${Number(value).toFixed(decimals(control.step))}${control.unit}`;
    if (control.kind === 'switch') return value ? 'On' : 'Off';
    return value;
  }

  function fillOf(control, value) {
    return `${((Number(value) - control.min) / (control.max - control.min || 1)) * 100}%`;
  }

  function rangeControl(control, value) {
    const id = `live-knob-${control.name}`;
    const input = h('input', { id, type: 'range', min: control.min, max: control.max, step: control.step, value, style: `--fill: ${fillOf(control, value)}`, 'data-knob': control.name, 'data-hint': `Drag to set ${control.label.toLowerCase()} on the variant on screen.` });
    return h('div', { class: 'knob' },
      h('div', { class: 'knob-head' }, h('label', { for: id, text: control.label }), h('output', { for: id, 'data-knob-out': control.name, text: shownValue(control, value) })),
      input);
  }

  function stepsControl(control, value) {
    return h('div', { class: 'knob', role: 'group', 'aria-label': control.label },
      h('span', { class: 'group-label', text: control.label }),
      h('div', { class: 'segments' }, control.values.map((word) => h('button', {
        type: 'button', 'aria-pressed': String(word === value), 'data-knob': control.name, 'data-knob-value': word, text: word,
        'data-hint': `Set ${control.label.toLowerCase()} to ${word}.`,
      }))));
  }

  function switchControl(control, value) {
    return h('div', { class: 'knob' },
      h('span', { class: 'group-label', id: `live-knob-${control.name}-label`, text: control.label }),
      h('div', { class: 'segments' }, h('button', {
        type: 'button', role: 'switch', 'aria-checked': String(Boolean(value)), 'aria-labelledby': `live-knob-${control.name}-label`,
        'data-knob': control.name, 'data-hint': `Turn ${control.label.toLowerCase()} on or off.`, text: shownValue(control, value),
      })));
  }

  const CONTROL_VIEWS = { range: rangeControl, steps: stepsControl, switch: switchControl };

  function knobControls(controls, values) {
    return h('div', { class: 'tune', role: 'group', 'aria-label': 'Tuning controls for the variant on screen' },
      controls.map((control) => CONTROL_VIEWS[control.kind](control, values[control.name])));
  }

  function propertyValue(control, value) {
    if (control.kind === 'range') return `${Number(Number(value).toFixed(4))}${control.unit}`;
    if (control.kind === 'switch') return value ? '1' : '0';
    return value;
  }

  function applyKnobs(node, controls, values) {
    for (const control of controls) {
      const value = values[control.name];
      const property = propertyValue(control, value);
      if (node.style.getPropertyValue(`--knob-${control.name}`) !== property) node.style.setProperty(`--knob-${control.name}`, property);
      const attribute = control.kind === 'switch' ? (value ? 'on' : 'off') : control.kind === 'steps' ? value : null;
      if (attribute !== null && node.getAttribute(`data-knob-${control.name}`) !== attribute) node.setAttribute(`data-knob-${control.name}`, attribute);
    }
  }

  const tuner = {
    key: '',
    controls: [],
    values: {},
    sync(key, controls) {
      const full = `${key}:${JSON.stringify(controls)}`;
      if (full === tuner.key) return;
      tuner.key = full;
      tuner.controls = controls;
      tuner.values = Object.fromEntries(controls.map((control) => [control.name, control.default]));
    },
    restore(saved) {
      const known = tuner.controls.filter((control) => control.name in saved).map((control) => [control.name, saved[control.name]]);
      tuner.values = { ...tuner.values, ...Object.fromEntries(known) };
    },
    set(name, value) {
      tuner.values = { ...tuner.values, [name]: value };
      const control = tuner.controls.find((item) => item.name === name);
      const out = kit.bar.querySelector(`[data-knob-out="${name}"]`);
      if (out && control) out.textContent = shownValue(control, value);
      if (control?.kind === 'range') kit.bar.querySelector(`input[data-knob="${name}"]`)?.style.setProperty('--fill', fillOf(control, value));
    },
  };

  function pressKnob(node) {
    if (node.getAttribute('role') === 'switch') {
      const value = node.getAttribute('aria-checked') !== 'true';
      node.setAttribute('aria-checked', String(value));
      node.textContent = value ? 'On' : 'Off';
      return value;
    }
    for (const sibling of node.parentElement.querySelectorAll('[data-knob]')) sibling.setAttribute('aria-pressed', String(sibling === node));
    return node.dataset.knobValue;
  }

  return {
    panel, openDesign, closeDesign, knobControls, applyKnobs, pressKnob, tuner,
    get designOpen() { return design.open; },
  };
};
