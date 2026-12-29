"""Build the offline game from the companion HTML or the original CD image."""
from pathlib import Path
import os
import sys
import subprocess

root = Path(__file__).resolve().parent
media = root / "work" / "assets.json"
if len(sys.argv) > 2:
    sys.exit('Usage: python rebuild.py [path-to-the-game.html or path-to-TONKA.ISO]')
if len(sys.argv) == 2:
    source = Path(sys.argv[1]).resolve(strict=True)
    if source == (root / 'outputs' / 'Tonka Construction.html').resolve():
        sys.exit("Choose an input file outside the build output folder.")
    if source.suffix.lower() == ".html":
        html = source.read_text(encoding="utf-8-sig")
        prefix = '<script>const media='
        suffix = ';</script><script>'
        if prefix not in html or suffix not in html:
            sys.exit("Choose the companion Tonka Construction HTML file.")
        data = html.split(prefix, 1)[1].split(suffix, 1)[0]
        if not data.startswith('{"art":') or '</' in data:
            sys.exit("This file has a different media format.")
        media.write_text(data, encoding="utf-8")
    elif source.suffix.lower() == ".iso":
        os.chdir(root)
        subprocess.run(["tar", "-xf", str(source), "-C", "work", "DATA/*.DAT", "DATA/*.WAV"], check=True)
        subprocess.run([sys.executable, "work/assets.py"], check=True)
    else:
        sys.exit("Use the supplied HTML or a 1996 Tonka Construction ISO.")
if not media.exists():
    sys.exit("Provide the companion HTML or your original ISO on the first run.")
subprocess.run([sys.executable, str(root / "work" / "build.py")], check=True)
print(root / "outputs" / "Tonka Construction.html")

