// 레벨에 따라 열리는 지역(테마). 본체(나)의 레벨 기준

export const WORLDS = [
  { id: 'village', name: '시작의 마을', emoji: '🏡', level: 1, sky: ['#bfe6ff', '#fff3d1'], ground: '#8fd16a', desc: '모든 모험이 시작되는 따뜻한 마을' },
  { id: 'forest', name: '속삭이는 숲', emoji: '🌲', level: 3, sky: ['#cdeccc', '#f4fbe6'], ground: '#4f9e5e', desc: '집중력이 자라나는 고요한 숲' },
  { id: 'harbor', name: '노을 항구', emoji: '⛵', level: 5, sky: ['#ff9f80', '#ffe0a8'], ground: '#3b7bd1', desc: '새로운 항해를 준비하는 항구' },
  { id: 'cloud', name: '구름 위 성', emoji: '🏰', level: 8, sky: ['#9fc2ff', '#f6ecff'], ground: '#ffffff', desc: '꾸준함만이 닿을 수 있는 하늘의 성' },
  { id: 'moon', name: '달 기지', emoji: '🌙', level: 11, sky: ['#151a45', '#3a3f80'], ground: '#c9c9d9', desc: '지구를 내려다보는 첫 우주 기지' },
  { id: 'mars', name: '붉은 화성', emoji: '🪐', level: 14, sky: ['#3a1530', '#d1603a'], ground: '#b8462e', desc: '모래폭풍을 이겨낸 개척자의 땅' },
  { id: 'nebula', name: '은하 정거장', emoji: '🌌', level: 18, sky: ['#0e0828', '#5a2a8a'], ground: '#2b1f5e', desc: '별빛이 소용돌이치는 정거장' },
  { id: 'stargarden', name: '별의 정원', emoji: '✨', level: 22, sky: ['#08112a', '#1f4a7a'], ground: '#1d3656', desc: '전설의 모험가만 머무는 빛의 정원' },
];

export const worldById = (id) => WORLDS.find((w) => w.id === id) || WORLDS[0];

export function unlockedWorlds(level) {
  return WORLDS.filter((w) => level >= w.level);
}

// 레벨이 오르면서 새로 열린 지역들
export function newlyUnlocked(before, after) {
  return WORLDS.filter((w) => w.level > before && w.level <= after);
}

// 같은 결과가 나오는 간단한 난수 (별 위치가 매번 바뀌지 않게)
function seeded(seed) {
  let x = 0;
  for (const c of seed) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

function stars(rand, n, w, h, color = '#fff') {
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = (rand() * w).toFixed(1);
    const y = (rand() * h).toFixed(1);
    const r = (0.6 + rand() * 1.6).toFixed(1);
    s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${(0.5 + rand() * 0.5).toFixed(2)}"/>`;
  }
  return s;
}

function tree(x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <rect x="-4" y="-6" width="8" height="18" fill="#7a4a2a"/>
    <polygon points="0,-52 -22,-14 22,-14" fill="#2f7a46"/>
    <polygon points="0,-38 -26,0 26,0" fill="#3a8f52"/>
  </g>`;
}

function house(x, y, wall, roof) {
  return `<g transform="translate(${x} ${y})">
    <rect x="-20" y="-28" width="40" height="28" fill="${wall}" stroke="#2a1e2e" stroke-width="2"/>
    <polygon points="-26,-28 0,-50 26,-28" fill="${roof}" stroke="#2a1e2e" stroke-width="2"/>
    <rect x="-6" y="-16" width="12" height="16" fill="#7a4a2a"/>
    <rect x="9" y="-22" width="7" height="7" fill="#ffe680"/>
  </g>`;
}

function cloud(x, y, s = 1, fill = '#fff') {
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="${fill}">
    <ellipse cx="0" cy="0" rx="26" ry="12"/><ellipse cx="-16" cy="4" rx="16" ry="10"/><ellipse cx="18" cy="4" rx="18" ry="10"/><ellipse cx="4" cy="-8" rx="15" ry="11"/>
  </g>`;
}

// 배경 그림 (SVG 안쪽 요소만). w, h는 그릴 크기, uid는 그라데이션 이름 충돌 방지
export function sceneInner(world, w, h, uid = 'w') {
  const W = typeof world === 'string' ? worldById(world) : world;
  const gy = Math.round(h * 0.74);
  const rand = seeded(W.id);
  const id = `sky-${uid}-${W.id}`;
  let deco = '';
  let ground = `<rect x="0" y="${gy}" width="${w}" height="${h - gy}" fill="${W.ground}"/>`;

  switch (W.id) {
    case 'village':
      deco =
        `<circle cx="${w * 0.82}" cy="${h * 0.18}" r="${h * 0.08}" fill="#ffd23f"/>` +
        cloud(w * 0.2, h * 0.2, 0.9) +
        cloud(w * 0.6, h * 0.12, 0.7) +
        house(w * 0.16, gy, '#ffe2c4', '#d1524a') +
        house(w * 0.86, gy, '#e0f0ff', '#4a7bd1');
      ground += `<rect x="0" y="${gy}" width="${w}" height="4" fill="#6fb24f"/>`;
      break;
    case 'forest':
      deco = tree(w * 0.1, gy, 1.1) + tree(w * 0.24, gy, 0.8) + tree(w * 0.8, gy, 1.2) + tree(w * 0.93, gy, 0.9) + `<circle cx="${w * 0.72}" cy="${h * 0.16}" r="${h * 0.06}" fill="#fff6c9"/>`;
      ground += `<circle cx="${w * 0.32}" cy="${gy + 8}" r="5" fill="#ff6b6b"/><circle cx="${w * 0.68}" cy="${gy + 12}" r="4" fill="#ffd23f"/>`;
      break;
    case 'harbor':
      deco =
        `<circle cx="${w * 0.5}" cy="${gy}" r="${h * 0.16}" fill="#ffd27a"/>` +
        `<path d="M${w * 0.1} ${h * 0.2} l6 4 l6 -4 M${w * 0.18} ${h * 0.28} l5 3 l5 -3" stroke="#5a3a4a" stroke-width="2" fill="none"/>` +
        `<g transform="translate(${w * 0.8} ${gy})"><polygon points="-24,0 24,0 16,12 -16,12" fill="#7a4a2a"/><rect x="-1" y="-44" width="3" height="44" fill="#5a3a2a"/><polygon points="2,-42 26,-6 2,-6" fill="#fffaf0"/></g>`;
      ground += `<path d="M0 ${gy + 10} q 15 -6 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0" stroke="#7fb0ff" stroke-width="3" fill="none"/>`;
      break;
    case 'cloud':
      deco =
        cloud(w * 0.15, h * 0.25, 1) +
        cloud(w * 0.75, h * 0.15, 0.8) +
        `<g transform="translate(${w * 0.84} ${gy})" stroke="#2a1e2e" stroke-width="2"><rect x="-22" y="-40" width="44" height="40" fill="#f3e8ff"/><rect x="-30" y="-56" width="14" height="56" fill="#e2d4ff"/><rect x="16" y="-56" width="14" height="56" fill="#e2d4ff"/><polygon points="-30,-56 -23,-70 -16,-56" fill="#8a5bd1"/><polygon points="16,-56 23,-70 30,-56" fill="#8a5bd1"/><rect x="-6" y="-18" width="12" height="18" fill="#8a5bd1"/></g>`;
      ground = `<g>${cloud(w * 0.2, gy + 8, 2.2, '#fff')}${cloud(w * 0.6, gy + 12, 2.6, '#f4f0ff')}${cloud(w * 0.95, gy + 6, 2, '#fff')}</g><rect x="0" y="${gy + 14}" width="${w}" height="${h}" fill="#fff"/>`;
      break;
    case 'moon':
      deco =
        stars(rand, 40, w, gy) +
        `<circle cx="${w * 0.8}" cy="${h * 0.22}" r="${h * 0.1}" fill="#4a90e2"/><path d="M${w * 0.8 - 10} ${h * 0.2} q 8 -10 18 -2 q -2 10 -12 8 z" fill="#5fcf7a"/>` +
        `<g transform="translate(${w * 0.18} ${gy})"><path d="M-26 0 a26 22 0 0 1 52 0 z" fill="#dfe7ff" stroke="#2a1e2e" stroke-width="2"/><rect x="-4" y="-34" width="3" height="14" fill="#2a1e2e"/><circle cx="-2.5" cy="-36" r="3" fill="#ff5a7a"/></g>`;
      ground += `<ellipse cx="${w * 0.5}" cy="${gy + 14}" rx="18" ry="5" fill="#a9a9bc"/><ellipse cx="${w * 0.85}" cy="${gy + 24}" rx="12" ry="4" fill="#a9a9bc"/>`;
      break;
    case 'mars':
      deco =
        stars(rand, 18, w, gy * 0.6) +
        `<g transform="translate(${w * 0.22} ${h * 0.22})"><circle r="${h * 0.08}" fill="#e8b46a"/><ellipse rx="${h * 0.15}" ry="${h * 0.03}" fill="none" stroke="#ffe0a8" stroke-width="3" transform="rotate(-15)"/></g>` +
        `<polygon points="${w * 0.7},${gy} ${w * 0.82},${gy - 40} ${w * 0.95},${gy}" fill="#8f3322"/>`;
      ground += `<circle cx="${w * 0.3}" cy="${gy + 12}" r="6" fill="#8f3322"/><circle cx="${w * 0.6}" cy="${gy + 20}" r="4" fill="#8f3322"/>`;
      break;
    case 'nebula':
      deco =
        `<ellipse cx="${w * 0.3}" cy="${h * 0.3}" rx="${w * 0.35}" ry="${h * 0.12}" fill="#ff7ad9" opacity="0.25" transform="rotate(-20 ${w * 0.3} ${h * 0.3})"/>` +
        `<ellipse cx="${w * 0.7}" cy="${h * 0.4}" rx="${w * 0.3}" ry="${h * 0.1}" fill="#6ad7ff" opacity="0.25" transform="rotate(15 ${w * 0.7} ${h * 0.4})"/>` +
        stars(rand, 60, w, gy) +
        `<g transform="translate(${w * 0.82} ${h * 0.22})"><rect x="-6" y="-6" width="12" height="12" fill="#dfe7ff" stroke="#2a1e2e" stroke-width="1.5"/><rect x="-28" y="-3" width="20" height="6" fill="#4a7bd1"/><rect x="8" y="-3" width="20" height="6" fill="#4a7bd1"/></g>`;
      break;
    case 'stargarden':
      deco = stars(rand, 70, w, gy, '#fff6c9') + `<path d="M${w * 0.18} ${h * 0.12} a ${h * 0.08} ${h * 0.08} 0 1 0 ${h * 0.1} ${h * 0.13} a ${h * 0.065} ${h * 0.065} 0 1 1 -${h * 0.1} -${h * 0.13} z" fill="#ffe680"/>`;
      for (let i = 0; i < 7; i++) {
        const x = (w * (i + 0.5)) / 7;
        ground += `<rect x="${x - 1}" y="${gy - 12}" width="2" height="14" fill="#5fcf7a"/><circle cx="${x}" cy="${gy - 14}" r="5" fill="${['#ff9ed8', '#9ee7ff', '#fff27a'][i % 3]}"/><circle cx="${x}" cy="${gy - 14}" r="10" fill="${['#ff9ed8', '#9ee7ff', '#fff27a'][i % 3]}" opacity="0.25"/>`;
      }
      break;
  }

  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${W.sky[0]}"/><stop offset="1" stop-color="${W.sky[1]}"/></linearGradient></defs>
    <rect width="${w}" height="${h}" fill="url(#${id})"/>${deco}${ground}`;
}

export function sceneSvg(world, w = 300, h = 150, uid = 'card') {
  return `<svg class="scene" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${sceneInner(world, w, h, uid)}</svg>`;
}

// 앱 전체 배경색을 지역에 맞게 바꿈
export function applyWorldTheme(world) {
  const W = worldById(world);
  const r = document.documentElement;
  r.style.setProperty('--world-a', W.sky[0]);
  r.style.setProperty('--world-b', W.sky[1]);
}
