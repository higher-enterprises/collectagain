#!/usr/bin/env python3
import urllib.error
import socket
import argparse, pathlib, json, urllib.request, urllib.parse, time, re, uuid, hashlib, os, subprocess, getpass, sys
P=pathlib.Path.cwd(); O=P/'catalog-acquisition-v2'; O.mkdir(exist_ok=True)
PLAN={'sports-cards':(2500,['baseball card','football card','basketball card']), 'coins-currency':(1500,['coin','banknote']), 'stamps':(1000,['postage stamp']), 'antiques-vintage':(500,['trade card','advertising poster']), 'books-magazines':(500,['printed book','magazine']), 'sports-memorabilia':(250,['baseball program','sports trophy']), 'comics':(250,['comic book','comic strip']), 'video-games':(150,['video game console','video game cartridge']), 'toys-figures':(150,['toy','action figure']), 'other-collectibles':(200,['postcard','commemorative medal'])}
NS=uuid.UUID('bd1d85f2-1989-4d8d-bc4c-258aa5ca5c5c')
from email.utils import parsedate_to_datetime
from collections import deque
NEXT={}; BLOCK={}; FAIL={}; ACTIVE=''; REQUESTS={}
STATE=O/'provider-cooldowns.json'
class ProviderPaused(Exception): pass
def pause(group, delay, reason):
 BLOCK[group]=time.time()+delay
 tmp=STATE.with_suffix('.tmp'); tmp.write_text(json.dumps(BLOCK)); os.replace(tmp,STATE)
 raise ProviderPaused(f'{group}: {reason}; paused for {delay:.0f}s')
def get(u,image=False):
 host=urllib.parse.urlsplit(u).hostname or ''
 group=ACTIVE or host
 if host.endswith(('wikimedia.org','wikipedia.org','metmuseum.org')): raise ProviderPaused('Disabled: '+host)
 if BLOCK.get(group,0)>time.time(): raise ProviderPaused(group+' cooldown')
 if REQUESTS.get(group,0)>=600: raise ProviderPaused(group+' request budget exhausted')
 for attempt in range(3):
  time.sleep(max(0,NEXT.get(group,0)-time.time()))
  NEXT[group]=time.time()+2
  REQUESTS[group]=REQUESTS.get(group,0)+1
  try:
   with urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'CollectAgainCatalog/5.0 (https://collectagain.com; public archive catalog)'}),timeout=15) as f:
    b=f.read(25000001); result=b if image else json.loads(b)
   FAIL[group]=0; return result
  except urllib.error.HTTPError as e:
   if e.code in (429,503,410,403):
    delay=86400 if e.code in (410,403) else 3600
    v=e.headers.get('Retry-After','')
    try: delay=max(delay,int(v))
    except ValueError:
     try: delay=max(delay,parsedate_to_datetime(v).timestamp()-time.time())
     except Exception: pass
    pause(group,delay,'HTTP '+str(e.code))
   if e.code not in (408,500,502,504): raise
  except (TimeoutError,socket.timeout,urllib.error.URLError,ConnectionError): pass
  FAIL[group]=FAIL.get(group,0)+1
  print(group,'successive network failures:',FAIL[group],flush=True)
  if FAIL[group]>=3: pause(group,1800,'three consecutive network failures')
  time.sleep(2**attempt)
 raise ProviderPaused(group+' retry budget exhausted')
def api(base,**kw): return get(base+'?'+urllib.parse.urlencode(kw))
def dates(v):
 ys=[int(x) for x in re.findall(r'(?<!\d)(?:1[5-9]|20)\d{2}(?!\d)',str(v))]; return (min(ys),max(ys)) if ys else (None,None)
def loc():
 for page in range(1,30):
  d=api('https://www.loc.gov/collections/baseball-cards/',fo='json',c=100,sp=page,at='results,pagination')
  rows=d.get('results',[])
  if not rows: break
  for x in rows:
   name=x.get('title',''); link=x.get('id') or x.get('url'); imgs=x.get('image_url',[])
   if isinstance(imgs,str): imgs=[imgs]
   if not link or not imgs or not name or not '/item/' in link: continue
   a,b=dates(x.get('date') or x.get('dates')); yield dict(source='loc',source_id=link,source_url=link,name=name,image_candidates=list(reversed(imgs)),license='Public Domain',rights='LOC Baseball Cards collection public-domain designation',date_raw=x.get('date'),year_start=a,year_end=b,raw=x)
  if len(rows)<100: break
def candidate(source,id,url,name,images,rights,raw,date=None):
 a,b=dates(date)
 return dict(source=source,source_id=str(id),source_url=url,name=name,image_candidates=images,license='CC0' if 'CC0' in rights else 'Public Domain',rights=rights,date_raw=date,year_start=a,year_end=b,raw=raw)
def chicago(term):
 for page in range(1,31):
  d=api('https://api.artic.edu/api/v1/artworks/search',q=term,page=page,limit=50,fields='id,title,image_id,is_public_domain,date_display,artwork_type_title')
  rows=d.get('data',[])
  for x in rows:
   if x.get('is_public_domain') is True and x.get('image_id'):
    yield candidate('chicago',x['id'],'https://www.artic.edu/artworks/'+str(x['id']),x.get('title'),['https://www.artic.edu/iiif/2/'+x['image_id']+'/full/843,/0/default.jpg'],'CC0 public domain image',x,x.get('date_display'))
  if not rows or page>=d.get('pagination',{}).get('total_pages',0): break
def cleveland(term):
 for skip in range(0,1500,100):
  rows=api('https://openaccess-api.clevelandart.org/api/artworks/',q=term,cc0=1,has_image=1,limit=100,skip=skip).get('data',[])
  for x in rows:
   if x.get('share_license_status')!='CC0': continue
   img=(x.get('images') or {}).get('web') or {}
   yield candidate('cleveland',x['id'],x.get('url'),x.get('title'),[img.get('url')],'CC0',x,x.get('creation_date'))
  if len(rows)<100: break
def smithsonian(term):
 key=os.getenv('SMITHSONIAN_API_KEY')
 if not key: return
 for start in range(0,2000,50):
  d=api('https://api.si.edu/openaccess/api/v1.0/search',api_key=key,q=term+' AND online_media_type:Images',start=start,rows=50).get('response',{})
  rows=d.get('rows',[])
  for x in rows:
   c=x.get('content',{}); f=c.get('freetext',{}); m=c.get('descriptiveNonRepeating',{}); media=(m.get('online_media') or {}).get('media',[])
   imgs=[i.get('content') for i in media if i.get('usage',{}).get('access')=='CC0' and i.get('type')=='Images']
   if imgs: yield candidate('smithsonian',x['id'],m.get('record_link'),x.get('title'),imgs,'CC0',x)
  if len(rows)<50: break
def europeana(term):
 key=os.getenv('EUROPEANA_API_KEY')
 if not key: return
 for start in range(1,1000,50):
  rows=api('https://api.europeana.eu/record/v2/search.json',wskey=key,query=term,qf='REUSABILITY:open',rows=50,start=start).get('items',[])
  for x in rows:
   rights=x.get('rights',[])
   if not rights or not all('/publicdomain/zero/' in r or '/publicdomain/mark/' in r for r in rights): continue
   yield candidate('europeana',x['id'],'https://www.europeana.eu/item'+x['id'],(x.get('title') or [''])[0],x.get('edmPreview',[]),'CC0' if all('/zero/' in r for r in rights) else 'Public Domain',x)
  if len(rows)<50: break
def configure():
 for name in ('.env.local','.env'):
  f=P/name
  if f.exists():
   for line in f.read_text().splitlines():
    m=re.match(r'^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$',line)
    if m: os.environ.setdefault(m[1],m[2].strip().strip('"').strip("'"))
 url=os.environ.get('NEXT_PUBLIC_SUPABASE_URL','').rstrip('/')
 key=os.environ.get('SUPABASE_SERVICE_ROLE_KEY') or os.environ.get('SUPABASE_SECRET_KEY')
 if not url.startswith('https://') or 'ljlabnnmxgmrqwtdvkkj' in url or not key: sys.exit('Set application NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local (not NEWS credentials).')
 return url,key

def db(x):
 url,key=CONFIG
 req=urllib.request.Request(url+'/rest/v1/rpc/ca_import_open_catalog',data=json.dumps({'p':x['record']}).encode(),headers={'apikey':key,'Content-Type':'application/json',**({'Authorization':'Bearer '+key} if not key.startswith('sb_secret_') else {})})
 try:
  with urllib.request.urlopen(req,timeout=30) as f: return json.load(f) or 'duplicate'
 except urllib.error.HTTPError as e: sys.exit('Application RPC failed: '+str(e.code)+' '+e.read().decode()[:1000])
 except Exception as e: sys.exit('Application RPC connection failed: '+str(e))
def main():
 global CONFIG, ACTIVE, BLOCK
 p=argparse.ArgumentParser(); p.add_argument('--target',type=int,default=300); a=p.parse_args()
 if a.target<1: p.error('target must be positive')
 if not (P/'package.json').exists(): sys.exit('Run from Collect Again project root')
 CONFIG=configure()
 if STATE.exists(): BLOCK=json.loads(STATE.read_text())
 print('COLLECT AGAIN 300 v5 — automatic provider failover',flush=True)
 log=O/'imported.jsonl'; old=[json.loads(l) for l in log.read_text().splitlines() if l.strip()] if log.exists() else []
 seen={(r['source'],r['source_id']) for r in old}; hashes={r['sha256'] for r in old}; counts={k:sum(r['category']==k for r in old) for k in PLAN}
 total=len({r['id'] for r in old}); print('Resuming:',total,'previous imports',flush=True)
 quotas=dict(zip(PLAN,[50,40,30,20,20,25,40,20,30,15]))
 providers=[chicago,cleveland]
 if os.getenv('SMITHSONIAN_API_KEY'): providers.append(smithsonian)
 if os.getenv('EUROPEANA_API_KEY'): providers.append(europeana)
 jobs=deque(); deferred=deque()
 for f in providers:
  for cat,(_,terms) in PLAN.items():
   for t in terms: jobs.append((cat,f.__name__,iter(f(t))))
 jobs.append(('sports-cards','loc',iter(loc())))
 relaxed=False
 while (jobs or deferred) and total<a.target:
  if not jobs:
   jobs,deferred=deferred,deque(); relaxed=True
  cat,label,gen=jobs.popleft(); ACTIVE=label; _,terms=PLAN[cat]
  if BLOCK.get(label,0)>time.time() or REQUESTS.get(label,0)>=600: continue
  cap=quotas[cat] if not relaxed else a.target
  if counts[cat]>=cap:
   if not relaxed: deferred.append((cat,label,gen))
   continue
  added=0
  try:
   for _ in range(40):
     r=next(gen)
     key=(r['source'],r['source_id']);
     if key in seen or not r.get('name') or not str(r.get('source_url')).startswith('https://'): continue
     # Search results are candidates, not proof of identity; require relevant title/type metadata.
     text=(r['name']+' '+' '.join(str(r.get('raw',{}).get(k,'')) for k in ('objectName','artwork_type_title','type'))).lower()
     if re.search(r'\b(reverse|verso|card back|back of|reproduction|replica|card game|wrapper|uncut sheet)\b',text): continue
     if r['source']!='loc' and not any(t.lower() in text for t in terms): continue
     raw=None
     for link in r.pop('image_candidates'):
      if not isinstance(link,str): continue
      link=urllib.parse.urljoin('https://www.loc.gov/',link)
      if not link.startswith('https://'): continue
      try:
       b=get(link,True); ext='jpg' if b.startswith(b'\xff\xd8\xff') else 'png' if b.startswith(b'\x89PNG\r\n\x1a\n') else None
       if ext and 1000<len(b)<=25000000: raw=b; r['image_url']=link; break
      except ProviderPaused: raise
      except Exception as e: print('Image failed',str(e),flush=True)
     if raw is None: continue
     h=hashlib.sha256(raw).hexdigest()
     if h in hashes: continue
     cid=str(uuid.uuid5(NS,':'.join(key))); path=f'/images/catalog-acquired/{cid}.{ext}'; dest=P/'public'/path.lstrip('/'); dest.parent.mkdir(parents=True,exist_ok=True); tmp=dest.with_suffix(dest.suffix+'.tmp'); tmp.write_bytes(raw); os.replace(tmp,dest)
     y=r.get('year_start'); y=y if isinstance(y,int) and 1500<=y<=2026 and y==r.get('year_end') else None
     r.update(id=cid,category=cat,issue_year=y,era=y//10*10 if y else None,approved=True,local_image=path,sha256=h)
     # Stop on database errors rather than reporting false progress.
     try: result=db({'record':r})
     except Exception as e: sys.exit('Database import failed: '+str(e))
     seen.add(key)
     if result=='duplicate': continue
     with log.open('a') as f: f.write(json.dumps(r,ensure_ascii=False)+'\n')
     hashes.add(h); counts[cat]+=1; total+=1; added+=1; print(f'{total}/{a.target}',cat,r['name'],flush=True)
     if counts[cat]>=cap or total>=a.target or added>=5: break
   if total<a.target:
    (deferred if not relaxed and counts[cat]>=cap else jobs).append((cat,label,gen))
  except StopIteration: pass
  except Exception as e: print('Source paused or failed:',label,e,flush=True)
 print(json.dumps(counts,indent=2)); print(f'Total logged imports: {total}/{a.target}',flush=True)
 if total<a.target: print('Partial completion: sources exhausted, paused or request budgets reached. Resume later.',flush=True); return 2
 return 0
if __name__=='__main__': sys.exit(main())
