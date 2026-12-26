import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('a missing offline bundle or incompatible deployment never replaces a working export', t => {
  const root = mkdtempSync(path.join(tmpdir(), 'kachi-export-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const project = 'games/kachi-investor';
  const entry = 'scripts/kachi-investor/export-game.mjs';
  const layout = 'harness/kits/schemas/package-layout.json';
  const deploy = JSON.parse(readFileSync('vercel.json', 'utf8'));
  const target = deploy.services.web.outputDirectory;
  const write = (name, content) => {
    const file = path.join(root, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
  };
  for (const file of [entry, layout, 'vercel.json']) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    copyFileSync(file, path.join(root, file));
  }
  write(project + '/game/index.html', 'game');
  write(target + '/index.html', 'previous');
  write(target + '.html', 'previous offline');
  const shim = 'scripts/kachi-investor/portable.mjs';
  const run = () => spawnSync(process.execPath, [entry], { cwd: root, encoding: 'utf8' });
  const intact = () => {
    assert.equal(readFileSync(path.join(root, target, 'index.html'), 'utf8'), 'previous');
    assert.equal(readFileSync(path.join(root, target + '.html'), 'utf8'), 'previous offline');
  };
  write(shim, 'export function portable() { throw Error("bundle failed"); }');
  assert.match(run().stderr, /bundle failed/);
  intact();
  write(shim, 'export function portable() {}');
  assert.match(run().stderr, /ENOENT/);
  intact();
  deploy.services.web.outputDirectory = project;
  write('vercel.json', JSON.stringify(deploy));
  assert.match(run().stderr, /Deployment must serve/);
  intact();
  assert.equal(readFileSync(path.join(root, project, 'game/index.html'), 'utf8'), 'game');
});
