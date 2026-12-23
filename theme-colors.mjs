/**
 * Light theme for a codebase whose brand colors are written straight into class
 * names (bg-[#022c22]/60, text-[#ecfdf5]…).
 *
 * Runs after Tailwind. Every utility color becomes a CSS variable that falls back
 * to the original color, so the dark theme is unchanged, and `.light` fills the
 * variables with a readable counterpart for the job the color does:
 *   t = text   b = background   l = line (border, ring, outline)
 *
 * An element with a solid dark or strong color (a red button, a green gradient)
 * keeps it in light mode, and everything inside goes back to the dark palette.
 * Put the class `dark` on any section that should always stay dark.
 */
import postcss from 'postcss';

const INK = [2, 44, 34];
const WHITE = [255, 255, 255];
const PAGE = [226, 238, 231]; // a little darker than any light surface text sits on

// Dark surfaces and their light counterparts.
const SURFACES = {
  '022c22': WHITE, '011a12': [244, 249, 246], '064e3b': [207, 230, 219], '065f46': [207, 230, 219], '0a1628': [236, 243, 249],
  '020617': [241, 246, 243], '0f172a': WHITE, '1e293b': [226, 236, 231], // slate, Admin Dashboard
};

const lum = (c) => {
  const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const hex = (c) => c.map((v) => v.toString(16).padStart(2, '0')).join('');
const same = (a, b) => hex(a) === hex(b);
const isNeutral = (c) => Math.max(...c) - Math.min(...c) < 60;
const darken = (c, target) => {
  let out = c;
  for (let k = 1; k > 0 && contrast(out, PAGE) < target; k -= 0.02) out = c.map((v) => Math.round(v * k));
  return out;
};

function lightColor(role, c, solid) {
  if (role === 't') {
    if (contrast(c, PAGE) >= 5.2) return c;
    return isNeutral(c) && lum(c) > 0.55 ? INK : darken(c, 5.6);
  }
  if (role === 'b') {
    if (SURFACES[hex(c)]) return SURFACES[hex(c)];
    // A see-through dark tint becomes a pale tint of the same color. Black stays: it dims the page behind a dialog.
    if (!solid && !same(c, [0, 0, 0]) && contrast(c, WHITE) > 7) return c.map((v) => Math.round(v * 0.16 + 255 * 0.84));
    return same(c, WHITE) && !solid ? INK : c; // bg-white/10 lightens a dark surface, so it must darken a light one
  }
  if (lum(c) > 0.75 && !solid) return INK;
  return same(c, [201, 168, 76]) || same(c, [232, 197, 96]) ? [138, 106, 32] : c;
}

const ROLE = (prop) =>
  prop === 'color' || prop === 'fill' || prop === 'stroke' ? 't'
    : prop === 'background-color' || prop.startsWith('--tw-gradient-') || prop === '--tw-ring-offset-color' ? 'b'
      : /^(border(-\w+)*-color|outline-color|--tw-ring-color)$/.test(prop) ? 'l' : null;

// rgb(2 44 34 / 0.6) · rgb(2 44 34 / var(--tw-bg-opacity, 1)) · rgba(2,44,34,0.6) · #022c22
const COLOR = /rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[/,]\s*((?:var\([^)]*\)|[\d.%]+))\s*)?\)|#([0-9a-fA-F]{6})\b/g;

export default function themeColors() {
  return {
    postcssPlugin: 'bird-theme-colors',
    Once(root) {
      const vars = new Map();
      const darkIslands = [];
      root.walkDecls((decl) => {
        const role = ROLE(decl.prop);
        if (!role || !decl.parent?.selector || /^(:root|\.dark|\.light)/.test(decl.parent.selector)) return;
        const gradient = decl.prop.startsWith('--tw-gradient-');
        decl.value = decl.value.replace(COLOR, (whole, r, g, b, alpha, hx) => {
          const c = hx ? [0, 2, 4].map((i) => parseInt(hx.slice(i, i + 2), 16)) : [+r, +g, +b];
          const a = alpha ?? '1';
          const solid = a.startsWith('var(') || a === '1';
          const strong = role === 'b' && solid && contrast(c, WHITE) >= 2.9 && (gradient || !SURFACES[hex(c)]);
          if (strong) {
            if (decl.prop !== '--tw-gradient-to' && !darkIslands.includes(decl.parent)) darkIslands.push(decl.parent);
            return whole;
          }
          if (gradient && a === '0') return whole;
          const light = lightColor(role, c, solid);
          if (same(light, c) && role !== 't') return whole;
          const name = `--${role}${role === 'b' && same(c, WHITE) ? 'x' : ''}-${hex(c)}`;
          vars.set(name, light);
          const value = role === 't' && !solid ? `max(${a}, var(--t-min, 0))` : a;
          return `rgb(var(${name}, ${c.join(' ')}) / ${value})`;
        });
      });
      if (!vars.size) return;
      const css = (decls) => decls.join(';');
      const reset = css([...[...vars.keys()].map((n) => `${n}:initial`), '--t-min:initial', '--ink-mix:initial']);
      // Same media queries and variants as the rule that paints the strong color.
      for (const rule of darkIslands) rule.append({ prop: '--island', value: '1' });
      const add = (text) => root.append(postcss.parse(text, { from: root.source?.input?.file }));
      add(`.light{${css([...vars].map(([n, c]) => `${n}:${c.join(' ')}`))};--t-min:0.8;--ink-mix:62%}`);
      add(`.light .dark{${reset};color:rgb(236 253 245)}`);
      for (const rule of darkIslands) {
        rule.walkDecls('--island', (d) => { d.remove(); });
        const island = rule.clone({ nodes: [] });
        island.selectors = rule.selectors.map((s) => `:where(.light) ${s}`);
        island.append(reset);
        rule.after(island);
        const text = rule.clone({ nodes: [] });
        text.selectors = rule.selectors.map((s) => `:where(.light ${s.replace(/::[\w-]+/g, '')})`);
        text.append({ prop: 'color', value: 'rgb(236 253 245)' });
        rule.after(text);
      }
    },
  };
}
themeColors.postcss = true;
