import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const root = resolve(import.meta.dirname, '..');
const svgPath = resolve(root, 'public/rvtools-report.svg');
const svg = readFileSync(svgPath);
const docsSvg = resolve(root, 'docs/rvtools-report-icon.svg');

copyFileSync(svgPath, docsSvg);
console.log('copied docs/rvtools-report-icon.svg (SVG source)');

const outputs = [
  ['public/rvtools-report.png', 512],
  ['public/rvtools-report-512.png', 512],
  ['public/rvtools-report-192.png', 192],
  ['public/rvtools-report-180.png', 180],
  ['docs/rvtools-report-icon.png', 512],
];

for (const [file, size] of outputs) {
  const target = resolve(root, file);
  mkdirSync(dirname(target), { recursive: true });
  const png = new Resvg(svg, {
    fitTo: { mode: 'width', value: size },
    background: 'transparent',
  })
    .render()
    .asPng();
  writeFileSync(target, png);
  console.log(`rendered ${file} (${size}x${size}, ${png.length} bytes)`);
}
