import * as css from './checks-css.mjs';
import * as markup from './checks-markup.mjs';

const MARKUP_EXTENSIONS = new Set(['html', 'htm', 'vue', 'svelte', 'astro', 'jsx', 'tsx']);

const define = (id, floor, description, run, extensions) => ({ id, floor, description, run, extensions });

export const CHECKS = [
  define('transition-all', 'Motion', 'Transition shorthand or property list uses all.', css.transitionAll),
  define('layout-motion', 'Motion', 'Transition or keyframes animate width, height, padding, margin or edge offsets.', css.layoutMotion),
  define('shadow-transition', 'Motion', 'box-shadow is transitioned, repainting a large area on hover.', css.shadowTransition),
  define('ease-in-motion', 'Entrances', 'ease-in easing on an entrance animation or a hover/focus transition.', css.easeInMotion),
  define('entrance-scale', 'Entrances', 'Entrance keyframes start from a scale below 0.95.', css.entranceScale),
  define('long-transition', 'Motion', 'Transition duration over 500 ms.', css.longTransition),
  define('no-reduced-motion', 'Motion', 'Motion defined with no prefers-reduced-motion handling in the file.', css.missingReducedMotion),
  define('outline-removed', 'Focus', 'outline removed with no focus-visible replacement.', css.outlineRemoved),
  define('gradient-text', 'Template marks', 'Gradient clipped to text via background-clip: text.', (context) => [...css.gradientText(context), ...markup.gradientTextClasses(context)]),
  define('accent-stripe', 'Template marks', 'One-sided accent border wider than 1px.', css.accentStripe),
  define('glow-shadow', 'Template marks', 'Colored glow shadow with blur above 20px.', css.glowShadow),
  define('backdrop-filter', 'Template marks', 'backdrop-filter in use.', css.backdropFilter),
  define('hover-outside-media', 'States', ':hover rule outside a (hover: hover) media query.', css.hoverOutsideMedia),
  define('viewport-zoom', 'Narrow width', 'Viewport meta blocks zoom.', markup.viewportZoom, MARKUP_EXTENSIONS),
  define('tiny-font', 'Text size', 'font-size below 12px.', css.tinyFont),
  define('input-font-size', 'Text size', 'Form control font-size below 16px.', css.inputFontSize),
  define('font-display-block', 'Text size', 'font-display: block hides text while the font loads.', css.fontDisplayBlock),
  define('high-z-index', 'Values', 'z-index of 999 or more.', css.highZIndex),
  define('contrast-pair', 'Text contrast', 'Literal text and background colors in one rule below 4.5:1.', css.contrastPairs),
  define('raw-color', 'Values', 'Raw color literal in a file that already uses color tokens.', css.rawColor),
  define('placeholder-label', 'Meaning', 'Placeholder is the only label on a field.', markup.placeholderAsLabel, MARKUP_EXTENSIONS),
  define('img-alt', 'Meaning', 'img without an alt attribute.', markup.imageWithoutAlt, MARKUP_EXTENSIONS),
  define('clickable-div', 'Focus', 'Clickable div or span without role and tabindex.', markup.clickableWithoutRole, MARKUP_EXTENSIONS),
];

export const CHECK_IDS = CHECKS.map((check) => check.id);
