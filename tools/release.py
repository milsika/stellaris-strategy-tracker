# Makes update.json, the file by which the programs that are already installed learn of a new version (app/Fresh.cs). It is published with the other files of the release:
#   python3 tools/release.py <folder with the files of the release> <private key.pem>
# The version is the one in build.py and the notes are the ones in src/settings.js, in every language; the files are found by name. Needs node and openssl.
# It refuses a key that is not the one in app/Fresh.cs, because no published program would accept the file; --trial after the key makes it anyway, for a test.
#   python3 tools/release.py --key <private key.pem>      prints the public half as app/Fresh.cs wants it (Key)
# The private key is never part of this repository. Without it nobody, not even the owner of the release page, can make the program take a file.
import base64, hashlib, json, os, re, subprocess, sys
A = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'; rd = lambda p: open(A + p, encoding='utf-8').read()
FILES = {'windows': 'StellarisStrategyTracker-Setup-%s.exe', 'linux-x64': 'StellarisStrategyTracker-%s-linux-x64.tar.gz', 'macos-arm64': 'StellarisStrategyTracker-%s-macos-arm64.zip', 'macos-x64': 'StellarisStrategyTracker-%s-macos-x64.zip'}
SINCE = '1.13.0'  # the first version that can read this file: what came with it or earlier is no news to anybody

def public(key):
    t = subprocess.run(['openssl', 'rsa', '-in', key, '-noout', '-modulus'], check=True, capture_output=True, text=True).stdout; n = bytes.fromhex(t.strip().split('=')[1])
    t = subprocess.run(['openssl', 'rsa', '-in', key, '-noout', '-text'], check=True, capture_output=True, text=True).stdout; e = int(re.search(r'publicExponent: (\d+)', t).group(1))
    return '.'.join(base64.b64encode(b).decode() for b in (n, e.to_bytes((e.bit_length() + 7) // 8, 'big')))

def node(args, text):
    r = subprocess.run(['node', *args], input=text, capture_output=True, text=True, encoding='utf-8')
    if r.returncode: sys.exit(r.stderr)
    return r.stdout

def notes(version):
    src, out = rd('src/settings.js'), {}
    newer = lambda a, b: [int(x) for x in a.split('.')] > [int(x) for x in b.split('.')]
    for m in json.loads(rd('lang/langs.json')):
        code = m['code']; s = src
        if code != 'ko': s = json.loads(node([A + 'tr.js', A, code], json.dumps({'settings': src})))['settings']
        js = 'const LANG=%s,LANGS=[],LINKS={},VERSION="",BUILT="";const m={exports:{}};new Function("module","LANG","LANGS","LINKS","VERSION","BUILT",require("fs").readFileSync(0,"utf8"))(m,LANG,LANGS,LINKS,VERSION,BUILT);console.log(JSON.stringify(m.exports({S:{},APP:{zoom:1},esc:x=>x}).news))' % json.dumps(code)
        l = json.loads(node(['-e', js], s))
        out[code] = [[v, t] for v, t in l if newer(v, SINCE)][:6]
        if newer(version, SINCE) and (not out[code] or out[code][0][0] != version): sys.exit(f'{code}: src/settings.js does not say what is new in {version}')
    return out

def main(folder, key, trial=False):
    v, built = re.search(r"VERSION, BUILT = '([\d.]+)', '([\d-]+)'", rd('build.py')).groups(); version = v; files = {}
    if not trial and public(key) not in rd('app/Fresh.cs'): sys.exit('this is not the key in app/Fresh.cs')
    for kind, name in FILES.items():
        p = os.path.join(folder, name % version)
        if not os.path.exists(p): sys.exit('missing: ' + p)
        b = open(p, 'rb').read(); files[kind] = {'name': name % version, 'size': len(b), 'sha256': hashlib.sha256(b).hexdigest()}
    body = json.dumps({'version': version, 'date': built, 'notes': notes(version), 'files': files}, ensure_ascii=False, separators=(',', ':'))
    sig = subprocess.run(['openssl', 'dgst', '-sha256', '-sign', key], input=body.encode('utf-8'), check=True, capture_output=True).stdout
    out = os.path.join(folder, 'update.json'); open(out, 'w', encoding='utf-8', newline='\n').write(json.dumps({'body': body, 'sig': base64.b64encode(sig).decode()}, ensure_ascii=False)); print(out, os.path.getsize(out), 'bytes, version', version)

if __name__ == '__main__':
    if len(sys.argv) == 3 and sys.argv[1] == '--key': print(public(sys.argv[2]))
    elif len(sys.argv) == 3 or sys.argv[3:] == ['--trial']: main(sys.argv[1], sys.argv[2], len(sys.argv) == 4)
    else: sys.exit('usage: release.py <folder> <private key.pem> [--trial]')
