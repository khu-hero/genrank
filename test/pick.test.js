import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { directQuery, parse, searchUrl, shopQuery } from '../public/parse.js';
import { onlyAsked, renderAnswer } from '../public/render.js';
import worker from '../src/worker.js';
import { expectedWeek } from '../src/genrank.js';
import { CATEGORIES } from '../src/lexicon.js';
import { findCategory, findQuestion } from '../src/match.js';
import { buildPick, koreanName, plain, reason } from '../src/pick.js';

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
test('검색만 해도 추천을 함께 보여 주고, 싼 순서가 아니라고 알린다', () => {
  const pick = { found: true, noun: '생수', near: true, unmet: [], others: [], ...buildPick(RESULT('w', '가성비 좋은 생수 뭐 있어?')) };
  const show = (q) => renderAnswer({ p: parse(q), shop: '쿠팡', pick });
  assert.match(show('생수 찾아줘'), /바로 찾을게요[\s\S]*나물/);
  assert.match(show('제일 싼 생수 추천해줘'), /싼 순서가 아니에요\. AI들이 가성비가/);
  assert.match(show('생수 최저가'), /가격을 비교하지 않아요[\s\S]*나물/);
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
test('말한 AI가 많은 순서로 놓고 횟수를 그대로 보여 준다', () => {
  const pick = buildPick(RESULT('w', '생수?'));
  assert.deepEqual(pick.items.map((x) => [x.name, x.n]), [['나물', [4, 1]], ['다물', [0, 4]]]);
  const html = renderAnswer({ p: parse('생수 추천해줘'), shop: '쿠팡', pick: { found: true, noun: '생수', near: true, unmet: [], others: [], ...pick } });
  assert.match(html, /AI 2곳 모두<\/b> <span>8번 물어 5번 나옴/);
  assert.match(html, /GenRank\.com/);
  assert.ok(!html.includes('<b>깔끔한'));
});
test('AI마다 답이 갈리면 알린다', () => {
  const pick = { found: true, noun: '생수', near: true, unmet: [], others: [], ...buildPick(RESULT('w', '생수?')) };
  const show = (items) => renderAnswer({ p: parse('생수 추천해줘'), shop: '쿠팡', pick: { ...pick, items } });
  assert.match(show([{ name: '다물', n: [0, 4], why: [] }]), /많이 갈렸어요/);
  assert.doesNotMatch(show([{ name: '나물', n: [4, 1], why: [] }]), /많이 갈렸어요/);
});
test('화면에 넣는 말은 태그로 해석되지 않는다', () => {
  for (const q of ['<img src=x onerror=alert(1)> 추천해줘', '"><script>alert(1)</script> 찾아줘']) assert.ok(!/<(?:img|script)/.test(renderAnswer({ p: parse(q), shop: '"><script>', pick: null })));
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

// ── 질문 주소와 출처 ──
const SITE = { STORE: { get: async () => null, put: async () => {} }, ASSETS: { fetch: async () => new Response(await readFile(new URL('../public/index.html', import.meta.url), 'utf8')) } };
const open = (path) => worker.fetch(new Request(`https://x.test${path}`), SITE, { waitUntil() {} });
test('화면마다 "출처: GenRank.com"과 질문 페이지 링크, 측정 주가 첫 HTML에 들어 있다', async () => {
  for (const path of ['/', '/p/food-water/food-water-best-general', `/?q=${encodeURIComponent('생수 추천해줘')}`]) {
    const text = (await (await open(path)).text());
    assert.match(text.replace(/<[^>]+>/g, ''), /출처: GenRank\.com 이 질문의 답, 측정 주 \d+월 \d+일부터/, path);
    assert.match(text, /href="https:\/\/www\.genrank\.com\/ko-kr\/q\/food-water-(?:best|transactional)-general"/, path);
    assert.match(text, /놓친 이름[\s\S]*찾아보기/);
  }
});
test('질문마다 제목, 설명, 공유 그림, 대표 주소가 다르다', async () => {
  const a = await (await open('/p/food-water/food-water-transactional-general')).text();
  assert.match(a, /<title>가성비 좋은 생수 뭐 있어\? AI 6곳의 답 \| 빨리사<\/title>/);
  assert.match(a, /name="description" content="AI 6곳이 많이 말한 이름은 [^"]*출처: GenRank\.com"/);
  assert.match(a, /og:image" content="https:&#47;&#47;|og:image" content="https:\/\/x\.test\/og\/food-water\.png"/);
  assert.match(a, /rel="canonical" href="https:\/\/x\.test\/p\/food-water\/food-water-transactional-general"/);
  assert.match(await (await open('/')).text(), /rel="canonical" href="https:\/\/x\.test\/"/);
});
test('사이트맵과 robots.txt가 질문 주소를 알리고, 없는 분야는 첫 화면으로 보낸다', async () => {
  assert.match(await (await open('/sitemap.xml')).text(), /<loc>https:\/\/x\.test\/p\/food-water\/food-water-best-general<\/loc>/);
  assert.match(await (await open('/robots.txt')).text(), /Sitemap: https:\/\/x\.test\/sitemap\.xml/);
  assert.equal((await open('/p/people')).status, 302);
});
test('늘 묻는 AI가 놓친 이름을 고른다', () => {
  const ais = ['가', '나', '다'].map((label) => ({ label, tries: 4 }));
  const items = [{ name: 'A', n: [3, 1, 0] }, { name: 'B', n: [0, 4, 3] }, { name: 'C', n: [0, 1, 1] }, { name: 'D', n: [0, 0, 4] }];
  const got = onlyAsked({ ais, items }, 0);
  assert.deepEqual([got.first.name, got.missed.name, got.by], ['A', 'B', 1]);
  const near = [{ name: '나이키 페가수스42', n: [2, 0, 0] }, { name: '나이키 페가수스 시리즈', n: [0, 4, 2] }].map((x) => ({ ...x, n: ais.map((_, k) => x.n[k] ?? 0) }));
  assert.equal(onlyAsked({ ais, items: near }, 0).missed, null); // 이름이 겹치면 놓쳤다고 하지 않는다
  assert.equal(onlyAsked({ ais, items }, 1).missed, null); // D는 한 곳만 말했으니 놓쳤다고 하지 않는다
});
test('한두 번만 물은 질문에서는 놓쳤다고 말하지 않는다', () => {
  const pick = { found: true, key: 'products-food-water', noun: '생수', near: true, unmet: [], others: [], ...buildPick(RESULT('w', '생수?')) };
  const show = (tries) => renderAnswer({ p: parse('생수 추천해줘'), shop: '쿠팡', pick: { ...pick, ais: pick.ais.map((a) => ({ ...a, tries })) } });
  assert.doesNotMatch(show(1), /놓친/);
});
test('범위를 나타내는 물결표는 남긴다', () => { assert.equal(plain('모가 5,000~12,000개, ~~옛값~~ **새값**'), '모가 5,000~12,000개, 옛값 새값'); });

test('이 AI만 쓰면 놓치는 상품: 주소마다 제목과 출처가 있고, 놓친 상품이 첫 HTML에 있다', async () => {
  const gpt = await (await open('/only/gpt')).text(), naver = await (await open('/only/naver-briefing')).text();
  assert.match(gpt, /<title>GPT만 쓰면 놓치는 상품 \| 빨리사<\/title>/);
  assert.match(gpt, /질문 2개 가운데 2개에서 놓쳤어요/);
  assert.match(gpt, /스파클 생수[\s\S]*네이버 브리핑은 4번 중 4번 말했어요[\s\S]*노브랜드 미네랄워터/);
  assert.match(gpt.replace(/<[^>]+>/g, ''), /출처: GenRank\.com/);
  assert.match(naver, /질문 2개 가운데 1개에서 놓쳤어요/);
  assert.match(naver, /놓친 상품이 없는 질문/);
  assert.match(gpt, /GPT가 한 번도 말하지 않은 상품/);
  assert.match(naver, /네이버 브리핑이 한 번도 말하지 않은 상품/);
  assert.equal((await open('/only/none')).status, 302);
});
test('저장된 답이 없으면 뒤에서 6개까지만 받는다', async () => {
  const w = world(), waits = [];
  const env = { ...SITE, GENRANK_API_KEY: 'k' };
  await worker.fetch(new Request('https://x.test/only/claude'), env, { waitUntil: (p) => waits.push(p) });
  await Promise.all(waits);
  assert.ok(w.calls.length > 0 && w.calls.length <= 6);
});
