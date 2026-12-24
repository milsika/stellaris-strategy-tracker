# Builds the page from src/ and puts it, compressed, where the program expects it: python3 make.py
# After this: "dotnet build -c Release" in app/, then makensis with setup/setup.nsi (see docs/BUILDING.md).
import gzip, os, subprocess, sys
A = os.path.dirname(os.path.abspath(__file__))
os.makedirs(os.path.join(A, 'out'), exist_ok=True)
subprocess.run([sys.executable, os.path.join(A, 'build.py'), os.path.join(A, 'out', 'index.html')], check=True)
for src, dst in [('out/index.html', 'app/res/index.html.gz'), ('app/res/check.js', 'app/res/check.js.gz')]:
    with open(os.path.join(A, src), 'rb') as f, open(os.path.join(A, dst), 'wb') as g:
        g.write(gzip.compress(f.read(), 9, mtime=0))
    print(dst)
