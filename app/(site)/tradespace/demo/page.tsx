'use client';
import {useState} from 'react';
export default function Mat(){const [selected,setSelected]=useState(false);return <><h2>Demo collector’s trademat</h2><p>Select a card to prepare a trade.</p><div className="mat-surface"><button onClick={()=>setSelected(!selected)} aria-pressed={selected}><img src="/images/card.webp" alt="1986 Fleer Michael Jordan card"/><span>{selected?'Selected':'Select card'}</span></button></div>{selected&&<p className="empty">Card selected. Live trade proposals require collector authentication and trade storage, which are not connected yet.</p>}</>}
