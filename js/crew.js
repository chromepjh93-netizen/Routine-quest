// 크루(친구) 기능: 리더보드, 선물 주고받기
// 서버는 Supabase. 개인 기록은 그대로 기기에 있고, 여기서는 "하루 요약"과 "선물"만 주고받음.
// 인터넷이 없거나 서버 설정 전이면 조용히 꺼진 상태로 두고, 앱의 다른 기능에는 영향을 주지 않음.

import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import * as G from './game.js';
import { withHair } from './skins.js';
import { CLASSES } from './data.js';

// 크루에 보여줄 대표 캐릭터: 본체 + 파티 중 레벨이 가장 높은 캐릭터 (같으면 본체)
export function repOf(s) {
  const top = [...(s.characters || [])].sort((a, b) => b.level - a.level || (b.xp || 0) - (a.xp || 0))[0];
  const bodyWins = !top || s.player.level > top.level || (s.player.level === top.level && (s.player.xp || 0) >= (top.xp || 0));
  if (bodyWins) return { kind: 'body', equip: withHair(s.player.equip, s.player.gender), level: s.player.level };
  const cls = CLASSES[top.classId] || CLASSES.custom;
  return {
    kind: top.classId,
    color: top.color || cls.color,
    hair: cls.hair,
    name: top.name,
    emoji: top.emoji,
    equip: withHair(top.equip, s.player.gender),
    level: top.level,
  };
}

const CACHE_KEY = 'routine-quest-crew';

export const crew = {
  status: 'idle', // idle | off(설정 전) | loading | ready | error
  error: '',
  me: null, // 내 user id
  info: null, // { id, name, code }
  members: [],
  stats: [], // 최근 7일
  gifts: [], // 크루 최근 선물
  inbox: [], // 아직 안 받은 내 선물
  loadedAt: 0,
};

let client = null;
let readyPromise = null;
let pushTimer = null;
let lastPushed = '';

export const configured = () => !!(SUPABASE_URL && SUPABASE_KEY);

// 화면이 바로 뜨도록 마지막으로 본 크루 정보를 기억
try {
  const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
  if (c) Object.assign(crew, { info: c.info, members: c.members || [], stats: c.stats || [], gifts: c.gifts || [], me: c.me });
} catch {}

function cache() {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ info: crew.info, members: crew.members, stats: crew.stats, gifts: crew.gifts, me: crew.me }));
  } catch {}
}

const niceError = (e) => {
  const m = e?.message || String(e);
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return '인터넷 연결을 확인해주세요';
  if (/Anonymous sign-ins are disabled/i.test(m)) return '서버에서 익명 로그인이 꺼져 있어요 (Authentication → Sign In / Providers → Anonymous 켜기)';
  return m;
};

// 서버 연결 + 이 기기를 익명 회원으로 등록 (처음 한 번)
export function ready() {
  if (!configured()) {
    crew.status = 'off';
    return Promise.resolve(false);
  }
  if (readyPromise) return readyPromise;
  readyPromise = (async () => {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    client = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'routine-quest-auth' } });
    let { data } = await client.auth.getSession();
    if (!data.session) {
      const res = await client.auth.signInAnonymously();
      if (res.error) throw res.error;
      data = res.data;
    }
    crew.me = data.session.user.id;
    return true;
  })().catch((e) => {
    readyPromise = null; // 다음에 다시 시도
    crew.status = 'error';
    crew.error = niceError(e);
    return false;
  });
  return readyPromise;
}

// 크루 정보·리더보드·선물함 새로 불러오기
export async function refresh() {
  if (!(await ready())) return false;
  crew.status = crew.info ? 'ready' : 'loading';
  try {
    const { data: meRow, error: e1 } = await client.from('members').select('crew_id').eq('user_id', crew.me).maybeSingle();
    if (e1) throw e1;
    if (!meRow?.crew_id) {
      Object.assign(crew, { info: null, members: [], stats: [], gifts: [], inbox: [], status: 'ready', error: '' });
      cache();
      return true;
    }
    const since = G.addDays(G.dayKey(new Date()), -6);
    const [c, m, st, gf] = await Promise.all([
      client.from('crews').select('id,name,code').eq('id', meRow.crew_id).single(),
      client.from('members').select('user_id,nickname,avatar,level,updated_at').eq('crew_id', meRow.crew_id),
      client.from('daily_stats').select('user_id,day,done,goal,achieved,streak,xp,focus_min,woke,updated_at').eq('crew_id', meRow.crew_id).gte('day', since),
      client.from('gifts').select('id,from_id,to_id,kind,amount,message,created_at,claimed_at').eq('crew_id', meRow.crew_id).order('created_at', { ascending: false }).limit(40),
    ]);
    for (const r of [c, m, st, gf]) if (r.error) throw r.error;
    Object.assign(crew, {
      info: c.data,
      members: m.data,
      stats: st.data,
      gifts: gf.data,
      inbox: gf.data.filter((g) => g.to_id === crew.me && !g.claimed_at),
      status: 'ready',
      error: '',
      loadedAt: Date.now(),
    });
    cache();
    return true;
  } catch (e) {
    crew.status = 'error';
    crew.error = niceError(e);
    return false;
  }
}

const profileOf = (s) => ({
  nick: s.player.name,
  av: repOf(s),
  lv: repOf(s).level,
});

export async function createCrew(name, s) {
  if (!(await ready())) throw new Error(crew.error || '서버에 연결할 수 없어요');
  const p = profileOf(s);
  const { error } = await client.rpc('create_crew', { crew_name: name, nick: p.nick, av: p.av, lv: p.lv });
  if (error) throw new Error(niceError(error));
  lastPushed = '';
  await refresh();
  await pushNow(s);
}

export async function joinCrew(code, s) {
  if (!(await ready())) throw new Error(crew.error || '서버에 연결할 수 없어요');
  const p = profileOf(s);
  const { error } = await client.rpc('join_crew', { invite: code, nick: p.nick, av: p.av, lv: p.lv });
  if (error) throw new Error(niceError(error));
  lastPushed = '';
  await refresh();
  await pushNow(s);
}

export async function leaveCrew() {
  if (!(await ready())) return;
  const { error } = await client.rpc('leave_crew');
  if (error) throw new Error(niceError(error));
  await refresh();
}

// ---------- 내 하루 요약 올리기 ----------

function summary(s, key) {
  const day = s.days[key];
  return {
    day: key,
    done: day?.completed.length || 0,
    goal: G.dayGoal(day),
    achieved: G.dayAchieved(day),
    streak: G.streak(s, key),
    xp: (day?.completed || []).reduce((a, c) => a + (c.xp || 0), 0),
    focus_min: day?.focusMin || 0,
    woke: !!day?.wakeAt,
  };
}

async function pushNow(s) {
  if (!crew.info || !client || !s?.onboarded) return;
  const key = G.dayKey(new Date(), s.settings.dayStartHour);
  const rows = [summary(s, G.addDays(key, -1)), summary(s, key)].map((r) => ({ ...r, user_id: crew.me, crew_id: crew.info.id, updated_at: new Date().toISOString() }));
  const prof = { nickname: s.player.name.slice(0, 12) || '모험가', avatar: repOf(s), level: repOf(s).level };
  const sig = JSON.stringify([rows.map((r) => ({ ...r, updated_at: 0 })), prof]);
  if (sig === lastPushed) return;
  const [a, b] = await Promise.all([
    client.from('daily_stats').upsert(rows),
    client.from('members').update({ ...prof, updated_at: new Date().toISOString() }).eq('user_id', crew.me),
  ]);
  if (a.error || b.error) {
    crew.error = niceError(a.error || b.error);
    return;
  }
  lastPushed = sig;
  // 내 줄은 화면에 바로 반영
  rows.forEach((r) => {
    const i = crew.stats.findIndex((x) => x.user_id === r.user_id && x.day === r.day);
    if (i >= 0) crew.stats[i] = r;
    else crew.stats.push(r);
  });
  const me = crew.members.find((m) => m.user_id === crew.me);
  if (me) Object.assign(me, prof);
  cache();
}

// 크루 정보를 새로 불러온 뒤 내 최신 모습·기록을 바로 올림
export async function pushMine(s) {
  if (!crew.info || !configured()) return;
  if (await ready()) await pushNow(s);
}

// 퀘스트를 할 때마다 부르면 잠깐 모아서 한 번에 올림
export function queuePush(s) {
  if (!crew.info || !configured()) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => ready().then((ok) => ok && pushNow(s)).catch(() => {}), 1500);
}

// ---------- 선물 ----------

export async function sendGift(toId, kind, amount = 0, message = '') {
  if (!(await ready())) throw new Error(crew.error || '서버에 연결할 수 없어요');
  const { data, error } = await client.rpc('send_gift', { target: toId, gift_kind: kind, gift_amount: amount, msg: message || null });
  if (error) throw new Error(niceError(error));
  crew.gifts.unshift(data);
  cache();
  return data;
}

// 받은 선물을 서버에서 "받음"으로 바꾸고 목록을 돌려줌 (게임 반영은 화면 쪽에서)
export async function claimAll() {
  if (!(await ready())) throw new Error(crew.error || '서버에 연결할 수 없어요');
  const { data, error } = await client.rpc('claim_gifts');
  if (error) throw new Error(niceError(error));
  const ids = new Set(data.map((g) => g.id));
  crew.gifts.forEach((g) => {
    if (ids.has(g.id)) g.claimed_at = new Date().toISOString();
  });
  crew.inbox = [];
  cache();
  return data;
}

export const nameOf = (id) => crew.members.find((m) => m.user_id === id)?.nickname || '친구';
