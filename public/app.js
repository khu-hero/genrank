import { WISHES, parse, searchUrl } from './parse.js';
import { renderAnswer, titleOf } from './render.js';

const $ = (s) => document.querySelector(s);
const answer = $('#answer'), status = $('#status'), input = $('#q'), shop = $('#shop'), mic = $('#mic');

// ── 이 기기에만 남기는 것 ─────────────────────────────
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(`rapidsa.${k}`)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(`rapidsa.${k}`, JSON.stringify(v)); } catch { /* 저장을 막아 둔 브라우저 */ } },
};
const flat = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

function drawRecent() {
  const list = store.get('recent', []);
  $('#recent').hidden = !list.length;
  $('#recent ul').replaceChildren(...list.map((r) => {
    const a = Object.assign(document.createElement('a'), { className: 'ask', href: searchUrl(r.shop, r.query), target: '_blank', rel: 'noopener', textContent: `${r.query} · ${r.shop}` });
    const li = document.createElement('li'); li.append(a); return li;
  }));
}
function remember(r) {
  store.set('recent', [r, ...store.get('recent', []).filter((x) => x.query !== r.query || x.shop !== r.shop)].slice(0, 6));
  drawRecent();
}

// ── 찾기 ──────────────────────────────────────────────
let turn = 0;
async function run(text, chosen, slug, push = true, path = null) {
  const mine = ++turn;
  let p = parse(text);
  const at = p.shop ?? chosen ?? shop.value;
  if (p.type === 'again' && p.want) { // "생수 다시 사줘": 최근에 찾은 것이 있으면 그 상품으로
    const old = store.get('recent', []).find((r) => flat(`${r.want}${r.query}`).includes(flat(p.want)));
    if (old) p = { ...parse(old.query), type: 'search', shop: p.shop ?? old.shop };
  }
  if (push) history.pushState(null, '', path ?? `/?${new URLSearchParams({ q: text, shop: at, ...(slug && { s: slug }) })}`);
  input.value = text;
  drawWishes();
  document.body.classList.add('asked');
  let pick = null, error = null, shown = false;
  const show = () => {
    answer.innerHTML = renderAnswer({ p, shop: p.shop ?? at, pick, error });
    document.title = `${titleOf(p, pick)} | 빨리사`;
    ready(p);
    drawMine();
    if (shown) return;
    shown = true;
    answer.querySelector('h2')?.focus({ preventScroll: true });
    answer.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  if (p.type !== 'again' && p.want && !p.blocked) {
    document.body.classList.add('busy');
    status.textContent = 'AI들의 추천을 모으고 있어요…';
    if (p.type === 'search') show(); else answer.ariaBusy = 'true'; // 살 것이 정해졌으면 쇼핑몰 단추부터 보여 준다
    try {
      const res = await fetch(`/api/pick?${new URLSearchParams({ q: p.want, ...(slug && { s: slug }) })}`);
      const body = await res.json();
      if (res.ok) pick = body; else error = body.message;
    } catch { error = '인터넷 연결을 확인해 주세요.'; }
    if (mine !== turn) return;
  }
  answer.ariaBusy = 'false';
  document.body.classList.remove('busy');
  status.textContent = '';
  if (!shown || pick?.found || error) show();
}

/** 평소 묻는 AI를 이 기기에 기억해 두고, 다음에 찾을 때도 그 AI가 놓친 이름을 보여 준다. */
function drawMine(name = store.get('who', null)) {
  const buttons = [...answer.querySelectorAll('[data-who]')];
  const b = buttons.find((x) => x.textContent === name);
  if (!b) return;
  for (const x of buttons) x.setAttribute('aria-pressed', String(x === b));
  for (const x of answer.querySelectorAll('[data-ai]')) x.hidden = x.dataset.ai !== b.dataset.who;
}

let current = parse('');
function ready(p) {
  current = p;
  speechSynthesis?.cancel();
  const say = answer.querySelector('.say');
  if (say && 'speechSynthesis' in window) say.hidden = false;
}

$('#form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!input.value.trim()) { status.textContent = '찾는 상품을 적거나 말해 주세요.'; input.focus(); return; }
  run(input.value.trim());
});
// ── 조건 단추: 누르면 찾는 말에 넣고, 다시 누르면 뺀다 ──
const wishes = $('#wishes');
const without = (s) => WISHES.reduce((t, w) => t.replace(w, ' '), s).replace(/\s+/g, ' ').trim();
const drawWishes = () => { for (const b of wishes.children) b.setAttribute('aria-pressed', String(input.value.includes(b.textContent))); };
wishes.append(...WISHES.map((w) => Object.assign(document.createElement('button'), { type: 'button', textContent: w })));
wishes.hidden = false;
wishes.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const rest = without(input.value), on = b.getAttribute('aria-pressed') !== 'true';
  const [, at, item] = rest.match(/^(\S+에서\s+)?(.*)$/);
  input.value = on ? `${at ?? ''}${b.textContent} ${item}` : rest;
  drawWishes();
  if (parse(input.value).item) run(input.value.trim()); else input.focus();
});
input.addEventListener('input', drawWishes);

shop.addEventListener('change', () => {
  store.set('shop', shop.value);
  const text = new URLSearchParams(location.search).get('q');
  if (text && !parse(text).shop) run(text, shop.value, new URLSearchParams(location.search).get('s'));
});

document.addEventListener('click', (e) => {
  const go = e.target.closest('a[data-query]');
  if (go) { remember({ query: go.dataset.query, shop: go.dataset.shop, want: current.want }); return; }
  const who = e.target.closest('[data-who]');
  if (who) { store.set('who', who.textContent); drawMine(who.textContent); return; }
  const ask = e.target.closest('a.ask');
  if (ask && ask.origin === location.origin && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    const s = new URL(ask.href).searchParams;
    if (ask.dataset.q) run(ask.dataset.q, s.get('shop'), ask.dataset.s, true, ask.pathname + ask.search);
    else run(s.get('q'), s.get('shop'), s.get('s'));
    return;
  }
  const say = e.target.closest('.say');
  if (say) {
    if (speechSynthesis.speaking) { speechSynthesis.cancel(); say.textContent = '소리로 듣기'; return; }
    const u = Object.assign(new SpeechSynthesisUtterance(say.dataset.say), { lang: 'ko-KR', rate: 0.95 });
    u.onend = u.onerror = () => { say.textContent = '소리로 듣기'; };
    say.textContent = '그만 듣기';
    speechSynthesis.speak(u);
  }
});
$('#recent button').addEventListener('click', () => { store.set('recent', []); drawRecent(); input.focus(); });
addEventListener('popstate', () => {
  const s = new URLSearchParams(location.search);
  if (location.pathname === '/' && s.get('q')) run(s.get('q'), s.get('shop'), s.get('s'), false); else location.reload();
});

// ── 말로 찾기 ─────────────────────────────────────────
const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
if (Recognition) {
  mic.hidden = false;
  let rec = null;
  const WHY = { 'not-allowed': '마이크 사용을 허용해 주세요.', 'no-speech': '말소리를 듣지 못했어요. 다시 눌러 말해 주세요.', network: '인터넷 연결을 확인해 주세요.' };
  mic.addEventListener('click', () => {
    if (rec) { rec.stop(); return; }
    speechSynthesis?.cancel();
    rec = Object.assign(new Recognition(), { lang: 'ko-KR', interimResults: true });
    let heard = '';
    status.textContent = '듣고 있어요. 찾는 상품을 말해 주세요.';
    mic.setAttribute('aria-pressed', 'true');
    rec.onresult = (e) => { heard = [...e.results].map((r) => r[0].transcript).join(' ').trim(); input.value = heard; };
    rec.onerror = (e) => { status.textContent = WHY[e.error] ?? '잘 듣지 못했어요. 다시 눌러 말해 주세요.'; };
    rec.onend = () => { rec = null; mic.setAttribute('aria-pressed', 'false'); if (heard) run(heard); };
    rec.start();
  });
}

// ── 첫 화면 ───────────────────────────────────────────
const first = new URLSearchParams(location.search);
const saved = first.get('shop') ?? store.get('shop', '쿠팡');
if ([...shop.options].some((o) => o.value === saved)) shop.value = saved;
drawRecent();
drawWishes();
drawMine();
ready(parse(first.get('q') ?? input.defaultValue));
if (first.get('q') && parse(first.get('q')).type === 'again') run(first.get('q'), null, null, false);
