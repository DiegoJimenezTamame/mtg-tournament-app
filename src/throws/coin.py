"""Draws the two sides of the Ouphe coin: his head, and the sign on the back of his cards. Needs Pillow, numpy and Playwright.
Run from the root of the repository: python3 src/throws/coin.py"""
import base64, io, math, sys
import numpy as np
from PIL import Image, ImageFilter
from playwright.sync_api import sync_playwright
OUPHE, OUT = 'public/ouphe/skins/classic/full.png', 'src/throws/'
S = 640
RAMP = [(0, (74, 38, 10)), (.16, (104, 56, 14)), (.45, (196, 126, 28)), (.62, (232, 170, 48)), (.8, (252, 210, 98)), (1, (255, 246, 208))]
def stamp():
    im = Image.open(OUPHE).convert('RGBA').resize((1200, 1065), Image.LANCZOS)
    a = np.asarray(im).astype(float); l = (a[..., :3] @ [.35, .5, .15]) / 255
    x = [r[0] for r in RAMP]; rgb = np.stack([np.interp(l, x, [r[1][c] for r in RAMP]) for c in range(3)], -1)
    # Light from the top left, like on struck metal.
    soft = np.asarray(Image.fromarray((l * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(5))).astype(float) / 255
    rgb += ((soft - np.roll(soft, (7, 7), (0, 1)))[..., None] * 90)
    out = Image.fromarray(np.dstack([rgb.clip(0, 255), a[..., 3]]).astype('uint8')); b = io.BytesIO(); out.save(b, 'PNG'); return base64.b64encode(b.getvalue()).decode()
def disc(inside):
    beads = ''.join(f'<circle cx="{300 * math.cos(i / 60 * math.tau) * .905:.1f}" cy="{300 * math.sin(i / 60 * math.tau) * .905:.1f}" r="5.6" fill="#FCD66A" stroke="#8A5212" stroke-width="2.4"/>' for i in range(60))
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" viewBox="-300 -300 600 600"><defs><linearGradient id="r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE9A0"/><stop offset=".5" stop-color="#E3A32C"/><stop offset="1" stop-color="#A3661A"/></linearGradient><radialGradient id="f" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#F6C452"/><stop offset=".6" stop-color="#DB9A2B"/><stop offset="1" stop-color="#B87720"/></radialGradient></defs>
<circle r="294" fill="url(#r)" stroke="#101735" stroke-width="11"/>{beads}<circle r="250" fill="url(#f)" stroke="#8A5212" stroke-width="5"/>{inside}</svg>'''
SIGN = lambda r: f'M0 {-r}L{r * .66} 0L0 {r}L{-r * .66} 0Z'
TAILS = f'''<g stroke-linejoin="round"><path d="{SIGN(214)}" transform="translate(5 6)" fill="#8A5212"/><path d="{SIGN(214)}" fill="#C98722" stroke="#FFE08A" stroke-width="7"/><path d="{SIGN(186)}" fill="#A5661A"/>
<circle r="96" fill="#6B3A0D"/><circle r="78" fill="none" stroke="#8A5212" stroke-width="30" transform="translate(3 4)"/><circle r="78" fill="none" stroke="#FCD66A" stroke-width="24"/><path d="{SIGN(46)}" fill="#FFF3C4" stroke="#8A5212" stroke-width="5"/>
{''.join(f'<path d="{SIGN(24)}" transform="translate({x} {y})" fill="#FCD66A" stroke="#8A5212" stroke-width="5"/>' for x in (-150, 150) for y in (-118, 118))}</g>'''
HEADS = f'''<clipPath id="c"><rect x="-250" y="-260" width="500" height="414"/></clipPath><g clip-path="url(#c)"><image href="data:image/png;base64,{stamp()}" x="-186" y="-172" width="372"/></g>
<path d="M-196 154H196" stroke="#8A5212" stroke-width="12"/><path d="M-196 151H196" stroke="#FCD66A" stroke-width="6"/>{''.join(f'<path d="{SIGN(z)}" transform="translate({x} 192)" fill="#FCD66A" stroke="#8A5212" stroke-width="5"/>' for x, z in ((-52, 13), (0, 20), (52, 13)))}'''
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(viewport=dict(width=S, height=S))
    for name, inside in (('coin-heads', HEADS), ('coin-tails', TAILS)):
        g.set_content('<style>*{margin:0}svg{display:block}</style>' + disc(inside)); g.wait_for_timeout(200)
        im = Image.open(io.BytesIO(g.screenshot(omit_background=True))).convert('RGBA').resize((384, 384), Image.LANCZOS); im.save(f'{OUT}{name}.webp', quality=88, method=6)
    b.close()
