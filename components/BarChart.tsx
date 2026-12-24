"use client";
import { useRef, useState } from "react";
function useChartKeys(len:number,set:(i:number)=>void,cur:number){
 return (e:React.KeyboardEvent)=>{let n:number|null=null;
 if(e.key==="ArrowRight"||e.key==="ArrowDown")n=Math.min(len-1,cur+1);
 else if(e.key==="ArrowLeft"||e.key==="ArrowUp")n=Math.max(0,cur-1);
 else if(e.key==="Home")n=0; else if(e.key==="End")n=len-1;
 if(n!==null){e.preventDefault();set(n);}};
}

import type { DayCount } from "@/lib/admin-data";
const WIDTH=560,HEIGHT=190,PAD_TOP=18,PAD_BOTTOM=24,PAD_SIDE=8;
export default function BarChart({data,color="#0a4a7a",unit=""}:{data:DayCount[];color?:string;unit?:string}){
 const [sel,setSel]=useState(Math.max(0,data.length-1)); const ref=useRef<HTMLDivElement>(null);
 const max=Math.max(1,...data.map(d=>d.value)); const plotHeight=HEIGHT-PAD_TOP-PAD_BOTTOM;
 const slot=(WIDTH-PAD_SIDE*2)/Math.max(1,data.length); const barWidth=Math.max(6,Math.min(26,slot*0.6));
 const gridValues=[...new Set([max,Math.round(max/2),0])]; const cur=data[sel];
 const text=cur?`${cur.label}: ${cur.value} ${unit}`:"";
 const pick=(clientX:number)=>{const r=ref.current?.getBoundingClientRect();if(!r)return;
  const px=(clientX-r.left)/r.width*WIDTH;setSel(Math.max(0,Math.min(data.length-1,Math.floor((px-PAD_SIDE)/slot))));};
 return(<div className="chart-wrap" ref={ref}>
  <svg className="bar-chart chart-interactive" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" tabIndex={0}
   aria-label={`Biểu đồ cột. ${text}. Dùng phím mũi tên để xem từng cột.`}
   onKeyDown={useChartKeys(data.length,setSel,sel)}
   onPointerMove={e=>pick(e.clientX)} onPointerDown={e=>pick(e.clientX)}>
   {gridValues.map(v=>{const yy=PAD_TOP+plotHeight-(v/max)*plotHeight;return(<g key={v}>
    <line x1={PAD_SIDE} x2={WIDTH-PAD_SIDE} y1={yy} y2={yy} className="bar-grid"/>
    <text x={WIDTH-PAD_SIDE} y={yy-4} className="bar-grid-label" textAnchor="end">{v}</text></g>);})}
   {data.map((d,i)=>{const h=(d.value/max)*plotHeight;const bx=PAD_SIDE+slot*i+(slot-barWidth)/2;const by=PAD_TOP+plotHeight-h;
    return(<g key={d.date} opacity={i===sel?1:0.45}>
     <rect x={bx} y={by} width={barWidth} height={Math.max(h,d.value>0?3:2)} rx={3} fill={color} stroke={i===sel?"#083a63":"none"} strokeWidth={2}/>
     {d.value>0&&<text x={bx+barWidth/2} y={by-5} className="bar-value" textAnchor="middle">{d.value}</text>}
     <text x={bx+barWidth/2} y={HEIGHT-8} className="bar-label" textAnchor="middle">{d.label}</text></g>);})}
  </svg>
  {cur&&<div className="chart-tooltip" style={{left:`${Math.max(14,Math.min(86,(PAD_SIDE+slot*sel+slot/2)/WIDTH*100))}%`}}>{text}</div>}
  <p className="chart-value-line" aria-live="polite">{text}</p>
  <p className="chart-hint">Di chuột, chạm hoặc dùng phím mũi tên để xem từng cột.</p>
 </div>);
}
