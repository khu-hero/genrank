// 전화기 흉내: 마이크로 녹음한 목소리를 일반 전화 소리로 바꾸고 마트 소음을 섞는다.
// 녹음은 이 기기 안에서만 쓰고 어디에도 보내지 않는다.

const LOW = 300, HIGH = 3400;                                   // 일반 전화(협대역)가 보내는 소리의 범위, Hz
const NOISE = { home: .004, mart: .05, tasting: .11 };          // 섞는 소음의 크기
const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
const mobile = () => navigator.userAgentData?.mobile ?? /Android|iPhone|iPad|Mobile/.test(navigator.userAgent);

let ctx = null;
/** 소리는 누른 다음에만 낼 수 있어서, 단추를 누를 때 연다. */
export const audio = () => { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); return ctx; };

/** 마트 소음: 냉장고가 도는 낮은 소리, 사람들 웅성거림, 가끔 계산대 삑 소리 */
function noiseOf(c, seconds, place) {
  const rate = c.sampleRate, buf = c.createBuffer(1, Math.ceil(seconds * rate), rate), d = buf.getChannelData(0);
  let low = 0, band = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1, s = i / rate;
    low += (w - low) * .02; band += (w - band) * .25;
    d[i] = low * 2.2 + (band - low) * .5 * (1 + .7 * Math.sin(s * 5.1) * Math.sin(s * 2.3));
    if (place !== 'home' && (s + 1.1) % 1.7 < .07) d[i] += Math.sin(2 * Math.PI * 2000 * s) * .35;
  }
  const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
  const g = c.createGain(); g.gain.value = NOISE[place]; src.connect(g);
  return { src, node: g };
}

/** 목소리 → [소음] → 300~3,400Hz만 통과 → 8비트로 거칠게 → 수화기 */
function line(c, input, place, seconds) {
  const noise = noiseOf(c, seconds, place);
  let at = c.createGain(); input.connect(at); noise.node.connect(at);
  for (const [type, f] of [['highpass', LOW], ['highpass', LOW], ['lowpass', HIGH], ['lowpass', HIGH], ['lowpass', HIGH]]) {
    const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = .8; at.connect(b); at = b;
  }
  const crush = c.createWaveShaper(), curve = new Float32Array(4097);
  for (let i = 0; i < curve.length; i++) { const x = (i / 2048) - 1; curve[i] = Math.round(Math.tanh(x * 1.6) * 40) / 40; }
  crush.curve = curve; at.connect(crush);
  return { end: crush, noise: noise.src };
}

export const canRecord = () => !!(navigator.mediaDevices?.getUserMedia && globalThis.MediaRecorder && globalThis.AudioContext);

/**
 * 녹음을 시작한다. 말이 끝나고 조용해지거나 4.5초가 지나면 스스로 멈춘다.
 * 컴퓨터의 크롬처럼 받아쓰기 기능이 있으면, 전화 소리로 바꾼 목소리를 그 기능에 들려주고 무엇으로 적는지 함께 받는다.
 */
export async function record(place, onLevel, onListening) {
  const c = audio();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
  const src = c.createMediaStreamSource(stream), meter = c.createAnalyser(); meter.fftSize = 512; src.connect(meter);
  const rec = new MediaRecorder(stream), parts = [];
  rec.ondataavailable = (e) => parts.push(e.data);
  const dictation = dictate(c, src, stream, place, onListening);
  let stop; const stopped = new Promise((r) => { stop = r; });
  const wave = new Float32Array(meter.fftSize), t0 = performance.now(); let loud = 0, quiet = 0, alive = true;
  (function watch() {
    if (!alive) return;
    meter.getFloatTimeDomainData(wave);
    const level = Math.sqrt(wave.reduce((a, x) => a + x * x, 0) / wave.length), now = performance.now() - t0;
    onLevel(level);
    if (level > .02) { loud = now; quiet = 0; } else if (loud) quiet = now - loud;
    if (now > 4500 || (loud && quiet > 900)) stop(); else requestAnimationFrame(watch);
  })();
  rec.start();
  const done = stopped.then(async () => {
    alive = false;
    await new Promise((r) => { rec.onstop = r; rec.stop(); });
    const text = await dictation.finish();
    stream.getTracks().forEach((t) => t.stop()); src.disconnect();
    const voice = await c.decodeAudioData(await new Blob(parts, { type: rec.mimeType }).arrayBuffer());
    return { voice, text, silent: !loud };
  });
  return { stop, done };
}

function dictate(c, src, stream, place, onListening) {
  const none = { finish: async () => null };
  if (!Recognition || mobile()) return none;  // 휴대폰에서는 녹음과 받아쓰기가 마이크를 함께 쓰지 못한다
  try {
    const { end, noise } = line(c, src, place, 3), to = c.createMediaStreamDestination(); end.connect(to); noise.start();
    const r = new Recognition(); r.lang = 'ko-KR'; r.interimResults = true; r.maxAlternatives = 1;
    let text = null, over; const ended = new Promise((x) => { over = x; });
    r.onresult = (e) => { text = [...e.results].map((x) => x[0].transcript).join(' ').trim(); };
    r.onerror = () => over(); r.onend = () => over();
    try { r.start(to.stream.getAudioTracks()[0]); } catch { r.start(); }
    onListening?.();
    return { finish: async () => { try { r.stop(); } catch { /* 이미 끝남 */ } await Promise.race([ended, new Promise((x) => setTimeout(x, 2200))]); noise.stop(); return text; } };
  } catch { return none; }
}

/** 녹음한 목소리를 수화기에서 들리는 소리로 바꾼다. */
export async function overPhone(voice, place) {
  const off = new OfflineAudioContext(1, Math.ceil((voice.duration + .3) * voice.sampleRate), voice.sampleRate);
  const src = off.createBufferSource(); src.buffer = voice;
  const even = off.createGain(); even.gain.value = .5 / Math.max(.05, peak(voice)); src.connect(even);
  const { end, noise } = line(off, even, place, 3); end.connect(off.destination);
  src.start(.1); noise.start();
  return off.startRendering();
}
const peak = (b) => b.getChannelData(0).reduce((a, x) => Math.max(a, Math.abs(x)), 0);

export function play(buffer) {
  const c = audio(), s = c.createBufferSource(); s.buffer = buffer; s.connect(c.destination); s.start();
  return new Promise((r) => { s.onended = r; setTimeout(r, buffer.duration * 1000 + 400); });
}
/** 마이크 없이 들을 때 뒤에 깔 소음. 멈추는 함수를 돌려준다. */
export function hum(place) {
  const c = audio(), n = noiseOf(c, 3, place); n.node.connect(c.destination); n.src.start();
  return () => { try { n.src.stop(); } catch { /* 이미 멈춤 */ } };
}
export function say(text, { pitch = 1, rate = 1, volume = 1 } = {}) {
  if (!globalThis.speechSynthesis) return Promise.resolve(false);
  speechSynthesis.cancel();
  return new Promise((r) => {
    const u = Object.assign(new SpeechSynthesisUtterance(text), { lang: 'ko-KR', pitch, rate, volume });
    const ko = speechSynthesis.getVoices().find((v) => v.lang.startsWith('ko')); if (ko) u.voice = ko;
    u.onend = () => r(true); u.onerror = () => r(false); setTimeout(() => r(false), 1500 + text.length * 260);
    speechSynthesis.speak(u);
  });
}

// ── 소리 그림 ──
const N = 512;
/** 시간마다 높이별 소리 크기. 위쪽이 높은 소리다. */
function frames(buffer, columns) {
  const d = buffer.getChannelData(0), bins = N / 2, list = [];
  for (let k = 0; k < columns; k++) {
    const at = Math.floor((k / columns) * Math.max(1, d.length - N)), re = new Float32Array(N), im = new Float32Array(N);
    for (let i = 0; i < N; i++) re[i] = (d[at + i] ?? 0) * (.5 - .5 * Math.cos((2 * Math.PI * i) / N));
    fft(re, im); list.push(Float32Array.from({ length: bins }, (_, i) => re[i] ** 2 + im[i] ** 2));
  }
  return list;
}
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
    const a = (-2 * Math.PI * k) / len, c = Math.cos(a), s = Math.sin(a), q = i + k + len / 2, x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c;
    re[q] = re[i + k] - x; im[q] = im[i + k] - y; re[i + k] += x; im[i + k] += y;
  }
}
const TOP = 8000;
/** 내가 낸 소리와 수화기에서 들리는 소리를 나란히 그린다. */
export function picture(canvas, buffer, color) {
  const w = canvas.width, h = canvas.height, g = canvas.getContext('2d'), cols = Math.floor(w / 3), all = frames(buffer, cols), most = Math.max(1e-9, ...all.map((f) => Math.max(...f)));
  g.clearRect(0, 0, w, h); g.fillStyle = color;
  const step = buffer.sampleRate / N;
  all.forEach((f, x) => { for (let y = 0; y < h; y += 3) { const v = f[Math.min(N / 2 - 1, Math.round(((1 - y / h) * TOP) / step))]; g.globalAlpha = Math.max(0, Math.min(1, 1 + Math.log10(v / most + 1e-9) / 4.2)); g.fillRect(x * 3, y, 2, 2); } });
  g.globalAlpha = 1;
}
/** 가장 날카로운 소리가 난 순간, 전화가 못 보내는 높이(3,400Hz 위)에 있던 소리의 비율. 목소리가 작으면 null. */
export function lost(voice) {
  const step = voice.sampleRate / N, all = frames(voice, 120).map((f) => { let hi = 0, sum = 0; f.forEach((v, i) => { sum += v; if (i * step > HIGH) hi += v; }); return { hi, sum }; });
  const loud = Math.max(...all.map((f) => f.sum)), best = all.filter((f) => f.sum > loud * .01).sort((a, b) => b.hi / b.sum - a.hi / a.sum)[0];
  return best ? Math.round((best.hi / best.sum) * 100) : null;
}
