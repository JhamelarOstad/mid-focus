"""Makes themes/*.css from the sources beside this file. Run by tools/build.sh.
shared.css holds what all of them but Metro share (":win" stands for the theme's class). url(x.woff2) and url(x.webp) are replaced by the file itself."""
import base64, pathlib, re
here = pathlib.Path(__file__).parent; out = here.parent.parent / 'themes'
shared = (here / 'shared.css').read_text()
def pixels(m):
    """icon(name) becomes a picture made of the squares in icons.txt."""
    rows = next(b for b in (here / 'icons.txt').read_text().strip().split('\n\n') if b.startswith(m[1] + '\n')).split('\n')[1:]
    d = ''.join(f'M{r.start()} {y}h{r.end() - r.start()}v1H{r.start()}z' for y, row in enumerate(rows) for r in re.finditer('#+', row))
    return f"url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {len(rows[0])} {len(rows)}' shape-rendering='crispEdges'%3E%3Cpath d='{d}'/%3E%3C/svg%3E\")"
for name in ('aero', 'metro', 'luna', 'classic', 'skeuo', 'material', 'flat', 'bw', 'brick', 'terminal', 'web'):
    css = (here / f'{name}.css').read_text()
    if name != 'metro': css = shared.replace(':win', '.' + name) + css
    css = re.sub(r'icon\((\w+)\)', pixels, css)
    css = re.sub(r'url\((\w[\w-]*\.(woff2|webp))\)', lambda m: f'url(data:{"font" if m[2] == "woff2" else "image"}/{m[2]};base64,' + base64.b64encode((here / m[1]).read_bytes()).decode() + ')', css)
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S); css = re.sub(r'\n\s*', '\n', css).strip() + '\n'
    (out / f'{name}.css').write_text(css)
