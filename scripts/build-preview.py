#!/usr/bin/env python3
"""Single-file preview: inline CSS/JS/tree.webp; Google Fonts link only.
World runs on global three.min.js (no bloom) — sprite glow carries it."""
import base64, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
site = root / 'website'
html = (site / 'index.html').read_text()

css = (site / 'vendor/lenis.css').read_text() + '\n' + (site / 'style.css').read_text()
fonts = ('<link rel="preconnect" href="https://fonts.googleapis.com">'
         '<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..700;1,9..144,300..700'
         '&family=IBM+Plex+Mono:wght@400;500&family=Inter:wght@400;500&display=swap" rel="stylesheet">')
html = re.sub(r'<link rel="stylesheet" href="vendor/fonts\.css">', fonts, html)
html = re.sub(r'<link rel="stylesheet" href="vendor/lenis\.css">\n', '', html)
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>\n' + css + '\n</style>')

for asset in ['tree.webp', 'tree-portrait.webp']:
    data = base64.b64encode((site / 'assets' / asset).read_bytes()).decode()
    html = html.replace(f'assets/{asset}', f'data:image/webp;base64,{data}')

# Drop importmap + ESM loader; inline classic scripts in order.
html = re.sub(r'<script type="importmap">.*?</script>\n', '', html, flags=re.S)
html = re.sub(r'<script type="module" id="world-loader">.*?</script>\n', '', html, flags=re.S)
order = ['vendor/three.min.js', 'vendor/gsap.min.js', 'vendor/ScrollTrigger.min.js',
         'vendor/CustomEase.min.js',
         'vendor/lenis.min.js', 'config.js', 'scene.js', 'main.js', 'demo.js']
html = html.replace('<script src="vendor/gsap.min.js"></script>',
                    '<script src="vendor/three.min.js"></script>\n<script src="vendor/gsap.min.js"></script>')
html = html.replace('<script src="main.js"></script>',
                    '<script src="scene.js"></script>\n<script src="main.js"></script>')
for src in order:
    code = (site / src).read_text().replace('</script', '<\\/script')
    tag = f'<script src="{src}"></script>'
    if tag in html:
        html = html.replace(tag, '<script>\n' + code + '\n</script>')
    else:
        raise SystemExit('missing script tag: ' + src)
out = root / 'jiko-preview.html'
out.write_text(html)
print(out, out.stat().st_size)
