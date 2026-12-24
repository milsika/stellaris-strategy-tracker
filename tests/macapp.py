# Looks over a macOS app made by desk/pack.py without needing a Mac: python3 tests/macapp.py "<...>/Stellaris Strategy Tracker.app"
# It cannot tell whether the app starts. It checks what can be read from the files: that the program file is a well-formed
# Mach-O for the right processor, that its signature covers the whole file and every page matches its recorded hash (this is what
# macOS itself checks before it runs a program on an Apple chip), that Info.plist and the list of sealed files match the hashes
# in the signature, that every sealed file matches its hash, and that the .NET bundle inside the program file is where the
# program expects it. Written against Apple's published layouts (cs_blobs.h), independently of the tool that made the signature.
import base64, hashlib, os, plistlib, struct, sys

MARK = bytes.fromhex('8b1202b96a61203872 7b930214d7a03213f5b9e6efae3318ee3b2dce24b36aae'.replace(' ', ''))  # stands behind the bundle's place in a .NET single-file program


def fail(text):
    print('FAIL', text)
    sys.exit(1)


def main(app):
    c = os.path.join(app, 'Contents')
    with open(os.path.join(c, 'Info.plist'), 'rb') as f:
        plist_raw = f.read()
    info = plistlib.loads(plist_raw); exe = os.path.join(c, 'MacOS', info['CFBundleExecutable'])
    if not os.access(exe, os.X_OK):
        fail('the program file cannot be run (mode bits lost)')
    with open(exe, 'rb') as f:
        b = f.read()
    magic, cpu, _, ftype, ncmds = struct.unpack_from('<IiiII', b, 0)
    if magic != 0xfeedfacf or ftype != 2:
        fail('not a 64-bit Mach-O program')
    arch = {0x0100000c: 'arm64', 0x01000007: 'x86_64'}.get(cpu, hex(cpu)); off = 32; sig = None; link = None; minos = None
    for _ in range(ncmds):
        cmd, size = struct.unpack_from('<II', b, off)
        if cmd == 0x19 and b[off + 8:off + 24].rstrip(b'\0') == b'__LINKEDIT':
            link = struct.unpack_from('<QQ', b, off + 40)
        if cmd == 0x1d:
            sig = struct.unpack_from('<II', b, off + 8)
        if cmd == 0x32:
            v = struct.unpack_from('<I', b, off + 12)[0]; minos = '%d.%d' % (v >> 16, (v >> 8) & 255)
        off += size
    if not sig:
        fail('the program file is not signed')
    if link[0] + link[1] != len(b) or sig[0] + sig[1] != len(b):
        fail('the signature is not the last thing in the file')
    print('program file: %s, %d bytes, needs macOS %s; Info.plist asks for %s' % (arch, len(b), minos, info.get('LSMinimumSystemVersion')))
    if [int(x) for x in str(info.get('LSMinimumSystemVersion', '0')).split('.')][:2] < [int(x) for x in minos.split('.')]:
        fail('Info.plist promises an older macOS than the program file can run on')

    # ---------- the signature: a list of blobs, among them one code directory for each kind of hash
    s = b[sig[0]:]; smagic, slen, count = struct.unpack_from('>III', s, 0)
    if smagic != 0xfade0cc0:
        fail('unknown signature format')
    blobs = {}
    for i in range(count):
        kind, at = struct.unpack_from('>II', s, 12 + 8 * i); blen = struct.unpack_from('>I', s, at + 4)[0]; blobs[kind] = s[at:at + blen]
    dirs = [v for k, v in blobs.items() if k == 0 or 0x1000 <= k < 0x1010]
    if not dirs:
        fail('no code directory in the signature')
    with open(os.path.join(c, '_CodeSignature', 'CodeResources'), 'rb') as f:
        seal_raw = f.read()
    for d in dirs:
        dmagic, dlen, version, flags, hash_off, ident_off, n_special, n_code, limit, hash_size, hash_type, platform, page_log = struct.unpack_from('>IIIIIIIIIBBBB', d, 0)
        if dmagic != 0xfade0c02:
            fail('unknown code directory')
        if version >= 0x20300 and struct.unpack_from('>Q', d, 56)[0]:
            limit = struct.unpack_from('>Q', d, 56)[0]
        algo = {1: 'sha1', 2: 'sha256', 3: 'sha256', 4: 'sha384'}[hash_type]; H = lambda x: hashlib.new(algo, x).digest()[:hash_size]
        ident = d[ident_off:d.index(b'\0', ident_off)].decode(); page = 1 << page_log; slot = lambda i: d[hash_off + i * hash_size:hash_off + (i + 1) * hash_size]
        if limit != sig[0]:
            fail('the signature covers %d bytes, the file has %d before it' % (limit, sig[0]))
        bad = [i for i in range(n_code) if H(b[i * page:min((i + 1) * page, limit)]) != slot(i)]
        if bad:
            fail('%d of %d pages do not match the signature (first: page %d)' % (len(bad), n_code, bad[0]))
        if ident != info['CFBundleIdentifier']:
            fail('the signature names %r, Info.plist %r' % (ident, info['CFBundleIdentifier']))
        if n_special < 3 or slot(-1) != H(plist_raw) or slot(-3) != H(seal_raw):
            fail('Info.plist or the list of sealed files does not match the signature')
        if 2 in blobs and slot(-2) != H(blobs[2]):
            fail('the requirements do not match the signature')
        print('signature (%s): %s, %s, %d pages of %d bytes all match; Info.plist and the seal match' % (algo, 'ad hoc' if flags & 2 else 'flags %#x' % flags, ident, n_code, page))

    # ---------- the seal: every other file of the app with its hash
    seal = plistlib.loads(seal_raw); listed = seal.get('files2', {}); found = set()
    for base, _, files in os.walk(c):
        for n in files:
            rel = os.path.relpath(os.path.join(base, n), c).replace(os.sep, '/')
            if rel in ('Info.plist', 'PkgInfo', '_CodeSignature/CodeResources', 'MacOS/' + info['CFBundleExecutable']):
                continue
            found.add(rel); want = listed.get(rel)
            if want is None:
                fail('a file is in the app but not in the seal: ' + rel)
            want = want['hash2'] if isinstance(want, dict) else want
            with open(os.path.join(base, n), 'rb') as f:
                if hashlib.sha256(f.read()).digest() != (want if isinstance(want, bytes) else base64.b64decode(want)):
                    fail('a file does not match the seal: ' + rel)
    if set(listed) - found:
        fail('the seal lists files the app does not have: ' + ', '.join(sorted(set(listed) - found)))
    print('seal: %d files, all match' % len(found))

    # ---------- the .NET bundle inside the program file
    at = b.find(MARK)
    if at < 8:
        fail('this is not a .NET single-file program')
    head = struct.unpack_from('<q', b, at - 8)[0]
    if not 0 < head < sig[0]:
        fail('the .NET bundle is not inside the signed part of the file')
    major, minor, n = struct.unpack_from('<IIi', b, head)
    if major not in (2, 6) or not 0 < n < 5000:
        fail('the .NET bundle cannot be read where the program expects it')
    print('.NET bundle: version %d.%d, %d files, inside the signed part' % (major, minor, n))
    print('OK   (whether it starts on a Mac is not something this can tell)')


if __name__ == '__main__':
    main(sys.argv[1].rstrip('/'))
