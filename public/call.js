// 전화 화면의 움직임: 이름 고르기, 불러 보기, 다시 부르기, 장보기 목록.
import { PLACES, understood } from './ear.js';
import { WHO, fix, memo, memoPath, proof, sizeOf, story, tags, verdict } from './view.js';
import * as phone from './phone.js';
import { SHOPS, searchUrl } from './parse.js';

const $ = (s) => document.querySelector(s);
const data = JSON.parse($('#state').textContent), shelf = data.shelf;
const keep = { get(k, d) { try { return JSON.parse(localStorage.getItem(`rapidsa.${k}`)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(`rapidsa.${k}`, JSON.stringify(v)); } catch { /* 저장이 막힌 창 */ } } };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => { setTimeout(r, calm ? Math.min(ms, 80) : ms); });
let item = shelf.find((x) => x.call === data.item), place = 'mart', who = [keep.get('who')].find((w) => WHO.includes(w)) ?? WHO[0], shop = [keep.get('shop')].find((x) => SHOPS.includes(x)) ?? SHOPS[0];
let now = story(item, shelf, place, who), busy = false, last = null;
document.body.classList.add('live');

// ── 화면 ──
function show(s, { paper = true } = {}) {
  now = s;
  $('#h1').innerHTML = s.h1; $('#h1').className = sizeOf(s);
  $('#mictext').textContent = `“${item.call}” 불러 주기`;
  if (paper) $('#paper').innerHTML = memo(s, who);
  $('#verdict').innerHTML = verdict(s, item);
  $('#fix').innerHTML = fix(item, s, who, shop, data.noun);
  $('#proof').innerHTML = proof(item, shelf, s.t, data);
  $('#tags').innerHTML = tags(shelf.filter((x) => data.listed.includes(x.call)), shelf, place, item.call);
}
const clock = (t) => { $('#clock').textContent = t; };
const says = (t) => { $('#says').textContent = t; };
const tell = (t) => { $('#status').textContent = t; };
/** 부르기 전에는 메모지를 비운다. */
const blank = () => { $('#paper').innerHTML = memo({ hand: '' }, who); document.body.classList.remove('heard'); };
const idle = () => { clock(`${data.noun} 앞에서 통화 중`); says(`${data.noun} 앞에 왔다. 이름이 뭐라고?`); tell(''); };

/** 부모님이 들은 대로 한 글자씩 적는다. */
async function write(text) {
  $('#paper').innerHTML = memo({ hand: '' }, who);
  const hand = $('#hand');
  hand.classList.add('writing');
  for (const ch of text) { hand.textContent += ch; await wait(150); }
  hand.classList.remove('writing');
}
function lock(on) {
  busy = on;
  document.body.classList.toggle('calling', on);
  for (const b of document.querySelectorAll('#listen, #again')) b.disabled = on;
}
async function settle(s) {
  await write(s.hand);
  says(s.reply);
  phone.say(s.reply, { pitch: who === '엄마' || who === '할머니' ? 1.1 : .7, rate: .95 });
  show(s, { paper: false });
  document.body.classList.add('heard');
}

// ── 부르기 ──
let active = null;
/** fixed: 고친 말로 부르는지 */
async function shout(fixed = false) {
  if (active) { active.stop(); return; }
  if (busy) return;
  if (!phone.canRecord()) { tell('이 브라우저에서는 녹음할 수 없어요. 마이크 없이 들려드릴게요.'); return listen(fixed); }
  lock(true); $('#compare').hidden = true;
  const mic = $('#mic'), wave = $('#wave'), g = wave.getContext('2d'); let x = 0, dictating = false;
  const line = fixed ? now.sign.line : `${item.call}!`;
  try {
    active = await phone.record(place, (v) => {
      if (x > wave.width) { x = 0; g.clearRect(0, 0, wave.width, wave.height); }
      const h = Math.max(3, Math.min(1, v * 7) * wave.height); g.fillStyle = '#ffd60a'; g.fillRect(x, (wave.height - h) / 2, 4, h); x += 7;
    }, () => { dictating = true; });
  } catch (e) {
    active = null; lock(false);
    tell(e.name === 'NotAllowedError' ? '마이크를 허용하면 내 목소리가 어떻게 들리는지 들어 볼 수 있어요. 지금은 마이크 없이 들려드릴게요.' : '마이크를 찾지 못했어요. 마이크 없이 들려드릴게요.');
    return listen(fixed);
  }
  blank(); g.clearRect(0, 0, wave.width, wave.height); wave.hidden = false;
  mic.setAttribute('aria-pressed', 'true'); $('#mictext').textContent = '다 불렀어요'; clock('듣고 있어요'); says(fixed ? `“${line}”` : `“${item.call}” 하고 불러 주세요`);
  try {
    const { voice, text, silent } = await active.done;
    active = null; mic.removeAttribute('aria-pressed'); wave.hidden = true; $('#mictext').textContent = `“${item.call}” 불러 주기`;
    if (silent) { lock(false); show(now); idle(); tell('목소리가 들리지 않았어요. 조금 더 크게 불러 주세요.'); return; }
    clock(`수화기에서는 이렇게 들려요`); says('…');
    const far = await phone.overPhone(voice, place); last = { voice, far };
    await phone.play(far);
    compare(voice, far);
    // 받아쓰기 기능이 들은 것이 있으면 그것을 따르고, 없으면 소리 규칙으로 정한다.
    const caught = text ? understood(text, shelf) : null;
    await finish(fixed, caught, text, dictating);
  } catch (e) { console.error(e); active = null; mic.removeAttribute('aria-pressed'); wave.hidden = true; show(now); tell('소리를 바꾸지 못했어요. 한 번 더 불러 주세요.'); }
  lock(false);
}
async function listen(fixed = false) {
  if (busy) return;
  lock(true); $('#compare').hidden = true;
  blank();
  const stop = phone.hum(place);
  clock('수화기에서는 이렇게 들려요'); says('…');
  const ok = await phone.say(fixed ? now.sign.line : item.call, { volume: .55, pitch: 1.2 });
  await wait(350); stop();
  if (!ok) tell('이 기기에는 한국어로 읽어 주는 소리가 없어서 결과만 보여 드려요.');
  await finish(fixed, null, null, false);
  lock(false);
}
async function finish(fixed, caught, text, dictating) {
  const base = story(item, shelf, place, who);
  let s = base, note;
  if (fixed) {
    s = caught && caught !== item ? story(item, shelf, place, who, caught) : { ...story(item, shelf, place, who, item), sign: now.sign, h1: now.h1, title: now.title };
    note = text ? `크롬 받아쓰기도 “${text}”라고 들었어요.` : '고친 말은 다른 이름과 헷갈릴 곳이 없어요.';
    if (caught && caught !== item) note = `크롬 받아쓰기가 “${text}”라고 들었어요. 또박또박 한 번 더 불러 보세요.`;
  } else if (caught) {
    s = story(item, shelf, place, who, caught);
    note = caught === item
      ? `이번에는 크롬 받아쓰기가 “${text}”라고 바로 알아들었어요.${base.t ? ' 그래도 헷갈리기 쉬운 이름이라 아래 말로 부르는 편이 안전해요.' : ''}`
      : `이 결과는 전화 소리로 바꾼 내 목소리를 크롬 받아쓰기에 들려주고 나온 거예요. “${text}”라고 적었어요.`;
    if (caught === item && base.t) s = { ...s, sign: base.sign };
  } else note = dictating && text ? `크롬 받아쓰기는 “${text}”라고 적었지만 이 코너의 이름과 달라서, 소리 규칙으로 정했어요.` : '무엇으로 들을지는 빨리사의 소리 규칙으로 정했어요.';
  if (fixed && !s.t) s.head = '이번에는 한 번에 알아들으셨어요';
  await settle(s);
  clock('통화 끝'); tell(note);
}
function compare(voice, far) {
  $('#compare').hidden = false;
  const ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
  phone.picture($('#pmine'), voice, ink); phone.picture($('#ptheirs'), far, ink);
  const gone = phone.lost(voice);
  $('#lost').textContent = gone >= 15 ? `가장 날카로운 소리가 난 순간, 그 소리의 ${gone}%가 3,400Hz보다 높았어요. 전화는 그 부분을 보내지 못해요.` : '그림의 위쪽이 높은 소리예요. 전화는 3,400Hz보다 높은 소리를 보내지 못해요.';
}

// ── 고르기 ──
function pick(call, href) {
  item = shelf.find((x) => x.call === call); document.body.classList.remove('heard'); $('#compare').hidden = true;
  show(story(item, shelf, place, who)); idle();
  if (href) history.replaceState(null, '', href);
  document.title = `${now.title} | 빨리사`;
}
document.addEventListener('click', async (e) => {
  const at = (s) => e.target.closest(s);
  if (at('#mic')) return shout();
  if (at('#listen')) { phone.audio(); return listen(); }
  if (at('#again')) { $('.phone').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' }); return phone.canRecord() && last ? shout(true) : (phone.audio(), listen(true)); }
  if (at('#playmine') && last) return phone.play(last.voice);
  if (at('#playtheirs') && last) return phone.play(last.far);
  if (at('#keep')) return add(at('#keep'));
  const tag = at('#tags a');
  if (tag && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
    e.preventDefault(); if (busy) return;
    pick(tag.dataset.call, tag.href); $('.stage').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); return;
  }
  const send = at('#send, #mineall');
  if (send && navigator.share) { e.preventDefault(); const url = new URL(send.href).href; navigator.share({ title: send.id === 'send' ? `${item.call} 사 오세요` : '장보기 목록', url }).catch((x) => { if (x.name !== 'AbortError') location.href = url; }); }
  const off = at('[data-off]');
  if (off) { keep.set('list', list().filter((x) => x.call !== off.dataset.off)); mine(); }
});
document.addEventListener('change', (e) => {
  if (e.target.name === 'place') { place = e.target.value; if (!busy) { show(story(item, shelf, place, who)); idle(); tell(`${PLACES[place][0]}에서 통화할 때로 바꿨어요.`); } }
  if (e.target.id === 'who') { who = e.target.value; keep.set('who', who); show(story(item, shelf, place, who)); mine(); }
  if (e.target.id === 'shop') { shop = e.target.value; keep.set('shop', shop); const a = $('#buy'); a.href = searchUrl(shop, a.dataset.word); }
});

// ── 장보기 목록: 다음 장날에 다시 꺼내 쓰고, 그사이 진열대가 바뀌었으면 알려 준다 ──
const list = () => keep.get('list', []);
function add(button) {
  const mineNow = list().filter((x) => x.call !== item.call);
  mineNow.unshift({ call: item.call, slug: item.slug, q: item.q, href: item.href, noun: data.noun, line: now.sign.line, heard: now.t?.heard ?? null, at: new Date().toISOString().slice(0, 10) });
  keep.set('list', mineNow.slice(0, 20)); button.textContent = '담았어요'; button.disabled = true; mine();
}
function mine() {
  const have = list(), ul = $('#minelist'), n = $('#minecount');
  n.hidden = !have.length; n.textContent = have.length;
  $('#minenone').hidden = have.length > 0; $('#mineacts').hidden = !have.length;
  ul.replaceChildren(...have.map((x) => {
    const li = document.createElement('li'), a = Object.assign(document.createElement('a'), { href: x.href, textContent: x.call }), p = Object.assign(document.createElement('span'), { textContent: x.line }), b = Object.assign(document.createElement('button'), { type: 'button', textContent: '지우기' });
    b.dataset.off = x.call; b.setAttribute('aria-label', `${x.call} 지우기`); li.append(a, p, b); return li;
  }));
  if (have.length) $('#mineall').href = memoPath(have, who);
}
/** 지난번에 본 진열대와 견주어 새로 오른 이름을 알린다. */
function news() {
  if (!data.corner) return;
  const seen = keep.get('seen', {}), before = seen[data.corner];
  if (before && before.week < data.week) {
    const fresh = shelf.filter((x) => x.times && !before.calls.includes(x.call)).map((x) => x.call), p = $('#minenew');
    p.hidden = false; p.textContent = fresh.length ? `지난번에 오신 뒤로 ${data.noun} 코너에 새로 오른 이름: ${fresh.slice(0, 4).join(', ')}` : `지난번에 오신 뒤로 ${data.noun} 코너에 새로 오른 이름은 없어요.`;
  }
  if (!before || before.week < data.week) { seen[data.corner] = { week: data.week, calls: shelf.map((x) => x.call) }; keep.set('seen', seen); }
}
$('#who').value = who;
if (who !== '엄마' || shop !== '쿠팡') show(now);
mine(); news();

// ── 휴대폰 아래쪽 단추: 지금 보고 있는 곳을 짚는다 ──
const tabs = [...document.querySelectorAll('.tabs a')], seen = new Map();
const watch = new IntersectionObserver((es) => {
  for (const e of es) seen.set(e.target.id, e.isIntersecting);
  const at = tabs.findLast((a) => seen.get(a.hash.slice(1)));
  for (const a of tabs) if (a === at) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
}, { rootMargin: '-45% 0px -45% 0px' });
for (const a of tabs) watch.observe($(a.hash));

// ── 마트 안에서 인터넷이 끊겨도 지금 화면은 그대로 쓸 수 있다고 알린다 ──
const net = () => { const p = $('#net'); p.hidden = navigator.onLine; p.textContent = navigator.onLine ? '' : '인터넷이 끊겼어요. 지금 보이는 이름은 그대로 불러 볼 수 있어요.'; };
addEventListener('online', net); addEventListener('offline', net); net();
