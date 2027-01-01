const BASE = 'https://www.genrank.com/api/v2';

export class ApiError extends Error {
  constructor(status, code) { super(`GenRank API ${status} ${code}`); this.status = status; this.code = code; }
}

async function get(path, key, fetcher) {
  if (!key) throw new ApiError(503, 'NO_KEY');
  let res;
  try { res = await fetcher(`${BASE}${path}`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(9_000) }); }
  catch (e) { throw new ApiError(504, e.name === 'TimeoutError' ? 'SLOW' : 'OFFLINE'); } // 느리거나 이어지지 않음
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body.code ?? 'UNKNOWN');
  return body;
}

/** 이 상품 분야에서 AI들에게 묻고 있는 질문 목록. 한도 1회. */
export async function loadQuestions(category, key, fetcher = fetch) {
  const d = await get(`/categories/${encodeURIComponent(category)}/questions?language=ko&limit=30`, key, fetcher);
  return d.questions.filter((q) => q.status === 'active' && q.weeks_measured > 0).map((q) => ({ slug: q.slug, text: q.text }));
}

/** 질문 하나의 최근 4주 답. 한도 1회. */
export const loadResult = (slug, key, fetcher = fetch) => get(`/questions/${encodeURIComponent(slug)}/results?language=ko`, key, fetcher);

/**
 * 분류에 없는 브랜드나 상품 이름을 GenRank에서 찾는다. 한도 1회.
 * 뜻만 비슷한 것(semantic)은 엉뚱한 상품일 수 있어 쓰지 않는다. 찾은 것마다 분류 key 목록을 돌려준다.
 */
export async function searchNames(name, key, fetcher = fetch) {
  const d = await get(`/entities/search?q=${encodeURIComponent(name)}&language=ko&limit=5`, key, fetcher);
  return d.entities.filter((e) => ['exact', 'alias', 'name'].includes(e.match?.kind)).map((e) => e.categories.map((c) => c.key));
}

/** 이 시각에 나와 있어야 할 한국 지수의 주 시작일. 측정이 끝나는 일요일 23시(KST)부터 새 주로 본다. */
export function expectedWeek(now) {
  const kst = new Date(now.getTime() - 14 * 3600e3);
  kst.setUTCDate(kst.getUTCDate() - kst.getUTCDay());
  return kst.toISOString().slice(0, 10);
}
