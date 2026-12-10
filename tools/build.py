import io, os, sys

BASE = '/downloads/activation'

def rd(p):
    with io.open(os.path.join(BASE, p), encoding='utf-8') as f:
        return f.read()

shell = rd('src/shell.html')
font = rd('assets/font.css')
tokens = rd('assets/tokens.css')
css = rd('src/app.css')
js = rd('src/app.js')
logo = rd('assets/logo.uri').strip()

out = (shell
       .replace('/*FONT*/', font)
       .replace('/*TOKENS*/', tokens)
       .replace('/*CSS*/', css)
       .replace('/*JS*/', js)
       .replace('__LOGO_URI__', logo))

for token in ('/*FONT*/', '/*TOKENS*/', '/*CSS*/', '/*JS*/', '__LOGO_URI__'):
    if token in out:
        print('WARN placeholder left:', token)

dst = os.path.join(BASE, 'dist/index.html')
with io.open(dst, 'w', encoding='utf-8') as f:
    f.write(out)
print('built', dst, os.path.getsize(dst), 'bytes')
