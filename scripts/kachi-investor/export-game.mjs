import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { publish, recover } from './publication.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const workspace = path.resolve(here, '../..');
const source = path.join(workspace, 'games/kachi-investor');
const output = path.join('exports', path.basename(source));
const target = path.join(workspace, output);
const parent = path.dirname(target);

function validateTarget() {
  const config = JSON.parse(fs.readFileSync(path.join(workspace, 'vercel.json'), 'utf8'));
  const { web } = config.services;
  if (web.root !== '.' || web.outputDirectory !== output.split(path.sep).join('/') ||
      web.buildCommand !== 'npm run build' || web.installCommand !== 'npm ci' ||
      !config.rewrites.some(rule => rule.source === '/(.*)' && rule.destination.service === 'web')) {
    throw new Error('Deployment must serve the validated game export');
  }
}

function copyRelease(stage) {
  const schema = path.join(workspace, 'harness/kits/schemas/package-layout.json');
  const layout = JSON.parse(fs.readFileSync(schema, 'utf8'));
  const shipped = [...layout.bodyPatterns, ...Object.values(layout.projectStylePaths || {})].map(pattern => new RegExp(pattern));
  const excluded = layout.processPatterns.map(pattern => new RegExp(pattern));
  let copied = 0;
  function walk(relative = '') {
    const from = path.join(source, relative);
    if (!fs.lstatSync(from).isDirectory()) throw new Error('Unsafe source directory');
    for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
      const rel = relative ? `${relative}/${entry.name}` : entry.name;
      if (excluded.some(pattern => pattern.test(rel))) continue;
      if (entry.isSymbolicLink()) throw new Error('Symbolic link in game source: ' + rel);
      if (entry.isDirectory()) {
        walk(rel);
        continue;
      }
      if (!shipped.some(pattern => pattern.test(rel))) continue;
      if (!entry.isFile()) throw new Error('Unexpected source entry: ' + rel);
      const to = path.join(stage, rel);
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(path.join(source, rel), to);
      copied++;
    }
  }
  walk();
  return copied;
}

fs.mkdirSync(parent, { recursive: true });
if (!fs.lstatSync(parent).isDirectory()) throw new Error('Unsafe export directory');
if (process.argv.length === 3 && process.argv[2] === '--recover') {
  console.log(recover(target));
} else {
  if (process.argv.length !== 2) throw new Error('Unsupported export operation');
  validateTarget();
  const { portable } = await import('./portable.mjs');
  let copied;
  await publish(target, async candidate => {
    copied = copyRelease(candidate);
    await portable(candidate);
  });
  console.log('Static and offline games exported to ' + target + ' (' + copied + ' files)');
}
