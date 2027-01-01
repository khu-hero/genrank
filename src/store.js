// GenRank 응답을 저장해 두고 쓰고, 새 주 측정이 나오면 다시 읽어 바꾼다.
//   1) 화면을 열 때: 저장한 것을 바로 보여 주고, 지난주 것이면 뒤에서 새로 읽는다. (pickOf)
//   2) 아무도 안 열어도: 일요일 밤과 월요일에 정해진 시각마다 모든 코너를 확인한다. (refreshWeek, wrangler.jsonc의 crons)
import SEED from '../data/seed.json' with { type: 'json' };
import { ApiError, expectedWeek, loadQuestions, loadResult } from './genrank.js';
import { buildPick } from './pick.js';

export const LIST_TTL = 14 * 86400;
const PICK_TTL = 60 * 86400;
const RETRY_MS = 30 * 60e3;

const memory = new Map();  // KV와 같은 키 → 값
const loading = new Map(); // 같은 자료를 동시에 두 번 읽지 않게
const tried = new Map();   // 새 주 자료를 마지막으로 찾아본 시각

/** 이번 주 측정인지. told(이름이 헷갈린다고 알린 답의 수)가 없던 때 저장한 자료도 다시 읽는다. */
export const isFresh = (pick, now = new Date()) => pick.week >= expectedWeek(now) && 'told' in pick;

export async function read(k, env) {
  if (memory.has(k)) return memory.get(k);
  const v = await env.STORE?.get(k, 'json').catch(() => null);
  if (v) memory.set(k, v);
  return v ?? null;
}

export function fill(k, ttl, env, load) {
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
export async function allow(env, ip) {
  if (env.LIMIT && !(await env.LIMIT.limit({ key: ip })).success) throw new ApiError(429, 'TOO_MANY');
}

const loadPick = (slug, env) => fill(`pick:${slug}`, PICK_TTL, env, async () => buildPick(await loadResult(slug, env.GENRANK_API_KEY)));

export async function questionsOf(key, env, ip) {
  const k = `list:${key}`, have = await read(k, env);
  if (have) return have;
  try {
    if (env.GENRANK_API_KEY) await allow(env, ip);
    return await fill(k, LIST_TTL, env, () => loadQuestions(key, env.GENRANK_API_KEY));
  } catch (e) {
    if (SEED.questions[key]) return SEED.questions[key];
    throw e;
  }
}

/** 저장한 답. 없으면 null, 지난주 것이면 그대로 돌려주면서 뒤에서 새로 읽는다. */
export async function savedPick(slug, env, ctx) {
  const k = `pick:${slug}`, have = (await read(k, env)) ?? SEED.picks[slug] ?? null;
  if (env.GENRANK_API_KEY && !(have && isFresh(have)) && Date.now() - (tried.get(k) ?? 0) > RETRY_MS) {
    tried.set(k, Date.now());
    ctx.waitUntil(loadPick(slug, env).catch((e) => console.error(k, e.message)));
  }
  return have;
}

/** 질문 하나의 답. 저장한 것이 없으면 지금 읽는다. */
export async function pickOf(slug, env, ip, ctx) {
  const k = `pick:${slug}`, have = (await read(k, env)) ?? SEED.picks[slug];
  if (have) return savedPick(slug, env, ctx);
  if (env.GENRANK_API_KEY) await allow(env, ip);
  return loadPick(slug, env);
}

/** 새 주 측정이 나왔으면 모든 코너의 답을 차례로 다시 읽는다. 이미 이번 주 것이면 부르지 않는다. */
export async function refreshWeek(slugs, env, now = new Date()) {
  let fetched = 0;
  for (const slug of slugs) {
    const have = await env.STORE?.get(`pick:${slug}`, 'json').catch(() => null);
    if (have && isFresh(have, now)) continue;
    memory.delete(`pick:${slug}`);
    try { await loadPick(slug, env); fetched++; } catch (e) { console.error(slug, e.message); if (e.code === 'QUOTA_EXCEEDED') break; }
  }
  return fetched;
}
