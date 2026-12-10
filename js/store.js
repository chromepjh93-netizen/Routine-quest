// 상태 저장소: 폰(브라우저) 안의 localStorage에 저장

import { DEFAULT_REWARDS, DEFAULT_SLEEP } from './data.js';

const KEY = 'routine-quest-v1';

export function uid() {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}

export function freshState() {
  return {
    version: 1,
    onboarded: false,
    player: { name: '', level: 1, xp: 0, gold: 0, fatigue: 0 },
    characters: [],
    quests: [],
    rewards: DEFAULT_REWARDS.map((r) => ({ id: uid(), ...r })),
    purchases: [],
    days: {},
    // structuredClone은 오래된 iOS에 없어서 JSON으로 복사
    settings: { sleep: JSON.parse(JSON.stringify(DEFAULT_SLEEP)), startDate: null, dayStartHour: 5 },
    timer: null,
    log: [],
    wardrobe: [], // 산 스킨 id 목록
    world: { current: 'village' },
    wheels: { preset: 'lunch', lists: {}, last: null, lastBonusDay: null },
    lucky: { lastDay: null },
  };
}

let state = null;
const listeners = new Set();

// 저장 상태: 기록이 실제로 남고 있는지 화면에 알려주기 위해 기억
// 폴더 파일 백업(server.py)은 내 컴퓨터에서 띄웠을 때만 씀. 배포된 링크에서는 각 기기 브라우저에만 저장
export const IS_LOCAL = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(location.hostname);
export const health = { ok: true, error: '', lastSavedAt: null, loadedFrom: 'new', file: IS_LOCAL ? 'unknown' : 'off', fileSavedAt: null };

function checkStorage() {
  try {
    localStorage.setItem('__rq_test', '1');
    const ok = localStorage.getItem('__rq_test') === '1';
    localStorage.removeItem('__rq_test');
    return ok;
  } catch (e) {
    health.error = e?.name || 'Error';
    return false;
  }
}

export function load() {
  health.ok = checkStorage();
  try {
    const raw = localStorage.getItem(KEY);
    state = raw ? { ...freshState(), ...JSON.parse(raw) } : freshState();
    health.loadedFrom = raw ? 'saved' : 'new';
  } catch (e) {
    state = freshState();
    health.ok = false;
    health.error = e?.name || 'Error';
  }
  // 브라우저에게 "이 기록은 지우지 말아줘" 요청 (지원하는 곳에서만)
  try {
    navigator.storage?.persist?.();
  } catch {
    /* 지원 안 함 */
  }
  return state;
}

export function get() {
  return state;
}

export function save() {
  state.savedAt = Date.now();
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    // 실제로 저장됐는지 다시 읽어서 확인
    health.ok = localStorage.getItem(KEY) !== null;
    if (health.ok) {
      health.lastSavedAt = Date.now();
      health.error = '';
    }
  } catch (e) {
    // 저장 공간이 없거나 막힌 경우: 화면은 계속 동작하고 경고를 띄움
    health.ok = false;
    health.error = e?.name || 'Error';
  }
  queueFileSave();
}

// ---------- 폴더 파일 백업 (server.py로 켰을 때만) ----------
// 브라우저 기록이 지워져도 프로젝트 폴더의 data/save.json 에서 되살림

let fileTimer = null;
function queueFileSave(force = false) {
  if (health.file === 'off') return;
  clearTimeout(fileTimer);
  fileTimer = setTimeout(() => pushFile(force), force ? 0 : 400);
}

async function pushFile(force = false) {
  try {
    const res = await fetch('api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state, force }),
      keepalive: true,
    });
    if (res.status === 404 || res.status === 501) {
      health.file = 'off'; // python -m http.server 처럼 저장 기능이 없는 서버
      return;
    }
    const body = await res.json().catch(() => ({}));
    if (res.ok) {
      health.file = 'ok';
      health.fileSavedAt = Date.now();
    } else if (res.status === 409 && body.state) {
      // 폴더에 더 최신(또는 진짜) 기록이 있으면 그걸로 되돌림
      adopt(body.state, 'file');
    }
  } catch {
    health.file = 'off';
  }
}

function adopt(saved, from) {
  state = { ...freshState(), ...saved };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* 무시 */
  }
  health.loadedFrom = from;
  listeners.forEach((l) => l(state));
}

// 다른 창(탭)이 더 최근에 저장했으면 그 기록으로 바꿈 (같은 크롬 프로필끼리)
function freshenFromLocal() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return false;
    const saved = JSON.parse(raw);
    if ((saved.savedAt || 0) > (state.savedAt || 0)) {
      state = { ...freshState(), ...saved };
      health.loadedFrom = 'saved';
      return true;
    }
  } catch {
    /* 무시 */
  }
  return false;
}

// 다른 창에서 저장하면 이 창도 바로 따라감
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY && freshenFromLocal()) listeners.forEach((l) => l(state));
  });
}

// 앱을 열 때·다시 볼 때: 폴더 기록과 비교해서 최신 것으로 맞춤
export async function sync() {
  if (freshenFromLocal()) listeners.forEach((l) => l(state));
  if (!IS_LOCAL) return false;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 2000);
  try {
    const res = await fetch('api/load', { signal: ctrl.signal, cache: 'no-store' });
    if (!res.ok) {
      health.file = 'off';
      return false;
    }
    const { state: saved } = await res.json();
    health.file = 'ok';
    const localEmpty = !state.onboarded;
    if (saved && saved.version === 1 && saved.onboarded && (localEmpty || (saved.savedAt || 0) > (state.savedAt || 0))) {
      adopt(saved, 'file');
      return true;
    }
    if (state.onboarded && (!saved || (state.savedAt || 0) > (saved.savedAt || 0))) queueFileSave();
    return false;
  } catch {
    health.file = 'off';
    return false;
  } finally {
    clearTimeout(t);
  }
}

// 상태를 바꾸고 저장한 뒤 화면을 다시 그림
export function update(fn) {
  // 오래된 화면에서 눌러도 최신 기록 위에 더하도록 먼저 맞춤
  freshenFromLocal();
  fn(state);
  save();
  listeners.forEach((l) => l(state));
}

export function subscribe(fn) {
  listeners.add(fn);
}

export function reset() {
  state = freshState();
  save();
  queueFileSave(true);
  listeners.forEach((l) => l(state));
}

export function exportJson(compact = false) {
  return compact ? JSON.stringify(state) : JSON.stringify(state, null, 2);
}

export function importJson(text) {
  // 앞뒤 공백·BOM, 메신저로 옮기며 붙은 군더더기를 걷어내고 { ... } 부분만 읽음
  let s = String(text).replace(/^\uFEFF/, '').trim();
  const a = s.indexOf('{');
  const b = s.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('백업 내용이 아니에요');
  s = s.slice(a, b + 1);
  let parsed;
  try {
    parsed = JSON.parse(s);
  } catch {
    try {
      parsed = JSON.parse(s.replace(/[\u201C\u201D]/g, '"')); // 둥근 따옴표로 바뀐 경우
    } catch {
      throw new Error('백업 내용이 잘렸거나 바뀌었어요');
    }
  }
  if (!parsed || parsed.version !== 1 || !parsed.player) throw new Error('루틴 퀘스트 백업이 아니에요');
  state = { ...freshState(), ...parsed };
  save();
  queueFileSave(true);
  listeners.forEach((l) => l(state));
}
