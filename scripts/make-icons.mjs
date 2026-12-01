// 앱 아이콘을 SVG 하나로 그려 PNG 크기별로 만든다. 사용: npm run icons
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");
const BG = "#24405f";
const FG = "#ffffff";
const ACCENT = "#f0b35a";

/** 집 윤곽 안에 3줄 요약 줄. scale 로 안전 영역 안쪽에 맞춘다 */
function glyph(scale = 1) {
  const t = `translate(256 256) scale(${scale}) translate(-256 -256)`;
  return `
  <g transform="${t}" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M256 104 L408 228 V384 a28 28 0 0 1 -28 28 H132 a28 28 0 0 1 -28 -28 V228 Z" stroke="${FG}" stroke-width="32"/>
    <line x1="176" y1="262" x2="336" y2="262" stroke="${ACCENT}" stroke-width="28"/>
    <line x1="176" y1="314" x2="304" y2="314" stroke="${FG}" stroke-width="28"/>
    <line x1="176" y1="366" x2="264" y2="366" stroke="${FG}" stroke-width="28"/>
  </g>`;
}

const svg = ({ rounded, scale }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" ${rounded ? 'rx="112"' : ""} fill="${BG}"/>${glyph(scale)}
</svg>`;

mkdirSync(OUT, { recursive: true });

const rounded = svg({ rounded: true, scale: 0.92 });
const square = svg({ rounded: false, scale: 0.92 });
// maskable 은 가운데 80% 원 안에 들어와야 잘리지 않는다
const maskable = svg({ rounded: false, scale: 0.72 });

writeFileSync(join(OUT, "icon.svg"), rounded);

const jobs = [
  ["icon-192.png", rounded, 192],
  ["icon-512.png", rounded, 512],
  ["icon-maskable-512.png", maskable, 512],
  // iOS 는 모서리를 스스로 둥글게 자르므로 꽉 찬 사각형
  ["apple-touch-icon.png", square, 180],
];

for (const [name, src, size] of jobs) {
  await sharp(Buffer.from(src)).resize(size, size).png().toFile(join(OUT, name));
  console.log(`만듦: public/icons/${name}`);
}
