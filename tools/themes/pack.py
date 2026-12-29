"""Makes themes/*.css from the sources beside this file. Run by tools/build.sh.
shared.css holds what Aero, Luna and Classic share (":win" stands for the theme's class). url(x.woff2) is replaced by the font itself."""
import base64, pathlib, re
here = pathlib.Path(__file__).parent; out = here.parent.parent / 'themes'
shared = (here / 'shared.css').read_text()
for name in ('aero', 'metro', 'luna', 'classic'):
    css = (here / f'{name}.css').read_text()
    if name != 'metro': css = shared.replace(':win', '.' + name) + css
    css = re.sub(r'url\((\w[\w-]*\.woff2)\)', lambda m: 'url(data:font/woff2;base64,' + base64.b64encode((here / m[1]).read_bytes()).decode() + ')', css)
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S); css = re.sub(r'\n\s*', '\n', css).strip() + '\n'
    (out / f'{name}.css').write_text(css)
