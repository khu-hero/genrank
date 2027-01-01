// 주소를 받아 알맞은 화면이나 자료를 돌려준다. 화면은 pages.js, 저장과 갱신은 store.js, 진열대 계산은 shelf.js.
import { parse } from '../public/parse.js';
import { WHO } from '../public/view.js';
import SEED from '../data/seed.json' with { type: 'json' };
import { searchNames } from './genrank.js';
import { CATEGORIES } from './lexicon.js';
import { findCategory, findQuestion } from './match.js';
import { callPage, html, memoPage, noticePage } from './pages.js';
import { CORNERS, CORNER_QUESTIONS, buildShelf, hardest, pairsOf, tally } from './shelf.js';
import { LIST_TTL, allow, fill, pickOf, questionsOf, read, refreshWeek, savedPick } from './store.js';
import { trouble } from '../public/ear.js';

const unknown = new Set(); // GenRank에도 없던 말
const SLOW_MS = 4500;      // 이보다 오래 걸리면 기다리는 화면을 먼저 보여 준다

/**
 * 분류 사전에 없는 말이면 GenRank에서 브랜드·상품 이름으로 찾아 같은 종류를 알아낸다.
 * 전화번호나 메일처럼 보이는 말과 긴 문장은 보내지 않는다. GenRank에 있는 이름만 저장하고, 못 찾은 말은 저장하지 않는다.
 */
async function categoryByName(name, env, ip) {
  const flat = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  if (flat.length < 2 || name.length > 24 || name.split(' ').length > 3 || /\d{5,}|\d-\d|@/.test(name)) return null;
  const k = `name:${flat}`, have = await read(k, env);
  if (have) return have;
  if (unknown.has(flat)) return null;
  if (env.GENRANK_API_KEY) await allow(env, ip);
  const key = (await searchNames(name, env.GENRANK_API_KEY)).flat().find((c) => CATEGORIES.has(c));
  if (!key) { if (unknown.size > 500) unknown.clear(); unknown.add(flat); return null; }
  return fill(k, LIST_TTL, env, async () => ({ key, noun: CATEGORIES.get(key)[0] }));
}

/** 말한 상품에 맞는 GenRank 분야와 질문을 찾는다. */
async function questionFor(want, slug, env, ip) {
  let hit = findCategory(want), via = null;
  if (!hit) {
    const { item } = parse(want);
    hit = await categoryByName(item, env, ip);
    if (!hit) return null;
    via = item; want = want.replace(item, hit.noun);
  }
  const questions = await questionsOf(hit.key, env, ip), same = slug && questions.find((q) => q.slug === slug);
  const m = same ? { question: same, open: false, near: true, unmet: [] } : findQuestion(want, hit.noun, questions);
  return m && { ...hit, ...m, via, questions };
}

/** 빨리사 안드로이드 앱이 쓰는 응답. 모양을 바꾸지 않는다. */
async function recommend(want, slug, env, ip, ctx) {
  const m = await questionFor(want, slug, env, ip);
  if (!m) return { found: false };
  let pick;
  try { pick = await pickOf(m.question.slug, env, ip, ctx); }
  catch (e) { if (!SEED.whole[m.key]) throw e; pick = SEED.whole[m.key]; } // 질문별 답 대신 그 상품 전체 자료
  if (!pick.items.length) return { found: false };
  const { told, ...rest } = pick;
  return {
    found: true, key: m.key, via: m.via, noun: m.noun, open: m.open, near: m.near, unmet: m.unmet, asked: m.question.text, ...rest,
    others: m.questions.filter((q) => q.slug !== m.question.slug).slice(0, 8),
  };
}

const MESSAGE = {
  QUOTA_EXCEEDED: '오늘 새로 물어볼 수 있는 양을 다 썼어요. 아래 코너는 그대로 쓸 수 있어요.',
  TOO_MANY: '잠깐 사이에 많이 물어보셨어요. 1분 뒤에 다시 눌러 주세요.',
  RATE_LIMITED: '지금 많은 분이 묻고 있어요. 1분 뒤에 다시 눌러 주세요.',
  OFFLINE: 'GenRank.com과 이어지지 않아요. 아래 코너는 저장해 둔 자료로 그대로 쓸 수 있어요.',
  SLOW: 'GenRank.com의 대답이 늦어지고 있어요. 잠시 뒤 다시 눌러 주세요.',
};
const explain = (e) => MESSAGE[e.code] ?? 'AI 추천을 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.';
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': status === 200 ? 'public, max-age=600' : 'no-store' } });
const text = (body, type, age = 3600) => new Response(body, { headers: { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': `public, max-age=${age}` } });

const pathOf = (category, slug, brand) => `/p/${category}/${slug}${brand ? `/${encodeURIComponent(brand)}` : ''}`;
const withHref = (shelf, category) => shelf.map((x) => ({ ...x, href: x.slug ? pathOf(category, x.q, x.slug) : `${pathOf(category, x.q)}?say=${encodeURIComponent(x.call)}` }));
const cornerOf = (category, slug) => CORNERS.find((c) => c.slugs.includes(slug)) ?? { id: null, noun: CATEGORIES.get(`products-${category}`)[0], category, slugs: [slug] };

/** 마트 코너 전체를 저장된 자료만으로 센다. 새로 읽을 것은 뒤에서 읽는다. */
async function market(env, ctx) {
  const all = await Promise.all(CORNERS.map(async (c) => {
    const picks = (await Promise.all(c.slugs.map((s) => savedPick(s, env, ctx)))).filter(Boolean);
    return { ...c, picks, shelf: withHref(buildShelf(picks), c.category) };
  }));
  const ready = all.filter((c) => c.shelf.length);
  const worst = ready.map((c) => ({ c, p: pairsOf(c.shelf)[0] })).filter((w) => w.p).sort((a, b) => a.p.gap - b.p.gap).slice(0, 6)
    .map(({ c, p }) => ({ noun: c.noun, call: p.call, heard: p.trouble.heard, href: p.href }));
  return { corners: all.map((c) => ({ id: c.id, noun: c.noun, total: c.shelf.length, bad: c.shelf.filter((x) => x.trouble).length })), tally: tally(ready), worst };
}

/** 오래 걸리면 null. 읽던 일은 뒤에서 끝까지 한다. */
async function within(work, ctx) {
  ctx.waitUntil(work.catch(() => {}));
  return Promise.race([work, new Promise((r) => { setTimeout(r, SLOW_MS, null); })]);
}

/** 코너나 질문 하나의 전화 화면. brand는 부를 이름의 GenRank 주소, said는 직접 적은 이름. */
async function call(ask, { corner, slug = null, brand = null, kind }) {
  const { env, ctx, ip, url, head } = ask, origin = url.origin;
  const base = kind === 'home' ? '/' : slug ? pathOf(corner.category, slug) : `/corner/${corner.id}`;
  const said = (url.searchParams.get('say') ?? '').replace(/[<>"]/g, '').trim().slice(0, 24);
  const shops = await market(env, ctx);
  let picks;
  try {
    // 이 화면에 꼭 있어야 하는 답은 없으면 지금 읽고, 같은 코너의 다른 질문은 저장된 것만 쓴다.
    const need = slug ?? corner.slugs[0];
    picks = await within(Promise.all(corner.slugs.map((s) => (s === need ? pickOf(s, env, ip, ctx) : savedPick(s, env, ctx)))), ctx);
  } catch (e) {
    console.error(e.message);
    return html(noticePage({ origin, path: base, title: '진열대를 아직 못 채웠어요', text: explain(e), corners: shops.corners, noun: corner.noun }), { status: 503, keep: false, head });
  }
  if (!picks) return html(noticePage({ origin, path: base, title: `${corner.noun} 코너로 가는 중이에요`, text: 'AI들이 추천한 이름을 처음 받아 오고 있어요. 몇 초 뒤에 저절로 열려요.', corners: shops.corners, wait: 4 }), { keep: false, head });
  picks = picks.filter(Boolean);
  const shelf = withHref(buildShelf(picks), corner.category), listed = slug ? shelf.filter((x) => x.questions.includes(slug)) : shelf;
  if (!listed.length) return html(noticePage({ origin, path: base, title: '여기는 부를 이름이 없어요', text: '이번 주 AI 답에 상품 이름이 나오지 않은 질문이에요. 다른 코너를 골라 주세요.', corners: shops.corners }), { keep: false, head });
  let item = brand ? listed.find((x) => x.slug === brand) : hardest(listed);
  if (brand && !item) return Response.redirect(origin + base, 302);
  if (said) {
    item = shelf.find((x) => x.call === said) ?? { name: said, call: said, slug: null, times: 0, ais: [], why: null, q: corner.slugs[0], href: `${base}?say=${encodeURIComponent(said)}` };
    if (!shelf.includes(item)) { item.trouble = trouble(item, shelf); shelf.push(item); }
  }
  const data = {
    questions: picks.map((p) => p.question).filter((q) => !slug || q.slug === slug || item.questions?.includes(q.slug)),
    asks: picks.reduce((n, p) => n + p.ais.reduce((a, x) => a + x.tries, 0), 0), ais: Math.max(...picks.map((p) => p.ais.length)),
    from: picks.map((p) => p.from).sort()[0], to: picks.map((p) => p.to).sort().at(-1),
  };
  const list = (await read(`list:products-${corner.category}`, env)) ?? SEED.questions[`products-${corner.category}`] ?? [];
  return html(callPage({
    origin, base, slug, corner, item, shelf, listed, data, said, kind: brand || said ? 'name' : kind, path: brand ? pathOf(corner.category, slug, brand) : base, ...shops,
    others: kind === 'home' ? [] : list.filter((q) => q.slug !== slug).slice(0, 8).map((q) => ({ text: q.text, href: pathOf(corner.category, q.slug) })),
  }), { head });
}

/** /memo?i=질문.브랜드&i=…&to=엄마. 저장된 자료에서 이름을 찾고, 없으면 적힌 이름을 그대로 쓴다. */
async function memo({ env, ctx, url, head }) {
  const who = WHO.includes(url.searchParams.get('to')) ? url.searchParams.get('to') : WHO[0], items = [];
  for (const i of url.searchParams.getAll('i').slice(0, 20)) {
    const [, slug, brand] = i.match(/^([a-z0-9-]{1,80})\.(.{1,60})$/) ?? [];
    const corner = slug && CORNERS.find((c) => c.slugs.includes(slug));
    const picks = slug ? (await Promise.all((corner?.slugs ?? [slug]).map((s) => savedPick(s, env, ctx)))).filter(Boolean) : [];
    if (!picks.length) continue;
    const shelf = buildShelf(picks), known = shelf.find((x) => x.slug === brand || x.call === brand);
    if (!known && !/^[가-힣A-Za-z0-9 .]{1,24}$/.test(brand)) continue;
    const item = known ?? { call: brand, name: brand, times: 0 };
    items.push({ ...item, trouble: trouble(item, known ? shelf : [...shelf, item]), noun: corner?.noun ?? '' });
  }
  return html(memoPage({ origin: url.origin, path: url.pathname + url.search, items, who, corners: CORNERS }), { keep: items.length > 0, head });
}

const ics = (origin) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//RapidSa//KO', 'BEGIN:VEVENT', 'UID:jangbogi@rapidsa', 'DTSTAMP:20270101T000000Z', 'DTSTART;TZID=Asia/Seoul:20270102T100000', 'DTEND;TZID=Asia/Seoul:20270102T101500', 'RRULE:FREQ=WEEKLY;BYDAY=SA', 'SUMMARY:부모님 장보기 전화', `DESCRIPTION:사 오실 이름을 미리 불러 보기 ${origin}/`, `URL:${origin}/`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:부모님 장보기 전화', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');

/** 검색엔진에 알릴 주소: 첫 화면, 코너, 질문, 코너에 있는 이름. 저장된 것만 넣어 API 한도를 지킨다. */
async function sitemap(origin, env, ctx) {
  const shelves = await Promise.all(CORNERS.map(async (c) => withHref(buildShelf((await Promise.all(c.slugs.map((s) => savedPick(s, env, ctx)))).filter(Boolean)), c.category)));
  const paths = new Set(['/', ...CORNERS.map((c) => `/corner/${c.id}`), ...CORNERS.flatMap((c) => c.slugs.map((s) => pathOf(c.category, s))),
    ...Object.entries(SEED.questions).flatMap(([key, list]) => list.map((q) => pathOf(key.slice(9), q.slug))), ...shelves.flat().filter((x) => x.slug).map((x) => x.href)]);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...paths].map((x) => `<url><loc>${origin}${x.replace(/&/g, '&amp;')}</loc></url>`).join('\n')}\n</urlset>\n`;
}

async function route(ask) {
  const { env, ctx, ip, url, head } = ask, path = url.pathname, go = (to) => Response.redirect(url.origin + to, 302);
  if (path === '/') {
    const q = (url.searchParams.get('q') ?? '').slice(0, 100).trim();
    if (!q) return call(ask, { corner: CORNERS[0], kind: 'home' });
    const miss = (title, t, status = 200) => html(noticePage({ origin: url.origin, path: '/', title, text: t, corners: CORNERS }), { status, keep: false, head });
    if (parse(q).blocked) return miss('찾을 수 없는 상품이에요', '다른 상품을 적어 주세요.', 400);
    try {
      const want = parse(q).want || q, near = CORNERS.find((c) => c.noun === want.replace(/\s/g, ''));
      if (near) return go(`/corner/${near.id}`);
      const m = await questionFor(want, null, env, ip);
      return m ? go(pathOf(m.key.slice(9), m.question.slug)) : miss('그 코너는 아직 없어요', 'AI들에게 물은 기록이 없는 상품이에요. 아래 코너에서 골라 주세요.');
    } catch (e) { console.error(e.message); return miss('지금은 찾지 못했어요', explain(e), 503); }
  }
  if (path === '/memo') return memo(ask);
  if (path === '/jangbogi.ics') return text(ics(url.origin), 'text/calendar');
  if (path === '/robots.txt') return text(`User-agent: *\nDisallow: /api/\nSitemap: ${url.origin}/sitemap.xml\n`, 'text/plain');
  if (path === '/sitemap.xml') return text(await sitemap(url.origin, env, ctx), 'application/xml');
  const c = path.match(/^\/corner\/([a-z-]+)$/);
  if (c) { const corner = CORNERS.find((x) => x.id === c[1]); return corner ? call(ask, { corner, kind: 'corner' }) : go('/'); }
  const p = path.match(/^\/p\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?(?:\/([^/]{1,80}))?$/);
  if (p && CATEGORIES.has(`products-${p[1]}`)) {
    if (p[2]) return call(ask, { corner: cornerOf(p[1], p[2]), slug: p[2], brand: p[3] ? decodeURIComponent(p[3]) : null, kind: 'question' });
    const corner = CORNERS.find((x) => x.category === p[1]);
    if (corner) return go(`/corner/${corner.id}`);
    try { const [q] = await questionsOf(`products-${p[1]}`, env, ip); return go(q ? pathOf(p[1], q.slug) : '/'); } catch { return go('/'); }
  }
  if (/^\/(?:p|only|corner)\//.test(path)) return go('/');
  return env.ASSETS.fetch(ask.request);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), ip = request.headers.get('CF-Connecting-IP') ?? 'local';
    if (request.method !== 'GET' && request.method !== 'HEAD') return json({ message: 'GET만 받습니다.' }, 405);
    if (url.pathname === '/api/pick') {
      const want = (url.searchParams.get('q') ?? '').slice(0, 100).trim();
      if (!want) return json({ message: '무엇을 찾는지 알려 주세요.' }, 400);
      if (parse(want).blocked) return json({ message: '찾을 수 없는 상품이에요.' }, 400);
      try { return json(await recommend(want, url.searchParams.get('s'), env, ip, ctx)); }
      catch (e) { console.error(e.message); return json({ message: explain(e) }, 503); }
    }
    if (url.pathname.startsWith('/api/')) return json({ message: '없는 주소입니다.' }, 404);
    return route({ request, env, ctx, ip, url, head: request.method === 'HEAD' });
  },
  /** 매주 새 측정이 나오는 일요일 밤과 월요일에 모든 코너를 새로 읽는다. 시각은 wrangler.jsonc의 crons. */
  async scheduled(event, env, ctx) {
    ctx.waitUntil(refreshWeek(CORNER_QUESTIONS, env).then((n) => console.log(`새로 읽은 질문 ${n}개`)));
  },
};
