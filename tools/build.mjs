// Bundles src/ into self-contained pages, which is what GitHub Pages serves:
//   index.html               the game you hold in your hands
//   tin-can/index.html       no window: the same world, worked from inside by switches and screens
//   dark-run/index.html      one smuggler, one cold ship, nine hundred thousand kilometres
//   drift/index.html         a survey ship, the whole solar system, and one hunter
//   tune/index.html          the page for changing the rules
//   first-person/index.html  the same game from the pilot's seat
import { build } from 'esbuild';
import fs from 'node:fs';

const font = fs
  .readFileSync('node_modules/@fontsource/share-tech-mono/files/share-tech-mono-latin-400-normal.woff2')
  .toString('base64');
for (const [out, first, from = 'src/main.js', html = 'src/page.html'] of [
  ['index.html', false],
  ['first-person/index.html', true],
  ['tune/index.html', false, 'src/tuner.js', 'src/tune.html'],
  ['tin-can/index.html', false, 'src/can/can.js', 'src/can.html'],
  ['dark-run/index.html', false, 'src/run/run.js', 'src/run.html'],
  ['drift/index.html', false, 'src/drift/drift.js', 'src/drift.html'],
]) {
  const result = await build({
    entryPoints: [from],
    bundle: true,
    minify: true,
    write: false,
    format: 'iife',
    target: 'es2021',
    legalComments: 'none',
    define: { __FPV__: String(first) },
  });
  const js = result.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  let page = fs
    .readFileSync(html, 'utf8')
    .replace('__TUNE__', first ? '../tune/' : 'tune/')
    .replace('__FONT__', () => font)
    .replace('__JS__', () => js);
  if (first) page = page.replace('<title>Torpedo evasion VR</title>', '<title>Torpedo evasion VR: first person</title>');
  fs.mkdirSync(out.includes('/') ? out.split('/')[0] : '.', { recursive: true });
  fs.writeFileSync(out, page);
  console.log(`${out}  ${Math.round(page.length / 1024)} KB`);
}
