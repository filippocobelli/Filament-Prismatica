# Solido — mette fflate (per i 3MF), core.js, la tavola tecnica (con le parti di Tratto) e l'export dentro app.html come sorgente del worker, poi app.js,
# e scrive il file pronto per FilamentBox.
# Uso: python3 solido/src/build.py   (dalla radice del repository)
import os
here = os.path.dirname(os.path.abspath(__file__))
root = os.path.join(here, '..', '..')
rd = lambda *p: open(os.path.join(*p), encoding='utf-8').read()
tr = os.path.join(root, 'tratto', 'src')
# sorgente del worker: fflate, core di Solido, core e tavole di Tratto (proiezioni, testo a tratto), tavola ed export di Solido
core = '\n'.join([
    '/* fflate 0.8.2 · 101arrowz · MIT */\n' + rd(tr, 'vendor', 'fflate.min.js'),
    rd(here, 'core.js'),
    rd(tr, 'core.js'),
    'self.TRATTO_FONT = ' + rd(tr, 'font-futural.json').strip() + ';',
    rd(tr, 'tavola.js'),
    rd(here, 'tavola.js'),
    rd(here, 'esporta.js'),
])
app, js = rd(here, 'app.html'), rd(here, 'app.js')
for name, part in (('core', core), ('app.js', js)):
    if '</script' in part.lower(): raise SystemExit(name + ' contiene </script')
out = app.replace('/*__CORE__*/', core, 1).replace('/*__APP__*/', js, 1)
dest = os.path.join(root, 'server', 'public', 'solido', 'index.html')
os.makedirs(os.path.dirname(dest), exist_ok=True)
open(dest, 'w', encoding='utf-8').write(out)
print('Solido scritto in', os.path.relpath(dest), len(out), 'byte')
