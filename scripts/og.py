# 분야마다 다른 공유 그림(public/og/*.png)을 public/og.png 위에 그린다.
# 사용: node -e "import('./src/lexicon.js').then(m=>console.log(JSON.stringify([...m.CATEGORIES].map(([k,v])=>[k.slice(9),v[0]]))))" | python3 scripts/og.py Pretendard-ExtraBold.otf Pretendard-SemiBold.otf
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).parent.parent / 'public'
base = Image.open(root / 'og.png').convert('RGB')
bg, ink = base.getpixel((40, 300)), (29, 20, 41)
heavy, semi = sys.argv[1:3]
(root / 'og').mkdir(exist_ok=True)
for key, noun in json.load(sys.stdin):
    im = base.copy(); d = ImageDraw.Draw(im)
    d.rectangle([60, 110, 840, 340], fill=bg)      # 제목 자리
    d.rectangle([85, 390, 780, 440], fill='white') # 찾는 말 자리
    size = 84
    while d.textlength(f'{noun},', ImageFont.truetype(heavy, size)) > 740: size -= 4
    d.text((70, 118), f'{noun},', font=ImageFont.truetype(heavy, size), fill='white')
    d.text((70, 212), 'AI 6곳은 뭐라고 했을까?', font=ImageFont.truetype(heavy, 62), fill='white')
    d.text((70, 300), '늘 묻는 AI가 놓친 이름까지 보여 드려요.', font=ImageFont.truetype(semi, 25), fill='white')
    d.text((95, 414), f'{noun} 추천해줘', font=ImageFont.truetype(semi, 21), fill=ink, anchor='lm')
    im.quantize(64, dither=Image.Dither.NONE).save(root / 'og' / f'{key}.png', optimize=True)
