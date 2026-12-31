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
for slug, name in {'gpt': 'GPT', 'claude': 'Claude', 'gemini': 'Gemini', 'google-ai': '구글 AI', 'naver-briefing': '네이버 브리핑', 'naver-ai-tab': '네이버 AI탭'}.items():
    im = base.copy(); d = ImageDraw.Draw(im)
    d.rectangle([0, 100, 1200, 630], fill=bg)
    im.paste(base.crop((845, 110, 1100, 374)).resize((459, 475), Image.LANCZOS), (720, 155))
    size = 88
    while d.textlength(f'{name}만 쓰면', font=ImageFont.truetype(heavy, size)) > 640: size -= 2
    f = ImageFont.truetype(heavy, size)
    d.text((70, 190), f'{name}만 쓰면', font=f, fill='white'); d.text((70, 300), '놓치는 상품', font=f, fill='white')
    d.text((72, 430), '다른 AI들은 되풀이해 말했어요.', font=ImageFont.truetype(semi, 32), fill='white')
    im.quantize(64, dither=Image.Dither.NONE).save(root / 'og' / f'only-{slug}.png', optimize=True)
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
