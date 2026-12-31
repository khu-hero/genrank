import SEED from '../data/seed.json' with { type: 'json' };
import { parse } from '../public/parse.js';
import { ONLY, gatherMissed, iga, metaOf, onlyMeta, pathOf, renderAnswer, renderOnly, titleOf } from '../public/render.js';
import { ApiError, expectedWeek, loadQuestions, loadResult, searchNames } from './genrank.js';
import { CATEGORIES } from './lexicon.js';
import { findCategory, findQuestion } from './match.js';
import { buildPick } from './pick.js';

const EXAMPLE = '쿠팡에서 가성비 좋은 생수 2L 12개 추천해줘';
const LIST_TTL = 14 * 86400, PICK_TTL = 60 * 86400;
const RETRY_MS = 30 * 60e3;

const memory = new Map();  // KV와 같은 키 → 값
const loading = new Map(); // 같은 자료를 동시에 두 번 읽지 않게
const unknown = new Set(); // GenRank에도 없던 말
const tried = new Map();   // 새 주 자료를 마지막으로 찾아본 시각

// GenRank 브랜드 주소(slug)를 담지 않던 때 저장한 자료도 다시 읽는다.
const isFresh = (pick) => pick.week >= expectedWeek(new Date()) && pick.items.every((x) => 'slug' in x);

async function read(k, env) {
  if (memory.has(k)) return memory.get(k);
  const v = await env.STORE?.get(k, 'json').catch(() => null);
  if (v) memory.set(k, v);
  return v ?? null;
}
function fill(k, ttl, env, load) {
  if (!loading.has(k)) {
    loading.set(k, load().then(async (v) => {
      memory.set(k, v);
      await env.STORE?.put(k, JSON.stringify(v), { expirationTtl: ttl }).catch(() => {});
      return v;
    }).finally(() => loading.delete(k)));
  }
  return loading.get(k);
}

/** GenRank API를 새로 부르기 전에만 센다. 저장된 자료는 얼마든지 볼 수 있다. */
async function allow(env, ip) {
  if (env.LIMIT && !(await env.LIMIT.limit({ key: ip })).success) throw new ApiError(429, 'TOO_MANY');
}

async function questionsOf(key, env, ip) {
  const k = `list:${key}`;
  const have = await read(k, env);
  if (have) return have;
  try {
    if (env.GENRANK_API_KEY) await allow(env, ip);
    return await fill(k, LIST_TTL, env, () => loadQuestions(key, env.GENRANK_API_KEY));
  } catch (e) {
    if (SEED.questions[key]) return SEED.questions[key];
    throw e;
  }
}

async function pickOf(key, question, env, ip, ctx) {
  const k = `pick:${question.slug}`;
  const load = () => fill(k, PICK_TTL, env, async () => buildPick(await loadResult(question.slug, env.GENRANK_API_KEY)));
  const have = (await read(k, env)) ?? SEED.picks[question.slug];
  if (have) {
    if (!isFresh(have) && env.GENRANK_API_KEY && Date.now() - (tried.get(k) ?? 0) > RETRY_MS) {
      tried.set(k, Date.now());
      ctx.waitUntil(load().catch((e) => console.error(k, e.message)));
    }
    return have;
  }
  try {
    if (env.GENRANK_API_KEY) await allow(env, ip);
    return await load();
  } catch (e) {
    if (SEED.whole[key]) return SEED.whole[key]; // 질문별 답 대신 그 상품 전체 자료
    throw e;
  }
}

/**
 * 분류 사전에 없는 말이면 GenRank에서 브랜드·상품 이름으로 찾아 같은 종류를 알아낸다.
 * 전화번호나 메일처럼 보이는 말과 긴 문장은 보내지 않는다. GenRank에 있는 이름만 저장하고, 못 찾은 말은 저장하지 않는다.
 */
async function categoryByName(name, env, ip) {
  const flat = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  if (flat.length < 2 || name.length > 24 || name.split(' ').length > 3 || /\d{5,}|\d-\d|@/.test(name)) return null;
  const k = `name:${flat}`;
  const have = await read(k, env);
  if (have) return have;
  if (unknown.has(flat)) return null;
  if (env.GENRANK_API_KEY) await allow(env, ip);
  const key = (await searchNames(name, env.GENRANK_API_KEY)).flat().find((c) => CATEGORIES.has(c));
  if (!key) { if (unknown.size > 500) unknown.clear(); unknown.add(flat); return null; }
  return fill(k, LIST_TTL, env, async () => ({ key, noun: CATEGORIES.get(key)[0] }));
}

/** 상품을 말하면 AI들이 추천한 이름을 돌려준다. slug를 주면 그 질문을 그대로 쓴다. */
async function recommend(want, slug, env, ip, ctx, key = null) {
  let found = key ? { key, noun: CATEGORIES.get(key)[0] } : findCategory(want), via = null;
  if (!found) {
    const { item } = parse(want);
    found = await categoryByName(item, env, ip);
    if (!found) return { found: false };
    via = item;
    want = want.replace(item, found.noun);
  }
  const questions = await questionsOf(found.key, env, ip);
  const m = slug && questions.some((q) => q.slug === slug)
    ? { question: questions.find((q) => q.slug === slug), open: false, near: true, unmet: [] }
    : findQuestion(want, found.noun, questions);
  if (!m) return { found: false };
  const pick = await pickOf(found.key, m.question, env, ip, ctx);
  if (!pick.items.length) return { found: false };
  return {
    found: true, key: found.key, via, noun: found.noun, open: m.open, near: m.near, unmet: m.unmet, asked: m.question.text, ...pick,
    others: questions.filter((q) => q.slug !== m.question.slug).slice(0, 8),
  };
}

const MESSAGE = {
  QUOTA_EXCEEDED: '오늘 새로 물어볼 수 있는 양을 다 썼어요. 쇼핑몰에서 바로 찾기는 그대로 쓸 수 있어요.',
  TOO_MANY: '잠깐 사이에 많이 물어보셨어요. 1분 뒤에 다시 눌러 주세요.',
  RATE_LIMITED: '지금 많은 분이 묻고 있어요. 1분 뒤에 다시 눌러 주세요.',
};
const explain = (e) => MESSAGE[e.code] ?? 'AI 추천을 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.';

const SECURITY = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()',
};
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': status === 200 ? 'public, max-age=600' : 'no-store' },
});

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const htmlHeaders = (error) => ({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': error ? 'no-store' : 'public, max-age=300', ...SECURITY });

/** 첫 화면, 찾은 화면(/?q=), 질문 화면(/p/분야/질문)을 모두 서버에서 완성해 보낸다. fixed는 질문 화면일 때의 { key, slug }. */
async function page(request, env, url, ctx, ip, fixed) {
  const asked = fixed ? `${CATEGORIES.get(fixed.key)[0]} 추천해줘` : (url.searchParams.get('q') ?? '').slice(0, 200).trim();
  const p = parse(asked || EXAMPLE);
  const shop = p.shop ?? url.searchParams.get('shop') ?? '쿠팡';
  let pick = null, error = null;
  if (p.type !== 'again' && p.want && !p.blocked) {
    try { pick = await recommend(p.want, fixed ? fixed.slug : url.searchParams.get('s'), env, ip, ctx, fixed?.key); } catch (e) { console.error(e.message); error = explain(e); }
  }
  let html = await (await env.ASSETS.fetch(new URL('/', url.origin))).text();
  const put = (from, to) => { html = html.replace(from, () => to); };
  put('<div id="answer"></div>', `<div id="answer">${renderAnswer({ p, shop, pick, error, example: asked ? null : EXAMPLE })}</div>`);
  put('value=""', `value="${esc(asked)}"`);
  const home = !asked, key = pick?.found ? pick.key : fixed?.key;
  put('content="/og.png"', `content="${esc(url.origin)}${home || !key ? '/og.png' : `/og/${key.slice(9)}.png`}"`);
  if (home || pick?.found) put('</title>', `</title>\n<link rel="canonical" href="${esc(url.origin + (home ? '/' : pathOf(pick.key, pick.question?.slug)))}">`);
  if (asked) {
    put('<body>', '<body class="asked">');
    const { title, description } = pick?.found ? metaOf(pick) : { title: titleOf(p, pick) };
    const t = fixed ? title : titleOf(p, pick);
    put(/<title>.*?<\/title>/, `<title>${esc(t)} | 빨리사</title>`);
    put(/property="og:title" content="[^"]*"/, `property="og:title" content="${esc(t)}"`);
    if (description) {
      put(/name="description" content="[^"]*"/, `name="description" content="${esc(description)}"`);
      put(/property="og:description" content="[^"]*"/, `property="og:description" content="${esc(description)}"`);
    }
  }
  return new Response(request.method === 'HEAD' ? null : html, { headers: htmlHeaders(error) });
}

/** "이 AI만 쓰면 놓치는 상품"에 쓰는 질문. 4주 동안 매주 물은 것으로 골랐다. */
const COMMON = [
  ['food-water', 'food-water-transactional-general', '생수'], ['food-water', 'food-water-best-general', '생수'],
  ['food-coffee', 'food-coffee-best-capsule-coffee', '캡슐커피'], ['food-coffee', 'food-coffee-best-bean-coffee', '원두'], ['food-coffee', 'food-coffee-best-instant-coffee', '스틱커피'],
  ['beauty-skincare', 'beauty-skincare-best-general-4', '화장품'], ['beauty-skincare', 'skincare-products-sensitive-skin-ko', '스킨케어'],
  ['electronics-audio', 'electronics-audio-best-general-2', '이어폰'], ['electronics-audio', 'noise-cancelling-headphones-available-ko', '헤드폰'],
  ['pets-dog-food', 'budget-friendly-dog-food-brands-ko', '강아지사료'],
  ['sports-running', 'running-shoes-beginners-ko', '러닝화'], ['sports-running', 'running-shoes-offer-value-money-ko', '러닝화'],
].map(([key, slug, noun]) => ({ key: `products-${key}`, slug, noun }));

/** 저장된 답만 바로 보여 주고, 없거나 오래된 것은 뒤에서 차례로 받는다. 한 번에 6개까지. */
async function commonPicks(env, ctx) {
  const list = [], need = [];
  for (const q of COMMON) {
    const k = `pick:${q.slug}`, pick = (await read(k, env)) ?? SEED.picks[q.slug];
    if (pick) list.push({ ...q, pick });
    if ((!pick || !isFresh(pick)) && Date.now() - (tried.get(k) ?? 0) > RETRY_MS) need.push([k, q.slug]);
  }
  if (env.GENRANK_API_KEY && need.length) ctx.waitUntil((async () => {
    for (const [k, slug] of need.slice(0, 6)) {
      tried.set(k, Date.now());
      try { await fill(k, PICK_TTL, env, async () => buildPick(await loadResult(slug, env.GENRANK_API_KEY))); } catch (e) { console.error(k, e.message); }
    }
  })());
  return list;
}

async function onlyPage(request, env, url, ctx, label) {
  const shop = url.searchParams.get('shop') ?? '쿠팡', list = await commonPicks(env, ctx);
  const { title, description } = onlyMeta(label, gatherMissed(label, list));
  let html = await (await env.ASSETS.fetch(new URL('/', url.origin))).text();
  const put = (from, to) => { html = html.replace(from, () => to); };
  put('<body>', '<body class="only">');
  put(/<h1>.*?<\/h1>\s*<p>.*?<\/p>/s, `<h1>${esc(label)}만 쓰면<br>놓치는 상품</h1>
    <p>같은 질문을 되풀이해 물었을 때 ${esc(label)}${iga(label)} 한 번도 말하지 않은 상품을 모았어요. 다른 AI들은 되풀이해 말한 이름이에요. 평소에 묻는 AI를 눌러 보세요.</p>
    <nav class="ais" aria-label="평소에 묻는 AI">${Object.entries(ONLY).map(([name, slug]) => `<a href="/only/${slug}?shop=${encodeURIComponent(shop)}"${name === label ? ' aria-current="page"' : ''}>${esc(name)}</a>`).join('')}</nav>`);
  put('href="/only/gpt">내 AI가 놓친 상품', 'href="/">상품 찾기');
  put('<div id="answer"></div>', `<div id="answer">${renderOnly(label, list, shop)}</div>`);
  put(/<title>.*?<\/title>/, `<title>${esc(title)} | 빨리사</title>\n<link rel="canonical" href="${esc(url.origin)}/only/${ONLY[label]}">`);
  put(/property="og:title" content="[^"]*"/, `property="og:title" content="${esc(title)}"`);
  put(/name="description" content="[^"]*"/, `name="description" content="${esc(description)}"`);
  put(/property="og:description" content="[^"]*"/, `property="og:description" content="${esc(description)}"`);
  put('content="/og.png"', `content="${esc(url.origin)}/og/only-${ONLY[label]}.png"`);
  return new Response(request.method === 'HEAD' ? null : html, { headers: { ...htmlHeaders(), 'Cache-Control': list.length < COMMON.length ? 'no-store' : 'public, max-age=300' } });
}

/** 검색엔진에 알릴 주소: 저장해 둔 질문만 넣어 API 한도를 지킨다. */
function sitemap(origin) {
  const paths = ['/', ...Object.values(ONLY).map((x) => `/only/${x}`), ...Object.entries(SEED.questions).flatMap(([key, list]) => [pathOf(key), ...list.map((q) => pathOf(key, q.slug))])];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((x) => `<url><loc>${esc(origin + x)}</loc></url>`).join('\n')}\n</urlset>\n`;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method !== 'GET' && request.method !== 'HEAD') return json({ message: 'GET만 받습니다.' }, 405);
    const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
    if (url.pathname === '/api/pick') {
      const want = (url.searchParams.get('q') ?? '').slice(0, 100).trim();
      if (!want) return json({ message: '무엇을 찾는지 알려 주세요.' }, 400);
      if (parse(want).blocked) return json({ message: '찾을 수 없는 상품이에요.' }, 400);
      try { return json(await recommend(want, url.searchParams.get('s'), env, ip, ctx)); }
      catch (e) { console.error(e.message); return json({ message: explain(e) }, 503); }
    }
    if (url.pathname.startsWith('/api/')) return json({ message: '없는 주소입니다.' }, 404);
    if (url.pathname === '/') return page(request, env, url, ctx, ip);
    if (url.pathname === '/robots.txt') return new Response(`User-agent: *\nDisallow: /api/\nSitemap: ${url.origin}/sitemap.xml\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    if (url.pathname === '/sitemap.xml') return new Response(sitemap(url.origin), { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
    const at = url.pathname.match(/^\/p\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?$/);
    if (at && CATEGORIES.has(`products-${at[1]}`)) {
      return page(request, env, url, ctx, ip, { key: `products-${at[1]}`, slug: at[2] ?? null });
    }
    const only = Object.entries(ONLY).find(([, slug]) => url.pathname === `/only/${slug}`);
    if (only) return onlyPage(request, env, url, ctx, only[0]);
    if (/^\/(?:p|only)\//.test(url.pathname)) return Response.redirect(`${url.origin}/`, 302);
    return env.ASSETS.fetch(request);
  },
};
