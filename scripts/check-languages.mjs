// Every text shown through tr() needs an entry in each file of src/locales, with the same {parts}.
// Run: npm run check:languages
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
  d.isDirectory() ? files(join(dir, d.name)) : /\.tsx?$/.test(d.name) ? [join(dir, d.name)] : []);
const used = new Set();
for (const f of files('src')) {
  for (const m of readFileSync(f, 'utf8').matchAll(/\btr\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g)) used.add((m[1] ?? m[2]).replace(/\\(.)/g, '$1'));
}
const parts = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
let bad = 0;
for (const name of readdirSync('src/locales')) {
  const texts = JSON.parse(readFileSync(join('src/locales', name), 'utf8'));
  for (const u of used) if (!(u in texts)) { bad++; console.error(`${name}: missing "${u}"`); }
  for (const [from, to] of Object.entries(texts)) {
    if (!to.trim() || parts(from) !== parts(to)) { bad++; console.error(`${name}: empty, or other {parts} than the English: "${from}"`); }
  }
  console.log(`${name}: ${Object.keys(texts).length} texts`);
}
process.exit(bad ? 1 : 0);
