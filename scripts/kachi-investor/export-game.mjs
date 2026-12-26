import fs from 'node:fs';
import { portable } from './portable.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const workspace = path.resolve(here, '../..');
const source = path.join(workspace, 'games/kachi-investor');
const config = JSON.parse(fs.readFileSync(path.join(workspace, 'vercel.json'), 'utf8'));
const { web } = config.services;
const output = path.join('exports', path.basename(source));
if (web.root !== '.' || web.outputDirectory !== output.split(path.sep).join('/') ||
    web.buildCommand !== 'npm run build' || web.installCommand !== 'npm ci' ||
    !config.rewrites.some(rule => rule.source === '/(.*)' && rule.destination.service === 'web')) {
  throw new Error('Deployment must serve the validated game export');
}
const target = path.join(workspace, output);
const parent = path.dirname(target);
fs.mkdirSync(parent, { recursive: true });
if (fs.lstatSync(parent).isSymbolicLink()) throw new Error('Unsafe export directory');
const layout = JSON.parse(fs.readFileSync(path.join(workspace, 'harness/kits/schemas/package-layout.json'), 'utf8'));

const shipped = [...layout.bodyPatterns, ...Object.values(layout.projectStylePaths || {})].map((pattern) => new RegExp(pattern));
const process = layout.processPatterns.map((pattern) => new RegExp(pattern));
const ships = (relative) => !process.some((pattern) => pattern.test(relative)) && shipped.some((pattern) => pattern.test(relative));

let copied = 0;
const walk = (stage, relative = '') => {
  const from = path.join(source, relative);
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const rel = relative ? `${relative}/${entry.name}` : entry.name;
    if (process.some((pattern) => pattern.test(rel))) continue;
    if (entry.isDirectory()) {
      walk(stage, rel);
      continue;
    }
    if (!ships(rel)) continue;
    const to = path.join(stage, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(source, rel), to);
    copied += 1;
  }
};

const stage = fs.mkdtempSync(path.join(parent, '.kachi-'));
const candidate = path.join(stage, 'site');
const previous = target + '.previous';
const previousOffline = previous + '.html';
if (fs.existsSync(previous) || fs.existsSync(previousOffline)) {
  fs.rmdirSync(stage);
  throw new Error('Previous export awaits recovery');
}
try {
  fs.mkdirSync(candidate);
  walk(candidate);
  await portable(candidate);
  if (fs.existsSync(target)) fs.renameSync(target, previous);
  try {
    if (fs.existsSync(target + '.html')) fs.renameSync(target + '.html', previousOffline);
    fs.renameSync(candidate, target);
    fs.renameSync(candidate + '.html', target + '.html');
  } catch (error) {
    if (!fs.existsSync(candidate)) fs.renameSync(target, candidate);
    if (fs.existsSync(previous)) fs.renameSync(previous, target);
    if (fs.existsSync(previousOffline)) fs.renameSync(previousOffline, target + '.html');
    throw error;
  }
  fs.rmSync(previous, { recursive: true, force: true });
  fs.rmSync(previousOffline, { force: true });
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
console.log('Static and offline games exported to ' + target + ' (' + copied + ' files)');
