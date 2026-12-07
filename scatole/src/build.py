# Scatole — unisce librerie e core di Tratto (taglierina UMTS), core.js e app.js di Scatole dentro app.html
# e scrive il file pronto per FilamentBox.
# Uso: python3 scatole/src/build.py   (dalla radice del repository)
import os
here = os.path.dirname(os.path.abspath(__file__))
root = os.path.join(here, '..', '..')
rd = lambda *p: open(os.path.join(*p), encoding='utf-8').read()
tratto = os.path.join(root, 'tratto', 'src')
libs = '\n'.join([
    '/* Clipper 6.4.2 · Angus Johnson · Boost Software License 1.0 */\n' + rd(tratto, 'vendor', 'clipper.min.js'),
    rd(tratto, 'vendor', 'libtess.min.js'),
    '/* fflate 0.8.2 · 101arrowz · MIT */\n' + rd(tratto, 'vendor', 'fflate.min.js'),
])
core = rd(tratto, 'core.js') + '\n' + rd(here, 'core.js')
base, app, js = rd(tratto, 'printers-base.json'), rd(here, 'app.html'), rd(here, 'app.js')
for name, part in (('librerie', libs), ('core', core), ('profili', base), ('app.js', js)):
    if '</script' in part.lower(): raise SystemExit(name + ' contiene </script')
out = app.replace('/*__LIBS__*/', libs, 1).replace('/*__CORE__*/', core, 1).replace('/*__BASE__*/', base, 1).replace('/*__APP__*/', js, 1)
dest = os.path.join(root, 'server', 'public', 'scatole', 'index.html')
os.makedirs(os.path.dirname(dest), exist_ok=True)
open(dest, 'w', encoding='utf-8').write(out)
print('Scatole scritto in', os.path.relpath(dest), len(out), 'byte')
