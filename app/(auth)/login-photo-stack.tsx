"use client";
import { useEffect, useState } from "react";
const photos = [
 ["family-cards", "Vintage baseball memorabilia"],
 ["vinyl-collector", "Vinyl records"],
 ["graded-card", "Sports cards"],
 ["comic-reader", "Comic books"],
 ["figure-collector", "Collectible figures"],
 ["vintage-radio", "Vintage radio"],
 ["model-car", "Die-cast model car"],
];
const compositions = [
 [[7,10,40,42,-11],[56,3,35,48,9],[32,23,32,66,-5],[12,47,34,44,6],[61,51,33,39,-12]],
 [[8,4,35,49,8],[52,12,42,40,-9],[34,19,30,68,4],[5,51,41,40,-7],[59,48,32,46,12]],
 [[10,13,41,40,-8],[55,5,33,49,13],[33,20,31,65,3],[8,49,36,43,10],[60,50,34,41,-6]],
];
export default function LoginPhotoStack() {
 const [selection,setSelection] = useState<{order:number[]; layout:number}>({order:[0,1,2,3,4],layout:0});
 useEffect(()=>{
  const order=photos.map((_,i)=>i);
  for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
  setSelection({order:order.slice(0,5),layout:Math.floor(Math.random()*compositions.length)});
 },[]);
 return <div className="auth-collage ca-photo-stack" aria-label="Collectible photographs">
 {selection.order.map((photo,i)=>{
 const [x,y,w,h,r]=compositions[selection.layout][i];
 const [name,alt]=photos[photo];
 return <div key={i} className="ca-stack-slot" style={{left:`${x}%`,top:`${y}%`,width:`${w}%`,height:`${h}%`,zIndex:[1,2,5,3,4][i],transform:`rotate(${r}deg)`}}>
 <img src={`/images/auth/refined-${name}.webp`} alt={alt} draggable={false} />
 </div>;
 })}</div>;
}
