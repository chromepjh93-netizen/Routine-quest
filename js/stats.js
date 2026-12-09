// 기록 화면: 하루/주/월 단위로 영역별 소요 시간 계산

import { CLASSES } from './data.js';
import { addDays, keyToDate, minutesOfGameDay, dayAchieved } from './game.js';

const pad = (n) => String(n).padStart(2, '0');
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function periodRange(kind, anchorKey, offset = 0) {
  if (kind === 'day') {
    const k = addDays(anchorKey, offset);
    const d = keyToDate(k);
    return { keys: [k], label: `${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]})` };
  }
  if (kind === 'week') {
    const d = keyToDate(anchorKey);
    const back = (d.getDay() + 6) % 7; // 월요일 시작
    const mon = addDays(anchorKey, -back + offset * 7);
    const keys = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
    const a = keyToDate(keys[0]);
    const b = keyToDate(keys[6]);
    return { keys, label: `${a.getMonth() + 1}/${a.getDate()} ~ ${b.getMonth() + 1}/${b.getDate()}` };
  }
  const d = keyToDate(anchorKey);
  const first = new Date(d.getFullYear(), d.getMonth() + offset, 1);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const keys = Array.from({ length: days }, (_, i) => toKey(new Date(first.getFullYear(), first.getMonth(), i + 1)));
  return { keys, label: `${first.getFullYear()}년 ${first.getMonth() + 1}월` };
}

function areaInfo(state, id) {
  if (id === 'body') return { name: `${state.player.name} 생활·휴식`, emoji: '🧑', color: '#3aa67a' };
  if (id === 'free') return { name: '자유 집중', emoji: '🔥', color: '#ff8a3d' };
  if (id === 'breaks') return { name: '휴식 타이머', emoji: '💤', color: '#7fc8a9' };
  const ch = state.characters.find((c) => c.id === id);
  if (!ch) return { name: '떠난 캐릭터', emoji: '👋', color: '#9a8a92' };
  return { name: ch.name, emoji: ch.emoji, color: ch.color || CLASSES[ch.classId]?.color || '#4a7bd1' };
}

export function aggregate(state, keys) {
  const areas = {};
  const types = { focus: { minutes: 0, count: 0 }, routine: { minutes: 0, count: 0 }, rest: { minutes: 0, count: 0 } };
  const perDay = [];
  const entries = [];
  let xp = 0;
  let gold = 0;
  let achieved = 0;
  const wakes = [];
  const sleeps = [];

  const add = (areaId, type, minutes, dayAcc, entry) => {
    if (!areas[areaId]) areas[areaId] = { id: areaId, ...areaInfo(state, areaId), minutes: 0, count: 0 };
    areas[areaId].minutes += minutes;
    areas[areaId].count += 1;
    if (types[type]) {
      types[type].minutes += minutes;
      types[type].count += 1;
    }
    dayAcc.byArea[areaId] = (dayAcc.byArea[areaId] || 0) + minutes;
    dayAcc.total += minutes;
    if (entry) entries.push(entry);
  };

  keys.forEach((k) => {
    const day = state.days[k];
    const acc = { key: k, byArea: {}, total: 0, count: 0 };
    if (day) {
      if (dayAchieved(day)) achieved += 1;
      if (day.wakeAt) wakes.push(minutesOfGameDay(new Date(day.wakeAt), k));
      if (day.sleepAt) sleeps.push(minutesOfGameDay(new Date(day.sleepAt), k));
      day.completed.forEach((rec) => {
        const q = state.quests.find((x) => x.id === rec.questId);
        const minutes = rec.minutes ?? q?.minutes ?? 0;
        const type = rec.type || q?.type || 'routine';
        const area = rec.charId || 'body';
        xp += rec.xp;
        gold += rec.gold;
        acc.count += 1;
        add(area, type, minutes, acc, { at: rec.at, title: rec.title || q?.title || '(삭제된 퀘스트)', minutes, type, area });
      });
      (day.free || []).forEach((f) => add('free', 'focus', f.minutes, acc, { at: f.at, title: '자유 집중', minutes: f.minutes, type: 'focus', area: 'free' }));
      (day.breaks || []).forEach((b) => add('breaks', 'rest', b.minutes, acc, { at: b.at, title: '휴식 타이머', minutes: b.minutes, type: 'rest', area: 'breaks' }));
    }
    perDay.push(acc);
  });

  const avg = (arr) => (arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null);
  const list = Object.values(areas).sort((a, b) => b.minutes - a.minutes || b.count - a.count);
  const total = list.reduce((a, b) => a + b.minutes, 0);
  entries.sort((a, b) => a.at - b.at);
  return { areas: list, types, perDay, entries, total, xp, gold, achieved, avgWake: avg(wakes), avgSleep: avg(sleeps), questCount: perDay.reduce((a, d) => a + d.count, 0) };
}

export function fmtDur(min) {
  if (!min) return '0분';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}시간${m ? ` ${m}분` : ''}` : `${m}분`;
}
