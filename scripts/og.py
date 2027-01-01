# 공유 그림(public/og/*.png)을 그린다. 첫 화면, 쪽지, 상품 분야마다 한 장.
# 사용: node -e "import('./src/lexicon.js').then(m=>console.log(JSON.stringify([...m.CATEGORIES].map(([k,v])=>[k.slice(9),v[0]]))))" | python3 scripts/og.py Pretendard-Black.otf Pretendard-SemiBold.otf NanumPen.ttf
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

out = Path(__file__).parent.parent / 'public' / 'og'
out.mkdir(exist_ok=True)
heavy, semi, pen = sys.argv[1:4]
YELLOW, INK, RED, BLUE = '#ffd60a', '#17130a', '#d9230f', '#1c3fa8'
font = ImageFont.truetype

def draw(name, big, small, hand, strike=None):
    im = Image.new('RGB', (1200, 630), YELLOW); d = ImageDraw.Draw(im)
    size = 128
    while max(d.textlength(b, font(heavy, size)) for b in big) > 1060: size -= 4
    f, y = font(heavy, size), 64
    for i, b in enumerate(big):
        d.text((70, y), b, font=f, fill=INK)
        if strike and i == 1:
            w = d.textlength(strike, f); d.rectangle([66, y + size * .6, 74 + w, y + size * .6 + 14], fill=RED)
        y += int(size * 1.16)
    d.text((72, y + 14), small, font=font(semi, 34), fill=INK)
    note = Image.new('RGBA', (560, 190), '#fffdf6'); n = ImageDraw.Draw(note)
    for k in (62, 120, 178): n.line([0, k, 560, k], fill='#bcd0ea', width=3)
    n.line([58, 0, 58, 190], fill='#e98f86', width=3)
    n.text((82, 14), '엄마의 메모', font=font(semi, 24), fill='#5f5745')
    n.text((82, 48), hand, font=font(pen, 104), fill=BLUE)
    note = note.rotate(3, expand=True, resample=Image.BICUBIC); im.paste(note, (590, 420), note)
    d.text((72, 540), '빨리사', font=font(heavy, 42), fill=INK)
    im.quantize(64, dither=Image.Dither.NONE).save(out / f'{name}.png', optimize=True)

draw('home', ['진라면이요,', '신라면 말고!'], '전화로 상품 이름, 먼저 불러 보세요', '신라면', '신라면')
draw('memo', ['엄마에게', '보내는 쪽지'], '사 오실 이름을 크게 적었어요', '이거예요')
for key, noun in json.load(sys.stdin):
    draw(key, [f'{noun} 이름,', '전화로 통할까?'], 'AI가 추천한 이름을 불러 봤어요', f'{noun}?')
