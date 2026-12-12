// Exports Kachi 交易街 as a standalone static package under exports/kachi-investor/.
// `npm run build`. Which files ship is decided by harness/kits/schemas/package-layout.json
// alone: bodyPatterns (plus the project style paths) is the whitelist, processPatterns
// prunes working copies. Nothing here names a file, so a new NOTICE or run-card.md ships
// on its own and a game/tools/ folder stays out.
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
console.log(`Standalone game exported to ${target} (${copied} files)`);
await portable(target);
