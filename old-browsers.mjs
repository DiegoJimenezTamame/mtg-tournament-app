// Styles for the browsers of older TVs and phones: what they don't know gets a plain line before it.
const SIDES = ['top', 'right', 'bottom', 'left'];
/** 'rgb(1 2 3 / .5)' as 'rgba(1, 2, 3, .5)'. Colours from look.js are one variable with commas in it. */
export function colors(text) {
  let out = ''; let i = 0;
  for (const m of text.matchAll(/\brgba?\(/g)) {
    if (m.index < i) continue;
    let depth = 1; let end = m.index + m[0].length;
    while (depth && end < text.length) { if (text[end] === '(') depth++; if (text[end] === ')') depth--; end++; }
    const inside = text.slice(m.index + m[0].length, end - 1);
    let slash = -1; depth = 0;
    for (let k = 0; k < inside.length; k++) { if (inside[k] === '(') depth++; if (inside[k] === ')') depth--; if (inside[k] === '/' && !depth) slash = k; }
    if (slash > 0) out += `${text.slice(i, m.index)}rgba(${inside.slice(0, slash).trim().replace(/^(\d+) +(\d+) +(\d+)$/, '$1, $2, $3')}, ${inside.slice(slash + 1).trim()})`;
    else out += text.slice(i, end);
    i = end;
  }
  return out + text.slice(i);
}
/** clamp(a, b, c) is b, min(a, b) is a. */
const plain = (value) => value.replace(/\bclamp\(([^(),]+),([^(),]+),([^(),]+)\)/g, (_, a, b) => b.trim()).replace(/\bmin\(([^(),]+),([^(),]+)\)/g, (_, a) => a.trim());

export const oldStyles = () => ({
  postcssPlugin: 'old-browsers',
  OnceExit(root, { Declaration, Rule }) {
    root.walkDecls((d) => {
      if (d.value.includes('rgb')) d.value = colors(d.value);
      const before = (prop, value) => d.before(new Declaration({ prop, value, important: d.important }));
      if (d.prop === 'inset') { const v = d.value.split(/\s+(?![^(]*\))/); SIDES.forEach((s, i) => before(s, v[i] ?? v[i - 2] ?? v[0])); }
      else if (/\b(clamp|min)\(/.test(d.value) && !d.prop.startsWith('--')) { const v = plain(d.value); if (v !== d.value && !/\b(clamp|min)\(/.test(v)) before(d.prop, v); }
    });
    // one unknown selector makes a browser drop the whole rule: the others get a rule of their own
    root.walkRules((r) => {
      if (r.selectors.length < 2 || !/:(where|is|has)\(/.test(r.selector) || r.parent.name === 'keyframes') return;
      const known = r.selectors.filter((x) => !/:(where|is|has)\(/.test(x));
      if (known.length) { const own = r.clone(); own.selectors = known; r.before(own); r.selectors = r.selectors.filter((x) => !known.includes(x)); }
    });
    // gap between things in a row or column: a margin where the browser has no gap (class no-gap, from src/lib/old.js)
    const steps = new Set(); root.walkRules((r) => { const m = /^\.gap-([\d.\\]+)$/.exec(r.selector); if (m) r.walkDecls('gap', (d) => steps.add(`${m[1].replace('\\', '')}|${d.value}`)); });
    for (const step of steps) {
      const [name, size] = step.split('|');
      const add = (flex, child, prop) => { const rule = new Rule({ selector: ['flex', 'inline-flex'].map((f) => `.no-gap [class~="${f}"][class~="gap-${name}"]${flex} > * + *${child}`).join(',') }); rule.append(new Declaration({ prop, value: size })); root.append(rule); };
      add(':not([class*="flex-col"])', ':not([class*="ml-"])', 'margin-left');
      add('[class*="flex-col"]', ':not([class*="mt-"])', 'margin-top');
    }
  },
});
oldStyles.postcss = true;

/** The colours of the look with commas, so that rgba() of every browser takes them. */
export const oldColors = () => ({
  name: 'old-colors', enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('shared/lib/look.js')) return null;
    if (!code.includes(".join(' ')")) throw new Error('look.js: colours are written differently now');
    return { code: code.replace(".join(' ')", ".join(', ')"), map: null };
  },
});
