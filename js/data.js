// 게임에 쓰이는 기본 데이터: 직업, 퀘스트 템플릿, 보상, 수면 목표

export const CLASSES = {
  scholar: {
    id: 'scholar',
    name: '학자',
    emoji: '📚',
    desc: '꾸준히 연구하고 배우는 사람',
    stat: '지능',
    color: '#4a7bd1',
    dark: '#2f4f8f',
    hair: '#5b3a29',
    quests: [
      { title: '논문 초록 1편 읽기 (워밍업)', type: 'focus', minutes: 25, anchor: { offsetMin: 240, label: '기상 후 4시간 안' } },
      { title: '논문 정독 50분', type: 'focus', minutes: 50 },
      { title: '연구 노트 정리', type: 'focus', minutes: 25 },
      { title: '실험·분석 집중 블록', type: 'focus', minutes: 50 },
      { title: '논문 글쓰기 500단어', type: 'focus', minutes: 50 },
    ],
  },
  warrior: {
    id: 'warrior',
    name: '전사',
    emoji: '💪',
    desc: '몸을 단련하는 사람',
    stat: '힘',
    color: '#d1524a',
    dark: '#8f2f2f',
    hair: '#2b2b2b',
    quests: [
      { title: '스트레칭 10분', type: 'routine', minutes: 10, anchor: { offsetMin: 60, label: '기상 후 1시간 안' } },
      { title: '운동 세션 40분', type: 'focus', minutes: 40 },
      { title: '단백질 챙겨 먹기', type: 'routine', minutes: 0 },
    ],
  },
  strategist: {
    id: 'strategist',
    name: '전략가',
    emoji: '🎯',
    desc: '브랜딩과 콘텐츠를 기획하는 사람',
    stat: '창의',
    color: '#8a5bd1',
    dark: '#56358f',
    hair: '#d18a3a',
    quests: [
      { title: '레퍼런스 3개 수집', type: 'focus', minutes: 25 },
      { title: '콘텐츠 기획 1건', type: 'focus', minutes: 50 },
      { title: '콘텐츠 발행·기록', type: 'routine', minutes: 15 },
    ],
  },
  custom: {
    id: 'custom',
    name: '모험가',
    emoji: '✨',
    desc: '나만의 목표를 가진 사람',
    stat: '의지',
    color: '#3aa67a',
    dark: '#246b4e',
    hair: '#6b4a2b',
    quests: [],
  },
};

// 본체(나)에게 붙는 생활·휴식 퀘스트
export const BODY_QUESTS = [
  { title: '물 한 잔 + 햇빛 5분', type: 'routine', minutes: 5, anchor: { offsetMin: 30, label: '기상 후 30분 안' } },
  { title: '제대로 된 식사 하기', type: 'routine', minutes: 0 },
  { title: '책상·방 5분 정리', type: 'routine', minutes: 5 },
  { title: '10분 산책', type: 'rest', minutes: 10 },
  { title: '낮잠 20분', type: 'rest', minutes: 20 },
  { title: '스트레칭·눈 휴식 5분', type: 'rest', minutes: 5 },
];

export const DEFAULT_REWARDS = [
  { title: '게임 1판', emoji: '🎮', cost: 100 },
  { title: '간식 하나', emoji: '🍪', cost: 80 },
  { title: '넷플릭스 1편', emoji: '📺', cost: 150 },
  { title: '카페 가기', emoji: '☕', cost: 200 },
];

// 요일별 목표 (0=일 ... 6=토). 취침은 그날 밤 기준 분(24:00 = 1440)
export const DEFAULT_SLEEP = {
  // 새로 시작하는 사람의 기본값 (시작 화면에서 각자 바꿈)
  startBed: 25 * 60, // 지금 평균: 새벽 1시
  startWake: 9 * 60, // 지금 평균: 오전 9시
  stepMin: 15, // 매주 당기는 시간
  bed: [1440, 1440, 1440, 1440, 1440, 1440, 1440], // 매일 자정
  wake: [480, 480, 480, 480, 480, 480, 480], // 매일 8시
};

export const TYPE_INFO = {
  focus: { label: '집중', emoji: '🔥' },
  routine: { label: '생활', emoji: '🌱' },
  rest: { label: '휴식', emoji: '💤' },
};

export const MOODS = [
  { id: 'great', emoji: '😆', label: '최고' },
  { id: 'good', emoji: '🙂', label: '좋음' },
  { id: 'meh', emoji: '😐', label: '그럭저럭' },
  { id: 'low', emoji: '😩', label: '최악' },
];

export const DAY_GOAL = { normal: 5, minimal: 3 };
