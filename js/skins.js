// 꾸미기 아이템(스킨): 옷 색, 모자, 얼굴 장식
// 픽셀 캐릭터(sprites.js)와 일러스트(illust.js) 양쪽에서 같이 씀

export const SLOTS = {
  hair: { label: '헤어', emoji: '💇' },
  outfit: { label: '옷', emoji: '👕' },
  hat: { label: '머리', emoji: '🎩' },
  face: { label: '얼굴', emoji: '😎' },
};

export const SKINS = [
  // 헤어: 성별별 기본 3종(무료) + 상점 3종(성별 무관)
  { id: 'hair_twin', slot: 'hair', name: '양갈래', emoji: '🎀', cost: 0, gender: 'f' },
  { id: 'hair_bob', slot: 'hair', name: '단발', emoji: '💁', cost: 0, gender: 'f' },
  { id: 'hair_long', slot: 'hair', name: '긴 생머리', emoji: '👩', cost: 0, gender: 'f' },
  { id: 'hair_sport', slot: 'hair', name: '스포츠컷', emoji: '⚽', cost: 0, gender: 'm' },
  { id: 'hair_dandy', slot: 'hair', name: '댄디컷', emoji: '🧑', cost: 0, gender: 'm' },
  { id: 'hair_perm', slot: 'hair', name: '단발 펌', emoji: '🌀', cost: 0, gender: 'm' },
  { id: 'hair_pony', slot: 'hair', name: '포니테일', emoji: '🐴', cost: 120 },
  { id: 'hair_afro', slot: 'hair', name: '뽀글 파마', emoji: '☁️', cost: 180 },
  { id: 'hair_wolf', slot: 'hair', name: '울프컷', emoji: '🐺', cost: 220 },
  // 옷 (색만 바뀜)
  { id: 'outfit_pink', slot: 'outfit', name: '벚꽃 옷', emoji: '🌸', cost: 120, color: '#ff8fb8' },
  { id: 'outfit_mint', slot: 'outfit', name: '민트 후드', emoji: '🍃', cost: 120, color: '#4fcfae' },
  { id: 'outfit_black', slot: 'outfit', name: '시크 블랙', emoji: '🖤', cost: 200, color: '#4a4a5e' },
  { id: 'outfit_galaxy', slot: 'outfit', name: '은하 망토', emoji: '🌌', cost: 300, color: '#5a3fd1' },
  { id: 'outfit_gold', slot: 'outfit', name: '황금 갑옷', emoji: '🏆', cost: 450, color: '#e3b11f' },
  // 상점에서 못 사는 특별 보상
  { id: 'outfit_dragon', slot: 'outfit', name: '드래곤 비늘 망토', emoji: '🐉', cost: 0, color: '#2f8f6a', special: '주간 보스 4주 연속 처치' },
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

// 성별: 'f' 여자, 'm' 남자 (고르기 전이면 없음)
export const GENDERS = { f: { label: '여자', emoji: '👩' }, m: { label: '남자', emoji: '👨' } };
export const starterHairs = (gender) => SKINS.filter((k) => k.slot === 'hair' && k.gender && k.gender === gender);
export const isStarter = (k) => !!k?.gender;
export const defaultHair = (gender) => (gender === 'm' ? 'hair_dandy' : gender === 'f' ? 'hair_long' : 'hair_basic');
// 장착 정보에 헤어가 없으면 성별 기본 헤어를 채움
export const withHair = (equip, gender) => ({ ...(equip || {}), hair: equip?.hair || defaultHair(gender) });
// 이 사람이 쓸 수 있는 아이템인지 (산 것 + 내 성별 기본 헤어)
export const canWear = (s, k) => !!k && ((s.wardrobe || []).includes(k.id) || (isStarter(k) && k.gender === s.player.gender));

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
