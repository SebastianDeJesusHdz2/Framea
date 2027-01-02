"""Build portable archives and optionally a Linux AppImage using local tools."""
import argparse
from pathlib import Path
import shutil
import subprocess
from zipfile import ZipFile, ZIP_DEFLATED

parser = argparse.ArgumentParser()
parser.add_argument('--electron', type=Path, help='Extracted Linux x64 Electron distribution')
parser.add_argument('--runtime', type=Path, help='Bare AppImage type 2 runtime for x86_64')
parser.add_argument('--desktop-only', action='store_true', help='Do not recreate the browser ZIP files')
args = parser.parse_args()
dist = Path('dist')
dist.mkdir(exist_ok=True)
assets = ['index.html', 'style.css', 'panels.js', 'player.js', 'color.js', 'compare.js', 'composition.js', 'cache.js', 'app.js', 'icon.png','annotation.js','library.js','library.css']
for system in (() if args.desktop_only else ('Windows', 'Linux')):
    with ZipFile(dist / f'Framea-0.5.0-{system}.zip','w',ZIP_DEFLATED) as archive:
        for name in assets:
            archive.write(name, 'Framea.html' if name == 'index.html' else name)
        if system == 'Windows':
            archive.writestr('Abrir Framea.cmd', '@echo off\r\nstart "" "%~dp0Framea.html"\r\n')
        else:
            archive.writestr('abrir.sh', '#!/bin/sh\nexec xdg-open "$(dirname "$0")/Framea.html"\n')

if args.electron and args.runtime:
    for name in ('ffmpeg','ffprobe','LICENSE.txt'):
        if not (args.electron / 'resources/tools' / name).is_file():
            parser.error('Faltan las herramientas FFmpeg en resources/tools')
    root = Path('build/Framea.AppDir')
    if root.exists():
        shutil.rmtree(root)
    shutil.copytree(args.electron,root/'usr/lib/framea',symlinks=True,ignore=shutil.ignore_patterns('default_app.asar'))
    shutil.copytree('build/AppDir',root/'usr/lib/framea/resources/tools/engine',symlinks=True,ignore=shutil.ignore_patterns('*.hook','AppRun*'))
    shutil.copytree('licenses',root/'usr/lib/framea/resources/tools/licenses')
    # Electron treats the executable name "electron" as a development process.
    (root/'usr/lib/framea/electron').rename(root/'usr/lib/framea/framea')
    app = root/'usr/lib/framea/resources/app'
    app.mkdir()
    for name in assets + ['main.js', 'media.js', 'preload.js','package.json','catalog.js','cinema.js','research.js','analysis-worker.js','desktop.js']:
        shutil.copy(name,app)
    shutil.copy('framea.desktop',root)
    shutil.copy('icon.png',root/'framea.png')
    (root/'.DirIcon').symlink_to('framea.png')
    launcher = root/'AppRun'
    launcher.write_text('#!/bin/sh\nexec "$APPDIR/usr/lib/framea/framea" --class=framea --name=framea "$@"\n')
    launcher.chmod(0o755)
    squash = Path('build/image.squashfs')
    subprocess.run(['mksquashfs',root,squash,'-noappend','-all-root','-no-xattrs',
                    '-comp','zstd','-Xcompression-level','10','-b','1M','-no-progress',
                    '-processors','3'],check=True)
    target = dist/'Framea-0.5.0-x86_64.AppImage'
    with target.open('wb') as dest, squash.open('rb') as source:
        dest.write(args.runtime.read_bytes())
        shutil.copyfileobj(source,dest)
    target.chmod(0o755)
