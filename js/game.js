// 게임 규칙: 하루 경계, 경험치, 피로도, 수면 목표, 스트릭

import { CLASSES, BODY_QUESTS, DAY_GOAL } from './data.js';
import { uid } from './store.js';

// ---------- 시간 ----------

const pad = (n) => String(n).padStart(2, '0');

// 게임의 하루는 새벽 5시에 바뀜 (새벽 3시에 자도 그날로 기록)
export function dayKey(date = new Date(), dayStartHour = 5) {
  const d = new Date(date.getTime() - dayStartHour * 3600 * 1000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function keyToDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key, n) {
  const d = keyToDate(key);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// 그날 0시부터 몇 분 지났는지 (다음날 새벽 2시 = 26*60)
export function minutesOfGameDay(date, key) {
  return Math.round((date.getTime() - keyToDate(key).getTime()) / 60000);
}

export function fmtMin(min) {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const ampm = h < 12 ? '오전' : '오후';
  const hh = h % 12 === 0 ? 12 : h % 12;
  if (h === 0) return `밤 12:${pad(m % 60)}`;
  if (h < 5) return `새벽 ${hh}:${pad(m % 60)}`;
  return `${ampm} ${hh}:${pad(m % 60)}`;
}

export function fmtClock(ts) {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];
export function weekdayName(key) {
  return WEEKDAY[keyToDate(key).getDay()];
}

// ---------- 레벨 ----------

export function xpToNext(level) {
  return 60 + (level - 1) * 30;
}

// 경험치를 더하고 레벨업 횟수를 돌려줌
// addXp의 반대: 경험치를 빼고, 모자라면 레벨을 내림 (Lv.1 아래로는 안 내려감)
export function removeXp(target, amount) {
  target.xp -= amount;
  while (target.xp < 0 && target.level > 1) {
    target.level -= 1;
    target.xp += xpToNext(target.level);
  }
  target.xp = Math.max(0, target.xp);
}

export function addXp(target, amount) {
  target.xp += amount;
  let ups = 0;
  while (target.xp >= xpToNext(target.level)) {
    target.xp -= xpToNext(target.level);
    target.level += 1;
    ups += 1;
  }
  return ups;
}

export function stageOf(level) {
  if (level >= 10) return 3;
  if (level >= 5) return 2;
  return 1;
}

// ---------- 퀘스트 보상 ----------

export function baseXp(q) {
  if (q.type === 'focus') return Math.max(10, Math.round((q.minutes || 25) * 0.8));
  if (q.type === 'rest') return 10;
  return 10;
}

export function fatigueDelta(q) {
  if (q.type === 'focus') return Math.round(((q.minutes || 25) / 50) * 20);
  if (q.type === 'rest') return -Math.max(15, Math.round((q.minutes || 10) * 1.5));
  return 2;
}

// 피로도가 높으면 집중 퀘스트 경험치가 줄어듦 → 쉬게 만드는 장치
export function fatigueMultiplier(fatigue, type) {
  if (type !== 'focus') return 1;
  if (fatigue >= 80) return 0.5;
  if (fatigue >= 60) return 0.8;
  return 1;
}

export function fatigueLabel(f) {
  if (f >= 80) return { text: '지침 — 집중 경험치 50%', tone: 'bad' };
  if (f >= 60) return { text: '피곤함 — 집중 경험치 80%', tone: 'warn' };
  if (f >= 30) return { text: '적당함', tone: 'ok' };
  return { text: '쌩쌩함', tone: 'good' };
}

// ---------- 하루 기록 ----------

export function ensureDay(state, key) {
  if (!state.days[key]) {
    state.days[key] = { wakeAt: null, sleepAt: null, mood: null, completed: [], review: null, focusMin: 0 };
  }
  return state.days[key];
}

export function isDone(day, questId) {
  return !!day?.completed.some((c) => c.questId === questId);
}

// 같은 퀘스트를 오늘 몇 번 했는지 ('한 번 더' 기능)
export function doneCount(day, questId) {
  return day ? day.completed.filter((c) => c.questId === questId).length : 0;
}

export function dayGoal(day) {
  return day?.mood === 'low' ? DAY_GOAL.minimal : DAY_GOAL.normal;
}

export function dayAchieved(day) {
  // '한 번 더'로 반복한 것도 목표 개수에 포함
  return !!day && day.completed.length >= dayGoal(day);
}

export function streak(state, todayKey) {
  let n = 0;
  let k = dayAchieved(state.days[todayKey]) ? todayKey : addDays(todayKey, -1);
  while (dayAchieved(state.days[k])) {
    n += 1;
    k = addDays(k, -1);
  }
  return n;
}

// ---------- 수면 목표 (매주 조금씩 당기기) ----------

export function weeksSinceStart(state, key) {
  const start = state.settings.startDate || key;
  const diff = (keyToDate(key) - keyToDate(start)) / 86400000;
  return Math.max(0, Math.floor(diff / 7));
}

export function sleepTargets(state, key) {
  const s = state.settings.sleep;
  const w = weeksSinceStart(state, key);
  const wd = keyToDate(key).getDay();
  const finalBed = s.bed[wd];
  const finalWake = s.wake[wd];
  // 다음날 기상 목표를 보고 오늘 밤 취침 목표를 정함
  const tomorrowWd = (wd + 1) % 7;
  const bed = Math.max(finalBed, s.startBed - s.stepMin * w);
  const wake = Math.max(finalWake, s.startWake - s.stepMin * w);
  const tomorrowWake = Math.max(s.wake[tomorrowWd], s.startWake - s.stepMin * w);
  return { bed, wake, finalBed, finalWake, tomorrowWake, week: w };
}

// ---------- 행동 ----------

function logEvent(state, text) {
  state.log.unshift({ at: Date.now(), text });
  state.log = state.log.slice(0, 80);
}

export function createCharacter(state, classId, opts = {}) {
  const cls = CLASSES[classId];
  const ch = {
    id: uid(),
    classId,
    name: opts.name || cls.name,
    emoji: opts.emoji || cls.emoji,
    color: opts.color || cls.color,
    level: 1,
    xp: 0,
    createdAt: Date.now(),
  };
  state.characters.push(ch);
  cls.quests.forEach((q) => state.quests.push(makeQuest({ ...q, charId: ch.id })));
  return ch;
}

export function makeQuest({ title, type = 'focus', minutes = 25, charId = null, anchor = null }) {
  return { id: uid(), title, type, minutes: Number(minutes) || 0, charId, anchor, active: true, createdAt: Date.now() };
}

export function seedBodyQuests(state) {
  BODY_QUESTS.forEach((q) => state.quests.push(makeQuest({ ...q, charId: null })));
}

export function wakeUp(state, now, key, mood) {
  const day = ensureDay(state, key);
  if (day.wakeAt) return null;
  day.wakeAt = now.getTime();
  day.mood = mood;
  const t = sleepTargets(state, key);
  const at = minutesOfGameDay(now, key);
  const result = { xp: 10, gold: 5, onTime: false, final: false, slept: null, ups: 0 };

  // 수면 시간으로 피로도 회복
  const prev = state.days[addDays(key, -1)];
  if (prev?.sleepAt) {
    const hours = (day.wakeAt - prev.sleepAt) / 3600000;
    result.slept = hours;
    state.player.fatigue = Math.max(0, Math.round(100 - hours * 12.5));
  } else {
    state.player.fatigue = Math.min(state.player.fatigue, 20);
  }

  if (at <= t.wake + 10) {
    result.onTime = true;
    result.xp += 20;
    result.gold += 10;
    if (at <= t.finalWake + 10) {
      result.final = true;
      result.xp += 10;
    }
  }
  state.player.gold += result.gold;
  result.ups = addXp(state.player, result.xp);
  logEvent(state, `기상 체크인 ${fmtClock(day.wakeAt)} (+${result.xp} XP)`);
  return result;
}

export function goToSleep(state, now, key) {
  const day = ensureDay(state, key);
  if (day.sleepAt) return null;
  day.sleepAt = now.getTime();
  const t = sleepTargets(state, key);
  const at = minutesOfGameDay(now, key);
  const result = { xp: 5, gold: 0, onTime: false, final: false, early: false, ups: 0 };
  // 목표 3시간 전보다 이르면 보너스 없음 (초저녁에 눌러서 보너스 받기 방지)
  if (at < t.bed - 180) result.early = true;
  else if (at <= t.bed + 10) {
    result.onTime = true;
    result.xp += 25;
    result.gold += 15;
    if (at <= t.finalBed + 10) {
      result.final = true;
      result.xp += 20;
    }
  }
  state.player.gold += result.gold;
  result.ups = addXp(state.player, result.xp);
  logEvent(state, `취침 체크인 ${fmtClock(day.sleepAt)} (+${result.xp} XP)`);
  return result;
}

export function completeQuest(state, questId, now, key, extra = {}) {
  const q = state.quests.find((x) => x.id === questId);
  const day = ensureDay(state, key);
  if (!q || (isDone(day, questId) && !extra.repeat)) return null;

  const mult = fatigueMultiplier(state.player.fatigue, q.type);
  let xp = Math.round(baseXp(q) * mult);
  let onTime = false;
  if (q.anchor && day.wakeAt && now.getTime() <= day.wakeAt + q.anchor.offsetMin * 60000) {
    onTime = true;
    xp = Math.round(xp * 1.2);
  }
  if (extra.timer) xp += 5; // 타이머로 집중하면 보너스
  const gold = Math.max(3, Math.round(xp / 2));

  state.player.fatigue = Math.max(0, Math.min(100, state.player.fatigue + fatigueDelta(q)));
  state.player.gold += gold;

  const ch = q.charId ? state.characters.find((c) => c.id === q.charId) : null;
  const target = ch || state.player;
  const ups = addXp(target, xp);
  // 캐릭터 퀘스트도 본체에 약간의 경험치
  const bodyUps = ch ? addXp(state.player, Math.round(xp * 0.25)) : 0;

  if (q.type === 'focus') day.focusMin += q.minutes || 0;
  // 기록 화면에서 영역별 시간을 계산할 수 있도록 시간·종류도 같이 남김
  day.completed.push({ questId, at: now.getTime(), xp, gold, charId: q.charId, minutes: q.minutes || 0, type: q.type, title: q.title });
  logEvent(state, `${q.title} 완료 (+${xp} XP, +${gold}G)`);
  const tickets = grantTickets(state, key, extra.timer ? `timer${now.getTime()}` : null);
  return { xp, gold, mult, onTime, ups, bodyUps, tickets, who: ch ? ch.name : state.player.name, level: target.level };
}

export function undoQuest(state, questId, key) {
  const day = state.days[key];
  if (!day) return;
  // 여러 번 했다면 가장 최근 것부터 취소
  let idx = -1;
  day.completed.forEach((c, i) => {
    if (c.questId === questId) idx = i;
  });
  if (idx < 0) return;
  const rec = day.completed[idx];
  const q = state.quests.find((x) => x.id === questId);
  state.player.gold = Math.max(0, state.player.gold - rec.gold);
  // 경험치를 되돌리고, 그 퀘스트로 레벨이 올랐다면 레벨도 내림
  const ch = rec.charId ? state.characters.find((c) => c.id === rec.charId) : null;
  if (ch) {
    removeXp(ch, rec.xp);
    removeXp(state.player, Math.round(rec.xp * 0.25)); // 캐릭터 퀘스트로 본체가 받은 보너스
  } else removeXp(state.player, rec.xp);
  if (q) {
    state.player.fatigue = Math.max(0, Math.min(100, state.player.fatigue - fatigueDelta(q)));
    if (q.type === 'focus') day.focusMin = Math.max(0, day.focusMin - (q.minutes || 0));
  }
  day.completed.splice(idx, 1);
}

// 뽀모도로 휴식을 끝까지 쉬면 피로 회복
export function finishBreak(state, minutes, key) {
  state.player.fatigue = Math.max(0, state.player.fatigue - Math.round(minutes * 3));
  const ups = addXp(state.player, 5);
  if (key) (ensureDay(state, key).breaks ||= []).push({ at: Date.now(), minutes });
  logEvent(state, `휴식 ${minutes}분 완료 (피로 -${Math.round(minutes * 3)})`);
  return { ups };
}

// 퀘스트 없이 타이머로 집중한 시간
export function freeFocus(state, minutes, key) {
  const xp = Math.round(minutes * 0.6);
  state.player.fatigue = Math.min(100, state.player.fatigue + Math.round((minutes / 50) * 20));
  const ups = addXp(state.player, xp);
  const day = ensureDay(state, key);
  day.focusMin += minutes;
  (day.free ||= []).push({ at: Date.now(), minutes });
  logEvent(state, `자유 집중 ${minutes}분 (+${xp} XP)`);
  const tickets = minutes >= 15 ? grantTickets(state, key, `timer${Date.now()}`) : 0;
  return { xp, ups, tickets };
}

export function buyReward(state, rewardId, key) {
  const r = state.rewards.find((x) => x.id === rewardId);
  if (!r || state.player.gold < r.cost) return null;
  state.player.gold -= r.cost;
  state.purchases.unshift({ rewardId, title: r.title, emoji: r.emoji, cost: r.cost, at: Date.now(), day: key });
  logEvent(state, `${r.emoji} ${r.title} 구매 (-${r.cost}G)`);
  return r;
}

export function submitReview(state, key, review) {
  const day = ensureDay(state, key);
  const first = !day.review;
  day.review = { ...review, at: Date.now() };
  if (!first) return { xp: 0, ups: 0 };
  const ups = addXp(state.player, 15);
  state.player.gold += 10;
  logEvent(state, '저녁 회고 작성 (+15 XP, +10G)');
  return { xp: 15, ups };
}

export function questsFor(state, charId) {
  return state.quests.filter((q) => q.active && q.charId === charId);
}

// ---------- 🎟️ 미니게임 플레이권 ----------
// 퀘스트 3개마다 1장, 하루 목표 달성 1장, 집중 타이머 완료 1장 (하루 최대 5장, 최대 5장까지 보관)

export const TICKET_MAX = 5;
export const TICKET_DAILY = 5;

export function ticketsOf(state) {
  return state.tickets?.n || 0;
}

export function grantTickets(state, key, extraReason = null) {
  const t = (state.tickets ||= { n: 0 });
  if (t.day !== key) {
    t.day = key;
    t.got = [];
  }
  const day = state.days[key];
  const reasons = [];
  for (let k = 3; k <= (day?.completed.length || 0); k += 3) reasons.push(`q${k}`);
  if (dayAchieved(day)) reasons.push('goal');
  if (extraReason) reasons.push(extraReason);
  let added = 0;
  for (const r of reasons) {
    if (t.got.includes(r) || t.got.length >= TICKET_DAILY) continue;
    t.got.push(r); // 취소 후 다시 해도 같은 이유로는 한 번만
    if (t.n < TICKET_MAX) {
      t.n += 1;
      added += 1;
    }
  }
  return added;
}

export function useTicket(state) {
  if (!ticketsOf(state)) return false;
  state.tickets.n -= 1;
  return true;
}

// ---------- 📝 어제의 약속 (어제 회고의 "내일 가장 먼저 할 것") ----------
export const PROMISE_FAST_MIN = 60; // 기상 후 이 안에 하면 보너스

export function promiseOf(state, key) {
  const t = state.days[addDays(key, -1)]?.review?.tomorrow;
  return t && String(t).trim() ? String(t).trim() : null;
}

export function keepPromise(state, key, now = new Date()) {
  const day = ensureDay(state, key);
  const text = promiseOf(state, key);
  if (!text || !day.wakeAt || day.promise) return null;
  const fast = now.getTime() - day.wakeAt <= PROMISE_FAST_MIN * 60000;
  const xp = fast ? 15 : 10;
  const gold = fast ? 10 : 5;
  state.player.gold += gold;
  const ups = addXp(state.player, xp);
  day.promise = { doneAt: now.getTime(), xp, gold, fast };
  // 퀘스트 1개로 쳐서 하루 목표에 들어감
  day.completed.push({ questId: 'promise', at: now.getTime(), xp, gold, charId: null, minutes: 0, type: 'routine', title: `아침 약속: ${text}` });
  logEvent(state, `📝 아침 약속 지킴 (+${xp} XP, +${gold}G)`);
  const tickets = grantTickets(state, key);
  return { xp, gold, fast, ups, tickets, level: state.player.level };
}

export function undoPromise(state, key) {
  const day = state.days[key];
  const p = day?.promise;
  if (!p) return;
  removeXp(state.player, p.xp);
  state.player.gold = Math.max(0, state.player.gold - p.gold);
  day.completed = day.completed.filter((c) => c.questId !== 'promise');
  delete day.promise;
  logEvent(state, '📝 아침 약속 완료 취소');
}
