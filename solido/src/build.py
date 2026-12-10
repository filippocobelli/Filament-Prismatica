# Solido — mette fflate (per i 3MF) e core.js dentro app.html come sorgente del worker, poi app.js,
# e scrive il file pronto per FilamentBox.
# Uso: python3 solido/src/build.py   (dalla radice del repository)
import os
here = os.path.dirname(os.path.abspath(__file__))
root = os.path.join(here, '..', '..')
rd = lambda *p: open(os.path.join(*p), encoding='utf-8').read()
core = '/* fflate 0.8.2 · 101arrowz · MIT */\n' + rd(root, 'tratto', 'src', 'vendor', 'fflate.min.js') + '\n' + rd(here, 'core.js')
app, js = rd(here, 'app.html'), rd(here, 'app.js')
for name, part in (('core', core), ('app.js', js)):
    if '</script' in part.lower(): raise SystemExit(name + ' contiene </script')
out = app.replace('/*__CORE__*/', core, 1).replace('/*__APP__*/', js, 1)
dest = os.path.join(root, 'server', 'public', 'solido', 'index.html')
os.makedirs(os.path.dirname(dest), exist_ok=True)
open(dest, 'w', encoding='utf-8').write(out)
print('Solido scritto in', os.path.relpath(dest), len(out), 'byte')
