// 픽셀 캐릭터 (16x16). 상세 화면에서는 illust.js의 일러스트를 씀

import { PIXEL, skinById } from './skins.js';

// 머리카락 없는 기본 몸 (헤어는 HAIR에서 덧그림)
const BASE = [
  '................',
  '.....kkkkkk.....',
  '....kssssssk....',
  '...kssssssssk...',
  '...kssssssssk...',
  '...kssssssssk...',
  '...ksessssesk...',
  '...kpssmmsspk...',
  '....kssssssk....',
  '....kcccccck....',
  '...kcccccccck...',
  '..ksccccccccsk..',
  '...kcccccccck...',
  '...kddddddddk...',
  '...kdddkkdddk...',
  '...kkkk..kkkk...',
];

// 헤어스타일: back은 몸 뒤, front는 얼굴 위에 그림 (r = 리본)
const E = '................';
const HAIR = {
  hair_basic: { front: [E, '.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '...khhsssshhk...'] },
  hair_twin: {
    front: [E, '.....kkkkkk.....', '..r.khhhhhhk.r..', '.khkhhhhhhhhkhk.', '.khkhhsssshhkhk.', '.khk........khk.', '.khk........khk.', '.khk........khk.', '..k..........k..'],
  },
  hair_bob: {
    front: [E, '.....kkkkkk.....', '...kkhhhhhhkk...', '..khhhhhhhhhhk..', '..khhhhhhhhhhk..', '..khh......hhk..', '..khh......hhk..', '..khh......hhk..', '...kk......kk...'],
  },
  hair_long: {
    back: [E, E, E, E, E, '..hh........hh..', '..hh........hh..', '..hh........hh..', '..hh........hh..', '..hh........hh..', '..hh........hh..', '.hhh........hhh.', '.kkk........kkk.'],
    front: [E, '.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '..khhhhsshhhhk..', '..khh......hhk..', '..khh......hhk..', '..khh......hhk..', '..khh......hhk..'],
  },
  hair_sport: { front: [E, '.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', E, '...kh......hk...'] },
  hair_dandy: { front: [E, '....kkkkkkk.....', '...khhhhhhhk....', '...khhhhhhhhk...', '...khhhhhsssk...', '...kh.......k...'] },
  hair_perm: {
    front: [E, '....kkkkkkkk....', '...khhhhhhhhk...', '..khhhhhhhhhhk..', '..khshhshhshhk..', '..khh......hhk..', '..kh........hk..'],
  },
  hair_pony: {
    front: [E, '.....kkkkkk.....', '....khhhhhhrk...', '...khhhhhhhhkhk.', '...khsssssshkhk.', '............khk.', '............khk.', '.............k..'],
  },
  hair_afro: {
    front: ['....kkkkkkkk....', '..kkhhhhhhhhkk..', '.khhhhhhhhhhhhk.', '.khhhhhhhhhhhhk.', '.khhhhsssshhhhk.', 'khhh........hhhk', '.khh........hhk.', '..kk........kk..'],
  },
  hair_wolf: {
    front: [E, '.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '...khshhshhshk..', '..kh........hk..', '..kh........hk..', '.kh..........hk.', '.k............k.'],
  },
};

const ACCESSORY = {
  scholar: [
    '...aaaaaaaaaa...',
    '.....aaaaaa..y..',
    '.............y..',
    '................',
    '................',
    '................',
    '....g..gg..g....',
    '................',
    '................',
    '................',
    'bb..............',
    'bb..............',
    'bb..............',
    '................',
    '................',
    '................',
  ],
  warrior: [
    '................',
    '................',
    '................',
    '...kaaaaaaaak...',
    '..a.............',
    '.a..............',
    '..............w.',
    '..............w.',
    '..............w.',
    '..............w.',
    '.............yyy',
    '..............y.',
    '................',
    '................',
    '................',
    '................',
  ],
  strategist: [
    '.............y..',
    '.....aaaaaaayyy.',
    '....aaaaaaaa.y..',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '..............wa',
    '..............wa',
    '..............w.',
    '..............w.',
    '................',
    '................',
  ],
  custom: [
    '..y.............',
    '.yyy............',
    '..y.............',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  body: [],
};

// 진화 단계별 장식 (2단계: 반짝임, 3단계: 왕관)
const STAGE = {
  2: [
    '................',
    'y..............y',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    'y..............y',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  3: [
    '....y.y..y.y....',
    '....yyyyyyyy....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    'y..............y',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
};

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

export function spriteSvg({ kind = 'body', color = '#3aa67a', hair = '#5b3a29', stage = 1, size = 64, equip = {} } = {}) {
  const outfit = skinById(equip.outfit);
  if (outfit?.color) color = outfit.color;
  const pal = {
    k: '#2a1e2e',
    s: '#ffd9b8',
    h: hair,
    e: '#2a1e2e',
    p: '#ff9eae',
    m: '#c0485a',
    c: color,
    d: shade(color, -60),
    a: shade(color, -30),
    y: '#ffd23f',
    w: '#e8eef5',
    g: '#2a1e2e',
    b: '#8b5a2b',
    r: '#ff5a7a',
    q: '#6a3fc1',
    o: '#1a1a24',
  };
  let acc = ACCESSORY[kind] || [];
  // 모자를 쓰면 직업 모자(윗줄 4개)는 숨김
  if (equip.hat) acc = acc.map((row, y) => (y < 4 ? '................' : row));
  const hairArt = HAIR[equip.hair] || HAIR.hair_basic;
  const layers = [hairArt.back || [], BASE, hairArt.front || [], acc, STAGE[stage] || [], PIXEL[equip.face] || [], PIXEL[equip.hat] || []];
  let rects = '';
  layers.forEach((layer) => {
    layer.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        if (ch !== '.' && pal[ch]) rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${pal[ch]}"/>`;
      });
    });
  });
  return `<svg class="sprite" viewBox="0 0 16 16" width="${size}" height="${size}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}
