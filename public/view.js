// 화면 조각. 서버가 첫 HTML을 만들 때와 브라우저가 이름이나 장소를 바꿀 때 같은 함수를 쓴다.
import { PLACES, callSign, eul, gwa, iyo, ro, sounds, spoken, trouble } from './ear.js';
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
  const common = { t, sign, where };
  if (!t) return { ...common, h1: `<b>${esc(c)},</b> 한 번에 통하는 이름`, title: `${c}, 전화로 불러도 한 번에 통하는 이름이에요`, hand: c, reply: `${c}? 그래, 여기 있다.`, head: `${who}${iga(who)} ${esc(c)}${eul(s)} 잘 담으셨어요`, why: `${where}에서 불러도 같은 코너에 헷갈릴 이름이 없어요. 소리는 [${sounds(c)}]로 나요.` };
  if (t.kind === 'long') {
    const part = sign.at || c;
    return { ...common, h1: `<b>${esc(part)},</b> 그다음이 뭐라고?`, title: `${c}, 전화로는 두 번에 나눠 불러야 해요`, hand: `${part} …?`, reply: `${part}, 그다음은 뭐라고? 너무 길다.`, head: `${who}${iga(who)} 이름을 끝까지 못 적으셨어요`, why: `소리로 ${t.size}글자예요. ${where}에서는 ${PLACES[place][2]}글자가 넘는 이름을 한 번에 적기 어려운 것으로 봐요.` };
  }
  const h = t.heard;
  if (t.kind === 'front') return { ...common, h1: `<b>${esc(c)}${iyo(s)},</b> <s>${esc(h)}</s> 말고!`, title: `${c}${iyo(s)}, ${h} 말고! 전화로는 앞말만 들려요`, hand: h, reply: `${h}? 그래, 담았다.`, head: `${who}${iga(who)} ${esc(h)}${eul(spoken(h))} 담으셨어요`, why: `앞말이 같아서 [${sounds(c.split(' ')[0])}]까지만 듣고 더 익숙한 것을 집기 쉬워요.` };
  return { ...common, h1: `<b>${esc(c)}${iyo(s)},</b> <s>${esc(h)}</s> 말고!`, title: `${c}${iyo(s)}, ${h} 말고! 전화로는 똑같이 들려요`, hand: h, reply: `${h}? 그래, 담았다.`, head: `${who}${iga(who)} ${esc(h)}${eul(spoken(h))} 담으셨어요`, why: `소리로 읽으면 [${sounds(c)}]${gwa(s)} [${sounds(h)}]. 전화가 높은 소리를 잘라 내서 둘이 더 비슷해져요.` };
}

/** 이름이 길면 제목 글자를 줄인다. */
export const sizeOf = (s) => { const n = s.h1.replace(/<[^>]+>/g, '').length; return n > 26 ? 'long' : n > 17 ? 'mid' : ''; };

export const memo = (s, who) => `<p class="lab">${esc(who)}의 메모</p><p class="hand" id="hand">${esc(s.hand)}</p>`;
export const verdict = (s) => `<h2>${s.head}</h2><p>${esc(s.why)}</p>`;

/** 고쳐 부르는 말과 그다음 할 일 */
export function fix(item, s, who, shop = '쿠팡', noun = '') {
  const word = item.call.includes(noun) || !noun ? item.name : `${item.name} ${noun}`;
  return `<h2>${s.t ? '이렇게 부르면 통해요' : '이대로 부르셔도 돼요'}</h2>
<p class="line" id="line">${esc(s.sign.line)}</p>
${s.sign.say && /의 /.test(s.sign.say) ? '<p class="note">‘지게의 지읒’처럼 부르는 말은 무전에서 글자를 잘못 듣지 않게 정해 둔 국문통화표예요.</p>' : ''}
<div class="acts"><button type="button" class="again js" id="again">이 말로 다시 부르기</button>
<a class="send" id="send" href="${esc(memoPath([item], who))}">${esc(who)}에게 쪽지 보내기</a>
<button type="button" class="keep js" id="keep">장보기 목록에 담기</button></div>
<p class="order">직접 주문해 드린다면 <select id="shop" aria-label="쇼핑몰">${SHOPS.filter((x) => x !== '웹검색').map((x) => `<option${x === shop ? ' selected' : ''}>${x}</option>`).join('')}</select> <a id="buy" data-word="${esc(word)}" href="${esc(searchUrl(shop, word))}" target="_blank" rel="noopener">${esc(item.call)} 찾기</a></p>`;
}

const BADGE = { sound: (t) => `${t.heard}${ro(spoken(t.heard))} 들려요`, front: (t) => `${t.heard}까지만 들려요`, long: () => '길어서 못 적어요' };
/** 마트 진열대의 가격표. 가격 자리에는 AI 답에 나온 횟수가 들어간다. */
export const tags = (listed, shelf, place, now) => listed.map((x) => {
  const t = trouble(x, shelf, place);
  return `<li><a href="${esc(x.href)}" data-call="${esc(x.call)}"${x.call === now ? ' aria-current="true"' : ''}><span class="n">${esc(x.call)}</span><span class="t"><b>${x.times}</b>번 추천</span><span class="${t ? 'bad' : 'ok'}">${esc(t ? BADGE[t.kind](t) : '한 번에 통해요')}</span></a></li>`;
}).join('');

/** 두 이름이 정말 추천받는 이름인지: GenRank.com 기록과 출처 */
export function proof(item, shelf, t, data) {
  const pair = [item, shelf.find((x) => x.call === t?.heard)].filter((x) => x?.times);
  if (!pair.length) return `<p>‘${esc(item.call)}’${iga(spoken(item.call))} 이번 주 AI 답에는 나오지 않았어요. 같은 코너에서 추천받은 이름들과 소리만 견주었어요.</p>`;
  return `<ul>${pair.map((x) => `<li>${x.slug ? out(source('e', x.slug), x.name, 'name') : `<b>${esc(x.name)}</b>`} <span>${data.asks}번 물어 ${x.times}번 추천. ${esc(x.ais.join(', '))}</span>${x.why ? `<q>${esc(x.why.text)}</q><cite>${esc(x.why.ai)}의 답에서</cite>` : ''}</li>`).join('')}</ul>`;
}
export const credit = (data) => `<p class="from">출처: ${data.questions.map((q) => out(source('q', q.slug), 'GenRank.com')).slice(0, 1)} ${data.questions.map((q) => out(source('q', q.slug), `“${q.text}”`)).join(', ')}의 답, 측정 주 ${day(data.from)}부터 ${day(data.to)}까지</p>`;
