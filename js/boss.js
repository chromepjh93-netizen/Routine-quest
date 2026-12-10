// 크루 보스: 평소 루틴(하루 기록)이 그대로 보스 데미지가 됨
// 서버(supabase/boss.sql의 claim_boss)도 똑같은 계산으로 보상을 확인하므로, 숫자를 바꿀 땐 두 곳을 같이 바꿔야 해요.

import * as G from './game.js';

// 일, 월, 화, 수, 목, 금, 토
export const DAILY_BOSSES = [
  { id: 'owl', name: '밤샘 올빼미', emoji: '🦉' },
  { id: 'slime', name: '늦잠 슬라임', emoji: '😴' },
  { id: 'ghost', name: '스크롤 유령', emoji: '📱' },
  { id: 'orc', name: '야식 오크', emoji: '🍜' },
  { id: 'golem', name: '소파 골렘', emoji: '🛋️' },
  { id: 'imp', name: '딴짓 임프', emoji: '🎮' },
  { id: 'fairy', name: '핑계 요정', emoji: '🌀' },
];

export const WEEKLY_BOSSES = [
  { id: 'dragon', name: '미루기 드래곤', emoji: '🐉' },
  { id: 'lich', name: '마감 리치', emoji: '💀' },
  { id: 'titan', name: '번아웃 타이탄', emoji: '🌋' },
  { id: 'spider', name: '완벽주의 거미여왕', emoji: '🕸️' },
];

export const HP_PER_MEMBER = { daily: 70, weekly: 420 };
export const DAILY_KILL_BONUS = 50; // 일일 보스를 잡은 날마다 주간 보스에 추가 데미지

export const REWARD = {
  daily: { kill: { gold: 45, xp: 25 }, fail: { gold: 15, xp: 8 }, mvp: 30 },
  weekly: { kill: { gold: 225, xp: 90 }, fail: { gold: 75, xp: 30 }, mvp: 75 },
};
export const STREAK_SKIN = 'outfit_dragon'; // 주간 보스 4주 연속 처치 보상

// 하루 기록 → 데미지
export function dmgOf(st) {
  if (!st) return 0;
  return st.done * 10 + (st.woke ? 20 : 0) + (st.achieved ? 30 : 0) + Math.min(Math.floor((st.focus_min || 0) / 10), 12) * 5;
}

// 그 주의 월요일
export function weekStart(key) {
  const wd = G.keyToDate(key).getDay(); // 0=일
  return G.addDays(key, -((wd + 6) % 7));
}

export const dailyBossOf = (day) => DAILY_BOSSES[G.keyToDate(day).getDay()];
export function weeklyBossOf(monday) {
  const weeks = Math.round((G.keyToDate(monday) - new Date(2024, 0, 1)) / (7 * 86400000)); // 2024-01-01은 월요일
  return WEEKLY_BOSSES[((weeks % 4) + 4) % 4];
}

const statOf = (stats, uid, day) => stats.find((x) => x.user_id === uid && x.day === day);

function result(by, hp) {
  const total = by.reduce((a, x) => a + x.dmg, 0);
  by.sort((a, b) => b.dmg - a.dmg);
  return { hp, total, by, killed: total >= hp, top: by[0]?.dmg || 0 };
}

export function dailyFight(memberIds, stats, day) {
  const hp = memberIds.length * HP_PER_MEMBER.daily;
  const by = memberIds.map((uid) => ({ uid, dmg: dmgOf(statOf(stats, uid, day)) }));
  return { kind: 'daily', period: day, boss: dailyBossOf(day), ...result(by, hp) };
}

export function weeklyFight(memberIds, stats, monday) {
  const hp = memberIds.length * HP_PER_MEMBER.weekly;
  const days = [...Array(7)].map((_, i) => G.addDays(monday, i));
  const by = memberIds.map((uid) => ({ uid, dmg: days.reduce((a, d) => a + dmgOf(statOf(stats, uid, d)), 0) }));
  const killDays = days.filter((d) => dailyFight(memberIds, stats, d).killed).length;
  const r = result(by, hp);
  r.bonus = killDays * DAILY_KILL_BONUS;
  r.total += r.bonus;
  r.killed = r.total >= hp;
  return { kind: 'weekly', period: monday, boss: weeklyBossOf(monday), killDays, ...r };
}

export const bossKey = (kind, period) => `${kind === 'daily' ? 'd' : 'w'}:${period}`;

// 내가 받을 수 있는 보스 보상 (처치했거나, 기간이 끝났는데 내가 참여한 것)
export function claimables(memberIds, stats, me, today, claimed) {
  const out = [];
  for (let i = 0; i < 7; i++) {
    const f = dailyFight(memberIds, stats, G.addDays(today, -i));
    out.push(f);
  }
  const mon = weekStart(today);
  out.push(weeklyFight(memberIds, stats, mon), weeklyFight(memberIds, stats, G.addDays(mon, -7)));
  return out.filter((f) => {
    const mine = f.by.find((x) => x.uid === me)?.dmg || 0;
    if (mine <= 0 || claimed.has(bossKey(f.kind, f.period))) return false;
    const over = f.kind === 'daily' ? f.period < today : G.addDays(f.period, 7) <= today;
    return f.killed || over;
  });
}

// 보상 미리 계산 (실제 금액은 서버가 확인해서 돌려줌)
export function rewardOf(f, me) {
  const mine = f.by.find((x) => x.uid === me)?.dmg || 0;
  const r = REWARD[f.kind][f.killed ? 'kill' : 'fail'];
  const mvp = f.killed && mine > 0 && mine >= f.top;
  return { gold: r.gold + (mvp ? REWARD[f.kind].mvp : 0), xp: r.xp, mvp };
}

// 남은 시간 (일일: 다음 날 시작 시각, 주간: 다음 월요일 시작 시각)
export function timeLeft(kind, period, dayStartHour = 5) {
  const end = G.keyToDate(G.addDays(period, kind === 'daily' ? 1 : 7));
  end.setHours(dayStartHour, 0, 0, 0);
  const ms = end - Date.now();
  if (ms <= 0) return '끝남';
  const h = Math.floor(ms / 3600000);
  return h >= 24 ? `${Math.floor(h / 24)}일 ${h % 24}시간 남음` : h >= 1 ? `${h}시간 남음` : `${Math.max(1, Math.round(ms / 60000))}분 남음`;
}
