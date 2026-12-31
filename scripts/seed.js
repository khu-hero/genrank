// 자주 찾는 상품의 자료를 미리 받아 data/seed.json에 채운다. API 한도가 떨어져도 이 상품들은 바로 보인다.
// 사용: GENRANK_API_KEY=… npm run seed -- 40            (이번에 쓸 한도. 기본 40회)
//       GENRANK_API_KEY=… npm run seed -- 40 생수 휴지  (상품을 직접 고르기)
import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { expectedWeek, loadQuestions, loadResult } from '../src/genrank.js';
import { findCategory } from '../src/match.js';
import { buildPick } from '../src/pick.js';

const POPULAR = ['생수', '휴지', '원두', '세제', '강아지사료', '샴푸', '라면', '쌀', '선크림', '이어폰', '영양제', '고양이사료', '기저귀', '물티슈', '치약', '칫솔', '우유', '과자', '토너', '러닝화', '에어프라이어', '가습기', '로봇청소기', '보조배터리', '키보드', '프라이팬', '베개', '매트리스', '김치', '핸드크림'];
const key = process.env.GENRANK_API_KEY;
if (!key) throw new Error('GENRANK_API_KEY가 없습니다.');
const [limit = '40', ...picked] = process.argv.slice(2);
let left = Number(limit);
const file = new URL('../data/seed.json', import.meta.url);
const seed = JSON.parse(await readFile(file, 'utf8'));
const call = async (fn) => { left--; const v = await fn(); await wait(6500); return v; }; // 기본 한도가 분당 10회

try {
  for (const noun of picked.length ? picked : POPULAR) {
    const found = findCategory(noun);
    if (!found || left < 2) continue;
    const list = seed.questions[found.key] ?? await call(() => loadQuestions(found.key, key));
    seed.questions[found.key] = list;
    for (const q of list.slice(0, 3)) {
      if (left < 1) break;
      if (seed.picks[q.slug]?.week >= expectedWeek(new Date())) continue;
      seed.picks[q.slug] = buildPick(await call(() => loadResult(q.slug, key)));
      console.log(noun, '|', q.text, '|', seed.picks[q.slug].items[0]?.name);
    }
  }
} finally {
  await writeFile(file, JSON.stringify(seed));
  console.log(`질문 ${Object.keys(seed.picks).length}개 저장, 남은 한도 ${left}회`);
}
