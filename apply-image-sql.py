import json,uuid
from pathlib import Path
from urllib.parse import urlsplit
rows=json.loads(Path('catalog-image-review.json').read_text()); sql=[]
def q(s):return "'"+s.replace("'","''")+"'"
for r in rows:
 if r.get('approved') is not True:continue
 i=str(uuid.UUID(r['id']));u=r['image_url'];src=r['source_url']
 if any(urlsplit(x).scheme!='https' or not urlsplit(x).hostname for x in (u,src)):raise ValueError('Invalid HTTPS URL')
 sql.append(f"UPDATE public.catalog_reference_details SET image_url={q(u)}, image_source_url={q(src)} WHERE catalog_id={q(i)}::uuid AND NULLIF(image_url,'') IS NULL RETURNING catalog_id,image_url;")
Path('catalog-approved-images.sql').write_text('\n'.join(sql)+'\n');print(f'{len(sql)} approved updates generated. Execute in APPLICATION database.')
