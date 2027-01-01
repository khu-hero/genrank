// 이름을 소리로 바꾸고, 전화로 들으면 같은 코너의 어떤 이름과 헷갈리는지 찾는다.
// 서버(진열대 계산)와 브라우저(내 목소리 받아쓰기)가 함께 쓴다.

const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
const JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
const JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];

/** 국문통화표: 무전에서 글자를 잘못 듣지 않게 낱말로 불러 주는 공공 약속. (법제처 국가법령정보센터, 국문통화표) */
export const CALL_WORDS = {
  ㄱ: '기러기', ㄴ: '나포리', ㄷ: '도라지', ㄹ: '로오마', ㅁ: '미나리', ㅂ: '바가지', ㅅ: '서울', ㅇ: '잉어', ㅈ: '지게', ㅊ: '치마', ㅋ: '키다리', ㅌ: '통신', ㅍ: '파고다', ㅎ: '한강',
  ㅏ: '아버지', ㅑ: '야자수', ㅓ: '어머니', ㅕ: '연못', ㅗ: '오징어', ㅛ: '요지경', ㅜ: '우편', ㅠ: '유달산', ㅡ: '은방울', ㅣ: '이순신', ㅐ: '앵무새', ㅔ: '엑스레이',
};
const JAMO_NAME = { ㄱ: '기역', ㄴ: '니은', ㄷ: '디귿', ㄹ: '리을', ㅁ: '미음', ㅂ: '비읍', ㅅ: '시옷', ㅇ: '이응', ㅈ: '지읒', ㅊ: '치읓', ㅋ: '키읔', ㅌ: '티읕', ㅍ: '피읖', ㅎ: '히읗' };
const DIGIT = ['공', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
const DIGIT_CALL = ['공', '하나', '둘', '삼', '넷', '오', '여섯', '칠', '팔', '아홉'];
const LETTER = { a: '에이', b: '비', c: '씨', d: '디', e: '이', f: '에프', g: '지', h: '에이치', i: '아이', j: '제이', k: '케이', l: '엘', m: '엠', n: '엔', o: '오', p: '피', q: '큐', r: '아르', s: '에스', t: '티', u: '유', v: '브이', w: '더블유', x: '엑스', y: '와이', z: '제트' };
const WORD = { the: '더', in: '인', eco: '에코', pro: '프로', plus: '플러스', new: '뉴', premium: '프리미엄', zero: '제로', total: '토탈', free: '프리', fresh: '프레시', clean: '클린', gold: '골드', light: '라이트', original: '오리지널', max: '맥스', soft: '소프트' };
/** 한글로 어떻게 부르는지 모르는 영어 낱말이 들어 있는지: "FAGE" */
export const unsayable = (name) => (name.replace(/\([^)]*\)/g, '').match(/[a-z]{4,}/gi) ?? []).some((w) => !WORD[w.toLowerCase()]);

const split = (ch) => { const c = ch.charCodeAt(0) - 0xac00; return c < 0 || c > 11171 ? null : [CHO[Math.floor(c / 588)], JUNG[Math.floor(c / 28) % 21], JONG[c % 28]]; };
const join = ([a, b, c]) => String.fromCharCode(0xac00 + CHO.indexOf(a) * 588 + JUNG.indexOf(b) * 28 + JONG.indexOf(c));

/** 숫자와 영문을 사람이 전화로 부르듯 한글로 적는다: "샘표 701" → "샘표 칠공일" */
export function spoken(name) {
  return name
    .replace(/\([^)]*\)/g, ' ')
    .replace(/(\d+)\.(\d+)/g, (_, a, b) => `${[...a].map((d) => DIGIT[d]).join('')}점${[...b].map((d) => (d === '0' ? '영' : DIGIT[d])).join('')}`)
    .replace(/(?<!\d)100(?!\d)/g, '백').replace(/\d/g, (d) => DIGIT[d])
    .replace(/[a-z]+/gi, (w) => WORD[w.toLowerCase()] ?? [...w.toLowerCase()].map((c) => LETTER[c]).join(''))
    .replace(/[^가-힣]+/g, ' ').trim();
}

// 받침은 일곱 소리로만 난다.
const END = { ㄲ: 'ㄱ', ㅋ: 'ㄱ', ㄳ: 'ㄱ', ㄺ: 'ㄱ', ㄵ: 'ㄴ', ㄶ: 'ㄴ', ㅅ: 'ㄷ', ㅆ: 'ㄷ', ㅈ: 'ㄷ', ㅊ: 'ㄷ', ㅌ: 'ㄷ', ㅎ: 'ㄷ', ㄼ: 'ㄹ', ㄽ: 'ㄹ', ㄾ: 'ㄹ', ㅀ: 'ㄹ', ㄻ: 'ㅁ', ㅍ: 'ㅂ', ㅄ: 'ㅂ', ㄿ: 'ㅂ' };
const NASAL = { ㄱ: 'ㅇ', ㄷ: 'ㄴ', ㅂ: 'ㅁ' };
const ROUGH = { ㄱ: 'ㅋ', ㄷ: 'ㅌ', ㅂ: 'ㅍ', ㅈ: 'ㅊ' };

/** 표준 발음법의 이어 읽기, 콧소리되기, 흐름소리되기, 거센소리되기를 따라 소리 나는 음절로 바꾼다. "신라면" → 실·라·면 */
export function syllables(name) {
  const s = [...spoken(name).replace(/ /g, '')].map(split).filter(Boolean).map((x) => [...x]);
  for (let i = 0; i < s.length; i++) {
    const a = s[i], b = s[i + 1];
    if (!b) { a[2] = END[a[2]] ?? a[2]; continue; }
    if (b[0] === 'ㅇ' && a[2] && a[2] !== 'ㅇ') {          // 이어 읽기
      if (a[2] === 'ㅎ') a[2] = '';
      else if (CHO.includes(a[2])) { b[0] = a[2]; a[2] = ''; }
      else a[2] = END[a[2]] ?? a[2];
      continue;
    }
    a[2] = END[a[2]] ?? a[2];
    if (b[0] === 'ㅎ' && ROUGH[a[2]]) { b[0] = ROUGH[a[2]]; a[2] = ''; continue; } // 거센소리되기
    if ((b[0] === 'ㄴ' || b[0] === 'ㅁ') && NASAL[a[2]]) a[2] = NASAL[a[2]];      // 콧소리되기
    if ((a[2] === 'ㄴ' && b[0] === 'ㄹ') || (a[2] === 'ㄹ' && b[0] === 'ㄴ')) { a[2] = 'ㄹ'; b[0] = 'ㄹ'; } // 흐름소리되기
  }
  return s;
}
export const sounds = (name) => syllables(name).map(join).join('');

// 일반 전화(협대역)는 300~3,400Hz만 보낸다. ㅅ·ㅈ·ㅊ처럼 높은 소리로 구별하는 자음이 먼저 뭉개지고, 모음과 콧소리는 비교적 남는다.
// 숫자는 이 차이를 0(같게 들림)부터 1(확실히 다름)까지 적은 이 서비스의 기준이며, 측정값이 아니다.
const PAIRS = [
  [.15, ['ㄱㄲㅋ', 'ㄷㄸㅌ', 'ㅂㅃㅍ', 'ㅈㅉㅊ', 'ㅅㅆ']], [.3, ['ㅅㅆㅈㅉㅊ', 'ㄴㅁ']], [.4, ['ㅋㅌㅍㅎ', 'ㅎㅇ', 'ㄴㄹ']],
  [.5, ['ㄱㄷㅂ', 'ㄲㄸㅃ', 'ㅅㅌㄷ', 'ㅈㄷ', 'ㅊㅌ', 'ㅁㅂ', 'ㄴㄷ', 'ㄷㄹ', 'ㅅㅎ']],
];
const VOWELS = [[.05, ['ㅐㅔ', 'ㅒㅖ', 'ㅙㅚㅞ']], [.35, ['ㅗㅜ', 'ㅓㅗ', 'ㅡㅜ', 'ㅕㅛ', 'ㅛㅠ', 'ㅏㅑ', 'ㅓㅕ', 'ㅗㅛ', 'ㅜㅠ', 'ㅢㅣ', 'ㅢㅡ', 'ㅟㅣ']], [.5, ['ㅏㅓ', 'ㅡㅓ', 'ㅣㅔㅐ', 'ㅡㅣ', 'ㅘㅏ', 'ㅝㅓ']]];
const near = (table, a, b, far) => (a === b ? 0 : table.find(([, sets]) => sets.some((s) => s.includes(a) && s.includes(b)))?.[0] ?? far);
function coda(a, b) {
  if (a === b) return 0;
  if ('ㄴㅁㅇ'.includes(a || '-') && 'ㄴㅁㅇ'.includes(b || '-')) return .15;
  if ('ㄱㄷㅂ'.includes(a || '-') && 'ㄱㄷㅂ'.includes(b || '-')) return .2;
  return !a || !b ? .35 : .5;
}
const gap = (a, b) => near(PAIRS, a[0], b[0], .8) + near(VOWELS, a[1], b[1], .9) * 1.2 + coda(a[2], b[2]);
const SKIP = 1.3; // 한 음절을 통째로 못 들음

/** 두 소리의 차이. 음절마다 맞대어 가장 덜 다른 길을 고르고, 긴 쪽 음절 수로 나눈다. 0이면 같은 소리. */
export function difference(a, b) {
  const x = typeof a === 'string' ? syllables(a) : a, y = typeof b === 'string' ? syllables(b) : b;
  if (!x.length || !y.length) return 9;
  let row = y.map((_, j) => (j + 1) * SKIP); row.unshift(0);
  for (let i = 1; i <= x.length; i++) {
    const next = [i * SKIP];
    for (let j = 1; j <= y.length; j++) next[j] = Math.min(row[j - 1] + gap(x[i - 1], y[j - 1]), row[j] + SKIP, next[j - 1] + SKIP);
    row = next;
  }
  return row[y.length] / Math.max(x.length, y.length);
}

/** 통화하는 곳. 시끄러울수록 더 큰 차이도 놓치고, 긴 이름은 더 빨리 포기한다. [이름, 놓치는 소리 차이, 한 번에 받아 적는 음절 수] */
export const PLACES = { home: ['조용한 집', .2, 12], mart: ['마트 안', .34, 8], tasting: ['시식 코너 앞', .46, 6] };

const flat = (s) => s.toLowerCase().replace(/[^가-힣a-z0-9]/g, '');
/** 같은 상품을 회사 이름까지 붙여 부른 것: "CJ 햇반"과 "햇반". 뒤에 말이 더 붙은 "신라면 툼바"와 "신라면"은 다른 상품이다. */
const core = (s) => flat(spoken(s)).replace(/^(.{2,})(?:밥|생수|샘물|우유|커피|세제|간장)$/, '$1');
export const sameThing = (a, b) => { const [x, y] = [core(a.call), core(b.call)]; return x === y || x.endsWith(y) || y.endsWith(x); };

/** 소리가 닮은 이름: 진라면과 신라면 */
function alike(item, shelf, slack) {
  let best = null;
  for (const o of shelf) {
    if (o === item || sameThing(item, o) || o.call.startsWith(item.call) || item.call.startsWith(o.call)) continue;
    // 덜 익숙한 이름으로 알아듣지는 않는다. 횟수가 같으면 진열대 앞쪽 것을 더 익숙한 것으로 본다.
    if (o.times < item.times || (o.times === item.times && shelf.indexOf(o) > shelf.indexOf(item))) continue;
    const d = difference(item.call, o.call);
    if (d <= slack && (!best || d < best.d)) best = { x: o, d };
  }
  return best;
}
/** 앞말이 같은 이름: "신라면 툼바"라고 하면 "신라면"까지만 듣고 집는다. 끝말만 다른 "디스크 프로"와 "디스크 파워"도 넣는다. */
function sameFront(item, shelf) {
  const w = item.call.split(' ');
  return shelf.filter((o) => {
    if (o === item || sameThing(item, o)) return false;
    const v = o.call.split(' '), same = v.findIndex((x, i) => x !== w[i]);
    return same < 0 ? v.length < w.length : same === v.length - 1 && same >= 2 && v.length === w.length && o.times >= item.times;
  }).sort((a, b) => b.call.length - a.call.length || b.times - a.times)[0] ?? null;
}

/**
 * 이 이름을 전화로 부르면 무슨 일이 생기는지. 없으면 null(한 번에 통하는 이름).
 *   sound: 소리가 닮은 더 익숙한 이름으로 듣는다 / front: 앞말만 듣고 다른 상품을 집는다 / long: 길어서 받아 적다 놓친다
 */
export function trouble(item, shelf, place = 'mart') {
  const [, slack, room] = PLACES[place] ?? PLACES.mart;
  const a = alike(item, shelf, slack);
  if (a) return { kind: 'sound', heard: a.x.call, gap: Math.round(a.d * 100) / 100 };
  const f = place !== 'home' && sameFront(item, shelf);
  if (f) return { kind: 'front', heard: f.call };
  const n = syllables(item.call).length;
  return n > room ? { kind: 'long', heard: null, size: n } : null;
}

/** 말로 부른 것(받아쓴 글)이 진열대의 무엇에 가장 가까운지. 아무것도 닮지 않았으면 null. */
export function nearest(said, shelf) {
  const s = syllables(said);
  const list = shelf.map((x) => ({ x, d: Math.min(difference(s, x.call), difference(s, x.name)) })).sort((a, b) => a.d - b.d);
  return list[0]?.d <= .6 ? list[0].x : null;
}

const last = (w) => { const s = split([...w].pop()); return s ? s[2] : ''; };
export const ro = (w) => (last(w) && last(w) !== 'ㄹ' ? '으로' : '로');
export const eul = (w) => (last(w) ? '을' : '를');
export const eun = (w) => (last(w) ? '은' : '는');
export const iyo = (w) => (last(w) ? '이요' : '요');
export const gwa = (w) => (last(w) ? '과' : '와');

const JOIN = (k) => join(['ㅇ', k, '']);
const PLAIN = { ㄲ: 'ㄱ', ㄸ: 'ㄷ', ㅃ: 'ㅂ', ㅆ: 'ㅅ', ㅉ: 'ㅈ' };
/** 국문통화표로 첫 글자를 짚는 말: 진라면 → "지게의 지읒", 701 → "칠 공 하나" */
function spell(now, other) {
  const num = now.match(/^\d{2,}/)?.[0];
  if (num) return { at: num, say: [...num].map((d) => DIGIT_CALL[d]).join(' ') };
  const a = [...spoken(now).replace(/ /g, '')], b = [...spoken(other ?? '').replace(/ /g, '')];
  let i = 0; while (i < a.length - 1 && a[i] === b[i]) i++;
  const x = split(a[i]), y = split(b[i] ?? '') ?? [];
  const key = x[0] !== y[0] || x[1] === y[1] ? x[0] : x[1], word = CALL_WORDS[key] ?? CALL_WORDS[PLAIN[key]];
  if (!word) return { at: a[i], say: '' };
  return { at: a[i], say: JAMO_NAME[PLAIN[key] ?? key] ? `${word}의 ${PLAIN[key] ? '쌍' : ''}${JAMO_NAME[PLAIN[key] ?? key]}` : `${word}의 ‘${JOIN(key)}’` };
}

/** 헷갈리지 않게 부르는 말. at은 또박또박 말할 곳, say는 통화표 낱말, line은 그대로 읽으면 되는 한마디. */
export function callSign(call, t) {
  if (!t) return { at: '', say: '', line: `${call}${iyo(spoken(call))}.` };
  if (t.kind === 'sound') {
    const w = call.split(' '), v = t.heard.split(' ');
    if (w.length > 1 && v.length > 1 && w[0] === v[0]) { // 같은 말은 한 번만 하고 다른 말만 또박또박
      const mine = w.filter((x) => !v.includes(x)).join(' '), other = v.filter((x) => !w.includes(x)).join(' ');
      if (mine && other) { const s = spell(mine, other); return { ...s, line: `${w[0]} 중에 ${mine}${iyo(spoken(mine))}. ${s.say ? `${s.say}, ` : ''}${mine}. ${other} 말고요.` }; }
    }
    const s = spell(call, t.heard);
    return { ...s, line: `${s.say ? `${s.say}, ` : ''}${call}${iyo(spoken(call))}. ${t.heard} 말고요.` };
  }
  const w = call.split(' ');
  if (t.kind === 'front') {
    const v = t.heard.split(' '); let k = 0; while (k < w.length - 1 && w[k] === v[k]) k++;
    const tail = w.slice(k).join(' '), s = spell(tail, v.slice(k).join(' '));
    return { ...s, line: `그냥 ${t.heard} 말고, 뒤에 ${tail}${iyo(spoken(tail))}. ${s.say ? `${s.say}, ` : ''}${tail}.` };
  }
  const cut = Math.max(1, Math.floor(w.length / 2)), head = w.slice(0, cut).join(' '), rest = w.slice(cut).join(' ');
  return { at: head, say: '', line: rest ? `두 번에 나눠 부를게요. 먼저 ${head}. 적으셨어요? 그다음 ${rest}.` : `천천히 부를게요. ${[...call].join(', ')}.` };
}

/**
 * 받아쓰기 기능이 적은 글에서 어느 상품으로 알아들었는지 찾는다. 못 찾으면 null.
 * "진라면이요 신라면 말고요"처럼 아니라고 한 이름은 빼고 본다.
 */
export function understood(text, shelf) {
  const names = [...shelf].sort((a, b) => b.call.length - a.call.length);
  let t = text.toLowerCase();
  for (const x of names) t = t.replace(new RegExp(`${[...flat(x.call)].join('\\s*')}\\s*말고`, 'g'), ' ');
  const all = flat(t);
  return names.find((x) => all.includes(flat(x.call))) ?? nearest(t.replace(/(?:이요|이에요|예요|요)(?=\s|[.,!?]|$)/g, ''), shelf);
}
