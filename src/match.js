import { CATEGORIES } from './lexicon.js';

const JOSA = /(?:으로|에서|에게|이랑|부터|까지|처럼|용으로|을|를|은|는|이|가|의|에|로|와|과|랑|도|만)$/;
const flat = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const words = (s) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** 조사를 뗀 낱말. 뗀 뒤 한 글자만 남으면 원래대로 둔다("차가" → "차가"). */
const bare = (w) => { const b = w.replace(JOSA, ''); return b.length >= 2 ? b : w; };

const NOUNS = [...CATEGORIES].flatMap(([key, list]) => list.map((noun) => ({ key, noun, f: flat(noun) })));

/**
 * 낱말이 끝나는 자리(end)와 붙어서 맞은 길이(solid).
 * 떨어져 있어도 찾는다: "강아지한테 줄 간식" → 강아지간식 (solid는 '간식' 2글자)
 */
function locate(text, f) {
  const at = text.lastIndexOf(f);
  if (at >= 0) return { end: at + f.length, solid: f.length };
  for (let i = 2; i <= f.length - 2; i++) {
    const tail = text.lastIndexOf(f.slice(i));
    if (tail > 0 && text.slice(0, tail).includes(f.slice(0, i))) return { end: tail + f.length - i, solid: f.length - i };
  }
  return null;
}
function locateOne(tokens, f) {
  const i = tokens.findLastIndex((t) => t === f || (t.length === 2 && t[0] === f && JOSA.test(t[1])));
  return i < 0 ? null : { end: tokens.slice(0, i).join('').length + 1, solid: 1 };
}

/**
 * 어떤 상품을 말하는지 찾는다. 우리말은 가리키는 말이 뒤에 오므로 가장 뒤에서 끝나는 낱말을,
 * 같은 곳에서 끝나면 더 길게 맞은 낱말을 고른다. ("분유 탈 때 쓰는 생수" → 생수, "강아지 사료" → 강아지사료)
 */
export function findCategory(want) {
  const said = want.replace(/댕댕이|반려견|애견|멍멍이/g, '강아지').replace(/냥이|반려묘/g, '고양이').replace(/애기|아가(?=\s|들)/g, '아기');
  const text = flat(said), tokens = words(said);
  let best = null;
  for (const n of NOUNS) {
    const p = n.f.length === 1 ? locateOne(tokens, n.f) : locate(text, n.f);
    if (!p) continue;
    const better = best ? p.end - best.end || p.solid - best.solid || n.f.length - best.f.length : 1;
    if (better > 0) best = { ...n, ...p };
  }
  if (!best) return null;
  const spoken = said.match(new RegExp([...best.f].join('\\s*'), 'i'))?.[0]; // 말한 그대로 띄어 쓴다
  return { key: best.key, noun: spoken ?? best.noun };
}

// 뜻이 같은 말을 GenRank 질문에 자주 나오는 말로 맞춘다.
const SAME = [
  [/저렴\S*|값\s*싼|가격\s*대비\S*|싸고|(?<=^|\s)싼(?=\s|$)/g, '가성비'], [/애기|아가(?=\s|들)|신생아|갓난\S*/g, '아기'], [/댕댕이|반려견|애견|멍멍이/g, '강아지'], [/냥이|반려묘/g, '고양이'],
  [/신맛|신\s*맛/g, '산미'], [/노견|늙은\s*강아지|나이\s*든\s*강아지/g, '노령견'], [/퍼피|아기\s*강아지|어린\s*강아지/g, '새끼 강아지'], [/노캔/g, '노이즈캔슬링'], [/예민\S*|민감\S*/g, '민감성'],
  [/초보\S*|처음\s*\S*/g, '입문자'], [/달리기|조깅|뛸\s*때/g, '러닝'], [/어르신|부모님|할머니|할아버지/g, '부모님'], [/맛난|맛\s*좋\S*|물맛/g, '맛있는 물맛'],
];
const EMPTY = new Set(['추천해', '추천', '줘', '좋은', '좋아', '가장', '제일', '브랜드', '제품', '뭐', '뭐가', '뭐야', '있어', '어디', '어디가', '중에', '거', '것', '게', '인기', '많은', '요즘', '쓰기', '쓰는', '할', '때', '사기', '있는', '하기', '용', '종류', '상품', '유명한', '유명해', '어떤', '정도', '진짜', '정말', '쓸', '줄', '없는', '들어가는', '먹일', '드릴', '입을', '신을', '위한', '괜찮은']);
const same = (s) => SAME.reduce((t, [re, to]) => t.replace(re, to), s);
const stem = (w) => { const b = bare(w).replace(/(?:하지만|하면서|하는|하고|하게|스러운|한|운|은|던|고|게|기|용)$/, ''); return b.length >= 2 ? b : bare(w); };
const tokens = (s) => [...new Set(words(same(s)).filter((w) => !EMPTY.has(w)).map(stem).filter((w) => !EMPTY.has(w)))];

function hit(token, question) {
  if (question.includes(token)) return 1;
  if (token.length < 3) return 0;
  let n = 0;
  for (let i = 0; i < token.length - 1; i++) if (question.includes(token.slice(i, i + 2))) n++;
  const part = n / (token.length - 1);
  return part >= 0.5 ? part * 0.8 : 0;
}

/**
 * 말한 조건과 가장 가까운 질문을 고른다.
 * open=true 이면 조건 없이 상품만 말한 것이다.
 * near=false 이면 조건에 맞는 질문이 없어서 그 상품의 가장 기본 질문을 골랐다는 뜻이다. unmet은 못 맞춘 말.
 */
export function findQuestion(want, noun, questions) {
  if (!questions.length) return null;
  const texts = questions.map((q) => flat(same(q.text)));
  const n = flat(noun);
  const asked = tokens(want).filter((t) => t !== n && !(n.includes(t) && t.length >= 2));
  const extra = questions.map((q) => words(q.text).filter((w) => !EMPTY.has(w) && !n.includes(bare(w))).length);
  const score = texts.map((t, i) => {
    const got = asked.reduce((s, a) => s + hit(a, t), 0);
    return got * 10 + (t.includes(n) ? 2 : 0) - extra[i] * 0.5 - i * 0.05;
  });
  const at = score.indexOf(Math.max(...score));
  const unmet = asked.filter((a) => hit(a, texts[at]) < 0.4);
  return { question: questions[at], open: asked.length === 0, near: asked.length === 0 || unmet.length <= asked.length / 2, unmet };
}
