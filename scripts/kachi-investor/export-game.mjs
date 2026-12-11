// Exports Kachi 交易街 as a standalone static package under exports/kachi-investor/.
// `npm run build`. The copy follows harness/kits/schemas/package-layout.json, so the
// exported folder holds the same files the platform ships and nothing else.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const workspace = path.resolve(here, '../..');
const source = path.join(workspace, 'games/kachi-investor');
const target = path.join(workspace, 'exports/kachi-investor');
const layout = JSON.parse(fs.readFileSync(path.join(workspace, 'harness/kits/schemas/package-layout.json'), 'utf8'));
const shipped = [...layout.bodyPatterns, ...Object.values(layout.projectStylePaths)]
  .map((pattern) => new RegExp(pattern));

fs.mkdirSync(target, { recursive: true });
for (const file of ['ga.json', 'requirements.json', 'RUN.md', 'env-card.md', 'LICENSE', 'THIRD_PARTY_NOTICES.md']) {
  fs.copyFileSync(path.join(source, file), path.join(target, file));
}
for (const dir of ['game', 'agents', 'design']) {
  const dest = path.join(target, dir);
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  const walk = (relative = '') => {
    for (const entry of fs.readdirSync(path.join(source, dir, relative), { withFileTypes: true })) {
      const rel = path.join(relative, entry.name);
      const from = path.join(source, dir, rel);
      const to = path.join(dest, rel);
      const name = `${dir}/${rel}`.split(path.sep).join('/');
      // bodyPatterns is a whitelist: keep only paths the platform ships.
      if (!entry.isDirectory() && !shipped.some((pattern) => pattern.test(name))) continue;
      if (entry.isDirectory()) {
        fs.mkdirSync(to, { recursive: true });
        walk(rel);
      } else {
        fs.copyFileSync(from, to);
      }
    }
  };
  walk();
}
console.log(`Standalone game exported to ${target}`);
