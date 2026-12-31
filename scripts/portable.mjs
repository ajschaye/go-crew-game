import fs from 'node:fs';
import { build } from 'vite';
// Produce a self-contained file beside dist so it is never included in a normal site deployment.
const target = 'portable/Go-Crew-2.html';
const out = await build({
  configFile: false,
  publicDir: false,
  build: { target: 'es2022', write: false, chunkSizeWarningLimit: 1000 },
  plugins: [
    {
      name: 'local-shipping',
      enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('/src/assets.ts')) return code.replace(/loadAsync\((`[^`]+`)\)/g, 'loadAsync(window.gameFiles[$1])');
        if (id.endsWith('/src/audio.ts')) return code.replace(/fetch\((`[^`]+`)\)/g, 'fetch(window.gameFiles[$1])');
        if (id.endsWith('/src/main.ts')) return code.replace('import.meta.env.PROD', 'false');
      },
    },
  ],
});
const files = {};
const uri = (file, mime) => 'data:' + mime + ';base64,' + fs.readFileSync(file).toString('base64');
for (const [part, mime] of [
  ['textures', 'image/webp'],
  ['models', 'model/gltf-binary'],
  ['voice', 'audio/mpeg'],
  ['music', 'audio/mpeg'],
  ['effects', 'audio/mpeg'],
]) {
  for (const f of fs.readdirSync('public/' + part)) files['/' + part + '/' + f] = uri('public/' + part + '/' + f, mime);
}
const js = out.output.find((a) => a.type === 'chunk').code;
if (out.output.filter((a) => a.type === 'chunk').length !== 1 || !js.includes('gameFiles')) throw Error('Missing code');
const css = out.output
  .find((a) => a.fileName.endsWith('css'))
  .source.replaceAll('/harbor.webp', uri('public/harbor.webp', 'image/webp'));
const html = fs
  .readFileSync('index.html', 'utf8')
  .replace(/<link[^>]*>/g, '')
  .replace(
    '</head>',
    () => '<link rel="icon" href="' + uri('public/icons/192.png', 'image/png') + '"><style>' + css + '</style></head>',
  )
  .replace(
    /<script .*?<\/script>/,
    () =>
      '<script type="module">window.gameFiles=' +
      JSON.stringify(files) +
      ';\n' +
      js.replaceAll('</script', '<\\/script') +
      '</script>',
  );
if (/(?:loadAsync|fetch)\(`\/(?:models|textures|music|voice)\//.test(js) || css.includes('/harbor.webp'))
  throw Error('Unbundled assets');
fs.mkdirSync('portable', { recursive: true });
fs.writeFileSync(target, html);
console.log('Inline game', html.length, 'bytes. Includes', Object.keys(files).length, 'assets');
