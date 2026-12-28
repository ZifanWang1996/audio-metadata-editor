import { build } from 'esbuild';

// Static export treats the Worker constructor's URL as an asset, not a JS
// entry point. Build the browser worker explicitly with its browser imports.
const destination = process.argv[2];
if (destination !== 'dist' && destination !== 'public') throw new Error('Expected dist or public');
await build({
  entryPoints: ['lib/mp3-editor.worker.ts'],
  outfile: `${destination}/runtime/mp3-editor.worker.js`,
  bundle: true,
  platform: 'browser',
  format: 'esm',
  target: 'es2022',
  minify: true,
  legalComments: 'linked',
});
