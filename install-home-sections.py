from pathlib import Path
import re
p=Path('app/(site)/page.tsx')
s=p.read_text()
if '<HomeCollectionOpportunities' in s: print('Already installed'); raise SystemExit(0)
pattern=r'(<Suspense\b[^>]*>\s*<HomeLatestNews\s*/>\s*</Suspense>)'
if len(re.findall(pattern,s))!=1: raise SystemExit('HomeLatestNews Suspense block not found uniquely; no page changes made.')
s="import HomeCollectionOpportunities from '@/components/home/home-collection-opportunities';\nimport HomeFeaturedDealers from '@/components/home/home-featured-dealers';\n"+s
s=re.sub(pattern,r'<HomeCollectionOpportunities />\n      <Suspense fallback={null}><HomeFeaturedDealers /></Suspense>\n      \1',s,count=1)
p.with_suffix('.tsx.before-dealer-sections.bak').write_text(p.read_text())
p.write_text(s)
print('Home page updated; original saved as backup.')
