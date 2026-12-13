import json,re,html
from pathlib import Path
from urllib.parse import urlsplit
# Run from website root. Candidate URLs are not automatically published.
items=[('7a0fc804-3e3f-5ba8-9778-5b86e31f9d6c','1933 Double Eagle','https://new.coinsweekly.com/nations/usa-en/the-1933-double-eagle-is-again-the-most-expensive-coin-of-the-world/'),('123484e3-584f-58b1-9a8b-808771cb75fa','1948 Mahatma Gandhi Service Stamp','https://www.stampsandcanada.com/stamps-articles-international/indian-postage-mahatma-gandhi-service-issue-1948-stamp/41'),('dff56e72-db72-5483-9145-22a36b78095d','1986 Fleer Michael Jordan Sticker','https://allvintagecards.com/1986-fleer-michael-jordan-sticker-buying-guide/'),('ccc61b0a-1291-5dd0-8b11-91fd01804a80','2017 India 50 Rupee Banknote','https://coinweek.com/india-introduces-50-200-rupee-banknotes-new-mahatma-gandhi-series/'),('df551a68-49a5-531e-8017-f5bd05223f2f','Sega Dreamcast','https://retrododo.com/the-dreamcast-has-come-to-the-analogue-pocket-in-a-new-proof-of-concept-core/')]
for line in '''03804aa1-9ef6-58f0-8138-3ff4ade18944|Marvel Legends Man-Thing Wave Bullseye|2018/03/05/marvel-legends-man-thing-wave-bullseye-by-hasbro/
a4303d55-228b-50cb-af44-c2368352a02e|Marvel Legends Man-Thing Wave Man-Thing|2018/03/05/marvel-legends-man-thing-wave-man-thing-by-hasbro/
f08b69b1-2dd6-5fbf-b5ec-2ffbd722f127|Masters of the Universe Classics Lodar|2018/03/06/masters-of-the-universe-classics-lodar-by-super7/
7a0c679a-8a7b-57ad-b531-9d405b0c17d6|Alien Lambert in Compression Suit|2018/03/09/alien-lambert-in-compression-suit-by-neca/
d48b52b2-6545-5e89-bef8-fa43a0c4f025|Masters of the Universe Classics Hawke|2018/03/13/masters-of-the-universe-classics-hawke-by-super7/
c6e0f19d-5098-57f7-bd64-6814deb9eb20|Mythic Legions Templar Legion Builder|2018/03/15/mythic-legions-templar-legion-builder-by-the-four-horsemen/
b0b02b48-8c1d-5c9b-9e13-d0e8ea0cc551|Vitruvian HACKS Warrior Skeleton|2018/03/16/vitruvian-hacks-warrior-skeleton-by-boss-fight-studios/'''.splitlines():
 i,n,u=line.split('|');items.append((i,n,'https://figurefanzero.com/'+u))
log=Path('news-enrichment-results/candidates.jsonl'); candidates={}
if log.exists():
 for line in log.open():
  try:
   x=json.loads(line)
   if x.get('ok') and x.get('image'): candidates[x['source_url'].rstrip('/')]=x['image']
  except (ValueError,KeyError): pass
out=Path('catalog-image-review.json');rows=[dict(id=i,name=n,source_url=u,image_url=candidates.get(u.rstrip('/'),'') ,approved=False) for i,n,u in items]
if not out.exists():out.write_text(json.dumps(rows,indent=2))
else: print('Existing review file preserved.')
print('Candidates:',sum(bool(x['image_url']) for x in rows),'of',len(rows))
print('Review catalog-image-review.json; confirm exact item and reuse rights, then set approved to true. Run apply-image-sql.py to generate SQL.')
