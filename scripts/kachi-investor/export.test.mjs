import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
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
  for (const file of [entry, layout, 'vercel.json', 'scripts/kachi-investor/publication.mjs']) {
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

function fixture(t, original = true) {
  const root = mkdtempSync(path.join(tmpdir(), 'kachi-recovery-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const name = 'kachi-investor';
  const folder = path.join(root, 'exports');
  const target = path.join(folder, name);
  const source = path.join(root, 'games', name, 'game');
  const scripts = path.join(root, 'scripts', name);
  mkdirSync(scripts, {recursive:true});
  mkdirSync(source, {recursive:true});
  mkdirSync(folder, {recursive:true});
  for (const file of ['vercel.json', 'harness/kits/schemas/package-layout.json',
    'scripts/kachi-investor/export-game.mjs', 'scripts/kachi-investor/publication.mjs']) {
    if (!existsSync(file)) continue;
    const to = path.join(root, file);
    mkdirSync(path.dirname(to), {recursive:true});
    copyFileSync(file, to);
  }
  writeFileSync(path.join(source, 'index.html'), 'current');
  if (original) {
    mkdirSync(target);
    writeFileSync(path.join(target, 'index.html'), 'old');
    writeFileSync(target + '.html', 'old offline');
  }
  writeFileSync(path.join(scripts, 'portable.mjs'), `
    import fs from 'node:fs';
    export function portable(next) {
      fs.copyFileSync(next + '/game/index.html', next + '/index.html');
      fs.writeFileSync(next + '.html', 'current offline');
    }
  `);
  writeFileSync(path.join(root, 'interrupt.mjs'), `
    import fs from 'node:fs';
    let steps = 0;
    const move = fs.renameSync;
    fs.renameSync = (from,to) => {
      const result = move(from,to);
      if (++steps === +process.env.STEP) process.exit(77);
      return result;
    };
  `);
  const run = (step, ...args) => spawnSync(process.execPath, [
    '--import', './interrupt.mjs', 'scripts/kachi-investor/export-game.mjs', ...args,
  ], {cwd:root, encoding:'utf8', env:{...process.env, STEP:String(step)}});
  const matches = version => {
    if (!version) return assert.deepEqual(readdirSync(folder), []);
    assert.deepEqual(readdirSync(folder).sort(), [name, name+'.html']);
    assert.equal(readFileSync(target + '/index.html', 'utf8'), version);
    assert.equal(readFileSync(target + '.html', 'utf8'), version+' offline');
  };
  return {run, matches, root, source, target, folder};
}

for (const original of [false, true]) {
  const count = original ? 4 : 2;
  for (let step = 1; step <= count; step++) {
    test(`a stopped ${original ? 'replacement' : 'first build'} recovers after move ${step} of ${count}`, t => {
      const {run, matches} = fixture(t, original);
      const stopped = run(step);
      assert.equal(stopped.status, 77, stopped.stderr);
      assert.match(run(0).stderr, /recover:export/);
      const restored = run(0,'--recover');
      assert.equal(restored.status, 0, restored.stderr);
      matches(step === count ? 'current' : original ? 'old' : null);
      assert.equal(run(0,'--recover').status, 0);
      matches(step === count ? 'current' : original ? 'old' : null);
      assert.equal(run(0).status, 0);
      matches('current');
    });
  }
}

test('recovery will not discard an unrecognized edit or redirect through a link', t => {
  const {run, target, folder, root} = fixture(t);
  assert.equal(run(3).status,77);
  const manual = path.join(target,'index.html');
  writeFileSync(manual,'unsaved manual work');
  assert.notEqual(run(0,'--recover').status,0);
  assert.equal(readFileSync(manual,'utf8'),'unsaved manual work');
  writeFileSync(manual,'current');
  const privatePath = path.join(root,'private');
  writeFileSync(privatePath,'preserve');
  symlinkSync(privatePath,target+'.html');
  assert.notEqual(run(0,'--recover').status,0);
  assert.equal(readFileSync(privatePath,'utf8'),'preserve');
  assert.ok(readdirSync(folder).some(file => file.startsWith('.kachi-')));
});

test('a symlink in a shipped path cannot smuggle files into the portable game', t => {
  const {run, source, root, matches} = fixture(t);
  writeFileSync(path.join(root,'private'),'private');
  symlinkSync(path.join(root,'private'),path.join(source,'secret.json'));
  assert.notEqual(run(0).status,0);
  matches('old');
});

test('portable image encoding keeps every visible pixel, dimensions and attribution', async t => {
  const {default:sharp} = await import('sharp');
  const {cpSync} = await import('node:fs');
  const {portable} = await import('./portable.mjs');
  const root = mkdtempSync(path.join(tmpdir(), 'kachi-portable-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const site = path.join(root,'site');
  const game = 'games/kachi-investor';
  cpSync(game + '/game', site + '/game', {recursive:true});
  for (const file of ['ga.json','LICENSE','THIRD_PARTY_NOTICES.md']) copyFileSync(game+'/'+file, site+'/'+file);
  await portable(site);
  const html = readFileSync(site+'.html', 'utf8');
  const images = Array.from(html.matchAll(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/g), match => Buffer.from(match[1], 'base64'));
  assert.equal(images.length, 2);
  const pixels = async data => {
    const {info, data:raw} = await sharp(data).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    for (let i=0; i<raw.length; i+=4) if (!raw[i+3]) raw.writeUInt32LE(0, i);
    return {width:info.width, height:info.height, raw};
  };
  let originalBytes = 0;
  for (const name of ['market-town','owl-broker']) {
    const source = readFileSync(game + '/game/assets/' + name + '.png');
    originalBytes += source.length;
    const expected = await pixels(source);
    const matches = await Promise.all(images.map(async image => {
      const actual = await pixels(image);
      return actual.width === expected.width && actual.height === expected.height && actual.raw.equals(expected.raw);
    }));
    assert.equal(matches.filter(Boolean).length, 1, name);
  }
  assert.ok(images.reduce((sum,buffer)=>sum+buffer.length,0) < originalBytes * 0.8);
  for (const file of ['LICENSE','THIRD_PARTY_NOTICES.md']) assert.ok(html.includes(readFileSync(game+'/'+file,'utf8')));
  assert.equal(/<(?:script|img|source|link|audio|video)\b[^>]*(?:src|href)="(?!data:)/i.test(html), false);
  assert.equal(/url\(["']?https?:/i.test(html), false);
});

test('recovery needs neither build configuration nor game modules, and can be interrupted again', t => {
  const {run, root, matches} = fixture(t);
  assert.equal(run(3).status,77);
  for (const pathName of ['vercel.json','harness','games','scripts/kachi-investor/portable.mjs']) {
    rmSync(path.join(root,pathName), {recursive:true, force:true});
  }
  assert.equal(run(1,'--recover').status,77);
  const restored = run(0,'--recover');
  assert.equal(restored.status,0,restored.stderr);
  matches('old');
});

test('an active publisher owns its own staging area', t => {
  const {run, folder} = fixture(t);
  assert.equal(run(2).status,77);
  const file = path.join(folder,'.kachi-publish.json');
  const plan = JSON.parse(readFileSync(file,'utf8'));
  writeFileSync(file,JSON.stringify({...plan,pid:process.pid}));
  assert.match(run(0,'--recover').stderr,/still running/);
  assert.ok(existsSync(file));
  writeFileSync(file,JSON.stringify(plan));
  assert.equal(run(0,'--recover').status,0);
});
