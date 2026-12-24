"""Package the official Electron Windows x64 ZIP from Linux."""
import subprocess
import sys
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

import lief

build = Path('build')
build.mkdir(exist_ok=True)
dist = Path('dist')
dist.mkdir(exist_ok=True)
assets = ['index.html', 'app.js', 'panels.js', 'style.css', 'icon.png', 'main.js', 'package.json']
with ZipFile(sys.argv[1]) as electron:
    if electron.read('version').strip() != b'45.6.1':
        raise ValueError('Se necesita Electron 45.6.1')
    binary = lief.PE.parse(electron.extract('electron.exe', build))
    resources = binary.resources_manager
    for old in list(resources.icons):
        size = old.width or 256
        icon = build / f'{size}.ico'
        subprocess.run(['magick', 'icon.png', '-resize', f'{size}x{size}', icon], check=True)
        new = lief.PE.ResourceIcon.from_serialization(icon.read_bytes())
        new.id = old.id
        new.lang = old.lang
        new.sublang = old.sublang
        resources.change_icon(old, new)
    binary.write(str(build / 'Framea.exe'))
    with ZipFile(dist / 'Framea-0.1.0-Windows-x64.zip', 'w', ZIP_DEFLATED, compresslevel=5) as target:
        for name in electron.namelist():
            if name not in ('electron.exe', 'resources/default_app.asar'):
                target.writestr('Framea/' + name, electron.read(name))
        target.write(build / 'Framea.exe', 'Framea/Framea.exe')
        for name in assets:
            target.write(name, 'Framea/resources/app/' + name)
