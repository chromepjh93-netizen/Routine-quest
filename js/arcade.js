// 미니게임 화면: 👾 몬스터 두더지잡기, 🫧 호흡 휴식 게임
// 앱 화면(#app)이 다시 그려져도 게임이 끊기지 않도록 body에 따로 띄움

import { monsterSvg } from './monsters.js';

function overlay(cls) {
  const el = document.createElement('div');
  el.className = `arcade ${cls}`;
  document.body.appendChild(el);
  document.body.classList.add('arcade-open');
  return el;
}
function closeOverlay(el) {
  el.remove();
  if (!document.querySelector('.arcade')) document.body.classList.remove('arcade-open');
}

// ---------- 👾 몬스터 두더지잡기 ----------

export const WHACK_SECONDS = 30;

// 때리는 소리 (소리 파일 없이 그 자리에서 만들어 냄)
let audio = null;

// 아이폰은 버튼을 누른 순간에만 소리를 켤 수 있어서, 시작 버튼을 누를 때 부름
function wakeAudio() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch {
    audio = null; // 소리를 못 내는 브라우저면 조용히 진행
  }
}

// from → to 높이로 미끄러지며 사라지는 짧은 음
function tone(type, from, to, at, len, vol) {
  const t = audio.currentTime + at;
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(audio.destination);
  o.start(t);
  o.stop(t + len);
}

export function hitSound(kind) {
  wakeAudio();
  if (!audio) return;
  if (kind === 'bad') {
    // 삐빅, 땡! (낮게 떨어지는 소리)
    tone('sawtooth', 220, 150, 0, 0.14, 0.28);
    tone('sawtooth', 150, 75, 0.15, 0.3, 0.32);
    return;
  }
  // 퍽! 하고 뿅
  tone('sine', 260, 60, 0, 0.1, 0.5);
  tone('square', 520, 880, 0.02, 0.09, 0.12);
  // 황금 드래곤은 띠로링까지
  if (kind === 'gold') [988, 1319, 1760].forEach((f, i) => tone('square', f, f, 0.1 + i * 0.07, 0.14, 0.08));
}
const GOOD = ['slime', 'owl', 'ghost', 'orc', 'golem', 'imp'];

// 점수 → 보상
export function whackReward(score, best) {
  const gold = Math.max(0, Math.min(25, score));
  const xp = score >= 25 ? 10 : score >= 15 ? 5 : 0;
  const record = score > (best || 0);
  return { gold: gold + (record && score >= 10 ? 5 : 0), xp, record };
}

export function playWhack({ best = 0, onEnd }) {
  wakeAudio();
  const el = overlay('whack');
  el.innerHTML = `<div class="arcade-box">
    <div class="arcade-top"><span>⏱️ <b class="w-time">${WHACK_SECONDS}</b>초</span><span>점수 <b class="w-score">0</b></span><span class="muted">최고 ${best}</span></div>
    <div class="whack-grid">${[...Array(9)].map((_, i) => `<button class="hole" data-i="${i}"><span class="mon"></span></button>`).join('')}</div>
    <p class="small center muted">몬스터를 잡으면 +1 · 🐉 황금 드래곤 +3 · 🧚 핑계 요정은 잡으면 -2!</p>
    <div class="arcade-ready"><div class="big-count">3</div></div>
  </div>`;
  const holes = [...el.querySelectorAll('.hole')];
  const $score = el.querySelector('.w-score');
  const $time = el.querySelector('.w-time');
  let score = 0;
  let running = false;
  const timers = new Set();
  const later = (fn, ms) => {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };

  const pop = (h, kind) => {
    h.dataset.kind = kind;
    const id = kind === 'gold' ? 'dragon' : kind === 'bad' ? 'fairy' : GOOD[Math.floor(Math.random() * GOOD.length)];
    h.querySelector('.mon').innerHTML = monsterSvg(id, 'normal', 76);
    h.classList.remove('hit', 'miss');
    h.classList.add('up', kind);
  };
  const hide = (h) => {
    h.classList.remove('up', 'gold', 'bad', 'good');
    delete h.dataset.kind;
  };

  let t0 = 0;
  const spawn = () => {
    if (!running) return;
    const elapsed = (Date.now() - t0) / 1000;
    const speed = Math.max(0.55, 1 - elapsed / 45); // 점점 빨라짐
    const free = holes.filter((h) => !h.dataset.kind);
    if (free.length) {
      const h = free[Math.floor(Math.random() * free.length)];
      const r = Math.random();
      pop(h, r < 0.07 ? 'gold' : r < 0.25 ? 'bad' : 'good');
      later(() => h.dataset.kind && hide(h), 1050 * speed);
    }
    later(spawn, (420 + Math.random() * 380) * speed);
  };

  holes.forEach((h) =>
    h.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const kind = h.dataset.kind;
      if (!running || !kind) return;
      hitSound(kind);
      score = Math.max(0, score + (kind === 'gold' ? 3 : kind === 'bad' ? -2 : 1));
      $score.textContent = score;
      hide(h);
      h.classList.add(kind === 'bad' ? 'miss' : 'hit');
      h.querySelector('.mon').innerHTML = `<span class="pop-text">${kind === 'gold' ? '+3' : kind === 'bad' ? '-2' : '+1'}</span>`;
      later(() => h.classList.remove('hit', 'miss'), 300);
    })
  );

  // 3, 2, 1 카운트다운 후 시작
  const ready = el.querySelector('.arcade-ready');
  const count = el.querySelector('.big-count');
  let c = 3;
  const tick = () => {
    if (c === 0) {
      ready.remove();
      running = true;
      t0 = Date.now();
      spawn();
      const end = t0 + WHACK_SECONDS * 1000;
      const clock = () => {
        const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
        $time.textContent = left;
        if (left <= 0) return finish();
        later(clock, 200);
      };
      clock();
      return;
    }
    count.textContent = c;
    c -= 1;
    later(tick, 700);
  };
  tick();

  function finish() {
    running = false;
    timers.forEach(clearTimeout);
    holes.forEach(hide);
    const r = whackReward(score, best);
    el.querySelector('.arcade-box').insertAdjacentHTML(
      'beforeend',
      `<div class="arcade-result">
        <h2>${r.record ? '🏆 최고 기록!' : '⏰ 끝!'}</h2>
        <p class="big-score">${score}점</p>
        <p>🪙 +${r.gold}G${r.xp ? ` · 경험치 +${r.xp}` : ''}${r.record && score >= 10 ? ' <small>(기록 보너스 +5G 포함)</small>' : ''}</p>
        <button class="btn primary big" data-close>받기</button>
      </div>`
    );
    el.querySelector('[data-close]').addEventListener('click', () => {
      closeOverlay(el);
      onEnd?.(score, r);
    });
  }
}

// ---------- 🫧 호흡 휴식 게임 ----------
// 들이쉴 때(4초)·참을 때(4초)는 화면을 누르고, 내쉴 때(6초)는 손을 떼요. 4번 반복(약 1분).

export const BREATH = [
  { name: '들이쉬기', sec: 4, press: true },
  { name: '참기', sec: 4, press: true },
  { name: '내쉬기', sec: 6, press: false },
];
export const BREATH_ROUNDS = 4;

export function breathReward(sync) {
  if (sync >= 0.85) return 15;
  if (sync >= 0.6) return 10;
  return 0;
}

export function playBreath({ onEnd }) {
  const el = overlay('breath');
  el.innerHTML = `<div class="arcade-box">
    <div class="arcade-top"><span>🫧 호흡 <b class="b-round">1</b>/${BREATH_ROUNDS}</span><span>박자 맞춤 <b class="b-sync">-</b></span><button class="chip" data-quit>그만</button></div>
    <div class="breath-stage" touch-action="none">
      <div class="breath-ring"><div class="breath-ball"></div></div>
      <div class="breath-text">화면을 누르고 있으면 시작해요</div>
      <div class="breath-sub small muted">들이쉬기·참기 = 누르기 · 내쉬기 = 손 떼기</div>
    </div>
  </div>`;
  const stage = el.querySelector('.breath-stage');
  const ball = el.querySelector('.breath-ball');
  const $text = el.querySelector('.breath-text');
  const $sub = el.querySelector('.breath-sub');
  const $round = el.querySelector('.b-round');
  const $sync = el.querySelector('.b-sync');
  let pressing = false;
  let started = 0;
  let good = 0;
  let total = 0;
  let raf = 0;
  const cycle = BREATH.reduce((a, p) => a + p.sec, 0);

  const down = (e) => {
    e.preventDefault();
    pressing = true;
    stage.classList.add('pressing');
    if (!started) {
      started = performance.now();
      raf = requestAnimationFrame(loop);
    }
  };
  const up = () => {
    pressing = false;
    stage.classList.remove('pressing');
  };
  stage.addEventListener('pointerdown', down);
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => stage.addEventListener(ev, up));

  let lastSample = 0;
  function loop(now) {
    const t = (now - started) / 1000;
    const round = Math.floor(t / cycle);
    if (round >= BREATH_ROUNDS) return finish();
    let inCycle = t - round * cycle;
    let phase = BREATH[0];
    let pt = inCycle;
    for (const p of BREATH) {
      if (pt < p.sec) {
        phase = p;
        break;
      }
      pt -= p.sec;
    }
    // 공 크기: 들이쉬면 커지고, 참으면 그대로, 내쉬면 작아짐
    const scale = phase.name === '들이쉬기' ? 0.45 + 0.55 * (pt / phase.sec) : phase.name === '참기' ? 1 : 1 - 0.55 * (pt / phase.sec);
    ball.style.transform = `scale(${scale.toFixed(3)})`;
    $text.textContent = `${phase.name} ${Math.ceil(phase.sec - pt)}`;
    $sub.textContent = phase.press ? '👆 누르고 있어요' : '✋ 손을 떼요';
    $round.textContent = round + 1;
    if (now - lastSample > 100) {
      lastSample = now;
      total += 1;
      if (pressing === phase.press) good += 1;
      $sync.textContent = `${Math.round((good / total) * 100)}%`;
      ball.classList.toggle('off', pressing !== phase.press);
    }
    raf = requestAnimationFrame(loop);
  }

  function finish() {
    cancelAnimationFrame(raf);
    const sync = total ? good / total : 0;
    const fat = breathReward(sync);
    el.querySelector('.arcade-box').insertAdjacentHTML(
      'beforeend',
      `<div class="arcade-result">
        <h2>${fat ? '🫧 잘 쉬었어요!' : '🙂 수고했어요'}</h2>
        <p class="big-score">박자 ${Math.round(sync * 100)}%</p>
        <p>${fat ? `피로도 -${fat}` : '60% 이상 맞추면 피로도가 내려가요. 다음 휴식 때 다시 해봐요!'}</p>
        <button class="btn primary big" data-close>확인</button>
      </div>`
    );
    el.querySelector('[data-close]').addEventListener('click', () => {
      closeOverlay(el);
      onEnd?.(sync, fat);
    });
  }

  el.querySelector('[data-quit]').addEventListener('click', () => {
    cancelAnimationFrame(raf);
    closeOverlay(el);
    onEnd?.(null, 0);
  });
}
