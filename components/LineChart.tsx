"use client";
import { useRef, useState } from "react";
function useChartKeys(len:number,set:(i:number)=>void,cur:number){
 return (e:React.KeyboardEvent)=>{let n:number|null=null;
 if(e.key==="ArrowRight"||e.key==="ArrowDown")n=Math.min(len-1,cur+1);
 else if(e.key==="ArrowLeft"||e.key==="ArrowUp")n=Math.max(0,cur-1);
 else if(e.key==="Home")n=0; else if(e.key==="End")n=len-1;
 if(n!==null){e.preventDefault();set(n);}};
}

export interface LinePoint { label: string; value: number | null; tooltip?: string; }
const WIDTH=560,HEIGHT=190,PAD_TOP=18,PAD_BOTTOM=24,PAD_SIDE=14;
export default function LineChart({data,color="#1dd1a1",unit="",maxValue,labelZero=false}:{data:LinePoint[];color?:string;unit?:string;maxValue?:number;labelZero?:boolean}){
 const valid=data.map((d,i)=>d.value===null?-1:i).filter(i=>i>=0);
 const [sel,setSel]=useState(valid.length?valid[valid.length-1]:0);
 const ref=useRef<HTMLDivElement>(null);
 const values=data.map(d=>d.value).filter((v):v is number=>v!==null);
 const max=Math.max(1,maxValue??Math.max(0,...values));
 const plotHeight=HEIGHT-PAD_TOP-PAD_BOTTOM;
 const stepX=data.length>1?(WIDTH-PAD_SIDE*2)/(data.length-1):0;
 const x=(i:number)=>PAD_SIDE+stepX*i, y=(v:number)=>PAD_TOP+plotHeight-(v/max)*plotHeight;
 const gridValues=[...new Set([max,Math.round(max/2),0])];
 const points=data.flatMap((d,i)=>d.value===null?[]:[{x:x(i),y:y(d.value)}]);
 const baseY=PAD_TOP+plotHeight, cur=data[sel];
 const text=cur?(cur.tooltip??`${cur.label}: ${cur.value??"không có dữ liệu"}${cur.value!==null?` ${unit}`:""}`):"";
 const pick=(clientX:number)=>{const r=ref.current?.getBoundingClientRect();if(!r||!data.length)return;
  const px=(clientX-r.left)/r.width*WIDTH;let best=0,bd=1e9;
  data.forEach((_,i)=>{const d=Math.abs(x(i)-px);if(d<bd){bd=d;best=i;}});setSel(best);};
 const moveSel=(i:number)=>{ // keyboard skips null days
   setSel(i);};
 const keys=(e:React.KeyboardEvent)=>{let n:number|null=null;
  if(e.key==="ArrowRight")n=valid.find(i=>i>sel)??sel;
  else if(e.key==="ArrowLeft")n=[...valid].reverse().find(i=>i<sel)??sel;
  else if(e.key==="Home")n=valid[0]??0; else if(e.key==="End")n=valid[valid.length-1]??0;
  if(n!==null){e.preventDefault();moveSel(n);}};
 return(<div className="chart-wrap" ref={ref}>
  <svg className="bar-chart chart-interactive" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" tabIndex={0}
   aria-label={`Biểu đồ đường. ${text}. Dùng phím mũi tên để xem từng ngày.`} onKeyDown={keys}
   onPointerMove={e=>pick(e.clientX)} onPointerDown={e=>pick(e.clientX)}>
   {gridValues.map(v=>(<g key={v}><line x1={PAD_SIDE} x2={WIDTH-PAD_SIDE} y1={y(v)} y2={y(v)} className="bar-grid"/>
    <text x={WIDTH-PAD_SIDE} y={y(v)-4} className="bar-grid-label" textAnchor="end">{v}{unit}</text></g>))}
   {points.length>1&&(<><path d={`M ${points.map(p=>`${p.x},${p.y}`).join(" L ")} L ${points[points.length-1].x},${baseY} L ${points[0].x},${baseY} Z`} fill={color} opacity={0.16}/>
    <path d={`M ${points.map(p=>`${p.x},${p.y}`).join(" L ")}`} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round"/></>)}
   {cur&&<line x1={x(sel)} x2={x(sel)} y1={PAD_TOP} y2={baseY} className="chart-crosshair"/>}
   {data.map((d,i)=>(<g key={`${d.label}-${i}`} opacity={i===sel?1:0.55}>
     {d.value!==null&&(<> <circle cx={x(i)} cy={y(d.value)} r={i===sel?6:3.5} fill="#fff" stroke={color} strokeWidth={i===sel?3:2}/>
      {(d.value>0||labelZero)&&<text x={x(i)} y={y(d.value)-8} className="bar-value" textAnchor="middle">{d.value}{unit}</text>}</>)}
     <text x={x(i)} y={HEIGHT-8} className="bar-label" textAnchor="middle">{d.label}</text></g>))}
  </svg>
  {cur&&<div className="chart-tooltip" style={{left:`${Math.max(14,Math.min(86,x(sel)/WIDTH*100))}%`}}>{text}</div>}
  <p className="chart-value-line" aria-live="polite">{text}</p>
  <p className="chart-hint">Di chuột, chạm hoặc dùng phím mũi tên để xem từng ngày.</p>
 </div>);
}
