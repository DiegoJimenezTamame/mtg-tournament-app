// node test/names.mjs: finds names that are used but come from nowhere, which the build doesn't notice.
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '@babel/parser';
import traverseModule from '@babel/traverse';
const traverse = traverseModule.default || traverseModule;
const known = new Set(['window', 'document', 'navigator', 'localStorage', 'console', 'fetch', 'URL', 'URLSearchParams', 'Blob', 'File', 'FileReader', 'Image', 'AbortSignal', 'crypto', 'location', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Notification', 'ResizeObserver', 'KeyboardEvent', 'CustomEvent', 'Event', 'Intl', 'createImageBitmap', 'getComputedStyle', 'matchMedia', 'devicePixelRatio', 'innerWidth', 'innerHeight', '__VERSION__', '__BUILD__', 'Path2D', 'HTMLElement', 'history', 'addEventListener', 'MutationObserver', 'IntersectionObserver', 'btoa', 'atob', 'TextEncoder', 'TextDecoder', ...Object.getOwnPropertyNames(globalThis)]);
let bad = 0;
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(path.join(dir, f.name)) : /\.jsx?$/.test(f.name) ? [path.join(dir, f.name)] : []));
for (const file of files(new URL('../src', import.meta.url).pathname)) {
  traverse(parse(fs.readFileSync(file, 'utf8'), { sourceType: 'module', plugins: ['jsx'] }), {
    Program(p) { Object.keys(p.scope.globals).filter((n) => !known.has(n)).forEach((n) => { bad += 1; console.log(`${file}: ${n} is not defined`); }); },
    JSXOpeningElement(p) { const n = p.node.name.name || p.node.name.object?.name; if (n && /^[A-Z]/.test(n) && !p.scope.hasBinding(n)) { bad += 1; console.log(`${file}: <${n}> is not defined`); } },
  });
}
console.log(bad ? `${bad} names missing` : 'names good'); process.exit(bad ? 1 : 0);
