// 언어 선택: 화면을 한국어로 그린 뒤, 영어를 고른 경우 화면의 글자를 사전(i18n-en.js)으로 바꿔줌.
// 기능 코드는 그대로 두고 보이는 글자만 바뀜. 내가 쓴 글(퀘스트 이름, 회고 등)은 사전에 없으면 그대로.

import { EN } from './i18n-en.js';

const KEY = 'routine-quest-lang';
const HANGUL = /[가-힣]/;

export const LANGS = { ko: '한국어', en: 'English' };

function detect() {
  const saved = localStorage.getItem(KEY);
  if (saved && LANGS[saved]) return saved;
  // 이미 쓰던 사람은 그대로 한국어 (업데이트로 갑자기 바뀌지 않게). 처음 쓰는 사람만 폰 언어를 따라감
  if (localStorage.getItem('routine-quest-v1')) return 'ko';
  return (navigator.language || 'ko').toLowerCase().startsWith('ko') ? 'ko' : 'en';
}

export let lang = detect();

export function setLang(l) {
  localStorage.setItem(KEY, l);
  location.reload(); // 한국어로 돌아갈 때도 깔끔하게 다시 그림
}

// {} 자리가 있는 문구는 정규식으로 바꿔서 찾음 (긴 문구부터)
const exact = new Map();
const patterns = [];
const escRe = (s) => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
for (const [ko, en] of Object.entries(EN)) {
  if (!ko.includes('{}')) {
    exact.set(ko, en);
    continue;
  }
  // 바로 뒤에 단위(분·개·점·일…)가 오는 자리는 숫자만
  const pieces = ko.split('{}').map((p) => escRe(p).replace(/[{}]/g, '\\$&'));
  const src = pieces.reduce((acc, p, i) => (i === 0 ? p : acc + (/^(분|개|점|일|시간|초|장|주차|%|G|년|월|단계|번)/.test(ko.split('{}')[i]) ? '(-?[\\d.,]+)' : '(.*?)') + p), '');
  const re = new RegExp('^' + src + '$', 's');
  const greedy = new RegExp(re.source.replace(/\(\.\*\?\)/g, '(.*)'), 's');
  patterns.push({ re, greedy, en, size: ko.replace(/\{\}/g, '').length });
}
patterns.sort((a, b) => b.size - a.size);

function fill(en, groups) {
  let i = 0;
  return en.replace(/\{(\d?)\}/g, (_, n) => {
    const v = groups[n === '' ? i++ : Number(n)] ?? '';
    return translate(v);
  });
}

const cache = new Map();

function lookup(core) {
  const e = exact.get(core);
  if (e !== undefined) return e;
  // 맞는 틀 중 번역 못 한 한글이 가장 적게 남는 것을 고름
  let best;
  let bestLeft = Infinity;
  for (const p of patterns) {
    for (const re of [p.re, p.greedy]) {
      const g = re.exec(core);
      if (!g) continue;
      const parts = g.slice(1);
      const left = parts.filter((x) => HANGUL.test(translate(x))).length;
      // "{}분"처럼 글자가 거의 없는 틀은, 남는 자리에 한글이 있으면 쓰지 않음
      if (p.size <= 3 && left) continue;
      if (left < bestLeft) {
        best = fill(p.en, parts);
        bestLeft = left;
        if (!left) return best;
      }
    }
  }
  return best;
}

// 문자열 하나 번역 (앞뒤 공백은 그대로)
export function translate(text) {
  if (lang === 'ko' || !text || !HANGUL.test(text)) return text;
  const hit = cache.get(text);
  if (hit !== undefined) return hit;
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
  const core = m[2];
  let out = exact.get(core);
  if (out === undefined) {
    const sp0 = /^([^\p{L}\p{N}]+\s)([\s\S]+)$/u.exec(core);
    const e = sp0 && exact.get(sp0[2]);
    if (e !== undefined && e !== null) out = sp0[1] + e;
  }
  if (out === undefined) out = lookup(core);
  // "👩 여자"처럼 앞에 이모지·기호가 붙은 경우: 앞부분은 두고 뒤만 번역
  if (out === undefined) {
    const sp = /^([^\p{L}\p{N}]+\s)([\s\S]+)$/u.exec(core);
    if (sp) {
      const rest = lookup(sp[2]);
      if (rest !== undefined) out = sp[1] + rest;
    }
  }
  // "휴식 · 20분 ·"처럼 · 로 이어진 조각은 조각마다
  if (out === undefined && core.includes('·')) {
    const parts = core.split(/(\s*·\s*)/);
    const tr = parts.map((x, i) => (i % 2 ? x : translate(x)));
    if (tr.join('') !== core) out = tr.join('');
  }
  // 여러 줄이면 줄마다
  if (out === undefined && core.includes('\n')) out = core.split('\n').map(translate).join('\n');
  const res = out === undefined ? text : m[1] + out + m[3];
  if (cache.size > 5000) cache.clear();
  cache.set(text, res);
  return res;
}

const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA']);
const ATTRS = ['placeholder', 'title', 'aria-label'];

function fixNode(node) {
  if (node.nodeType === 3) {
    const p = node.parentNode;
    if (!p || SKIP.has(p.nodeName) || p.closest?.('[data-notr]')) return;
    const t = translate(node.data);
    if (t !== node.data) node.data = t;
    return;
  }
  if (node.nodeType !== 1) return;
  for (const a of ATTRS) {
    const v = node.getAttribute(a);
    if (v && HANGUL.test(v)) node.setAttribute(a, translate(v));
  }
  if (SKIP.has(node.nodeName)) return;
  if (node.nodeName === 'INPUT' && (node.type === 'button' || node.type === 'submit') && HANGUL.test(node.value)) node.value = translate(node.value);
  if (node.closest('[data-notr]')) return;
  for (let c = node.firstChild; c; c = c.nextSibling) fixNode(c);
}

export function startI18n() {
  document.documentElement.lang = lang;
  if (lang === 'ko') return;
  document.title = translate(document.title);
  // 확인 창·입력 창 문구도 번역
  const { confirm, alert, prompt } = window;
  window.confirm = (msg) => confirm.call(window, translate(String(msg)));
  window.alert = (msg) => alert.call(window, translate(String(msg)));
  window.prompt = (msg, def) => prompt.call(window, translate(String(msg)), def == null ? def : translate(String(def)));
  fixNode(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') fixNode(m.target);
      else m.addedNodes.forEach(fixNode);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}
