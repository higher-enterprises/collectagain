#!/usr/bin/env python3
import argparse, json, re, time, uuid, urllib.request, urllib.parse, pathlib, hashlib
ROOT=pathlib.Path.cwd(); OUT=ROOT/'catalog-acquisition-results'; OUT.mkdir(exist_ok=True)
PLAN={'sports-cards':(2500,['baseball card','football trading card','basketball trading card']), 'coins-currency':(1500,['coin','banknote']), 'stamps':(1000,['postage stamp']), 'antiques-vintage':(500,['antique advertising','trade card']), 'books-magazines':(500,['book','magazine']), 'sports-memorabilia':(250,['baseball memorabilia','sports program']), 'comics':(250,['comic book','comic strip']), 'video-games':(150,['video game console','video game cartridge']), 'toys-figures':(150,['toy','action figure']), 'other-collectibles':(200,['postcard','collectible medal'])}
NS=uuid.UUID('bd1d85f2-1989-4d8d-bc4c-258aa5ca5c5c')
def get(url, binary=False):
 for i in range(3):
  try:
   time.sleep(.35); req=urllib.request.Request(url,headers={'User-Agent':'CollectAgainCatalog/1.0 (catalog research; respectful rate limit)'})
   with urllib.request.urlopen(req,timeout=35) as r:
    raw=r.read(25_000_001); return (raw,r.headers.get_content_type()) if binary else json.loads(raw)
  except Exception as e:
   if i==2: raise
   time.sleep(2**i)
def url(base,**q): return base+'?'+urllib.parse.urlencode(q)
def year(s):
 s=str(s or '').strip(); return int(s) if re.fullmatch(r'(18|19|20)\d{2}',s) else None
def loc(term):
 for page in range(1,101):
  d=get(url('https://www.loc.gov/pictures/search/',q=term,fo='json',sp=page,**({'co':'bbc'} if term=='baseball card' else {})))
  rows=d.get('results',[])
  if not rows: break
  for x in rows:
   try:
    link=x.get('url') or x.get('id'); link=urllib.parse.urljoin('https://www.loc.gov',link)
    detail=get(link+('&' if '?' in link else '?')+'fo=json'); item=detail.get('item',{}); rights=str(item.get('rights_advisory',''))
    if not re.search(r'no known restrictions|public domain',rights,re.I): continue
    images=item.get('image_url') or x.get('image_url') or []
    if isinstance(images,str): images=[images]
    images=[urllib.parse.urljoin('https://www.loc.gov',v) for v in images if isinstance(v,str)]
    if not images: continue
    yield dict(source='loc',source_id=link,source_url=link,name=item.get('title') or x.get('title'),image_url=images[-1],rights=rights,license='LOC rights advisory',date_raw=item.get('date'),issue_year=year(item.get('date')),subjects=item.get('subject',[]),raw=item)
   except Exception as e: print('LOC item skipped:',e,flush=True)
  if len(rows)<1: break
def met(term):
 d=get(url('https://collectionapi.metmuseum.org/public/collection/v1/search',q=term,hasImages='true',isPublicDomain='true'))
 for oid in d.get('objectIDs') or []:
  try:
   x=get(f'https://collectionapi.metmuseum.org/public/collection/v1/objects/{oid}')
   if not x.get('isPublicDomain') or not x.get('primaryImage'): continue
   a,b=x.get('objectBeginDate'),x.get('objectEndDate'); y=year(a) if a==b else None
   yield dict(source='met',source_id=str(oid),source_url=x.get('objectURL'),name=x.get('title'),image_url=x['primaryImage'],rights='Met Open Access: isPublicDomain=true',license='CC0',date_raw=x.get('objectDate'),issue_year=y,year_start=year(a),year_end=year(b),manufacturer=x.get('artistDisplayName') if x.get('artistRole','').lower() in ('manufacturer','publisher') else None,subjects=x.get('tags'),raw=x)
  except Exception as e: print('Met item skipped:',e,flush=True)
def rows():
 p=OUT/'candidates.jsonl'; return [json.loads(l) for l in p.read_text().splitlines() if l.strip()] if p.exists() else []
def collect(args):
 existing=rows(); seen={(r['source'],r['source_id']) for r in existing}; counts={k:sum(r['category']==k for r in existing) for k in PLAN}
 for cat,(target,terms) in PLAN.items():
  if args.category and cat!=args.category: continue
  cap=min(target,args.limit) if args.limit else target
  for term in terms:
   for adapter in ([loc,met] if cat=='sports-cards' else [met,loc]):
    if counts[cat]>=cap: break
    try:
     for r in adapter(term):
      key=(r['source'],r['source_id'])
      if key in seen or not isinstance(r.get('name'),str) or not r.get('source_url') or not r['image_url'].startswith('https://'): continue
      r.update(category=cat,search_term=term,approved=False,id=str(uuid.uuid5(NS,':'.join(key))),era=(r['issue_year']//10*10 if r.get('issue_year') else None))
      with (OUT/'candidates.jsonl').open('a') as f: f.write(json.dumps(r,ensure_ascii=False)+'\n')
      seen.add(key); counts[cat]+=1; print(cat,counts[cat],r['name'],flush=True)
      if counts[cat]>=cap: break
    except Exception as e: print('Source query failed:',term,e,flush=True)
  print('Category total',cat,counts[cat],flush=True)
def review():
 p=OUT/'review.json'; old={r['id']:r for r in json.loads(p.read_text())} if p.exists() else {}
 result=[]
 for r in rows():
  r={k:v for k,v in r.items() if k!='raw'}; result.append(old.get(r['id'],r))
 p.write_text(json.dumps(result,indent=2,ensure_ascii=False)); print(p)
def sql(v): return 'NULL' if v is None else "'"+str(v).replace("'","''")+"'"
def prepare():
 selected=json.loads((OUT/'review.json').read_text()); statements=['BEGIN;']; n=0
 for r in selected:
  if r.get('approved') is not True: continue
  if r['category'] not in PLAN or not r['image_url'].startswith('https://') or not r['source_url'].startswith('https://'): raise ValueError('Invalid approved record')
  if r['source']=='met' and r['license']!='CC0': raise ValueError('Invalid Met license')
  if r['source']=='loc' and not re.search(r'no known restrictions|public domain',r['rights'],re.I): raise ValueError('Missing LOC rights advisory')
  raw,mime=get(r['image_url'],True); ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}.get(mime)
  if not ext or len(raw)>25_000_000 or len(raw)<100: print('Unsupported image:',r['name']); continue
  path=f'/images/catalog-acquired/{r["id"]}.{ext}'; dest=ROOT/'public'/path.lstrip('/'); dest.parent.mkdir(parents=True,exist_ok=True); dest.write_bytes(raw)
  r['sha256']=hashlib.sha256(raw).hexdigest(); r['local_image']=path
  statements.append('SELECT public.ca_import_open_catalog('+sql(json.dumps(r,ensure_ascii=False))+'::jsonb);'); n+=1
 statements.append('COMMIT;'); (OUT/'approved-import.sql').write_text('\n'.join(statements)+'\n'); print('Downloaded and prepared',n,'records')
if __name__=='__main__':
 p=argparse.ArgumentParser(); p.add_argument('action',choices=['collect','review','prepare']); p.add_argument('--category',choices=PLAN); p.add_argument('--limit',type=int); a=p.parse_args(); {'collect':lambda:collect(a),'review':review,'prepare':prepare}[a.action]()
