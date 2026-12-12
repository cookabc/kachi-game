// Build a double-clickable edition from the filtered, shipped files. Only
// this inline module resolves its JSON from memory. The page's network APIs,
// rules, locale strings and external reading links are left untouched.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export async function portable(target) {
  const dir = join(target, 'game');
  const read = name => readFileSync(join(dir, name), 'utf8');
  const image = (name, type) => 'data:image/' + type + ';base64,' + readFileSync(join(dir, 'assets', name)).toString('base64');
  const script = (code, type = '') => '<script' + type + '>' + code.replace(/<\/script/gi, '<\\/script') + '</script>';
  const resources = Object.fromEntries(['../ga.json', './i18n/zh-CN.json', './i18n/character.zh-CN.json']
    .map(name => [name, read(name)]));
  const { outputFiles: [bundle] } = await build({
    absWorkingDir: dir, entryPoints: ['main.js'], bundle: true, write: false, format: 'esm', charset: 'utf8',
  });
  const data = `const localFiles = ${JSON.stringify(resources)};
    const fetch = name => Object.hasOwn(localFiles, name)
      ? new Response(localFiles[name]) : new Response(null, {status:404});`;
  const module = bundle.text.replaceAll('assets/market-town.png', image('market-town.png', 'png'));
  const credits = read('../LICENSE') + '\n' + read('../THIRD_PARTY_NOTICES.md');
  const html = read('index.html')
    .replace(/<link rel="stylesheet" href="([\w-]+\.css)">/g, (_, file) => '<style>' + read(file) + '</style>')
    .replaceAll('assets/coin.svg', image('coin.svg', 'svg+xml'))
    .replace('assets/owl-broker.png', image('owl-broker.png', 'png'))
    .replace('src="assets/owl-broker.png"', 'data-portrait')
    .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => script(read(file)))
    .replace('<script type="module" src="main.js"></script>', () => [
      script(credits, ' type="text/plain"'),
      script("document.querySelector('[data-portrait]').src = document.getElementById('owl').src;"),
      script(data + '\n' + module, ' type="module"'),
    ].join('\n'));
  if (/<(?:script|img|link) [^>]*(?:src|href)="(?!data:)/.test(html)) throw new Error('Missing portable resource');
  writeFileSync(target + '.html', html);
  console.log('Offline edition exported to ' + target + '.html');
}
