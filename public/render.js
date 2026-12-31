// 서버의 첫 화면과 브라우저가 같은 함수로 화면을 만든다.
import { SHOPS, directQuery, searchUrl, shopQuery } from './parse.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const sum = (n) => n.reduce((a, b) => a + b, 0);
const shopName = (shop) => (shop === '웹검색' ? '웹' : shop);
const clean = (shop) => (SHOPS.includes(shop) ? shop : '쿠팡');
const go = (shop, query, label, item, cls = 'go') =>
  `<a class="${cls}" href="${esc(searchUrl(shop, query))}" target="_blank" rel="noopener" data-item="${esc(item)}" data-query="${esc(query)}" data-shop="${esc(shop)}">${esc(label)}</a>`;
/** 질문마다 따로 열리는 주소: /p/food-water/food-water-best-general */
export const pathOf = (key, slug) => `/p/${encodeURIComponent(key.replace(/^products-/, ''))}${slug ? `/${encodeURIComponent(slug)}` : ''}`;
const link = (q, shop, label, key, slug) => `<a class="ask" href="${pathOf(key, slug)}?shop=${encodeURIComponent(shop)}" data-q="${esc(q)}" data-s="${esc(slug)}">${esc(label)}</a>`;
/** 자료가 나온 GenRank.com 페이지 */
const origin = (kind, id) => `https://www.genrank.com/ko-kr/${kind}/${encodeURIComponent(id)}`;
const out = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`;
const day = (w) => { const [, m, d] = w.split('-'); return `${+m}월 ${+d}일`; };

/** 받침이 있으면 을, 없으면 를 */
const closed = (s) => { const c = s.charCodeAt(s.length - 1); return c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 > 0 : /[013678LMNR]$/.test(s); };
const eul = (s) => (closed(s) ? '을' : '를');
const eun = (s) => (closed(s) ? '은' : '는');
export const iga = (s) => (closed(s) ? '이' : '가');

/** 질문 주소의 제목과 설명. 그 질문의 답에서 만든다. */
export function metaOf(pick) {
  const names = pick.items.slice(0, 3).map((x) => x.name).join(', ');
  return {
    title: `${pick.question?.text ?? `${pick.noun} 추천`} AI ${pick.ais.length}곳의 답`,
    description: `AI ${pick.ais.length}곳이 많이 말한 이름은 ${names}. ${day(pick.from)} 주부터 ${day(pick.to)} 주까지 물은 기록이며, 고른 상품은 쇼핑몰에서 바로 찾을 수 있어요. 출처: GenRank.com`,
  };
}

export function titleOf(p, pick) {
  if (pick?.found && p.type !== 'search') return `${pick.via ? pick.noun : p.want || pick.noun}, 가장 많은 AI가 말한 이름은 ${pick.items[0].name}`;
  return p.want ? `${p.want} 찾기` : '말하면 바로 찾아 주는 빨리사';
}

/** 소리로 읽어 줄 말 */
export function speech(pick) {
  const [a, ...rest] = pick.items;
  const n = a.n.filter(Boolean).length;
  return `AI ${pick.ais.length}곳에 물었더니 ${n === pick.ais.length ? '모두' : `${n}곳이`} ${a.name}${eul(a.name)} 말했어요.${a.why[0] ? ` ${a.why[0].s}` : ''}${rest.length ? ` 그다음은 ${rest.slice(0, 2).map((x) => x.name).join(', ')}입니다.` : ''}`;
}

const SHORT = { '구글 AI': '구글', '네이버 브리핑': '브리핑', '네이버 AI탭': 'AI탭' };
/** 물어본 횟수 가운데 말한 횟수만큼 채운 막대 */
const meter = (n, tries) => `<svg class="meter" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect width="${tries ? Math.round((n / tries) * 100) : 0}" height="10"/></svg>`;
const spoken = (x, a, i) => `<span class="sr">${x.n[i] ? ` ${a.tries}번 중 ${x.n[i]}번 말함` : ' 말하지 않음'}</span>`;
/** AI 이름 → /only/ 뒤에 붙는 주소 */
export const ONLY = { GPT: 'gpt', Claude: 'claude', Gemini: 'gemini', '구글 AI': 'google-ai', '네이버 브리핑': 'naver-briefing', '네이버 AI탭': 'naver-ai-tab' };
const quote = (x, pick) => x.why.slice(0, 1).map((w) => `<blockquote><p>${esc(w.s)}</p><cite>${esc(pick.ais[w.a].label)}의 답변에서</cite></blockquote>`).join('');
function count(x, pick) {
  const said = x.n.filter(Boolean).length, all = pick.ais.length;
  return `<p class="count"><b>AI ${all}곳 ${said === all ? '모두' : `중 ${said}곳`}</b> <span>${sum(pick.ais.map((a) => a.tries))}번 물어 ${sum(x.n)}번 나옴</span></p>`;
}
const find = (x, pick, p, shop) => go(shop, shopQuery(x.name, pick.noun, p), `${shopName(shop)}에서 찾기`, x.name);

/** 이름을 누르면 GenRank.com의 그 브랜드 페이지로 간다. */
const named = (x) => (x.slug ? `<a class="name" href="${origin('e', x.slug)}" target="_blank" rel="noopener">${esc(x.name)}</a>` : esc(x.name));

/** 가장 많은 AI가 말한 이름 하나는 크게, AI마다 몇 번 말했는지까지 */
function lead(x, pick, p, shop) {
  const spec = [p.spec, p.count].filter(Boolean).join(' ');
  return `<article class="top">
<div><p class="tag">가장 많은 AI가 말한 이름</p><h3>${named(x)}</h3>${quote(x, pick)}
${find(x, pick, p, shop)}${spec ? `<p class="spec">${esc(spec)} 조건까지 넣어서 찾아요.</p>` : ''}</div>
<div class="poll">${count(x, pick)}<ul>${pick.ais.map((a, i) => `<li${x.n[i] ? '' : ' class="no"'}><span>${esc(a.label)}</span>${meter(x.n[i], a.tries)}<b aria-hidden="true">${x.n[i]}/${a.tries}</b>${spoken(x, a, i)}</li>`).join('')}</ul></div>
</article>`;
}

/**
 * AI 한 곳에만 물었을 때 먼저 보는 이름과 놓치는 이름.
 * 놓친 이름: 그 AI는 한 번도 말하지 않았는데 다른 AI 두 곳 이상이 말했고, 그중 한 곳은 물을 때마다 절반 넘게 말한 이름.
 * "페가수스42"를 말했는데 "페가수스 시리즈"를 놓쳤다고 하지 않도록, 그 AI가 말한 이름과 겹치는 이름은 뺀다.
 */
const core = (s) => s.toLowerCase().replace(/시리즈|[^\p{L}\p{N}]+/gu, '');
const alike = (a, b) => { const x = core(a), y = core(b); return Boolean(x && y) && (x.includes(y) || y.includes(x)); };
export function onlyAsked(pick, i) {
  const { items, ais } = pick;
  const first = items.filter((x) => x.n[i] > 0).sort((a, b) => b.n[i] - a.n[i])[0] ?? null; // 같으면 말한 AI가 많은 순서 그대로
  const said = items.filter((x) => x.n[i]);
  const missed = items.filter((x) => !x.n[i] && !said.some((y) => alike(x.name, y.name)) && x.n.filter(Boolean).length > 1 && x.n.some((n, a) => n > ais[a].tries / 2)).sort((a, b) => sum(b.n) - sum(a.n))[0] ?? null;
  const by = missed ? missed.n.indexOf(Math.max(...missed.n)) : -1;
  return { first, missed, by };
}
/** 질문을 세 번 넘게 되풀이한 자료에서만 보여 준다. 한두 번 물은 답으로는 "말하지 않는다"고 할 수 없다. */
function mine(pick, p, shop) {
  if (Math.min(...pick.ais.map((a) => a.tries)) < 3) return '';
  const all = pick.ais.map((_, i) => onlyAsked(pick, i));
  if (!all.some((x) => x.missed)) return '';
  const start = all.reduce((best, x, i) => (sum(x.missed?.n ?? []) > sum(all[best].missed?.n ?? []) ? i : best), 0);
  const say = (x, a) => {
    if (!x.first) return `<p><b>${esc(a.label)}</b>${eun(a.label)} 위에 나온 이름을 하나도 말하지 않았어요.</p>`;
    const saw = `<p><b>${esc(a.label)}</b>에게만 물었다면 <b>${esc(x.first.name)}</b>부터 봤을 거예요.</p>`;
    const all = ONLY[a.label] ? `<p class="toonly"><a href="/only/${ONLY[a.label]}?shop=${encodeURIComponent(shop)}">${esc(a.label)}만 쓰면 놓치는 상품 모두 보기</a></p>` : '';
    if (!x.missed) return `${saw}<p>여기 나온 이름 가운데 다른 AI들이 되풀이해 말한 이름은 놓치지 않았어요.</p>${all}`;
    const w = pick.ais[x.by];
    return `${saw}<p>대신 <b>${esc(x.missed.name)}</b>${eun(x.missed.name)} 놓쳤을 거예요. ${esc(a.label)}${eun(a.label)} ${a.tries}번 물어도 말하지 않았는데, ${esc(w.label)}${eun(w.label)} ${w.tries}번 중 ${x.missed.n[x.by]}번 말했어요.</p>${go(shop, shopQuery(x.missed.name, pick.noun, p), `${x.missed.name} 찾아보기`, x.missed.name)}${all}`;
  };
  return `<section class="mine"><h3>늘 묻는 AI가 놓친 이름</h3><p>평소에 어디에 물어보세요?</p>
<div class="who" role="group" aria-label="평소에 묻는 AI">${pick.ais.map((a, i) => `<button type="button" data-who="${i}" aria-pressed="${i === start}">${esc(a.label)}</button>`).join('')}</div>
<div aria-live="polite">${all.map((x, i) => `<div data-ai="${i}"${i === start ? '' : ' hidden'}>${say(x, pick.ais[i])}</div>`).join('')}</div></section>`;
}

const cells = (x, pick) => `<ul class="cells">${pick.ais.map((a, i) => `<li${x.n[i] ? ' class="on"' : ''}>${meter(x.n[i], a.tries)}${esc(SHORT[a.label] ?? a.label)}${spoken(x, a, i)}</li>`).join('')}</ul>`;
const row = (x, pick, p, shop) => `<li><div><h3>${named(x)}</h3>${quote(x, pick)}</div>
<div>${count(x, pick)}${cells(x, pick)}</div>
${find(x, pick, p, shop)}</li>`;

function renderPick(p, shop, pick) {
  const what = pick.via ? pick.noun : p.want || pick.noun;
  const [first, ...rest] = pick.items, more = rest.slice(4);
  const note = [];
  if (!pick.question && !pick.open) note.push(`이 조건에 딱 맞춘 답은 지금 불러올 수 없어서, ${pick.noun} 관련 질문 전체에서 많이 나온 이름을 보여 드려요.`);
  else if (!pick.near && pick.unmet.length) note.push(`‘${pick.unmet.join(', ')}’에 맞춘 질문은 아직 없어서, 가장 가까운 질문의 답을 보여 드려요.`);
  if (pick.items[0].n.filter(Boolean).length <= pick.ais.length / 2) note.push('이 질문은 AI마다 답이 많이 갈렸어요. 아래 이름들은 참고만 하세요.');
  if (pick.via) note.unshift(`GenRank에서 ‘${pick.via}’ 이름을 찾아, 같은 종류인 ${pick.noun} 추천을 보여 드려요.`);
  if (p.cheap) note.push(`싼 순서가 아니에요. ${/가성비|저렴|합리|싼/.test(pick.question?.text ?? '') ? 'AI들이 가성비가 좋다고 말한 상품이고, ' : ''}실제 가격은 ${shopName(shop)}에서 확인해 주세요.`);
  if (p.priced) note.push(`가격 조건은 ${shopName(shop)} 화면에서 골라 주세요. 빨리사는 가격을 비교하지 않아요.`);
  const rows = (list) => `<ol class="list">${list.map((x) => row(x, pick, p, shop)).join('')}</ol>`;
  return `<div class="head"><div><h2 tabindex="-1">${esc(what)}, AI들은 이걸 추천해요</h2>
<p class="said">${pick.question ? `AI에게 물은 말 <q>${esc(pick.question.text)}</q>` : `${esc(pick.noun)} 관련 질문 전체`}</p>
<p class="from">출처: ${out(pick.question ? origin('q', pick.question.slug) : origin('c', pick.key), 'GenRank.com')} ${pick.question ? '이 질문' : pick.noun}의 답, 측정 주 ${day(pick.from)}부터 ${day(pick.to)}까지</p></div>
<button type="button" class="say" data-say="${esc(speech(pick))}" hidden>소리로 듣기</button></div>
${note.map((n) => `<p class="note">${esc(n)}</p>`).join('')}
${lead(first, pick, p, shop)}
${mine(pick, p, shop)}
${rest.length ? rows(rest.slice(0, 4)) : ''}
${more.length ? `<details class="more"><summary>다른 이름 ${more.length}개 더 보기</summary>${rows(more)}</details>` : ''}
${pick.others?.length ? `<section class="others"><h3>이렇게 물어볼 수도 있어요</h3><div>${pick.others.map((q) => link(`${pick.noun} 추천해줘`, shop, q.text, pick.key, q.slug)).join('')}</div></section>` : ''}
<p class="source">데이터 출처: GenRank.com. ${out(origin('c', pick.key ?? 'products'), `${pick.noun}${closed(pick.noun) ? '이' : '가'} 들어 있는 분야 보기`)}. ${day(pick.from)} 주부터 ${day(pick.to)} 주까지 4주 동안 AI ${pick.ais.length}곳에 같은 질문을 되풀이해 물은 기록이에요. 말한 AI가 많은 순서로 보여 드리며, 품질이나 가격 순위가 아니에요.</p>`;
}

function renderDirect(p, shop, extra = '') {
  const query = directQuery(p);
  return `<h2 tabindex="-1">${esc(shopName(shop))}에서 바로 찾을게요</h2>${extra}
<div class="direct">
<h3>${esc(query)}</h3>
${go(shop, query, `${shopName(shop)} 열기`, p.want)}
</div>`;
}

export function renderAnswer({ p, shop, pick, error, example }) {
  shop = clean(shop);
  if (p.blocked) return `<h2 tabindex="-1">찾을 수 없는 상품이에요</h2><p class="note">빨리사는 ‘${esc(p.blocked)}’ 같은 금지 품목을 검색하지 않아요.</p>`;
  if (!p.want) return '<h2 tabindex="-1">무엇을 찾을까요?</h2><p class="note">상품 이름을 넣어서 다시 말해 주세요. 예: 고소한 원두 추천해줘</p>';
  if (p.type === 'compare') {
    const why = '<p class="note">빨리사는 쇼핑몰끼리 가격을 비교하지 않아요. 대신 AI들의 추천을 보여 드려요.</p>';
    return pick?.found ? `${why}${renderPick(p, shop, pick)}` : renderDirect(p, shop, `${why}${error ? `<p class="note">${esc(error)}</p>` : ''}`);
  }
  if (p.type === 'pick') {
    if (pick?.found) return `${example ? `<p class="example">예시: “${esc(example)}”</p>` : ''}${renderPick(p, shop, pick)}`;
    return renderDirect(p, shop, `<p class="note">${esc(error ?? `‘${p.want}’${eul(p.want)} AI에게 물어본 자료가 아직 없어요. 쇼핑몰에서 바로 찾아 드릴게요.`)}</p>`);
  }
  return `${renderDirect(p, shop)}${pick?.found ? `<section class="also">${renderPick(p, shop, pick)}</section>` : error ? `<p class="or">${esc(error)}</p>` : ''}`;
}

/**
 * 한 AI가 놓친 상품을 여러 질문에서 모은다. list는 [{ key, noun, pick }].
 * 네 번 가까이 되풀이해 물은 질문만 쓴다.
 */
export function gatherMissed(label, list) {
  const rows = [], none = [];
  for (const { key, noun, pick } of list) {
    const i = pick.ais.findIndex((a) => a.label === label);
    if (i < 0 || !pick.question || Math.min(...pick.ais.map((a) => a.tries)) < 3) continue;
    const { first, missed, by } = onlyAsked(pick, i);
    if (missed) rows.push({ key, noun, pick, first, missed, by }); else none.push({ key, noun, pick });
  }
  rows.sort((a, b) => sum(b.missed.n) - sum(a.missed.n));
  return { rows, none, total: rows.length + none.length };
}

export function renderOnly(label, list, shop) {
  shop = clean(shop);
  const { rows, none, total } = gatherMissed(label, list);
  if (!total) return '<h2 tabindex="-1">자료를 모으고 있어요</h2><p class="note">잠시 뒤 다시 열어 주세요.</p>';
  const weeks = list.map((x) => x.pick), from = weeks.map((x) => x.from).sort()[0], to = weeks.map((x) => x.to).sort().at(-1);
  const ask = ({ key, pick }) => `<a class="asked-as" href="${pathOf(key, pick.question.slug)}?shop=${encodeURIComponent(shop)}">${esc(pick.question.text)}</a>`;
  const item = (r) => {
    const p = { spec: '', count: '' }, w = r.pick.ais[r.by];
    return `<li><div>${ask(r)}<h3>${named(r.missed)}</h3>
<p>${esc(w.label)}${eun(w.label)} ${w.tries}번 중 ${r.missed.n[r.by]}번 말했어요.${r.first ? ` ${esc(label)}${eun(label)} 대신 <b>${esc(r.first.name)}</b>${eul(r.first.name)} 말했어요.` : ''}</p>
<p class="from">출처: ${out(origin('q', r.pick.question.slug), 'GenRank.com')}</p></div>
<div>${cells(r.missed, r.pick)}</div>
${go(shop, shopQuery(r.missed.name, r.noun, p), `${shopName(shop)}에서 찾기`, r.missed.name)}</li>`;
  };
  return `<div class="head"><div><h2 tabindex="-1">질문 ${total}개 가운데 ${rows.length}개에서 놓쳤어요</h2>
<p class="from">출처: GenRank.com, 측정 주 ${day(from)}부터 ${day(to)}까지. 막대는 물어본 횟수 가운데 그 이름을 말한 횟수예요.</p></div></div>
<ol class="list only-list">${rows.map(item).join('')}</ol>
${none.length ? `<section class="none"><h3>놓친 상품이 없는 질문</h3><div>${none.map(ask).join('')}</div></section>` : ''}
<p class="source">놓친 상품은 ${esc(label)}${iga(label)} 한 번도 말하지 않았고, 다른 AI 두 곳 이상이 말했으며, 그중 한 곳은 물을 때마다 절반 넘게 말한 이름이에요. ${esc(label)}${iga(label)} 말한 상품과 이름이 겹치면 뺐어요. 많이 말했다고 더 좋거나 싼 상품은 아니에요.</p>`;
}

export const onlyMeta = (label, { rows, total }) => ({
  title: `${label}만 쓰면 놓치는 상품`,
  description: `${label}에게 되풀이해 물어도 말하지 않았지만 다른 AI들은 말한 상품. 질문 ${total}개 가운데 ${rows.length}개에서 놓쳤어요${rows.length ? `: ${rows.slice(0, 3).map((r) => r.missed.name).join(', ')}` : ''}. 출처: GenRank.com`,
});
