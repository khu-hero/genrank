// 말 한 문장을 구매 조건으로 바꾼다. Android 앱의 CommandEngine·ShopIntentParser·SafetyGuard와 같은 규칙이다.
// 브라우저와 서버(src/worker.js)가 함께 쓴다.

export const SHOPS = ['쿠팡', '11번가', 'G마켓', '옥션', 'SSG', '롯데ON', '네이버몰', '웹검색'];

const SHOP_WORDS = [
  ['쿠팡', '쿠\\s*팡'],
  ['11번가', '(?:11|십일)\\s*번가'],
  ['G마켓', '(?:g|지|쥐)\\s*마켓'],
  ['옥션', '(?:auction|옥\\s*션)'],
  ['SSG', '(?:ssg|쓱)(?:\\s*(?:닷컴|몰))?'],
  ['롯데ON', '(?:롯데\\s*(?:on|온)|lotte\\s*on)'],
  ['네이버몰', '네이버(?:\\s*(?:몰|쇼핑|플러스\\s*스토어|스토어)|(?=에서|로))'],
];
const JOSA = '\\s*(?:에서만|에서|으로|로|만)?(?=\\s|$|[,.!?])';

export function searchUrl(shop, query) {
  const q = encodeURIComponent(query.trim());
  switch (shop) {
    case '쿠팡': return `https://www.coupang.com/np/search?q=${q}`;
    case '11번가': return `https://search.11st.co.kr/MW/search?searchKeyword=${q}&tabId=TOTAL_SEARCH`;
    case 'G마켓': return `https://www.gmarket.co.kr/n/search?keyword=${q}`;
    case '옥션': return `https://www.auction.co.kr/n/search?keyword=${q}`;
    case 'SSG': return `https://www.ssg.com/search.ssg?target=all&query=${q}`;
    case '롯데ON': return `https://www.lotteon.com/csearch/search/search?mallId=1&platform=m&q=${q}&render=search`;
    case '네이버몰': return `https://search.shopping.naver.com/search/all?query=${q}`;
    default: return `https://www.google.com/search?q=${encodeURIComponent(`${query.trim()} 구매`)}`;
  }
}

const BLOCKED = ['필로폰', '메스암페타민', 'methamphetamine', '마약', '코카인', 'cocaine', '헤로인', 'heroin', '펜타닐', 'fentanyl', 'lsd', '엑스터시', 'mdma', '대마초', '마리화나', 'marijuana', 'thc', '케타민', 'ketamine', 'ghb', '아편', 'opium'];
// 이름에 '마약'이 들어가는 평범한 상품
const HARMLESS = /마약\s*(?:베개|방석|이불|매트리스|김밥|옥수수|계란|토스트|떡볶이)/g;
export function blockedTerm(text) {
  const t = text.toLowerCase().replace(HARMLESS, '').replace(/\s+/g, '');
  return BLOCKED.find((w) => (/^[a-z]{3}$/.test(w) ? new RegExp(`(?<![a-z])${w}(?![a-z])`).test(text.toLowerCase()) : t.includes(w))) ?? null;
}

const NUM = { 한: 1, 하나: 1, 두: 2, 둘: 2, 세: 3, 셋: 3, 네: 4, 넷: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };
const QUANTITY = /(\d{1,4}|한|두|세|네|하나|둘|셋|넷|다섯|여섯|일곱|여덟|아홉|열)\s*(개입|개|병|팩|세트|묶음|박스|봉지|봉|캔|장|롤|통|줄|켤레|포)(?:들이|짜리)?(?=\s|$|[,.!?을를만은는로])[을를만은는]?/;
const BARE_COUNT = /(?<=\s)(하나|둘|셋|넷)(?:만)?(?=\s|$)/;
const SPEC = /(\d+(?:\.\d+)?)\s*(ml|l|kg|g|mm|cm|인치|리터|킬로|그램|매|정|구)(?:짜리)?(?=\s|$|[,.!?을를])[을를]?/i;
const UNIT = { 리터: 'L', 킬로: 'kg', 그램: 'g', l: 'L', ml: 'ml', kg: 'kg', g: 'g' };
const MONEY = '(?:\\d[\\d,]*(?:\\.\\d+)?\\s*(?:만|천)?\\s*원|\\d+\\s*(?:만|천))';
const PRICE = new RegExp(`${MONEY}\\s*(?:에서|부터|~|-)?\\s*(?:${MONEY})?\\s*(?:이하|미만|밑|아래|안쪽|이내|내|이상|초과|넘는|사이|까지|정도|대|짜리)?(?:으로|로|의|에|인)?(?=\\s|$|[,.!?])`, 'g');

const COMPARE = /가격\s*비교\S*|최저가\S*|어디가\s*(?:제일\s*|가장\s*)?싸\S*|(?:제일\s*|가장\s*)?싼\s*곳\S*/g;
// 값을 따지는 말. "제일 싼", "저렴한", "가성비의"는 모두 '가성비 좋은'으로 맞춘다.
const VALUE = /(?<=^|\s)(?:(?:제일|가장)\s*)?(?:값\s*싼|안\s*비싼|비싸지\s*않은|싸고(?:\s*좋은)?|싸게|싼|저렴(?:한|하고|하게|이)?|가성비(?:가|도|의|템|갑)?(?:\s*(?:제일|가장))?(?:\s*(?:좋은|좋고|있는|괜찮은|높은|최고인|최고의|최고|갑인|갑))?)(?:\s*(?:거|것|걸)(?:로|으로)?)?(?=\s|$|[,.!?])/g;
const CHEAP = /싼|싸|저렴/;
const BEST = /(?<=^|\s)(?:제일|가장|최고의?|최고로|인기(?:\s*(?:있는|많은|좋은))?|잘\s*나가는|유명한)(?=\s|$)/;
/** 조건 단추로 넣는 말 */
export const WISHES = ['가성비 좋은', '제일 싼', '인기 있는', '제일 좋은'];
const WANTS_PICK = /추천|골라|뭐\s*(?:가|를)?\s*(?:제일\s*|가장\s*)?(?:좋|살|사|괜찮)|뭘\s*(?:살|사)|어떤\s*(?:게|거|걸|것)|좋은\s*(?:거|것|게|걸)|괜찮은\s*(?:거|것|게|걸)|(?:뭐|뭔|어떤|무슨)\s*(?:브랜드|제품)|고민/;
const AGAIN = /다시\s*(?:사|찾|주문|열)|재주문|전에\s*(?:산|샀|찾)|또\s*사/;

// 상품이 아니라 부탁하는 말
const ASKING = new RegExp([
  '추천(?:\\s*좀)?\\s*(?:해\\s*(?:줘|주세요|줄래|달라고)|부탁\\S*|받고\\s*싶\\S*|할\\s*만한\\S*|템)?', '골라\\s*(?:줘|주세요|줄래)?',
  '뭐\\s*(?:가|를)?\\s*(?:제일\\s*|가장\\s*)?(?:좋|살|사|괜찮)\\S*', '뭘\\s*(?:살|사)\\S*', '어떤\\s*(?:게|거|걸|것)\\S*(?:\\s*(?:좋|괜찮)\\S*)?', '뭐\\s*있\\S*',
  '(?:찾아|검색해|구매해|주문해|보여|알려|사)\\s*(?:줘|주세요|줄래|봐)\\S*', '사야\\s*(?:해|돼|되\\S*|할\\S*)', '사고\\s*싶\\S*', '살래\\S*', '살까\\S*', '구매', '주문', '검색', '고민\\S*',
  '다시', '재주문', '전에\\s*(?:산|샀던|찾은|찾았던)', '또', '괜찮은\\s*(?:거|것|게|걸)', '좋은\\s*(?:거|것|게|걸)', '(?:거|것|걸)(?=\\s|$)', '좀(?=\\s|$)', '혹시', '그냥', '요$',
].join('|'), 'g');

const tidy = (s) => s.replace(/\s+/g, ' ').replace(/^[\s.,!?:;~]+|[\s.,!?:;~]+$/g, '');

/**
 * "쿠팡에서 물맛 좋은 생수 2L 6개 추천해줘"
 * → { type: 'pick', shop: '쿠팡', want: '물맛 좋은 생수', spec: '2L', count: '6개' }
 */
export function parse(raw) {
  const text = tidy(String(raw ?? '').slice(0, 200));
  let rest = text, shop = null;
  for (const [name, word] of SHOP_WORDS) {
    const re = new RegExp(`(?:^|(?<=\\s))${word}${JOSA}`, 'i');
    if (re.test(rest)) { shop = name; rest = tidy(rest.replace(re, ' ')); break; }
  }
  const compare = rest.search(COMPARE) >= 0, value = rest.match(VALUE);
  const type = compare ? 'compare' : AGAIN.test(rest) ? 'again' : value || BEST.test(rest) || WANTS_PICK.test(rest) ? 'pick' : 'search';
  rest = rest.replace(COMPARE, ' ').replace(VALUE, ' ');
  const priced = PRICE.test(rest); PRICE.lastIndex = 0;
  rest = rest.replace(PRICE, ' ');
  const s = rest.match(SPEC);
  if (s) rest = rest.replace(s[0], ' ');
  const c = rest.match(QUANTITY) ?? rest.match(BARE_COUNT);
  if (c) rest = rest.replace(c[0], ' ');
  let want = tidy(rest.replace(ASKING, ' '));
  want = tidy(want.replace(/(?<=[가-힣]{2,})(?:을|를|은|는)$/, ''));
  const item = tidy(want.replace(/(?<=^|\s)(?:제일|가장)(?=\s)/g, ' '));
  if (want && (value || compare)) want = `가성비 좋은 ${item}`;
  return {
    text, type, shop, want, item, priced, cheap: compare || CHEAP.test(value?.join(' ') ?? ''),
    spec: s ? `${s[1]}${UNIT[s[2].toLowerCase()] ?? s[2]}` : '',
    count: c && c[1] !== '하나' ? `${NUM[c[1]] ?? c[1]}${c[2] ?? '개'}` : '',
    blocked: blockedTerm(text),
  };
}

/** 고른 상품을 쇼핑몰 검색어로 만든다. 브랜드 이름뿐이면 상품 종류를 붙인다. */
export function shopQuery(name, noun, p) {
  const vague = !/\d/.test(name) && name.split(' ').length <= 2 && noun && !name.replace(/\s/g, '').includes(noun.replace(/\s/g, ''));
  return [name, vague ? noun : '', p?.spec && !name.includes(p.spec) ? p.spec : '', p?.count ?? ''].filter(Boolean).join(' ');
}
export const directQuery = (p) => [p.item, p.spec, p.count].filter(Boolean).join(' ');
