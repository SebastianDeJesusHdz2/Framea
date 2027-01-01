"""Package the official Electron Windows x64 ZIP from Linux."""
import subprocess
import os
import sys
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

import lief

build = Path('build')
build.mkdir(exist_ok=True)
dist = Path('dist')
dist.mkdir(exist_ok=True)
assets = ['index.html', 'app.js', 'panels.js', 'player.js', 'color.js', 'compare.js', 'composition.js', 'cache.js', 'style.css', 'icon.png', 'annotation.js','library.js','library.css','catalog.js','desktop.js','research.js','analysis-worker.js','cinema.js','main.js', 'media.js', 'preload.js', 'package.json']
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
    with ZipFile(dist / 'Framea-0.5.0-Windows-x64.zip', 'w', ZIP_DEFLATED, compresslevel=5) as target:
        for name in electron.namelist():
            if name not in ('electron.exe', 'resources/default_app.asar'):
                target.writestr('Framea/' + name, electron.read(name))
        target.write(build / 'Framea.exe', 'Framea/Framea.exe')
        for name in ('ffmpeg.exe','ffprobe.exe','LICENSE.txt'):
            target.write(build / 'windows-tools' / name, 'Framea/resources/tools/' + name)
        for name in ('mpv.exe','d3dcompiler_43.dll'):
            target.write(build/'winmpv'/name, 'Framea/resources/tools/engine/'+name)
        for item in Path('licenses').iterdir():
            target.write(item,'Framea/resources/tools/licenses/'+item.name)
        for name in assets:
            target.write(name, 'Framea/resources/app/' + name)

with ZipFile(dist / 'Framea-0.5.0-Windows-x64.zip') as archive:
    archive.extractall(build / 'installer')
root = build / 'installer/Framea'
with (build/'uninstall.nsh').open('w') as cleanup:
    for item in sorted(root.rglob('*'),reverse=True):
        action = 'RMDir' if item.is_dir() else 'Delete'
        relative = str(item.relative_to(root)).replace('/',chr(92))
        print(f'{action} "$INSTDIR{chr(92)}{relative}"',file=cleanup)
subprocess.run(['magick','icon.png','-define','icon:auto-resize=256,128,64,48,32,16',build / 'icon.ico'],check=True)
subprocess.run(['makensis','-V2','installer.nsi'],check=True)
