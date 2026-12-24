"use client";
import { useRef, useState } from "react";
function useChartKeys(len:number,set:(i:number)=>void,cur:number){
 return (e:React.KeyboardEvent)=>{let n:number|null=null;
 if(e.key==="ArrowRight"||e.key==="ArrowDown")n=Math.min(len-1,cur+1);
 else if(e.key==="ArrowLeft"||e.key==="ArrowUp")n=Math.max(0,cur-1);
 else if(e.key==="Home")n=0; else if(e.key==="End")n=len-1;
 if(n!==null){e.preventDefault();set(n);}};
}

export interface DonutSlice { label: string; value: number; color: string; }
const SIZE=190,R=74,STROKE=30,CIRC=2*Math.PI*R;
export default function DonutChart({slices,centerLabel,unit=""}:{slices:DonutSlice[];centerLabel:string;unit?:string}){
 const [sel,setSel]=useState(0);
 const total=slices.reduce((s,a)=>s+a.value,0); let offset=0;
 const arcs=slices.map(s=>{const frac=total>0?s.value/total:0;const arc={...s,frac,start:offset};offset+=frac;return arc;});
 const cur=arcs[Math.min(sel,arcs.length-1)];
 const text=cur?`${cur.label}: ${cur.value}${unit?` ${unit}`:""} (${total>0?Math.round(cur.frac*100):0}%)`:"";
 return(<div>
  <div className="donut-wrap">
   <svg className="donut-chart chart-interactive" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" tabIndex={0}
    aria-label={`Biểu đồ tròn. ${text}. Dùng phím mũi tên để xem từng phần.`}
    onKeyDown={useChartKeys(arcs.length,setSel,sel)}>
    <circle cx={SIZE/2} cy={SIZE/2} r={R} fill="none" stroke="#eef2f7" strokeWidth={STROKE}/>
    {arcs.map((a,i)=>a.value>0&&(<circle key={a.label} cx={SIZE/2} cy={SIZE/2} r={R} fill="none" stroke={a.color}
      strokeWidth={i===sel?STROKE+8:STROKE} opacity={i===sel?1:0.55} style={{cursor:"pointer"}}
      strokeDasharray={`${Math.max(a.frac*CIRC-2,0.5)} ${CIRC}`} strokeDashoffset={-a.start*CIRC}
      transform={`rotate(-90 ${SIZE/2} ${SIZE/2})`}
      onPointerEnter={()=>setSel(i)} onPointerDown={()=>setSel(i)}/>))}
    <text x={SIZE/2} y={SIZE/2-2} className="donut-total" textAnchor="middle">{cur?`${total>0?Math.round(cur.frac*100):0}%`:total}</text>
    <text x={SIZE/2} y={SIZE/2+18} className="donut-center-label" textAnchor="middle">{cur?cur.label:centerLabel}</text>
   </svg>
   <ul className="donut-legend">{arcs.map((a,i)=>(
    <li key={a.label} className={a.value===0?"donut-legend-zero":undefined}>
     <button type="button" className={`donut-legend-btn${i===sel?" is-active":""}`} aria-pressed={i===sel}
      onClick={()=>setSel(i)} onPointerEnter={()=>setSel(i)}>
      <span className="donut-dot" style={{background:a.color}} aria-hidden="true"/>
      <span className="donut-legend-label">{a.label}</span>
      <b>{a.value}{unit?` ${unit}`:""}</b>
      <span className="donut-legend-pct">{total>0?`${Math.round(a.frac*100)}%`:"—"}</span>
     </button></li>))}
   </ul>
  </div>
  <p className="chart-value-line" aria-live="polite">{text} · Tổng {total}{unit?` ${unit}`:""} {centerLabel}</p>
  <p className="chart-hint">Di chuột, chạm vào vòng hoặc chú thích để xem từng phần.</p>
 </div>);
}
