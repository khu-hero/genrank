// 화면 조각. 서버가 첫 HTML을 만들 때와 브라우저가 이름이나 장소를 바꿀 때 같은 함수를 쓴다.
import { PLACES, callSign, eul, gwa, iyo, sounds, spoken, trouble } from './ear.js';
import { SHOPS, searchUrl } from './parse.js';

export const WHO = ['엄마', '아빠', '할머니', '할아버지'];
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const day = (w) => { const [, m, d] = w.split('-'); return `${+m}월 ${+d}일`; };
const iga = (w) => (iyo(w) === '이요' ? '이' : '가');
/** 자료가 나온 GenRank.com 페이지. kind: q 질문, e 브랜드, c 분야 */
export const source = (kind, id) => `https://www.genrank.com/ko-kr/${kind}/${encodeURIComponent(id)}`;
export const out = (url, label, cls = '') => `<a${cls && ` class="${cls}"`} href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`;
export const memoPath = (items, who) => `/memo?${[...items.map((x) => `i=${encodeURIComponent(`${x.q}.${x.slug ?? x.call}`)}`), `to=${encodeURIComponent(who)}`].join('&')}`;

/** 이름 하나를 불렀을 때 생기는 일을 말로 푼다. heard는 받아쓰기 기능이 실제로 들은 것이 있을 때만 준다. */
export function story(item, shelf, place = 'mart', who = '엄마', heard = undefined) {
  const t = heard === undefined ? trouble(item, shelf, place) : heard.call === item.call ? null : { kind: 'sound', heard: heard.call, gap: null };
  const c = item.call, s = spoken(c), where = PLACES[place][0], sign = callSign(c, t);
  const common = { t, sign, where, place, who };
  if (!t) return { ...common, h1: `<b>${esc(c)},</b> 한 번에 통하는 이름`, title: `${c}, 전화로 불러도 한 번에 통하는 이름이에요`, hand: c, reply: `${c}? 그래, 여기 있다.`, head: `${who}${iga(who)} ${esc(c)}${eul(s)} 잘 담으셨어요`, why: `${where}에서 불러도 같은 코너에 헷갈릴 이름이 없어요. 소리는 [${sounds(c)}]로 나요.` };
  if (t.kind === 'long') {
    const part = sign.at || c;
    return { ...common, h1: `<b>${esc(part)},</b> 그다음이 뭐라고?`, title: `${c}, 전화로는 두 번에 나눠 불러야 해요`, hand: `${part} …?`, reply: `${part}, 그다음은 뭐라고? 너무 길다.`, head: `${who}${iga(who)} 이름을 끝까지 못 적으셨어요`, why: `소리로 ${t.size}글자예요. ${where}에서는 ${PLACES[place][2]}글자가 넘는 이름을 한 번에 적기 어려운 것으로 봐요.` };
  }
  const h = t.heard;
  if (t.kind === 'front') return { ...common, h1: `<b>${esc(c)}${iyo(s)},</b> <s>${esc(h)}</s> 말고!`, title: `${c}${iyo(s)}, ${h} 말고! 전화로는 앞말만 들려요`, hand: h, reply: `${h}? 그래, 담았다.`, head: `${who}${iga(who)} ${esc(h)}${eul(spoken(h))} 담으셨어요`, why: `앞말이 같아서 ${c.startsWith(h) ? `[${sounds(h)}]까지만` : '앞말만'} 듣고 더 익숙한 것을 집기 쉬워요.` };
  return { ...common, h1: `<b>${esc(c)}${iyo(s)},</b> <s>${esc(h)}</s> 말고!`, title: `${c}${iyo(s)}, ${h} 말고! 전화로는 똑같이 들려요`, hand: h, reply: `${h}? 그래, 담았다.`, head: `${who}${iga(who)} ${esc(h)}${eul(spoken(h))} 담으셨어요`, why: `소리로 읽으면 [${sounds(c)}]${gwa(s)} [${sounds(h)}]. 전화가 높은 소리를 잘라 내서 둘이 더 비슷해져요.` };
}

/** 이름이 길면 제목 글자를 줄인다. */
export const sizeOf = (s) => { const n = s.h1.replace(/<[^>]+>/g, '').length; return n > 26 ? 'long' : n > 17 ? 'mid' : ''; };

export const memo = (s, who) => `<p class="lab">${esc(who)}의 메모</p><p class="hand" id="hand">${esc(s.hand)}</p>`;

/** 소리를 글자로 크게 적고, 둘이 갈리는 글자에는 빨간 동그라미를, 못 들은 글자에는 흐린 색을 입힌다. */
const marked = (text, from, to, cls) => `${esc(text.slice(0, from))}${to > from ? `<b class="${cls}">${esc(text.slice(from, to))}</b>` : ''}${esc(text.slice(to))}`;
function ears(item, s) {
  const mine = sounds(item.call), t = s.t, label = `${s.who}${iga(s.who)} 들은 소리`;
  if (!t) return '';
  const theirs = t.heard ? sounds(t.heard) : mine.slice(0, PLACES[s.place][2]);
  if (mine.length > 14 || theirs.length > 14) return '';
  let a = 0, z = 0; // 앞뒤로 같은 글자 수
  while (a < theirs.length && mine[a] === theirs[a]) a++;
  while (z < Math.min(mine.length, theirs.length) - a && mine.at(-1 - z) === theirs.at(-1 - z)) z++;
  const lost = t.kind !== 'sound' && theirs.length === a; // 앞말까지만 들린 이름
  return `<dl class="ears"><div><dt>내가 부른 소리</dt><dd>${marked(mine, a, lost ? mine.length : mine.length - z, lost ? 'gone' : 'diff')}</dd></div><div><dt>${esc(label)}</dt><dd>${marked(theirs, a, theirs.length - z, 'diff')}</dd></div></dl>`;
}
export const verdict = (s, item) => `<h2>${s.head}</h2>${item ? ears(item, s) : ''}<p>${esc(s.why)}</p>`;

/** 고쳐 부르는 말과 그다음 할 일 */
export function fix(item, s, who, shop = '쿠팡', noun = '') {
  const word = item.call.includes(noun) || !noun ? item.name : `${item.name} ${noun}`;
  return `<h2>${s.t ? '이렇게 부르면 통해요' : '이대로 부르셔도 돼요'}</h2>
<p class="line" id="line">${esc(s.sign.line)}</p>
${s.sign.say && /의 /.test(s.sign.say) ? '<p class="note">‘지게의 지읒’처럼 부르는 말은 무전에서 글자를 잘못 듣지 않게 정해 둔 국문통화표예요.</p>' : ''}
<div class="acts"><button type="button" class="again js" id="again">이 말로 다시 부르기</button>
<a class="send" id="send" href="${esc(memoPath([item], who))}">${esc(who)}에게 쪽지 보내기</a>
<button type="button" class="send js" id="keep">목록에 담기</button></div>
<p class="order">직접 주문해 드린다면 <select id="shop" aria-label="쇼핑몰">${SHOPS.filter((x) => x !== '웹검색').map((x) => `<option${x === shop ? ' selected' : ''}>${x}</option>`).join('')}</select> <a id="buy" data-word="${esc(word)}" href="${esc(searchUrl(shop, word))}" target="_blank" rel="noopener">${esc(item.call)} 찾기</a></p>`;
}

/** 횟수를 누르면 그 기록이 있는 GenRank.com 페이지가 열린다. 브랜드 페이지가 없는 이름은 그 이름이 나온 질문으로 간다. */
const count = (x) => `<a class="cnt" href="${esc(x.slug ? source('e', x.slug) : source('q', x.q))}" target="_blank" rel="noopener" aria-label="${esc(x.call)}, AI가 ${x.times}번 추천. GenRank.com에서 보기"><b>${x.times}</b>번 추천</a>`;
const pickLink = (x, now) => `<a class="pick" href="${esc(x.href)}" data-call="${esc(x.call)}"${x.call === now ? ' aria-current="true"' : ''}>${esc(x.call)}</a>`;
/** 진열대. 전화로 안 통하는 이름을 먼저, 크게 놓고 잘 통하는 이름은 아래에 모은다. */
export function tags(listed, shelf, place, now) {
  const all = listed.map((x) => ({ x, t: trouble(x, shelf, place) })), bad = all.filter((a) => a.t), fine = all.filter((a) => !a.t);
  const heard = (t) => (t.heard ? `<span class="hears">수화기에서는 <em>${esc(t.heard)}</em></span>` : `<span class="hears">${t.size}글자라 한 번에 못 적어요</span>`);
  return `${bad.length ? `<h3 class="rail">한 번에 안 통하는 이름 <b>${bad.length}</b></h3><ul class="risky">${bad.map(({ x, t }) => `<li>${pickLink(x, now)}${count(x)}${heard(t)}</li>`).join('')}</ul>` : ''}
${fine.length ? `<h3 class="rail">한 번에 통하는 이름 <b>${fine.length}</b></h3><ul class="fine">${fine.map(({ x }) => `<li>${pickLink(x, now)}${count(x)}</li>`).join('')}</ul>` : ''}`;
}

/** 두 이름이 정말 추천받는 이름인지: GenRank.com 기록과 출처 */
export function proof(item, shelf, t, data) {
  const pair = [item, shelf.find((x) => x.call === t?.heard)].filter((x) => x?.times);
  if (!pair.length) return `<p>‘${esc(item.call)}’${iga(spoken(item.call))} 이번 주 AI 답에는 나오지 않았어요. 같은 코너에서 추천받은 이름들과 소리만 견주었어요.</p>`;
  return `<ul>${pair.map((x) => `<li><b>${esc(x.name)}</b> <span>${data.asks}번 물어 ${x.times}번 추천. ${esc(x.ais.join(', '))}</span>${x.why ? `<q>${esc(x.why.text)}</q><cite>${esc(x.why.ai)}의 답에서</cite>` : ''}${out(x.slug ? source('e', x.slug) : source('q', x.q), 'GenRank.com에서 이 이름 보기', 'rec')}</li>`).join('')}</ul>`;
}
const later = (w, days) => new Date(Date.parse(`${w}T00:00:00Z`) + days * 864e5).toISOString().slice(0, 10);
/** 자료의 출처, 측정 주, 다음에 새로 받는 날 */
export const credit = (data) => `<p class="from">출처: ${out(source('q', data.questions[0].slug), 'GenRank.com')} ${data.questions.map((q) => out(source('q', q.slug), `“${q.text}”`)).join(', ')}의 답, 측정 주 ${day(data.from)}부터 ${day(data.to)}까지. ${data.stale ? '새 주 측정을 받아 오는 중이에요.' : `다음 측정이 나오는 ${day(later(data.to, 7))} 밤에 저절로 새로 받아요.`}</p>`;
