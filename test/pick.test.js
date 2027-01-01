import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { directQuery, parse, searchUrl, shopQuery } from '../public/parse.js';
import { callSign, difference, sounds, spoken, trouble, understood } from '../public/ear.js';
import { story } from '../public/view.js';
import { buildShelf, callName, hardest, pairsOf, tally } from '../src/shelf.js';
import { isFresh, refreshWeek } from '../src/store.js';
import worker from '../src/worker.js';
import { expectedWeek } from '../src/genrank.js';
import { CATEGORIES } from '../src/lexicon.js';
import { findCategory, findQuestion } from '../src/match.js';
import { buildPick, countWarnings, koreanName, plain, reason } from '../src/pick.js';

test('말에서 쇼핑몰, 규격, 수량을 뽑는다', () => {
  const p = parse('쿠팡에서 물맛 좋은 생수 2L 6개 추천해줘');
  assert.deepEqual([p.type, p.shop, p.want, p.spec, p.count], ['pick', '쿠팡', '물맛 좋은 생수', '2L', '6개']);
  assert.equal(directQuery(parse('네이버에서 쌀 20킬로 찾아줘')), '쌀 20kg');
  assert.equal(parse('지마켓에서 휴지 두 박스 사줘').count, '2박스');
  assert.equal(parse('선크림 하나 추천해줘').want, '선크림');
});
test('부탁하는 말의 종류를 가른다', () => {
  const type = (s) => parse(s).type;
  assert.equal(type('생수 뭐가 좋아?'), 'pick');
  assert.equal(type('커피머신 뭐 살까'), 'pick');
  assert.equal(type('쿠팡에서 생수 찾아줘'), 'search');
  assert.equal(type('생수 최저가 찾아줘'), 'compare');
  assert.equal(type('생수 다시 사줘'), 'again');
});
test('값을 따지는 말은 가성비 질문으로 잇는다', () => {
  for (const s of ['제일 가성비의 생수 추천해줘', '싼 생수 추천해줘', '제일 싼 생수 찾아줘', '저렴한 생수', '생수 싼거 추천', '생수 제일 싼 걸로 골라줘', '가성비 생수', '생수 가성비 좋은 거 뭐 있어?', '값싼 생수 사줘', '가성비 제일 좋은 생수', '안 비싼 생수']) {
    const p = parse(s);
    assert.deepEqual([p.type, p.want, p.item], ['pick', '가성비 좋은 생수', '생수'], s);
  }
  assert.equal(parse('제일 싼 생수 찾아줘').cheap, true);
  assert.equal(parse('가성비 생수').cheap, false);
  assert.equal(directQuery(parse('제일 싼 생수 2L 찾아줘')), '생수 2L');
  const p = parse('생수 어디가 제일 싸?');
  assert.deepEqual([p.type, p.want, p.cheap], ['compare', '가성비 좋은 생수', true]);
  assert.equal(parse('가성비 좋은 거 추천해줘').want, '');
});
test('제일 좋은, 인기 있는도 추천으로 잇고 비슷한 이름은 건드리지 않는다', () => {
  assert.equal(parse('제일 좋은 헤드폰').type, 'pick');
  assert.equal(parse('쿠팡에서 인기 있는 러닝화 찾아줘').type, 'pick');
  assert.equal(directQuery(parse('가장 맛있는 커피 찾아줘')), '맛있는 커피');
  for (const s of ['제일제당 햇반 찾아줘', '싼타페 매트 찾아줘', '비싼 와인잔 찾아줘']) assert.equal(parse(s).type, 'search', s);
  assert.equal(parse('제일제당 햇반 찾아줘').item, '제일제당 햇반');
});
test('가격 조건은 검색어에 넣지 않는다', () => {
  const p = parse('3만원 이하 원두 추천해줘');
  assert.equal(p.want, '원두'); assert.equal(p.priced, true);
});
test('금지 품목은 막고 이름만 비슷한 상품은 막지 않는다', () => {
  assert.equal(parse('대마초 찾아줘').blocked, '대마초');
  assert.equal(parse('마약베개 추천해줘').blocked, null);
  assert.equal(parse('healthcare 밴드').blocked, null);
});
test('가리키는 상품을 고른다', () => {
  const at = (s) => findCategory(s)?.key.slice(9);
  for (const [s, k] of [['분유 탈 때 쓰는 생수', 'food-water'], ['강아지한테 줄 간식', 'pets-dog-food'], ['댕댕이 사료', 'pets-dog-food'], ['탈모에 좋은 샴푸', 'beauty-scalp'],
    ['노트북 들어가는 가방', 'fashion-backpacks'], ['커피머신', 'home-coffee-machines'], ['고소한 원두', 'food-coffee'], ['차', 'food-tea'], ['따뜻한 물', 'food-water']]) assert.equal(at(s), k, s);
  assert.equal(at('두통약'), undefined);
  assert.equal(at('한우 등심'), undefined);
});
test('낱말 사전에 같은 말이 두 번 나오지 않는다', () => {
  const all = [...CATEGORIES.values()].flat();
  assert.equal(new Set(all).size, all.length);
});
const COFFEE = ['맛있는 캡슐 커피 추천해 줘', '가장 좋은 커피 브랜드는?', '산미 적고 고소한 원두 추천해 줘', '디카페인 커피 브랜드 중에 맛있는 거 추천해 줘'].map((text, i) => ({ slug: `q${i}`, text }));
test('조건과 가장 가까운 질문을 고르고, 못 맞추면 알린다', () => {
  assert.equal(findQuestion('신맛 없는 원두', '원두', COFFEE).question.slug, 'q2');
  assert.equal(findQuestion('디카페인 커피', '커피', COFFEE).question.slug, 'q3');
  assert.equal(findQuestion('커피', '커피', COFFEE).near, true);
  assert.equal(findQuestion('생수', '생수', [{ slug: 'a', text: '물맛 좋은 생수 브랜드 추천해 줘' }, { slug: 'b', text: '가성비 좋은 생수 뭐 있어?' }]).question.slug, 'a');
  const far = findQuestion('임산부용 보라색 커피', '커피', COFFEE);
  assert.equal(far.near, false); assert.ok(far.unmet.includes('보라색'));
});
test('AI가 말한 가격과 이름만 있는 줄은 옮기지 않는다', () => {
  assert.equal(reason(['삼다수: 2L 6개가 약 5,900원이에요.', '삼다수', '화산암반수라 깔끔한 맛이 나요.'], ['삼다수']), '화산암반수라 깔끔한 맛이 나요.');
  assert.equal(reason(['크림은 50mL 27만 원으로 높은 편인 설화수'], ['설화수']), null);
});
test('영문 이름을 한글로 찾는다', () => {
  assert.equal(koreanName('Volvo Water', '추천: 볼보워터 (Volvo Water)'), '볼보워터');
  assert.equal(koreanName('Volvo Water', 'Volvo Water(볼보워터)는'), '볼보워터');
  assert.equal(koreanName('Samsung Galaxy Buds 4 Pro', ''), '삼성 갤럭시 버즈 4 Pro');
});
test('쇼핑몰 검색어: 브랜드뿐이면 상품 종류를 붙인다', () => {
  const p = parse('쿠팡에서 생수 2L 6개 추천해줘');
  assert.equal(shopQuery('삼다수', '생수', p), '삼다수 생수 2L 6개');
  assert.equal(shopQuery('스파클 생수', '생수', p), '스파클 생수 2L 6개');
  assert.equal(shopQuery('소니 WH-1000XM6', '헤드폰', parse('헤드폰 추천')), '소니 WH-1000XM6');
  assert.equal(searchUrl('쿠팡', '생수 2L'), 'https://www.coupang.com/np/search?q=%EC%83%9D%EC%88%98%202L');
});

const RESULT = (slug, text, week = expectedWeek(new Date())) => ({
  question: { slug, text }, week_start: week, models: [{ model_id: 'openai/x', name: 'GPT-X' }, { model_id: 'anthropic/y', name: 'Claude Y' }],
  responses: [{ model_id: 'openai/x', status: 'ok', response_text: '- **나물(Namul)**: 물맛이 <b>깔끔한</b> 편이에요.' }],
  entities: [{ id: '1', name: 'Namul' }, { id: '2', name: '다물' }, { id: '3', name: '영' }],
  cells_4w: { from_week: '2026-12-06', to_week: week, cells: [
    { entity_id: '1', model_id: 'openai/x', trials: 4, mentions: 4 }, { entity_id: '1', model_id: 'anthropic/y', trials: 4, mentions: 1 },
    { entity_id: '2', model_id: 'openai/x', trials: 4, mentions: 0 }, { entity_id: '2', model_id: 'anthropic/y', trials: 4, mentions: 4 }, { entity_id: '3', model_id: 'openai/x', trials: 4, mentions: 0 }] },
});
// ── 서버 ──
function world({ status = 200, code, limited = false, names = [] } = {}) {
  const calls = [], kv = new Map(), waits = [];
  globalThis.fetch = async (u) => {
    calls.push(String(u));
    if (status !== 200) return Response.json({ code }, { status });
    if (String(u).includes('/entities/search')) return Response.json({ entities: names });
    return Response.json(String(u).includes('/categories/') ? { questions: [{ slug: `s${calls.length}`, text: '부드러운 휴지 추천해 줘', status: 'active', weeks_measured: 3 }] } : RESULT(decodeURIComponent(String(u).match(/questions\/([^/]+)/)[1]), '부드러운 휴지 추천해 줘'));
  };
  const env = { GENRANK_API_KEY: 'k', STORE: { get: async (k) => (kv.has(k) ? JSON.parse(kv.get(k)) : null), put: async (k, v) => { kv.set(k, v); } }, LIMIT: { limit: async () => ({ success: !limited }) } };
  const ask = (q) => worker.fetch(new Request(`https://x.test/api/pick?q=${encodeURIComponent(q)}`), env, { waitUntil: (p) => waits.push(p) });
  return { calls, kv, ask };
}
test('처음엔 API를 두 번, 그다음엔 저장한 것을 쓴다', async () => {
  const w = world();
  const [a, b] = await Promise.all([w.ask('부드러운 휴지'), w.ask('부드러운 휴지')]);
  assert.equal(a.status, 200); assert.equal((await b.json()).items[0].name, '나물');
  await w.ask('휴지');
  assert.equal(w.calls.length, 2); assert.equal(w.kv.size, 2);
});
test('사용자가 적은 말은 GenRank에 보내지 않는다', async () => {
  const w = world();
  await w.ask('홍길동 010-1234-5678 가습기');
  assert.ok(w.calls.length && w.calls.every((u) => !/홍길동|1234|%ED%99%8D/.test(u)));
});
test('한도가 떨어지면 저장된 자료로, 없으면 알기 쉬운 말로 답한다', async () => {
  const w = world({ status: 429, code: 'QUOTA_EXCEEDED' });
  const seeded = await (await w.ask('맛있는 캡슐 커피')).json();
  assert.equal(seeded.found, true); assert.equal(seeded.question, null);
  const none = await w.ask('칫솔');
  assert.equal(none.status, 503); assert.match((await none.json()).message, /오늘/);
  const many = await world({ limited: true }).ask('치약');
  assert.equal(many.status, 503); assert.match((await many.json()).message, /1분/);
});
test('자료가 없는 상품은 없다고 하고, 찾은 말을 저장하지 않는다', async () => {
  const w = world({ names: [{ match: { kind: 'semantic' }, categories: [{ key: 'products-food-water' }] }] });
  assert.deepEqual(await (await w.ask('한우 등심')).json(), { found: false });
  await w.ask('한우 등심');
  assert.equal(w.calls.length, 1); assert.equal(w.kv.size, 0);
});
test('분류에 없는 브랜드 이름은 GenRank에서 찾아 같은 종류를 추천한다', async () => {
  const w = world({ names: [{ match: { kind: 'exact' }, categories: [{ key: 'people' }, { key: 'products-home-humidifiers' }, { key: 'products-food-tea' }] }] });
  const got = await (await w.ask('가성비 좋은 쿠쿠루삥')).json();
  assert.equal(got.found, true); assert.equal(got.via, '쿠쿠루삥');
  assert.match(decodeURIComponent(w.calls[0]), /entities\/search\?q=쿠쿠루삥&/);
});
test('개인정보처럼 보이는 말과 긴 말은 GenRank에 묻지 않는다', async () => {
  const w = world();
  for (const q of ['홍길동 010-1234-5678', 'hong@example.com', '김철수가 어제 우리집에서 말한 그것']) assert.deepEqual(await (await w.ask(q)).json(), { found: false });
  assert.equal(w.calls.length, 0);
});

// ── 소리와 이름 ──
const item = (call, times = 5) => ({ call, name: call, times });
const RAMEN = [item('신라면', 11), item('진라면', 7), item('신라면 툼바', 8), item('불닭볶음면', 19), item('열라면', 15)];
test('이름을 표준 발음법대로 소리로 바꾼다', () => {
  assert.deepEqual(['신라면', '진라면', '불닭볶음면', '서울우유', '백산수', '햇반'].map(sounds), ['실라면', '질라면', '불닥보끔면', '서우루유', '백산수', '핻반']);
  assert.equal(spoken('샘표 701'), '샘표 칠공일');
  assert.equal(spoken('아이시스 8.0'), '아이시스 팔점영');
});
test('진라면과 신라면은 아주 가깝고, 불닭볶음면과는 멀다', () => {
  assert.ok(difference('진라면', '신라면') < .2);
  assert.ok(difference('탐사수', '삼다수') < .34);
  assert.ok(difference('진라면', '불닭볶음면') > .6);
});
test('덜 익숙한 이름이 더 익숙한 이름으로 들리고, 거꾸로는 아니다', () => {
  assert.deepEqual(trouble(RAMEN[1], RAMEN), { kind: 'sound', heard: '신라면', gap: .1 });
  assert.equal(trouble(RAMEN[0], RAMEN), null);
  assert.deepEqual(trouble(RAMEN[2], RAMEN), { kind: 'front', heard: '신라면' });
  assert.equal(trouble(RAMEN[2], RAMEN, 'home'), null); // 조용한 집에서는 끝까지 들린다
  assert.equal(trouble(item('홈플러스 시그니처 무라벨 맑은 샘물'), []).kind, 'long');
});
test('같은 상품을 길게 부른 이름끼리는 헷갈린다고 하지 않는다', () => {
  assert.equal(trouble(item('CJ 햇반'), [item('햇반', 9)]), null);
  assert.equal(trouble(item('The미식 밥'), [item('더미식', 9)]), null);
});
test('국문통화표로 고쳐 부르는 말을 만든다', () => {
  assert.equal(callSign('진라면', trouble(RAMEN[1], RAMEN)).line, '지게의 지읒, 진라면이요. 신라면 말고요.');
  assert.equal(callSign('신라면 툼바', trouble(RAMEN[2], RAMEN)).line, '그냥 신라면 말고, 뒤에 툼바요. 통신의 티읕, 툼바.');
  const downy = [item('다우니 호텔 컬렉션 미스티크', 8), item('다우니 향수컬렉션 미스티크', 8)];
  assert.equal(trouble(downy[0], downy).kind, 'long'); // 횟수가 같으면 한쪽만 헷갈린다고 한다
  assert.equal(callSign(downy[1].call, trouble(downy[1], downy)).line, '다우니 중에 향수컬렉션이요. 야자수의 ‘야’, 향수컬렉션. 호텔 컬렉션 말고요.');
  assert.equal(callSign('불닭볶음면', null).line, '불닭볶음면이요.');
});
test('받아쓴 글에서 알아들은 상품을 찾는다', () => {
  assert.equal(understood('신라면', RAMEN).call, '신라면');
  assert.equal(understood('지게의 지읒 진라면이요 신라면 말고요', RAMEN).call, '진라면');
  assert.equal(understood('실라면', RAMEN).call, '신라면');
  assert.equal(understood('오늘 날씨 어때', RAMEN), null);
});

// ── 진열대 ──
const PICK = (names, slug = 'food-instant-best-spicy-ramen', told) => ({ question: { slug, text: '매운 라면 추천해 줘' }, week: '2026-12-27', from: '2026-12-06', to: '2026-12-27', ...(told && { told }), ais: [{ label: 'GPT', name: 'GPT', tries: 4 }], items: names.map(([name, n]) => ({ name, slug: `s-${n}`, n: [n], why: [] })) });
test('회사 이름과 포장을 떼고 부르는 이름을 만들고, 두 질문의 횟수를 더한다', () => {
  assert.deepEqual(['농심 신라면', '진라면 매운맛', '오뚜기 열라면', '동원 샘물', '샘표 701', '햇반 210g', '이오 유산균 음료 190ml, 24개'].map(callName), ['신라면', '진라면', '열라면', '동원 샘물', '샘표 701', '햇반', '이오 유산균 음료']);
  const shelf = buildShelf([PICK([['농심 신라면', 4], ['CU', 3]]), PICK([['신라면', 3], ['진라면', 2]], 'b')]);
  assert.deepEqual(shelf.map((x) => [x.call, x.times, x.questions.length]), [['신라면', 7, 2], ['진라면', 2, 1]]);
  assert.equal(hardest(shelf).call, '진라면');
  assert.deepEqual(pairsOf(shelf).map((x) => [x.call, x.trouble.heard]), [['진라면', '신라면']]);
});
test('모든 코너를 더한 수는 이름마다 한 번씩만 센다', () => {
  const picks = [PICK([['신라면', 4], ['진라면', 2], ['불닭볶음면', 3]], 'a', { all: 6, warned: 1, said: [] })];
  const t = tally([{ shelf: buildShelf(picks), picks }]);
  assert.deepEqual([t.names, t.clear, t.sound, t.front, t.long, t.answers, t.warned], [3, 2, 1, 0, 0, 6, 1]);
});
test('이름이 헷갈린다고 알려 준 AI 답만 센다', () => {
  const r = (response_text, status = 'ok') => ({ status, response_text });
  assert.deepEqual(countWarnings([r('신라면은 얼큰해요.'), r('이름이 비슷한 진라면과 헷갈리지 마세요.'), r('맛이 비슷해요.'), r('이름이 헷갈려요', 'error')]), { all: 3, warned: 1, said: ['이름이 비슷한 진라면과 헷갈'] });
});
test('새 주가 되면 지난주 답만 다시 읽는다', async () => {
  const w = world(), now = new Date(), kv = new Map([['pick:a', JSON.stringify({ week: '2020-01-05' })], ['pick:b', JSON.stringify({ week: expectedWeek(now), told: {} })]]);
  const env = { GENRANK_API_KEY: 'k', STORE: { get: async (k) => JSON.parse(kv.get(k) ?? 'null'), put: async (k, v) => { kv.set(k, v); } } };
  assert.equal(await refreshWeek(['a', 'b', 'c'], env, now), 2);
  assert.equal(w.calls.length, 2); assert.ok(isFresh(JSON.parse(kv.get('pick:a')), now));
});

// ── 화면 ──
const NAMES = [['불닭볶음면', 4], ['농심 신라면', 3], ['진라면 매운맛', 2]];
const site = (extra = {}) => {
  const kv = { 'pick:food-instant-best-spicy-ramen': PICK(NAMES, undefined, { all: 6, warned: 0, said: [] }) }, waits = [];
  const env = { STORE: { get: async (k) => kv[k] ?? null, put: async () => {} }, ASSETS: { fetch: async () => new Response('', { status: 404 }) }, ...extra };
  return async (path) => worker.fetch(new Request(`https://x.test${path}`), env, { waitUntil: (p) => waits.push(p) });
};
const open = site(), page = async (path) => (await open(path)).text(), words = (t) => t.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, '');
const AT = '/p/food-instant/food-instant-best-spicy-ramen';
test('첫 HTML에 결과, 고쳐 부르는 말, 출처와 측정 주가 모두 들어 있다', async () => {
  for (const path of ['/', '/corner/ramen', AT, `${AT}/s-2`]) {
    const t = await page(path);
    assert.match(words(t), /진라면이요, 신라면 말고![\s\S]*엄마가 신라면을 담으셨어요[\s\S]*지게의 지읒, 진라면이요\. 신라면 말고요\./, path);
    assert.match(words(t), /출처: GenRank\.com “매운 라면 추천해 줘”의 답, 측정 주 12월 6일부터 12월 27일까지/, path);
    assert.match(t, /href="https:\/\/www\.genrank\.com\/ko-kr\/q\/food-instant-best-spicy-ramen"/);
    assert.match(t, /href="https:\/\/www\.genrank\.com\/ko-kr\/e\/s-2"/);
  }
});
test('주소마다 제목, 설명, 대표 주소, 공유 그림이 있다', async () => {
  const paths = ['/', '/corner/ramen', AT, `${AT}/s-2`, `${AT}/s-4`], all = await Promise.all(paths.map(page)), pull = (re) => all.map((t) => t.match(re)?.[1]);
  for (const re of [/<title>(.*?)<\/title>/, /name="description" content="(.*?)"/, /rel="canonical" href="(.*?)"/]) assert.equal(new Set(pull(re)).size, paths.length, String(re));
  assert.match(all[3], /<title>진라면이요, 신라면 말고! 전화로는 똑같이 들려요 \| 빨리사<\/title>/);
  for (const u of pull(/og:image" content="https:\/\/x\.test(.*?)"/)) await readFile(new URL(`../public${u}`, import.meta.url));
});
test('쪽지는 이름을 크게 적고 검색에는 나오지 않게 한다', async () => {
  const t = await page(`/memo?i=food-instant-best-spicy-ramen.s-2&to=${encodeURIComponent('할머니')}`);
  assert.match(t, /og:title" content="진라면 사 오세요 \(신라면 말고요\)"/);
  assert.match(t, /할머니, 이거예요[\s\S]*<strong>진라면<\/strong><s>신라면<\/s>/);
  assert.match(t, /name="robots" content="noindex"/);
  assert.match(await page('/memo'), /쪽지에 적을 이름이 없어요/);
  assert.doesNotMatch(await page('/memo?i=food-instant-best-spicy-ramen.<img src=x>'), /<img/);
});
test('사이트맵과 robots.txt가 코너, 질문, 이름 주소를 알리고, 예전 주소는 첫 화면으로 보낸다', async () => {
  const t = await page('/sitemap.xml');
  for (const u of ['/corner/ramen', AT, `${AT}/s-2`, '/p/food-water/food-water-best-general']) assert.ok(t.includes(`<loc>https://x.test${u}</loc>`), u);
  assert.match(await page('/robots.txt'), /Sitemap: https:\/\/x\.test\/sitemap\.xml/);
  for (const u of ['/p/people', '/only/gpt', '/corner/none']) assert.equal((await open(u)).status, 302, u);
  assert.equal((await open(`/?q=${encodeURIComponent('라면')}`)).headers.get('location'), 'https://x.test/corner/ramen');
});
test('자료가 없거나 이어지지 않거나 늦으면 알기 쉬운 말로 알린다', async () => {
  const none = await open('/corner/softener'); assert.equal(none.status, 503); assert.match(words(await none.text()), /진열대를 아직 못 채웠어요/);
  world({ status: 429, code: 'QUOTA_EXCEEDED' });
  assert.match(words(await (await site({ GENRANK_API_KEY: 'k' })('/corner/dish-soap')).text()), /오늘 새로 물어볼 수 있는 양을 다 썼어요/);
  globalThis.fetch = async () => { throw new TypeError('끊김'); };
  assert.match(words(await (await site({ GENRANK_API_KEY: 'k' })('/corner/coffee')).text()), /GenRank\.com과 이어지지 않아요/);
  let done; globalThis.fetch = () => new Promise((r) => { done = () => r(Response.json({ code: 'X' }, { status: 500 })); });
  const slow = await (await site({ GENRANK_API_KEY: 'k' })('/corner/yogurt')).text(); done();
  assert.match(slow, /http-equiv="refresh" content="4"/); assert.match(words(slow), /요구르트 코너로 가는 중이에요/);
});
test('직접 적은 이름은 태그로 해석되지 않고 검색에 나오지 않는다', async () => {
  const t = await page(`/corner/ramen?say=${encodeURIComponent('<script>alert(1)</script>')}`);
  assert.doesNotMatch(t, /<script>alert/); assert.match(t, /noindex/);
  assert.match(words(await page(`/corner/ramen?say=${encodeURIComponent('신나면')}`)), /엄마가 신라면을 담으셨어요/);
});
test('받아쓰기 기능이 실제로 들은 것이 있으면 그 결과를 따른다', () => {
  assert.match(story(RAMEN[1], RAMEN, 'mart', '아빠', RAMEN[0]).head, /아빠가 신라면을/);
  assert.equal(story(RAMEN[1], RAMEN, 'mart', '아빠', RAMEN[1]).t, null);
});
test('범위를 나타내는 물결표는 남긴다', () => { assert.equal(plain('모가 5,000~12,000개, ~~옛값~~ **새값**'), '모가 5,000~12,000개, 옛값 새값'); });


test('상품마다 GenRank.com 페이지 링크가 바로 옆에 붙는다', async () => {
  const body = await page('/'), rows = body.match(/<li><a class="pick"[\s\S]*?<\/li>/g);
  assert.ok(rows.length >= 2);
  for (const r of rows) assert.match(r, /class="cnt" href="https:\/\/www\.genrank\.com\/ko-kr\/(?:e|q)\/[^"]+"/);
  assert.match(body, /다음 측정이 나오는|새 주 측정을 받아 오는 중/);
});

test('휴대폰 화면이 기본이고 넓은 화면의 모양은 따로 읽는다', async () => {
  const body = await page('/');
  assert.match(body, /<meta name="viewport" content="width=device-width/);
  assert.match(body, /href="\/style\.css"><link rel="stylesheet" href="\/wide\.css" media="\(min-width: 620px\)"/);
  for (const id of ['call', 'shelf', 'corners', 'mine']) { assert.ok(body.includes(`href="#${id}"`), id); assert.ok(body.includes(`id="${id}"`), id); }
});

test('안 통하는 이름은 까닭마다 하나씩 펼쳐 볼 수 있고 수가 맞는다', async () => {
  const body = await page('/'), why = body.slice(body.indexOf('class="why"'), body.indexOf('class="proof"'));
  for (const [, n, list] of why.matchAll(/<summary>[^<]+<b>(\d+)<\/b><\/summary><ul>([\s\S]*?)<\/ul>/g)) assert.equal(list.match(/<li>/g).length, +n);
});
