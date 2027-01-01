// GenRank 질문 결과 → 화면에 보일 추천 카드. 숫자는 GenRank가 준 언급 횟수를 그대로 더하기만 한다.
import { BRANDS, KOREAN } from './names.js';

export const QUOTE_MAX = 120;
const KEEP = 12;

const AI = [
  ['openai/', 'GPT'], ['anthropic/', 'Claude'], ['google/', 'Gemini'], ['serpapi/google-ai-overview', '구글 AI'],
  ['serpapi/naver-ai-overview', '네이버 브리핑'], ['serpapi/naver-ai-mode', '네이버 AI탭'], ['x-ai/', 'Grok'], ['perplexity/', 'Perplexity'],
];
const label = (id, name) => AI.find(([k]) => id.startsWith(k))?.[1] ?? name ?? id;

export const norm = (s) => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 답변에서 링크, 표, 강조 기호를 걷어 낸다. */
export function plain(md) {
  return md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\s*\((?:\[[^\]]*\]\([^)]*\)[,;\s]*)+\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(?:\s*\[\d+(?:\s*,\s*\d+)*\])+/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/~~|[*_`]{1,3}/g, '')
    .replace(/^[ \t]*\|?[ \t:|-]*-{2,}[ \t:|-]*$/gm, '')
    .replace(/^[ \t]*\|(.*)\|[ \t]*$/gm, (_, row) => row.split('|').map((c) => c.trim()).filter(Boolean).join(' · '))
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/^[ \t]*(?:#{1,6}|>|[-•·]|\d+[.)])[ \t]+/gm, '')
    .replace(/ \| /g, ' · ')
    .replace(/[ \t]+/g, ' ');
}

/** 영문 이름이면 답변에 함께 적힌 한글 표기를 찾는다: "에비앙 (Evian)", "Evian(에비앙)" */
export function koreanName(name, text) {
  if (/[가-힣]/.test(name)) return name.replace(/\s*\([A-Za-z][^)]*\)$/, '').trim() || name;
  if (KOREAN[name]) return KOREAN[name];
  const n = esc(name).replace(/['’]/g, "['’]");
  const after = text.match(new RegExp(`${n}\\s*\\(([가-힣][가-힣0-9 ]{1,20})\\)`, 'i'))?.[1];
  const before = text.match(new RegExp(`(?:^|[\\n·:,/])\\s*([가-힣][가-힣0-9 ]{1,20}?)\\s*\\(\\s*${n}\\s*\\)`, 'i'))?.[1];
  return (after ?? before)?.trim() ?? BRANDS.reduce((t, [en, ko]) => t.replace(new RegExp(`\\b${en}\\b`, 'gi'), ko), name);
}

// 인용하지 않는 줄: AI가 말한 가격(틀리거나 지났을 수 있다), 이름만 늘어놓은 줄, 한자가 섞여 깨진 줄
const UNFIT = /\d\s*(?:만|천)?\s*원| \/ |\p{Script=Han}/u;

/** 이름이 나온 줄에서 이유가 되는 말만 짧게 옮긴다. */
export function reason(lines, names) {
  const ns = names.map(norm).filter((n) => n.length >= 2);
  const has = (s) => { const t = norm(s); return ns.some((n) => t.includes(n)); };
  for (let i = 0; i < lines.length; i++) {
    if (!has(lines[i])) continue;
    let s = lines[i];
    // "이름 (영문): 설명" 이면 설명만 남긴다.
    const m = s.match(/^(.{1,60}?)\s*(?::|：| [—–-] | · )\s*(.+)$/);
    if (m && has(m[1]) && norm(m[2]).length >= 8) s = m[2];
    else if (ns.some((n) => norm(s.replace(/\(.*?\)/g, '')).length - n.length <= 6)) {
      if (!lines[i + 1] || lines[i + 1].length < 12) continue; // 이름만 있는 제목 줄
      s = lines[i + 1];
    }
    s = s.replace(/^(?:특징|장점|추천 이유|이유)\s*:\s*/, '').trim();
    if (norm(s).length < 8 || UNFIT.test(s)) continue;
    if (s.length > QUOTE_MAX) {
      const cut = s.slice(0, QUOTE_MAX);
      const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('다.'));
      s = end >= 40 ? cut.slice(0, cut.indexOf('.', end) + 1) : `${cut.slice(0, QUOTE_MAX - 1).trimEnd()}…`;
    }
    return s;
  }
  return null;
}

/** 말한 AI가 많은 순서, 같으면 말한 횟수가 많은 순서. */
const order = (a, b) => b.n.filter(Boolean).length - a.n.filter(Boolean).length || sum(b.n) - sum(a.n) || (a.name < b.name ? -1 : 1);
const sum = (n) => n.reduce((x, y) => x + y, 0);

// 이름이 비슷하니 조심하라고 알려 준 문장인지
const WARNS = /(?:이름|발음|명칭|제품명|상품명)[^.。\n]{0,30}(?:헷갈|혼동|비슷|유사)|(?:헷갈|혼동)[^.。\n]{0,30}(?:이름|발음|명칭|제품명|상품명)/;
/** 이번 주 답 가운데 이름이 헷갈릴 수 있다고 알려 준 답이 몇 편인지 센다. */
export function countWarnings(responses) {
  const ok = responses.filter((r) => r.status === 'ok' && r.response_text).map((r) => plain(r.response_text));
  const hit = ok.filter((t) => WARNS.test(t));
  return { all: ok.length, warned: hit.length, said: hit.map((t) => t.match(WARNS)[0].slice(0, 80)).slice(0, 2) };
}

export function buildPick(result) {
  const ids = [...new Set(result.cells_4w.cells.map((c) => c.model_id))]
    .sort((a, b) => AI.findIndex(([k]) => a.startsWith(k)) - AI.findIndex(([k]) => b.startsWith(k)));
  const named = new Map(result.models.map((m) => [m.model_id, m.name]));
  const tries = ids.map((id) => Math.max(0, ...result.cells_4w.cells.filter((c) => c.model_id === id).map((c) => c.trials)));
  const answers = ids.map((id) => {
    const r = result.responses.find((x) => x.model_id === id && x.status === 'ok');
    if (!r?.response_text) return null;
    const text = plain(r.response_text);
    return { text, lines: text.split('\n').map((l) => l.trim()).filter(Boolean) };
  });
  const all = answers.map((a) => a?.text ?? '').join('\n');
  const cells = Map.groupBy(result.cells_4w.cells, (c) => c.entity_id);
  const items = result.entities.map((e) => {
    const mine = cells.get(e.id) ?? [];
    const n = ids.map((id) => mine.find((c) => c.model_id === id)?.mentions ?? 0);
    return { raw: e.name, slug: e.slug ?? null, name: koreanName(e.name, all), n };
  }).filter((x) => sum(x.n) > 0).sort(order).slice(0, KEEP);
  const crowd = (s, name) => items.filter((o) => o.name !== name && !name.includes(o.name) && norm(s).includes(norm(o.name))).length;
  return {
    question: { slug: result.question.slug, text: result.question.text },
    told: countWarnings(result.responses),
    week: result.week_start, from: result.cells_4w.from_week, to: result.cells_4w.to_week,
    ais: ids.map((id, a) => ({ label: label(id, named.get(id)), name: named.get(id) ?? id, tries: tries[a] })),
    items: items.map(({ raw, slug, name, n }) => {
      const why = [];
      for (const [a, ans] of answers.entries()) {
        const s = ans && n[a] > 0 && reason(ans.lines, [raw, name]);
        if (s && !why.some((w) => w.s === s)) why.push({ a, s });
      }
      return { name, slug, n, why: why.sort((x, y) => crowd(x.s, name) - crowd(y.s, name)).slice(0, 2) };
    }),
  };
}

