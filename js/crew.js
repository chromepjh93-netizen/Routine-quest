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

export const MAX_CREWS = 3;

export const crew = {
  status: 'idle', // idle | off(설정 전) | loading | ready | error
  error: '',
  me: null, // 내 user id
  list: [], // 내가 들어간 크루들 [{ id, name, code }] (최대 3개)
  currentId: null, // 지금 보고 있는 크루
  links: [], // 누가 어느 크루에 있는지 [{ crew_id, user_id }]
  people: [], // 내 크루들에 있는 모든 사람의 프로필
  allGifts: [],
  claims: [], // 내가 받은 보스 보상 [{ crew_id, boss_key }]
  // 아래는 지금 보고 있는 크루 기준 (화면에서 씀)
  info: null, // { id, name, code }
  members: [],
  stats: [], // 최근 7일 (사람 기준)
  gifts: [], // 이 크루 최근 선물
  inbox: [], // 아직 안 받은 내 선물 (모든 크루)
  loadedAt: 0,
  moved: false,
  bans: [], // 내가 크루장인 크루에서 내보낸 사람들 // 이 브라우저의 크루 자리가 다른 브라우저로 옮겨졌는지
};

// 지금 보고 있는 크루에 맞춰 화면용 목록을 다시 만듦
function applyCurrent() {
  if (!crew.list.find((c) => c.id === crew.currentId)) crew.currentId = crew.list[0]?.id || null;
  crew.info = crew.list.find((c) => c.id === crew.currentId) || null;
  const ids = new Set(crew.links.filter((l) => l.crew_id === crew.currentId).map((l) => l.user_id));
  crew.members = crew.people.filter((p) => ids.has(p.user_id));
  crew.gifts = crew.allGifts.filter((g) => g.crew_id === crew.currentId);
  crew.inbox = crew.allGifts.filter((g) => g.to_id === crew.me && !g.claimed_at);
}

export function selectCrew(id) {
  crew.currentId = id;
  applyCurrent();
  cache();
}

let client = null;
let readyPromise = null;
let pushTimer = null;
let lastPushed = '';

export const configured = () => !!(SUPABASE_URL && SUPABASE_KEY);

// 화면이 바로 뜨도록 마지막으로 본 크루 정보를 기억
try {
  const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
  if (c?.list) {
    Object.assign(crew, { list: c.list, currentId: c.currentId, links: c.links || [], people: c.people || [], stats: c.stats || [], allGifts: c.allGifts || [], claims: c.claims || [], me: c.me });
    applyCurrent();
  }
} catch {}

function cache() {
  try {
    const { list, currentId, links, people, stats, allGifts, claims, me } = crew;
    localStorage.setItem(CACHE_KEY, JSON.stringify({ list, currentId, links, people, stats, allGifts, claims, me }));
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

// ---------- 브라우저 옮기기 ----------
// 각 브라우저는 비밀 열쇠를 만들어 기록(state.crewKey)에 넣고, 서버엔 해시만 등록해 둠.
// 백업을 다른 브라우저에서 불러오면 그 열쇠로 예전 크루 자리를 이어받고, 예전 브라우저는 '옮겨짐' 상태가 됨.

async function sha256hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const randomHex = () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');

// save(key)로 새 열쇠를 기록에 저장. 예전 계정을 이어받았으면 true
export async function syncIdentity(s, save) {
  if (!s?.onboarded || !(await ready())) return false;
  const k = s.crewKey;
  let adopted = false;
  if (k?.uid && k.secret && k.uid !== crew.me) {
    const { error } = await client.rpc('adopt_account', { old_id: k.uid, secret: k.secret });
    // 서버 준비 전·인터넷 문제면 다음에 다시 시도 (열쇠를 그대로 둠)
    if (error && !/bad transfer key/i.test(error.message)) return false;
    adopted = !error;
  }
  if (!k || k.uid !== crew.me || !k.registered) {
    const secret = k?.uid === crew.me && k.secret ? k.secret : randomHex();
    const { error } = await client.rpc('set_transfer_key', { key_hash: await sha256hex(secret) });
    save({ uid: crew.me, secret, registered: !error });
  }
  const { data } = await client.rpc('transfer_moved');
  crew.moved = data === true;
  return adopted;
}

// 내 크루들 정보·리더보드·선물함 새로 불러오기
export async function refresh() {
  if (!(await ready())) return false;
  crew.status = crew.info ? 'ready' : 'loading';
  try {
    // 보안 규칙 덕분에 내 크루들의 멤버 목록만 돌아옴
    const { data: links, error: e1 } = await client.from('crew_members').select('crew_id,user_id,joined_at');
    if (e1) throw e1;
    const crewIds = [...new Set(links.filter((l) => l.user_id === crew.me).map((l) => l.crew_id))];
    if (!crewIds.length) {
      Object.assign(crew, { list: [], currentId: null, links: [], people: [], stats: [], allGifts: [], status: 'ready', error: '', loadedAt: Date.now() });
      applyCurrent();
      cache();
      return true;
    }
    const users = [...new Set(links.map((l) => l.user_id))];
    const since = G.addDays(G.dayKey(new Date()), -14); // 지난주 주간 보스까지 계산하려고 2주치
    const [c, m, st, gf, bc] = await Promise.all([
      client.from('crews').select('id,name,code,created_at,created_by').in('id', crewIds),
      client.from('members').select('user_id,nickname,avatar,level,updated_at').in('user_id', users),
      client.from('daily_stats').select('user_id,day,done,goal,achieved,streak,xp,focus_min,woke,updated_at').in('user_id', users).gte('day', since),
      client.from('gifts').select('id,crew_id,from_id,to_id,kind,amount,message,created_at,claimed_at').order('created_at', { ascending: false }).limit(80),
      client.from('boss_claims').select('crew_id,boss_key').order('claimed_at', { ascending: false }).limit(200),
      client.from('crew_bans').select('crew_id,user_id,nickname,banned_at').order('banned_at', { ascending: false }),
    ]).then((r) => {
      crew.bans = r[5].error ? [] : r[5].data; // 크루장 서버 설정 전이면 비워둠 (크루장에게만 보임)
      return r;
    });
    for (const r of [c, m, st, gf]) if (r.error) throw r.error;
    // 들어간 순서대로
    const joined = (id) => links.find((l) => l.crew_id === id && l.user_id === crew.me)?.joined_at || '';
    Object.assign(crew, {
      list: c.data.sort((a, b) => joined(a.id).localeCompare(joined(b.id))),
      links,
      people: m.data,
      stats: st.data,
      allGifts: gf.data,
      claims: bc.error ? crew.claims : bc.data, // 보스 서버 설정 전이면 그냥 비워둠
      status: 'ready',
      error: '',
      loadedAt: Date.now(),
    });
    applyCurrent();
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
  const { data, error } = await client.rpc('create_crew', { crew_name: name, nick: p.nick, av: p.av, lv: p.lv });
  if (error) throw new Error(niceError(error));
  crew.currentId = data.id;
  lastPushed = '';
  await refresh();
  await pushNow(s);
}

export async function joinCrew(code, s) {
  if (!(await ready())) throw new Error(crew.error || '서버에 연결할 수 없어요');
  const p = profileOf(s);
  const { data, error } = await client.rpc('join_crew', { invite: code, nick: p.nick, av: p.av, lv: p.lv });
  if (error) throw new Error(niceError(error));
  crew.currentId = data.id;
  lastPushed = '';
  await refresh();
  await pushNow(s);
}

// ---------- 👑 크루장 ----------

export const leaderOf = (crewInfo) => crewInfo?.created_by || null;
export const amLeader = () => !!crew.info && crew.info.created_by === crew.me;

async function leaderRpc(fn, target) {
  if (!(await ready())) throw new Error(crew.error || '서버에 연결할 수 없어요');
  const { error } = await client.rpc(fn, { target_crew: crew.currentId, target });
  if (error) throw new Error(/function .* does not exist|Could not find the function/i.test(error.message) ? '서버 설정(leader.sql)이 아직 안 됐어요' : niceError(error));
  await refresh();
}
export const kickMember = (target) => leaderRpc('kick_member', target);
export const unbanMember = (target) => leaderRpc('unban_member', target);
export const passLeader = (target) => leaderRpc('pass_leader', target);

export async function leaveCrew(id = crew.currentId) {
  if (!(await ready())) return;
  const { error } = await client.rpc('leave_crew', { target_crew: id });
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
  if (!crew.list.length || !client || !s?.onboarded) return;
  const key = G.dayKey(new Date(), s.settings.dayStartHour);
  const rows = [summary(s, G.addDays(key, -1)), summary(s, key)].map((r) => ({ ...r, user_id: crew.me, updated_at: new Date().toISOString() }));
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
  const me = crew.people.find((m) => m.user_id === crew.me);
  if (me) Object.assign(me, prof);
  cache();
}

// 크루 정보를 새로 불러온 뒤 내 최신 모습·기록을 바로 올림
export async function pushMine(s) {
  if (!crew.list.length || !configured()) return;
  if (await ready()) await pushNow(s);
}

// 퀘스트를 할 때마다 부르면 잠깐 모아서 한 번에 올림
export function queuePush(s) {
  if (!crew.list.length || !configured()) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => ready().then((ok) => ok && pushNow(s)).catch(() => {}), 1500);
}

// ---------- 선물 ----------

export async function sendGift(toId, kind, amount = 0, message = '') {
  if (!(await ready())) throw new Error(crew.error || '서버에 연결할 수 없어요');
  const { data, error } = await client.rpc('send_gift', { target: toId, gift_kind: kind, gift_amount: amount, msg: message || null, in_crew: crew.currentId });
  if (error) throw new Error(niceError(error));
  crew.allGifts.unshift(data);
  applyCurrent();
  cache();
  return data;
}

// 받은 선물을 서버에서 "받음"으로 바꾸고 목록을 돌려줌 (게임 반영은 화면 쪽에서)
export async function claimAll() {
  if (!(await ready())) throw new Error(crew.error || '서버에 연결할 수 없어요');
  const { data, error } = await client.rpc('claim_gifts');
  if (error) throw new Error(niceError(error));
  const ids = new Set(data.map((g) => g.id));
  crew.allGifts.forEach((g) => {
    if (ids.has(g.id)) g.claimed_at = new Date().toISOString();
  });
  applyCurrent();
  cache();
  return data;
}

// ---------- 보스 보상 ----------

export const claimedKeys = (crewId = crew.currentId) => new Set(crew.claims.filter((x) => x.crew_id === crewId).map((x) => x.boss_key));

export async function claimBoss(kind, period, crewId = crew.currentId) {
  if (!(await ready())) throw new Error(crew.error || '서버에 연결할 수 없어요');
  const { data, error } = await client.rpc('claim_boss', { target_crew: crewId, boss_kind: kind, period });
  if (error) throw new Error(niceError(error));
  crew.claims.unshift({ crew_id: data.crew_id, boss_key: data.boss_key });
  cache();
  return data;
}

export const nameOf = (id) => crew.people.find((m) => m.user_id === id)?.nickname || '친구';
