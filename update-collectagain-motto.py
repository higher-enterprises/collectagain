from pathlib import Path
for root in ('app','components'):
 for p in Path(root).rglob('*'):
  if p.suffix not in ('.tsx','.ts','.jsx','.js'): continue
  s=p.read_text(); t=s.replace('Rediscover. Collect. Connect.','connect. collect. rediscover.').replace('Rediscover. Collect. Connect','connect. collect. rediscover.')
  if t!=s: p.write_text(t); print('Updated',p)
