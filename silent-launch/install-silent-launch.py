from pathlib import Path
import shutil
p=Path('next.config.ts')
if not p.is_file(): raise SystemExit('Run from Collect Again project root; next.config.ts not found.')
s=p.read_text()
marker='// COLLECT AGAIN SILENT LAUNCH'
if marker in s: raise SystemExit('Already installed; no changes made.')
needle='async redirects() {'
if s.count(needle)!=1: raise SystemExit('Unexpected config; no changes made. Send current next.config.ts.')
start=s.index(needle)+len(needle)
if not s[start:].lstrip().startswith('return ['): raise SystemExit('Unexpected redirects implementation; no changes made.')
pos=s.index('return [',start)+len('return [')
insert='''
            // COLLECT AGAIN SILENT LAUNCH
            ...(['community', 'tradespace', 'marketplace', 'wallet'] as const)
                .filter(section => (process.env.COLLECTAGAIN_COMING_SOON ?? 'community,tradespace,marketplace,wallet').split(',').map(v => v.trim()).includes(section))
                .map(section => ({ source: `/${section}/:path*`, destination: `/coming-soon/${section}`, permanent: false })),
'''
source=Path(__file__).resolve().parent/'app/(site)/coming-soon'
dest=Path('app/(site)/coming-soon')
if dest.exists(): raise SystemExit('Coming soon route already exists; no changes made.')
backup=Path('next.config.ts.pre-silent-launch')
if backup.exists(): raise SystemExit('Backup already exists; no changes made.')
shutil.copy2(p,backup)
try:
 shutil.copytree(source,dest)
 p.write_text(s[:pos]+insert+s[pos:])
except Exception:
 shutil.copy2(backup,p)
 if dest.exists(): shutil.rmtree(dest)
 raise
print('Installed. Original next.config.ts backed up. Restart Next.js.')
