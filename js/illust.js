// 캐릭터를 눌렀을 때 보이는 큰 일러스트 (벡터 그림)
// 직업 소품, 꾸미기 아이템, 진화 단계, 현재 지역 배경이 함께 그려짐

import { sceneInner } from './worlds.js';
import { skinById } from './skins.js';

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, v + amt));
  return `#${((c(n >> 16) << 16) | (c((n >> 8) & 255) << 8) | c(n & 255)).toString(16).padStart(6, '0')}`;
}

function sparkle(x, y, s = 1, color = '#ffd23f') {
  return `<path class="twinkle" d="M${x} ${y - 10 * s} L${x + 2.5 * s} ${y - 2.5 * s} L${x + 10 * s} ${y} L${x + 2.5 * s} ${y + 2.5 * s} L${x} ${y + 10 * s} L${x - 2.5 * s} ${y + 2.5 * s} L${x - 10 * s} ${y} L${x - 2.5 * s} ${y - 2.5 * s} Z" fill="${color}"/>`;
}

function star5(cx, cy, r, fill) {
  let p = '';
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    p += `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)} `;
  }
  return `<polygon points="${p}" fill="${fill}" stroke="#2a1e2e" stroke-width="2"/>`;
}

// 직업별 소품
function classProps(kind, hasHat, c) {
  switch (kind) {
    case 'scholar':
      return {
        head: hasHat
          ? ''
          : `<g><polygon points="150,58 226,80 150,102 74,80" fill="#2f3a66" stroke="#1a1e2e" stroke-width="3"/><path d="M112 90 v18 q38 16 76 0 v-18" fill="#2f3a66" stroke="#1a1e2e" stroke-width="3"/><path d="M150 80 L206 92 v28" stroke="#ffd23f" stroke-width="3" fill="none"/><circle cx="206" cy="122" r="5" fill="#ffd23f"/></g>`,
        hand: `<g transform="translate(66 226) rotate(-12)"><rect width="40" height="30" rx="3" fill="#8b5a2b" stroke="#2a1e2e" stroke-width="3"/><rect x="4" y="4" width="32" height="22" fill="#fff6e0"/><line x1="20" y1="4" x2="20" y2="26" stroke="#8b5a2b" stroke-width="2"/></g>`,
      };
    case 'warrior':
      return {
        head: hasHat ? '' : `<g><path d="M88 112 Q150 92 212 112 L212 124 Q150 104 88 124 Z" fill="#d1524a" stroke="#2a1e2e" stroke-width="3"/><path d="M90 118 q-24 6 -30 24 M92 122 q-16 14 -14 30" stroke="#d1524a" stroke-width="7" fill="none" stroke-linecap="round"/></g>`,
        hand: `<g transform="translate(204 150) rotate(12)"><rect x="-5" y="0" width="12" height="86" rx="2" fill="#e8eef5" stroke="#2a1e2e" stroke-width="3"/><rect x="-16" y="84" width="34" height="9" rx="3" fill="#ffd23f" stroke="#2a1e2e" stroke-width="3"/><rect x="-4" y="93" width="10" height="20" fill="#8b5a2b" stroke="#2a1e2e" stroke-width="3"/></g>`,
      };
    case 'strategist':
      return {
        head: hasHat ? '' : `<g><ellipse cx="140" cy="84" rx="64" ry="22" fill="#56358f" stroke="#2a1e2e" stroke-width="3" transform="rotate(-8 140 84)"/><circle cx="104" cy="70" r="6" fill="#56358f" stroke="#2a1e2e" stroke-width="3"/></g>`,
        hand: `<g><circle cx="232" cy="74" r="18" fill="#ffe680" stroke="#2a1e2e" stroke-width="3"/><circle cx="232" cy="74" r="30" fill="#ffe680" opacity="0.3" class="glow"/><rect x="224" y="90" width="16" height="10" fill="#9aa4b8" stroke="#2a1e2e" stroke-width="3"/><g transform="translate(190 226) rotate(10)"><rect width="34" height="44" rx="4" fill="#2a1e2e"/><rect x="4" y="5" width="26" height="32" fill="#9ee7ff"/><rect x="8" y="10" width="18" height="4" fill="#fff"/><rect x="8" y="18" width="12" height="4" fill="#fff"/></g></g>`,
      };
    case 'custom':
      return {
        head: '',
        hand: `<g><line x1="208" y1="262" x2="236" y2="196" stroke="#8b5a2b" stroke-width="6" stroke-linecap="round"/>${star5(238, 186, 18, '#ffd23f')}</g>`,
      };
    default:
      // 본체(나): 하트 배지
      return {
        head: '',
        hand: `<path d="M150 236 c-8 -10 -22 -6 -22 4 c0 10 22 22 22 22 c0 0 22 -12 22 -22 c0 -10 -14 -14 -22 -4 z" fill="#ff7a9a" stroke="#2a1e2e" stroke-width="3"/>`,
      };
  }
}

function hatSkin(id, hair) {
  switch (id) {
    case 'hat_flower':
      return `<g transform="translate(200 96)">${[0, 72, 144, 216, 288]
        .map((a) => `<circle cx="${(12 * Math.cos((a * Math.PI) / 180)).toFixed(1)}" cy="${(12 * Math.sin((a * Math.PI) / 180)).toFixed(1)}" r="9" fill="#ff9ec4" stroke="#2a1e2e" stroke-width="2"/>`)
        .join('')}<circle r="7" fill="#ffd23f" stroke="#2a1e2e" stroke-width="2"/></g>`;
    case 'hat_cat':
      return `<g stroke="#2a1e2e" stroke-width="3"><polygon points="96,104 92,46 136,80" fill="${hair}"/><polygon points="204,104 208,46 164,80" fill="${hair}"/><polygon points="102,92 100,62 124,80" fill="#ffb3c6" stroke="none"/><polygon points="198,92 200,62 176,80" fill="#ffb3c6" stroke="none"/></g>`;
    case 'hat_headphone':
      return `<g><path d="M86 140 Q86 56 150 56 Q214 56 214 140" stroke="#2a1e2e" stroke-width="12" fill="none"/><rect x="72" y="120" width="26" height="46" rx="10" fill="#ff5a7a" stroke="#2a1e2e" stroke-width="3"/><rect x="202" y="120" width="26" height="46" rx="10" fill="#ff5a7a" stroke="#2a1e2e" stroke-width="3"/></g>`;
    case 'hat_wizard':
      return `<g stroke="#2a1e2e" stroke-width="3"><polygon points="150,4 104,92 196,92" fill="#6a3fc1"/><path d="M160 4 q20 4 26 22" fill="none"/><ellipse cx="150" cy="94" rx="78" ry="14" fill="#56358f"/>${star5(150, 58, 9, '#ffd23f')}</g>`;
    case 'hat_crown':
      return `<g><polygon points="104,96 104,56 124,76 150,44 176,76 196,56 196,96" fill="#ffd23f" stroke="#2a1e2e" stroke-width="3"/><circle cx="150" cy="78" r="6" fill="#ff5a7a" stroke="#2a1e2e" stroke-width="2"/><circle cx="124" cy="86" r="4" fill="#4fcfae"/><circle cx="176" cy="86" r="4" fill="#4fcfae"/></g>`;
    default:
      return '';
  }
}

// 헤어스타일: back은 몸 뒤, front는 얼굴 위
function hairSvg(id, h) {
  const st = `fill="${h}" stroke="#2a1e2e" stroke-width="3"`;
  const mirror = (d) => `<path d="${d}" ${st}/><path d="${d}" ${st} transform="translate(300 0) scale(-1 1)"/>`;
  const bangs = `<path d="M88 140 Q90 74 150 72 Q210 74 212 140 Q196 112 172 114 Q162 98 150 114 Q136 100 126 116 Q104 112 88 140 Z" ${st}/>`;
  const cap = `<ellipse cx="150" cy="134" rx="72" ry="68" ${st}/>`;
  switch (id) {
    case 'hair_twin':
      return {
        back: cap + mirror('M88 112 Q36 140 50 226 Q64 250 82 226 Q72 172 100 132 Z'),
        front: bangs + `<g fill="#ff7a9a" stroke="#2a1e2e" stroke-width="2"><circle cx="90" cy="116" r="9"/><circle cx="210" cy="116" r="9"/></g>`,
      };
    case 'hair_bob':
      return {
        back: `<path d="M78 140 Q76 66 150 64 Q224 66 222 140 L226 206 Q190 214 150 206 Q110 214 74 206 Z" ${st}/>`,
        front: `<path d="M86 140 Q86 74 150 72 Q214 74 214 140 Q212 126 204 124 L96 124 Q88 126 86 140 Z" ${st}/>` + mirror('M88 126 L80 202 Q94 210 106 200 L104 128 Z'),
      };
    case 'hair_long':
      return {
        back: `<path d="M78 140 Q76 64 150 62 Q224 64 222 140 L236 290 Q150 304 64 290 Z" ${st}/>`,
        front: `<path d="M86 150 Q84 72 150 70 Q216 72 214 150 Q204 104 150 94 Q96 104 86 150 Z" ${st}/>` + mirror('M90 128 Q78 200 94 252 L110 248 Q98 190 108 124 Z'),
      };
    case 'hair_sport':
      return {
        back: `<ellipse cx="150" cy="130" rx="64" ry="58" ${st}/>`,
        front: `<path d="M90 130 Q90 78 150 76 Q210 78 210 130 Q198 104 150 102 Q102 104 90 130 Z" ${st}/>`,
      };
    case 'hair_dandy':
      return {
        back: `<ellipse cx="150" cy="132" rx="68" ry="62" ${st}/>`,
        front: `<path d="M86 150 Q82 70 150 66 Q218 68 214 140 Q208 116 194 108 Q160 118 104 148 Q94 148 86 150 Z" ${st}/><path d="M120 92 Q160 80 200 100" stroke="#2a1e2e" stroke-width="2" fill="none" opacity="0.45"/>`,
      };
    case 'hair_perm':
      return {
        back: `<path d="M76 150 Q72 64 150 62 Q228 64 224 150 Q228 190 206 200 L94 200 Q72 190 76 150 Z" ${st}/>`,
        front:
          `<path d="M84 148 Q82 70 150 68 Q218 70 216 148 Q208 126 198 130 Q190 106 172 118 Q160 98 146 118 Q130 100 120 120 Q104 108 100 132 Q92 128 84 148 Z" ${st}/>` +
          [[84, 168, 14], [216, 168, 14], [88, 192, 11], [212, 192, 11]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" ${st}/>`).join(''),
      };
    case 'hair_pony':
      return {
        back: cap + `<path d="M198 92 Q268 108 250 214 Q240 240 226 216 Q244 150 188 118 Z" ${st}/>`,
        front: `<path d="M88 138 Q88 72 150 70 Q212 72 212 138 Q192 98 150 98 Q108 98 88 138 Z" ${st}/><circle cx="204" cy="100" r="9" fill="#ff7a9a" stroke="#2a1e2e" stroke-width="2"/>`,
      };
    case 'hair_afro': {
      const puffs = [];
      for (let a = 150; a <= 390; a += 24) {
        const r = (a * Math.PI) / 180;
        puffs.push(`<circle cx="${(150 + 72 * Math.cos(r)).toFixed(1)}" cy="${(128 + 64 * Math.sin(r)).toFixed(1)}" r="28" ${st}/>`);
      }
      return {
        back: puffs.join('') + `<ellipse cx="150" cy="128" rx="80" ry="70" fill="${h}"/>`,
        front: [100, 124, 150, 176, 200].map((x, i) => `<circle cx="${x}" cy="${i % 2 ? 96 : 102}" r="17" ${st}/>`).join(''),
      };
    }
    case 'hair_wolf':
      return {
        back: `<path d="M78 140 Q76 66 150 64 Q224 66 222 140 L228 198 L210 186 L214 214 L194 196 L106 196 L86 214 L90 186 L72 198 Z" ${st}/>`,
        front: `<path d="M86 146 Q84 70 150 68 Q216 70 214 146 L204 116 L194 136 L182 110 L168 130 L152 108 L138 130 L124 110 L112 134 L98 116 Z" ${st}/>`,
      };
    default:
      return { back: cap, front: bangs };
  }
}

function faceSkin(id) {
  switch (id) {
    case 'face_blush':
      return `<g fill="#ff5a7a">${[110, 190].map((x) => `<path d="M${x} 176 c-4 -6 -12 -3 -12 2 c0 5 12 11 12 11 c0 0 12 -6 12 -11 c0 -5 -8 -8 -12 -2 z"/>`).join('')}</g>`;
    case 'face_glasses':
      return `<g fill="none" stroke="#2a1e2e" stroke-width="4"><circle cx="126" cy="150" r="18"/><circle cx="174" cy="150" r="18"/><path d="M144 148 q6 -5 12 0"/></g>`;
    case 'face_sunglasses':
      return `<g><rect x="104" y="136" width="42" height="26" rx="8" fill="#1a1a24"/><rect x="154" y="136" width="42" height="26" rx="8" fill="#1a1a24"/><path d="M146 146 h8" stroke="#1a1a24" stroke-width="5"/><path d="M112 142 l10 0 M162 142 l10 0" stroke="#fff" stroke-width="3" opacity="0.7"/></g>`;
    default:
      return '';
  }
}

export function illustrationSvg({ kind = 'body', color = '#3aa67a', hair = '#5b3a29', stage = 1, equip = {}, world = 'village', uid = 'ill' } = {}) {
  const outfit = skinById(equip.outfit);
  const body = outfit?.color || color;
  const pants = shade(body, -70);
  const hasHat = !!equip.hat;
  const prop = classProps(kind, hasHat, body);
  const hairArt = hairSvg(equip.hair, hair);
  const skin = '#ffe0c4';
  const W = 300;
  const H = 340;

  const aura =
    stage >= 3
      ? `<defs><radialGradient id="aura-${uid}"><stop offset="0" stop-color="#fff6a0" stop-opacity="0.9"/><stop offset="1" stop-color="#fff6a0" stop-opacity="0"/></radialGradient></defs><circle cx="150" cy="190" r="140" fill="url(#aura-${uid})" class="glow"/>`
      : '';
  const cape = stage >= 3 ? `<path d="M104 206 Q70 270 84 304 L216 304 Q230 270 196 206 Z" fill="${shade(body, -40)}" stroke="#2a1e2e" stroke-width="3"/>` : '';
  const sparkles =
    stage >= 2
      ? sparkle(52, 120, 1.1) + sparkle(250, 230, 0.9) + sparkle(64, 270, 0.7, '#fff') + (stage >= 3 ? sparkle(246, 104, 1.3) + sparkle(40, 196, 1) : '')
      : '';

  return `<svg class="illust" viewBox="0 0 ${W} ${H}" role="img" aria-label="캐릭터 일러스트">
    ${sceneInner(world, W, H, uid)}
    ${aura}
    <ellipse cx="150" cy="306" rx="62" ry="10" fill="#000" opacity="0.18"/>
    <g class="illu-char">
      ${hairArt.back}
      ${cape}
      <!-- 다리 -->
      <rect x="124" y="262" width="22" height="40" rx="8" fill="${pants}" stroke="#2a1e2e" stroke-width="3"/>
      <rect x="154" y="262" width="22" height="40" rx="8" fill="${pants}" stroke="#2a1e2e" stroke-width="3"/>
      <ellipse cx="133" cy="302" rx="16" ry="8" fill="#3a2a2e"/><ellipse cx="167" cy="302" rx="16" ry="8" fill="#3a2a2e"/>
      <!-- 몸통 -->
      <path d="M112 206 Q150 192 188 206 L198 272 Q150 284 102 272 Z" fill="${body}" stroke="#2a1e2e" stroke-width="3"/>
      <path d="M134 202 L150 222 L166 202" fill="#fffaf0" stroke="#2a1e2e" stroke-width="3"/>
      <!-- 팔 -->
      <path d="M114 214 Q92 232 94 252" stroke="${body}" stroke-width="18" fill="none" stroke-linecap="round"/>
      <path d="M186 214 Q208 232 206 252" stroke="${body}" stroke-width="18" fill="none" stroke-linecap="round"/>
      <circle cx="94" cy="256" r="11" fill="${skin}" stroke="#2a1e2e" stroke-width="3"/>
      <circle cx="206" cy="256" r="11" fill="${skin}" stroke="#2a1e2e" stroke-width="3"/>
      <!-- 얼굴 + 앞머리 -->
      <circle cx="150" cy="146" r="60" fill="${skin}" stroke="#2a1e2e" stroke-width="3"/>
      ${hairArt.front}
      <!-- 눈 -->
      <g class="eyes">
        <ellipse cx="126" cy="152" rx="9" ry="12" fill="#2a1e2e"/><ellipse cx="174" cy="152" rx="9" ry="12" fill="#2a1e2e"/>
        <circle cx="129" cy="147" r="3.5" fill="#fff"/><circle cx="177" cy="147" r="3.5" fill="#fff"/>
        <circle cx="124" cy="157" r="1.8" fill="#fff"/><circle cx="172" cy="157" r="1.8" fill="#fff"/>
      </g>
      <ellipse cx="110" cy="172" rx="10" ry="5" fill="#ff9eae" opacity="0.75"/><ellipse cx="190" cy="172" rx="10" ry="5" fill="#ff9eae" opacity="0.75"/>
      <path d="M142 172 Q150 180 158 172" stroke="#c0485a" stroke-width="3" fill="none" stroke-linecap="round"/>
      ${faceSkin(equip.face)}
      ${prop.head}
      ${hatSkin(equip.hat, hair)}
      ${prop.hand}
    </g>
    ${sparkles}
  </svg>`;
}
