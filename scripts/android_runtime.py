"""Stage the existing LAN release plus verified Android executables for Gradle."""
from concurrent.futures import ThreadPoolExecutor
import io
import json
from pathlib import Path
import shutil
import struct
import sys
import tarfile
import tempfile
import time
import urllib.request
import zipfile

from package import ROOT, SERVER, common_files, sha256

ANDROID = ROOT / 'android'
CACHE = ANDROID / '.runtime'
LOCK = json.loads((ANDROID / 'runtime.json').read_text('utf-8'))
REPO = 'https://packages.termux.dev/apt/termux-main/'
ABIS = {'aarch64': 'arm64-v8a', 'x86_64': 'x86_64'}
# Only package the dependencies of the Node executable. These are the original
# file paths in the .deb and the names requested by the Android ELF loader.
LIBS = {
    'bin/node': 'libarcadenode.so',
    'lib/libc++_shared.so': 'libc++_shared.so',
    'lib/libcares.so': 'libcares.so',
    'lib/libcrypto.so.4': 'libcrypto.so.4',
    'lib/libssl.so.4': 'libssl.so.4',
    'lib/libicudata.so.79.1': 'libicudata.so.79',
    'lib/libicui18n.so.79.1': 'libicui18n.so.79',
    'lib/libicuuc.so.79.1': 'libicuuc.so.79',
    'lib/libsqlite3.so.3.55.0': 'libsqlite3.so',
    'lib/libz.so.1.4': 'libz.so.1',
}


def fetch(url, filename, digest):
    target = CACHE / filename
    if not target.is_file():
        with tempfile.TemporaryDirectory(dir=CACHE) as tmp:
            path = Path(tmp) / 'download'
            for attempt in range(3):
                try:
                    with urllib.request.urlopen(url, timeout=90) as response, path.open('wb') as out:
                        shutil.copyfileobj(response, out)
                    break
                except OSError:
                    if attempt == 2:
                        raise
                    time.sleep(2 ** attempt)
            if sha256(path) != digest:
                raise ValueError(f'Unexpected SHA-256 for {url}')
            path.replace(target)
    if sha256(target) != digest:
        raise ValueError(f'Bad cached file: {target}')
    return target


def payload(deb):
    # A .deb is an ar archive. Read just data.tar.*, never run maintainer scripts.
    with deb.open('rb') as f:
        if f.read(8) != b'!<arch>\n':
            raise ValueError(deb)
        while header := f.read(60):
            size = int(header[48:58])
            if header.startswith(b'data.tar.'):
                return tarfile.open(fileobj=io.BytesIO(f.read(size)), mode='r:*')
            f.seek(size + size % 2, 1)
    raise ValueError(f'Missing data archive in {deb}')


def apk_name(soname):
    # Android only installs lib*.so. Use equal-length names so offsets stay valid.
    library, sep, suffix = soname.partition('.so.')
    return f'{library}_{suffix}.so' if sep else soname


def relocate(data, arch, name):
    """Resolve dependencies from the install directory even without LD_LIBRARY_PATH."""
    if data[:6] != b'\x7fELF\x02\x01' or struct.unpack_from('<H', data, 18)[0] != {'aarch64': 183, 'x86_64': 62}[arch]:
        raise ValueError(f'Unexpected ELF for {arch}: {name}')
    offset, = struct.unpack_from('<Q', data, 32)
    stride, count = struct.unpack_from('<HH', data, 54)
    loads, dynamic = [], {}
    for i in range(count):
        kind, _, pos, addr, _, size, _, align = struct.unpack_from('<II6Q', data, offset + stride * i)
        if kind == 1 and (align < 16384 or (pos - addr) % 16384):
            raise ValueError(f'{name} does not support 16 KB pages')
        if kind == 1:
            loads.append((pos, addr, size))
        elif kind == 2:
            dynamic = dict(struct.iter_unpack('<QQ', data[pos:pos + size]))

    # Only edit .dynstr, never code, symbols, offsets or the program headers.
    string_address, length = dynamic[5], dynamic[10]  # DT_STRTAB, DT_STRSZ
    start = next(pos + string_address - addr for pos, addr, size in loads
                 if addr <= string_address < addr + size)
    strings = data[start:start + length]
    for soname in LIBS.values():
        strings = strings.replace(soname.encode() + b'\0', apk_name(soname).encode() + b'\0')
    if 29 in dynamic:  # DT_RUNPATH
        path = dynamic[29]
        end = strings.index(b'\0', path)
        if set(strings[path:end].split(b':')) != {b'/data/data/com.termux/files/usr/lib'}:
            raise ValueError(f'Unexpected RUNPATH for {name}')
        strings = strings[:path] + b'$ORIGIN'.ljust(end - path, b'\0') + strings[end:]
    if len(strings) != length:
        raise ValueError(f'Invalid ELF string table in {name}')
    return data[:start] + strings + data[start + length:]


def stage_runtime(out, notices):
    def download(job):
        arch, pattern = job
        path = pattern.format(arch=arch)
        return arch, fetch(REPO + path, path.split('/')[-1].replace(':', '-'), LOCK['packages'][pattern][arch])

    jobs = [(arch, pattern) for arch in ABIS for pattern in LOCK['packages']]
    with ThreadPoolExecutor(max_workers=4) as workers:
        for arch, package in workers.map(download, jobs):
            dest = out / ABIS[arch]
            dest.mkdir(parents=True, exist_ok=True)
            with payload(package) as archive:
                for item in archive:
                    if not item.isfile():
                        continue
                    key = item.name.removeprefix('./data/data/com.termux/files/usr/')
                    if key in LIBS:
                        data = archive.extractfile(item).read()
                        (dest / apk_name(LIBS[key])).write_bytes(relocate(data, arch, key))
                    elif key.startswith('share/doc/') and key.endswith('/copyright') and arch == 'aarch64':
                        (notices / (key.split('/')[-2] + '.txt')).write_bytes(archive.extractfile(item).read())
        for abi in ABIS.values():
            missing = {apk_name(name) for name in LIBS.values()} - {p.name for p in (out / abi).iterdir()}
            if missing:
                raise ValueError(f'Missing {abi} libraries: {missing}')
        for name, entry in LOCK['licenses'].items():
            source = fetch(entry['url'], entry['sha256'] + '.txt', entry['sha256'])
            shutil.copyfile(source, notices / (name + '.txt'))
    shutil.copyfile(ANDROID / 'runtime.json', notices / 'runtime.json')
    (notices / 'NOTICE.txt').write_text(
        'Node.js and dependencies from https://github.com/termux/termux-packages\n'
        'Modified library names and RUNPATH for Android APK packaging.\n'
        'OpenSSL Project, LLVM libc++, Unicode ICU, c-ares, zlib, SQLite (public domain).\n'
        'QR codes by ZXing https://github.com/zxing/zxing\n'
        'Game dependencies and their notices are also included in arcade.zip.\n', encoding='utf-8')


def build(out):
    CACHE.mkdir(exist_ok=True)
    version = json.loads((SERVER / 'package.json').read_text('utf-8'))['version']
    if version != json.loads((ROOT / 'package.json').read_text('utf-8'))['version']:
        raise ValueError('Mismatched package versions')
    out.parent.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory(dir=out.parent) as tmp:
        staging = Path(tmp) / 'bundle'
        assets = staging / 'assets'
        notices = assets / 'notices'
        notices.mkdir(parents=True)
        stage_runtime(staging / 'jniLibs', notices)
        game = assets / 'arcade.zip'
        with zipfile.ZipFile(game, 'w') as archive:
            archive.writestr(zipfile.ZipInfo('android.cjs', (2000, 1, 1, 0, 0, 0)),
                             (ANDROID / 'host.cjs').read_bytes())
            for name, data in common_files():
                entry = zipfile.ZipInfo(name, (2000, 1, 1, 0, 0, 0))
                archive.writestr(entry, data, compress_type=zipfile.ZIP_DEFLATED)
        (assets / 'arcade.sha256').write_text(sha256(game), encoding='ascii')
        art = staging / 'res' / 'drawable-nodpi'
        art.mkdir(parents=True)
        for name in ['art/launch.jpg', 'art/city.jpg', 'thumbs/mahjong.webp', 'thumbs/gdy.webp', 'thumbs/island.webp']:
            shutil.copyfile(SERVER / 'public' / name, art / Path(name).name)
        if out.exists():
            shutil.rmtree(out)
        staging.replace(out)


if __name__ == '__main__':
    destination = ANDROID / 'build' / 'generated' / 'arcade'
    if len(sys.argv) != 2 or Path(sys.argv[1]).resolve() != destination.resolve():
        sys.exit('Run the Android prepareArcade Gradle task.')
    build(destination)
