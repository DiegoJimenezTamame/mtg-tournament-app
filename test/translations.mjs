// Checks that every text the app can show has a translation: node test/translations.mjs [--list]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';
import traverseModule from '@babel/traverse';

const traverse = traverseModule.default || traverseModule;
const here = fileURLToPath(new URL('../src/', import.meta.url));
const shared = fileURLToPath(new URL('../shared/', import.meta.url));
const used = new Set();
const seen = new Set();
// Follows the imports from the first file, into Ouphe Collector's files too.
function walk(file) {
  if (seen.has(file)) return;
  seen.add(file);
  const follow = (from) => {
      if (!from || !/^[@~.]/.test(from) || from.startsWith('@/lib/i18n') || /\.(css|webp)$/.test(from) || /^@[^/]/.test(from)) return;
      const stand = { '@/lib/profile': 'profile', '@/lib/deckStore': 'deckStore', '@/lib/translate': 'translate', '@/lib/localStore': 'localStore', '@/lib/scanner': 'scanner', '@/api/base44Client': 'base44Client' }[from];
      const start = stand ? `${here}stand/${stand}` : from === '@/components/mtg/ManaSymbol' ? `${here}components/ManaSymbol` : from.startsWith('@/throws/') ? here + from.slice(2) : from.startsWith('@/') ? shared + from.slice(2) : from.startsWith('~/') ? here + from.slice(2) : path.resolve(path.dirname(file), from);
      const found = ['', '.js', '.jsx'].map((end) => start + end).find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
      if (!found) throw new Error(`${file}: ${from}`);
      walk(found);
  };
  traverse(parse(fs.readFileSync(file, 'utf8'), { sourceType: 'module', plugins: ['jsx'] }), {
    CallExpression({ node }) { if (node.callee.type === 'Import' && node.arguments[0].type === 'StringLiteral') follow(node.arguments[0].value); if (node.callee.name === 't' && node.arguments[0]?.type === 'StringLiteral') used.add(node.arguments[0].value); },
    'ImportDeclaration|ExportNamedDeclaration'({ node }) { follow(node.source?.value); },
  });
}
walk(`${here}main.jsx`);
if (process.argv[2] === '--list') { console.log(JSON.stringify([...used].sort(), null, 1)); process.exit(); }

const holes = (text) => (text.match(/\{\d\}/g) || []).sort().join();
let problems = 0;
const report = (text) => { problems += 1; console.log(text); };
const files = fs.readdirSync(`${here}locales`);
if (files.length !== 10) report(`${files.length} languages`);
for (const file of files) {
  const texts = JSON.parse(fs.readFileSync(`${here}locales/${file}`, 'utf8'));
  for (const text of used) if (!texts[text]) report(`${file}: missing ${JSON.stringify(text)}`); else if (holes(text) !== holes(texts[text])) report(`${file}: check ${JSON.stringify(text)}`);
  for (const text of Object.keys(texts)) if (!used.has(text)) report(`${file}: not used ${JSON.stringify(text)}`);
}
console.log(problems ? `${problems} problems` : `${used.size} texts, all translated`);
process.exit(problems ? 1 : 0);
