import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const stat = file => fs.lstatSync(file, { throwIfNoEntry: false });
const marker = target => path.join(path.dirname(target), '.kachi-publish.json');
const unfinished = 'Previous export awaits recovery. Run npm run recover:export';
const unsafe = 'Unrecognized export state. No files will be replaced.';

function fingerprint(file) {
  const info = stat(file);
  if (!info) return null;
  const hash = createHash('sha256');
  if (info.isFile()) return hash.update('file:').update(fs.readFileSync(file)).digest('hex');
  if (!info.isDirectory()) throw new Error(unsafe);
  for (const entry of fs.readdirSync(file).sort()) {
    hash.update(JSON.stringify([entry, fingerprint(path.join(file, entry))]));
  }
  return hash.digest('hex');
}

function layout(target, stage) {
  const next = path.join(stage, 'site');
  const prior = path.join(stage, 'prior');
  return [target, target + '.html', next, next + '.html', prior, prior + '.html'];
}

function moves(before) {
  return [[0,4], [1,5], [2,0], [3,1]].filter(([from]) => before[from]);
}

function position(before, operations, files) {
  const actual = files.map(fingerprint);
  const expected = [...before];
  for (let i = 0; i <= operations.length; i++) {
    if (actual.every((value, index) => expected[index] === value)) return i;
    if (i < operations.length) {
      const [from, to] = operations[i];
      expected[to] = expected[from];
      expected[from] = null;
    }
  }
  throw new Error(unsafe);
}

function move(files, from, to) {
  if (stat(files[to])) throw new Error(unsafe);
  fs.renameSync(files[from], files[to]);
}

function removeJournal(target, stage) {
  fs.unlinkSync(marker(target));
  fs.rmSync(stage, {recursive:true, force:true});
}

function legacyBackup(target) {
  if (stat(target + '.previous') || stat(target + '.previous.html')) {
    throw new Error('Untracked previous export. Preserved for manual recovery.');
  }
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    if (error.code === 'ESRCH') return false;
    throw error;
  }
}

function settle(target, owner = false) {
  const journal = marker(target);
  const info = stat(journal);
  if (!info) return 'No pending export';
  if (!info.isFile() || info.size > 4096) throw new Error(unsafe);
  const {version, dir, before, pid} = JSON.parse(fs.readFileSync(journal,'utf8'));
  if (version !== 1 || typeof dir !== 'string' || !/^\.kachi-[a-zA-Z0-9_-]{6}$/.test(dir)
    || !Number.isSafeInteger(pid) || pid < 1 || !Array.isArray(before) || before.length !== 6
    || !before[2] || !before[3] || before[4] !== null || before[5] !== null
    || before.some(value => value !== null && (typeof value !== 'string' || !/^[0-9a-f]{64}$/.test(value)))) {
    throw new Error(unsafe);
  }
  if (!owner && alive(pid)) throw new Error('An export is still running');
  const stage = path.join(path.dirname(target),dir);
  if (!stat(stage)?.isDirectory()) throw new Error(unsafe);
  const copy = stat(path.join(stage, 'plan.json'));
  const files = layout(target, stage);
  const allowed = new Set(['plan.json', ...files.slice(2).map(file => path.basename(file))]);
  if (!copy?.isFile() || copy.dev !== info.dev || copy.ino !== info.ino ||
      fs.readdirSync(stage).some(name => !allowed.has(name))) throw new Error(unsafe);
  const operations = moves(before);
  const step = position(before, operations, files);
  const complete = step === operations.length;
  if (!complete) {
    for (const [from,to] of operations.slice(0,step).reverse()) move(files,to,from);
  }
  removeJournal(target, stage);
  return complete ? 'Kept complete export' : 'Restored prior export';
}

export function recover(target) {
  legacyBackup(target);
  return settle(target);
}

export async function publish(target, build) {
  legacyBackup(target);
  if (stat(marker(target))) throw new Error(unfinished);
  const stage = fs.mkdtempSync(path.join(path.dirname(target), '.kachi-'));
  const files = layout(target, stage);
  let locked = false;
  try {
    const candidate = files[2];
    fs.mkdirSync(candidate);
    await build(candidate);
    for (const file of [files[3], path.join(candidate,'index.html')]) {
      const info = fs.lstatSync(file);
      if (!info.isFile() || !info.size) throw new Error('Incomplete export');
    }
    if ((stat(target) && !stat(target).isDirectory()) ||
      (stat(files[1]) && !stat(files[1]).isFile())) throw new Error(unsafe);
    const before = files.map(fingerprint);
    const plan = path.join(stage,'plan.json');
    fs.writeFileSync(plan,JSON.stringify({version:1, pid:process.pid, dir:path.basename(stage), before}),
      {flag:'wx', flush:true});
    fs.linkSync(plan,marker(target));
    locked = true;
    const operations = moves(before);
    if (position(before, operations, files) !== 0) throw new Error(unsafe);
    for (const [from,to] of operations) move(files,from,to);
  } catch (error) {
    if (locked) settle(target,true);
    else fs.rmSync(stage,{recursive:true,force:true});
    throw error;
  }
  settle(target,true);
}
