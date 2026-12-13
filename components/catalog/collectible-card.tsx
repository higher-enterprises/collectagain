import Link from 'next/link';
import { Package } from 'lucide-react';
import type { Item } from '@/lib/home-catalog';
export default function CollectibleCard({ item: i }: {
    item: Item;
}) {
    return (<Link className="product" key={i.id} href={'/catalog/' + encodeURIComponent(i.id)}>
            <div className="product-photo">
              {i.image_url ? (<img src={i.image_url} alt={i.name}/>) : (<div style={{
                height: '100%',
                display: 'grid',
                placeItems: 'center',
                color: '#876e56'
            }}>
                  <Package size={38}/>
                </div>)}
            </div>

            <small>
              {i.category}
              {i.issue_year ? ` · ${i.issue_year}` : ''}
            </small>

            <h3>{i.name}</h3>
          </Link>);
}
