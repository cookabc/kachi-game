// Exports Kachi 交易街 as a standalone static package under exports/kachi-investor/.
// The package layout selects the source files. portable() generates the
// static entry point and the offline edition from that same selection.
import fs from 'node:fs';
import { portable } from './portable.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const workspace = path.resolve(here, '../..');
const source = path.join(workspace, 'games/kachi-investor');
const target = path.join(workspace, 'exports/kachi-investor');
const layout = JSON.parse(fs.readFileSync(path.join(workspace, 'harness/kits/schemas/package-layout.json'), 'utf8'));

const shipped = [...layout.bodyPatterns, ...Object.values(layout.projectStylePaths || {})].map((pattern) => new RegExp(pattern));
const process = layout.processPatterns.map((pattern) => new RegExp(pattern));
const ships = (relative) => !process.some((pattern) => pattern.test(relative)) && shipped.some((pattern) => pattern.test(relative));

let copied = 0;
const walk = (relative = '') => {
  const from = path.join(source, relative);
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const rel = relative ? `${relative}/${entry.name}` : entry.name;
    if (process.some((pattern) => pattern.test(rel))) continue;
    if (entry.isDirectory()) {
      walk(rel);
      continue;
    }
    if (!ships(rel)) continue;
    const to = path.join(target, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(source, rel), to);
    copied += 1;
  }
};

fs.rmSync(target, { recursive: true, force: true });
fs.mkdirSync(target, { recursive: true });
walk();
await portable(target);
console.log(`Static game exported to ${target} (${copied} source files and bundled index.html)`);
