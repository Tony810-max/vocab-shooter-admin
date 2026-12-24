"use client";
import { useRef, useState } from "react";
function useChartKeys(len:number,set:(i:number)=>void,cur:number){
 return (e:React.KeyboardEvent)=>{let n:number|null=null;
 if(e.key==="ArrowRight"||e.key==="ArrowDown")n=Math.min(len-1,cur+1);
 else if(e.key==="ArrowLeft"||e.key==="ArrowUp")n=Math.max(0,cur-1);
 else if(e.key==="Home")n=0; else if(e.key==="End")n=len-1;
 if(n!==null){e.preventDefault();set(n);}};
}

export interface BarItem { label: string; value: number; sub?: string; rank?: string; }
export default function HorizontalBars({items,color="#0a4a7a",unit=""}:{items:BarItem[];color?:string;unit?:string}){
 const [sel,setSel]=useState(0);
 const max=Math.max(1,...items.map(i=>i.value)); const total=items.reduce((s,i)=>s+i.value,0);
 const cur=items[Math.min(sel,items.length-1)];
 const text=cur?`${cur.label}${cur.sub?` (${cur.sub})`:""}: ${cur.value}${unit?` ${unit}`:""}${total>0?` · ${Math.round(cur.value/total*100)}% tổng`:""}`:"";
 return(<div>
  <ul className="hbar-list" tabIndex={0} aria-label={`Danh sách thanh ngang. ${text}. Dùng phím mũi tên để xem từng hàng.`}
   onKeyDown={useChartKeys(items.length,setSel,sel)}>
   {items.map((item,i)=>(
    <li key={item.label} className={`hbar-row${i===sel?" is-active":""}`} style={{opacity:i===sel?1:0.55,cursor:"pointer"}}
     onPointerEnter={()=>setSel(i)} onPointerDown={()=>setSel(i)}>
     <span className="hbar-label">{item.rank?<span className="hbar-rank">{item.rank}</span>:null}
      <span className="hbar-name">{item.label}</span>{item.sub?<span className="hbar-sub">{item.sub}</span>:null}</span>
     <span className="hbar-track"><span className="hbar-fill" style={{width:`${Math.max((item.value/max)*100,item.value>0?4:0)}%`,background:color}}/></span>
     <b className="hbar-value">{item.value}{unit?` ${unit}`:""}</b>
    </li>))}
  </ul>
  <p className="chart-value-line" aria-live="polite">{text}</p>
  <p className="chart-hint">Di chuột, chạm hoặc dùng phím mũi tên để xem từng hàng.</p>
 </div>);
}
