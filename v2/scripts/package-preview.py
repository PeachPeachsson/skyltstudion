"""Build the standalone, static /skyltstudionv2/ test site in a new directory."""
import sys
from pathlib import Path
from shutil import copy2

root = Path(__file__).resolve().parents[2]
site = Path(sys.argv[1])
site.mkdir(parents=True, exist_ok=False)
files = [root / 'favicon.svg', root / 'v2/bildbibliotek.json', root / 'v2/bildbibliotek.html']
for folder in ['v2/src', 'v2/vendor', 'v2/grafik']:
    files.extend(p for p in (root / folder).iterdir() if p.suffix in {'.js', '.css', '.svg', '.png'})
files.extend(p for p in (root / 'assets').iterdir() if p.suffix in {'.svg', '.png', '.otf', '.ttf', '.txt'} or p.name in {
    'studio-updates.js', 'gift-background.js', 'message-layout.js', 'winter-backgrounds.js', 'snowflake-paths.js'
})
for source in files:
    dest = site / source.relative_to(root)
    dest.parent.mkdir(parents=True, exist_ok=True)
    copy2(source, dest)

entry = (root / 'v2/index.html').read_text()
entry = entry.replace('<head>', '<head><meta name="skyltstudion-test" content="static"><meta name="robots" content="noindex">')
entry = entry.replace('Lokal förhandsvisning', 'Testversion').replace('../favicon.svg', './favicon.svg').replace('./src/', './v2/src/')
(site / 'index.html').write_text(entry)
