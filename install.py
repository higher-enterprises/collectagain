from pathlib import Path
import shutil
p=Path('components/home-catalog.tsx')
s=p.read_text(); old="href={'/catalog?'+new URLSearchParams({q:i.name})}"; new="href={'/catalog/'+encodeURIComponent(i.id)}"
if new in s: print('Homepage links already updated')
elif s.count(old)==1:
 shutil.copy2(p,p.with_suffix('.tsx.detail-backup'));p.write_text(s.replace(old,new));print('Homepage links updated')
else: raise SystemExit('Homepage source differs; no changes made to homepage.')
