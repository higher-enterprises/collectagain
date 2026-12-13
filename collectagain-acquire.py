#!/usr/bin/env python3
import argparse, pathlib, json, urllib.request, urllib.parse, time, re, uuid, hashlib, os, subprocess, getpass, sys
P=pathlib.Path.cwd(); O=P/'catalog-acquisition-v2'; O.mkdir(exist_ok=True)
PLAN={'sports-cards':(2500,['baseball card','football card','basketball card']), 'coins-currency':(1500,['coin','banknote']), 'stamps':(1000,['postage stamp']), 'antiques-vintage':(500,['trade card','advertising poster']), 'books-magazines':(500,['printed book','magazine']), 'sports-memorabilia':(250,['baseball program','sports trophy']), 'comics':(250,['comic book','comic strip']), 'video-games':(150,['video game console','video game cartridge']), 'toys-figures':(150,['toy','action figure']), 'other-collectibles':(200,['postcard','commemorative medal'])}
NS=uuid.UUID('bd1d85f2-1989-4d8d-bc4c-258aa5ca5c5c')
def get(u, image=False):
 for i in range(3):
  try:
   time.sleep(.25)
   with urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'CollectAgainCatalog/2.0 (public archive catalog; collectagain.com)'}),timeout=30) as f:
    b=f.read(25000001); return b if image else json.loads(b)
  except Exception as e:
   if i==2: raise
   time.sleep(2**i)
def api(base,**kw): return get(base+'?'+urllib.parse.urlencode(kw))
def dates(v):
 ys=[int(x) for x in re.findall(r'(?<!\d)(?:1[5-9]|20)\d{2}(?!\d)',str(v))]; return (min(ys),max(ys)) if ys else (None,None)
def loc():
 for page in range(1,30):
  d=api('https://www.loc.gov/collections/baseball-cards/',fo='json',c=100,sp=page)
  rows=d.get('results',[])
  if not rows: break
  for x in rows:
   name=x.get('title',''); link=x.get('id') or x.get('url'); imgs=x.get('image_url',[])
   if isinstance(imgs,str): imgs=[imgs]
   if not link or not imgs or not name: continue
   a,b=dates(x.get('date') or x.get('dates')); yield dict(source='loc',source_id=link,source_url=link,name=name,image_candidates=list(reversed(imgs)),license='Public Domain',rights='LOC Baseball Cards collection public-domain designation',date_raw=x.get('date'),year_start=a,year_end=b,raw=x)
  if len(rows)<100: break
def met(term):
 d=api('https://collectionapi.metmuseum.org/public/collection/v1/search',q=term,hasImages='true',isPublicDomain='true')
 for oid in d.get('objectIDs') or []:
  try: x=get('https://collectionapi.metmuseum.org/public/collection/v1/objects/'+str(oid))
  except Exception as e: print('Met object error',oid,e,flush=True); continue
  if not x.get('isPublicDomain') or not x.get('primaryImage'): continue
  yield dict(source='met',source_id=str(oid),source_url=x.get('objectURL'),name=x.get('title'),image_candidates=[x.get('primaryImageSmall'),x['primaryImage']],license='CC0',rights='Met isPublicDomain=true',date_raw=x.get('objectDate'),year_start=x.get('objectBeginDate'),year_end=x.get('objectEndDate'),manufacturer=x.get('artistDisplayName') if x.get('artistRole','').lower() in ('manufacturer','publisher') else None,raw=x)
def commons(term):
 cont={}
 for _ in range(40):
  d=api('https://commons.wikimedia.org/w/api.php',action='query',format='json',generator='search',gsrsearch=term,gsrnamespace=6,gsrlimit=50,prop='imageinfo',iiprop='url|extmetadata',iiurlwidth=1000,**cont)
  for x in d.get('query',{}).get('pages',{}).values():
   i=(x.get('imageinfo') or [{}])[0]; m=i.get('extmetadata',{}); val=lambda k:m.get(k,{}).get('value',''); lic=val('LicenseShortName');
   if lic not in ('Public domain','CC0','CC0 1.0'): continue
   name=re.sub(r'\.[^.]+$','',x.get('title','').removeprefix('File:')).replace('_',' ')
   # Commons upload/photograph dates are not collectible issue dates.
   yield dict(source='commons',source_id=str(x['pageid']),source_url=i.get('descriptionurl'),name=name,image_candidates=[i.get('thumburl'),i.get('url')],license=lic,rights=val('LicenseUrl') or lic,date_raw=None,year_start=None,year_end=None,raw=m)
  cont=d.get('continue');
  if not cont: break
SQL='''CREATE OR REPLACE FUNCTION public.ca_import_open_catalog(p jsonb) RETURNS uuid LANGUAGE plpgsql SET search_path='' AS $$
DECLARE cid uuid:=(p->>'id')::uuid; rid uuid; y integer:=(p->>'issue_year')::integer; existing uuid; cat text:=p->>'category';
BEGIN
IF p->>'approved' IS DISTINCT FROM 'true' OR p->>'local_image' NOT LIKE '/images/catalog-acquired/%' THEN RAISE EXCEPTION 'Invalid record'; END IF;
SELECT c.id INTO existing FROM ca.catalog c JOIN ca.resources r ON r.id=c.resource_id WHERE c.category_slug=cat AND lower(r.name)=lower(p->>'name') AND c.issue_year IS NOT DISTINCT FROM y AND c.id<>cid LIMIT 1;
IF existing IS NOT NULL THEN RETURN NULL; END IF;
INSERT INTO ca.resources(id,kind,slug,name,published,metadata) VALUES(md5('resource-'||cid::text)::uuid,'catalog','open-'||cid::text,p->>'name',true,p-'raw'-'approved') ON CONFLICT DO NOTHING;
SELECT id INTO STRICT rid FROM ca.resources WHERE kind='catalog' AND slug='open-'||cid::text;
INSERT INTO ca.catalog(id,resource_id,category_slug,issue_year,year_precision) VALUES(cid,rid,cat,y,CASE WHEN y IS NULL THEN 'unknown' ELSE 'exact' END) ON CONFLICT(id) DO NOTHING;
INSERT INTO public.catalog_reference_details(catalog_id,manufacturer,brand,series,item_number,edition,image_url,image_source_url) VALUES(cid,p->>'manufacturer',p->>'brand',p->>'series',p->>'item_number',p->>'edition',p->>'local_image',p->>'source_url') ON CONFLICT(catalog_id) DO UPDATE SET image_url=coalesce(public.catalog_reference_details.image_url,excluded.image_url),image_source_url=coalesce(public.catalog_reference_details.image_source_url,excluded.image_source_url);
RETURN cid; END $$;
REVOKE ALL ON FUNCTION public.ca_import_open_catalog(jsonb) FROM PUBLIC,anon,authenticated;
CREATE INDEX IF NOT EXISTS ca_catalog_acquisition_year ON ca.catalog(issue_year,category_slug);'''
JS='''const {createRequire}=require('module');const path=require('path');let pg;try{pg=createRequire(path.resolve('package.json'))('pg')}catch{pg=createRequire(path.join(require('os').homedir(),'dev/collectagain-cms/package.json'))('pg')}const fs=require('fs');const x=JSON.parse(fs.readFileSync(0,'utf8'));(async()=>{const c=new pg.Client({connectionString:process.env.CATALOG_DATABASE_URL});await c.connect();try{const q=await c.query("select to_regclass('ca.catalog') as t, to_regclass('public.catalog_reference_details') as d");if(!q.rows[0].t||!q.rows[0].d)throw Error('Not application database');if(x.sql){await c.query(x.sql);console.log('ok')}else{const r=await c.query('select public.ca_import_open_catalog($1::jsonb) as id',[JSON.stringify(x.record)]);console.log(r.rows[0].id||'duplicate')}}finally{await c.end()}})().catch(e=>{console.error(e.message);process.exitCode=1})'''
def db(x):
 return subprocess.check_output(['node','-e',JS],input=json.dumps(x).encode(),env=os.environ).decode().strip()
def main():
 p=argparse.ArgumentParser();p.add_argument('--category',choices=PLAN);p.add_argument('--limit',type=int);a=p.parse_args()
 if not (P/'package.json').exists(): sys.exit('Run from Collect Again project root')
 if not os.environ.get('CATALOG_DATABASE_URL'): os.environ['CATALOG_DATABASE_URL']=getpass.getpass('Application Supabase session pooler connection URL (sslmode=verify-full): ')
 u=urllib.parse.urlparse(os.environ['CATALOG_DATABASE_URL']);
 if 'ljlabnnmxgmrqwtdvkkj' in os.environ['CATALOG_DATABASE_URL'] or urllib.parse.parse_qs(u.query).get('sslmode')!=['verify-full']: sys.exit('Use application database URL with sslmode=verify-full, not news database')
 cert=P/'certs/supabase-ca.crt'
 if cert.exists(): os.environ.setdefault('NODE_EXTRA_CA_CERTS',str(cert))
 db({'sql':SQL}); log=O/'imported.jsonl'; old=[json.loads(l) for l in log.read_text().splitlines()] if log.exists() else []; seen={(r['source'],r['source_id']) for r in old}; hashes={r['sha256'] for r in old}; counts={k:sum(r['category']==k for r in old) for k in PLAN}
 for cat,(target,terms) in PLAN.items():
  if a.category and cat!=a.category: continue
  cap=min(target,a.limit) if a.limit else target
  sources=([('LOC',loc)] if cat=='sports-cards' else [])+[(f'{f.__name__}: {t}',lambda f=f,t=t:f(t)) for t in terms for f in (met,commons)]
  for label,fn in sources:
   if counts[cat]>=cap: break
   print('Searching',cat,label,flush=True)
   try:
    for r in fn():
     key=(r['source'],r['source_id']);
     if key in seen or not r.get('name') or not str(r.get('source_url')).startswith('https://'): continue
     # Search results are candidates, not proof of identity; require relevant title/type metadata.
     text=(r['name']+' '+str(r.get('raw',{}).get('objectName',''))).lower()
     if r['source']!='loc' and not any(t.lower() in text for t in terms): continue
     raw=None
     for link in r.pop('image_candidates'):
      if not isinstance(link,str): continue
      link=urllib.parse.urljoin('https://www.loc.gov/',link)
      if not link.startswith('https://'): continue
      try:
       b=get(link,True); ext='jpg' if b.startswith(b'\xff\xd8\xff') else 'png' if b.startswith(b'\x89PNG\r\n\x1a\n') else None
       if ext and 1000<len(b)<=25000000: raw=b; r['image_url']=link; break
      except Exception as e: print('Image failed',str(e),flush=True)
     if raw is None: continue
     h=hashlib.sha256(raw).hexdigest()
     if h in hashes: continue
     cid=str(uuid.uuid5(NS,':'.join(key))); path=f'/images/catalog-acquired/{cid}.{ext}'; dest=P/'public'/path.lstrip('/'); dest.parent.mkdir(parents=True,exist_ok=True); dest.write_bytes(raw)
     y=r.get('year_start'); y=y if isinstance(y,int) and 1500<=y<=2026 and y==r.get('year_end') else None
     r.update(id=cid,category=cat,issue_year=y,era=y//10*10 if y else None,approved=True,local_image=path,sha256=h)
     # Stop on database errors rather than reporting false progress.
     try: result=db({'record':r})
     except subprocess.CalledProcessError: sys.exit('Database import failed; rerun after fixing error')
     seen.add(key)
     if result=='duplicate': continue
     with log.open('a') as f: f.write(json.dumps(r,ensure_ascii=False)+'\n')
     hashes.add(h); counts[cat]+=1; print(cat,counts[cat], '/',cap,r['name'],flush=True)
     if counts[cat]>=cap: break
   except Exception as e: print('Source failed:',label,e,flush=True)
  print('Category result:',cat,counts[cat],'/',cap,flush=True)
 print(json.dumps(counts,indent=2)); print('Total imported:',sum(counts.values()))
if __name__=='__main__': main()
