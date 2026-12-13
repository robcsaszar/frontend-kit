import { chroma, contrastRatio, parseColor, AA_LARGE_RATIO, AA_TEXT_RATIO } from './color.mjs';
import { ancestors, isInsideKeyframes, lastDeclaration, parseLengthPx, parseTimeMs, splitTop, tokens } from './css.mjs';

const LAYOUT_PROPERTY = /^(?:(?:min|max)-)?(?:width|height)$|^(?:padding|margin)(?:-[a-z-]+)?$|^(?:top|left|right|bottom)$|^inset(?:-[a-z-]+)?$/;
const EASE_IN = /(?<![\w-])ease-in(?![\w-])/;
const EASING_TOKEN = /^(?:ease|ease-in|ease-out|ease-in-out|linear|step-start|step-end)$|^(?:cubic-bezier|steps|linear)\(/;
const MAX_TRANSITION_MS = 500;
const MIN_ENTRANCE_SCALE = 0.95;
const MAX_GLOW_BLUR_PX = 20;
const GLOW_MIN_CHROMA = 0.15;
const MIN_TEXT_PX = 12;
const MIN_INPUT_TEXT_PX = 16;
const MAX_Z_INDEX = 999;
const LARGE_TEXT_PX = 24;
const LARGE_BOLD_TEXT_PX = 18.66;
const BOLD_WEIGHT = 700;
const MAX_ACCENT_BORDER_PX = 1;
const HOVER_MEDIA = /\((?:any-)?hover\s*:\s*hover\)/i;
const INPUT_ELEMENT = /(^|[\s>+~,(])(?:input|select|textarea)(?![\w-])/i;
const RAW_HEX = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![0-9a-z_-])/i;
const RAW_FUNCTION = /\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(((?:[^()]|\([^()]*\))*)\)/gi;
const COLOR_LITERAL_START = /^(?:#[0-9a-f]{3,8}\b|(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\()/i;
const COLOR_PROPERTIES = /^(?:color|background(?:-color|-image)?|border(?:-[a-z-]+)?|fill|stroke|box-shadow|text-shadow|outline(?:-color)?|caret-color|accent-color|--[\w-]+)$/;

const at = (node, message, confidence = 'certain') => ({ index: node.index, message, confidence });

const motionDeclarations = (css) =>
  css.decls.filter((declaration) => /^(?:-webkit-)?(?:transition|animation)$/.test(declaration.prop));

function transitionItems(declaration) {
  if (!/^(?:-webkit-)?transition$/.test(declaration.prop)) return [];
  return splitTop(declaration.value, ',').map((item) => {
    const parts = tokens(item);
    const times = parts.map(parseTimeMs).filter((time) => time !== null);
    const property = parts.find((part) => parseTimeMs(part) === null && !EASING_TOKEN.test(part));
    return { property: property ? property.toLowerCase() : 'all', durationMs: times[0] ?? 0, text: item, bare: !property };
  });
}

function transitionedProperties(declaration) {
  if (/^(?:-webkit-)?transition$/.test(declaration.prop)) {
    return transitionItems(declaration).filter((item) => item.text.toLowerCase() !== 'none').map((item) => item.property);
  }
  if (declaration.prop === 'transition-property') return splitTop(declaration.value, ',').map((name) => name.toLowerCase());
  return [];
}

function pushUnique(list, value) {
  if (!list.includes(value)) list.push(value);
}

export function transitionAll({ css }) {
  return css.decls
    .filter((declaration) => /^(?:-webkit-)?transition(?:-property)?$/.test(declaration.prop))
    .filter((declaration) => /(?<![\w-])all(?![\w-])/i.test(declaration.value) || (declaration.prop === 'transition' && transitionItems(declaration).some((item) => item.bare && item.text.toLowerCase() !== 'none')))
    .map((declaration) => at(declaration, 'Transition animates every property including layout, so list the exact properties instead of using all.'));
}

export function layoutMotion({ css }) {
  const findings = [];
  for (const declaration of css.decls) {
    const layoutHits = [];
    for (const property of transitionedProperties(declaration)) {
      if (LAYOUT_PROPERTY.test(property)) pushUnique(layoutHits, property);
    }
    if (layoutHits.length) {
      findings.push(at(declaration, `Transition animates ${layoutHits.join(', ')}, which reflows layout every frame; animate transform or opacity.`));
    } else if (isInsideKeyframes(declaration.block) && LAYOUT_PROPERTY.test(declaration.prop)) {
      findings.push(at(declaration, `Keyframes animate ${declaration.prop}, which reflows layout every frame; animate transform or opacity.`));
    }
  }
  return findings;
}

export function shadowTransition({ css }) {
  return css.decls
    .filter((declaration) => transitionedProperties(declaration).includes('box-shadow'))
    .map((declaration) => at(declaration, 'Transitioning box-shadow repaints a large area on hover; fade a pseudo-element or use opacity instead.', 'likely'));
}

export function easeInMotion({ css }) {
  const findings = [];
  for (const declaration of motionDeclarations(css).concat(css.decls.filter((item) => /^(?:transition|animation)-timing-function$/.test(item.prop)))) {
    if (!EASE_IN.test(declaration.value)) continue;
    const isTransition = declaration.prop.includes('transition');
    const interactive = /:(?:hover|focus|focus-visible|active)/.test(declaration.block.prelude);
    const subject = isTransition ? 'transition' : 'animation';
    findings.push(at(declaration, `ease-in accelerates into place and feels sluggish on a ${subject}; use an ease-out curve.`, interactive ? 'certain' : 'likely'));
  }
  return findings;
}

function smallestScale(value) {
  const numbers = [];
  for (const match of value.matchAll(/scale(?:3d|X|Y)?\(([^)]*)\)|^\s*([\d.\s]+)$/gi)) {
    for (const part of (match[1] ?? match[2]).split(/[\s,]+/).filter(Boolean)) {
      const number = part.endsWith('%') ? parseFloat(part) / 100 : parseFloat(part);
      if (!Number.isNaN(number)) numbers.push(number);
    }
  }
  return numbers.length ? Math.min(...numbers) : null;
}

export function entranceScale({ css }) {
  return css.decls
    .filter((declaration) => (declaration.prop === 'transform' || declaration.prop === 'scale') && isInsideKeyframes(declaration.block))
    .filter((declaration) => splitTop(declaration.block.prelude, ',').some((frame) => /^(?:from|0%)$/i.test(frame)))
    .filter((declaration) => {
      const scale = smallestScale(declaration.value);
      return scale !== null && scale < MIN_ENTRANCE_SCALE;
    })
    .map((declaration) => at(declaration, 'Entrance starts from a scale below 0.95, so the element grows from almost nothing; start at 0.95 or more with opacity 0.', 'likely'));
}

export function longTransition({ css }) {
  const findings = [];
  for (const declaration of css.decls) {
    if (/^(?:-webkit-)?transition$/.test(declaration.prop)) {
      const slow = transitionItems(declaration).find((item) => item.durationMs > MAX_TRANSITION_MS);
      if (slow) findings.push(at(declaration, `Transition lasts ${slow.durationMs} ms; keep transitions to ${MAX_TRANSITION_MS} ms or less.`));
    } else if (declaration.prop === 'transition-duration') {
      const slow = splitTop(declaration.value, ',').map(parseTimeMs).find((time) => time !== null && time > MAX_TRANSITION_MS);
      if (slow) findings.push(at(declaration, `Transition lasts ${slow} ms; keep transitions to ${MAX_TRANSITION_MS} ms or less.`));
    }
  }
  return findings;
}

export function missingReducedMotion({ css, text }) {
  const keyframes = css.blocks.find((block) => /^@(?:-[a-z]+-)?keyframes\b/i.test(block.prelude));
  const active = motionDeclarations(css).find((declaration) => !/^(?:none|0s|0ms)$/i.test(declaration.value.trim()));
  const first = [keyframes, active].filter(Boolean).sort((left, right) => left.index - right.index)[0];
  if (!first || /prefers-reduced-motion/i.test(text)) return [];
  return [at(first, 'Motion is defined but nothing in this file handles prefers-reduced-motion.', 'likely')];
}

const isOutlineRemoval = (declaration) =>
  (declaration.prop === 'outline' && /^(?:none|0|0px)$/i.test(declaration.value)) ||
  (declaration.prop === 'outline-style' && /^none$/i.test(declaration.value)) ||
  (declaration.prop === 'outline-width' && /^0(?:px)?$/i.test(declaration.value));

const focusBase = (selector) => selector.replace(/:focus-visible|:focus-within|:focus/gi, '').replace(/\s+/g, '').toLowerCase();

const providesIndicator = (block) =>
  block.decls.some((declaration) => !isOutlineRemoval(declaration) && /^(?:outline(?:-[a-z]+)?|box-shadow|border(?:-[a-z-]+)?|background(?:-color)?|text-decoration(?:-[a-z]+)?)$/.test(declaration.prop) && isLiveValue(declaration));

const isLiveValue = (declaration) => !/^(?:none|0)$/i.test(declaration.value);

export function outlineRemoved({ css }) {
  const replacements = css.blocks
    .filter((block) => /:focus-visible/i.test(block.prelude) && providesIndicator(block))
    .flatMap((block) => splitTop(block.prelude, ',').map((part) => ({ block, base: focusBase(part) })));
  const anyFocusVisible = css.blocks.some((block) => /:focus-visible/i.test(block.prelude));
  const findings = [];
  for (const declaration of css.decls.filter(isOutlineRemoval)) {
    const block = declaration.block;
    if (/:not\(\s*:focus-visible\s*\)|tabindex\s*=\s*["']?-1/i.test(block.prelude)) continue;
    const ownReplacement = block.decls.some((other) => /^(?:outline(?:-[a-z]+)?|box-shadow)$/.test(other.prop) && !isOutlineRemoval(other) && isLiveValue(other));
    const siblingBases = new Set(replacements.filter((entry) => entry.block !== block).map((entry) => entry.base));
    const siblingReplacement = splitTop(block.prelude, ',').every((part) => siblingBases.has(focusBase(part)));
    if (ownReplacement || siblingReplacement) continue;
    findings.push(at(declaration, 'Outline is removed with no focus-visible replacement, so keyboard users lose their place.', anyFocusVisible ? 'likely' : 'certain'));
  }
  return findings;
}

export function gradientText({ css }) {
  const findings = [];
  for (const block of css.blocks) {
    const clip = lastDeclaration(block, 'background-clip', '-webkit-background-clip');
    const hasClipText = block.decls.some((declaration) => /^(?:-webkit-)?background-clip$/.test(declaration.prop) && /(?<![\w-])text(?![\w-])/i.test(declaration.value));
    const hasGradient = block.decls.some((declaration) => /^background(?:-image)?$/.test(declaration.prop) && /gradient\(/i.test(declaration.value));
    if (clip && hasClipText && hasGradient) findings.push(at(clip, 'Gradient clipped to text fails contrast at its light end and disappears in forced-colors mode.'));
  }
  return findings;
}

const SIDE_PAIRS = { 'border-left': 'border-right', 'border-right': 'border-left', 'border-inline-start': 'border-inline-end', 'border-inline-end': 'border-inline-start' };

function borderWidthPx(value) {
  for (const token of tokens(value)) {
    const length = parseLengthPx(token);
    if (length) return length.px;
    if (token.toLowerCase() === 'thin') return 1;
    if (token.toLowerCase() === 'medium') return 3;
    if (token.toLowerCase() === 'thick') return 5;
  }
  return null;
}

export function accentStripe({ css }) {
  return css.decls
    .filter((declaration) => Object.hasOwn(SIDE_PAIRS, declaration.prop))
    .filter((declaration) => !/(?<![\w-])(?:none|transparent|hidden)(?![\w-])/i.test(declaration.value))
    .filter((declaration) => !declaration.block.decls.some((other) => other.prop === SIDE_PAIRS[declaration.prop]))
    .filter((declaration) => (borderWidthPx(declaration.value) ?? 0) > MAX_ACCENT_BORDER_PX)
    .map((declaration) => at(declaration, `One-sided ${declaration.prop} wider than ${MAX_ACCENT_BORDER_PX}px is a decorative stripe that carries no state.`));
}

function shadowLayers(declaration) {
  if (declaration.prop === 'box-shadow') return splitTop(declaration.value, ',');
  if (/^(?:-webkit-)?filter$/.test(declaration.prop)) {
    return [...declaration.value.matchAll(/drop-shadow\(((?:[^()]|\([^()]*\))*)\)/gi)].map((match) => match[1]);
  }
  return [];
}

export function glowShadow({ css }) {
  const findings = [];
  for (const declaration of css.decls) {
    for (const layer of shadowLayers(declaration)) {
      const parts = tokens(layer);
      const lengths = parts.filter((part) => /^-?\d*\.?\d+(?:px|rem|em)?$/i.test(part)).map(parseLengthPx);
      const color = parts.map(parseColor).find(Boolean);
      const blur = lengths[2]?.px ?? 0;
      if (color && color.a > 0.05 && chroma(color) >= GLOW_MIN_CHROMA && blur > MAX_GLOW_BLUR_PX) {
        findings.push(at(declaration, `Colored shadow with ${blur}px blur is a glow effect; use a neutral, tighter shadow.`));
        break;
      }
    }
  }
  return findings;
}

export function backdropFilter({ css }) {
  return css.blocks.flatMap((block) => {
    const declaration = block.decls.find((item) => item.prop === 'backdrop-filter') ?? block.decls.find((item) => item.prop === '-webkit-backdrop-filter');
    return declaration ? [at(declaration, 'backdrop-filter is costly to render and often decorative; confirm it earns its place.', 'likely')] : [];
  });
}

export function hoverOutsideMedia({ css }) {
  return css.blocks
    .filter((block) => /:hover/i.test(block.prelude.replace(/:not\([^)]*\)/gi, '')))
    .filter((block) => !block.prelude.startsWith('@'))
    .filter((block) => !isInsideKeyframes(block))
    .filter((block) => !ancestors(block).some((parent) => HOVER_MEDIA.test(parent.prelude)))
    .map((block) => at(block, 'Hover style applies on touch devices where it sticks after a tap; wrap it in @media (hover: hover).', 'likely'));
}

function fontSizeOf(declaration) {
  if (declaration.prop === 'font-size') return parseLengthPx(declaration.value.trim());
  if (declaration.prop === 'font') {
    const match = /(?:^|\s)(\d*\.?\d+(?:px|rem|em))(?=\s*\/|\s+[^\s])/i.exec(declaration.value);
    return match ? parseLengthPx(match[1]) : null;
  }
  return null;
}

export function tinyFont({ css }) {
  return css.decls.flatMap((declaration) => {
    const size = fontSizeOf(declaration);
    if (!size || size.px >= MIN_TEXT_PX) return [];
    return [at(declaration, `Font size ${size.px}px is below the ${MIN_TEXT_PX}px minimum.`, size.relativeToParent ? 'likely' : 'certain')];
  });
}

export function inputFontSize({ css }) {
  return css.decls.flatMap((declaration) => {
    const size = fontSizeOf(declaration);
    if (!size || size.px >= MIN_INPUT_TEXT_PX || size.px < MIN_TEXT_PX) return [];
    if (!INPUT_ELEMENT.test(declaration.block.prelude)) return [];
    return [at(declaration, `Form control font size ${size.px}px is below ${MIN_INPUT_TEXT_PX}px, which makes phone browsers zoom the page on focus.`, size.relativeToParent ? 'likely' : 'certain')];
  });
}

export function fontDisplayBlock({ css }) {
  return css.decls
    .filter((declaration) => declaration.prop === 'font-display' && /^block$/i.test(declaration.value))
    .map((declaration) => at(declaration, 'font-display: block hides text until the font loads; use swap or optional.'));
}

export function highZIndex({ css }) {
  return css.decls
    .filter((declaration) => declaration.prop === 'z-index' && /^\d+$/.test(declaration.value) && parseInt(declaration.value, 10) >= MAX_Z_INDEX)
    .map((declaration) => at(declaration, `z-index ${declaration.value} is an arms-race value; use a named layer scale.`));
}

function backgroundColorOf(block) {
  const declaration = lastDeclaration(block, 'background', 'background-color');
  if (!declaration) return null;
  if (/gradient\(|url\(|var\(/i.test(declaration.value)) return null;
  return tokens(declaration.value).map(parseColor).find(Boolean) ?? null;
}

function isLargeText(block) {
  const size = fontSizeOf(lastDeclaration(block, 'font-size') ?? { prop: '', value: '' });
  if (!size) return false;
  const weight = lastDeclaration(block, 'font-weight')?.value ?? '';
  const bold = /^bold(?:er)?$/i.test(weight) || parseInt(weight, 10) >= BOLD_WEIGHT;
  return size.px >= LARGE_TEXT_PX || (bold && size.px >= LARGE_BOLD_TEXT_PX);
}

export function contrastPairs({ css }) {
  const findings = [];
  for (const block of css.blocks) {
    if (/:disabled|\[disabled\]|::placeholder/i.test(block.prelude)) continue;
    const foregroundDeclaration = lastDeclaration(block, 'color');
    if (!foregroundDeclaration) continue;
    const foreground = parseColor(foregroundDeclaration.value);
    const background = backgroundColorOf(block);
    if (!foreground || !background || foreground.a === 0) continue;
    const required = isLargeText(block) ? AA_LARGE_RATIO : AA_TEXT_RATIO;
    const ratio = contrastRatio(foreground, background);
    if (ratio < required) {
      findings.push(at(foregroundDeclaration, `Text and background in this rule give ${ratio.toFixed(2)}:1, below the ${required}:1 minimum.`, 'likely'));
    }
  }
  return findings;
}

function rawColorsIn(value) {
  const withoutUrls = value.replace(/url\([^)]*\)/gi, '');
  if (RAW_HEX.test(withoutUrls)) return true;
  return [...withoutUrls.matchAll(RAW_FUNCTION)].some((match) => !/var\(/i.test(match[1]));
}

export function rawColor({ css }) {
  const usesColorTokens = css.decls.some(
    (declaration) =>
      (declaration.prop.startsWith('--') && COLOR_LITERAL_START.test(declaration.value)) ||
      (COLOR_PROPERTIES.test(declaration.prop) && !declaration.prop.startsWith('--') && /var\(\s*--/.test(declaration.value)),
  );
  if (!usesColorTokens) return [];
  return css.decls
    .filter((declaration) => !/^(?:--|\$|@)/.test(declaration.prop))
    .filter((declaration) => rawColorsIn(declaration.value))
    .map((declaration) => at(declaration, 'Raw color literal in a file that already uses color tokens; reference a token so the palette stays in one place.', 'likely'));
}
