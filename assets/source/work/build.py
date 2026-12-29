from pathlib import Path
root=Path(__file__).resolve().parent
dest=root.parent/'outputs'
dest.mkdir(exist_ok=True)
read=lambda f:(root/f).read_text(encoding='utf-8-sig')
(dest/'Tonka Construction.html').write_text(read('index.html').replace('/*ASSETS*/',read('assets.json')).replace('/*GAME*/',read('game.js')),encoding='utf8')

