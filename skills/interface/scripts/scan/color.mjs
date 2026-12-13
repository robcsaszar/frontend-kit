const NAMED_COLORS = {
  black: [0, 0, 0],
  silver: [192, 192, 192],
  gray: [128, 128, 128],
  grey: [128, 128, 128],
  white: [255, 255, 255],
  maroon: [128, 0, 0],
  red: [255, 0, 0],
  purple: [128, 0, 128],
  fuchsia: [255, 0, 255],
  green: [0, 128, 0],
  lime: [0, 255, 0],
  olive: [128, 128, 0],
  yellow: [255, 255, 0],
  navy: [0, 0, 128],
  blue: [0, 0, 255],
  teal: [0, 128, 128],
  aqua: [0, 255, 255],
  orange: [255, 165, 0],
};

export const AA_TEXT_RATIO = 4.5;
export const AA_LARGE_RATIO = 3;

const FUNCTION_PATTERN = /^([a-z]+)\(([\s\S]*)\)$/i;
const NUMBER_PATTERN = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

function parseNumber(token, percentScale) {
  if (token === 'none') return 0;
  if (token.endsWith('%') && NUMBER_PATTERN.test(token.slice(0, -1))) {
    return (parseFloat(token) / 100) * percentScale;
  }
  return NUMBER_PATTERN.test(token) ? parseFloat(token) : Number.NaN;
}

function parseAlpha(token) {
  if (token === undefined) return 1;
  return clamp(parseNumber(token, 1), 0, 1);
}

function parseHue(token) {
  if (token === 'none') return 0;
  const match = /^([+-]?(?:\d+\.?\d*|\.\d+))(deg|turn|rad|grad)?$/i.exec(token);
  if (!match) return Number.NaN;
  const value = parseFloat(match[1]);
  const unit = (match[2] || 'deg').toLowerCase();
  if (unit === 'turn') return value * 360;
  if (unit === 'rad') return (value * 180) / Math.PI;
  if (unit === 'grad') return value * 0.9;
  return value;
}

function parseHex(text) {
  const digits = text.slice(1);
  if (!/^[0-9a-f]+$/i.test(digits)) return null;
  let full = digits;
  if (digits.length === 3 || digits.length === 4) full = [...digits].map((digit) => digit + digit).join('');
  else if (digits.length !== 6 && digits.length !== 8) return null;
  const byte = (offset) => parseInt(full.slice(offset, offset + 2), 16);
  return { r: byte(0), g: byte(2), b: byte(4), a: full.length === 8 ? byte(6) / 255 : 1 };
}

function hslToRgb(hue, saturation, lightness) {
  const wrapped = ((hue % 360) + 360) % 360;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const channel = (offset) => {
    const k = (offset + wrapped / 30) % 12;
    return lightness - (chroma / 2) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [channel(0), channel(8), channel(4)].map((value) => clamp(value, 0, 1) * 255);
}

function encodeSrgb(linear) {
  const clamped = clamp(linear, 0, 1);
  const encoded = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055;
  return clamp(encoded, 0, 1) * 255;
}

function oklchToRgb(lightness, chroma, hue) {
  const radians = (hue * Math.PI) / 180;
  const a = chroma * Math.cos(radians);
  const b = chroma * Math.sin(radians);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    encodeSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    encodeSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    encodeSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

function parseFunction(name, argumentText) {
  const parts = argumentText.trim().split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3 || parts.length > 4) return null;
  const alpha = parseAlpha(parts[3]);
  let channels;
  if (name === 'rgb' || name === 'rgba') {
    channels = parts.slice(0, 3).map((part) => parseNumber(part, 255));
  } else if (name === 'hsl' || name === 'hsla') {
    const hue = parseHue(parts[0]);
    const saturation = parseNumber(parts[1], 1) / (parts[1].endsWith('%') ? 1 : 100);
    const lightness = parseNumber(parts[2], 1) / (parts[2].endsWith('%') ? 1 : 100);
    channels = hslToRgb(hue, clamp(saturation, 0, 1), clamp(lightness, 0, 1));
  } else if (name === 'oklch') {
    const lightness = parseNumber(parts[0], 1);
    const chroma = parseNumber(parts[1], 0.4);
    channels = oklchToRgb(lightness, chroma, parseHue(parts[2]));
  } else {
    return null;
  }
  if (channels.some(Number.isNaN) || Number.isNaN(alpha)) return null;
  const [r, g, b] = channels.map((value) => Math.round(clamp(value, 0, 255)));
  return { r, g, b, a: alpha };
}

export function parseColor(input) {
  if (typeof input !== 'string') return null;
  const text = input.trim().toLowerCase();
  if (text === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  if (text.startsWith('#')) return parseHex(text);
  if (Object.hasOwn(NAMED_COLORS, text)) {
    const [r, g, b] = NAMED_COLORS[text];
    return { r, g, b, a: 1 };
  }
  const match = FUNCTION_PATTERN.exec(text);
  return match ? parseFunction(match[1], match[2]) : null;
}

export function composite(foreground, background) {
  const alpha = foreground.a;
  const mix = (top, bottom) => Math.round(top * alpha + bottom * (1 - alpha));
  return { r: mix(foreground.r, background.r), g: mix(foreground.g, background.g), b: mix(foreground.b, background.b), a: 1 };
}

export function relativeLuminance({ r, g, b }) {
  const linear = (channel) => {
    const unit = channel / 255;
    return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

export function contrastRatio(foreground, background) {
  const opaqueBackground = background.a < 1 ? composite(background, { r: 255, g: 255, b: 255, a: 1 }) : background;
  const visibleForeground = foreground.a < 1 ? composite(foreground, opaqueBackground) : foreground;
  const first = relativeLuminance(visibleForeground);
  const second = relativeLuminance(opaqueBackground);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

export function chroma({ r, g, b }) {
  return (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
}
