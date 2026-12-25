# Makes the downloads of the Linux and macOS editions: python3 desk/pack.py [folder for the results, out/desk by default]
#   StellarisStrategyTracker-<version>-linux-x64.tar.gz     the program, install.sh, uninstall.sh, README
#   StellarisStrategyTracker-<version>-macos-arm64.zip      "Stellaris Strategy Tracker.app" for Apple chips, README
#   StellarisStrategyTracker-<version>-macos-x64.zip        the same for Intel Macs
# Needs the page built first (python3 make.py) and the .NET 10 SDK. For the macOS downloads it also wants rcodesign
# (https://github.com/indygreg/apple-platform-rs, on the PATH or named by RCODESIGN), which seals the app without a Mac;
# without it the app carries only the signature the .NET SDK gives its program file, and this script says so.
import hashlib, io, os, re, shutil, struct, subprocess, sys, tarfile, zipfile, datetime

A = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(A, 'desk')
APP = 'Stellaris Strategy Tracker.app'
EXE = 'StellarisStrategyTracker'
MAC = {'osx-arm64': ('arm64', 'Macs with an Apple chip (M1 and later)', '애플 칩(M1 이후) 맥'), 'osx-x64': ('x64', 'Macs with an Intel processor', '인텔 프로세서 맥')}


def text(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def facts():
    build = text(os.path.join(A, 'build.py'))
    version, built = re.search(r"^VERSION, BUILT = '([^']+)', '([^']+)'", build, re.M).groups()
    url = re.search(r"^GITHUB = '([^']*)'", build, re.M).group(1)
    return version, built, url


def publish(rid, to):
    shutil.rmtree(to, ignore_errors=True)
    r = subprocess.run(['dotnet', 'publish', os.path.join(D, 'desk.csproj'), '-c', 'Release', '-r', rid, '-p:PublishSingleFile=true', '-p:EnableCompressionInSingleFile=true', '-o', to, '--nologo', '-v', 'q'],
                       env={**os.environ, 'DOTNET_CLI_TELEMETRY_OPTOUT': '1'}, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    if r.returncode or not os.path.isfile(os.path.join(to, EXE)):
        sys.exit('desk/pack.py: publishing for %s failed\n%s' % (rid, r.stdout))
    return os.path.join(to, EXE)


def licenses(rid):
    # what travels with every download: the fonts' licenses from the Windows setup and the .NET runtime's own two files
    out = {n: os.path.join(A, 'setup', 'licenses', n) for n in ('A2Z font OFL.txt', 'Outfit font OFL.txt', 'Onest font OFL.txt')}
    packs = os.path.join(os.path.expanduser('~'), '.nuget', 'packages', 'microsoft.netcore.app.runtime.' + rid)
    newest = sorted(os.listdir(packs), key=lambda v: [int(n) if n.isdigit() else 0 for n in re.split(r'[.-]', v)])[-1]
    out['dotnet runtime LICENSE.txt'] = os.path.join(packs, newest, 'LICENSE.TXT')
    out['dotnet runtime THIRD-PARTY-NOTICES.txt'] = os.path.join(packs, newest, 'THIRD-PARTY-NOTICES.TXT')
    return out, newest


def fill(template, **words):
    for k, v in words.items():
        template = template.replace('@' + k + '@', v)
    if re.search(r'@[A-Z_]+@', template):
        sys.exit('desk/pack.py: a word was left unfilled: ' + re.search(r'@[A-Z_]+@', template).group(0))
    return template.encode('utf-8')


def oldest(exe):
    # the oldest macOS the program file runs on, as the file itself says (LC_BUILD_VERSION)
    with open(exe, 'rb') as f:
        b = f.read(1 << 16)
    off = 32
    for _ in range(struct.unpack_from('<I', b, 16)[0]):
        cmd, size = struct.unpack_from('<II', b, off)
        if cmd == 0x32:
            v = struct.unpack_from('<I', b, off + 12)[0]
            return '%d.%d' % (v >> 16, (v >> 8) & 255)
        off += size
    sys.exit('desk/pack.py: the program file does not say which macOS it needs')


def icns():
    # an .icns file is a list of pictures, each under a four-letter name for its size; PNG data is taken as it is
    parts = b''
    for kind, size in ((b'ic11', 32), (b'ic12', 64), (b'ic07', 128), (b'ic13', 256), (b'ic08', 256), (b'ic14', 512), (b'ic09', 512)):
        with open(os.path.join(D, 'icons', '%d.png' % size), 'rb') as f:
            png = f.read()
        parts += kind + struct.pack('>I', len(png) + 8) + png
    return b'icns' + struct.pack('>I', len(parts) + 8) + parts


def tree(folder):
    # every file below a folder as (name inside, bytes, runnable?)
    out = []
    for base, dirs, files in os.walk(folder):
        dirs.sort()
        for n in sorted(files):
            p = os.path.join(base, n)
            with open(p, 'rb') as f:
                out.append((os.path.relpath(p, folder).replace(os.sep, '/'), f.read(), os.access(p, os.X_OK)))
    return out


def stamp(built):  # noon of the day before the build date: files dated in the future make tar warn where the day has not begun yet
    d = datetime.date(*(int(x) for x in built.split('-'))) - datetime.timedelta(days=1)
    return (d.year, d.month, d.day, 12, 0, 0)


def write_tar(path, top, files, built):
    import calendar
    when = calendar.timegm(stamp(built))
    with tarfile.open(path, 'w:gz', format=tarfile.PAX_FORMAT, compresslevel=6) as t:
        seen = set()
        for name, data, run in files:
            parts = (top + '/' + name).split('/')
            for i in range(1, len(parts)):
                d = '/'.join(parts[:i])
                if d not in seen:
                    seen.add(d)
                    info = tarfile.TarInfo(d); info.type = tarfile.DIRTYPE; info.mode = 0o755; info.mtime = when
                    t.addfile(info)
            info = tarfile.TarInfo(top + '/' + name); info.size = len(data); info.mode = 0o755 if run else 0o644; info.mtime = when
            t.addfile(info, io.BytesIO(data))


def write_zip(path, top, files, built):
    # the mode bits are written the way Unix zip does, so the program file is still runnable after unpacking on a Mac
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        seen = set()
        for name, data, run in files:
            parts = (top + '/' + name).split('/')
            for i in range(1, len(parts)):
                d = '/'.join(parts[:i]) + '/'
                if d not in seen:
                    seen.add(d)
                    info = zipfile.ZipInfo(d, stamp(built)); info.create_system = 3; info.external_attr = (0o40755 << 16) | 0x10
                    z.writestr(info, b'')
            info = zipfile.ZipInfo(top + '/' + name, stamp(built)); info.create_system = 3; info.external_attr = (0o100755 if run else 0o100644) << 16; info.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(info, data)


def seal(app):
    tool = os.environ.get('RCODESIGN') or shutil.which('rcodesign')
    if not tool:
        print('  rcodesign was not found: the app is not sealed as a whole, only its program file is signed (by the .NET SDK)')
        return False
    r = subprocess.run([tool, 'sign', app], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    if r.returncode or not os.path.isfile(os.path.join(app, 'Contents', '_CodeSignature', 'CodeResources')):
        sys.exit('desk/pack.py: sealing the app failed\n' + r.stdout)
    return True


def main():
    out = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(A, 'out', 'desk')
    work = os.path.join(out, 'work'); os.makedirs(work, exist_ok=True)
    version, built, url = facts()
    r = subprocess.run([sys.executable, os.path.join(D, 'page.py')], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    if r.returncode:
        sys.exit(r.stdout)
    notices = text(os.path.join(D, 'NOTICES.txt')); license = text(os.path.join(A, 'LICENSE')); made = []

    # ---------- Linux
    exe = publish('linux-x64', os.path.join(work, 'linux-x64')); extra, runtime = licenses('linux-x64')
    top = '%s-%s-linux-x64' % (EXE, version)
    with open(exe, 'rb') as f:
        files = [(EXE, f.read(), True)]
    for n in ('install.sh', 'uninstall.sh'):
        files.append((n, text(os.path.join(D, 'linux', n)).encode('utf-8'), True))
    with open(os.path.join(D, 'icons', '256.png'), 'rb') as f:
        files.append(('stellaris-strategy-tracker.png', f.read(), False))
    files += [('README.txt', fill(text(os.path.join(D, 'linux', 'README.txt')), VERSION=version, URL=url), False), ('LICENSE.txt', license.encode('utf-8'), False), ('THIRD-PARTY-NOTICES.txt', fill(notices, RUNTIME=runtime), False)]
    for n, p in sorted(extra.items()):
        with open(p, 'rb') as f:
            files.append(('licenses/' + n, f.read(), False))
    path = os.path.join(out, top + '.tar.gz'); write_tar(path, top, files, built); made.append(path)

    # ---------- macOS, once for each kind of processor
    for rid, (arch, who, who_ko) in MAC.items():
        exe = publish(rid, os.path.join(work, rid)); extra, runtime = licenses(rid); minos = oldest(exe)
        top = '%s-%s-macos-%s' % (EXE, version, arch); stage = os.path.join(work, top); shutil.rmtree(stage, ignore_errors=True)
        app = os.path.join(stage, APP); os.makedirs(os.path.join(app, 'Contents', 'MacOS')); os.makedirs(os.path.join(app, 'Contents', 'Resources', 'licenses'))
        shutil.copy2(exe, os.path.join(app, 'Contents', 'MacOS', EXE)); os.chmod(os.path.join(app, 'Contents', 'MacOS', EXE), 0o755)
        put = lambda p, b: open(p, 'wb').write(b)
        put(os.path.join(app, 'Contents', 'Info.plist'), fill(text(os.path.join(D, 'mac', 'Info.plist')), VERSION=version, MINOS=minos))
        put(os.path.join(app, 'Contents', 'PkgInfo'), b'APPL????')
        put(os.path.join(app, 'Contents', 'Resources', 'icon.icns'), icns())
        put(os.path.join(app, 'Contents', 'Resources', 'LICENSE.txt'), license.encode('utf-8'))
        put(os.path.join(app, 'Contents', 'Resources', 'THIRD-PARTY-NOTICES.txt'), fill(notices, RUNTIME=runtime))
        for n, p in sorted(extra.items()):
            shutil.copyfile(p, os.path.join(app, 'Contents', 'Resources', 'licenses', n))
        sealed = seal(app)
        put(os.path.join(stage, 'README.txt'), fill(text(os.path.join(D, 'mac', 'README.txt')), VERSION=version, URL=url, ARCH=arch, ARCHNAME=who, ARCHNAME_KO=who_ko, MINOS=minos))
        put(os.path.join(stage, 'LICENSE.txt'), license.encode('utf-8'))
        path = os.path.join(out, top + '.zip'); write_zip(path, top, tree(stage), built); made.append(path)
        print('  %s: %s' % (top, 'sealed with rcodesign' if sealed else 'not sealed'))

    shutil.rmtree(work, ignore_errors=True)
    for p in made:
        with open(p, 'rb') as f:
            b = f.read()
        print('%s  %s  (%d bytes)' % (hashlib.sha256(b).hexdigest(), os.path.basename(p), len(b)))


if __name__ == '__main__':
    main()
