/* v38: perspective railway artwork. Visual only; no clocks, physics, or save writes. */
(function(root){'use strict';
const NS='http://www.w3.org/2000/svg',NEAR=10,FAR=420,SPACING=4,COUNT=45;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const finite=(n,f=0)=>Number.isFinite(Number(n))?Number(n):f;
const fmt=n=>n.toFixed(2);
function project(depth,lateral=0){
 if(!Number.isFinite(depth)||depth<NEAR||depth>FAR||!Number.isFinite(lateral))return null;
 const p=NEAR/depth,half=8+182*p;
 return {x:450+lateral*half,y:170+170*p,p,half};
}
function ties(x=0){
 const phase=((finite(x)%SPACING)+SPACING)%SPACING;
 const out=[];for(let i=COUNT-1;i>=0;i--){const depth=NEAR+i*SPACING+(SPACING-phase)%SPACING;const p=project(depth);if(p)out.push({...p,depth,alpha:clamp((depth-NEAR)/3,0,1)*clamp((190-depth)/25,0,1)});}
 return out;
}
function projectCity(obj,offset,direction){
 const d=offset+(obj.x-6)*32*direction;
 if(!Number.isFinite(d)||d<-16||d>520)return null;
 const side=(obj.y-6)*direction,depth=NEAR+Math.max(0,d)*.095;
 const p=project(depth,0);if(!p)return null;
 const scale=1.36*p.p,x=450+Math.sign(side)*(19+(205+Math.max(0,Math.abs(side)-1)*63)*scale),y=170+150*p.p;
 const opacity=clamp(Math.min((520-d)/110,(d+16)/16),0,1);
 if(x<-115||x>1015||opacity<=0)return null;
 return {x,y,scale,opacity,d,side};
}
function svg(tag,attrs={}){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;}
function set(n,k,v){const s=String(v);if(n.getAttribute(k)!==s)n.setAttribute(k,s);}
function makeRenderer(layer,legacy){
 const bed=svg('path',{d:'M436 170L464 170 700 340H200Z'}),shoulders=svg('path',{d:'M436 170L200 340M464 170L700 340',fill:'none','stroke-width':2}),far=svg('g'),sleepers=svg('g'),rails=svg('g');
 layer.replaceChildren(bed,shoulders,far,sleepers,rails);layer.setAttribute('pointer-events','none');layer.setAttribute('aria-hidden','true');
 for(let i=0;i<11;i++){const p=project(190+i*20);if(!p)continue;far.append(svg('path',{d:`M${fmt(450-p.half*1.2)} ${fmt(p.y)}H${fmt(450+p.half*1.2)}`,'stroke-width':.65,opacity:.55}));}
 const nodes=Array.from({length:COUNT},()=>{const g=svg('g',{'data-depth-tie':'1'}),body=svg('path'),shadow=svg('path'),plates=svg('path');g.append(shadow,body,plates);sleepers.append(g);return {g,body,shadow,plates};});
 const railBase=svg('path',{d:'M442 170L260 340M458 170L640 340',fill:'none','stroke-width':8}),railTop=svg('path',{d:'M442 170L260 340M458 170L640 340',fill:'none','stroke-width':3}),railLight=svg('path',{d:'M441 170L258 340M457 170L638 340',fill:'none','stroke-width':1.2});rails.append(railBase,railTop,railLight);
 let styleKey='',lastPosition=null;
 function render({x=0,enabled=true,night=false,winter=false,wet=false,tunnel=false,visibility=1000,reduced=false}={}){
  set(layer,'display',enabled?'inline':'none');if(legacy)set(legacy,'display',enabled?'none':'inline');if(!enabled)return {active:false};
  const fog=clamp(finite(visibility,1000)/350,.22,1),key=[!!night,!!winter,!!wet,!!tunnel,fog.toFixed(2)].join(':');
  if(key!==styleKey){styleKey=key;const dark=night||tunnel;set(bed,'fill',dark?'#3b464f':winter?'#9caab0':wet?'#59666c':'#818581');set(shoulders,'stroke',dark?'#26353b':winter?'#e1e9ed':'#6c746e');set(far,'stroke',dark?'#222e34':'#51534e');set(far,'opacity',fog);set(railBase,'stroke',dark?'#1f2b31':'#465159');set(railTop,'stroke',dark?'#8fa7b5':wet?'#e3eff5':'#bfcdd1');set(railLight,'stroke',dark?'#a6becb':'#f1f5f2');for(const t of nodes){set(t.body,'fill',dark?'#34373a':winter?'#6f7776':'#61574d');set(t.shadow,'fill',dark?'#202a30':'#414844');set(t.plates,'stroke',dark?'#9faeb4':'#536169');set(t.plates,'fill','none');}lastPosition=null;}
  const pos=reduced?0:finite(x);if(pos===lastPosition)return {active:true,count:COUNT};lastPosition=pos;
  const values=ties(pos);for(let i=0;i<nodes.length;i++){const t=nodes[i],v=values[i];if(!v){set(t.g,'opacity',0);continue;}const half=v.half*1.22,h=.7+5.3*v.p,y=v.y,lip=h*.5;set(t.g,'opacity',fmt(v.alpha*(fog+(1-fog)*v.p)));set(t.body,'d',`M${fmt(450-half)} ${fmt(y-h)}H${fmt(450+half)}L${fmt(450+half+lip)} ${fmt(y)}H${fmt(450-half-lip)}Z`);set(t.shadow,'d',`M${fmt(450-half-lip)} ${fmt(y)}H${fmt(450+half+lip)}v${fmt(lip)}H${fmt(450-half-lip)}Z`);set(t.plates,'d',`M${fmt(450-v.half-4*v.p)} ${fmt(y-lip)}h${fmt(8*v.p)}M${fmt(450+v.half-4*v.p)} ${fmt(y-lip)}h${fmt(8*v.p)}`);set(t.plates,'stroke-width',fmt(.5+2*v.p));}
  return {active:true,count:values.length};
 }
 return {render};
}
const api={project,ties,projectCity,makeRenderer,NEAR,FAR,COUNT,SPACING};if(typeof module==='object'&&module.exports)module.exports=api;else root.HOKKAIDO_CAB_DEPTH=api;
})(typeof window==='object'?window:globalThis);
