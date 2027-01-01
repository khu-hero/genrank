// 주소마다 다른 제목, 설명, 공유 그림과 함께 완성된 HTML을 만든다. 자바스크립트가 없어도 내용과 링크는 모두 보인다.
import { PLACES } from '../public/ear.js';
import { WHO, credit, day, esc, fix, memo, memoPath, out, proof, sizeOf, source, story, tags, verdict } from '../public/view.js';

const SECURITY = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; media-src 'self' blob:; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()',
};
export const html = (body, { status = 200, keep = true, head = false } = {}) => new Response(head ? null : body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': keep ? 'public, max-age=300' : 'no-store', ...SECURITY } });

function layout({ origin, path, title, description, image = 'home', index = true, wait = 0, cls = '', body }) {
  const t = title.includes('빨리사') ? title : `${title} | 빨리사`;
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(origin + path)}">${index ? '' : '\n<meta name="robots" content="noindex">'}${wait ? `\n<meta http-equiv="refresh" content="${wait}">` : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="빨리사"><meta property="og:url" content="${esc(origin + path)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(origin)}/og/${image}.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffd60a"><link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icon.webp" type="image/webp"><link rel="apple-touch-icon" href="/icon.webp">
<link rel="stylesheet" href="/fonts/pretendard.css"><link rel="stylesheet" href="/fonts/pen.css"><link rel="stylesheet" href="/style.css">
</head><body${cls && ` class="${cls}"`}>${body}</body></html>`;
}

const bar = '<header class="bar"><a class="brand" href="/">빨리사</a><nav><a href="#corners">코너</a> <a href="#mine">장보기 목록</a></nav></header>';
const foot = `<footer>
<h2>이렇게 정해요</h2>
<p>이름은 GenRank.com이 매주 AI들에게 같은 질문을 해서 모은 추천 기록에서 가져와요. 순위나 품질 평가가 아니에요.</p>
<p>이름을 표준 발음법대로 소리로 바꾼 뒤, 같은 코너의 이름들과 음절마다 견주어요. 일반 전화가 보내지 못하는 3,400Hz 위의 소리로 갈리는 자음은 더 비슷한 것으로 봐요. 얼마나 비슷하면 헷갈린다고 볼지는 이 서비스가 정한 기준이에요. 사람을 불러 잰 값이 아니라서 실제 통화와 다를 수 있어요.</p>
<p>마이크로 녹음한 목소리는 이 기기 안에서만 쓰고 저장하거나 보내지 않아요. 컴퓨터 크롬에서는 전화 소리로 바꾼 목소리를 크롬의 받아쓰기 기능에 들려줘요. 그 소리는 크롬을 만든 회사가 처리해요.</p>
<p>이름을 또박또박 부르는 말은 ${out('https://www.law.go.kr/LSW/flDownload.do?flSeq=102853031', '국문통화표')}를 따라요. <a href="https://play.google.com/store/apps/details?id=com.bbang.rapidsa.assist" target="_blank" rel="noopener">빨리사 앱</a> <a href="https://rapidsa-public-pages.gobek1234-lab.workers.dev/privacy/" target="_blank" rel="noopener">개인정보 처리방침</a></p></footer>`;

const cornerNav = (corners, now) => `<section id="corners" class="corners"><h2>어느 코너에 계세요?</h2>
<ul>${corners.map((c) => `<li><a href="/corner/${c.id}"${c.id === now ? ' aria-current="page"' : ''}>${esc(c.noun)}${c.total ? ` <small>${c.total}개 중 ${c.bad}개 헷갈림</small>` : ''}</a></li>`).join('')}</ul>
<form action="/" method="get" role="search"><label for="q">찾는 코너가 없으면 적어 주세요</label><div><input id="q" name="q" maxlength="60" required autocomplete="off" placeholder="예: 강아지 사료"><button>가기</button></div></form></section>`;

/** AI 답과 이름을 모두 견주어 알아낸 것. 모든 숫자는 저장된 이번 주 자료에서 센다. */
function found(tally, worst) {
  if (!tally.names) return '';
  const bad = tally.names - tally.clear;
  const told = !tally.answers ? '' : tally.warned
    ? `<p>같은 주 AI 답 <b>${tally.answers}편</b> 가운데 이름이 헷갈릴 수 있다고 알려 준 답은 <b>${tally.warned}편</b>이었어요.</p>`
    : `<p>같은 주 AI 답 <b>${tally.answers}편</b>에서 이름이 헷갈릴 수 있다고 알려 준 답을 찾아봤지만 <b>한 편도 없었어요.</b> AI는 글자로만 답하니까요.</p>`;
  return `<section class="found"><h2>AI가 추천한 이름 ${tally.names}개 중 ${bad}개는<br>전화로 한 번에 안 통해요</h2>${told}
<p>마트 코너 ${tally.corners}곳에서 비슷하게 들리는 이름이 ${tally.sound}개, 앞말까지만 들리는 이름이 ${tally.front}개, 길어서 못 적는 이름이 ${tally.long}개예요. 마트 안에서 통화할 때를 기준으로 했어요.</p>
<ul class="worst">${worst.map((w) => `<li><a href="${esc(w.href)}"><small>${esc(w.noun)}</small> <span>${esc(w.call)}</span> <i aria-label="라고 하면">→</i> <em>${esc(w.heard)}</em></a></li>`).join('')}</ul>
<p class="from">출처: ${out('https://www.genrank.com/ko-kr', 'GenRank.com')} AI 추천 기록, 측정 주 ${day(tally.from)}부터 ${day(tally.to)}까지. 헷갈림은 빨리사의 소리 규칙으로 계산.</p></section>`;
}

/** 전화 화면. 첫 화면, 코너, 질문, 이름 주소가 모두 이 화면을 쓴다. */
export function callPage(v) {
  const { origin, path, corner, item, shelf, listed, data, kind, others = [], now = new Date() } = v;
  const s = story(item, shelf), bad = listed.filter((x) => x.trouble).length, noun = corner.noun;
  const q = data.questions.find((x) => x.slug === v.slug);
  const title = {
    home: '진라면이요, 신라면 말고! 전화로 상품 이름 불러 보기',
    corner: `${noun} 이름 ${listed.length}개 중 ${bad}개는 전화로 부르면 헷갈려요`,
    question: `“${q?.text}” AI가 답한 이름, 전화로 불러도 통할까요?`,
    name: s.title,
  }[kind];
  const pair = listed.filter((x) => x.trouble?.heard).slice(0, 2).map((x) => `${x.call}은(는) ${x.trouble.heard}`).join(', ');
  const description = {
    home: '마트에 간 부모님께 전화로 상품 이름을 불러 드리기 전에 미리 불러 보세요. AI가 추천한 이름이 전화에서 무엇으로 들리는지 들려주고, 한 번에 통하는 말로 고쳐 드려요. 출처: GenRank.com',
    corner: `AI가 많이 추천한 ${noun} 이름을 마트에 있는 부모님께 전화로 부르면 어떻게 들릴까요? ${pair ? `${pair}처럼 들려요. ` : ''}출처: GenRank.com`,
    question: `AI ${data.ais}곳이 추천한 이름 ${listed.length}개를 전화로 불러 봤어요. ${pair ? `${pair}처럼 들려요. ` : ''}측정 주 ${day(data.to)}. 출처: GenRank.com`,
    name: `${s.why} 이렇게 불러 보세요. “${s.sign.line}” 출처: GenRank.com`,
  }[kind];
  const state = { noun, corner: corner.id, category: corner.category, item: item.call, asks: data.asks, week: data.to, title: kind === 'home' ? null : title, questions: data.questions, from: data.from, to: data.to, listed: listed.map((x) => x.call), shelf: shelf.map(({ name, call, slug, times, q: at, href, ais, why }) => ({ name, call, slug, times, q: at, href, ais, why })) };
  const body = `${bar}
<main>
<div class="stage">
<div class="talk">
<h1 id="h1" class="${sizeOf(s)}">${s.h1}</h1>
<p class="lead">마트에 간 부모님께 전화하기 전에 먼저 불러 보세요. AI가 추천한 이름이 수화기에서 뭐라고 들리는지 알려 드려요.</p>
<section class="phone" aria-label="통화">
<div class="who"><select id="who" aria-label="누구와 통화하나요">${WHO.map((w) => `<option>${w}</option>`).join('')}</select><span id="clock">${esc(noun)} 앞에서 통화 중</span></div>
<p class="says" id="says">${esc(noun)} 앞에 왔다. 이름이 뭐라고?</p>
<canvas id="wave" width="640" height="96" aria-hidden="true" hidden></canvas>
<button type="button" class="mic js" id="mic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-5a3.5 3.5 0 0 0-7 0v5A3.5 3.5 0 0 0 12 15Zm6.5-3.5a6.5 6.5 0 0 1-13 0M12 18v3.5"/></svg><span id="mictext">“${esc(item.call)}” 불러 주기</span></button>
<button type="button" class="quiet js" id="listen">마이크 없이 들어 보기</button>
<p id="status" role="status"></p>
</section>
</div>
<div class="result">
<section class="paper" id="paper" aria-live="polite">${memo(s, '엄마')}</section>
<section class="verdict" id="verdict">${verdict(s)}</section>
<section class="compare" id="compare" hidden><h2>내 목소리와 수화기 소리</h2><figure><canvas id="pmine" width="600" height="110"></canvas><figcaption>내가 낸 소리 <button type="button" id="playmine">듣기</button></figcaption></figure><figure><canvas id="ptheirs" width="600" height="110"></canvas><figcaption>수화기에서 들리는 소리 <button type="button" id="playtheirs">듣기</button></figcaption></figure><p id="lost"></p></section>
<section class="fix" id="fix">${fix(item, s, '엄마', undefined, noun)}</section>
</div>
</div>

<section class="shelf"><h2>${kind === 'question' ? `“${esc(q.text)}”에 AI가 답한 이름` : `AI가 추천한 ${esc(noun)}`}</h2>
<p>불러 볼 이름을 골라 보세요. 통화하는 곳이 시끄러울수록 더 많이 헷갈려요.</p>
<fieldset class="place js"><legend class="sr">통화하는 곳</legend>${Object.entries(PLACES).map(([k, [label]]) => `<label><input type="radio" name="place" value="${k}"${k === 'mart' ? ' checked' : ''}><span>${label}</span></label>`).join('')}</fieldset>
<ul class="tags" id="tags">${tags(listed, shelf, 'mart', item.call)}</ul>
<form class="other" action="${esc(v.base)}" method="get"><label for="say">진열대에 없는 이름도 불러 볼 수 있어요</label><div><input id="say" name="say" maxlength="24" required autocomplete="off" placeholder="평소에 사 오시라고 하는 이름"><button>불러 보기</button></div></form>
${credit(data)}</section>
${cornerNav(v.corners, kind === 'home' ? null : corner.id)}

<section class="proof"><h2>왜 이 이름들이에요?</h2><p>요즘은 뭘 살지 AI에게 묻고, 부모님께는 전화로 불러 드려요. AI가 자주 말하는 이름일수록 전화로 부를 일도 많아요.</p><div id="proof">${proof(item, shelf, s.t, data)}</div></section>
${found(v.tally, v.worst)}
<section id="mine-list" class="mine js"><h2 id="mine">장보기 목록</h2><p id="minenone">이름을 담아 두면 다음 장날에 다시 꺼내 쓸 수 있어요. 이 기기에만 남아요.</p><ul id="minelist"></ul><p id="minenew" hidden></p><div class="acts" id="mineacts" hidden><a class="send" id="mineall" href="/memo">목록 전체를 쪽지로 보내기</a> <a href="/jangbogi.ics" id="ics">매주 토요일 아침에 알림 받기</a></div></section>
${others.length ? `<section class="others"><h2>사람들이 AI에게 묻는 다른 질문</h2><ul>${others.map((o) => `<li><a href="${esc(o.href)}">${esc(o.text)}</a></li>`).join('')}</ul></section>` : ''}
</main>${foot}
<script type="application/json" id="state">${JSON.stringify(state).replace(/</g, '\\u003c')}</script>
<script type="module" src="/call.js"></script>`;
  return layout({ origin, path, title, description, image: kind === 'home' ? 'home' : corner.category, index: !v.said, body });
}

/** 보여 줄 이름이 없을 때: 처음 받는 중, 자료 없음, 한도 초과, GenRank.com 응답 없음 */
export function noticePage({ origin, path, title, text, corners, wait = 0, noun = '' }) {
  return layout({ origin, path, title, description: text, index: false, wait, cls: 'notice', body: `${bar}<main><div class="stage"><div class="talk"><h1>${esc(title)}</h1><p class="lead" role="status">${esc(text)}</p>${wait ? '<p class="ring" aria-hidden="true"><i></i><i></i><i></i></p>' : ''}${noun ? `<p><a class="again" href="${esc(path)}">다시 해 보기</a></p>` : ''}</div></div>${cornerNav(corners, null)}</main>${foot}` });
}

/** 부모님 폰에서 여는 큰 글씨 쪽지 */
export function memoPage({ origin, path, items, who, corners }) {
  if (!items.length) return noticePage({ origin, path, title: '쪽지에 적을 이름이 없어요', text: '이름을 고른 다음 “쪽지 보내기”를 눌러 주세요.', corners });
  const [a] = items, t = a.trouble;
  const title = items.length > 1 ? `${who}, 이 ${items.length}가지만 사 오세요` : `${a.call} 사 오세요${t?.heard ? ` (${t.heard} 말고요)` : ''}`;
  return layout({ origin, path, title, description: items.map((x) => `${x.noun}: ${x.call}${x.trouble?.heard ? ` (${x.trouble.heard} 아니에요)` : ''}`).join(', '), image: 'memo', index: false, cls: 'letter', body: `<main><h1>${esc(who)}, ${items.length > 1 ? `이 ${items.length}가지예요` : '이거예요'}</h1>
<ul>${items.map((x) => `<li><label><input type="checkbox"><small>${esc(x.noun)}</small><strong>${esc(x.call)}</strong>${x.trouble?.heard ? `<s>${esc(x.trouble.heard)}</s><em>이건 아니에요</em>` : ''}</label></li>`).join('')}</ul>
<p>담으시면 네모를 눌러 지우세요.</p></main><footer><p>빨리사에서 만든 쪽지예요. <a href="/">나도 불러 보기</a></p></footer>` });
}
export { memoPath, source };
