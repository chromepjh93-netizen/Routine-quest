// 화면 그리기와 버튼 동작

import * as store from './store.js';
import * as G from './game.js';
import { CLASSES, TYPE_INFO, MOODS } from './data.js';
import { spriteSvg } from './sprites.js';
import { SKINS, SLOTS, skinById, GENDERS, starterHairs, isStarter, withHair, canWear, defaultHair } from './skins.js';
import { illustrationSvg } from './illust.js';
import { WORLDS, worldById, sceneSvg, applyWorldTheme, newlyUnlocked } from './worlds.js';
import { periodRange, aggregate, fmtDur } from './stats.js';
import { WHEEL_PRESETS, wheelSvg, planSpin, openLuckyBox } from './minigames.js';
import * as C from './crew.js';
import * as B from './boss.js';
import { monsterSvg } from './monsters.js';
import { playWhack, playBreath, WHACK_SECONDS } from './arcade.js';
import { startI18n, setLang, lang, LANGS } from './i18n.js';

startI18n(); // 영어를 골랐으면 화면 글자를 영어로 바꿔줌

const root = document.getElementById('app');
let view = 'today';
let ui = freshUi();

function freshUi() {
  return {
    onboardPick: new Set(['scholar']),
    onboardGender: 'f',
    onboardHair: 'hair_long',
    editingChar: null,
    modal: null,
    shopTab: 'rewards',
    logTab: 'review',
    logOffset: 0,
    advTab: 'map',
    wheelRotation: 0,
    spinning: false,
    seenLevel: null,
  };
}

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const todayKey = () => G.dayKey(new Date(), store.get().settings.dayStartHour);

function charSprite(ch, size = 64) {
  const cls = CLASSES[ch.classId] || CLASSES.custom;
  return spriteSvg({ kind: ch.classId, color: ch.color || cls.color, hair: cls.hair, stage: G.stageOf(ch.level), size, equip: withHair(ch.equip, store.get().player.gender) });
}

function bodySprite(p, size = 64) {
  return spriteSvg({ kind: 'body', color: '#3aa67a', hair: '#4a3328', stage: G.stageOf(p.level), size, equip: withHair(p.equip, p.gender) });
}

// 캐릭터 그림을 누르면 일러스트 상세 창이 열리도록 감쌈
function tapSprite(id, svg) {
  return `<button class="sprite-btn" data-act="show-char" data-id="${id}" aria-label="캐릭터 크게 보기">${svg}</button>`;
}

function findTarget(s, id) {
  return id === 'body' ? s.player : s.characters.find((c) => c.id === id);
}

function bar(value, max, cls = '') {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return `<div class="bar ${cls}"><div class="bar-fill" style="width:${pct}%"></div></div>`;
}

// ---------- 공통 틀 ----------

function render() {
  const s = store.get();
  if (!s.onboarded) {
    root.innerHTML = storageBanner() + onboarding();
    return;
  }
  applyWorldTheme(s.world?.current || 'village');
  checkWorldUnlock(s);
  const views = { today, party, timer, shop, log: logView, adventure, settings, crew: crewView };
  root.innerHTML = `
    ${header(s)}
    <main class="view">${storageBanner()}${(views[view] || today)(s)}</main>
    ${tabbar()}
    ${ui.modal ? modal(ui.modal) : ''}
  `;
  tickTimer();
}

// 기록이 저장되지 않을 때 크게 경고
function storageBanner() {
  if (store.health.ok) return '';
  return `<div class="panel warn-banner">
    <b>⚠️ 기록이 저장되지 않고 있어요</b>
    <p class="small">이 상태로는 페이지를 닫으면 기록이 사라져요. (원인: ${esc(store.health.error || '알 수 없음')})</p>
    <p class="small">아이폰이라면 <b>설정 → Safari</b>에서 <b>'모든 쿠키 차단'</b>을 끄고, 개인정보 보호 브라우징이 아닌 일반 탭에서 열어주세요.</p>
  </div>`;
}

// 본체 레벨이 올라 새 지역이 열리면 알려줌
function checkWorldUnlock(s) {
  if (ui.seenLevel == null) {
    ui.seenLevel = s.player.level;
    return;
  }
  if (s.player.level > ui.seenLevel) {
    const opened = newlyUnlocked(ui.seenLevel, s.player.level);
    ui.seenLevel = s.player.level;
    if (opened.length) setTimeout(() => toast(`🗺️ 새 지역 해금: ${opened.map((w) => w.emoji + ' ' + w.name).join(', ')}! 모험 탭에서 이동해보세요`, 'good'), 1200);
  }
}

const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;

function header(s) {
  const p = s.player;
  const key = todayKey();
  const f = G.fatigueLabel(p.fatigue);
  return `
  <header class="hud">
    <div class="hud-scene">${sceneSvg(s.world?.current || 'village', 480, 120, 'hud')}</div>
    <div class="hud-avatar">${tapSprite('body', bodySprite(p, 48))}</div>
    <div class="hud-main">
      <div class="hud-row">
        <strong>${esc(p.name)}</strong><span class="lv">Lv.${p.level}</span>
        <span class="gold">🪙 ${p.gold}</span>
        <span class="streak" title="연속 달성일">🔥 ${G.streak(s, key)}</span>
      </div>
      <div class="hud-bars">
        <div class="mini-label">EXP</div>${bar(p.xp, G.xpToNext(p.level), 'xp')}
        <div class="mini-label">피로</div>${bar(p.fatigue, 100, `fatigue ${f.tone}`)}
      </div>
      <div class="hud-sub ${f.tone}">피로도 ${p.fatigue} · ${f.text}</div>
    </div>
    <button class="icon-btn" data-act="go" data-view="settings" aria-label="설정">⚙️</button>
  </header>`;
}

function tabbar() {
  const tabs = [
    ['today', '🏠', '오늘'],
    ['party', '⚔️', '파티'],
    ['timer', '⏱️', '타이머'],
    ['log', '📊', '기록'],
    ['adventure', '🗺️', '모험'],
    ['crew', '🏆', '크루'],
    ['shop', '🛒', '상점'],
  ];
  const badge = (id) => (id === 'crew' && C.crew.inbox.length ? `<i class="badge">${C.crew.inbox.length}</i>` : '');
  return `<nav class="tabbar">${tabs
    .map(([id, ic, label]) => `<button class="tab ${view === id ? 'on' : ''}" data-act="go" data-view="${id}"><span>${ic}</span>${label}${badge(id)}</button>`)
    .join('')}</nav>`;
}

// ---------- 시작 화면 ----------

function onboarding() {
  const picks = ui.onboardPick;
  return `
  <div class="onboard">
    <div class="title-card">
      <div class="title-sprites">${Object.values(CLASSES)
        .map((c) => spriteSvg({ kind: c.id, color: c.color, hair: c.hair, size: 56, equip: { hair: ui.onboardHair } }))
        .join('')}</div>
      <h1>루틴 퀘스트</h1>
      <p>할 일을 하면 캐릭터가 자라는 생활 RPG</p>
    </div>
    <form class="panel" data-form="onboard">
      <label class="field">모험가 이름 (나)
        <input name="name" required maxlength="12" placeholder="예: 별빛모험가" autocomplete="off" />
      </label>
      <div class="field">성별</div>
      <div class="chips gender-pick">${Object.entries(GENDERS)
        .map(([g, x]) => `<button type="button" class="chip ${ui.onboardGender === g ? 'on' : ''}" data-act="pick-gender" data-id="${g}">${x.emoji} ${x.label}</button>`)
        .join('')}</div>
      <div class="field">헤어스타일 <small class="muted">(상점에서 더 살 수 있어요)</small></div>
      <div class="hair-grid">${hairCards()}</div>
      <div class="field">함께 키울 캐릭터 (여러 개 선택 가능)</div>
      <div class="class-grid">${classCards()}</div>
      <div class="field">🌙 나의 수면 목표</div>
      <div class="sleep-setup">
        <div class="row">
          <label class="field">요즘 평균 취침 <input type="time" name="curBed" value="01:00" required /></label>
          <label class="field">요즘 평균 기상 <input type="time" name="curWake" value="09:00" required /></label>
        </div>
        <div class="row">
          <label class="field">목표 취침 <input type="time" name="goalBed" value="00:00" required /></label>
          <label class="field">목표 기상 (평일) <input type="time" name="goalWake" value="08:00" required /></label>
          <label class="field">목표 기상 (주말) <input type="time" name="goalWakeEnd" value="08:00" required /></label>
        </div>
        <label class="field">매주 당길 시간
          <select name="stepMin">
            <option value="10">10분씩 (천천히)</option>
            <option value="15" selected>15분씩</option>
            <option value="30">30분씩 (빠르게)</option>
          </select>
        </label>
        <p class="small muted">요즘 평균에서 시작해 목표까지 매주 조금씩 당겨가요. 요일별 세부 시간은 나중에 설정에서 바꿀 수 있어요.</p>
      </div>
      <button class="btn primary big" type="submit">모험 시작!</button>
    </form>
    <section class="panel slim center restore">
      <p class="small">다른 기기에서 쓰던 기록이 있나요?</p>
      <label class="btn">📂 기존 기록 불러오기<input type="file" data-act="import" hidden /></label>
      <p class="small muted">이전 브라우저의 설정 → 데이터 → 백업 내보내기로 만든 파일을 골라주세요.</p>
      <details class="paste-backup"><summary>📋 백업 코드 붙여넣기 (파일이 안 될 때)</summary>
        <form data-form="import-text"><textarea name="code" rows="4" placeholder="이전 브라우저에서 '백업 코드 복사'로 복사한 내용을 길게 눌러 붙여넣기"></textarea>
        <button class="btn primary" type="submit">불러오기</button></form>
      </details>
    </section>
  </div>`;
}

function hairCards() {
  return starterHairs(ui.onboardGender)
    .map(
      (k) => `<button type="button" class="class-card ${ui.onboardHair === k.id ? 'on' : ''}" data-act="pick-hair" data-id="${k.id}">
        ${spriteSvg({ kind: 'body', size: 48, equip: { hair: k.id } })}<b>${k.emoji} ${k.name}</b></button>`
    )
    .join('');
}

function classCards() {
  return Object.values(CLASSES)
    .map(
      (c) => `
          <button type="button" class="class-card ${ui.onboardPick.has(c.id) ? 'on' : ''}" data-act="pick-class" data-id="${c.id}">
            ${spriteSvg({ kind: c.id, color: c.color, hair: c.hair, size: 48, equip: { hair: ui.onboardHair } })}
            <b>${c.emoji} ${c.name}</b><small>${c.desc}</small>
          </button>`
    )
    .join('');
}

// 시작 화면에서 성별/헤어를 바꾸면 입력한 이름이 지워지지 않게 그 부분만 다시 그림
function refreshOnboardLooks() {
  document.querySelectorAll('.gender-pick .chip').forEach((b) => b.classList.toggle('on', b.dataset.id === ui.onboardGender));
  const hg = document.querySelector('.hair-grid');
  if (hg) hg.innerHTML = hairCards();
  const cg = document.querySelector('.class-grid');
  if (cg) cg.innerHTML = classCards();
  const ts = document.querySelector('.title-sprites');
  if (ts) ts.innerHTML = Object.values(CLASSES).map((c) => spriteSvg({ kind: c.id, color: c.color, hair: c.hair, size: 56, equip: { hair: ui.onboardHair } })).join('');
}

// 성별을 아직 안 고른 기존 사용자용 안내
// 백업을 다른 브라우저에서 불러가서, 이 브라우저는 더 이상 크루에 없을 때
function movedBanner() {
  if (!C.crew.moved) return '';
  return `<section class="panel warn-banner">
    <p>📦 이 브라우저의 기록은 <b>다른 브라우저로 옮겨졌어요.</b><br/><span class="small">크루 자리도 그쪽으로 넘어갔어요. 여기서 계속 쓰면 기록이 따로 놀게 돼요.</span></p>
    <button class="btn danger" data-act="moved-wipe">이 브라우저 기록 지우기</button>
  </section>`;
}

function genderAsk(s) {
  if (s.player.gender) return '';
  return `<section class="panel slim center gender-ask">
    <p>캐릭터 성별을 골라주세요. 성별에 맞는 기본 헤어 3가지가 열려요.</p>
    <div class="chips">${Object.entries(GENDERS)
      .map(([g, x]) => `<button class="chip" data-act="set-gender" data-id="${g}">${x.emoji} ${x.label}</button>`)
      .join('')}</div>
  </section>`;
}

// ---------- 오늘 ----------

function questRow(s, q, day) {
  const done = G.isDone(day, q.id);
  const times = G.doneCount(day, q.id);
  const t = TYPE_INFO[q.type];
  const mult = G.fatigueMultiplier(s.player.fatigue, q.type);
  const xp = Math.round(G.baseXp(q) * mult);
  let hint = '';
  if (q.anchor) {
    if (day?.wakeAt) {
      const deadline = day.wakeAt + q.anchor.offsetMin * 60000;
      const ok = Date.now() <= deadline;
      hint = `<span class="hint ${ok ? 'ok' : 'late'}">⏰ ${G.fmtClock(deadline)}까지 ${ok ? '보너스 +20%' : '(지남)'}</span>`;
      // 앱을 열기 전에 이미 마감이 지났다면, 시간 안에 했던 걸 그대로 기록할 수 있게
      if (!ok && !done && day.checkinAt && deadline < day.checkinAt) {
        hint += ` <button class="chip ontime" data-act="complete-ontime" data-id="${q.id}">✔ 시간 안에 했어요</button>`;
      }
    } else hint = `<span class="hint">⏰ ${esc(q.anchor.label)} 보너스</span>`;
  }
  return `
  <li class="quest ${done ? 'done' : ''} type-${q.type}">
    <button class="check" data-act="${done ? 'undo' : 'complete'}" data-id="${q.id}" aria-label="${done ? '완료 취소' : '완료'}">${done ? '✔' : ''}</button>
    <div class="q-body">
      <div class="q-title">${t.emoji} ${esc(q.title)}${times > 1 ? ` <span class="times">×${times}</span>` : ''}</div>
      <div class="q-meta">${t.label}${q.minutes ? ` · ${q.minutes}분` : ''} · <b>+${xp} XP</b>${mult < 1 ? ' <span class="late">(피로)</span>' : ''} ${hint}</div>
    </div>
    ${q.type === 'focus' ? `<button class="play" data-act="start-focus" data-id="${q.id}" aria-label="${done ? '타이머로 한 번 더' : '타이머 시작'}">▶</button>` : ''}
    ${done ? `<button class="repeat" data-act="repeat" data-id="${q.id}" aria-label="한 번 더 깨기">＋1</button>` : ''}
  </li>`;
}

const hhmm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

// 'HH:MM'을 오늘(게임 날짜) 안의 시각으로 바꿈. 새벽 5시 전이면 다음 날 새벽으로 봄
function timeInGameDay(v, key, dayStartHour) {
  if (!/^\d{1,2}:\d{2}$/.test(v || '')) return null;
  const [h, m] = v.split(':').map(Number);
  let min = h * 60 + m;
  if (h < dayStartHour) min += 1440;
  const d = G.keyToDate(key);
  d.setMinutes(min);
  return d;
}

// 체크인 후: 어제 회고에서 정한 첫 할 일
function promiseCard(day, promise) {
  if (!promise || !day?.wakeAt) return '';
  const p = day.promise;
  if (p) {
    return `<section class="panel slim promise-card done">
      <div>✅ <b>아침 약속 지킴!</b> <span class="small muted">${esc(promise)}</span></div>
      <div class="small muted">+${p.xp} XP · +${p.gold}G${p.fast ? ' ⏰보너스' : ''} <button class="chip tiny" data-act="promise-undo">취소</button></div>
    </section>`;
  }
  const left = Math.ceil((day.wakeAt + G.PROMISE_FAST_MIN * 60000 - Date.now()) / 60000);
  return `<section class="panel promise-card">
    <div class="small muted">📝 어제의 나와 한 약속</div>
    <p class="promise-text">${esc(promise)}</p>
    <button class="btn primary" data-act="promise-done">✅ 했어요</button>
    <span class="small muted">${left > 0 ? `⏰ ${left}분 안에 하면 +15 XP · +10G` : '+10 XP · +5G'}</span>
  </section>`;
}

function today(s) {
  const key = todayKey();
  const day = s.days[key];
  const t = G.sleepTargets(s, key);
  const goal = G.dayGoal(day);
  const doneN = day?.completed.length || 0;
  const promise = G.promiseOf(s, key);

  const wakeCard = !day?.wakeAt
    ? `<section class="panel wake">
        <h2>☀️ 좋은 아침!</h2>
        <p>오늘(${G.weekdayName(key)}) 기상 목표 <b>${G.fmtMin(t.wake)}</b>${t.wake !== t.finalWake ? ` <small>(최종 ${G.fmtMin(t.finalWake)})</small>` : ''}</p>
        <label class="wake-time">⏰ 실제로 일어난 시간
          <input type="time" id="wake-time" value="${hhmm(new Date())}" />
        </label>
        <p class="small muted">일어나자마자 앱을 못 열었다면 <b>실제로 일어난 시간</b>으로 바꿔주세요. 목표 보너스·수면 시간·"기상 후 ○시간 안" 미션이 이 시간 기준으로 계산돼요.</p>
        ${promise ? `<div class="promise-note">📝 <b>어제의 나와 한 약속</b><br/>${esc(promise)}<br/><span class="small muted">체크인하고 ${G.PROMISE_FAST_MIN}분 안에 하면 보너스!</span></div>` : ''}
        <p class="small">지금 컨디션은 어때요? 체크인하면 하루가 시작돼요.</p>
        <div class="moods">${MOODS.map((m) => `<button class="mood" data-act="wake" data-mood="${m.id}">${m.emoji}<small>${m.label}</small></button>`).join('')}</div>
        <p class="small muted">😩 최악을 고르면 <b>최소 모드</b>: 퀘스트 3개만 해도 연속 기록이 유지돼요.</p>
      </section>`
    : `<section class="panel slim">
        <div>☀️ 기상 ${G.fmtClock(day.wakeAt)} <span class="muted">/ 목표 ${G.fmtMin(t.wake)}</span> ${MOODS.find((m) => m.id === day.mood)?.emoji || ''}</div>
        <div class="progress-line">오늘 달성 <b>${doneN}/${goal}</b>${day.mood === 'low' ? ' <span class="tag">최소 모드</span>' : ''} ${G.dayAchieved(day) ? '<span class="tag good">달성!</span>' : ''}</div>
        ${bar(doneN, goal, 'goal')}
      </section>${promiseCard(day, promise)}`;

  const groups = [
    { id: null, name: `${s.player.name} (생활·휴식)`, sprite: tapSprite('body', bodySprite(s.player, 32)), level: s.player.level },
    ...s.characters.map((c) => ({ id: c.id, name: `${c.emoji} ${c.name}`, sprite: tapSprite(c.id, charSprite(c, 32)), level: c.level })),
  ];

  const questGroups = groups
    .map((g) => {
      const qs = G.questsFor(s, g.id);
      if (!qs.length) return '';
      const sorted = [...qs].sort((a, b) => Number(G.isDone(day, a.id)) - Number(G.isDone(day, b.id)));
      return `<section class="panel">
        <h3 class="group-title">${g.sprite}<span>${esc(g.name)}</span><span class="lv">Lv.${g.level}</span></h3>
        <ul class="quests">${sorted.map((q) => questRow(s, q, day)).join('')}</ul>
      </section>`;
    })
    .join('');

  const sleepCard = day?.wakeAt
    ? day.sleepAt
      ? `<section class="panel slim night">🌙 취침 ${G.fmtClock(day.sleepAt)} 기록 완료. 잘 자요!</section>`
      : `<section class="panel night">
          <h2>🌙 오늘 밤</h2>
          <p>취침 목표 <b>${G.fmtMin(t.bed)}</b>${t.bed !== t.finalBed ? ` <small>(최종 ${G.fmtMin(t.finalBed)} · ${t.week}주차)</small>` : ''}</p>
          <p class="small">내일(${G.weekdayName(G.addDays(key, 1))}) 기상 목표 ${G.fmtMin(t.tomorrowWake)}</p>
          <button class="btn night-btn" data-act="go-log" data-tab="review">📝 오늘 회고 쓰기</button>
          <button class="btn night-btn" data-act="sleep">잠자러 가기 (취침 체크인)</button>
        </section>`
    : '';

  return `${movedBanner()}${genderAsk(s)}${wakeCard}${questGroups}${sleepCard}`;
}

// ---------- 파티 ----------

const ANCHOR_LABELS = { 30: '기상 후 30분 안', 60: '기상 후 1시간 안', 120: '기상 후 2시간 안', 240: '기상 후 4시간 안', 480: '기상 후 8시간 안' };

// 퀘스트 입력칸 (추가·수정 공통). q가 있으면 그 값으로 채움
function questFields(s, q = null) {
  const sel = (a, b) => (String(a) === String(b) ? 'selected' : '');
  const type = q?.type || 'focus';
  const offset = q?.anchor?.offsetMin || '';
  const owners = [['', `🧑 ${esc(s.player.name)} (본체)`], ...s.characters.map((c) => [c.id, `${esc(c.emoji)} ${esc(c.name)}`])];
  return `
    <input name="title" required maxlength="40" placeholder="새 퀘스트 이름" autocomplete="off" value="${esc(q?.title || '')}" />
    <div class="row">
      <select name="type">
        <option value="focus" ${sel(type, 'focus')}>🔥 집중</option>
        <option value="routine" ${sel(type, 'routine')}>🌱 생활</option>
        <option value="rest" ${sel(type, 'rest')}>💤 휴식</option>
      </select>
      <input name="minutes" type="number" min="0" max="240" value="${q ? q.minutes || 0 : 25}" aria-label="분" /><span class="muted">분</span>
    </div>
    <div class="row">
      <select name="anchor">
        <option value="">시간 보너스 없음</option>
        ${Object.entries(ANCHOR_LABELS).map(([v, l]) => `<option value="${v}" ${sel(offset, v)}>${l}</option>`).join('')}
      </select>
    </div>
    ${q ? `<label class="field small">담당 <select name="owner">${owners.map(([id, l]) => `<option value="${id}" ${sel(q.charId || '', id)}>${l}</option>`).join('')}</select></label>` : ''}`;
}

function questEditor(s, charId) {
  const qs = G.questsFor(s, charId);
  return `
  <ul class="edit-list">
    ${qs
      .map((q) =>
        ui.editingQuest === q.id
          ? `<li class="editing"><form class="add-quest" data-form="edit-quest" data-id="${q.id}">
              ${questFields(s, q)}
              <div class="row"><button class="btn primary" type="submit">저장</button><button class="btn ghost" type="button" data-act="edit-quest-cancel">취소</button></div>
            </form></li>`
          : `<li>
          <span>${TYPE_INFO[q.type].emoji} ${esc(q.title)} <small class="muted">${q.minutes ? `${q.minutes}분` : ''}${q.anchor ? ` · ${esc(q.anchor.label)}` : ''}</small></span>
          <span class="row-btns">
            <button class="icon-btn small" data-act="edit-quest" data-id="${q.id}" aria-label="수정">✏️</button>
            <button class="icon-btn small" data-act="del-quest" data-id="${q.id}" aria-label="삭제">🗑</button>
          </span>
        </li>`
      )
      .join('') || '<li class="muted">퀘스트가 없어요. 아래에서 추가하세요.</li>'}
  </ul>
  <form class="add-quest" data-form="add-quest" data-char="${charId ?? ''}">
    ${questFields(s)}
    <div class="row"><button class="btn primary" type="submit">추가</button></div>
  </form>`;
}

function party(s) {
  const open = ui.editingChar;
  const bodyCard = `
    <section class="panel char-card">
      <div class="char-head">
        ${tapSprite('body', bodySprite(s.player, 72))}
        <div>
          <h3>${esc(s.player.name)} <span class="lv">Lv.${s.player.level}</span></h3>
          <div class="muted small">본체 · 생활력·회복력 · 모든 캐릭터가 체력을 공유해요</div>
          ${bar(s.player.xp, G.xpToNext(s.player.level), 'xp')}
          <div class="small muted">${s.player.xp} / ${G.xpToNext(s.player.level)} XP</div>
        </div>
      </div>
      <button class="btn ghost" data-act="toggle-char" data-id="body">${open === 'body' ? '접기' : '생활·휴식 퀘스트 관리'}</button>
      ${open === 'body' ? questEditor(s, null) : ''}
    </section>`;

  const cards = s.characters
    .map((c) => {
      const cls = CLASSES[c.classId] || CLASSES.custom;
      const stage = G.stageOf(c.level);
      const next = stage === 1 ? 'Lv.5에 진화' : stage === 2 ? 'Lv.10에 최종 진화' : '최종 진화 완료!';
      return `
      <section class="panel char-card">
        <div class="char-head">
          ${tapSprite(c.id, charSprite(c, 72))}
          <div>
            <h3>${esc(c.emoji)} ${esc(c.name)} <span class="lv">Lv.${c.level}</span></h3>
            <div class="muted small">${cls.name} · 주 스탯 ${cls.stat} · ${next}</div>
            ${bar(c.xp, G.xpToNext(c.level), 'xp')}
            <div class="small muted">${c.xp} / ${G.xpToNext(c.level)} XP</div>
          </div>
        </div>
        <div class="row">
          <button class="btn ghost" data-act="toggle-char" data-id="${c.id}">${open === c.id ? '접기' : '퀘스트 관리'}</button>
          <button class="btn ghost danger" data-act="del-char" data-id="${c.id}">떠나보내기</button>
        </div>
        ${open === c.id ? questEditor(s, c.id) : ''}
      </section>`;
    })
    .join('');

  return `${bodyCard}${cards}
    <button class="btn primary big" data-act="open-modal" data-modal="add-char">+ 새 캐릭터 영입</button>`;
}

// ---------- 타이머 ----------

function timer(s) {
  const key = todayKey();
  const day = s.days[key];
  const t = s.timer;
  if (t) {
    const q = t.questId ? s.quests.find((x) => x.id === t.questId) : null;
    const isBreak = t.mode === 'break';
    return `
    <section class="panel timer-panel ${isBreak ? 'break' : 'focus'}">
      <div class="timer-mode">${isBreak ? '💤 휴식 중' : '🔥 집중 중'}</div>
      <div class="timer-title">${q ? esc(q.title) : isBreak ? '눈을 감고 쉬어요' : '자유 집중'}</div>
      <div id="timer-display" class="timer-display">--:--</div>
      ${bar(0, 1, 'timer-bar')}
      <div class="row center">
        ${t.pausedLeft != null ? '<button class="btn primary" data-act="timer-resume">계속</button>' : '<button class="btn" data-act="timer-pause">일시정지</button>'}
        <button class="btn ghost danger" data-act="timer-cancel">그만두기</button>
      </div>
      ${isBreak ? (t.breathed ? '<p class="small center good">🫧 호흡 게임 완료! 남은 시간 편히 쉬어요</p>' : '<button class="btn primary big breath-btn" data-act="breath-start">🫧 호흡 게임으로 쉬기 (1분)</button><p class="small muted center">박자를 잘 맞추면 피로도가 추가로 내려가요</p>') : ''}
      <p class="small muted center">앱을 닫아도 시간은 계속 흘러요. 다시 열면 이어서 보여줘요.</p>
    </section>`;
  }

  const focusQs = s.quests.filter((q) => q.active && q.type === 'focus' && !G.isDone(day, q.id));
  return `
  <section class="panel">
    <h2>🔥 집중 타이머</h2>
    <p class="small">퀘스트를 골라 시작하면, 끝났을 때 자동으로 완료되고 <b>+5 XP 보너스</b>를 받아요.</p>
    <form data-form="start-timer">
      <label class="field">퀘스트
        <select name="questId">
          <option value="">자유 집중 (퀘스트 없이)</option>
          ${focusQs
            .map((q) => {
              const ch = s.characters.find((c) => c.id === q.charId);
              return `<option value="${q.id}">${ch ? ch.emoji : '🧑'} ${esc(q.title)} (${q.minutes}분)</option>`;
            })
            .join('')}
        </select>
      </label>
      <label class="field">시간 (퀘스트를 고르면 퀘스트 시간)
        <select name="minutes">
          <option value="25">25분</option>
          <option value="50">50분</option>
          <option value="15">15분</option>
        </select>
      </label>
      <button class="btn primary big" type="submit">집중 시작</button>
    </form>
  </section>
  <section class="panel">
    <h2>💤 휴식 타이머</h2>
    <p class="small">끝까지 쉬면 피로도가 내려가요. 쉬는 것도 퀘스트예요.</p>
    <div class="row center">
      <button class="btn" data-act="start-break" data-min="5">5분 휴식</button>
      <button class="btn" data-act="start-break" data-min="10">10분 휴식</button>
      <button class="btn" data-act="start-break" data-min="20">20분 낮잠</button>
    </div>
  </section>`;
}

// ---------- 상점 ----------

function subTabs(act, current, items) {
  return `<div class="subtabs">${items
    .map(([id, label]) => `<button class="subtab ${current === id ? 'on' : ''}" data-act="${act}" data-tab="${id}">${label}</button>`)
    .join('')}</div>`;
}

function shop(s) {
  return `${subTabs('shop-tab', ui.shopTab, [
    ['rewards', '🎁 현실 보상'],
    ['skins', '👗 꾸미기'],
  ])}${ui.shopTab === 'skins' ? shopSkins(s) : shopRewards(s)}`;
}

function shopSkins(s) {
  const owned = s.wardrobe || [];
  const groups = Object.entries(SLOTS)
    .map(([slot, info]) => {
      const cards = SKINS.filter((k) => k.slot === slot && !isStarter(k) && !k.special)
        .map((k) => {
          const has = owned.includes(k.id);
          const preview = spriteSvg({ kind: 'body', color: '#3aa67a', hair: '#4a3328', size: 56, equip: withHair({ [slot]: k.id }, s.player.gender) });
          return `<div class="reward skin ${has ? 'owned' : ''}">
            <button class="sprite-btn" data-act="try-skin" data-id="${k.id}" aria-label="입어보기">${preview}</button>
            <div class="reward-title">${k.emoji} ${esc(k.name)}</div>
            <button class="btn ghost small-btn" data-act="try-skin" data-id="${k.id}">👀 입어보기</button>
            ${
              has
                ? '<span class="tag good">보유 중</span>'
                : `<button class="btn ${s.player.gold >= k.cost ? 'primary' : ''}" data-act="buy-skin" data-id="${k.id}" ${s.player.gold >= k.cost ? '' : 'disabled'}>🪙 ${k.cost}</button>`
            }
          </div>`;
        })
        .join('');
      return `<section class="panel"><h3>${info.emoji} ${info.label}</h3><div class="reward-grid three">${cards}</div></section>`;
    })
    .join('');
  return `<section class="panel slim"><span class="gold">🪙 ${s.player.gold}</span> · <b>👀 입어보기</b>로 내 캐릭터에 미리 입혀볼 수 있어요. 산 아이템은 캐릭터 그림을 눌러 입혀요.</section>${groups}`;
}

function shopRewards(s) {
  return `
  <section class="panel">
    <h2>🛒 보상 상점 <span class="gold">🪙 ${s.player.gold}</span></h2>
    <p class="small">퀘스트로 모은 골드로 진짜 보상을 사요. 사고 나면 마음 편히 즐기기!</p>
    <div class="reward-grid">
      ${s.rewards
        .map(
          (r) => `
        <div class="reward">
          <div class="reward-emoji">${esc(r.emoji)}</div>
          <div class="reward-title">${esc(r.title)}</div>
          <button class="btn ${s.player.gold >= r.cost ? 'primary' : ''}" data-act="buy" data-id="${r.id}" ${s.player.gold >= r.cost ? '' : 'disabled'}>🪙 ${r.cost}</button>
          <button class="icon-btn small" data-act="del-reward" data-id="${r.id}" aria-label="삭제">✕</button>
        </div>`
        )
        .join('')}
    </div>
  </section>
  <section class="panel">
    <h3>보상 추가</h3>
    <form class="add-quest" data-form="add-reward">
      <div class="row">
        <input name="emoji" maxlength="2" value="🎁" style="width:3.2em" aria-label="이모지" />
        <input name="title" required maxlength="20" placeholder="예: 치킨 시켜먹기" autocomplete="off" />
      </div>
      <div class="row">
        <input name="cost" type="number" min="10" max="9999" value="100" aria-label="가격" /><span class="muted">골드</span>
        <button class="btn primary" type="submit">추가</button>
      </div>
    </form>
  </section>
  ${
    s.purchases.length
      ? `<section class="panel"><h3>최근 구매</h3><ul class="log">${s.purchases
          .slice(0, 8)
          .map((p) => `<li>${esc(p.emoji)} ${esc(p.title)} <span class="muted">-${p.cost}G · ${p.day}</span></li>`)
          .join('')}</ul></section>`
      : ''
  }`;
}

// ---------- 회고 ----------

function review(s) {
  const key = todayKey();
  const day = s.days[key];
  const xpToday = (day?.completed || []).reduce((a, c) => a + c.xp, 0);
  const goldToday = (day?.completed || []).reduce((a, c) => a + c.gold, 0);
  const r = day?.review;

  const last7 = Array.from({ length: 7 }, (_, i) => G.addDays(key, i - 6));
  const maxFocus = Math.max(60, ...last7.map((k) => s.days[k]?.focusMin || 0));
  const chart = last7
    .map((k) => {
      const d = s.days[k];
      const fm = d?.focusMin || 0;
      return `<div class="col">
        <div class="col-bar" style="height:${(fm / maxFocus) * 100}%"></div>
        <div class="col-label">${G.weekdayName(k)}</div>
        <div class="col-val">${fm ? fm + '분' : '-'}</div>
      </div>`;
    })
    .join('');

  const sleepRows = last7
    .map((k) => {
      const d = s.days[k];
      const t = G.sleepTargets(s, k);
      if (!d?.wakeAt && !d?.sleepAt) return '';
      const wakeOk = d.wakeAt && G.minutesOfGameDay(new Date(d.wakeAt), k) <= t.wake + 10;
      const bedOk = d.sleepAt && G.minutesOfGameDay(new Date(d.sleepAt), k) <= t.bed + 10;
      return `<tr><td>${k.slice(5)} (${G.weekdayName(k)})</td>
        <td class="${d.wakeAt ? (wakeOk ? 'ok' : 'late') : 'muted'}">${d.wakeAt ? G.fmtClock(d.wakeAt) : '-'}</td>
        <td class="${d.sleepAt ? (bedOk ? 'ok' : 'late') : 'muted'}">${d.sleepAt ? G.fmtClock(d.sleepAt) : '-'}</td></tr>`;
    })
    .join('');

  return `
  <section class="panel">
    <h2>🌙 오늘의 회고</h2>
    <div class="stats">
      <div><b>${day?.completed.length || 0}</b><small>완료 퀘스트</small></div>
      <div><b>${day?.focusMin || 0}분</b><small>집중 시간</small></div>
      <div><b>+${xpToday}</b><small>XP</small></div>
      <div><b>+${goldToday}</b><small>골드</small></div>
    </div>
    <form data-form="review">
      <div class="field">오늘 하루 별점</div>
      <div class="stars">${[1, 2, 3, 4, 5]
        .map((n) => `<label><input type="radio" name="rating" value="${n}" ${r?.rating == n ? 'checked' : ''} ${n === 3 && !r ? 'checked' : ''}/><span>★</span></label>`)
        .join('')}</div>
      <label class="field">오늘 잘한 것 하나
        <textarea name="good" rows="2" maxlength="200" placeholder="작은 것도 좋아요">${esc(r?.good)}</textarea>
      </label>
      <label class="field">내일 가장 먼저 할 것
        <textarea name="tomorrow" rows="2" maxlength="200" placeholder="예: 기상 후 논문 초록 1편">${esc(r?.tomorrow)}</textarea>
      </label>
      <button class="btn primary big" type="submit">${r ? '회고 수정' : '회고 완료 (+15 XP, +10G)'}</button>
    </form>
  </section>
  ${reviewArchive(s, key)}
  <section class="panel">
    <h3>최근 7일 집중 시간</h3>
    <div class="chart">${chart}</div>
  </section>
  <section class="panel">
    <h3>최근 수면 기록</h3>
    ${sleepRows ? `<table class="sleep-table"><tr><th>날짜</th><th>기상</th><th>취침</th></tr>${sleepRows}</table>` : '<p class="muted small">기상·취침 체크인을 하면 여기에 쌓여요.</p>'}
  </section>`;
}

// 지난 회고 모아보기 (한 달씩)
function reviewArchive(s, key) {
  const month = ui.reviewMonth || key.slice(0, 7);
  const [y, m] = month.split('-').map(Number);
  const days = Object.keys(s.days)
    .filter((k) => k.startsWith(month) && s.days[k]?.review)
    .sort()
    .reverse();
  const hasOlder = Object.keys(s.days).some((k) => k.slice(0, 7) < month && s.days[k]?.review);
  const isNow = month >= key.slice(0, 7);
  const avg = days.length ? days.reduce((a, k) => a + Number(s.days[k].review.rating || 0), 0) / days.length : 0;
  const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
  const cards = days
    .map((k) => {
      const d = s.days[k];
      const r = d.review;
      return `<article class="review-card">
        <div class="review-head"><b>${Number(k.slice(5, 7))}월 ${Number(k.slice(8))}일 (${G.weekdayName(k)})</b><span class="review-stars">${stars(Number(r.rating) || 0)}</span></div>
        ${r.good ? `<p><span class="muted small">👍 잘한 것</span><br/>${esc(r.good)}</p>` : ''}
        ${r.tomorrow ? `<p><span class="muted small">📝 내일 먼저 할 것</span><br/>${esc(r.tomorrow)}</p>` : ''}
        <div class="small muted">완료 ${d.completed?.length || 0}개 · 집중 ${d.focusMin || 0}분${d.promise?.doneAt ? ' · ✅ 아침 약속 지킴' : ''}</div>
      </article>`;
    })
    .join('');
  return `<section class="panel">
    <h3>📖 지난 회고 모아보기</h3>
    <div class="month-nav">
      <button class="chip" data-act="review-month" data-dir="-1" ${hasOlder ? '' : 'disabled'}>◀</button>
      <b>${y}년 ${m}월</b>
      <button class="chip" data-act="review-month" data-dir="1" ${isNow ? 'disabled' : ''}>▶</button>
    </div>
    ${days.length ? `<p class="small center">회고 쓴 날 <b>${days.length}일</b> · 평균 별점 <b>${avg.toFixed(1)}</b></p>${cards}` : '<p class="muted small center">이 달에 쓴 회고가 없어요.</p>'}
  </section>`;
}

// ---------- 기록 (회고 + 일간/주간/월간 통계) ----------

function logView(s) {
  const tabs = subTabs('log-tab', ui.logTab, [
    ['review', '🌙 회고'],
    ['day', '일간'],
    ['week', '주간'],
    ['month', '월간'],
  ]);
  return tabs + (ui.logTab === 'review' ? review(s) : statsView(s, ui.logTab));
}

function statsView(s, kind) {
  const key = todayKey();
  const range = periodRange(kind, key, ui.logOffset);
  const a = aggregate(s, range.keys);
  const maxArea = Math.max(1, ...a.areas.map((x) => x.minutes));
  const typeTotal = a.types.focus.minutes + a.types.routine.minutes + a.types.rest.minutes;
  const unit = { day: '오늘', week: '이번 주', month: '이번 달' }[kind];

  const nav = `<div class="period-nav">
    <button class="btn ghost" data-act="log-nav" data-d="-1" aria-label="이전">◀</button>
    <div><b>${range.label}</b>${ui.logOffset === 0 ? `<small class="tag">${unit}</small>` : ''}</div>
    <button class="btn ghost" data-act="log-nav" data-d="1" ${ui.logOffset >= 0 ? 'disabled' : ''} aria-label="다음">▶</button>
  </div>`;

  const summary = `<div class="stats">
    <div><b>${fmtDur(a.total)}</b><small>총 시간</small></div>
    <div><b>${a.questCount}</b><small>완료 퀘스트</small></div>
    <div><b>+${a.xp}</b><small>XP</small></div>
    <div><b>${kind === 'day' ? (a.achieved ? '✔' : '-') : `${a.achieved}일`}</b><small>목표 달성</small></div>
  </div>`;

  const areaBars = a.areas.length
    ? a.areas
        .map(
          (x) => `<div class="area-row">
        <div class="area-name">${esc(x.emoji)} ${esc(x.name)}</div>
        <div class="area-bar"><div style="width:${(x.minutes / maxArea) * 100}%;background:${x.color}"></div></div>
        <div class="area-val">${fmtDur(x.minutes)}<small> · ${x.count}개</small></div>
      </div>`
        )
        .join('')
    : '<p class="muted small">이 기간엔 아직 기록이 없어요.</p>';

  const typeBar = typeTotal
    ? `<div class="type-bar">${['focus', 'routine', 'rest']
        .map((t) => (a.types[t].minutes ? `<div class="t-${t}" style="width:${(a.types[t].minutes / typeTotal) * 100}%"></div>` : ''))
        .join('')}</div>
      <div class="type-legend">${['focus', 'routine', 'rest']
        .map((t) => `<span><i class="t-${t}"></i>${TYPE_INFO[t].label} ${fmtDur(a.types[t].minutes)} (${Math.round((a.types[t].minutes / typeTotal) * 100)}%)</span>`)
        .join('')}</div>`
    : '';

  // 주간/월간: 날짜별 영역 쌓기 막대
  let chart = '';
  if (kind !== 'day') {
    const maxDay = Math.max(60, ...a.perDay.map((d) => d.total));
    const colorOf = Object.fromEntries(a.areas.map((x) => [x.id, x.color]));
    chart = `<section class="panel"><h3>날짜별 시간</h3><div class="chart stack ${kind}">${a.perDay
      .map((d) => {
        const dt = G.keyToDate(d.key);
        const label = kind === 'week' ? G.weekdayName(d.key) : dt.getDate() % 5 === 1 || dt.getDate() === 1 ? dt.getDate() : '';
        const segs = Object.entries(d.byArea)
          .filter(([, m]) => m > 0)
          .map(([id, m]) => `<div style="height:${(m / maxDay) * 100}%;background:${colorOf[id]}"></div>`)
          .join('');
        return `<div class="col ${d.key === key ? 'today' : ''}" title="${d.key} ${fmtDur(d.total)}"><div class="col-stack">${segs}</div><div class="col-label">${label}</div>${kind === 'week' ? `<div class="col-val">${d.total ? fmtDur(d.total) : '-'}</div>` : ''}</div>`;
      })
      .join('')}</div></section>`;
  }

  // 일간: 시간순 목록
  const timeline =
    kind === 'day'
      ? `<section class="panel"><h3>타임라인</h3>${
          a.entries.length
            ? `<ul class="log">${a.entries
                .map((e) => `<li><span class="muted">${G.fmtClock(e.at)}</span> ${TYPE_INFO[e.type]?.emoji || ''} ${esc(e.title)} <span class="muted">${e.minutes ? fmtDur(e.minutes) : ''}</span></li>`)
                .join('')}</ul>`
            : '<p class="muted small">완료한 퀘스트가 없어요.</p>'
        }</section>`
      : '';

  const sleep =
    a.avgWake != null || a.avgSleep != null
      ? `<p class="small">☀️ ${kind === 'day' ? '기상' : '평균 기상'} <b>${a.avgWake != null ? G.fmtMin(a.avgWake) : '-'}</b> · 🌙 ${kind === 'day' ? '취침' : '평균 취침'} <b>${a.avgSleep != null ? G.fmtMin(a.avgSleep) : '-'}</b></p>`
      : '';

  return `${nav}
    <section class="panel">${summary}${sleep}</section>
    <section class="panel"><h3>영역별 시간</h3>${areaBars}</section>
    ${typeTotal ? `<section class="panel"><h3>종류별 비율</h3>${typeBar}</section>` : ''}
    ${chart}${timeline}`;
}

// ---------- 모험 (지역 + 미니게임) ----------

function adventure(s) {
  return (
    subTabs('adv-tab', ui.advTab, [
      ['map', '🗺️ 지역'],
      ['games', '🎲 미니게임'],
    ]) + (ui.advTab === 'games' ? games(s) : worldMap(s))
  );
}

function worldMap(s) {
  const cur = worldById(s.world?.current);
  const lv = s.player.level;
  const next = WORLDS.find((w) => w.level > lv);
  return `<section class="panel world-hero">
      ${sceneSvg(cur, 300, 150, 'hero')}
      <div class="world-hero-text"><b>${cur.emoji} ${cur.name}</b><small>${cur.desc}</small></div>
    </section>
    ${next ? `<p class="small center muted">다음 지역 ${next.emoji} ${next.name}까지 본체 Lv.${next.level} (지금 Lv.${lv})</p>` : '<p class="small center good">모든 지역을 열었어요! 🎉</p>'}
    <div class="world-list">${WORLDS.map((w) => {
      const open = lv >= w.level;
      const here = w.id === cur.id;
      return `<div class="world-card ${open ? '' : 'locked'} ${here ? 'here' : ''}">
        ${sceneSvg(w, 300, 110, 'c' + w.id)}
        <div class="world-info">
          <div><b>${open ? w.emoji : '🔒'} ${w.name}</b><small>${open ? w.desc : `본체 Lv.${w.level}에 열려요`}</small></div>
          ${here ? '<span class="tag good">여기 있어요</span>' : open ? `<button class="btn primary" data-act="travel" data-id="${w.id}">이동</button>` : ''}
        </div>
      </div>`;
    }).join('')}</div>`;
}

function wheelItems(s) {
  const id = s.wheels?.preset || 'lunch';
  return s.wheels?.lists?.[id] || WHEEL_PRESETS[id].items;
}

function games(s) {
  const key = todayKey();
  const preset = s.wheels?.preset || 'lunch';
  const items = wheelItems(s);
  const luckyDone = s.lucky?.lastDay === key;
  const last = s.wheels?.last;
  const tk = G.ticketsOf(s);
  const gotToday = s.tickets?.day === key ? s.tickets.got.length : 0;
  return `<section class="panel center arcade-card">
      <h2>👾 몬스터 두더지잡기</h2>
      <div class="arcade-preview">${['slime', 'orc', 'imp', 'dragon'].map((id) => monsterSvg(id, 'normal', 52)).join('')}</div>
      <p class="tickets">🎟️ 플레이권 <b>${tk}</b> / ${G.TICKET_MAX}</p>
      <button class="btn primary big" data-act="whack-start" ${tk ? '' : 'disabled'}>${tk ? `🎟️ 1장 쓰고 시작 (${WHACK_SECONDS}초)` : '플레이권이 없어요'}</button>
      <p class="small muted">최고 기록 ${s.games?.whackBest || 0}점 · 점수만큼 골드 (최대 25G), 15점↑ 경험치 보너스</p>
      <details class="small"><summary>🎟️ 플레이권 얻는 법 (오늘 ${gotToday}/${G.TICKET_DAILY}장 받음)</summary>
        <p class="muted">퀘스트 3개마다 1장 · 하루 목표 달성 1장 · 집중 타이머 끝내기 1장<br/>하루 최대 ${G.TICKET_DAILY}장, 최대 ${G.TICKET_MAX}장까지 모아둘 수 있어요.</p>
      </details>
    </section>
    <section class="panel">
      <h2>🎡 돌림판</h2>
      <div class="chips">${Object.entries(WHEEL_PRESETS)
        .map(([id, p]) => `<button class="chip ${id === preset ? 'on' : ''}" data-act="wheel-preset" data-id="${id}">${p.emoji} ${p.name}</button>`)
        .join('')}</div>
      ${wheelSvg(items, ui.wheelRotation || (last && last.preset === preset ? last.rotation || 0 : 0))}
      <div id="wheel-result" class="wheel-result">${last && last.preset === preset ? `👉 <b>${esc(last.item)}</b>` : '&nbsp;'}</div>
      <button class="btn primary big" data-act="wheel-spin" ${ui.spinning ? 'disabled' : ''}>돌리기!</button>
      <p class="small muted center">하루 첫 돌림판은 🪙 +5</p>
      <details class="wheel-edit">
        <summary>선택지 고치기</summary>
        <form data-form="wheel-items">
          <textarea name="items" rows="5" placeholder="한 줄에 하나씩">${esc(items.join('\n'))}</textarea>
          <div class="row"><button class="btn primary" type="submit">저장</button><button class="btn ghost" type="button" data-act="wheel-reset">기본값으로</button></div>
        </form>
      </details>
    </section>
    <section class="panel center">
      <h2>🎁 오늘의 행운 상자</h2>
      <div class="lucky-box ${luckyDone ? 'opened' : ''}" id="lucky-box">${luckyDone ? '📭' : '🎁'}</div>
      ${
        luckyDone
          ? `<p>오늘은 이미 열었어요: <b>${esc(s.lucky.text || '')}</b><br/><span class="small muted">내일 새벽 5시에 다시 채워져요</span></p>`
          : '<button class="btn primary big" data-act="lucky-open">상자 열기 (하루 1번)</button><p class="small muted">골드, 경험치, 가끔 스킨이 나와요</p>'
      }
    </section>`;
}

// ---------- 캐릭터 상세 (일러스트 + 꾸미기) ----------

function charDetail(s, id) {
  const t = findTarget(s, id);
  if (!t) return '';
  const isBody = id === 'body';
  const cls = isBody ? null : CLASSES[t.classId] || CLASSES.custom;
  const equip = t.equip || {};
  const svg = illustrationSvg({
    kind: isBody ? 'body' : t.classId,
    color: isBody ? '#3aa67a' : t.color || cls.color,
    hair: isBody ? '#4a3328' : cls.hair,
    stage: G.stageOf(t.level),
    equip: withHair(equip, s.player.gender),
    world: s.world?.current,
    uid: 'detail',
  });
  const owned = s.wardrobe || [];
  const slots = Object.entries(SLOTS)
    .map(([slot, info]) => {
      const mine = SKINS.filter((k) => k.slot === slot && canWear(s, k));
      const worn = slot === 'hair' ? withHair(equip, s.player.gender).hair : equip[slot];
      return `<div class="equip-row"><span class="equip-label">${info.emoji} ${info.label}</span><div class="chips">
        ${slot === 'hair' ? '' : `<button class="chip ${!equip[slot] ? 'on' : ''}" data-act="equip" data-target="${id}" data-slot="${slot}" data-skin="">기본</button>`}
        ${mine.map((k) => `<button class="chip ${worn === k.id ? 'on' : ''}" data-act="equip" data-target="${id}" data-slot="${slot}" data-skin="${k.id}">${k.emoji} ${esc(k.name)}</button>`).join('')}
      </div></div>`;
    })
    .join('');
  const stage = G.stageOf(t.level);
  return `<div class="modal-back" data-act="close-modal"><div class="modal char-modal" data-stop>
    <div class="illust-frame ${ui.illustMode === 'dress' ? '' : 'ai-try'}">${svg}${
      ui.illustMode === 'dress'
        ? ''
        : `<img class="ai-illust" src="illust/${isBody ? 'body' : t.classId}-${G.stageOf(t.level)}.png" alt="" onload="this.parentNode.classList.add('has-ai')" onerror="this.remove()">`
    }</div>
    <div class="row center illust-toggle">
      <button class="chip ${ui.illustMode !== 'dress' ? 'on' : ''}" data-act="illust-mode" data-mode="ai">🎨 일러스트</button>
      <button class="chip ${ui.illustMode === 'dress' ? 'on' : ''}" data-act="illust-mode" data-mode="dress">👗 꾸민 모습</button>
    </div>
    <h2>${isBody ? '🧑' : esc(t.emoji)} ${esc(t.name)} <span class="lv">Lv.${t.level}</span></h2>
    <p class="small muted">${isBody ? '본체 · 모든 캐릭터가 체력을 공유해요' : `${cls.name} · 주 스탯 ${cls.stat}`} · 진화 ${stage}단계${stage < 3 ? ` (Lv.${stage === 1 ? 5 : 10}에 다음 진화)` : ' (최종)'}</p>
    ${bar(t.xp, G.xpToNext(t.level), 'xp')}
    <p class="small muted">${t.xp} / ${G.xpToNext(t.level)} XP</p>
    <h3>꾸미기</h3>
    ${slots}
    <div class="row center"><button class="btn" data-act="close-modal">닫기</button><button class="btn" data-act="go-shop-skins">🛒 상점에서 더 보기</button></div>
  </div></div>`;
}

// ---------- 크루 (친구 리더보드 · 선물) ----------

const GIFT_INFO = {
  cheer: { emoji: '👏', name: '응원', effect: (n) => `경험치 +${n}` },
  coin: { emoji: '🪙', name: '코인', effect: (n) => `골드 +${n}` },
  potion: { emoji: '🧪', name: '회복약', effect: (n) => `피로도 -${n}` },
};

function avatarOf(m, size = 40) {
  // 대표 캐릭터(파티 최고 레벨) 모습. 예전 버전은 본체 모습만 있음
  const av = m.avatar || {};
  const cls = CLASSES[av.kind];
  return spriteSvg({
    kind: cls ? av.kind : 'body',
    color: av.color || (cls ? cls.color : '#3aa67a'),
    hair: av.hair || (cls ? cls.hair : '#4a3328'),
    stage: G.stageOf(av.level || m.level || 1),
    size,
    equip: withHair(av.equip),
  });
}

const ago = (iso) => {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return '방금';
  if (min < 60) return `${min}분 전`;
  if (min < 1440) return `${Math.round(min / 60)}시간 전`;
  return `${Math.round(min / 1440)}일 전`;
};

// 크루 보스 칸 (평소 루틴이 그대로 데미지)
function bossPanel(s, c, key) {
  const ids = c.members.map((m) => m.user_id);
  if (!ids.length) return '';
  const day = B.dailyFight(ids, c.stats, key);
  const week = B.weeklyFight(ids, c.stats, B.weekStart(key));
  const hour = s.settings.dayStartHour;
  const fight = (f, title) => {
    const mine = f.by.find((x) => x.uid === c.me)?.dmg || 0;
    const hits = f.by
      .filter((x) => x.dmg > 0)
      .map((x) => `<span class="chip tiny ${x.uid === c.me ? 'on' : ''}">${x.dmg === f.top ? '🏅' : ''}${esc(C.nameOf(x.uid))} ${x.dmg}</span>`)
      .join('');
    return `<div class="boss ${f.killed ? 'dead' : ''}">
      <div class="boss-face">${monsterSvg(f.boss.id, f.killed ? 'dead' : f.total * 2 >= f.hp ? 'hurt' : 'normal', 72)}</div>
      <div class="boss-main">
        <div><b>${title} · ${f.boss.name}</b> <span class="small muted">⏰ ${B.timeLeft(f.kind, f.period, hour)}</span></div>
        ${bar(Math.max(0, f.hp - f.total), f.hp, 'hp')}
        <div class="small">${f.killed ? '💥 <b>처치!</b>' : `남은 HP <b>${f.hp - f.total}</b>`} · ${Math.min(f.total, f.hp)}/${f.hp}${f.bonus ? ` <span class="muted">(일일 보스 처치 보너스 +${f.bonus})</span>` : ''} · 내 데미지 ${mine}</div>
        <div class="chips boss-hits">${hits || '<span class="small muted">아직 아무도 공격하지 않았어요</span>'}</div>
      </div>
    </div>`;
  };
  const todo = B.claimables(ids, c.stats, c.me, key, C.claimedKeys());
  const claim = todo.length
    ? `<div class="boss-claim"><ul class="log small">${todo
        .map((f) => {
          const r = B.rewardOf(f, c.me);
          return `<li>${f.boss.emoji} ${f.kind === 'daily' ? `${f.period.slice(5)} 일일` : '주간'} ${f.boss.name} — ${f.killed ? '처치' : '참여'} 보상 🪙${r.gold} · 경험치 ${r.xp}${r.mvp ? ' 🏅MVP' : ''}</li>`;
        })
        .join('')}</ul><button class="btn primary" data-act="boss-claim">🎁 보스 보상 받기 (${todo.length})</button></div>`
    : '';
  return `<section class="panel boss-panel">
    ${fight(day, '🌅 오늘의 보스')}
    ${fight(week, '🐉 이번 주 보스')}
    ${claim}
    <p class="small muted">⚔️ 퀘스트 1개 10 · ☀️기상 20 · ✅하루 목표 달성 30 · ⏱️집중 10분 5 (최대 60)</p>
  </section>`;
}

// 크루 들어가기 / 만들기 칸
function crewForms() {
  return `
    <section class="panel">
      <h3>🔑 초대 코드로 들어가기</h3>
      <form data-form="crew-join" class="row">
        <input name="code" maxlength="6" placeholder="예: 3FA9C2" autocomplete="off" style="text-transform:uppercase;flex:1" required />
        <button class="btn primary" type="submit">들어가기</button>
      </form>
    </section>
    <section class="panel">
      <h3>✨ 새 크루 만들기</h3>
      <form data-form="crew-create" class="row">
        <input name="name" maxlength="20" placeholder="예: 박사과정 생존단" autocomplete="off" style="flex:1" required />
        <button class="btn" type="submit">만들기</button>
      </form>
      <p class="small muted">만들면 초대 코드가 생겨요. 친구에게 앱 링크와 코드를 보내주세요. 크루는 최대 ${C.MAX_CREWS}개까지 들어갈 수 있어요.</p>
    </section>`;
}

// 크루장에게만 보이는 크루원 관리
function leaderPanel(c) {
  if (!C.amLeader()) return '';
  const others = c.members.filter((m) => m.user_id !== c.me);
  const bans = c.bans.filter((b) => b.crew_id === c.currentId);
  return `<section class="panel">
    <details class="leader-panel">
      <summary><b>👑 크루원 관리</b> <span class="small muted">(크루장만 보여요)</span></summary>
      ${
        others.length
          ? `<ul class="edit-list">${others
              .map(
                (m) => `<li><span>${esc(m.nickname)} <span class="lv">Lv.${m.level}</span></span>
            <span class="row-btns">
              <button class="chip" data-act="crew-pass" data-id="${m.user_id}">👑 넘기기</button>
              <button class="chip danger" data-act="crew-kick" data-id="${m.user_id}">내보내기</button>
            </span></li>`
              )
              .join('')}</ul>`
          : '<p class="small muted">아직 다른 크루원이 없어요.</p>'
      }
      ${
        bans.length
          ? `<p class="small"><b>🚫 내보낸 사람</b> <span class="muted">(초대 코드로 다시 못 들어와요)</span></p>
        <ul class="edit-list">${bans
          .map((b) => `<li><span>${esc(b.nickname || '이름 없음')} <span class="small muted">${ago(b.banned_at)}</span></span><button class="chip" data-act="crew-unban" data-id="${b.user_id}">차단 풀기</button></li>`)
          .join('')}</ul>`
          : ''
      }
      <p class="small muted">크루장이 크루를 나가면 가장 오래된 크루원이 크루장이 돼요.</p>
    </details>
  </section>`;
}

function crewView(s) {
  const c = C.crew;
  if (!C.configured()) {
    return `<section class="panel"><h2>🏆 크루</h2><p>친구들과 오늘 달성치를 보고 응원·선물을 주고받는 곳이에요.</p><p class="small muted">아직 서버가 연결되지 않았어요. (js/config.js)</p></section>`;
  }
  if (c.moved) return movedBanner();
  const err = c.status === 'error' ? `<section class="panel slim warn-banner small">⚠️ ${esc(c.error)} <button class="chip" data-act="crew-refresh">다시 시도</button></section>` : '';
  if (!c.info) {
    if (c.status === 'loading' || c.status === 'idle') return `${err}<section class="panel"><h2>🏆 크루</h2><p class="muted">불러오는 중…</p></section>`;
    return `${err}
    <section class="panel">
      <h2>🏆 크루 만들기</h2>
      <p class="small">친구들과 <b>오늘 달성치</b>를 함께 보고, 서로 👏응원 · 🪙코인 · 🧪회복약을 보낼 수 있어요.<br/>
      <span class="muted">공유되는 건 닉네임·레벨·꾸민 모습·하루 요약(완료 수, 연속 일수)뿐이에요. 퀘스트 내용과 시간 기록은 올라가지 않아요.</span></p>
    </section>
    ${crewForms()}`;
  }

  const key = todayKey();
  const statOf = (uid, day) => c.stats.find((x) => x.user_id === uid && x.day === day);
  const week = [...Array(7)].map((_, i) => G.addDays(key, -i));
  const rows = c.members.map((m) => {
    const t = statOf(m.user_id, key);
    const wk = week.map((d) => statOf(m.user_id, d)).filter(Boolean);
    return {
      m,
      t,
      pct: t ? Math.min(1, t.done / Math.max(1, t.goal)) : 0,
      wkDone: wk.reduce((a, x) => a + x.done, 0),
      wkAch: wk.filter((x) => x.achieved).length,
      streak: t?.streak ?? statOf(m.user_id, G.addDays(key, -1))?.streak ?? 0,
    };
  });
  const tab = ui.crewTab || 'today';
  rows.sort((a, b) =>
    tab === 'week' ? b.wkAch - a.wkAch || b.wkDone - a.wkDone : (b.t?.achieved ? 1 : 0) - (a.t?.achieved ? 1 : 0) || b.pct - a.pct || b.streak - a.streak
  );
  const medal = ['🥇', '🥈', '🥉'];
  const board = rows
    .map((r, i) => {
      const isMe = r.m.user_id === c.me;
      const main =
        tab === 'week'
          ? `<div class="small">7일 중 <b>${r.wkAch}일 달성</b> · 퀘스트 ${r.wkDone}개</div>${bar(r.wkAch, 7, 'xp')}`
          : `<div class="small">${r.t ? `오늘 <b>${r.t.done}/${r.t.goal}</b>${r.t.achieved ? ' ✅ 달성!' : ''}${r.t.woke ? ' · ☀️기상' : ''}` : '<span class="muted">오늘 아직 기록 없음</span>'}</div>${bar(r.pct, 1, r.t?.achieved ? 'xp done' : 'xp')}`;
      return `<li class="crew-row ${isMe ? 'me' : ''}">
        <span class="rank">${medal[i] || i + 1}</span>
        <span class="crew-av">${avatarOf(r.m)}</span>
        <div class="crew-main">
          <div>${r.m.user_id === c.info.created_by ? '👑 ' : ''}<b>${esc(r.m.nickname)}</b>${isMe ? ' <span class="tag">나</span>' : ''} ${r.m.avatar?.name ? `<span class="small muted">${esc(r.m.avatar.emoji || '')} ${esc(r.m.avatar.name)}</span> ` : ''}<span class="lv">Lv.${r.m.level}</span> <span class="streak">🔥${r.streak}</span></div>
          ${main}
        </div>
        ${
          isMe
            ? ''
            : `<div class="gift-btns">
          <button class="chip" data-act="gift" data-kind="cheer" data-id="${r.m.user_id}" title="응원">👏</button>
          <button class="chip" data-act="gift" data-kind="coin" data-id="${r.m.user_id}" title="코인 보내기">🪙</button>
          <button class="chip" data-act="gift" data-kind="potion" data-id="${r.m.user_id}" title="회복약 보내기">🧪</button>
        </div>`
        }
      </li>`;
    })
    .join('');

  const inbox = c.inbox.length
    ? `<section class="panel inbox">
        <h3>🎁 받은 선물 ${c.inbox.length}개</h3>
        <ul class="log">${c.inbox
          .map((g) => `<li>${GIFT_INFO[g.kind].emoji} <b>${esc(C.nameOf(g.from_id))}</b>님의 ${GIFT_INFO[g.kind].name} (${GIFT_INFO[g.kind].effect(g.amount)})${g.message ? ` — “${esc(g.message)}”` : ''}</li>`)
          .join('')}</ul>
        <button class="btn primary" data-act="gift-claim">모두 받기</button>
      </section>`
    : '';

  const feed = c.gifts
    .slice(0, 12)
    .map((g) => `<li>${GIFT_INFO[g.kind]?.emoji || '🎁'} ${esc(C.nameOf(g.from_id))} → ${esc(C.nameOf(g.to_id))}${g.kind === 'coin' ? ` ${g.amount}G` : ''}${g.message ? ` “${esc(g.message)}”` : ''} <span class="muted">${ago(g.created_at)}</span></li>`)
    .join('');

  const canAdd = c.list.length < C.MAX_CREWS;
  const switcher = `<section class="panel slim crew-switch"><div class="chips">
    ${c.list.map((x) => `<button class="chip ${x.id === c.currentId && !ui.crewAdd ? 'on' : ''}" data-act="crew-switch" data-id="${x.id}">🏆 ${esc(x.name)}</button>`).join('')}
    ${canAdd ? `<button class="chip ${ui.crewAdd ? 'on' : ''}" data-act="crew-add">＋ 크루 추가 (${c.list.length}/${C.MAX_CREWS})</button>` : `<span class="small muted">크루 ${C.MAX_CREWS}/${C.MAX_CREWS}</span>`}
  </div></section>`;
  if (ui.crewAdd && canAdd) return `${err}${inbox}${switcher}${crewForms()}`;

  return `${err}${inbox}${switcher}${bossPanel(s, c, key)}
  <section class="panel">
    <div class="crew-head">
      <h2>🏆 ${esc(c.info.name)}</h2>
      <button class="chip" data-act="crew-share">초대 코드 <b>${esc(c.info.code)}</b> 📋</button>
    </div>
    ${subTabs('crew-tab', tab, [
      ['today', '오늘'],
      ['week', '이번 주'],
    ])}
    <ul class="crew-board">${board}</ul>
    <p class="small muted center">${c.loadedAt ? `${ago(new Date(c.loadedAt).toISOString())} 업데이트` : ''} <button class="chip" data-act="crew-refresh">🔄 새로고침</button></p>
  </section>
  ${leaderPanel(c)}
  ${feed ? `<section class="panel"><h3>💌 최근 응원·선물</h3><ul class="log">${feed}</ul></section>` : ''}
  <section class="panel slim small muted">👏 응원은 경험치 +5 · 🪙 코인(20G)은 같은 친구에게 하루 1번 · 내 골드는 줄지 않아요 · 🧪 회복약(피로 -20)은 같은 친구에게 하루 1개
    <button class="chip" data-act="crew-leave">이 크루 나가기</button></section>`;
}

// 받은 선물을 내 게임에 반영
function applyGifts(list) {
  if (!list.length) return;
  let ups = 0;
  store.update((st) => {
    list.forEach((g) => {
      const who = C.nameOf(g.from_id);
      if (g.kind === 'coin') st.player.gold += g.amount;
      else if (g.kind === 'potion') st.player.fatigue = Math.max(0, st.player.fatigue - g.amount);
      else ups += G.addXp(st.player, g.amount);
      st.log.unshift({ at: Date.now(), text: `${GIFT_INFO[g.kind].emoji} ${who}님의 ${GIFT_INFO[g.kind].name} 받음 (${GIFT_INFO[g.kind].effect(g.amount)})` });
    });
  });
  toast(`🎁 선물 ${list.length}개를 받았어요!`, 'good');
  if (ups) celebrate({ ups, level: store.get().player.level }, store.get().player.name, () => bodySprite(store.get().player, 96));
}

let crewRefreshing = false;
function refreshCrew(force = false) {
  if (!C.configured() || crewRefreshing) return;
  if (!force && Date.now() - C.crew.loadedAt < 20000) return;
  crewRefreshing = true;
  const before = C.crew.inbox.length;
  const wasMoved = C.crew.moved;
  C.syncIdentity(store.get(), (k) => store.update((st) => { st.crewKey = k; }))
    .catch(() => false)
    .then((adopted) => {
      if (adopted) toast('🔗 예전 브라우저의 크루 자리를 이어받았어요', 'good');
      return C.refresh();
    })
    .then(() => C.pushMine(store.get()))
    .catch(() => {})
    .then(() => {
    crewRefreshing = false;
    if (C.crew.inbox.length > before) toast(`🎁 ${C.nameOf(C.crew.inbox[0].from_id)}님이 선물을 보냈어요! 크루 탭에서 받아보세요`, 'good');
    // 크루 탭을 보고 있거나 선물 수가 바뀌었을 때만 다시 그림 (입력 중인 글이 지워지지 않게)
    if (store.get().onboarded && (view === 'crew' || C.crew.inbox.length !== before || C.crew.moved !== wasMoved)) render();
  });
}

// ---------- 입어보기 (구매 전 미리보기) ----------

function lookOf(s, id, equip) {
  const isBody = id === 'body';
  const t = findTarget(s, id);
  const cls = isBody ? null : CLASSES[t.classId] || CLASSES.custom;
  const base = {
    kind: isBody ? 'body' : t.classId,
    color: isBody ? '#3aa67a' : t.color || cls.color,
    hair: isBody ? '#4a3328' : cls.hair,
    stage: G.stageOf(t.level),
    equip: withHair(equip, s.player.gender),
  };
  return {
    illust: illustrationSvg({ ...base, world: s.world?.current, uid: `try-${id}-${Object.values(equip).join('-')}` }),
    pixel: spriteSvg({ ...base, size: 64 }),
  };
}

function tryOn(s, m) {
  const k = skinById(m.skin);
  if (!k) return '';
  const targets = [{ id: 'body', label: `🧑 ${esc(s.player.name)}` }, ...s.characters.map((c) => ({ id: c.id, label: `${esc(c.emoji)} ${esc(c.name)}` }))];
  const tid = findTarget(s, m.target) ? m.target : 'body';
  const t = findTarget(s, tid);
  const now = { ...(t.equip || {}) };
  const after = { ...now, [k.slot]: k.id };
  const a = lookOf(s, tid, now);
  const b = lookOf(s, tid, after);
  const has = canWear(s, k);
  const wearing = withHair(now, s.player.gender)[k.slot] === k.id;
  const canBuy = s.player.gold >= k.cost;
  const others = SKINS.filter((x) => x.slot === k.slot && (!isStarter(x) || x.gender === s.player.gender) && (!x.special || canWear(s, x)));
  return `<div class="modal-back" data-act="close-modal"><div class="modal char-modal try-modal" data-stop>
    <h2>👀 입어보기 · ${k.emoji} ${esc(k.name)}</h2>
    <div class="chips try-targets">${targets
      .map((x) => `<button class="chip ${x.id === tid ? 'on' : ''}" data-act="try-target" data-id="${x.id}">${x.label}</button>`)
      .join('')}</div>
    <div class="try-compare">
      <figure><div class="illust-frame">${a.illust}</div><figcaption>지금 ${a.pixel}</figcaption></figure>
      <div class="try-arrow">➜</div>
      <figure class="after"><div class="illust-frame">${b.illust}</div><figcaption>입으면 ${b.pixel}</figcaption></figure>
    </div>
    <div class="chips try-others">${others
      .map((x) => `<button class="chip ${x.id === k.id ? 'on' : ''}" data-act="try-skin" data-id="${x.id}">${x.emoji} ${esc(x.name)}</button>`)
      .join('')}</div>
    <p class="small muted center">🪙 보유 ${s.player.gold}G · ${isStarter(k) ? '기본 헤어 (무료)' : `이 아이템 ${k.cost}G`}</p>
    <div class="row center">
      <button class="btn" data-act="close-modal">닫기</button>
      ${
        has
          ? wearing
            ? '<span class="tag good">입는 중</span>'
            : `<button class="btn primary" data-act="equip" data-target="${tid}" data-slot="${k.slot}" data-skin="${k.id}">입히기</button>`
          : `<button class="btn ${canBuy ? 'primary' : ''}" data-act="buy-skin" data-id="${k.id}" data-wear="${tid}" ${canBuy ? '' : 'disabled'}>${canBuy ? `🪙 ${k.cost}G 사고 입히기` : `골드 부족 (${k.cost - s.player.gold}G 더 필요)`}</button>`
      }
    </div>
  </div></div>`;
}

// ---------- 설정 ----------

function toTime(min) {
  const m = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function settings(s) {
  const sl = s.settings.sleep;
  const names = ['일', '월', '화', '수', '목', '금', '토'];
  const order = [1, 2, 3, 4, 5, 6, 0];
  return `
  <section class="panel">
    <h2>⚙️ 설정</h2>
    <div class="lang-pick"><span>🌐 언어</span>${Object.entries(LANGS).map(([id, name]) => `<button class="chip ${id === lang ? 'on' : ''}" data-act="set-lang" data-id="${id}" data-notr>${name}</button>`).join('')}</div>
    <form data-form="settings">
      <label class="field">이름 <input name="name" maxlength="12" value="${esc(s.player.name)}" /></label>
      <div class="field">성별 <small class="muted">(바꾸면 기본 헤어 3가지가 바뀌어요)</small></div>
      <div class="chips">${Object.entries(GENDERS)
        .map(([g, x]) => `<button type="button" class="chip ${s.player.gender === g ? 'on' : ''}" data-act="set-gender" data-id="${g}">${x.emoji} ${x.label}</button>`)
        .join('')}</div>
      <div class="field">요일별 목표 (취침 = 그날 밤)</div>
      <table class="sleep-table">
        <tr><th>요일</th><th>취침</th><th>기상</th></tr>
        ${order
          .map(
            (i) => `<tr><td>${names[i]}</td>
            <td><input type="time" name="bed${i}" value="${toTime(sl.bed[i])}" /></td>
            <td><input type="time" name="wake${i}" value="${toTime(sl.wake[i])}" /></td></tr>`
          )
          .join('')}
      </table>
      <div class="row">
        <label class="field">시작 평균 취침 <input type="time" name="startBed" value="${toTime(sl.startBed)}" /></label>
        <label class="field">시작 평균 기상 <input type="time" name="startWake" value="${toTime(sl.startWake)}" /></label>
      </div>
      <label class="field">매주 당길 시간(분) <input type="number" name="stepMin" min="5" max="120" value="${sl.stepMin}" /></label>
      <button class="btn primary" type="submit">저장</button>
    </form>
  </section>
  <section class="panel">
    <h3>💾 저장 상태</h3>
    <ul class="log">
      <li>저장: ${store.health.ok ? '<span class="ok">정상</span>' : `<span class="late">실패 (${esc(store.health.error)})</span>`}</li>
      <li>마지막 저장: ${store.health.lastSavedAt ? G.fmtClock(store.health.lastSavedAt) : '이번에 연 뒤로 아직 없음'}</li>
      <li>열 때 불러온 기록: ${store.health.loadedFrom === 'saved' ? '있음' : '없음 (새로 시작)'}</li>
      <li>실행 방식: ${isStandalone() ? '홈 화면 앱' : '브라우저 탭'}</li>
      <li>주소: ${esc(location.host)}</li>
      <li>폴더 파일 백업: ${
        !store.IS_LOCAL
          ? '사용 안 함 (이 기기 브라우저에 저장돼요)'
          : store.health.file === 'ok'
          ? `<span class="ok">켜짐</span> (data/save.json${store.health.fileSavedAt ? ` · ${G.fmtClock(store.health.fileSavedAt)}` : ''})`
          : store.health.file === 'off'
            ? '<span class="late">꺼짐</span> — <code>python3 server.py</code> 로 켜면 기록이 폴더에도 저장돼요'
            : '확인 중…'
      }</li>
    </ul>
    <p class="small muted">기록은 <b>주소와 실행 방식마다 따로</b> 저장돼요. 예를 들어 Safari에서 쓴 기록은 홈 화면 앱에 보이지 않고, 주소가 바뀌어도 새로 시작돼요.</p>
  </section>
  <section class="panel">
    <h3>데이터</h3>
    <p class="small muted">기록은 이 기기 안에만 저장돼요. 기기를 바꿀 땐 백업 파일을 옮기세요.</p>
    <div class="row">
      <button class="btn" data-act="export">💾 백업 내보내기</button>
      <label class="btn">📂 백업 불러오기<input type="file" data-act="import" hidden /></label>
    </div>
    <div class="row"><button class="btn" data-act="copy-backup">📋 백업 코드 복사</button></div>
    <p class="small muted">같은 폰에서 브라우저만 바꿀 땐 <b>백업 코드 복사 → 새 브라우저에서 붙여넣기</b>가 제일 쉬워요.</p>
    <details class="paste-backup"><summary>📋 백업 코드 붙여넣기 (파일이 안 될 때)</summary>
        <form data-form="import-text"><textarea name="code" rows="4" placeholder="이전 브라우저에서 '백업 코드 복사'로 복사한 내용을 길게 눌러 붙여넣기"></textarea>
        <button class="btn primary" type="submit">불러오기</button></form>
      </details>
    <button class="btn ghost danger" data-act="reset">모든 기록 초기화</button>
  </section>
  <section class="panel">
    <h3>최근 활동</h3>
    <ul class="log">${s.log.slice(0, 15).map((l) => `<li><span class="muted">${G.fmtClock(l.at)}</span> ${esc(l.text)}</li>`).join('') || '<li class="muted">아직 없어요</li>'}</ul>
  </section>
  <p class="small muted center">알림은 다음 단계(서버 연결)에서 추가돼요.</p>`;
}

function parseTime(v, isBed) {
  const [h, m] = v.split(':').map(Number);
  let min = h * 60 + m;
  // 새벽(0~5시) 취침은 다음날로 계산
  if (isBed && h < 12) min += 1440;
  return min;
}

// ---------- 모달 & 알림 ----------

function modal(m) {
  if (m.type === 'char') return charDetail(store.get(), m.id);
  if (m.type === 'try') return tryOn(store.get(), m);
  if (m.type === 'add-char') {
    return `<div class="modal-back" data-act="close-modal"><div class="modal" data-stop>
      <h2>새 캐릭터 영입</h2>
      <form data-form="add-char">
        <div class="class-grid">${Object.values(CLASSES)
          .map(
            (c, i) => `<label class="class-card radio"><input type="radio" name="classId" value="${c.id}" ${i === 0 ? 'checked' : ''}/>
            ${spriteSvg({ kind: c.id, color: c.color, hair: c.hair, size: 40 })}<b>${c.emoji} ${c.name}</b></label>`
          )
          .join('')}</div>
        <label class="field">이름 (비워두면 직업 이름) <input name="name" maxlength="12" autocomplete="off" /></label>
        <div class="row">
          <label class="field">이모지 <input name="emoji" maxlength="2" style="width:3.2em" /></label>
          <label class="field">색 <input type="color" name="color" value="#3aa67a" /></label>
        </div>
        <p class="small muted">색은 ✨모험가(커스텀)에만 적용돼요.</p>
        <div class="row"><button type="button" class="btn ghost" data-act="close-modal">취소</button><button class="btn primary" type="submit">영입!</button></div>
      </form>
    </div></div>`;
  }
  if (m.type === 'levelup') {
    return `<div class="modal-back" data-act="close-modal"><div class="modal levelup" data-stop>
      <div class="lvup-title">LEVEL UP!</div>
      <div class="lvup-sprite">${m.sprite}</div>
      <p><b>${esc(m.who)}</b> Lv.${m.level} 달성!</p>
      ${m.evolved ? '<p class="good">✨ 진화했어요! ✨</p>' : ''}
      <button class="btn primary" data-act="close-modal">좋아!</button>
    </div></div>`;
  }
  if (m.type === 'timer-done') {
    return `<div class="modal-back"><div class="modal" data-stop>
      <h2>${m.mode === 'break' ? '💤 휴식 끝!' : '🔥 집중 완료!'}</h2>
      <p>${esc(m.text)}</p>
      <div class="row center">
        ${m.mode === 'focus' ? '<button class="btn primary" data-act="start-break" data-min="5">5분 쉬기</button>' : ''}
        <button class="btn" data-act="close-modal">확인</button>
      </div>
    </div></div>`;
  }
  return '';
}

function toast(text, tone = '') {
  // 이전 알림은 치우고 새 알림만 보여줌 (겹침 방지)
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const el = document.createElement('div');
  el.className = `toast ${tone}`;
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add('out'), 2200);
  setTimeout(() => el.remove(), 2700);
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.18, 0.36].forEach((t, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.value = [660, 880, 1320][i];
      g.gain.value = 0.06;
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.14);
    });
  } catch {
    /* 소리 재생 불가 */
  }
  if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
}

function celebrate(res, who, spriteFn) {
  if (!res) return;
  if (res.ups > 0) {
    const before = res.level - res.ups;
    ui.modal = {
      type: 'levelup',
      who,
      level: res.level,
      sprite: spriteFn(),
      evolved: G.stageOf(before) !== G.stageOf(res.level),
    };
    beep();
  }
}

// ---------- 타이머 동작 ----------

let tickHandle = null;

function timeLeft(t) {
  return t.pausedLeft != null ? t.pausedLeft : t.endsAt - Date.now();
}

function tickTimer() {
  clearInterval(tickHandle);
  const s = store.get();
  if (!s.timer) return;
  const update = () => {
    const t = store.get().timer;
    if (!t) return clearInterval(tickHandle);
    const left = timeLeft(t);
    if (left <= 0) {
      clearInterval(tickHandle);
      finishTimer();
      return;
    }
    const el = document.getElementById('timer-display');
    if (el) {
      const sec = Math.ceil(left / 1000);
      el.textContent = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
      const fill = document.querySelector('.timer-bar .bar-fill');
      if (fill) fill.style.width = `${100 - (left / (t.minutes * 60000)) * 100}%`;
    }
  };
  update();
  tickHandle = setInterval(update, 1000);
}

function finishTimer() {
  const s = store.get();
  const t = s.timer;
  if (!t) return;
  const key = todayKey();
  let text = '';
  let levelRes = null;
  store.update((st) => {
    st.timer = null;
    if (t.mode === 'break') {
      const r = G.finishBreak(st, t.minutes, key);
      text = `피로도가 ${Math.round(t.minutes * 3)} 내려갔어요.`;
      if (r.ups) levelRes = { ups: r.ups, level: st.player.level, who: st.player.name, body: true };
    } else if (t.questId) {
      const r = G.completeQuest(st, t.questId, new Date(), key, { timer: true, repeat: true });
      text = r ? `+${r.xp} XP, +${r.gold}G 획득!${r.tickets ? ' 🎟️ 플레이권 +1!' : ''} 잠깐 쉬어갈까요?` : '이미 완료된 퀘스트예요.';
      if (r?.ups) levelRes = { ...r, who: r.who };
    } else {
      const r = G.freeFocus(st, t.minutes, key);
      text = `자유 집중 ${t.minutes}분! +${r.xp} XP${r.tickets ? ' · 🎟️ 플레이권 +1!' : ''}`;
      if (r.ups) levelRes = { ups: r.ups, level: st.player.level, who: st.player.name, body: true };
    }
  });
  beep();
  ui.modal = { type: 'timer-done', mode: t.mode, text };
  if (levelRes) {
    // 레벨업은 타이머 완료 창을 닫은 뒤 보여줌
    ui.pendingLevel = levelRes;
  }
  render();
}

// ---------- 이벤트 ----------

function startTimer(mode, minutes, questId = null) {
  store.update((st) => {
    st.timer = { mode, minutes, questId, endsAt: Date.now() + minutes * 60000, pausedLeft: null };
  });
  view = 'timer';
  render();
}

function levelSpriteFor(r) {
  const s = store.get();
  if (r.body || !r.who || r.who === s.player.name) return () => bodySprite(s.player, 96);
  const ch = s.characters.find((c) => c.name === r.who);
  return () => (ch ? charSprite(ch, 96) : bodySprite(s.player, 96));
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  // 모달 바깥(어두운 배경)을 눌렀을 때만 닫기
  if (el.classList.contains('modal-back') && e.target.closest('[data-stop]')) return;
  const act = el.dataset.act;
  const id = el.dataset.id;
  const key = todayKey();
  const now = new Date();

  switch (act) {
    case 'illust-mode':
      ui.illustMode = el.dataset.mode;
      render();
      break;
    case 'show-char':
      ui.modal = { type: 'char', id };
      render();
      break;
    case 'equip':
      store.update((st) => {
        const t = findTarget(st, el.dataset.target);
        if (!t) return;
        t.equip = { ...(t.equip || {}), [el.dataset.slot]: el.dataset.skin || null };
      });
      break;
    case 'try-skin':
      ui.modal = { type: 'try', skin: id, target: ui.modal?.type === 'try' ? ui.modal.target : 'body' };
      render();
      break;
    case 'try-target':
      if (ui.modal?.type === 'try') ui.modal = { ...ui.modal, target: id };
      render();
      break;
    case 'buy-skin': {
      const k = skinById(id);
      if (!k || !confirm(`${k.emoji} ${k.name}을(를) ${k.cost}G에 살까요?`)) return;
      const wear = el.dataset.wear;
      store.update((st) => {
        if (st.player.gold < k.cost || st.wardrobe.includes(k.id)) return;
        st.player.gold -= k.cost;
        st.wardrobe.push(k.id);
        st.log.unshift({ at: Date.now(), text: `${k.emoji} ${k.name} 스킨 구매 (-${k.cost}G)` });
        const t = wear && findTarget(st, wear);
        if (t) t.equip = { ...(t.equip || {}), [k.slot]: k.id };
      });
      toast(wear ? `${k.emoji} ${k.name} 구매하고 입혔어요!` : `${k.emoji} ${k.name} 획득! 캐릭터 그림을 눌러 입혀보세요`, 'good');
      break;
    }
    case 'go-shop-skins':
      ui.modal = null;
      ui.shopTab = 'skins';
      view = 'shop';
      render();
      window.scrollTo(0, 0);
      break;
    case 'shop-tab':
      ui.shopTab = el.dataset.tab;
      render();
      break;
    case 'go-log':
      view = 'log';
      ui.logTab = el.dataset.tab || 'review';
      ui.logOffset = 0;
      render();
      window.scrollTo(0, 0);
      break;
    case 'log-tab':
      ui.logTab = el.dataset.tab;
      ui.logOffset = 0;
      render();
      break;
    case 'log-nav':
      ui.logOffset = Math.min(0, ui.logOffset + Number(el.dataset.d));
      render();
      break;
    case 'adv-tab':
      ui.advTab = el.dataset.tab;
      render();
      break;
    case 'travel': {
      const w = worldById(id);
      store.update((st) => {
        st.world = { ...(st.world || {}), current: w.id };
      });
      toast(`${w.emoji} ${w.name}(으)로 이동했어요!`, 'good');
      break;
    }
    case 'wheel-preset':
      ui.wheelRotation = 0;
      store.update((st) => {
        st.wheels = { ...(st.wheels || {}), preset: id };
      });
      break;
    case 'wheel-reset':
      store.update((st) => {
        const lists = { ...(st.wheels.lists || {}) };
        delete lists[st.wheels.preset];
        st.wheels = { ...st.wheels, lists };
      });
      break;
    case 'wheel-spin': {
      if (ui.spinning) return;
      const s0 = store.get();
      const items = wheelItems(s0);
      if (!items.length) return;
      const plan = planSpin(items, ui.wheelRotation);
      ui.spinning = true;
      ui.wheelRotation = plan.rotation;
      el.disabled = true;
      const wheel = document.getElementById('wheel');
      if (wheel) wheel.style.transform = `rotate(${plan.rotation}deg)`;
      const res = document.getElementById('wheel-result');
      if (res) res.innerHTML = '두근두근…';
      setTimeout(() => {
        ui.spinning = false;
        const item = items[plan.idx];
        let bonus = false;
        store.update((st) => {
          st.wheels = { ...st.wheels, last: { preset: st.wheels.preset, item, at: Date.now(), rotation: plan.rotation % 360 } };
          if (st.wheels.lastBonusDay !== key) {
            st.wheels.lastBonusDay = key;
            st.player.gold += 5;
            bonus = true;
          }
        });
        toast(`🎡 ${item}!${bonus ? ' (+5G)' : ''}`, 'good');
      }, 3700);
      break;
    }
    case 'lucky-open': {
      const s0 = store.get();
      if (s0.lucky?.lastDay === key) return;
      const box = document.getElementById('lucky-box');
      if (box) box.classList.add('shake');
      el.disabled = true;
      setTimeout(() => {
        const prize = openLuckyBox(s0.wardrobe || []);
        let ups = 0;
        store.update((st) => {
          if (prize.kind === 'gold') st.player.gold += prize.amount;
          if (prize.kind === 'xp') ups = G.addXp(st.player, prize.amount);
          if (prize.kind === 'skin') st.wardrobe.push(prize.skin.id);
          st.lucky = { lastDay: key, text: prize.text };
          st.log.unshift({ at: Date.now(), text: `행운 상자: ${prize.text}` });
        });
        beep();
        toast(`🎁 ${prize.text}`, 'good');
        if (ups) {
          celebrate({ ups, level: store.get().player.level }, store.get().player.name, () => bodySprite(store.get().player, 96));
          render();
        }
      }, 900);
      break;
    }
    case 'go':
      view = el.dataset.view;
      ui.modal = null;
      render();
      window.scrollTo(0, 0);
      if (view === 'crew') refreshCrew();
      break;
    case 'crew-tab':
      ui.crewTab = el.dataset.tab;
      render();
      break;
    case 'crew-refresh':
      refreshCrew(true);
      break;
    case 'crew-share': {
      const link = location.href.split('#')[0].split('?')[0];
      const text = `루틴 퀘스트 크루 "${C.crew.info.name}"에 들어와! 앱: ${link} · 크루 탭에서 초대 코드 ${C.crew.info.code} 입력`;
      if (navigator.share) navigator.share({ text }).catch(() => {});
      else navigator.clipboard?.writeText(text).then(() => toast('초대 문구를 복사했어요', 'good'), () => toast(`초대 코드: ${C.crew.info.code}`));
      break;
    }
    case 'boss-claim': {
      const c = C.crew;
      const ids = c.members.map((m) => m.user_id);
      const todo = B.claimables(ids, c.stats, c.me, todayKey(), C.claimedKeys());
      el.disabled = true;
      (async () => {
        const got = [];
        for (const f of todo) {
          try {
            got.push({ f, r: await C.claimBoss(f.kind, f.period) });
          } catch (e) {
            toast(e.message, 'warn');
          }
        }
        if (!got.length) return render();
        let ups = 0;
        store.update((st) => {
          for (const { f, r } of got) {
            st.player.gold += r.gold;
            ups += G.addXp(st.player, r.xp);
            if (r.skin && !st.wardrobe.includes(r.skin)) st.wardrobe.push(r.skin);
            st.log.unshift({ at: Date.now(), text: `${f.boss.emoji} ${f.boss.name} ${r.result === 'kill' ? '처치' : '참여'} 보상 (+${r.gold}G, 경험치 +${r.xp})${r.mvp ? ' 🏅MVP' : ''}` });
          }
        });
        const gold = got.reduce((a, x) => a + x.r.gold, 0);
        toast(`⚔️ 보스 보상 ${got.length}개! 🪙 +${gold}G${got.some((x) => x.r.mvp) ? ' · 🏅 MVP!' : ''}`, 'good');
        if (got.some((x) => x.r.skin)) toast('🐉 4주 연속 처치! 드래곤 비늘 망토를 얻었어요', 'good');
        if (ups) celebrate({ ups, level: store.get().player.level }, store.get().player.name, () => bodySprite(store.get().player, 96));
        render();
      })();
      break;
    }
    case 'whack-start': {
      let ok = false;
      store.update((st) => {
        ok = G.useTicket(st);
      });
      if (!ok) return toast('플레이권이 없어요. 퀘스트를 하면 모을 수 있어요', 'warn');
      playWhack({
        best: store.get().games?.whackBest || 0,
        onEnd: (score, r) => {
          let ups = 0;
          store.update((st) => {
            st.games ||= {};
            st.games.whackBest = Math.max(st.games.whackBest || 0, score);
            st.player.gold += r.gold;
            if (r.xp) ups = G.addXp(st.player, r.xp);
            st.log.unshift({ at: Date.now(), text: `👾 두더지잡기 ${score}점 (+${r.gold}G${r.xp ? `, 경험치 +${r.xp}` : ''})` });
          });
          if (ups) celebrate({ ups, level: store.get().player.level }, store.get().player.name, () => bodySprite(store.get().player, 96));
        },
      });
      break;
    }
    case 'breath-start':
      playBreath({
        onEnd: (sync, fat) => {
          if (sync == null) return;
          store.update((st) => {
            if (st.timer?.mode === 'break') st.timer.breathed = true;
            st.player.fatigue = Math.max(0, st.player.fatigue - fat);
            st.log.unshift({ at: Date.now(), text: `🫧 호흡 휴식 박자 ${Math.round(sync * 100)}%${fat ? ` (피로도 -${fat})` : ''}` });
          });
          if (fat) toast(`🫧 피로도 -${fat}`, 'good');
        },
      });
      break;
    case 'crew-switch':
      ui.crewAdd = false;
      C.selectCrew(id);
      render();
      break;
    case 'crew-add':
      ui.crewAdd = !ui.crewAdd;
      render();
      break;
    case 'crew-leave':
      if (!confirm(`'${C.crew.info.name}' 크루에서 나갈까요? 내 게임 기록은 그대로 남아요.`)) return;
      C.leaveCrew().then(render, (e) => toast(e.message, 'warn'));
      break;
    case 'gift': {
      const kind = el.dataset.kind;
      const to = C.nameOf(id);
      const amount = 0;
      let msg = '';
      if (kind !== 'potion') {
        const m = prompt(`${to}님에게 한마디 (안 써도 돼요)`, kind === 'cheer' ? '오늘도 화이팅!' : '');
        if (m == null) return;
        msg = m.slice(0, 60);
      } else if (!confirm(`${to}님에게 🧪 회복약(피로 -20)을 보낼까요? 같은 친구에게 하루 1개만 보낼 수 있어요.`)) return;
      el.disabled = true;
      C.sendGift(id, kind, amount, msg).then(
        () => {
          render();
          toast(`${GIFT_INFO[kind].emoji} ${to}님에게 ${GIFT_INFO[kind].name}을(를) 보냈어요!`, 'good');
        },
        (e) => {
          el.disabled = false;
          toast(e.message, 'warn');
        }
      );
      break;
    }
    case 'gift-claim':
      el.disabled = true;
      C.claimAll().then(applyGifts, (e) => {
        el.disabled = false;
        toast(e.message, 'warn');
      });
      break;
    case 'pick-gender':
      ui.onboardGender = id;
      ui.onboardHair = defaultHair(id);
      refreshOnboardLooks();
      break;
    case 'pick-hair':
      ui.onboardHair = id;
      refreshOnboardLooks();
      break;
    case 'set-gender':
      store.update((st) => {
        st.player.gender = id;
        // 아직 헤어를 정하지 않은 캐릭터는 성별 기본 헤어로
        for (const t of [st.player, ...st.characters]) {
          if (t.equip?.hair && !canWear(st, skinById(t.equip.hair))) t.equip = { ...t.equip, hair: null };
        }
      });
      toast(`${GENDERS[id].emoji} 기본 헤어가 열렸어요! 캐릭터 그림을 눌러 바꿔보세요`, 'good');
      break;
    case 'pick-class':
      // 다시 그리지 않고 버튼 모양만 바꿔서 입력한 이름이 지워지지 않게 함
      ui.onboardPick.has(id) ? ui.onboardPick.delete(id) : ui.onboardPick.add(id);
      el.classList.toggle('on', ui.onboardPick.has(id));
      break;
    case 'wake': {
      let res;
      const input = document.getElementById('wake-time')?.value;
      const at = input ? timeInGameDay(input, key, store.get().settings.dayStartHour) : now;
      if (!at) return toast('일어난 시간을 확인해주세요', 'warn');
      if (at.getTime() > now.getTime() + 60000) return toast('아직 오지 않은 시간이에요. 일어난 시간을 다시 확인해주세요', 'warn');
      store.update((st) => {
        res = G.wakeUp(st, at, key, el.dataset.mood);
        if (res) st.days[key].checkinAt = now.getTime(); // 실제로 앱을 연 시각 (늦게 열었는지 판단용)
      });
      if (res) {
        toast(`☀️ 기상 체크인! +${res.xp} XP${res.onTime ? ' (목표 시간 보너스!)' : ''}`, res.onTime ? 'good' : '');
        if (res.slept != null) setTimeout(() => toast(`😴 수면 ${res.slept.toFixed(1)}시간 → 피로도 ${store.get().player.fatigue}`), 900);
        res.level = store.get().player.level;
        celebrate(res, store.get().player.name, () => bodySprite(store.get().player, 96));
        render();
      }
      break;
    }
    case 'sleep': {
      const tg = G.sleepTargets(store.get(), key);
      const early = G.minutesOfGameDay(now, key) < tg.bed - 180;
      const msg = early
        ? `아직 이른 시간이에요 (목표 ${G.fmtMin(tg.bed)}). 목표 3시간 전부터 보너스를 받을 수 있어요. 그래도 지금 잠자리에 드나요?`
        : '지금 잠자리에 드나요? 취침 시간이 기록돼요.';
      if (!confirm(msg)) return;
      let res;
      store.update((st) => {
        res = G.goToSleep(st, now, key);
      });
      if (res) {
        toast(
          res.onTime
            ? `🌙 목표 시간 안에 취침! +${res.xp} XP, +${res.gold}G`
            : res.early
              ? `🌙 취침 기록 +${res.xp} XP. 푹 쉬어요!`
              : `🌙 취침 기록 +${res.xp} XP. 내일은 조금 더 일찍!`,
          res.onTime ? 'good' : ''
        );
        res.level = store.get().player.level;
        celebrate(res, store.get().player.name, () => bodySprite(store.get().player, 96));
        render();
      }
      break;
    }
    case 'repeat':
    case 'complete-ontime':
    case 'complete': {
      let res;
      store.update((st) => {
        let at = now;
        if (act === 'complete-ontime') {
          // 마감 1분 전에 한 것으로 기록 (일어난 시각보다 앞서지 않게)
          const q = st.quests.find((x) => x.id === id);
          const d = st.days[key];
          if (q?.anchor && d?.wakeAt) at = new Date(Math.max(d.wakeAt, d.wakeAt + q.anchor.offsetMin * 60000 - 60000));
        }
        res = G.completeQuest(st, id, at, key, { repeat: act === 'repeat' });
      });
      if (res) {
        toast(`+${res.xp} XP · +${res.gold}G${res.onTime ? ' ⏰보너스' : ''}${res.mult < 1 ? ' (피로로 감소)' : ''}`, 'good');
        if (res.tickets) setTimeout(() => toast(`🎟️ 미니게임 플레이권 +${res.tickets}!`, 'good'), 600);
        const fat = store.get().player.fatigue;
        if (fat >= 80) setTimeout(() => toast('😵 많이 지쳤어요. 휴식 퀘스트를 해볼까요?', 'warn'), 900);
        celebrate(res, res.who, levelSpriteFor(res));
        render();
      }
      break;
    }
    case 'undo':
      if (!confirm('완료를 취소할까요? 받은 경험치·골드가 회수되고, 이 퀘스트로 레벨이 올랐다면 레벨도 내려가요.')) return;
      store.update((st) => G.undoQuest(st, id, key));
      break;
    case 'start-focus': {
      const q = store.get().quests.find((x) => x.id === id);
      if (q) startTimer('focus', q.minutes || 25, q.id);
      break;
    }
    case 'start-break':
      ui.modal = null;
      ui.pendingLevel = null;
      startTimer('break', Number(el.dataset.min));
      break;
    case 'timer-pause':
      store.update((st) => {
        st.timer.pausedLeft = st.timer.endsAt - Date.now();
      });
      break;
    case 'timer-resume':
      store.update((st) => {
        st.timer.endsAt = Date.now() + st.timer.pausedLeft;
        st.timer.pausedLeft = null;
      });
      break;
    case 'timer-cancel':
      if (!confirm('타이머를 그만둘까요? 보상은 받지 않아요.')) return;
      store.update((st) => {
        st.timer = null;
      });
      break;
    case 'toggle-char':
      ui.editingChar = ui.editingChar === id ? null : id;
      render();
      break;
    case 'edit-quest':
      ui.editingQuest = id;
      render();
      break;
    case 'edit-quest-cancel':
      ui.editingQuest = null;
      render();
      break;
    case 'crew-kick':
    case 'crew-unban':
    case 'crew-pass': {
      const name = act === 'crew-unban' ? C.crew.bans.find((b) => b.user_id === id)?.nickname : C.nameOf(id);
      const ask = {
        'crew-kick': `${name}님을 크루에서 내보낼까요? 내보내면 초대 코드로 다시 들어올 수 없어요. (차단 풀기로 되돌릴 수 있어요)`,
        'crew-unban': `${name}님의 차단을 풀까요? 초대 코드로 다시 들어올 수 있게 돼요.`,
        'crew-pass': `${name}님에게 크루장을 넘길까요? 넘기면 나는 크루원 관리를 할 수 없어요.`,
      }[act];
      if (!confirm(ask)) return;
      const fn = { 'crew-kick': C.kickMember, 'crew-unban': C.unbanMember, 'crew-pass': C.passLeader }[act];
      fn(id)
        .then(() => {
          toast({ 'crew-kick': `${name}님을 내보냈어요`, 'crew-unban': '차단을 풀었어요', 'crew-pass': `👑 ${name}님이 크루장이 됐어요` }[act], 'good');
          render();
        })
        .catch((e) => toast(e.message, 'warn'));
      break;
    }
    case 'promise-done': {
      let res;
      store.update((st) => {
        res = G.keepPromise(st, key);
      });
      if (res) {
        toast(`📝 약속 지킴! +${res.xp} XP · +${res.gold}G${res.fast ? ' ⏰보너스' : ''}`, 'good');
        if (res.tickets) setTimeout(() => toast(`🎟️ 미니게임 플레이권 +${res.tickets}!`, 'good'), 600);
        if (res.ups) celebrate({ ups: res.ups, level: res.level }, store.get().player.name, () => bodySprite(store.get().player, 96));
      }
      break;
    }
    case 'promise-undo':
      if (!confirm('아침 약속 완료를 취소할까요? 받은 경험치·골드가 회수돼요.')) return;
      store.update((st) => G.undoPromise(st, key));
      break;
    case 'set-lang':
      if (id !== lang) setLang(id);
      break;
    case 'review-month': {
      const cur = ui.reviewMonth || todayKey().slice(0, 7);
      const [y, m] = cur.split('-').map(Number);
      const d = new Date(y, m - 1 + Number(el.dataset.dir), 1);
      ui.reviewMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      render();
      break;
    }
    case 'del-quest':
      if (!confirm('이 퀘스트를 삭제할까요?')) return;
      store.update((st) => {
        const q = st.quests.find((x) => x.id === id);
        if (q) q.active = false;
      });
      break;
    case 'del-char': {
      const ch = store.get().characters.find((c) => c.id === id);
      if (!ch || !confirm(`${ch.name}을(를) 파티에서 떠나보낼까요? 레벨과 퀘스트가 사라져요.`)) return;
      store.update((st) => {
        st.characters = st.characters.filter((c) => c.id !== id);
        st.quests.forEach((q) => {
          if (q.charId === id) q.active = false;
        });
      });
      break;
    }
    case 'open-modal':
      ui.modal = { type: el.dataset.modal };
      render();
      break;
    case 'close-modal':
      ui.modal = null;
      if (ui.pendingLevel) {
        const r = ui.pendingLevel;
        ui.pendingLevel = null;
        celebrate(r, r.who, levelSpriteFor(r));
      }
      render();
      break;
    case 'buy': {
      const r = store.get().rewards.find((x) => x.id === id);
      if (!r || !confirm(`${r.emoji} ${r.title}을(를) ${r.cost}G에 살까요?`)) return;
      store.update((st) => G.buyReward(st, id, key));
      toast(`${r.emoji} ${r.title} 획득! 마음껏 즐기세요`, 'good');
      break;
    }
    case 'del-reward':
      if (!confirm('이 보상을 상점에서 뺄까요?')) return;
      store.update((st) => {
        st.rewards = st.rewards.filter((r) => r.id !== id);
      });
      break;
    case 'export': {
      const name = `routine-quest-backup-${key}.json`;
      const json = store.exportJson();
      // 폰에서는 공유 창(파일에 저장, 카톡 보내기 등)이 다운로드보다 잘 됨
      try {
        const file = new File([json], name, { type: 'application/json' });
        if (navigator.canShare?.({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
          navigator.share({ files: [file], title: '루틴 퀘스트 백업' }).catch((err) => {
            if (err?.name !== 'AbortError') downloadBackup(json, name);
          });
          break;
        }
      } catch {}
      downloadBackup(json, name);
      break;
    }
    case 'moved-wipe':
      if (!confirm('이 브라우저에 남은 기록을 지울까요? (옮겨간 브라우저의 기록은 그대로예요)')) return;
      store.reset();
      ['routine-quest-crew', 'routine-quest-auth'].forEach((k) => localStorage.removeItem(k));
      location.reload();
      break;
    case 'copy-backup': {
      const code = store.exportJson(true);
      const done = () => toast('📋 백업 코드를 복사했어요. 새 브라우저에서 붙여넣기 하세요', 'good');
      const fallback = () => {
        const ta = document.createElement('textarea');
        ta.value = code;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, code.length);
        const ok = document.execCommand('copy');
        ta.remove();
        ok ? done() : toast('복사가 안 됐어요. 백업 내보내기를 써주세요', 'warn');
      };
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(code).then(done, fallback);
      else fallback();
      break;
    }
    case 'reset':
      if (confirm('정말 모든 기록을 지울까요? 되돌릴 수 없어요.') && confirm('한 번 더 확인: 전부 삭제합니다.')) {
        store.reset();
        view = 'today';
        ui = freshUi();
        render();
      }
      break;
  }
});

function downloadBackup(json, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // 바로 지우면 폰에서 다운로드가 실패할 수 있어 잠시 뒤에 정리
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast('💾 백업 파일을 저장했어요 (다운로드 폴더)', 'good');
}

function importBackup(txt) {
  try {
    store.importJson(txt);
    ui = freshUi();
    view = 'today';
    render();
    toast('✅ 백업을 불러왔어요', 'good');
    refreshCrew(true); // 크루 자리 이어받기
  } catch (err) {
    toast(`불러오기 실패: ${err.message}`, 'warn');
  }
}

document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset?.act === 'import' && el.files?.[0]) {
    // 오래된 폰 브라우저는 file.text()가 없어서 FileReader 사용
    const reader = new FileReader();
    reader.onload = () => importBackup(String(reader.result || ''));
    reader.onerror = () => toast('파일을 읽지 못했어요', 'warn');
    reader.readAsText(el.files[0]);
    el.value = ''; // 같은 파일을 다시 골라도 동작하게
  }
});

document.addEventListener('submit', (e) => {
  const form = e.target.closest('[data-form]');
  if (!form) return;
  e.preventDefault();
  const fd = new FormData(form);
  const kind = form.dataset.form;

  if (kind === 'onboard') {
    const name = String(fd.get('name')).trim();
    if (!ui.onboardPick.size) return toast('캐릭터를 하나 이상 골라주세요', 'warn');
    store.update((st) => {
      st.player.name = name;
      const sl = st.settings.sleep;
      const goalBed = parseTime(String(fd.get('goalBed')), true);
      const wkWake = parseTime(String(fd.get('goalWake')), false);
      const endWake = parseTime(String(fd.get('goalWakeEnd')), false);
      sl.startBed = Math.max(parseTime(String(fd.get('curBed')), true), goalBed);
      sl.startWake = Math.max(parseTime(String(fd.get('curWake')), false), Math.min(wkWake, endWake));
      sl.stepMin = Number(fd.get('stepMin')) || 15;
      sl.bed = [0, 1, 2, 3, 4, 5, 6].map(() => goalBed);
      sl.wake = [0, 1, 2, 3, 4, 5, 6].map((d) => (d === 0 || d === 6 ? endWake : wkWake));
      st.player.gender = ui.onboardGender;
      st.player.equip = { ...(st.player.equip || {}), hair: ui.onboardHair };
      ui.onboardPick.forEach((cid) => G.createCharacter(st, cid));
      st.characters.forEach((c) => (c.equip = { ...(c.equip || {}), hair: ui.onboardHair }));
      G.seedBodyQuests(st);
      st.settings.startDate = todayKey();
      st.onboarded = true;
    });
    view = 'today';
    toast(`환영해요, ${name}! 기상 체크인으로 하루를 시작하세요`, 'good');
  } else if (kind === 'import-text') {
    const code = String(fd.get('code') || '').trim();
    if (!code) return toast('붙여넣은 내용이 없어요', 'warn');
    if (!confirm('지금 기록을 이 백업으로 바꿀까요?')) return;
    importBackup(code);
  } else if (kind === 'add-quest') {
    const charId = form.dataset.char || null;
    const offset = Number(fd.get('anchor'));
    const labels = ANCHOR_LABELS;
    store.update((st) => {
      st.quests.push(
        G.makeQuest({
          title: String(fd.get('title')).trim(),
          type: fd.get('type'),
          minutes: Number(fd.get('minutes')),
          charId,
          anchor: offset ? { offsetMin: offset, label: labels[offset] } : null,
        })
      );
    });
    toast('퀘스트 추가!', 'good');
  } else if (kind === 'edit-quest') {
    const offset = Number(fd.get('anchor'));
    const owner = String(fd.get('owner') || '');
    store.update((st) => {
      const q = st.quests.find((x) => x.id === form.dataset.id);
      if (!q) return;
      q.title = String(fd.get('title')).trim() || q.title;
      q.type = fd.get('type');
      q.minutes = Number(fd.get('minutes')) || 0;
      q.anchor = offset ? { offsetMin: offset, label: ANCHOR_LABELS[offset] } : null;
      q.charId = owner && st.characters.some((c) => c.id === owner) ? owner : null;
    });
    ui.editingQuest = null;
    render();
    toast('퀘스트를 고쳤어요', 'good');
  } else if (kind === 'add-char') {
    const classId = fd.get('classId');
    const opts = {
      name: String(fd.get('name') || '').trim() || undefined,
      emoji: String(fd.get('emoji') || '').trim() || undefined,
      color: classId === 'custom' ? fd.get('color') : undefined,
    };
    ui.modal = null;
    store.update((st) => G.createCharacter(st, classId, opts));
    toast('새 동료가 합류했어요!', 'good');
  } else if (kind === 'start-timer') {
    const questId = fd.get('questId') || null;
    const q = questId ? store.get().quests.find((x) => x.id === questId) : null;
    startTimer('focus', q ? q.minutes || 25 : Number(fd.get('minutes')), questId);
  } else if (kind === 'wheel-items') {
    const items = String(fd.get('items'))
      .split(/[\n,]/)
      .map((x) => x.trim())
      .filter(Boolean)
      .slice(0, 12);
    if (items.length < 2) return toast('선택지는 2개 이상 필요해요', 'warn');
    store.update((st) => {
      st.wheels = { ...st.wheels, lists: { ...(st.wheels.lists || {}), [st.wheels.preset]: items } };
    });
    toast('돌림판을 고쳤어요', 'good');
  } else if (kind === 'add-reward') {
    store.update((st) => {
      st.rewards.push({ id: store.uid(), title: String(fd.get('title')).trim(), emoji: String(fd.get('emoji') || '🎁'), cost: Number(fd.get('cost')) });
    });
    toast('보상 추가!', 'good');
  } else if (kind === 'review') {
    let res;
    store.update((st) => {
      res = G.submitReview(st, todayKey(), { rating: Number(fd.get('rating')), good: fd.get('good'), tomorrow: fd.get('tomorrow') });
    });
    toast(res.xp ? '회고 완료! +15 XP, +10G 🌙' : '회고를 수정했어요', 'good');
    if (res.ups) {
      celebrate({ ups: res.ups, level: store.get().player.level }, store.get().player.name, () => bodySprite(store.get().player, 96));
      render();
    }
  } else if (kind === 'crew-create' || kind === 'crew-join') {
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    const job = kind === 'crew-create' ? C.createCrew(String(fd.get('name')).trim(), store.get()) : C.joinCrew(String(fd.get('code')).trim(), store.get());
    job.then(
      () => {
        ui.crewAdd = false;
        toast(kind === 'crew-create' ? `🏆 크루를 만들었어요! 초대 코드 ${C.crew.info?.code}` : `🏆 '${C.crew.info?.name}' 크루에 들어왔어요!`, 'good');
        render();
      },
      (e) => {
        btn.disabled = false;
        toast(e.message, 'warn');
      }
    );
  } else if (kind === 'settings') {
    store.update((st) => {
      st.player.name = String(fd.get('name')).trim() || st.player.name;
      const sl = st.settings.sleep;
      for (let i = 0; i < 7; i++) {
        sl.bed[i] = parseTime(fd.get(`bed${i}`), true);
        sl.wake[i] = parseTime(fd.get(`wake${i}`), false);
      }
      sl.startBed = parseTime(fd.get('startBed'), true);
      sl.startWake = parseTime(fd.get('startWake'), false);
      sl.stepMin = Number(fd.get('stepMin')) || 15;
    });
    toast('저장했어요', 'good');
  }
});

// 다른 날로 넘어갔거나 앱을 다시 열었을 때 화면 갱신
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    store.sync().then((r) => r || render());
    refreshCrew();
  }
});
// 창을 나란히 띄워두고 오갈 때도 최신 기록으로 맞춤 (다른 프로필·다른 브라우저는 폴더 파일로)
window.addEventListener('focus', () => {
  store.sync(); // 바뀐 게 있을 때만 다시 그림
  refreshCrew();
});

store.load();
store.subscribe(render);
store.subscribe((st) => C.queuePush(st)); // 크루에 오늘 요약 올리기
render();
refreshCrew(true);
// 폴더 파일(data/save.json)에 더 최신 기록이 있으면 불러옴
store.sync().then((restored) => {
  if (restored) toast('💾 폴더에 저장된 기록을 불러왔어요', 'good');
  else render();
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
