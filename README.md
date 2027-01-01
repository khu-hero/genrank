# 빨리사: 진라면이요, 신라면 말고

마트에 간 부모님께 전화로 상품 이름을 불러 드리기 전에, 그 이름이 수화기에서 무엇으로 들리는지 먼저 불러 보는 웹 서비스입니다.

- 바로 써 보기: https://rapidsa-ai-pick.gobek1234-lab.workers.dev
- 데이터 출처: GenRank.com

| 첫 화면 | 불러 본 결과 | 진열대 | 엄마 폰으로 보내는 쪽지 |
|---|---|---|---|
| ![첫 화면](docs/home.png) | ![결과](docs/result.png) | ![진열대](docs/shelf.png) | ![쪽지](docs/memo.png) |

## 누가, 언제 쓰나

부모님이 마트 진열대 앞에서 "라면 앞에 왔다. 이름이 뭐라고?" 하고 전화하신 자녀가 씁니다. 요즘은 뭘 살지 AI에게 묻습니다. AI의 답은 글자라서 헷갈릴 일이 없지만, 그 이름을 전화로 부르는 순간 진라면은 신라면이 됩니다.

1. AI가 추천한 이름을 마이크에 대고 부릅니다. 마이크 없이 들어 볼 수도 있습니다.
2. 내 목소리를 전화 소리로 바꿔 들려주고, 엄마가 무엇이라고 적었는지 메모지에 보여 줍니다.
3. 헷갈리면 "지게의 지읒, 진라면이요. 신라면 말고요."처럼 한 번에 통하는 말로 고쳐 줍니다.
4. 이름을 크게 적은 쪽지를 엄마 폰으로 보내거나, 장보기 목록에 담아 다음 장날에 다시 씁니다.

## 데이터에서 찾은 것

GenRank.com에서 마트 코너 12곳의 질문 17개를 받아, AI가 추천한 이름을 모두 소리로 바꿔 견주었습니다. (측정 주 2026년 12월 6일부터 12월 27일까지)

- 추천된 이름 156개 가운데 **77개는 마트에서 전화로 한 번에 통하지 않습니다.** 비슷하게 들리는 이름이 4개, 앞말까지만 들리는 이름이 15개, 길어서 못 적는 이름이 58개입니다.
- 같은 주 AI 답 102편 가운데 이름이 헷갈릴 수 있다고 알려 준 답은 **0편**입니다.
- 진라면은 48번 물어 26번, 신라면은 35번 추천되었습니다. 둘 다 자주 추천되는 이름이라 전화로 부를 일도 많습니다.

세 가지 가운데 둘은 누구나 다시 세어 볼 수 있는 사실입니다. 앞말이 같은지는 이름을 맞대면 알 수 있고, 글자 수는 표준 발음법으로 읽은 소리를 센 것입니다. 첫 화면의 "전화로 한 번에 안 통해요"에서 까닭을 누르면 이름마다 근거가 하나씩 나옵니다. 몇 글자부터, 얼마나 비슷할 때부터 안 통한다고 볼지는 이 서비스가 정한 기준입니다.

이 수는 코드에 적어 둔 값이 아니라 저장된 이번 주 자료에서 화면을 열 때마다 셉니다. GenRank.com 페이지에는 이름이 어떻게 들리는지가 없고, AI의 답에도 없습니다.

## 어떻게 정하나

- **소리:** 이름을 표준 발음법의 이어 읽기, 콧소리되기, 흐름소리되기, 거센소리되기 규칙으로 바꿉니다. 신라면은 [실라면], 진라면은 [질라면]이 됩니다.
- **거리:** 두 소리를 음절마다 맞대어 차이를 더합니다. 일반 전화는 300~3,400Hz만 보내므로, 그 위의 소리로 갈리는 ㅅ과 ㅈ 같은 자음은 더 가깝게 봅니다.
- **방향:** 덜 추천된 이름이 더 추천된 이름으로 들리는 것으로 봅니다. 익숙함의 정도를 GenRank.com의 추천 횟수로 정합니다.
- **고쳐 부르기:** 처음 갈리는 글자를 국문통화표의 낱말로 짚습니다.

얼마나 비슷하면 헷갈린다고 볼지는 이 서비스가 정한 기준입니다. 사람을 불러 잰 값이 아니라서 실제 통화와 다를 수 있으며, 화면에도 그렇게 적었습니다. 컴퓨터 크롬에서는 전화 소리로 바꾼 내 목소리를 크롬의 받아쓰기 기능에 들려주고, 실제로 무엇이라고 적는지를 먼저 따릅니다.

## 휴대폰 화면

마트에 계신 부모님과 통화하며 한 손으로 쓰는 화면이라 휴대폰을 기본으로 만들었습니다.

- **순서:** 이름, 전화기, 엄마의 메모, 고쳐 부를 말을 위에서 아래로 놓았습니다. 진열대는 안 통하는 이름을 먼저 보여 줍니다.
- **엄지가 닿는 곳:** 부르기, 진열대, 코너, 장보기로 가는 단추를 화면 아래에 붙였습니다. 문장 속 링크 말고 누르는 곳은 모두 44px 이상입니다.
- **글자와 색:** 본문은 17px이고 그보다 작은 글자는 횟수와 출처에만 씁니다. 노랑은 마트 가격표, 빨강은 안 통하는 곳, 파란 손글씨는 엄마가 적은 것에만 씁니다.
- **넓은 화면:** `public/style.css`가 휴대폰 화면이고, 달라지는 것만 `public/wide.css`에 있습니다.

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/wide.css" media="(min-width: 620px)">
```

```css
/* public/style.css: 휴대폰 아래쪽 단추. 아이폰의 홈 막대만큼 더 띄운다. */
.live .tabs { position: fixed; z-index: 5; inset: auto 0 0; display: grid; grid-template-columns: repeat(4, 1fr); background: #fff; border-top: 2px solid var(--ink); padding-bottom: env(safe-area-inset-bottom); }
/* public/wide.css: 940px부터 전화기와 메모를 나란히 */
@media (min-width: 940px) { .stage { display: grid; grid-template-columns: 1.08fr 1fr; gap: 56px; align-items: start; } }
```

320, 360, 390, 768, 1440px에서 가로로 넘치지 않는 것을 확인했습니다.

## 느릴 때, 비었을 때, 오류가 났을 때

| 느린 응답 | API 오류 |
|---|---|
| ![받아 오는 중](docs/slow.png) | ![연결 안 됨](docs/error.png) |

4.5초 안에 답이 오지 않으면 기다리는 화면을 먼저 보여 주고, 뒤에서 계속 받습니다. 오류는 까닭마다 다른 말로 알립니다. 마트 안에서 인터넷이 끊기면 화면 위에 그 사실을 알리고, 이미 받은 이름은 그대로 불러 볼 수 있습니다.

```js
// src/worker.js의 call에서 줄여 옮김: 세 경우 모두 사용자에게 화면으로 알린다
try { picks = await within(Promise.all(corner.slugs.map(/* 저장된 것이 없으면 GenRank API */)), ctx); }
catch (e) { return html(errorPage(notice, e), { status: 503, keep: false }); } // API 오류, 한도 초과, 끊김
if (!picks) return html(slowPage(notice), { keep: false });                    // 4.5초가 넘음: 4초마다 다시 연다
if (!listed.length) return html(emptyPage(notice), { keep: false });           // 빈 결과

// src/pages.js: 화면에 그대로 나오는 말
const MESSAGE = {
  QUOTA_EXCEEDED: '오늘 새로 물어볼 수 있는 양을 다 썼어요. 아래 코너는 그대로 쓸 수 있어요.',
  RATE_LIMITED: '지금 많은 분이 묻고 있어요. 1분 뒤에 다시 눌러 주세요.',
  OFFLINE: 'GenRank.com과 이어지지 않아요. 아래 코너는 저장해 둔 자료로 그대로 쓸 수 있어요.',
  SLOW: 'GenRank.com의 대답이 늦어지고 있어요. 잠시 뒤 다시 눌러 주세요.',
};
```

## 코드에서 찾아볼 곳

| 하는 일 | 파일 |
|---|---|
| 이름을 소리로 바꾸고 헷갈리는 짝 찾기, 국문통화표 | `public/ear.js` |
| 내 목소리를 전화 소리로 바꾸기, 마트 소음, 받아쓰기, 소리 그림 | `public/phone.js` |
| 화면의 움직임, 장보기 목록, 새로 오른 이름 알림, 인터넷 끊김 알림 | `public/call.js` |
| **휴대폰 화면 모양**, 넓은 화면에서 달라지는 것 | `public/style.css`, `public/wide.css` |
| 서버와 브라우저가 함께 쓰는 화면 조각, GenRank.com 링크 | `public/view.js` |
| GenRank API 부르기, 시간 제한 | `src/genrank.js` |
| **API 응답 저장과 새 주 갱신** | `src/store.js`, `wrangler.jsonc`의 `crons` |
| API 응답을 마트 진열대로 바꾸기, 코너 전체 셈 | `src/shelf.js`, `src/pick.js` |
| **주소마다 다른 제목, 설명, 공유 그림, 대표 주소** | `src/pages.js`의 `layout`, `callPage` |
| **빈 결과, 한도 초과, 느린 응답, 끊김 알림** | `src/pages.js`의 `slowPage`, `errorPage`, `emptyPage`, `src/worker.js`의 `call` |
| 주소와 사이트맵 | `src/worker.js`의 `route`, `sitemap` |
| 자동 시험 | `test/pick.test.js` |

## 주소

| 주소 | 내용 |
|---|---|
| `/` | 라면 코너에서 바로 불러 보는 첫 화면 |
| `/corner/soy-sauce` | 코너마다 하나. AI가 추천한 이름과 헷갈리는 이름 |
| `/p/food-water/food-water-best-general` | GenRank.com 질문마다 하나 |
| `/p/{분야}/{질문}/{이름}` | 상품 이름마다 하나. 그 이름이 어떻게 들리고 어떻게 불러야 하는지 |
| `/memo?i=…` | 부모님 폰에서 여는 큰 글씨 쪽지. 검색에는 나오지 않음 |

```js
// src/worker.js의 route에서 줄여 옮김: 주소마다 다른 화면을 서버에서 만든다
if (path === '/') return call(ask, { corner: CORNERS[0], kind: 'home' });
const c = path.match(/^\/corner\/([a-z-]+)$/);                                   // 카테고리
if (c) return call(ask, { corner: CORNERS.find((x) => x.id === c[1]), kind: 'corner' });
const p = path.match(/^\/p\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?(?:\/([^/]{1,80}))?$/); // 질문, 브랜드
if (p) return call(ask, { corner: cornerOf(p[1], p[2]), slug: p[2], brand: p[3], kind: 'question' });
```

이 주소들은 첫 화면의 코너, 상품 이름, "사람들이 AI에게 묻는 다른 질문"에서 눌러서 갈 수 있습니다.

모든 내용은 첫 HTML에 들어 있어 자바스크립트 없이도 읽을 수 있습니다. 주소는 `/sitemap.xml`에 모았습니다. 진열대의 "26번 추천"을 누르면 그 상품의 GenRank.com 브랜드 페이지가 열립니다. 진열대와 발견한 사실에는 질문 페이지 링크와 측정 주, 다음에 새로 받는 날을 적었습니다.

## GenRank API

| 부르는 곳 | 언제 | 저장 |
|---|---|---|
| `GET /questions/{slug}/results` | 질문을 처음 열 때, 새 주 측정이 나왔을 때 | 새 주 자료가 나올 때까지 |
| `GET /categories/{key}/questions` | 분야를 처음 열 때 | 14일 |
| `GET /entities/search` | 분류에 없는 이름을 찾을 때 | 14일 |

주소는 모두 `https://www.genrank.com/api/v2` 뒤에 붙습니다. 받은 답은 Cloudflare KV에 저장합니다. 새 주 측정이 나오는 일요일 밤부터 월요일 사이에 다섯 번, 아직 지난주 것인 질문만 새로 읽습니다. 그사이 화면을 연 사람에게는 저장된 것을 먼저 보여 주고 뒤에서 바꿉니다. API를 새로 불러야 할 때만 한 사람당 1분에 10번으로 제한합니다.

```js
// src/store.js에서 줄여 옮김: 저장한 것을 먼저 보여 주고, 지난주 것이면 뒤에서 새로 읽는다
export const isFresh = (pick, now = new Date()) => pick.week >= expectedWeek(now) && 'told' in pick;

export async function savedPick(slug, env, ctx) {
  const k = `pick:${slug}`, have = (await read(k, env)) ?? SEED.picks[slug] ?? null; // KV에서 읽기
  if (env.GENRANK_API_KEY && !(have && isFresh(have)) && Date.now() - (tried.get(k) ?? 0) > RETRY_MS) {
    tried.set(k, Date.now());
    ctx.waitUntil(loadPick(slug, env)); // API에서 읽어 KV에 저장
  }
  return have;
}

// 아무도 열지 않아도 새 주가 되면 모든 코너를 다시 읽는다. src/worker.js의 scheduled가 부른다.
export async function refreshWeek(slugs, env, now = new Date()) {
  for (const slug of slugs) {
    const have = await env.STORE?.get(`pick:${slug}`, 'json');
    if (have && isFresh(have, now)) continue; // 이미 이번 주 것이면 부르지 않는다
    await loadPick(slug, env);
  }
}
```

```jsonc
// wrangler.jsonc: 일요일 23시 20분부터 월요일 17시 20분까지 다섯 번 (UTC로 적음)
"triggers": { "crons": ["20 14,18,22 * * SUN", "20 2,8 * * MON"] }
```

## 지키는 것

- 추천 횟수를 더하기만 합니다. 품질이나 가격 순위가 아니라고 화면에 적었습니다.
- AI의 답은 120자 안쪽으로 옮기고 어느 AI의 말인지 적습니다. AI가 말한 가격은 옮기지 않습니다.
- 녹음은 기기 안에서만 쓰고 저장하거나 보내지 않습니다. 받아쓰기를 쓰는 컴퓨터 크롬에서는 그 소리를 크롬을 만든 회사가 처리합니다.
- 장보기 목록은 그 기기에만 남습니다.
- 사용자가 적은 말은 서버에 기록하지 않습니다.

## 실행

```bash
npm install
npm test
echo 'GENRANK_API_KEY=발급받은_키' > .dev.vars
npm run dev
```

배포:

```bash
npx wrangler secret put GENRANK_API_KEY
npm run deploy
```

## 밝혀 둘 것

- 이 저장소의 코드는 AI 코딩 도구(Claude Code)로 만들었습니다. 빨리사는 제가 전에 만든 [Android 앱](https://play.google.com/store/apps/details?id=com.bbang.rapidsa.assist)이고, 이 웹 서비스와 GenRank 연결은 새로 만든 것입니다. 앱도 이 서버의 `/api/pick`을 씁니다.
- 국문통화표는 [국가법령정보센터의 국문통화표](https://www.law.go.kr/LSW/flDownload.do?flSeq=102853031)를 따랐습니다.
- 글꼴은 Pretendard와 Nanum Pen Script(모두 SIL Open Font License 1.1)이며 `public/fonts/`에 사용 허가서와 함께 두었습니다.
- 데이터 출처: GenRank.com. GenRank.com이 이 서비스나 상품을 보증하지 않습니다.
