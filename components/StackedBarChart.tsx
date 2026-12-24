"use client";
import { useRef, useState } from "react";
function useChartKeys(len:number,set:(i:number)=>void,cur:number){
 return (e:React.KeyboardEvent)=>{let n:number|null=null;
 if(e.key==="ArrowRight"||e.key==="ArrowDown")n=Math.min(len-1,cur+1);
 else if(e.key==="ArrowLeft"||e.key==="ArrowUp")n=Math.max(0,cur-1);
 else if(e.key==="Home")n=0; else if(e.key==="End")n=len-1;
 if(n!==null){e.preventDefault();set(n);}};
}

import type { DaySplit } from "@/lib/admin-data";
const WIDTH=560,HEIGHT=190,PAD_TOP=18,PAD_BOTTOM=24,PAD_SIDE=8;
export default function StackedBarChart({data,bottomLabel,topLabel,bottomColor="#0a4a7a",topColor="#f7b731",unit=""}:
 {data:DaySplit[];bottomLabel:string;topLabel:string;bottomColor?:string;topColor?:string;unit?:string}){
 const [sel,setSel]=useState(Math.max(0,data.length-1));
 const [showBottom,setShowBottom]=useState(true); const [showTop,setShowTop]=useState(true);
 const ref=useRef<HTMLDivElement>(null);
 const val=(d:DaySplit)=>(showBottom?d.registered:0)+(showTop?d.guest:0);
 const max=Math.max(1,...data.map(val)); const plotHeight=HEIGHT-PAD_TOP-PAD_BOTTOM;
 const slot=(WIDTH-PAD_SIDE*2)/Math.max(1,data.length); const barWidth=Math.max(6,Math.min(26,slot*0.6));
 const gridValues=[...new Set([max,Math.round(max/2),0])]; const baseY=PAD_TOP+plotHeight; const cur=data[sel];
 const text=cur?`${cur.label}: ${bottomLabel} ${cur.registered} · ${topLabel} ${cur.guest} · Tổng ${cur.registered+cur.guest} ${unit}`:"";
 const pick=(clientX:number)=>{const r=ref.current?.getBoundingClientRect();if(!r)return;
  const px=(clientX-r.left)/r.width*WIDTH;setSel(Math.max(0,Math.min(data.length-1,Math.floor((px-PAD_SIDE)/slot))));};
 const toggle=(which:"b"|"t")=>{ // không tắt hết cả hai
  if(which==="b"){if(showBottom&&!showTop)return;setShowBottom(!showBottom);}
  else{if(showTop&&!showBottom)return;setShowTop(!showTop);}};
 return(<div className="chart-wrap" ref={ref}>
  <svg className="bar-chart chart-interactive" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" tabIndex={0}
   aria-label={`Biểu đồ cột chồng. ${text}. Dùng phím mũi tên để xem từng ngày.`}
   onKeyDown={useChartKeys(data.length,setSel,sel)}
   onPointerMove={e=>pick(e.clientX)} onPointerDown={e=>pick(e.clientX)}>
   {gridValues.map(v=>{const yy=baseY-(v/max)*plotHeight;return(<g key={v}>
    <line x1={PAD_SIDE} x2={WIDTH-PAD_SIDE} y1={yy} y2={yy} className="bar-grid"/>
    <text x={WIDTH-PAD_SIDE} y={yy-4} className="bar-grid-label" textAnchor="end">{v}</text></g>);})}
   {data.map((d,i)=>{const total=val(d);const hB=showBottom?(d.registered/max)*plotHeight:0;
    const hT=showTop?(d.guest/max)*plotHeight:0;const bx=PAD_SIDE+slot*i+(slot-barWidth)/2;
    return(<g key={d.date} opacity={i===sel?1:0.45}>
     {showBottom&&<rect x={bx} y={baseY-hB} width={barWidth} height={Math.max(hB,d.registered>0?3:0)} rx={3} fill={bottomColor}/>}
     {showTop&&<rect x={bx} y={baseY-hB-hT} width={barWidth} height={Math.max(hT,d.guest>0?3:0)} rx={3} fill={topColor}/>}
     {total>0&&<text x={bx+barWidth/2} y={baseY-hB-hT-5} className="bar-value" textAnchor="middle">{total}</text>}
     <text x={bx+barWidth/2} y={HEIGHT-8} className="bar-label" textAnchor="middle">{d.label}</text></g>);})}
  </svg>
  {cur&&<div className="chart-tooltip" style={{left:`${Math.max(14,Math.min(86,(PAD_SIDE+slot*sel+slot/2)/WIDTH*100))}%`}}>{text}</div>}
  <p className="chart-value-line" aria-live="polite">{text}</p>
  <ul className="chart-legend">
   <li><button type="button" className={`chart-legend-btn${showBottom?"":" is-off"}`} aria-pressed={showBottom} onClick={()=>toggle("b")}>
    <span className="donut-dot" style={{background:bottomColor}} aria-hidden="true"/>{bottomLabel}</button></li>
   <li><button type="button" className={`chart-legend-btn${showTop?"":" is-off"}`} aria-pressed={showTop} onClick={()=>toggle("t")}>
    <span className="donut-dot" style={{background:topColor}} aria-hidden="true"/>{topLabel}</button></li>
  </ul>
  <p className="chart-hint">Di chuột, chạm hoặc dùng phím mũi tên; bấm chú thích để bật tắt từng nhóm.</p>
 </div>);
}
