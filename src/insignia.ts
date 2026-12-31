import { h } from './dom.ts';
import type { Picture } from './save.ts';
import { stopKind, type SkinId } from './skins.ts';
import { calm } from './crew.ts';

// Small original vector decals, including when the system has no emoji font.
// Only constant game artwork goes into the SVG source.
function art(w: number, hgt: number, shape: string, cls: string) {
  const img = h('img', { class: cls });
  img.alt = '';
  img.draggable = false;
  img.src =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${hgt}"><g stroke-linejoin="round" stroke-linecap="round" stroke="#102e52" stroke-width="3">${shape}</g></svg>`,
    );
  return img;
}
const path = (d: string, c: string, style = '') => `<path d="${d}" fill="${c}" ${style}/>`;
const oval = (x: number, y: number, rx: number, ry: number, c: string, style = '') =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" ${style}/>`;
const rect = (x: number, y: number, w: number, height: number, c: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${height}" rx="3" fill="${c}"/>`;
const plain = 'stroke="none"',
  cream = '#fff2cf',
  gold = '#ffcf32',
  red = '#f44142',
  blue = '#27b9e7',
  ink = '#102e52';
const star = 'M50 9 62 35 92 39 70 59 76 88 50 74 24 88 30 59 8 39 38 35Z';
const eyes = [37, 63].map((x) => oval(x, 49, 4, 6, ink, plain) + oval(x + 1, 47, 1.6, 2, 'white', plain)).join('');
const smile = path('M43 61 Q50 69 57 61', 'none');
const face =
  eyes +
  oval(50, 66, 21, 13, cream, plain) +
  path('M45 58 Q50 54 55 58 L50 63Z', ink) +
  path('M38 65 Q43 72 50 63 Q57 72 62 65', 'none');
const ray = ['#ff6150', gold, '#5dd895', '#329dff', '#ac71ed']
  .map((c, i) =>
    path(
      'M' + (9 + i * 7) + ' 65 A' + (41 - i * 7) + ' ' + (41 - i * 7) + ' 0 0 1 ' + (91 - i * 7) + ' 65',
      'none',
      `stroke="${c}" stroke-width="8"`,
    ),
  )
  .join('');
const pictures: Record<Picture, string> = {
  dog:
    oval(50, 51, 34, 35, '#e5a04d') +
    path('M32 22 Q3 12 7 56 Q21 76 32 22 M68 22 Q97 12 93 56 Q79 76 68 22', '#8d5037') +
    oval(62, 47, 11, 14, cream, plain) +
    face,
  cat:
    path('M17 51 16 14 38 27 Q49 24 62 27 L84 14 83 51 Q93 85 50 86 Q7 85 17 51', '#ffa144') +
    path('M39 28 43 36 M50 27V37 M61 28 57 36 M29 62 10 58 M29 68 12 72 M71 62 90 58 M71 68 88 72', 'none') +
    face,
  dino:
    path('M18 61 7 43 20 39 14 24 31 26 31 9 45 16 56 6 64 26', gold) +
    path('M18 58 Q9 14 49 17 Q73 17 75 45 Q96 50 87 72 Q82 88 47 85 Q16 83 18 58', '#56d599') +
    eyes +
    oval(64, 65, 24, 15, '#b2ef86') +
    path('M54 60V62 M73 60V62 M57 70Q64 75 71 70', 'none'),
  lion:
    Array.from({ length: 10 }, (_, i) =>
      oval(50 + 30 * Math.cos(0.6283 * i), 50 + 30 * Math.sin(0.6283 * i), 14, 14, '#e85b2b', plain),
    ).join('') +
    oval(26, 28, 10, 10, gold) +
    oval(74, 28, 10, 10, gold) +
    oval(50, 53, 30, 31, gold) +
    face,
  star: path(star, gold) + eyes + smile,
  rocket:
    '<g transform="rotate(36 50 50)">' +
    path('M41 68 50 94 59 68', gold) +
    path('M36 45 Q16 51 21 79 L44 65 H56 L79 79 Q84 51 64 45', red) +
    path('M37 70 Q20 37 50 6 Q80 37 63 70Z', 'white') +
    path('M37 25Q40 17 50 6Q60 17 63 25Z', red) +
    oval(50, 44, 10, 10, blue) +
    oval(47, 41, 3, 3, 'white', plain) +
    '</g>',
  helmet:
    path('M14 66Q12 17 50 17Q88 17 86 66', red) +
    rect(43, 12, 14, 50, red) +
    rect(7, 61, 86, 14, '#cc2525') +
    path('M50 34 68 40 Q69 63 50 70 Q31 63 32 40Z', gold) +
    path('M50 43V59 M42 51H58', 'none', 'stroke-width="6"'),
  rainbow: ray + path('M8 76 Q0 64 13 62 Q20 45 33 60 Q48 60 42 76Z M58 76Q50 64 63 62 Q70 45 83 60 Q98 60 92 76Z', 'white'),
};
export function portrait(id: Picture) {
  return h(
    'span',
    { class: 'picture illustrated' },
    art(
      100,
      100,
      oval(50, 50, 47, 47, id === 'dino' ? '#fff0ba' : '#d3f3ff', 'stroke="#fff" stroke-width="4"') + pictures[id],
      'mascot',
    ),
  );
}
export function badgeLogo() {
  const wings =
    path('M18 34H132L153 86H71L56 74H99L45 66 33 55H76L26 46Z', gold) +
    path('M502 34H388L367 86H449L464 74H421L475 66 487 55H444L494 46Z', gold);
  return art(
    520,
    127,
    wings +
      path('M84 20L260 5 436 20 419 101 260 122 101 101Z', ink, 'stroke="white" stroke-width="6"') +
      path('M139 96H381L260 113Z', red, plain) +
      '<g transform="skewX(-9)"><text x="269" y="81" font-size="66" font-family="Arial, sans-serif" font-weight="1000" fill="white" text-anchor="middle" textLength="304" lengthAdjust="spacingAndGlyphs" stroke="white" stroke-width="1.8"><tspan fill="#ffce35" stroke="#ffce35">GO</tspan> CREW!</text></g>',
    'badge-logo',
  );
}
export function vignette(skin: SkinId, level: number) {
  const kind = stopKind(skin, level, 1),
    night = [6, 10].includes(level);
  let scene =
    rect(2, 2, 92, 66, night ? '#254674' : level === 7 ? '#86a9bd' : '#82dcf9') + oval(75, 15, 8, 8, night ? 'white' : gold, plain);
  const city = Array.from({ length: 5 }, (_, i) => {
    const y = 12 + ((i * 13 + level * 9) % 23),
      x = 4 + 17 * i;
    return rect(x, y, 17, 55 - y, i % 2 ? '#d9845a' : '#44769b') + rect(x + 5, y + 5, 6, 8, cream);
  }).join('');
  const mountain = path('M3 51 26 12 43 32 61 7 92 51Z', '#719bae') + path('M48 25 61 7 75 27 61 21Z', 'white', plain);
  scene +=
    skin === 'truck' || [5, 9, 10].includes(level) ? city : level === 8 ? mountain : path('M3 41Q32 15 50 35T93 37V63H3Z', '#67bb65');
  scene += rect(2, 51, 92, 16, skin === 'truck' ? '#687181' : [3, 4, 6, 9].includes(level) ? blue : '#76c667');
  if (kind === 'fire')
    scene += path('M49 60 Q16 53 32 22L40 37Q52 24 46 7Q91 42 59 60Z', red) + path('M44 56Q36 49 51 34Q68 54 53 58Z', gold, plain);
  if (kind === 'rescue')
    scene += path('M19 61 63 8M31 64 75 11M56 17 67 21M44 31 55 35M32 46 43 50', 'none', 'stroke="white" stroke-width="6"');
  if (kind === 'crash')
    scene +=
      path('M11 54V39L26 37 36 23H62L72 38 85 41V54Z', gold) +
      rect(36, 28, 23, 10, blue) +
      oval(28, 54, 7, 7, ink) +
      oval(67, 54, 7, 7, ink);
  if (kind === 'airport')
    scene +=
      path('M7 39 13 28 24 34 42 29 27 15 37 12 59 25 79 21Q95 24 83 30L63 36 47 54 37 55 46 40 22 44Z', 'white') +
      path('M8 39 13 28 24 34Z', red);
  return art(96, 70, scene, 'vignette');
}
export function graduation(p: Picture, skin: SkinId, hard: boolean) {
  const stage = h(
    'section',
    { class: 'honors' + (calm() ? ' still' : '') },
    portrait(p),
    h('b', {}, skin === 'plane' ? 'Pilot wings' : 'Firefighter medal'),
    h('span', {}, '10 / 10  •  ' + (hard ? 'Hard' : 'Easy')),
  );
  for (let i = 0; i < 24; i++) {
    const spark = h('i', {}, i % 3 ? '✦' : '★');
    spark.style.cssText = 'left:' + ((i * 31) % 101) + '%;animation-delay:' + -i * 0.14 + 's;top:' + (i % 4) * 19 + '%';
    stage.append(spark);
  }
  return stage;
}
