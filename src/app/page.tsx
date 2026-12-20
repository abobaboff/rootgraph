'use client';
import { useEffect, useMemo, useState } from 'react';
import { ReactFlow, Background, Controls, MiniMap, type Edge, type Node } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

type Course={id:string;title:string;category:string};
type Graph={nodes:Array<{id:string;title:string;summary:string;prerequisiteIds:string[]}>;edges:Array<{id:string;source:string;target:string}>};
export default function Home(){
 const [data,setData]=useState<{courses:Course[]}>({courses:[]}); const [graph,setGraph]=useState<Graph>({nodes:[],edges:[]}); const [tab,setTab]=useState('graph');
 useEffect(()=>{fetch('/api/bootstrap').then(r=>r.json()).then(setData); fetch('/api/courses/demo/graph').then(r=>r.ok?r.json():null).then(g=>g&&setGraph(g));},[]);
 const nodes=useMemo<Node[]>(()=>graph.nodes.map((n,i)=>({id:n.id,position:{x:(i%3)*240,y:Math.floor(i/3)*130},data:{label:<div><strong>{n.title}</strong><small>{n.summary}</small></div>},type:'default'})),[graph]);
 const edges=useMemo<Edge[]>(()=>graph.edges.map(e=>({id:e.id,source:e.source,target:e.target,animated:true})),[graph]);
 return <main className="shell"><header><div><h1>RootGraph</h1><p>Find the root concept. Learn together.</p></div><span className="badge">Local Engine</span></header><nav>{[['graph','Graph'],['diagnostic','Diagnostic'],['campus','Campus'],['import','Import']].map(([id,label])=><button className={tab===id?'active':''} key={id} onClick={()=>setTab(id)}>{label}</button>)}</nav><section className="panel"><h2>{tab==='graph'?'Knowledge Graph':tab==='diagnostic'?'Adaptive Diagnostic':tab==='campus'?'Campus Loop':'Import Course'}</h2><p className="muted">{tab==='graph'?'Prerequisites and likely root gaps':tab==='diagnostic'?'Short questions update your mastery vector':tab==='campus'?'Share resources and find reciprocal study partners':'Paste course notes to build a concept DAG'}</p>{tab==='graph'?<div className="flow"><ReactFlow nodes={nodes} edges={edges} fitView><Background/><Controls/><MiniMap/></ReactFlow></div>:<div className="cards">{data.courses.map(c=><article key={c.id}><b>{c.title}</b><small>{c.category}</small><button onClick={()=>setTab(c.id==='demo'?'graph':tab)}>Open</button></article>)}</div>}</section></main>
}
