const liveOverlayCss = ({ barGap, pendingDelay }) => `
    :host { all: initial; }
    [hidden] { display: none !important; }
    *, *::before, *::after { box-sizing: border-box; }
    .layer {
      --surface: #15161a; --raised: #23252c; --sunken: #0c0d10; --ink: #f1f2f4; --muted: #a2a8b4; --line: #30333c; --field: #666b7a;
      --accent: #cdf545; --accent-ink: #14170a; --accent-soft: rgb(205 245 69 / 0.14); --edge: #0c0d10; --danger: #ff8a70; --danger-soft: rgb(255 138 112 / 0.16);
      --issue: #ff7a59; --issue-ink: #1a0d08; --note: #7cc4ff; --note-ink: #08131c;
      --veil: rgb(255 255 255 / 0.6); --sheen: rgb(205 245 69 / 0.2); --deck-fill: #ffffff; --deck-ink: #14151a; --deck-mid: #5b606c; --deck-dim: #a9aeb9; --shadow: 0 1px 0 rgb(255 255 255 / 0.06) inset, 0 10px 30px rgb(0 0 0 / 0.35), 0 2px 6px rgb(0 0 0 / 0.3);
      font: 13px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      color: var(--ink);
      color-scheme: dark;
    }
    .layer[data-tone="dark"] { --line: #474b57; --veil: rgb(12 13 16 / 0.6); --deck-fill: #0c0d10; --deck-ink: #f1f2f4; --deck-mid: #a2a8b4; --deck-dim: #474b57; }
    .bar { position: fixed; left: 50%; bottom: ${barGap}px; translate: -50% 0; z-index: 3; display: grid; gap: 6px;
      width: max-content; max-width: calc(100vw - 16px); max-height: calc(100vh - ${barGap * 2}px); overflow: auto;
      padding: 6px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); color: var(--ink); box-shadow: var(--shadow);
      transition: opacity 180ms ease-out, transform 180ms ease-out; }
    .bar[data-mode="picking"] .chip { width: 22ch; }
    .bar[data-mode="composing"] { width: min(520px, calc(100vw - 16px)); }
    .bar[data-mode="comparing"] { width: min(560px, calc(100vw - 16px)); }
    @starting-style { .bar { opacity: 0; transform: translateY(8px) scale(0.97); } }
    .bar[data-dock="top"] { top: ${barGap}px; bottom: auto; }
    .row { display: flex; align-items: center; gap: 4px; min-width: 0; }
    .bar > * { min-width: 0; }
    @media (max-width: 540px) { .row { flex-wrap: wrap; row-gap: 6px; } .bar { width: calc(100vw - 16px); } }
    .spacer { flex: 1 1 auto; min-width: 8px; }
    .sep { flex: none; width: 1px; height: 16px; margin: 0 4px; background: var(--line); }
    p { margin: 0; }
    svg { flex: none; }
    .status { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; padding: 0 4px; font-weight: 600; white-space: nowrap; }
    .meta { padding: 0 4px; color: var(--muted); font-size: 12px; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .away { max-width: 52ch; padding: 4px 6px; color: var(--ink); }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .chip, .mark-label { max-width: 26ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 2px 6px; border-radius: 5px;
      background: var(--raised); color: var(--ink); font: 11px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    kbd { min-width: 18px; padding: 1px 4px; border: 1px solid var(--line); border-bottom-width: 2px; border-radius: 4px; background: var(--raised); color: var(--ink);
      font: 11px/1.4 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; text-align: center; }
    .keys { display: inline-flex; align-items: center; gap: 4px; color: var(--muted); font-size: 12px; white-space: nowrap; }
    button { display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 6px; min-height: 28px; min-width: 28px; padding: 0 8px;
      font: inherit; font-weight: 500; white-space: nowrap; color: var(--ink); background: transparent; border: 1px solid transparent; border-radius: 7px;
      cursor: pointer; transition: background-color 120ms ease-out, color 120ms ease-out, border-color 120ms ease-out, transform 100ms ease-out; }
    button.soft { background: var(--raised); }
    button.shrink { flex: 0 1 auto; min-width: 0; }
    .clip { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
    button.primary { background: var(--accent); color: var(--accent-ink); font-weight: 600; }
    button[aria-pressed="true"] { background: var(--accent-soft); color: var(--accent); }
    button.icon { width: 28px; padding: 0; color: var(--muted); }
    button.icon[aria-pressed="true"] { color: var(--accent); }
    button.target { max-width: 30ch; padding: 0 6px; background: var(--raised); }
    button.target .chip { padding: 0; background: none; }
    button[data-confirming] { background: var(--danger-soft); color: var(--danger); }
    button[aria-busy="true"] { cursor: progress; }
    button:disabled { cursor: not-allowed; opacity: 0.5; }
    .badge { min-width: 16px; padding: 0 4px; border-radius: 8px; background: var(--raised); color: var(--ink); font-size: 11px; font-weight: 600; line-height: 16px; font-variant-numeric: tabular-nums; }
    button[aria-pressed="true"] .badge { background: var(--accent); color: var(--accent-ink); }
    @media (hover: hover) and (pointer: fine) {
      button:hover { background: var(--raised); color: var(--ink); }
      button.soft:hover, button.target:hover { background: color-mix(in srgb, var(--raised) 82%, var(--ink)); }
      button.primary:hover { background: color-mix(in srgb, var(--accent) 88%, #ffffff); color: var(--accent-ink); }
      button[aria-pressed="true"]:hover { background: color-mix(in srgb, var(--accent-soft) 70%, var(--raised)); color: var(--accent); }
      button[data-confirming]:hover { background: var(--danger-soft); color: var(--danger); }
      .choice:hover { background: var(--raised); }
    }
    button:active { transform: scale(0.97); }
    :focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
    textarea, input[type="text"] { width: 100%; padding: 6px 8px; font: inherit; color: var(--ink); background: var(--sunken); border: 1px solid var(--field); border-radius: 8px; }
    textarea { display: block; min-height: 32px; max-height: 132px; resize: none; field-sizing: content; }
    textarea:focus-visible, input[type="text"]:focus-visible { outline-offset: -1px; border-color: var(--accent); }
    textarea::placeholder, input::placeholder { color: var(--muted); opacity: 1; }
    .entry { display: grid; grid-template-columns: 1fr max-content; align-items: end; gap: 4px; }
    .count { display: inline-flex; align-items: center; border-radius: 7px; background: var(--raised); }
    .count output { min-width: 2ch; text-align: center; font-weight: 600; font-variant-numeric: tabular-nums; }
    .dots { display: inline-flex; align-items: center; gap: 4px; padding: 0 4px; }
    .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--field); }
    .dot[data-origin] { border-radius: 1px; }
    .dot[data-on] { background: var(--accent); }
    .row > svg { margin: 0 2px 0 6px; color: var(--accent); }
    .choices { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px; padding: 4px; border-radius: 8px; background: var(--sunken); }
    .choice { display: grid; justify-content: stretch; justify-items: start; align-content: start; gap: 0; min-height: 40px; padding: 6px 8px; text-align: start; white-space: normal; }
    .choice-hint { color: var(--muted); font-size: 12px; font-weight: 400; }
    .choice[aria-pressed="true"] .choice-hint { color: var(--ink); }
    @media (max-width: 480px) { .choices { grid-template-columns: 1fr; } }
    .pins { display: grid; gap: 4px; max-height: 132px; overflow: auto; padding: 3px; margin: -3px; }
    .pin-row { display: grid; grid-template-columns: max-content 1fr max-content; align-items: center; gap: 6px; }
    .pin-row input { padding: 4px 8px; }
    .pin-no { display: inline-grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; background: var(--accent); color: var(--accent-ink); font-size: 11px; font-weight: 700; }
    .tune { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px 16px; padding: 8px 10px; border-radius: 8px; background: var(--sunken); }
    .knob { display: grid; gap: 2px; align-content: start; }
    .knob-head { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; }
    .knob-head label, .group-label { color: var(--muted); font-size: 12px; }
    .knob-head output { font: 11px/1.6 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    input[type="range"] { appearance: none; width: 100%; height: 24px; margin: 0; background: none; cursor: pointer; }
    input[type="range"]::-webkit-slider-runnable-track { height: 4px; border-radius: 2px; background: linear-gradient(to right, var(--accent) var(--fill, 0%), var(--field) var(--fill, 0%)); }
    input[type="range"]::-moz-range-track { height: 4px; border-radius: 2px; background: var(--field); }
    input[type="range"]::-moz-range-progress { height: 4px; border-radius: 2px; background: var(--accent); }
    input[type="range"]::-webkit-slider-thumb { appearance: none; width: 14px; height: 14px; margin-top: -5px; border-radius: 50%; background: var(--accent); border: 2px solid var(--surface); box-shadow: 0 0 0 1px var(--accent); }
    input[type="range"]::-moz-range-thumb { width: 10px; height: 10px; border-radius: 50%; background: var(--accent); border: 2px solid var(--surface); box-shadow: 0 0 0 1px var(--accent); }
    .segments { display: inline-flex; width: max-content; max-width: 100%; flex-wrap: wrap; gap: 2px; padding: 2px; border-radius: 7px; background: var(--raised); }
    .segments button { min-height: 22px; min-width: 22px; padding: 0 8px; border-radius: 5px; font-size: 12px; color: var(--muted); }
    .segments button[aria-pressed="true"] { background: var(--accent); color: var(--accent-ink); }
    .segments button[role="switch"] { gap: 6px; color: var(--ink); }
    .segments button[role="switch"]::before { content: ""; width: 22px; height: 12px; border-radius: 6px; background: radial-gradient(circle at 6px 6px, var(--ink) 4px, transparent 4.5px) var(--field); transition: background-color 120ms ease-out; }
    .segments button[role="switch"][aria-checked="true"]::before { background: radial-gradient(circle at 16px 6px, var(--accent-ink) 4px, transparent 4.5px) var(--accent); }
    .notice { display: flex; align-items: center; gap: 6px; max-width: min(64ch, 100%); padding: 2px 2px 2px 8px; border-radius: 8px; background: var(--raised); font-size: 12px; }
    .notice[data-kind="error"] { background: var(--danger-soft); }
    .notice[data-kind="error"] p { color: var(--danger); }
    .notice p { flex: 1 1 auto; padding: 4px 0; }
    .spinner { width: 12px; height: 12px; margin: 0 4px; flex: none; border-radius: 50%; border: 2px solid var(--accent); border-right-color: transparent; animation: spin 800ms linear infinite; }
    button .spinner { margin: 0; border-color: currentColor; border-right-color: transparent; }
    .reveal { animation: reveal 0s ${pendingDelay}ms both; }
    .spinner.reveal { animation: reveal 0s ${pendingDelay}ms both, spin 800ms linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes reveal { from { visibility: hidden; } }
    .tip { position: fixed; left: 0; top: 0; z-index: 5; max-width: 260px; padding: 5px 8px; border: 1px solid var(--line); border-radius: 7px; background: var(--raised); color: var(--ink);
      font-size: 12px; line-height: 1.4; box-shadow: 0 6px 18px rgb(0 0 0 / 0.35); pointer-events: none; transition: opacity 120ms ease-out; }
    .tip[data-kind="warn"] { border-color: var(--danger); color: var(--danger); }
    @starting-style { .tip { opacity: 0; } }
    .mark, .finding, .cursor { position: fixed; left: 0; top: 0; border-radius: 4px; pointer-events: none; outline: 2px solid var(--accent); outline-offset: 1px;
      box-shadow: 0 0 0 1px var(--edge), 0 0 0 4px var(--edge); }
    .mark { z-index: 1; }
    .mark[data-look="dashed"] { outline-style: dashed; }
    .mark-label, .finding-label { position: absolute; left: -4px; bottom: calc(100% + 6px); max-width: 40ch; border-radius: 4px; background: var(--accent); color: var(--accent-ink); font-weight: 600; box-shadow: 0 0 0 1px var(--edge); }
    .mark[data-below] .mark-label, .finding[data-below] .finding-label { top: calc(100% + 6px); bottom: auto; }
    .findings { position: fixed; inset: 0; z-index: 1; pointer-events: none; }
    .finding { position: absolute; outline-style: dotted; outline-color: var(--issue); }
    .finding[data-level="note"] { outline-color: var(--note); }
    .finding-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 1px 5px; font: 600 11px/1.4 system-ui, sans-serif; background: var(--issue); color: var(--issue-ink); }
    .finding[data-level="note"] .finding-label { background: var(--note); color: var(--note-ink); }
    .surface { position: fixed; left: 0; top: 0; z-index: 2; pointer-events: none; touch-action: none; }
    .surface[data-marking] { pointer-events: auto; cursor: crosshair; }
    .surface:focus-visible { outline-offset: 4px; }
    .surface svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
    .stroke-edge { fill: none; stroke: var(--edge); stroke-width: 6; stroke-linecap: round; stroke-linejoin: round; }
    .stroke-line { fill: none; stroke: var(--accent); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
    .pin { position: absolute; width: 22px; height: 22px; margin: -11px 0 0 -11px; display: grid; place-items: center; border-radius: 50%;
      background: var(--accent); color: var(--accent-ink); font: 700 11px/1 system-ui, sans-serif; box-shadow: 0 0 0 2px var(--edge); pointer-events: none; }
    .cursor { position: absolute; outline-style: dashed; }
    .veil { position: fixed; left: 0; top: 0; z-index: 2; border-radius: 4px; background: var(--veil); outline: 2px solid var(--accent); outline-offset: 1px;
      box-shadow: 0 0 0 1px var(--edge), 0 0 0 4px var(--edge); cursor: progress; }
    .sheen-clip { position: absolute; inset: 0; overflow: hidden; border-radius: inherit; pointer-events: none; }
    .sheen { position: absolute; inset: 0; transform: translateX(-100%); background: linear-gradient(100deg, transparent 35%, var(--sheen) 50%, transparent 65%); animation: sweep 1800ms linear infinite; }
    @keyframes sweep { to { transform: translateX(100%); } }
    .caption { position: absolute; left: 6px; bottom: 6px; padding: 2px 8px; border-radius: 6px; background: var(--surface); color: var(--ink); font-size: 12px; white-space: nowrap; }
    .deck-plate { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); display: grid; gap: 8px; justify-items: start; }
    .veil[data-fit="below"] .deck-plate { left: 0; top: calc(100% + 10px); transform: none; }
    .veil[data-fit="above"] .deck-plate { left: 0; top: auto; bottom: calc(100% + 10px); transform: none; }
    .veil[data-fit="below"] .deck-plate, .veil[data-fit="above"] .deck-plate { padding: 10px; border: 1px solid var(--deck-dim); border-radius: 12px; background: var(--deck-fill); box-shadow: var(--shadow); }
    .deck-plate .caption { position: static; }
    .deck { display: block; overflow: visible; }
    .deck .plate, .deck .line { stroke: var(--deck-mid); stroke-width: 0.75; vector-effect: non-scaling-stroke; stroke-linecap: round; stroke-linejoin: round; transition: stroke 260ms ease-out, fill 260ms ease-out; }
    .deck .plate { fill: var(--deck-fill); }
    .deck .line { fill: none; }
    .deck .edge { stroke: var(--deck-ink); }
    .deck .dim { stroke: var(--deck-dim); }
    .card[data-state="landed"] .plate { fill: var(--accent); stroke: var(--accent-ink); }
    .card[data-state="landed"] .line { stroke: var(--accent-ink); }
    .card[data-state="active"] .tint { stroke: var(--deck-ink); }
    .card[data-state="active"] .plate.tint { stroke-dasharray: 4 3; animation: march 700ms linear infinite; }
    @keyframes march { to { stroke-dashoffset: -7; } }
    .panel { position: fixed; top: ${barGap}px; right: ${barGap}px; bottom: ${barGap}px; z-index: 4; width: min(320px, calc(100vw - ${barGap * 2}px)); display: grid; grid-template-rows: auto 1fr;
      border: 1px solid var(--line); border-radius: 12px; background: var(--surface); color: var(--ink); box-shadow: var(--shadow); transition: opacity 180ms ease-out, transform 180ms ease-out; }
    @starting-style { .panel { opacity: 0; transform: translateX(12px); } }
    .panel-head { display: flex; align-items: center; gap: 8px; padding: 6px 6px 6px 12px; border-bottom: 1px solid var(--line); }
    .panel-head h2 { flex: 1 1 auto; margin: 0; font-size: 13px; font-weight: 600; }
    .panel-body { overflow: auto; padding: 10px 8px 16px; display: grid; gap: 16px; align-content: start; }
    .panel-body > p { padding: 0 4px; white-space: normal; }
    .panel h3 { margin: 0 0 4px; padding: 0 4px; font-size: 12px; color: var(--muted); font-weight: 600; }
    .panel ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 1px; }
    .swatches { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .token { width: 100%; justify-content: flex-start; gap: 8px; min-height: 36px; padding: 4px; text-align: start; white-space: normal; }
    .token-text { display: grid; min-width: 0; }
    .token-name { font-weight: 500; overflow-wrap: anywhere; }
    .token-value { color: var(--muted); font: 11px/1.4 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; overflow-wrap: anywhere; }
    .swatch { flex: none; width: 24px; height: 24px; border-radius: 6px; box-shadow: 0 0 0 1px rgb(255 255 255 / 0.22) inset; }
    .specimen { display: block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink); }
    .scale-bar { flex: none; height: 8px; border-radius: 2px; background: var(--accent); }
    .radius-box { flex: none; width: 24px; height: 24px; border: 2px solid var(--accent); }
    .component { display: grid; gap: 2px; padding: 6px 4px; border-bottom: 1px solid var(--line); }
    .problems { margin: 0 4px; padding: 8px 10px; border-radius: 8px; background: var(--danger-soft); color: var(--danger); font-size: 12px; }
    .problems ul { margin-top: 4px; }
    @media (pointer: coarse) {
      button, .segments button { min-height: 44px; min-width: 44px; }
      button.icon { width: 44px; }
      textarea, input[type="text"] { font-size: 16px; min-height: 44px; }
      input[type="range"] { height: 44px; }
      .row { flex-wrap: wrap; }
    }
    @media (prefers-reduced-motion: reduce) {
      .bar, .panel { transition-property: opacity; }
      @starting-style { .bar, .panel { transform: none; } }
      button:active { transform: none; }
      .sheen { animation: none; transform: none; opacity: 0.6; }
      .card[data-state="active"] .plate.tint { animation: none; }
      .spinner { animation-duration: 2400ms; }
    }
  `;
