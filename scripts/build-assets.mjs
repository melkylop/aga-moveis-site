// scripts/build-assets.mjs
// Copia para dist/ apenas os arquivos que vão para o ar.
// Sem dependências externas: usa só o que já vem no Node.

import { cp, rm, mkdir } from 'node:fs/promises';

const DIST = 'dist';

await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });

const arquivos = [
  'index.html',
  'privacidade.html',
  'mecanica.css',
  'site.css',
  'boot.js',
  'motor.js',
  'palco.js',
  'site.js',
  'sofa.js',
  'favicon.svg',
  'robots.txt',
  'sitemap.xml',
  '_headers',
];
for (const a of arquivos) await cp(a, `${DIST}/${a}`);
await cp('img', `${DIST}/img`, { recursive: true });

console.log(`dist/ pronto: ${arquivos.length} arquivos e a pasta de imagens`);
