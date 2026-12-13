'use client';
import {useState} from 'react';
import {categories} from '@/lib/auctions/categories';
import CategoryTree from './category-tree';
export default function AuctionCategoryFilter({category,subcategory}:{category:string;subcategory:string}) {
 const [parent,setParent]=useState(category||'All'); const [child,setChild]=useState(subcategory);
 return <div><input type="hidden" name="category" value={parent==='All'?'':parent}/><input type="hidden" name="subcategory" value={child}/><CategoryTree options={categories.map(c=>c[0])} category={parent} subcategory={child} onSelect={(p,c)=>{setParent(p);setChild(c);}}/></div>;
}
