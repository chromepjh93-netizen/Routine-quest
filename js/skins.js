// 꾸미기 아이템(스킨): 옷 색, 모자, 얼굴 장식
// 픽셀 캐릭터(sprites.js)와 일러스트(illust.js) 양쪽에서 같이 씀

export const SLOTS = {
  outfit: { label: '옷', emoji: '👕' },
  hat: { label: '머리', emoji: '🎩' },
  face: { label: '얼굴', emoji: '😎' },
};

export const SKINS = [
  // 옷 (색만 바뀜)
  { id: 'outfit_pink', slot: 'outfit', name: '벚꽃 옷', emoji: '🌸', cost: 120, color: '#ff8fb8' },
  { id: 'outfit_mint', slot: 'outfit', name: '민트 후드', emoji: '🍃', cost: 120, color: '#4fcfae' },
  { id: 'outfit_black', slot: 'outfit', name: '시크 블랙', emoji: '🖤', cost: 200, color: '#4a4a5e' },
  { id: 'outfit_galaxy', slot: 'outfit', name: '은하 망토', emoji: '🌌', cost: 300, color: '#5a3fd1' },
  { id: 'outfit_gold', slot: 'outfit', name: '황금 갑옷', emoji: '🏆', cost: 450, color: '#e3b11f' },
  // 머리
  { id: 'hat_flower', slot: 'hat', name: '꽃 핀', emoji: '🌼', cost: 100 },
  { id: 'hat_cat', slot: 'hat', name: '고양이 귀', emoji: '🐱', cost: 150 },
  { id: 'hat_headphone', slot: 'hat', name: '헤드폰', emoji: '🎧', cost: 180 },
  { id: 'hat_wizard', slot: 'hat', name: '마법사 모자', emoji: '🧙', cost: 250 },
  { id: 'hat_crown', slot: 'hat', name: '왕관', emoji: '👑', cost: 400 },
  // 얼굴
  { id: 'face_blush', slot: 'face', name: '하트 볼터치', emoji: '💗', cost: 80 },
  { id: 'face_glasses', slot: 'face', name: '동그란 안경', emoji: '👓', cost: 100 },
  { id: 'face_sunglasses', slot: 'face', name: '선글라스', emoji: '🕶️', cost: 160 },
];

export const skinById = (id) => SKINS.find((s) => s.id === id) || null;

// 16x16 픽셀 덧그림 (빈 줄은 생략 가능: 위에서부터 차례로 그림)
export const PIXEL = {
  hat_flower: ['................', '...........p....', '..........pyp...', '...........p....'],
  hat_cat: ['...kk......kk...', '...kpk....kpk...'],
  hat_headphone: ['.....kkkkkk.....', '....k......k....', '...k........k...', '..k..........k..', '..rr........rr..', '..rr........rr..'],
  hat_wizard: ['.......qqy......', '......qqqq......', '.....qqyqqq.....', '..qqqqqqqqqqqq..'],
  hat_crown: ['....y..yy..y....', '....yyyyyyyy....', '....yryyyyry....'],
  face_blush: ['', '', '', '', '', '', '', '....r......r....'],
  face_glasses: ['', '', '', '', '', '', '....kwk..kwk....'],
  face_sunglasses: ['', '', '', '', '', '', '....oookkooo....'],
};

export function equippedOf(target) {
  return target?.equip || {};
}
