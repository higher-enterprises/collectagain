"""Run with Python 3.9+. Only administrator-approved public feeds are fetched."""
import os, json, re, urllib.request, urllib.parse, xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
BASE=os.environ['DIRECTUS_URL'].rstrip('/')
TOKEN=os.environ['DIRECTUS_INGEST_TOKEN']
class Plain(HTMLParser):
    def __init__(self): super().__init__(); self.parts=[]
    def handle_data(self,data): self.parts.append(data)
def plain(s):
    p=Plain(); p.feed(s or ''); return ' '.join(' '.join(p.parts).split())
def http(url,method='GET',data=None,auth=False):
    headers={'User-Agent':'CollectAgainStories/1.0','Accept':'application/json' if auth else 'application/rss+xml, application/atom+xml, application/xml, text/xml'}
    if auth: headers.update(Authorization='Bearer '+TOKEN, **{'Content-Type':'application/json'})
    req=urllib.request.Request(url, data=json.dumps(data).encode() if data is not None else None, headers=headers,method=method)
    with urllib.request.urlopen(req,timeout=20) as r:
        raw=r.read(5_000_001)
        if len(raw)>5_000_000: raise ValueError('Response too large')
        return json.loads(raw) if auth else raw

def api(path,method='GET',data=None): return http(BASE+path,method,data,True)
def get(collection,params): return api('/items/'+collection+'?'+urllib.parse.urlencode(params))['data']
def local(e): return e.tag.rsplit('}',1)[-1]
def value(e,*names):
    for name in names:
        for c in e:
            if local(c)==name and c.text: return c.text.strip()
    return ''
def url(s,base=''):
    s=urllib.parse.urljoin(base,s or '')
    p=urllib.parse.urlsplit(s)
    return s if p.scheme in ('http','https') and p.hostname and not p.username else None
def date(s):
    try:
        try: d=parsedate_to_datetime(s)
        except (ValueError,TypeError): d=datetime.fromisoformat(s.replace('Z','+00:00'))
        return d.astimezone(timezone.utc).isoformat() if d.tzinfo else None
    except (ValueError,TypeError,AttributeError): return None
def parse(raw,feed):
    if b'<!DOCTYPE' in raw.upper() or b'<!ENTITY' in raw.upper(): raise ValueError('DTD not allowed')
    root=ET.fromstring(raw)
    for e in root.iter():
        if local(e) not in ('item','entry'): continue
        title=plain(value(e,'title')); link=value(e,'link'); image=None
        for c in e.iter():
            n=local(c)
            if n=='link' and c.get('rel','alternate')=='alternate' and c.get('href'): link=c.get('href')
            if n=='thumbnail' or (n in ('content','enclosure') and (c.get('type','').startswith('image/') or c.get('medium')=='image')): image=image or c.get('url')
        link=url(link,feed['feed_url'])
        if not title or not link: continue
        excerpt=plain(value(e,'description','summary'))
        # Only explicit collectible-like title patterns; never use publication date.
        matches=set(int(x) for x in re.findall(r'\b(18\d{2}|19\d{2}|20[0-2]\d)\s+(?=(?:Topps|Bowman|Fleer|Donruss|Panini|Lincoln|Morgan|Kenner)\b)',title,re.I))
        year=next(iter(matches)) if len(matches)==1 else None
        yield dict(feed_id=feed['id'],title=title,source_url=link,short_description=excerpt[:500] if feed.get('allow_excerpt') else None,thumbnail_url=url(image,link) if image and feed.get('allow_thumbnail') else None,published_at=date(value(e,'pubDate','published','updated')),collectible_year=year,collectible_decade=year//10*10 if year else None,category_slug=feed.get('category_slug'),classification_note='Suggested from title; verify before publication' if year else 'Year requires editorial review',status='draft')
def main():
    offset=0
    while True:
        feeds=get('news_feeds',{'filter[active][_eq]':'true','limit':100,'offset':offset,'sort':'id'})
        for f in feeds:
            count=0
            try:
                for item in parse(http(f['feed_url']),f):
                    if get('news_stories',{'filter[source_url][_eq]':item['source_url'],'fields':'id','limit':1}): continue
                    api('/items/news_stories','POST',item); count+=1
                status=f'OK: {count} new stories'
                api('/items/news_feeds/'+f['id'],'PATCH',{'last_fetched_at':datetime.now(timezone.utc).isoformat(),'fetch_status':status})
            except Exception as e:
                status='Error: '+str(e)[:200]; api('/items/news_feeds/'+f['id'],'PATCH',{'fetch_status':status})
            print(f['name'],status)
        if len(feeds)<100: break
        offset+=100
if __name__=='__main__': main()
