import sharp from 'sharp';
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export async function portable(target) {
  const dir = join(target, 'game');
  const read = name => readFileSync(join(dir, name), 'utf8');
  const asset = name => readFileSync(join(dir, 'assets', name));
  const image = (data, type) => 'data:image/' + type + ';base64,' + data.toString('base64');
  const encode = async name => image(await sharp(asset(name)).webp({ lossless: true, effort: 6 }).toBuffer(), 'webp');
  const script = (code, type = '') => '<script' + type + '>' + code.replace(/<\/script/gi, '<\\/script') + '</script>';
  const resources = Object.fromEntries(['../ga.json', './i18n/zh-CN.json', './i18n/character.zh-CN.json']
    .map(name => [name, read(name)]));
  const { outputFiles: [bundle] } = await build({
    absWorkingDir: dir, entryPoints: ['main.js'], bundle: true, write: false, format: 'esm', charset: 'utf8',
    minify: true, legalComments: 'inline',
  });
  const data = `const localFiles = ${JSON.stringify(resources)};
    const fetch = name => Object.hasOwn(localFiles, name)
      ? new Response(localFiles[name]) : new Response(null, {status:404});`;
  const credits = read('../LICENSE') + '\n' + read('../THIRD_PARTY_NOTICES.md');
  const bundled = read('index.html')
    .replace(/<link rel="stylesheet" href="([\w-]+\.css)">/g, (_, file) => '<style>' + read(file) + '</style>')
    .replaceAll('assets/coin.svg', image(asset('coin.svg'), 'svg+xml'))
    .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => script(read(file)))
    .replace('<script type="module" src="main.js"></script>', () => [
      script(credits, ' type="text/plain"'),
      script(data + '\n' + bundle.text, ' type="module"'),
    ].join('\n'));
  const staticPage = bundled.replaceAll('assets/market-town.png', 'game/assets/market-town.png')
    .replaceAll('assets/owl-broker.png', 'game/assets/owl-broker.png');
  writeFileSync(join(target, 'index.html'), staticPage);
  const [town, owl] = await Promise.all(['market-town.png', 'owl-broker.png'].map(encode));
  const html = bundled.replaceAll('assets/market-town.png', town).replaceAll('assets/owl-broker.png', owl);
  if (/<(?:script|img|link) [^>]*(?:src|href)="(?!data:)/.test(html)) throw new Error('Missing portable resource');
  writeFileSync(target + '.html', html);
}
