(function(root){
'use strict';
// Pure display model. No access to storage, audio, or the simulation engine.
const profiles={
 standard:{name:'標準',family:'analog',body:'#354b5b',face:'#142734',edge:'#7796a6',accent:'#a6e3d8',aux:'駆動負荷',secondary:'制動指令',form:'single'},
 steam:{name:'蒸気機関車',family:'brass',body:'#40332b',face:'#e3d5af',edge:'#b99358',accent:'#f5cb7d',aux:'蒸気出力',secondary:'制動指令',form:'dual'},
 diesel:{name:'普通気動車',family:'analog',body:'#46584b',face:'#172d27',edge:'#a7b5a0',accent:'#dce5a4',aux:'機関負荷',secondary:'制動指令',form:'single'},
 dieselExpress:{name:'特急気動車',family:'analog',body:'#60443e',face:'#261c1c',edge:'#b99b81',accent:'#ffd3aa',aux:'機関負荷',secondary:'制動指令',form:'single'},
 electric:{name:'電車',family:'hybrid',body:'#284e52',face:'#122d35',edge:'#80aaa8',accent:'#8ef0cf',aux:'駆動負荷',secondary:'制動指令',form:'single'},
 locomotive:{name:'ディーゼル機関車',family:'analog',body:'#51483a',face:'#211f1c',edge:'#c0ab80',accent:'#f4d08b',aux:'機関負荷',secondary:'制動指令',form:'dual'},
 electricLoco:{name:'電気機関車',family:'hybrid',body:'#435269',face:'#192330',edge:'#8eaccd',accent:'#a9d2ff',aux:'駆動負荷',secondary:'制動指令',form:'dual'},
 shinkansen:{name:'新幹線',family:'digital',body:'#344e61',face:'#091d2e',edge:'#8eacbd',accent:'#9beeff',aux:'駆動負荷',secondary:'制動指令',form:'single'},
 subway:{name:'地下鉄',family:'digital',body:'#3e405a',face:'#151b30',edge:'#969dca',accent:'#d2d5ff',aux:'駆動負荷',secondary:'制動指令',form:'single'},
 tram:{name:'路面電車',family:'tram',body:'#675041',face:'#e2d5b9',edge:'#c2a783',accent:'#ffe1a1',aux:'駆動負荷',secondary:'制動指令',form:'single'}
};
const num=(v,f=0)=>typeof v==='number'&&Number.isFinite(v)?v:f;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,num(v,a)));
const theme=id=>({...profiles[Object.hasOwn(profiles,id)?id:'standard'],id:Object.hasOwn(profiles,id)?id:'standard'});
function values(input={}){
 const id=theme(input.id).id,base=clamp(input.base,25,140),max=clamp(Math.ceil((base+20)/20)*20,60,160),speed=Math.round(clamp(input.speed,0,300)),limit=Math.round(clamp(input.limit,0,140)),safe=Math.round(clamp(input.safe,0,limit)),notch=Math.round(clamp(num(input.notch),-4,4)),power=Math.max(0,notch)*25,brake=Math.max(0,-notch)*25;
 const phase=['ready','running','station','incident','retry','complete'].includes(input.phase)?input.phase:'ready',aspect=['red','yellow','green'].includes(input.aspect)?input.aspect:'unknown';
 const mode=input.paused?'一時停止':({ready:'発車準備',running:notch>0?'加速':notch<0?'制動':'惰行',station:'駅停車',incident:'安全確認',retry:'再挑戦',complete:'運転終了'})[phase];
 return {id,max,speed,limit,safe,notch,power,brake,load:Math.round(clamp(input.load,0,100)),mode,phase,aspect,aspectLabel:({red:'停止',yellow:'注意',green:'進行',unknown:'未表示'})[aspect],over:limit>0&&num(input.speed)>limit+.5,command:notch>0?'P'+notch:notch<0?'B'+(-notch):'N'};
}
function angle(v,max){return -120+240*clamp(v,0,max)/max;}
const NS='http://www.w3.org/2000/svg';
function el(tag,attrs={},text){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=String(text);return n;}
function create(host){
 if(!host)return null;
 let key='',refs={},last='';
 const set=(n,k,v)=>{const t=String(v);if(n.getAttribute(k)!==t)n.setAttribute(k,t);};
 const txt=(n,v)=>{const t=String(v);if(n.textContent!==t)n.textContent=t;};
 function build(t,max){
  const light=t.family==='brass'||t.family==='tram',ink=light?'#26302b':'#e9f4f4',face=t.face;
  const s=el('svg',{viewBox:'0 0 760 188',width:'100%',role:'img','aria-label':t.name+'のゲーム用運転台','data-cab-profile':t.id,'data-cab-family':t.family,style:'display:block;width:100%;height:auto;border-radius:10px;max-height:250px;'});
  const add=(parent,tag,a,text)=>{const n=el(tag,a,text);parent.append(n);return n;};
  const rect=(p,x,y,w,h,fill,stroke=t.edge,rx=6)=>add(p,'rect',{x,y,width:w,height:h,rx,fill,stroke,'stroke-width':1.3});
  const line=(p,x1,y1,x2,y2,stroke,width=1)=>add(p,'line',{x1,y1,x2,y2,stroke,'stroke-width':width,'stroke-linecap':'round'});
  const text=(p,x,y,label,size=11,fill='#dce9ed',anchor='middle')=>add(p,'text',{x,y,'font-size':size,fill,'font-weight':700,'text-anchor':anchor,'font-family':'system-ui,sans-serif'},label);
  const circle=(p,x,y,r,fill,stroke='none',sw=1)=>add(p,'circle',{cx:x,cy:y,r,fill,stroke,'stroke-width':sw});
  rect(s,1,1,758,186,t.body,t.edge,12);rect(s,10,10,740,168,'#0d1921',t.edge,10);
  for(const [x,y] of [[17,17],[743,17],[17,171],[743,171]]){circle(s,x,y,3,t.edge);line(s,x-1.5,y,x+1.5,y,'#1b2930');}
  text(s,32,26,t.name+' ｜ '+(t.family==='digital'?'デジタル':t.family==='hybrid'?'複合計器':'アナログ'),11,t.accent,'start');
  function gauge(cx,cy,r,title,maximum,step){
   const g=add(s,'g',{});circle(g,cx,cy,r+4,t.edge);circle(g,cx,cy,r,face,'#23353b',2);
   for(let v=0;v<=maximum;v+=step){const a=angle(v,maximum)*Math.PI/180,at=d=>[cx+Math.sin(a)*d,cy-Math.cos(a)*d],p=at(r-5),q=at(r-11);line(g,...p,...q,ink,1.3);if(v% (step*2)===0||v===maximum){const l=at(r-20);text(g,l[0],l[1]+3,v,8,ink);}}
   text(g,cx,cy+r-8,title,9,ink);
   const needle=add(g,'g',{transform:`rotate(-120 ${cx} ${cy})`});line(needle,cx,cy+6,cx,cy-r+12,light?'#a84637':t.accent,2.5);circle(g,cx,cy,4,t.edge);return {needle,cx,cy,maximum};
  }
  const digital=t.family==='digital',hybrid=t.family==='hybrid';
  if(digital){rect(s,28,35,260,130,face,t.edge,8);text(s,43,54,'速度 / km/h',11,t.accent,'start');refs.speed=text(s,158,105,'0',52,t.accent);rect(s,45,126,225,13,'#2a4150','#496072',3);refs.speedbar=rect(s,46,127,0,11,t.accent,'none',2);text(s,45,155,'0',10,'#b6cbd5','start');text(s,270,155,max,10,'#b6cbd5','end');}
  else {refs.gauge=gauge(108,100,63,'km/h',max,max<=80?10:20);rect(s,183,35,105,130,face,t.edge,6);text(s,235,56,'速度 km/h',10,ink);refs.speed=text(s,235,89,'0',29,ink);text(s,235,115,'指令',10,ink);refs.commandSmall=text(s,235,146,'N',24,ink);}
  rect(s,298,35,174,130,hybrid?'#102b32':'#152831',t.edge,7);
  text(s,313,54,'制限 / 目安 km/h',11,t.accent,'start');refs.limit=text(s,343,83,'0',24,'#ffd18a');refs.safe=text(s,427,83,'0',24,'#b7f1d3');
  line(s,310,92,460,92,'#4c626c');text(s,312,110,'信号',10,'#b9cbd5','start');refs.lamp=circle(s,346,109,7,'#71818a','#9caab0');refs.signal=text(s,399,113,'未表示',12,'#dce9ed');refs.mode=text(s,385,146,'発車準備',13,t.accent);
  rect(s,482,35,250,130,face,t.edge,7);
  text(s,496,53,t.aux+'（演出）',10,ink,'start');
  if(t.family==='brass'||t.family==='analog'||t.family==='tram')refs.aux=gauge(523,97,33,'%',100,25);
  else {rect(s,495,65,86,12,'#34434c',t.edge,3);refs.loadbar=rect(s,496,66,0,10,t.accent,'none',2);}
  refs.load=text(s,533,145,'0%',13,ink);
  text(s,643,49,t.form==='dual'?'加速・制動':'マスコン指令',10,ink);
  refs.command=text(s,643,153,'N',18,ink);
  function slot(x,label){rect(s,x-13,62,26,65,'#10191d',t.edge,9);for(let i=0;i<5;i++)line(s,x+14,65+i*15,x+19,65+i*15,t.edge);text(s,x,60,label,9,ink);return rect(s,x-11,106,22,14,t.edge,'#e5e5d9',4);}
  if(t.form==='dual'){refs.powerLever=slot(604,'P');refs.brakeLever=slot(679,'B');}
  else {rect(s,624,64,38,65,'#111d22',t.edge,9);for(let i=0;i<9;i++)line(s,663,65+i*7.5,669,65+i*7.5,t.edge);refs.lever=rect(s,627,91,32,11,t.edge,'#dce8e8',4);text(s,614,72,'P',9,ink);text(s,614,99,'N',9,ink);text(s,614,126,'B',9,ink);}
  refs.power=text(s,590,174,'P 0%',10,t.accent);refs.brake=text(s,686,174,'B 0%',10,'#ffd18a');
  const summary=document.createElement('p');summary.style.cssText='font-size:13px;line-height:1.6;margin:6px 2px 0;overflow-wrap:anywhere;color:inherit';summary.dataset.consoleSummary='1';refs.summary=summary;
  host.replaceChildren(s,summary);host.dataset.cabProfile=t.id;host.dataset.cabFamily=t.family;refs.svg=s;
 }
 function render(input){
  const v=values(input),t=theme(v.id),next=v.id+'|'+v.max;if(key!==next){refs={};build(t,v.max);key=next;last='';}
  const signature=JSON.stringify(v);if(signature===last)return v;last=signature;
  const move=(g,value)=>{if(g)set(g.needle,'transform',`rotate(${angle(value,g.maximum)} ${g.cx} ${g.cy})`);};
  move(refs.gauge,v.speed);move(refs.aux,v.load);
  txt(refs.speed,v.speed);set(refs.speed,'fill',v.over?'#e65448':(t.family==='brass'||t.family==='tram'?'#26302b':t.accent));
  if(refs.speedbar)set(refs.speedbar,'width',224*clamp(v.speed/v.max,0,1));
  if(refs.loadbar)set(refs.loadbar,'width',84*v.load/100);
  txt(refs.load,v.load+'%');txt(refs.limit,v.limit||'—');txt(refs.safe,v.limit?v.safe:'—');txt(refs.signal,v.aspectLabel);set(refs.lamp,'fill',({red:'#ff5454',yellow:'#ffd36d',green:'#52d9a2',unknown:'#71818a'})[v.aspect]);txt(refs.mode,v.mode);txt(refs.command,v.command);if(refs.commandSmall)txt(refs.commandSmall,v.command);
  if(refs.lever)set(refs.lever,'y',91-v.notch*7.5);if(refs.powerLever)set(refs.powerLever,'y',106-v.power*.41);if(refs.brakeLever)set(refs.brakeLever,'y',106-v.brake*.41);
  txt(refs.power,'P '+v.power+'%');txt(refs.brake,'B '+v.brake+'%');
  set(refs.svg,'aria-label',t.name+'のゲーム用運転台。速度 '+v.speed+' km/h、制限 '+v.limit+'、目安 '+v.safe+'、指令 '+v.command+'、信号 '+v.aspectLabel+'、'+v.mode);
  txt(refs.summary,t.name+' ｜ '+v.speed+' km/h ／ 制限 '+(v.limit||'—')+' ／ 目安 '+(v.limit?v.safe:'—')+' ｜ '+v.command+' ｜ 信号：'+v.aspectLabel+' ｜ '+v.mode+(v.over?' ｜ 速度超過':''));
  host.dataset.command=v.command;host.dataset.speed=String(v.speed);host.dataset.signal=v.aspect;return v;
 }
 return {render};
}
root.HOKKAIDO_CAB_CONSOLE={theme,values,angle,create,ids:Object.keys(profiles)};
})(typeof window==='undefined'?globalThis:window);
