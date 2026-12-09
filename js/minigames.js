// 미니게임: 돌림판, 하루 한 번 행운 상자

import { SKINS } from './skins.js';

export const WHEEL_PRESETS = {
  lunch: { name: '점심 메뉴', emoji: '🍚', items: ['김치찌개', '된장찌개', '비빔밥', '돈까스', '라멘', '샐러드', '김밥', '파스타'] },
  dinner: { name: '저녁 메뉴', emoji: '🍽️', items: ['삼겹살', '치킨', '초밥', '쌀국수', '떡볶이', '카레', '햄버거', '마라탕'] },
  rest: { name: '휴식 뭐하지', emoji: '💤', items: ['10분 산책', '스트레칭', '낮잠 20분', '음악 듣기', '차 한 잔', '창밖 보기'] },
  custom: { name: '내 돌림판', emoji: '🎲', items: ['선택지 1', '선택지 2', '선택지 3'] },
};

const COLORS = ['#ff8a3d', '#ffd23f', '#4fcfae', '#4a7bd1', '#ff8fb8', '#8a5bd1', '#7fd16a', '#ff6b6b', '#6ad7ff', '#e3b11f', '#c98aff', '#5fcf7a'];

const escSvg = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// 위쪽(12시) 화살표 기준으로 0번 칸부터 시계방향
export function wheelSvg(items, rotation = 0) {
  const n = Math.max(items.length, 1);
  const a = 360 / n;
  const R = 140;
  let segs = '';
  items.forEach((label, i) => {
    const s = ((i * a - 90) * Math.PI) / 180;
    const e = (((i + 1) * a - 90) * Math.PI) / 180;
    const large = a > 180 ? 1 : 0;
    const x1 = (150 + R * Math.cos(s)).toFixed(2);
    const y1 = (150 + R * Math.sin(s)).toFixed(2);
    const x2 = (150 + R * Math.cos(e)).toFixed(2);
    const y2 = (150 + R * Math.sin(e)).toFixed(2);
    const path = n === 1 ? `<circle cx="150" cy="150" r="${R}"` : `<path d="M150 150 L${x1} ${y1} A${R} ${R} 0 ${large} 1 ${x2} ${y2} Z"`;
    const mid = i * a + a / 2;
    const text = label.length > 6 ? label.slice(0, 6) + '…' : label;
    segs += `${path} fill="${COLORS[i % COLORS.length]}" stroke="#2a1e2e" stroke-width="3"/>
      <text transform="rotate(${mid} 150 150) translate(150 ${150 - R * 0.62})${mid > 90 && mid < 270 ? ' rotate(180)' : ''}" text-anchor="middle" dominant-baseline="middle" font-size="${n > 8 ? 13 : 15}" fill="#2a1e2e" style="font-family:var(--font)">${escSvg(text)}</text>`;
  });
  return `<div class="wheel-wrap">
    <div class="wheel-pointer">▼</div>
    <svg class="wheel" id="wheel" viewBox="0 0 300 300" style="transform:rotate(${rotation}deg)">
      ${segs}
      <circle cx="150" cy="150" r="18" fill="#fffaf0" stroke="#2a1e2e" stroke-width="3"/>
    </svg>
  </div>`;
}

// 당첨 칸을 정하고, 그 칸이 화살표에 오도록 돌릴 각도를 계산
export function planSpin(items, currentRotation) {
  const n = items.length;
  const idx = Math.floor(Math.random() * n);
  const a = 360 / n;
  const jitter = (Math.random() - 0.5) * a * 0.6;
  const target = 360 - (idx * a + a / 2) + jitter;
  const base = currentRotation - (((currentRotation % 360) + 360) % 360);
  return { idx, rotation: base + 360 * 6 + target };
}

// 행운 상자: 하루 한 번
export function openLuckyBox(owned) {
  const r = Math.random();
  if (r < 0.1) {
    const notOwned = SKINS.filter((s) => !owned.includes(s.id) && s.cost <= 250);
    if (notOwned.length) {
      const skin = notOwned[Math.floor(Math.random() * notOwned.length)];
      return { kind: 'skin', skin, text: `${skin.emoji} ${skin.name} 스킨 획득!` };
    }
  }
  if (r < 0.3) return { kind: 'xp', amount: 20, text: '✨ 경험치 +20' };
  if (r < 0.35) return { kind: 'gold', amount: 100, text: '💰 대박! 골드 +100' };
  const amount = 10 + Math.floor(Math.random() * 31);
  return { kind: 'gold', amount, text: `🪙 골드 +${amount}` };
}
