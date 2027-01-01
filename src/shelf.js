// GenRank 질문의 답을 마트 진열대로 바꾼다: 부르는 이름, 헷갈리는 짝, 코너 전체의 셈.
import { trouble, unsayable } from '../public/ear.js';

/** 마트 코너. 질문은 GenRank.com이 AI들에게 매주 묻는 것이고, 한 코너에 둘까지 합친다. */
export const CORNERS = [
  ['ramen', '라면', 'food-instant', ['food-instant-best-spicy-ramen', 'instant-noodles-ready-meals-ko']],
  ['water', '생수', 'food-water', ['food-water-best-general', 'food-water-transactional-general']],
  ['soy-sauce', '간장', 'food-condiments', ['food-condiments-best-jang']],
  ['jang', '된장·고추장', 'food-condiments', ['food-condiments-best-jang-2']],
  ['detergent', '세탁세제', 'home-cleaning', ['home-cleaning-best-laundry-detergent', 'home-cleaning-transactional-laundry-detergent']],
  ['softener', '섬유유연제', 'home-cleaning', ['home-cleaning-best-fabric-softener']],
  ['snack', '과자', 'food-snacks', ['food-snacks-best-general-3', 'food-snacks-best-general-2']],
  ['milk', '우유', 'food-dairy', ['milk-dairy-brands-ko', 'food-dairy-best-lactose-free']],
  ['yogurt', '요구르트', 'food-dairy', ['food-dairy-best-fermented-milk']],
  ['rice', '즉석밥', 'food-instant', ['food-instant-best-instant-rice']],
  ['coffee', '믹스커피', 'food-coffee', ['food-coffee-best-instant-coffee']],
  ['dish-soap', '주방세제', 'home-cleaning', ['home-cleaning-best-dish-soap']],
].map(([id, noun, category, slugs]) => ({ id, noun, category, slugs }));
export const CORNER_QUESTIONS = CORNERS.flatMap((c) => c.slugs);

// 전화로 부를 때 떼는 말: 만든 회사, 포장, 용량, 맛
const MAKER = ['농심', '오뚜기', '오뚜기식품', '삼양식품', '삼양', '팔도', '오리온', '해태', '해태제과', '크라운', '롯데', '롯데웰푸드', '빙그레', '청정원', '대상', '풀무원', '동원', '하림', 'LG생활건강', '애경', '동서식품', '동서', 'hy', 'CJ', 'CJ제일제당', '동원F&B', '제주'];
const EXTRA = /^(?:시리즈|무라벨|친환경|브랜드|유제품|오리지널|리필|대용량|매운맛|순한맛|\d+(?:\.\d+)?(?:ml|l|g|kg|개입?|팩|입))$/i;
// 회사 이름을 떼면 무엇인지 알 수 없는 말
const COMMON = /^(?:샘물|생수|우유|라면|밥|커피|간장|\S*간장|된장|고추장|회|세제|요구르트|두유|과자)$/;
// 물건이 아니라 가게나 인증, 회사 이름
const NOT_A_THING = /^(?:CU|GS25|세븐일레븐|이마트24?|홈플러스|쿠팡|마켓컬리|다이소|CJ ?제일제당|동원F&B|롯데웰푸드|.*인증)$/i;

/** "농심 신라면" → "신라면", "진라면 매운맛" → "진라면" */
export function callName(name) {
  let w = name.replace(/\([^)]*\)|,.*$/g, ' ').trim().split(/\s+/);
  while (w.length > 1 && EXTRA.test(w.at(-1))) w.pop();
  if (w.length > 1 && MAKER.includes(w[0]) && !COMMON.test(w[1])) w = w.slice(1);
  return w.join(' ') || name;
}

/** 질문 하나 또는 둘의 답을 합쳐 진열대를 만든다. */
export function buildShelf(picks) {
  const items = new Map();
  for (const p of picks) {
    for (const x of p.items) {
      if (NOT_A_THING.test(x.name) || MAKER.includes(x.name)) continue;
      const call = callName(x.name), key = call.replace(/\s/g, '');
      if (!/[가-힣A-Za-z]{2}/.test(call) || unsayable(call)) continue;
      const have = items.get(key);
      const ais = x.n.flatMap((n, i) => (n ? [p.ais[i].label] : []));
      const why = x.why[0] && { text: x.why[0].s.replace(/(?:\s*·\s*-?)+$/, ''), ai: p.ais[x.why[0].a].label };
      const times = x.n.reduce((a, b) => a + b, 0);
      if (have) {
        have.times += times;
        have.ais = [...new Set([...have.ais, ...ais])];
        have.why ??= why;
        have.questions.push(p.question.slug);
      } else items.set(key, { name: x.name, call, slug: x.slug, times, ais, why: why ?? null, q: p.question.slug, questions: [p.question.slug] });
    }
  }
  const list = [...items.values()].sort((a, b) => b.times - a.times || (a.call < b.call ? -1 : 1)).slice(0, 16);
  for (const x of list) x.trouble = trouble(x, list);
  return list;
}

/** 이 코너에서 처음 불러 볼 이름: 소리가 가장 닮은 것, 없으면 앞말이 같은 것, 그다음 긴 것 */
const RANK = { sound: 0, front: 1, long: 2 };
export const hardest = (shelf) => [...shelf].sort((a, b) => (RANK[a.trouble?.kind] ?? 3) - (RANK[b.trouble?.kind] ?? 3) || (a.trouble?.gap ?? 0) - (b.trouble?.gap ?? 0) || b.times - a.times)[0] ?? null;

/** 다른 이름으로 바뀌어 들리는 것만, 가장 비슷하게 들리는 순서로 */
export const pairsOf = (shelf) => shelf.filter((x) => x.trouble?.kind === 'sound').map((x) => ({ ...x, gap: x.trouble.gap })).sort((a, b) => a.gap - b.gap);

/** 모든 코너를 더한 셈: 이름 수, 한 번에 통하는 이름 수, 까닭별 수, AI 답 수, 이름이 헷갈린다고 알린 답 수 */
export function tally(corners) {
  const t = { corners: corners.length, names: 0, clear: 0, sound: 0, front: 0, long: 0, answers: 0, warned: 0, from: null, to: null, why: { sound: [], front: [], long: [] } };
  for (const { shelf, picks } of corners) {
    t.names += shelf.length;
    for (const x of shelf) {
      t[x.trouble?.kind ?? 'clear']++;
      if (x.trouble) t.why[x.trouble.kind].push({ call: x.call, href: x.href, heard: x.trouble.heard, size: x.trouble.size }); // 화면에서 하나씩 펼쳐 보는 근거
    }
    for (const p of picks) {
      t.answers += p.told?.all ?? 0; t.warned += p.told?.warned ?? 0;
      if (!t.from || p.from < t.from) t.from = p.from;
      if (!t.to || p.to > t.to) t.to = p.to;
    }
  }
  return t;
}
