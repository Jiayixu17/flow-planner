"""Only publish the three frontend files; never copy SQLite or credentials."""
from pathlib import Path
from shutil import copyfile
root = Path(__file__).resolve().parents[1]
output = root / 'public'
output.mkdir(exist_ok=True)
for name in ('index.html', 'app.js', 'styles.css'):
    copyfile(root / name, output / name)
