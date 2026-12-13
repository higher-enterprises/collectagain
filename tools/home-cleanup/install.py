from pathlib import Path
from shutil import copy2
import re
changes=[]
p=Path('components/browse-page.tsx'); s=p.read_text(); t,n=re.subn(r'<section className="editorial">.*?</section>', '{/* Collector promotions temporarily hidden for silent launch. */}',s,flags=re.S)
if n!=1: raise SystemExit('Expected one editorial section; no files changed')
t,n=re.subn(r'<Link className="outline" href="/my-collection">Showcase your collection</Link>', '',t)
if n!=1: raise SystemExit('Expected collection hero link; no files changed')
changes.append((p,t))
p=Path('app/(site)/page.tsx'); s=p.read_text()
if s.count('<PublicCollections/>')!=1: raise SystemExit('Expected one PublicCollections component; no files changed')
t=s.replace('<PublicCollections/>','').replace("import PublicCollections from '@/components/public-collections';",'')
changes.append((p,t))
for p,t in changes:
    backup=p.with_name(p.name+'.pre-home-cleanup.bak')
    if not backup.exists(): copy2(p,backup)
    p.write_text(t)
    print('Updated',p)
