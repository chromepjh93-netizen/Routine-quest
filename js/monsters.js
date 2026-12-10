// 크루 보스 그림 (캐릭터 일러스트와 같은 그림체: 굵은 테두리, 동글동글)
// state: 'normal' 보통 · 'hurt' HP 절반 이하(땀·반창고) · 'dead' 처치(X 눈)

const K = '#2a1e2e';
const O = `stroke="${K}" stroke-width="3" stroke-linejoin="round"`;
const O2 = `stroke="${K}" stroke-width="2" stroke-linejoin="round"`;

function eye(x, y, r, st, look = 0, down = 0) {
  if (st === 'dead') {
    const d = r * 0.7;
    return `<path d="M${x - d} ${y - d} L${x + d} ${y + d} M${x + d} ${y - d} L${x - d} ${y + d}" stroke="${K}" stroke-width="3" stroke-linecap="round"/>`;
  }
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" ${O2}/><circle cx="${x + look}" cy="${y + down}" r="${r * 0.55}" fill="${K}"/><circle cx="${x + look + r * 0.2}" cy="${y + down - r * 0.2}" r="${r * 0.2}" fill="#fff"/>`;
}

// 졸린 눈 / 반쯤 감은 눈
function sleepyEye(x, y, r, st) {
  if (st === 'dead') return eye(x, y, r, st);
  return `<path d="M${x - r} ${y} Q${x} ${y + r * 0.8} ${x + r} ${y}" fill="none" stroke="${K}" stroke-width="3" stroke-linecap="round"/>`;
}
function lidEye(x, y, r, st, lid) {
  if (st === 'dead') return eye(x, y, r, st);
  return `${eye(x, y, r, st, 0, 1)}<path d="M${x - r - 1} ${y} A${r + 1} ${r + 1} 0 0 1 ${x + r + 1} ${y} Z" fill="${lid}" ${O2}/>`;
}

const brow = (x1, y1, x2, y2) => `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${K}" stroke-width="3.5" stroke-linecap="round"/>`;
const shadow = `<ellipse cx="60" cy="112" rx="34" ry="5" fill="#000" opacity="0.15"/>`;

// 다친 표시: 땀방울 + 반창고
function hurtFx(st, bx = 34, by = 34) {
  if (st !== 'hurt') return '';
  return `<path d="M96 26 Q103 38 96 42 Q89 38 96 26 Z" fill="#9ee7ff" ${O2}/>
    <g transform="translate(${bx} ${by}) rotate(-30)"><rect x="-11" y="-4" width="22" height="8" rx="3" fill="#ffd9a8" ${O2}/><rect x="-3" y="-4" width="6" height="8" fill="#f4b98a"/></g>`;
}

const steam = (x, y, st) =>
  st === 'dead' ? '' : `<path class="twinkle" d="M${x} ${y} q-4 -6 0 -10 q4 -4 0 -10 M${x + 8} ${y} q-4 -6 0 -10 q4 -4 0 -10" fill="none" stroke="#c9c9d9" stroke-width="2.5" stroke-linecap="round"/>`;

const DRAW = {
  // 🦉 밤샘 올빼미
  owl: (st) => `${shadow}
    <path d="M32 40 L26 16 L46 32 Z" fill="#5e4580" ${O}/><path d="M88 40 L94 16 L74 32 Z" fill="#5e4580" ${O}/>
    <path d="M28 64 Q12 88 30 104 Q36 86 36 66 Z" fill="#5e4580" ${O}/>
    <ellipse cx="60" cy="68" rx="36" ry="42" fill="#7a5c9e" ${O}/>
    <ellipse cx="60" cy="84" rx="22" ry="22" fill="#c9b3e6"/>
    <path d="M50 80 l4 4 l4 -4 M62 80 l4 4 l4 -4 M56 92 l4 4 l4 -4" fill="none" stroke="#9a80c0" stroke-width="2"/>
    <circle cx="46" cy="52" r="15" fill="#4a3566"/><circle cx="74" cy="52" r="15" fill="#4a3566"/>
    ${eye(46, 52, 11, st)}${eye(74, 52, 11, st)}
    <path d="M55 62 L65 62 L60 71 Z" fill="#ffb347" ${O2}/>
    <path d="M48 108 l-4 4 M52 108 v5 M68 108 v5 M72 108 l4 4" stroke="#ffb347" stroke-width="3" stroke-linecap="round"/>
    <path d="M92 64 Q108 88 90 104 Q84 86 84 66 Z" fill="#5e4580" ${O}/>
    <g transform="translate(86 78)"><rect width="16" height="16" rx="2" fill="#fff" ${O2}/><path d="M16 4 q7 0 7 5 q0 5 -7 5" fill="none" ${O2}/><rect x="2" y="3" width="12" height="4" fill="#8b5a2b"/></g>
    ${steam(90, 74, st)}${hurtFx(st, 30, 30)}`,

  // 😴 늦잠 슬라임
  slime: (st) => `${shadow}
    <path d="M60 26 Q98 62 100 86 Q100 110 60 110 Q20 110 20 86 Q22 62 60 26 Z" fill="#6ec3ff" ${O}/>
    <ellipse cx="42" cy="70" rx="6" ry="11" fill="#fff" opacity="0.6"/>
    ${sleepyEye(46, 80, 8, st)}${sleepyEye(74, 80, 8, st)}
    <ellipse cx="38" cy="90" rx="6" ry="3.5" fill="#ff9eae" opacity="0.7"/><ellipse cx="82" cy="90" rx="6" ry="3.5" fill="#ff9eae" opacity="0.7"/>
    <ellipse cx="60" cy="94" rx="5" ry="4" fill="${K}"/>
    ${st === 'dead' ? '' : `<path d="M66 96 q3 8 0 10" fill="none" stroke="#bfe8ff" stroke-width="3" stroke-linecap="round"/>`}
    <path d="M44 38 Q60 2 94 12 Q82 24 78 38 Z" fill="#ff7a9a" ${O}/>
    <path d="M42 38 Q60 30 80 38" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>
    <circle cx="95" cy="12" r="7" fill="#fff" ${O2}/>
    ${st === 'dead' ? '' : `<g class="twinkle" fill="#6a3fc1" font-weight="bold" font-family="sans-serif"><text x="98" y="44" font-size="14">Z</text><text x="106" y="32" font-size="10">z</text></g>`}
    ${hurtFx(st, 30, 56)}`,

  // 📱 스크롤 유령
  ghost: (st) => `${shadow}
    <path d="M28 102 L28 54 Q28 18 60 18 Q92 18 92 54 L92 102 L82 94 L72 104 L62 94 L52 104 L42 94 Z" fill="#f2f4ff" ${O}/>
    ${eye(48, 48, 8, st, 0, 3)}${eye(72, 48, 8, st, 0, 3)}
    <ellipse cx="40" cy="60" rx="5" ry="3" fill="#ff9eae" opacity="0.7"/><ellipse cx="80" cy="60" rx="5" ry="3" fill="#ff9eae" opacity="0.7"/>
    <path d="M54 62 q3 3 6 0 q3 3 6 0" fill="none" stroke="${K}" stroke-width="2.5" stroke-linecap="round"/>
    ${st === 'dead' ? '' : `<rect x="40" y="62" width="40" height="50" rx="10" fill="#9ee7ff" opacity="0.3" class="glow"/>`}
    <rect x="46" y="68" width="28" height="40" rx="5" fill="${K}"/>
    <rect x="49" y="73" width="22" height="29" fill="${st === 'dead' ? '#555' : '#9ee7ff'}"/>
    <rect x="52" y="77" width="16" height="4" fill="#fff"/><rect x="52" y="84" width="11" height="4" fill="#fff"/><rect x="52" y="91" width="14" height="4" fill="#fff"/>
    <ellipse cx="44" cy="88" rx="8" ry="6" fill="#f2f4ff" ${O2}/><ellipse cx="76" cy="88" rx="8" ry="6" fill="#f2f4ff" ${O2}/>
    ${hurtFx(st, 34, 30)}`,

  // 🍜 야식 오크
  orc: (st) => `${shadow}
    <path d="M30 84 Q60 74 90 84 L94 110 L26 110 Z" fill="#8b5a2b" ${O}/>
    <path d="M26 50 L6 38 L22 66 Z" fill="#5aa65a" ${O}/><path d="M94 50 L114 38 L98 66 Z" fill="#5aa65a" ${O}/>
    <ellipse cx="60" cy="58" rx="36" ry="34" fill="#6cbf6c" ${O}/>
    ${brow(36, 40, 52, 46)}${brow(84, 40, 68, 46)}
    ${eye(46, 52, 7, st)}${eye(74, 52, 7, st)}
    <ellipse cx="60" cy="62" rx="7" ry="5" fill="#5aa65a"/><circle cx="57" cy="62" r="1.5" fill="${K}"/><circle cx="63" cy="62" r="1.5" fill="${K}"/>
    <path d="M42 72 Q60 84 78 72" fill="#8a2a2a" ${O2}/>
    <path d="M46 73 L48 62 L53 75 Z" fill="#fff" ${O2}/><path d="M74 73 L72 62 L67 75 Z" fill="#fff" ${O2}/>
    <g transform="translate(60 98)">
      <path d="M-28 -10 L28 -10 Q26 14 0 14 Q-26 14 -28 -10 Z" fill="#ff7a5a" ${O}/>
      <path d="M-22 -10 q4 -7 8 0 q4 -7 8 0 q4 -7 8 0 q4 -7 8 0 q4 -7 8 0" fill="none" stroke="#ffd23f" stroke-width="3.5"/>
      <path d="M-18 -2 h36" stroke="#fff" stroke-width="3" opacity="0.6"/>
      <path d="M10 -12 L30 -36 M16 -10 L36 -32" stroke="#c98a4a" stroke-width="3.5" stroke-linecap="round"/>
    </g>
    ${steam(48, 80, st)}${hurtFx(st, 34, 30)}`,

  // 🛋️ 소파 골렘
  golem: (st) => `${shadow}
    <rect x="18" y="52" width="84" height="30" rx="10" fill="#b8443d" ${O}/>
    <rect x="16" y="78" width="88" height="26" rx="8" fill="#d1524a" ${O}/>
    <rect x="36" y="40" width="48" height="50" rx="10" fill="#9aa4b8" ${O}/>
    <rect x="40" y="14" width="40" height="32" rx="9" fill="#aab3c6" ${O}/>
    <path d="M44 62 L52 70 L48 80 M74 56 L68 66" fill="none" stroke="#6e7588" stroke-width="2.5"/>
    <circle cx="74" cy="20" r="4" fill="#7fbf6a"/><circle cx="46" cy="76" r="3.5" fill="#7fbf6a"/>
    ${lidEye(52, 30, 6, st, '#aab3c6')}${lidEye(68, 30, 6, st, '#aab3c6')}
    <path d="M54 40 h12" stroke="${K}" stroke-width="3" stroke-linecap="round"/>
    <rect x="8" y="66" width="20" height="42" rx="9" fill="#b8443d" ${O}/><rect x="92" y="66" width="20" height="42" rx="9" fill="#b8443d" ${O}/>
    <rect x="24" y="58" width="16" height="30" rx="7" fill="#9aa4b8" ${O}/><rect x="80" y="58" width="16" height="30" rx="7" fill="#9aa4b8" ${O}/>
    <g transform="translate(82 82) rotate(-20)"><rect width="10" height="20" rx="3" fill="${K}"/><circle cx="5" cy="5" r="2" fill="#ff5a7a"/></g>
    ${st === 'dead' ? '' : `<g class="twinkle" fill="#9aa4b8" font-weight="bold" font-family="sans-serif"><text x="88" y="20" font-size="12">z</text></g>`}
    ${hurtFx(st, 46, 18)}`,

  // 🎮 딴짓 임프
  imp: (st) => `${shadow}
    <path d="M38 70 L10 52 L18 74 L8 84 L36 84 Z" fill="#a8323a" ${O}/><path d="M82 70 L110 52 L102 74 L112 84 L84 84 Z" fill="#a8323a" ${O}/>
    <path d="M80 98 Q106 102 102 76" fill="none" stroke="${K}" stroke-width="7" stroke-linecap="round"/><path d="M80 98 Q106 102 102 76" fill="none" stroke="#e0504a" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M96 78 L102 64 L110 78 Z" fill="#e0504a" ${O2}/>
    <ellipse cx="60" cy="90" rx="22" ry="18" fill="#e0504a" ${O}/>
    <path d="M40 34 L34 10 L52 28 Z" fill="#ffd23f" ${O}/><path d="M80 34 L86 10 L68 28 Z" fill="#ffd23f" ${O}/>
    <circle cx="60" cy="52" r="28" fill="#ff6a5a" ${O}/>
    ${brow(42, 42, 54, 46)}${brow(78, 42, 66, 46)}
    ${eye(50, 52, 7, st, 2, 2)}${eye(70, 52, 7, st, 2, 2)}
    <path d="M46 64 Q60 76 74 64 Z" fill="#fff" ${O2}/>
    <g transform="translate(60 94)"><path d="M-24 -8 h48 q8 0 8 10 q0 11 -9 8 l-8 -6 h-30 l-8 6 q-9 3 -9 -8 q0 -10 8 -10 z" fill="#4a4a5e" ${O2}/>
      <path d="M-16 -2 v8 M-20 2 h8" stroke="#fff" stroke-width="2.5"/><circle cx="12" cy="-1" r="2.5" fill="#ffd23f"/><circle cx="18" cy="4" r="2.5" fill="#4fcfae"/></g>
    ${hurtFx(st, 36, 36)}`,

  // 🌀 핑계 요정
  fairy: (st) => `${shadow}
    <ellipse cx="36" cy="58" rx="18" ry="28" fill="#bfe8ff" opacity="0.85" ${O2} transform="rotate(-25 36 58)"/>
    <ellipse cx="84" cy="58" rx="18" ry="28" fill="#bfe8ff" opacity="0.85" ${O2} transform="rotate(25 84 58)"/>
    <path d="M46 74 L74 74 L84 106 L36 106 Z" fill="#ff9ec4" ${O}/>
    <path d="M40 98 q10 -6 20 0 q10 -6 20 0" fill="none" stroke="#fff" stroke-width="2.5"/>
    <circle cx="60" cy="54" r="22" fill="#ffe0c4" ${O}/>
    <path d="M38 54 Q36 28 60 28 Q84 28 82 54 Q74 40 60 42 Q46 40 38 54 Z" fill="#ffb3d9" ${O}/>
    ${lidEye(52, 56, 5, st, '#ffe0c4')}${lidEye(68, 56, 5, st, '#ffe0c4')}
    <path d="M54 66 Q62 70 68 64" fill="none" stroke="${K}" stroke-width="2.5" stroke-linecap="round"/>
    <ellipse cx="46" cy="64" rx="4" ry="2.5" fill="#ff9eae"/><ellipse cx="74" cy="64" rx="4" ry="2.5" fill="#ff9eae"/>
    <path d="M30 96 L18 76" stroke="#8b5a2b" stroke-width="3" stroke-linecap="round"/>
    <path d="M18 66 l3 6 l7 1 l-5 5 l1 7 l-6 -3 l-6 3 l1 -7 l-5 -5 l7 -1 z" fill="#ffd23f" ${O2}/>
    ${st === 'dead' ? '' : `<g><rect x="74" y="4" width="42" height="22" rx="9" fill="#fff" ${O2}/><path d="M82 26 L80 34 L90 26" fill="#fff" ${O2}/><text x="95" y="19" font-size="10" text-anchor="middle" fill="${K}" font-family="sans-serif">그게…</text></g>`}
    ${hurtFx(st, 44, 36)}`,

  // 🐉 미루기 드래곤
  dragon: (st) => `${shadow}
    <path d="M36 52 L4 22 L12 50 L2 60 L30 66 Z" fill="#2f8f6a" ${O}/><path d="M84 52 L116 22 L108 50 L118 60 L90 66 Z" fill="#2f8f6a" ${O}/>
    <path d="M30 98 Q8 104 10 88 L4 84 L14 80" fill="none" stroke="${K}" stroke-width="9" stroke-linecap="round"/><path d="M30 98 Q8 104 10 88" fill="none" stroke="#4fbf7a" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="60" cy="84" rx="30" ry="25" fill="#4fbf7a" ${O}/>
    <ellipse cx="60" cy="90" rx="18" ry="17" fill="#ffe6a0" ${O2}/>
    <path d="M46 84 h28 M44 92 h32 M48 100 h24" stroke="#e8c870" stroke-width="2"/>
    <path d="M40 26 L32 4 L50 22 Z" fill="#ffe6a0" ${O}/><path d="M80 26 L88 4 L70 22 Z" fill="#ffe6a0" ${O}/>
    <ellipse cx="60" cy="44" rx="31" ry="24" fill="#4fbf7a" ${O}/>
    <ellipse cx="60" cy="56" rx="17" ry="10" fill="#6fd494" ${O2}/><circle cx="54" cy="55" r="2" fill="${K}"/><circle cx="66" cy="55" r="2" fill="${K}"/>
    ${brow(36, 30, 52, 36)}${brow(84, 30, 68, 36)}
    ${eye(46, 40, 7, st)}${eye(74, 40, 7, st)}
    ${st === 'dead' ? '' : `<g class="twinkle" fill="#c9c9d9" opacity="0.9"><circle cx="48" cy="66" r="4"/><circle cx="42" cy="72" r="3"/><circle cx="72" cy="66" r="4"/><circle cx="78" cy="72" r="3"/></g>`}
    <g transform="translate(84 72) rotate(12)"><rect width="30" height="28" rx="3" fill="#fff" ${O2}/><rect x="1.5" y="1.5" width="27" height="7" fill="#d1524a"/><text x="15" y="23" font-size="10" text-anchor="middle" fill="${K}" font-weight="bold" font-family="sans-serif">내일</text></g>
    ${hurtFx(st, 34, 22)}`,

  // 💀 마감 리치
  lich: (st) => `${shadow}
    ${st === 'dead' ? '' : `<circle cx="60" cy="56" r="50" fill="#7dffb0" opacity="0.15" class="glow"/>`}
    <path d="M28 110 L40 52 Q60 38 80 52 L92 110 Z" fill="#56358f" ${O}/>
    <path d="M60 60 L60 108" stroke="#41286e" stroke-width="3"/>
    <path d="M32 58 Q30 12 60 12 Q90 12 88 58 Q76 44 60 44 Q44 44 32 58 Z" fill="#6a3fc1" ${O}/>
    <ellipse cx="60" cy="48" rx="18" ry="17" fill="#f4f1e6" ${O}/>
    ${
      st === 'dead'
        ? eye(52, 46, 5, st) + eye(68, 46, 5, st)
        : `<circle cx="52" cy="46" r="5.5" fill="${K}"/><circle cx="68" cy="46" r="5.5" fill="${K}"/><circle cx="52" cy="46" r="2.2" fill="#7dffb0" class="glow"/><circle cx="68" cy="46" r="2.2" fill="#7dffb0" class="glow"/>`
    }
    <path d="M58 52 L60 56 L62 52 Z" fill="${K}"/>
    <path d="M50 60 h20 M54 57 v6 M60 57 v6 M66 57 v6" stroke="${K}" stroke-width="2"/>
    <g transform="translate(86 66)"><rect x="-2" y="0" width="24" height="5" fill="#8b5a2b" ${O2}/><rect x="-2" y="33" width="24" height="5" fill="#8b5a2b" ${O2}/>
      <path d="M2 5 L18 5 L11 19 L18 33 L2 33 L9 19 Z" fill="#e8f6ff" ${O2}/><path d="M5 30 L15 30 L10 24 Z" fill="#ffd23f"/><path d="M6 8 L14 8 L10 14 Z" fill="#ffd23f"/></g>
    <circle cx="86" cy="86" r="6" fill="#f4f1e6" ${O2}/>
    ${hurtFx(st, 40, 30)}`,

  // 🌋 번아웃 타이탄
  titan: (st) => `${shadow}
    ${st === 'dead' ? '' : `<circle cx="60" cy="64" r="54" fill="#ff7a2a" opacity="0.18" class="glow"/>`}
    <circle cx="18" cy="88" r="13" fill="#4a3c3c" ${O}/><circle cx="102" cy="88" r="13" fill="#4a3c3c" ${O}/>
    <path d="M24 110 L20 62 L34 34 L60 24 L86 34 L100 62 L96 110 Z" fill="#5a4a4a" ${O}/>
    <path d="M38 48 L46 60 L40 72 L48 84 M80 44 L72 58 L82 68 M58 86 L62 98 L56 106" fill="none" stroke="${st === 'dead' ? '#7a6a6a' : '#ff7a2a'}" stroke-width="3.5" stroke-linecap="round"/>
    ${
      st === 'dead'
        ? eye(48, 52, 6, st) + eye(72, 52, 6, st)
        : `<path d="M40 48 L56 54 L42 56 Z" fill="#ffd23f" ${O2}/><path d="M80 48 L64 54 L78 56 Z" fill="#ffd23f" ${O2}/>`
    }
    <path d="M44 72 L50 66 L56 73 L62 66 L68 73 L74 67 L78 72" fill="none" stroke="${st === 'dead' ? K : '#ff7a2a'}" stroke-width="3.5" stroke-linejoin="round"/>
    ${st === 'dead' ? '' : `<g class="twinkle" fill="#8a8a96" opacity="0.8"><circle cx="50" cy="18" r="7"/><circle cx="62" cy="10" r="9"/><circle cx="74" cy="18" r="6"/></g>`}
    <path d="M52 26 L56 32 L60 24 L64 32 L68 26" fill="none" stroke="#ff7a2a" stroke-width="3"/>
    ${hurtFx(st, 34, 40)}`,

  // 🕸️ 완벽주의 거미여왕
  spider: (st) => {
    const legs = [
      [-1, 64, 'M44 70 Q20 50 8 66'],
      [-1, 76, 'M42 78 Q16 70 6 88'],
      [-1, 86, 'M42 86 Q20 92 12 108'],
      [-1, 94, 'M46 94 Q34 106 30 112'],
    ];
    const legPaths = legs.map(([, , d]) => d);
    const all = legPaths.concat(legPaths.map((d) => d.replace(/(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/g, (_, x, y) => `${120 - x} ${y}`)));
    return `${shadow}
    ${all.map((d) => `<path d="${d}" fill="none" stroke="${K}" stroke-width="8" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#7a5c9e" stroke-width="3.5" stroke-linecap="round"/>`).join('')}
    <path d="M30 20 L60 40 L90 20 M20 40 L60 40 L100 40" stroke="#d9d9e6" stroke-width="1.5" opacity="0.7"/>
    <ellipse cx="60" cy="88" rx="28" ry="20" fill="#3a2a4a" ${O}/>
    <path d="M54 80 L66 80 L60 88 L66 96 L54 96 L60 88 Z" fill="#d1524a"/>
    <circle cx="60" cy="56" r="22" fill="#4a3566" ${O}/>
    <path d="M44 38 L44 24 L52 32 L60 18 L68 32 L76 24 L76 38 Z" fill="#ffd23f" ${O2}/>
    <circle cx="60" cy="30" r="2.5" fill="#ff5a7a"/>
    <circle cx="50" cy="46" r="2.5" fill="#ff5a7a"/><circle cx="56" cy="44" r="2" fill="#ff5a7a"/><circle cx="64" cy="44" r="2" fill="#ff5a7a"/><circle cx="70" cy="46" r="2.5" fill="#ff5a7a"/>
    ${brow(44, 50, 54, 52)}${brow(76, 50, 66, 52)}
    ${eye(52, 58, 6, st)}${eye(68, 58, 6, st)}
    <path d="M55 70 L57 76 L59 70 M61 70 L63 76 L65 70" fill="#fff" stroke="${K}" stroke-width="1.5"/>
    <g transform="translate(88 44) rotate(18)"><rect width="9" height="46" fill="#ffe680" ${O2}/><path d="M0 8 h4 M0 16 h6 M0 24 h4 M0 32 h6 M0 40 h4" stroke="${K}" stroke-width="1.5"/></g>
    ${hurtFx(st, 40, 40)}`;
  },
};

export function monsterSvg(id, state = 'normal', size = 72) {
  const draw = DRAW[id];
  if (!draw) return '';
  return `<svg class="monster ${state}" viewBox="0 0 120 120" width="${size}" height="${size}" aria-hidden="true">${draw(state)}</svg>`;
}

export const MONSTER_IDS = Object.keys(DRAW);
