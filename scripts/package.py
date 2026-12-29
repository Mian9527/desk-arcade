"""Build the portable archives on macOS or Windows using only Python's stdlib."""
import hashlib
import json
from pathlib import Path
import re
import shutil
import tarfile
import tempfile
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SERVER = ROOT / 'release'
DIST = ROOT / 'dist'
NODE = 'v24.24.0'
# https://nodejs.org/dist/v24.24.0/SHASUMS256.txt
TARGETS = {
    'windows-x64': ('win-x64.zip', '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc'),
    'macos-arm64': ('darwin-arm64.tar.gz', 'a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14'),
    'macos-x64': ('darwin-x64.tar.gz', '584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272'),
}
EXTENSIONS = {'.cjs', '.json', '.js', '.mjs', '.css', '.html', '.jpg', '.jpeg',
              '.webp', '.png', '.svg', '.ico', '.wav', '.wasm', '.md', '.txt'}


def sha256(path):
    with path.open('rb') as source:
        return hashlib.file_digest(source, 'sha256').hexdigest()


def verified_archive(name, url, digest, staging):
    archive = DIST / name
    if not archive.exists():
        tmp = staging / name
        with urllib.request.urlopen(url, timeout=90) as response:
            with tmp.open('wb') as output:
                shutil.copyfileobj(response, output)
        if sha256(tmp) != digest:
            raise ValueError(f'SHA-256 mismatch: {name}')
        tmp.replace(archive)
    elif sha256(archive) != digest:
        raise ValueError(f'SHA-256 mismatch: {archive}')
    return archive


def runtime(suffix, digest, staging):
    name = f'node-{NODE}-{suffix}'
    archive = verified_archive(name, f'https://nodejs.org/dist/{NODE}/{name}', digest, staging)
    prefix = name.split('.tar.gz')[0].removesuffix('.zip') + '/'
    if suffix.endswith('.zip'):
        with zipfile.ZipFile(archive) as src:
            return {'node.exe': src.read(prefix + 'node.exe'), 'LICENSE': src.read(prefix + 'LICENSE')}
    with tarfile.open(archive, 'r:gz') as src:
        return {Path(key).name: src.extractfile(prefix + key).read() for key in ('bin/node', 'LICENSE')}


def common_files():
    # Do not traverse the server root recursively: it can contain live player data.
    files = [SERVER / name for name in ('package.json', 'puffer-extra.json')]
    files.extend(SERVER.glob('*.cjs'))
    for folder in ('auction', 'island', 'public', 'vendor'):
        base = SERVER / folder
        if not base.is_dir() or base.is_symlink():
            raise ValueError(f'Expected release folder: {base}')
        for path in base.rglob('*'):
            if path.is_symlink():
                raise ValueError(f'Unexpected link: {path}')
            if path.is_file():
                files.append(path)
    for path in sorted(files):
        rel = path.relative_to(SERVER)
        if (path.is_symlink() or any(p.startswith(('.', 'data-')) or p in ('data', 'node_modules')
                                     for p in rel.parts[:-1]) or path.name.startswith('.')
                or (path.name not in ('LICENSE', 'THREE-LICENSE') and path.suffix not in EXTENSIONS)):
            raise ValueError(f'Unexpected release file: {rel}')
        yield rel.as_posix(), path.read_bytes()
    demo = ROOT / 'standalone' / 'practice'

    def practice_file(name):
        path = (demo / name).resolve(strict=True)
        if not path.is_relative_to(demo.resolve()):
            raise ValueError(f'Unexpected practice path: {name}')
        return path.read_bytes()

    manifest = practice_file('manifest.json')
    yield 'practice/manifest.json', manifest
    yield 'practice/assets.cjs', practice_file('assets.cjs')
    allowed = re.compile(
        r'index\.html|[a-z0-9-]+\.(mjs|css)|art/[a-z0-9-]+\.(png|webp)|sfx/[a-z0-9-]+\.wav|live/[a-z0-9-]+\.mjs'
        r'|art/u54\.svg'
        r'|showcase3d/arena/(pieces|venue|scene|motion|effects|throws|dunk|strokes|score|hud)\.mjs'
        r'|showcase3d/(player/standee-print|arena/prints/u(1|3|10|3[7-9]|4[01]))\.png')
    for name in json.loads(manifest):
        # These two virtual paths reuse public/office, already packed above.
        if name in ('showcase3d/three.js', 'showcase3d/THREE-LICENSE'):
            continue
        if not allowed.fullmatch(name):
            raise ValueError(f'Unexpected practice file: {name}')
        yield 'practice/' + name, practice_file(name)


def cloud_files(archive, staging):
    name = 'caddy_2.11.9_windows_amd64.zip'
    url = f'https://github.com/caddyserver/caddy/releases/download/v2.11.9/{name}'
    digest = 'ad93112d335ee687100c4c9f11bced16ca590377976b7fe7883882b9e797e472'
    with zipfile.ZipFile(verified_archive(name, url, digest, staging)) as src:
        add(archive, 'runtime/caddy.exe', src.read('caddy.exe'))
        add(archive, 'runtime/CADDY-LICENSE', src.read('LICENSE'))
    for key in ('Caddyfile', 'start.cjs', 'invites.cjs', 'login.html', 'README.md'):
        add(archive, key, (ROOT / 'cloud' / key).read_bytes())


def add(archive, name, data, executable=False):
    entry = zipfile.ZipInfo('desk-arcade/' + name, (2000, 1, 1, 0, 0, 0))
    entry.create_system = 3
    entry.external_attr = (0o100755 if executable else 0o100644) << 16
    archive.writestr(entry, data, compress_type=zipfile.ZIP_DEFLATED)


def build():
    version = json.loads((ROOT / 'package.json').read_text('utf-8'))['version']
    if version != json.loads((SERVER / 'package.json').read_text('utf-8'))['version']:
        raise ValueError('Mismatched package versions')
    DIST.mkdir(exist_ok=True)
    files = list(common_files())
    with tempfile.TemporaryDirectory(dir=DIST) as tmp:
        staging = Path(tmp)
        sums = []
        for target, (suffix, digest) in {**TARGETS, 'cloud-windows-x64': TARGETS['windows-x64']}.items():
            windows = target.startswith('windows-')
            engine = runtime(suffix, digest, staging)
            name = f'desk-arcade-v{version}-{target}.zip'
            with zipfile.ZipFile(staging / name, 'w') as archive:
                for key, data in files:
                    add(archive, key, data)
                if target == 'cloud-windows-x64':
                    cloud_files(archive, staging)
                else:
                    add(archive, '使用说明.txt', (ROOT / '使用说明.txt').read_bytes())
                    for action in ('启动服务器', '停止服务器'):
                        script = action + ('.cmd' if windows else '.command')
                        data = (SERVER / script).read_bytes().replace(b'\r\n', b'\n')
                        add(archive, script, data.replace(b'\n', b'\r\n') if windows else data, not windows)
                for key, data in engine.items():
                    add(archive, 'runtime/' + key, data, key == 'node')
            sums.append(f'{sha256(staging / name)}  {name}\n')
        for path in staging.glob('desk-arcade-*.zip'):
            path.replace(DIST / path.name)
        (DIST / 'SHA256SUMS.txt').write_text(''.join(sums), encoding='ascii', newline='\n')
        print(''.join(sums), end='')


if __name__ == '__main__':
    build()
