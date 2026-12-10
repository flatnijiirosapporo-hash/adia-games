(function(root){'use strict';
// Game dispatch planning only. Never writes company data or controls real signals.
const START=300,END=1440,GAP=2,TURN=8;
const num=(v,f=0)=>Number.isFinite(v)?v:f, int=(v,a,b,f=a)=>Math.max(a,Math.min(b,Math.floor(num(v,f))));
const time=v=>String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0');
const names={local:'普通',rapid:'快速',express:'特急',freight:'貨物'};
function cleanControl(raw,base){const ids=new Set(base.runs.map(r=>r.id)),runs=Object.create(null);for(const [id,c] of Object.entries(raw?.runs||{}).slice(0,240)){if(ids.has(id)&&c&&typeof c==='object')runs[id]={delay:int(c.delay,0,120,0),cancel:c.cancel===true};}const closures=[];for(const c of (Array.isArray(raw?.closures)?raw.closures:[]).slice(0,30)){if(!Number.isInteger(c?.edge)||c.edge<0||c.edge>=base.stops.length-1)continue;const start=int(c.start,START,END-1),end=int(c.end,START+1,END);if(end>start)closures.push({edge:c.edge,start,end});}return {runs,closures};}
function stationConfig(stations,count){return Array.from({length:count},(_,i)=>({platforms:int(stations?.[i]?.platforms,1,4,1),siding:stations?.[i]?.siding===true,storage:int(stations?.[i]?.storage,0,4,0)}));}
const overlap=(a,b)=>a.start<b.end&&b.start<a.end;
function build(base,stations,raw={}){
 const config=stationConfig(stations,base.stops.length),control=cleanControl(raw,base),resources=new Map(),runs=[],omitted=[],stock=new Map(),queues=new Map();
 const reserve=(k,x)=>{let a=resources.get(k);if(!a){a=[];resources.set(k,a);}a.push(x);};
 function collision(k,a){let end=0;for(const b of resources.get(k)||[])if(overlap(a,b))end=Math.max(end,b.end);return end;}
 for(const r of base.runs){let a=queues.get(r.unit);if(!a){a=[];queues.set(r.unit,a);}a.push(r);}for(const a of queues.values())a.sort((a,b)=>a.ordinal-b.ordinal);
 for(const [u,a] of queues)stock.set(u,{station:a[0].points[0].station,ready:START});
 const compare=(a,b)=>a.departure+(control.runs[a.id]?.delay||0)-(b.departure+(control.runs[b.id]?.delay||0))||a.unit-b.unit||a.ordinal-b.ordinal;
 while(queues.size){const source=[...queues.values()].map(a=>a[0]).sort(compare)[0],list=queues.get(source.unit);list.shift();if(!list.length)queues.delete(source.unit);const state=stock.get(source.unit),opts=control.runs[source.id]||{},origin=source.points[0].station,terminal=source.points.at(-1).station;
  const reject=reason=>omitted.push({id:source.id,unit:source.unit,service:source.service,ordinal:source.ordinal,reason,departure:source.departure});
  if(opts.cancel){reject('指令運休');continue;}if(state.station!==origin){reject('編成位置不一致');continue;}
  const baseDep=source.departure;let shift=Math.max(0,opts.delay||0,state.ready+2-baseDep,START+2-baseDep),accepted=null;
  // Reserve a complete journey atomically. A collision moves the entire run later;
  // no partial path can hold resources or produce a simulated deadlock.
  while(source.arrival+shift+2<=END){const pending=[],points=[],legs=[];let bump=shift;
   function check(k,start,end,kind,extra={}){const a={start:start+shift,end:end+shift,run:source.id,unit:source.unit,kind,...extra};const busy=collision(k,a);if(busy)bump=Math.max(bump,busy-start);pending.push([k,a]);}
   for(const l of source.legs){const a={start:l.start+shift,end:l.end+shift+GAP};check('block:'+l.key,l.start,l.end+GAP,'block',{edge:l.edge,direction:l.direction,travelEnd:l.end+shift});for(const c of control.closures){if(c.edge===l.edge&&overlap(a,c))bump=Math.max(bump,c.end-l.start);}legs.push({...l,start:l.start+shift,end:l.end+shift});}
   for(let i=0;i<source.points.length;i++){const p=source.points[i],first=i===0,last=i===source.points.length-1,begin=first?p.depart-2:p.arrive,end=last?p.arrive+2:p.depart+1,a={start:begin+shift,end:end+shift},cfg=config[p.station],choices=Array.from({length:cfg.platforms},(_,j)=>String(j+1));if(cfg.siding&&!first&&!last&&(source.service==='freight'||!p.stop))choices.push('siding');
    let selected=null,soon=Infinity;for(const line of choices){const k='platform:'+p.station+':'+line,blocked=collision(k,a);if(!blocked){selected=line;break;}soon=Math.min(soon,blocked-begin);}
    if(selected===null){bump=Math.max(bump,soon);}else pending.push(['platform:'+p.station+':'+selected,{...a,run:source.id,unit:source.unit,kind:'platform',station:p.station,line:selected}]);
    const events=new Set();if(!first)events.add(p.arrive);if(!last)events.add(p.depart);for(const t of events)check('switch:'+p.station,t,t+1,'switch',{station:p.station});
    points.push({...p,arrive:p.arrive+shift,depart:p.depart+shift,platform:selected,occupyStart:a.start,occupyEnd:a.end});
   }
   if(bump>shift){shift=Math.max(shift+1,bump);continue;}
   accepted={...source,departure:baseDep+shift,arrival:source.arrival+shift,delay:shift,requestedDelay:opts.delay||0,points,legs,baselineDeparture:baseDep,baselineArrival:source.arrival};for(const [k,a] of pending)reserve(k,a);break;
  }
  if(!accepted){reject('営業時間内の割当不可');continue;}runs.push(accepted);state.station=terminal;state.ready=accepted.arrival+TURN;
 }
 runs.sort((a,b)=>a.departure-b.departure||a.unit-b.unit);const reservations=[...resources].flatMap(([key,ls])=>ls.map(x=>({...x,key})));return {stops:base.stops,track:base.track,tracks:base.tracks||null,config,control,runs,omitted,baseOmitted:base.omitted||[],demand:base.demand,reservations,initial:[...new Set(base.runs.map(r=>r.unit))].map(unit=>({unit,station:base.runs.filter(r=>r.unit===unit).sort((a,b)=>a.ordinal-b.ordinal)[0].points[0].station}))};
}
function snapshot(plan,minute){const t=int(minute,START,END),active=plan.reservations.filter(x=>x.start<=t&&t<x.end),positions=[],yards=plan.config.map((p,i)=>({station:i,capacity:p.storage,units:[],overflow:[]}));
 for(const initial of plan.initial){const list=plan.runs.filter(r=>r.unit===initial.unit);let station=initial.station,shown=false;for(const r of list){if(t<r.points[0].occupyStart)break;if(t>=r.points.at(-1).occupyEnd){station=r.points.at(-1).station;continue;}const leg=r.legs.find(l=>l.start<=t&&t<l.end);if(leg){positions.push({unit:r.unit,id:r.id,at:leg.from+(leg.to-leg.from)*(t-leg.start)/(leg.end-leg.start),status:'走行',service:r.service});shown=true;break;}const p=r.points.find(p=>p.occupyStart<=t&&t<p.occupyEnd);if(p){positions.push({unit:r.unit,id:r.id,at:p.station,status:p.platform==='siding'?'待避線':'停車',service:r.service});shown=true;break;}}
  if(!shown){const y=yards[station];if(y.units.length<y.capacity)y.units.push(initial.unit);else y.overflow.push(initial.unit);}
 }
 const blocks=[];for(let i=0;i<plan.stops.length-1;i++){const keys=new Set(plan.reservations.filter(r=>r.kind==='block'&&r.edge===i).map(r=>r.key));const double=plan.tracks?plan.tracks[i]==='double':plan.track==='double'||[...keys].some(k=>k.endsWith(':'+1)||k.endsWith(':-1'));for(const dir of double?[1,-1]:[0]){const key='block:'+i+(dir?':'+dir:'');const r=active.find(x=>x.key===key),closed=plan.control.closures.some(c=>c.edge===i&&c.start<=t&&t<c.end);blocks.push({edge:i,direction:dir,status:closed?'閉鎖':r?t<r.travelEnd?'占有':'間隔確保':'空き',unit:r?.unit??null});}}
 return {minute:t,positions,blocks,platforms:active.filter(x=>x.kind==='platform'),switches:active.filter(x=>x.kind==='switch'),yards};
}
function fromCompany(tt,e,s,r,settings){const input=tt.fromCompany(e,s,r,settings),base={...tt.build(input),tracks:input.tracks};return {base,stations:typeof e.swStations==='function'?e.swStations(s,r):[]};}
const api={START,END,time,names,build,snapshot,cleanControl,fromCompany};if(typeof module==='object'&&module.exports)module.exports=api;else root.HOKKAIDO_DISPATCH=api;
})(typeof window==='object'?window:globalThis);
