window.HOKKAIDO_CAB=(function cabEngine(){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), finite=(v,f=0)=>Number.isFinite(Number(v))?Number(v):f;
 const questions=[{label:"運転を見合わせ、担当者へ状況を伝え、案内と安全確認を行う",cost:100,loss:0,delay:0,score:0,feedback:"状況共有と乗客案内が整いました。"},{label:"安全確認だけ依頼し、乗客への案内は後回し",cost:180,loss:7,delay:30,score:10,feedback:"案内不足で問い合わせや乗客の離脱が増えました。"},{label:"信号の担当ではなく、車両整備チームだけに依頼する",cost:280,loss:12,delay:60,score:20,feedback:"担当違いで再手配が必要になりました。"},{label:"運休を続けるだけで、点検の依頼を先送りする",cost:400,loss:18,delay:90,score:30,feedback:"復旧が遅れ、利用者の信用を失いました。"}];
 const makeScenario=function scenario(s){const n=s.passengers, deadline=45+Math.floor(Math.random()*7)*10, weather=s.weather==="snow"?20:s.weather==="rain"?10:0;const plans=["安全確認後に定期便を再開","確認済み道路の代替便","確認済み区間で列車・代替便を併用","確認済み経路で臨時輸送"].map((name,i)=>({name,capacity:Math.max(1,Math.round(n*(.55+Math.random()*.85))),time:20+weather+Math.floor(Math.random()*10)*10,cost:100+i*35+Math.floor(Math.random()*12)*20}));const k=Math.floor(Math.random()*4);plans[k].capacity=Math.max(n,plans[k].capacity);plans[k].time=Math.min(deadline,plans[k].time);const best=plans.map((p,i)=>({...p,i})).filter(p=>p.capacity>=n&&p.time<=deadline).sort((a,b)=>a.cost-b.cost||a.time-b.time||a.i-b.i)[0];return {text:"乗客 "+n+"人、接続期限 "+deadline+"分。天候："+({snow:"雪",rain:"雨",clear:"晴れ"}[s.weather])+"。すべて担当者の安全確認・運行許可を前提とした計画です。全員を期限内に輸送できる最安の案を選択。同額なら所要時間が短い案、さらに同じなら記載順を優先。",best:best.i,questions:plans.map((p,i)=>{const short=p.capacity<n,late=p.time>deadline,g=i===best.i?0:short&&late?3:short||late?2:1;return {label:p.name+"｜"+p.capacity+"人・"+p.time+"分・"+p.cost+"G",grade:g,cost:p.cost+[0,80,180,300][g],loss:[0,7,12,18][g],delay:[0,30,60,90][g],score:[0,10,20,30][g],feedback:g===0?"期限・容量・費用の条件を満たす最適案です。":short&&late?"容量と期限の両方が不足します。":short?"輸送容量が不足しています。":late?"接続期限を超えています。":"同じ条件を満たす、より低費用または短時間の案があります。"}})}};
 const variedScenario=function variedScenario(s,rng=Math.random){
 const types={signal:["信号設備の異常","担当者の確認後に定期便を再開","確認済み経路の代替バス","折返し列車とバスの併用","臨時輸送の手配"],weather:["悪天候・輸送計画変更","天候回復後の定期便","確認済み道路の代替便","区間分割と代替輸送","別経路の臨時便"],vehicle:["車両の不具合","点検完了後の定期便","代替車両を手配","予備車と代替バス","別路線からの応援輸送"],connection:["接続便の遅延","次の定期便へ振替","予約車の手配","列車と予約車を併用","臨時接続便の手配"],crowd:["乗客集中・輸送不足","次の定期便へ分散","臨時車両を手配","定期便と代替便に分散","他路線と輸送を調整"]};
 const kind=s.signal?.kind||"signal",t=types[kind]||types.signal,n=Math.max(1,s.onboard??s.passengers),rnd=k=>Math.min(k-1,Math.max(0,Math.floor(rng()*k))),deadline=45+rnd(7)*10,weather=s.weather==="snow"?20:s.weather==="rain"?10:0,urgent=Math.max(1,Math.min(n,Math.round(n*(.25+rnd(5)*.1)))),fee=1+rnd(4),complex=s.hard,units=complex?urgent:n;
 const plans=t.slice(1).map((name,i)=>({name,capacity:Math.max(1,Math.round(n*(.65+rnd(9)*.1))),time:20+weather+rnd(10)*10,cost:100+i*35+rnd(12)*20}));
 const k=rnd(4),j=(k+1+rnd(3))%4;for(const i of [k,j]){plans[i].capacity=Math.max(units,plans[i].capacity);plans[i].time=Math.min(deadline,plans[i].time)}
 for(const p of plans){p.early=Math.min(n,p.capacity);p.total=p.cost+(complex?(n-p.early)*fee:0);p.late=complex?Math.max(n-p.early,0):0}
 const sorted=plans.map((p,i)=>({...p,i})).filter(p=>p.capacity>=units&&p.time<=deadline).sort((a,b)=>a.total-b.total||a.time-b.time||a.i-b.i),best=sorted[0],bestCost=best.total;
 return {title:t[0],text:"乗客 "+n+"人、"+(complex?"早期輸送が必要な乗客 "+urgent+"人、":"")+"接続期限 "+deadline+"分。天候："+({snow:"雪",rain:"雨",clear:"晴れ"}[s.weather])+"。"+(complex?"残りの乗客は確認済み後続便で輸送でき、1人あたり "+fee+"G の補償費がかかります。早期輸送人数と期限を満たす総費用（直接費＋補償費）が最小の案を選択。":"全員を期限内に輸送できる最安の案を選択。")+"同額なら所要時間が短い案、さらに同じなら計画番号の小さい方。全案は担当者の安全確認を前提とする架空の計画です。",best:best.i,questions:plans.map((p,i)=>{const short=p.capacity<units,late=p.time>deadline,g=i===best.i?0:short&&late?3:short||late?2:1;return {label:"計画"+(i+1)+"："+p.name+"｜"+(complex?"早期 ":"")+p.capacity+"人・"+p.time+"分・直接費 "+p.cost+"G"+(complex?"（後続 "+p.late+"人）":""),grade:g,cost:g===0?p.total:Math.max(bestCost,p.total)+[0,80,180,300][g],loss:[0,7,12,18][g],delay:[0,30,60,90][g],score:[0,10,20,30][g],feedback:"総費用 "+p.total+"G。"+(g===0?"期限・輸送条件を満たす最適案です。":short&&late?"輸送人数と期限の両方を満たせません。":short?"必要な輸送人数が不足しています。":late?"接続期限を超えています。":"より適切な費用・時間の計画があります。")}})};
};
 function shuffle(){const a=[0,1,2,3];for(let i=3;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
 const missions=[{"name":"定時運転","desc":"指定停車駅すべて・得点85点以上・追加遅延60秒以内（ダイヤ有効時は終着の遅れも60秒以内）","score":85,"delay":60,"loss":30,"bonus":150},{"name":"乗客満足度","desc":"指定停車駅すべて・得点75点以上・乗客減少8人以内","score":75,"delay":120,"loss":8,"bonus":200},{"name":"ベテラン運転士","desc":"指定停車駅すべて・得点90点以上・追加遅延なし・乗客減少なし","score":90,"delay":0,"loss":0,"bonus":350},{"name":"遅延回復","desc":"45秒遅れで出発・終着30秒以内の遅れ・速度超過なし・再挑戦なし・得点80点以上","score":80,"delay":120,"loss":30,"bonus":450},{"name":"冬の吹雪運転","desc":"冬・積雪40cm・吹雪固定。指定停車駅すべて、得点80点以上、再挑戦・速度制限超過なし、悪天候の目安速度超過2秒以内、追加遅延120秒以内、乗客減少30人以内","score":80,"delay":120,"loss":30,"bonus":500},{"name":"秋の雨天運転","desc":"秋・雨固定。指定停車駅すべて、得点85点以上、再挑戦・速度制限超過なし、悪天候の目安速度超過2秒以内、追加遅延90秒以内、乗客減少20人以内","score":85,"delay":90,"loss":20,"bonus":350},{"name":"車両基地への入庫","desc":"終着駅で全員降車後、架空の車両基地に入庫。指定停車地点すべて、入庫停止誤差5m以内、速度制限超過・再挑戦なし、得点80点以上、追加遅延120秒以内、乗客減少30人以内","score":80,"delay":120,"loss":30,"bonus":550}];
 const profiles={"standard":{"label":"標準","power":0.18,"brake":0.31,"drag":0.035,"tone":38,"slope":0.55,"noise":1,"wave":"triangle","color":"#7d9cb0"},"diesel":{"label":"普通気動車","power":0.15,"brake":0.28,"drag":0.04,"tone":42,"slope":0.42,"noise":1.1,"wave":"triangle","color":"#b6a178"},"dieselExpress":{"label":"特急・急行気動車","power":0.19,"brake":0.31,"drag":0.035,"tone":54,"slope":0.62,"noise":1,"wave":"triangle","color":"#a78762"},"electric":{"label":"電車","power":0.24,"brake":0.36,"drag":0.029,"tone":72,"slope":2.05,"noise":0.65,"wave":"sine","color":"#63b8a9"},"locomotive":{"label":"機関車・客車","power":0.13,"brake":0.25,"drag":0.045,"tone":32,"slope":0.33,"noise":1.3,"wave":"triangle","color":"#b98a69"},"electricLoco":{"label":"電気機関車","power":0.16,"brake":0.28,"drag":0.04,"tone":49,"slope":1.4,"noise":0.85,"wave":"sine","color":"#83accb"},"steam":{"label":"蒸気機関車","power":0.115,"brake":0.24,"drag":0.052,"tone":28,"slope":0.65,"noise":1.55,"wave":"triangle","color":"#918f89"},"shinkansen":{"label":"新幹線","power":0.215,"brake":0.35,"drag":0.024,"tone":84,"slope":2.25,"noise":0.75,"wave":"sine","color":"#6fb9c2"},"subway":{"label":"地下鉄","power":0.28,"brake":0.4,"drag":0.03,"tone":62,"slope":2.4,"noise":0.8,"wave":"sine","color":"#94a6d3"},"tram":{"label":"路面電車","power":0.235,"brake":0.38,"drag":0.055,"tone":66,"slope":1.7,"noise":1,"wave":"sine","color":"#c0a265"}};
 function profileFor(v={}){const kind=String(v?.kind||""),type=v?.type;let id="standard";if(type==="shinkansen")id="shinkansen";else if(type==="subway")id="subway";else if(type==="sapporo-tram"||type==="hakodate-tram")id="tram";else if(kind.includes("蒸気")||v?.profile==="steam")id="steam";else if(kind.includes("電気機関車"))id="electricLoco";else if(kind.includes("機関車")||kind.includes("客車"))id="locomotive";else if(kind.includes("気動車"))id=/特急|急行/.test(kind)?"dieselExpress":"diesel";else if(kind.includes("電車"))id="electric";return {id,...profiles[id]}}
 function getProfile(s){return profiles[Object.hasOwn(profiles,s?.profileId)?s.profileId:"standard"]}
 // Fictional training geometry, deliberately independent of actual railway gradients and limits.
 function terrainPlan(a,b,length,base){
  const forward=a<=b,key=forward?a+"|"+b:b+"|"+a;let seed=2166136261;for(let i=0;i<key.length;i++)seed=Math.imul(seed^key.charCodeAt(i),16777619)>>>0;
  const grade=8+seed%11,sign=seed%2?1:-1,curve=seed%4<2?1:-1,limit=Math.min(base,Math.max(25,Math.floor(base*(.65+(seed%3)*.05)/5)*5));
  const bounds=[0,.16,.40,.68,.85,1].map(x=>Math.round(x*length));
  const zones=[{grade:0,curve:0,limit:base},{grade:grade*sign,curve:0,limit:base},{grade:0,curve,limit},{grade:-Math.min(grade,12)*sign,curve:0,limit:base},{grade:0,curve:0,limit:base}].map((z,i)=>({...z,from:bounds[i],to:bounds[i+1]}));
  return forward?zones:zones.slice().reverse().map(z=>({...z,grade:-z.grade,curve:-z.curve,from:length-z.to,to:length-z.from}));
 }
 function trackInfo(s,x=s.x){
  if(s.stops[s.leg+1]?.depot)return {grade:0,curve:0,limit:25,next:null,remaining:Math.max(0,s.stops[s.leg+1].metres-x)};
  const base=s.baseLimit??s.limit,zones=s.terrain?s.trackPlans?.[s.leg]:null;
  if(!zones?.length)return {grade:0,curve:0,limit:base,next:null,remaining:Math.max(0,(s.stops[s.leg+1]?.metres||0)-x)};
  const i=zones.findIndex(z=>x<z.to),index=i<0?zones.length-1:i,z=zones[index],up=zones.slice(index+1).find(q=>q.limit!==z.limit);
  return {...z,remaining:Math.max(0,z.to-x),next:up?{limit:up.limit,distance:Math.max(0,up.from-x),from:up.from}:null};
 }
 function syncLimit(s){s.limit=trackInfo(s).limit}
 const services={local:"普通",rapid:"快速",express:"特急"};
 const seasons={spring:"春",summer:"夏",autumn:"秋",winter:"冬"};
 // Fictional learning parameters, not actual weather or railway rules.
 function winterDepth(season,value){if(value==="auto"||value==null)return season==="winter"?40:season==="spring"?15:0;return clamp(Math.round(finite(value)),0,80)}
 function weatherInfo(s){
  const snow=s.weather==="snow",rain=s.weather==="rain",depth=clamp(finite(s.snowDepth),0,80),storm=snow&&!!s.blizzard;
  const adhesion=rain?.9:snow?Math.max(.58,.8-depth*.0025-(storm?.08:0)):Math.max(.8,1-depth*.002);
  const visibility=storm?85:snow?Math.max(180,480-depth*3):rain?420:1200,base=finite(s.baseLimit,s.limit||75),factor=storm?.60:snow?.80:rain?.90:depth>=40?.90:1;
  const advisory=factor===1?base:Math.min(base,Math.max(15,Math.floor(base*factor/5)*5));
  return {depth,storm,adhesion,visibility,advisory,label:storm?"吹雪":snow?"雪":rain?"雨":"晴れ",factor}
 }
 function seasonStats(s){return {season:s.season,snowDepth:s.snowDepth,blizzard:s.blizzard,poorVisibilitySeconds:s.poorVisibilitySeconds||0,advisoryOverspeed:s.advisoryOverspeed||0}}

 function departureSeconds(v){const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(v));return m?Number(m[1])*3600+Number(m[2])*60:9*3600}
 function schedulePlan(s){
  const p=getProfile(s),conditions=weatherInfo(s),a=Math.max(.18,p.power*4-.08),b=Math.max(.28,p.brake*4*conditions.adhesion-.12),rows=[{name:s.stops[0].name,stop:true,arrival:null,departure:0}];let t=0;
  for(let i=1;i<s.stops.length;i++){
   const st=s.stops[i],prior=s.stops[i-1],base=st.depot?25:s.baseLimit,speed=Math.max(4,Math.min(base,conditions.advisory)/3.6*.82),zones=st.depot?[{from:0,to:st.metres,limit:25,grade:0}]:s.trackPlans[i-1]||[{from:0,to:st.metres,limit:base,grade:0}];
   const cruise=zones.reduce((v,z)=>v+(z.to-z.from)/Math.max(4,Math.min(z.limit,conditions.advisory)/3.6*.82),0);
   const acceleration=(prior.stop?speed/(2*a):0)+(st.stop?speed/(2*b):0),buffer=(s.easy?14:s.hard?5:9)+(s.events&&!st.depot?(i===1||s.hard?48:25):0)+(s.terrain?8:0);
   t+=Math.max(20,Math.ceil((cruise+acceleration+buffer)/5)*5);
   const terminal=i===s.stops.length-1,arrival=t,departure=terminal||!st.stop?null:t+Math.max(s.easy?35:30,s.stationPlans[i]?.wait||0);rows.push({name:st.name,stop:st.stop,arrival,departure});if(departure!==null)t=departure;
  }
  return rows
 }
 function timetableStats(s){const rows=s.timetable||[],actual=s.actualTimes||[],done=rows.slice(1).map((r,i)=>({planned:r.arrival,actual:actual[i+1]?.arrival})).filter(r=>r.actual!=null),onTime=done.filter(r=>Math.abs(Math.round(r.actual-r.planned))<=15).length,terminal=rows.length-1,last=actual[terminal]?.arrival;return {completed:done.length,total:Math.max(0,terminal),onTime,rate:done.length?Math.round(onTime/done.length*100):null,finalDelta:last!=null?Math.round(last-rows[terminal].arrival):null}}
 function requiredStops(s){return s.stops.slice(1).filter(st=>st.stop!==false).length}
 function mayDepart(s){if(s.phase!=="station")return true;const d=s.dwell,p=s.stationPlans?.[s.leg+1];if(s.stationOps&&(!d?.platformConfirmed||d.elapsed+1e-6<(p?.wait||0)))return false;return !s.schedule||d?.terminal||s.time+1e-6>=(s.timetable[s.leg+1]?.departure??0)}
 // All station layouts and dispatch choices are fictional game mechanics.
 function stationPlan(s,i){
  const st=s.stops[i];if(!st)return null;const name=st.name;let h=0;for(const c of name)h=(h*31+c.codePointAt(0))>>>0;
  const track=st.depot?"depot":s.lineTracks[i-1]||"unknown",count=st.depot?3:track==="double"?3:2,platform=st.depot?3:1+h%count;
  const exchange=!!s.stationOps&&i>0&&i<s.stops.length-1&&st.stop&&!st.depot&&!s.stops[i+1]?.depot&&track!=="double";
  return {name,track,count,platform,exchange,wait:exchange?(s.hard?15:10):0,depot:!!st.depot};
 }
 function stationStatus(s){
  const i=s.leg+1,p=s.stationPlans[i],d=s.phase==="station"?s.dwell:null;
  if(!s.stationOps||!p)return null;
  return {...p,confirmed:!!d?.platformConfirmed,selected:d?.platformSelected??null,remaining:d?Math.max(0,p.wait-d.elapsed):p.wait,exchangeDone:!!d&&d.elapsed+1e-6>=p.wait,active:!!d};
 }
 function choosePlatform(s,number){
  const d=s.dwell,p=s.stationPlans[s.leg+1];if(!s.stationOps||s.phase!=="station"||s.v!==0||!d||!p||d.platformConfirmed||!Number.isInteger(number)||number<1||number>p.count)return false;
  d.platformSelected=number;if(number!==p.platform){s.platformErrors++;s.log="指定番線と異なります。案内を確認してください。";return false}
  d.platformConfirmed=true;s.log=p.depot?"入庫番線確認完了。入庫記録を確定できます。":"指定番線の確認完了。乗降操作へ進めます。";return true
 }
 function signalAspect(s){
  if(s.phase==="station"&&s.stationOps&&(!mayDepart(s)||s.dwell?.door!=="ready"))return {id:"red",label:"停止・発車待ち"};
  if(s.phase==="station"||s.phase==="ready"||s.phase==="complete"||s.phase==="retry")return {id:"green",label:"停車中"};
  const stop=s.signal&&!s.signal.released;
  if(stop)return remaining(s)<=Math.max(180,s.v*s.v/.9+45)||s.phase==="incident"?{id:"red",label:"停止"}:{id:"yellow",label:"注意・停止信号接近"};
  const next=trackInfo(s).next,advice=weatherInfo(s).advisory;
  if(s.stops[s.leg+1]?.depot||advice<s.limit||next&&next.limit<s.limit&&next.distance<400||safeSpeed(s)<s.limit-2)return {id:"yellow",label:"注意・減速案内"};
  return {id:"green",label:"進行"};
 }
 function operationStats(s){return {enabled:s.stationOps,platformErrors:s.platformErrors,exchanges:s.exchanges,exchangeSeconds:s.exchangeSeconds,depotComplete:s.depotComplete,stations:s.stationRecords.map(r=>({station:r.station,platform:r.platform??null,exchange:r.exchange??false,depot:r.depot??false}))}}
 function freshLeg(s){return {seconds:0,maxSpeed:0,overspeed:0,curveOverspeed:0,retryBase:s.retries}}
 function recordLeg(s){const a=s.legStats;if(!a||s.legRecords.some(r=>r.leg===s.leg))return;const retries=s.retries-a.retryBase,pass=s.stops[s.leg+1].stop===false,error=pass?null:s.lastError,grade=retries===0&&a.overspeed<.05&&(pass||error<=5)?"A":retries===0&&a.overspeed<=3&&(pass||error<=10)?"B":"C";s.legRecords.push({leg:s.leg,pass,from:s.stops[s.leg].name,to:s.stops[s.leg+1].name,seconds:a.seconds,maxSpeed:a.maxSpeed,overspeed:a.overspeed,curveOverspeed:a.curveOverspeed,retries,error,grade})}
 function create(stations,{limit=75,easy=true,events=true,weather="clear",mission=0,hard=false,changingWeather=true,profileId="standard",terrain=false,schedule=false,service="local",departure="09:00",season="summer",snowDepth="auto",blizzard=false,stationOps=false,lineTracks=[],initialPassengers=80,capacity=120}={}){
  if(!Array.isArray(stations)||stations.length<2||stations.length>5)throw Error("Choose 2–5 stops");
  service=Object.hasOwn(services,service)?service:"local";const missionId=clamp(Math.floor(finite(mission)),0,missions.length-1);schedule=!!schedule||missionId===3;season=Object.hasOwn(seasons,season)?season:"summer";if(missionId===4){season="winter";snowDepth=40;weather="snow";blizzard=true;changingWeather=false}else if(missionId===5){season="autumn";snowDepth=0;weather="rain";blizzard=false;changingWeather=false}
  const stops=stations.map((st,i)=>({name:String(st.name).slice(0,80),metres:i?clamp(Math.round(finite(st.metres,1000)),550,2200):0,stop:i===0||i===stations.length-1||service==="local"||service==="rapid"&&i%2===0}));
  if(missionId===6){stationOps=true;stops.push({name:"車両基地（練習用）",metres:550,stop:true,depot:true});}
  const base=clamp(finite(limit,75),25,120),trackPlans=terrain?stops.slice(1).map((st,i)=>terrainPlan(stops[i].name,st.name,st.metres,base)):[];
  capacity=clamp(Math.floor(finite(capacity,120)),1,120);initialPassengers=clamp(Math.floor(finite(initialPassengers,80)),0,capacity);
  const state={initialPassengers,stationOps:!!stationOps,lineTracks:Array.isArray(lineTracks)?lineTracks.slice(0,4):[],stationPlans:[],platformErrors:0,exchanges:0,exchangeSeconds:0,depotComplete:false,season,snowDepth:winterDepth(season,snowDepth),blizzard:!!blizzard,poorVisibilitySeconds:0,advisoryOverspeed:0,schedule,service,startSeconds:departureSeconds(departure),initialLate:missionId===3?45:0,timetable:[],actualTimes:stops.map(()=>({arrival:null,departure:null})),passed:0,terrain:!!terrain,trackPlans,legRecords:[],legStats:null,profileId:Object.hasOwn(profiles,profileId)?profileId:"standard",stops,leg:0,x:0,v:0,notch:0,limit:clamp(finite(limit,75),25,120),easy:!!easy,hard:!!hard,events:!!events,changingWeather:!!changingWeather,weather:["clear","snow","rain"].includes(weather)?weather:"clear",phase:"ready",time:0,score:100,stopsDone:0,overspeed:0,signalStops:0,incidents:0,retries:0,lastError:0,signal:null,incident:null,log:"発車準備。ドアを閉めて出発しよう。",brakeWarning:false,quizOrder:shuffle(),funds:3000,passengers:initialPassengers,trust:100,wrong:0,delay:0,incidentCost:0,lastIncident:null,scenario:null,mission:clamp(Math.floor(finite(mission)),0,missions.length-1),missionResult:null,baseLimit:clamp(finite(limit,75),25,120),weatherPlan:null,weatherChanges:0,eventHistory:[],careerAwarded:false,onboard:initialPassengers,capacity,boarded:0,alighted:0,dwell:null,stationDelay:0,stationRecords:[]};state.time=state.initialLate;state.stationPlans=stops.map((_,i)=>stationPlan(state,i));state.timetable=schedule?schedulePlan(state):[];state.legStats=freshLeg(state);syncLimit(state);return state;
 }

 function prepareStop(s,rng=Math.random){const terminal=s.leg===s.stops.length-2,depot=!!s.stops[s.leg+1].depot,lastPassenger=!!s.stops[s.leg+2]?.depot,n=s.onboard,rand=k=>Math.min(k-1,Math.max(0,Math.floor(rng()*k))),alight=terminal||lastPassenger?n:Math.min(n,Math.floor(n*(.15+rand(4)*.08))),board=terminal||lastPassenger?0:Math.min(s.capacity-n+alight,Math.max(8,Math.round((12+rand(29))*s.trust/100)));const required=depot?0:5+Math.ceil((alight+board)/6);s.actualTimes[s.leg+1].arrival=s.time;s.dwell={arrivedAt:s.time,station:s.stops[s.leg+1].name,terminal,depot,lastPassenger,platformConfirmed:!s.stationOps,platformSelected:null,alight,board,required,progress:0,elapsed:0,served:depot,door:depot?"ready":"closed",allowance:required+(s.hard?5:s.easy?15:9)};s.phase="station";s.log=depot?"車両基地に到着。入庫番線を確認しよう。":s.stationOps?"駅に停車！ 指定番線を確認してから乗降しよう。":"駅に停車！ ドアを開けて乗降を開始しよう。"}
 function openDoors(s){if(s.phase!=="station"||s.v!==0||s.dwell?.door!=="closed"||s.stationOps&&!s.dwell.platformConfirmed)return false;s.dwell.door="open";s.log="ドア開。乗客の乗降が完了するまで待とう。";return true}
 function closeDoors(s){if(s.phase!=="station"||s.dwell?.door!=="open"||!s.dwell.served)return false;s.dwell.door="ready";s.log="ドア閉。乗降完了、発車準備が整いました。";return true}
 function stationStep(s,dt){const d=s.dwell;if(!d)return;s.time+=dt;d.elapsed+=dt;if(d.door==="open"&&!d.served){d.progress=Math.min(d.required,d.progress+dt);if(d.progress>=d.required-1e-8){d.progress=d.required;d.served=true;s.onboard=Math.max(0,Math.min(s.capacity,s.onboard-d.alight+d.board));s.boarded+=d.board;s.alighted+=d.alight;s.log="乗降完了。ドアを閉めよう。"}}}
 function finishStop(s){const d=s.dwell;if(!d||d.door!=="ready"||!d.served)return false;const planned=s.schedule?s.timetable[s.leg+1]?.departure:null,p=s.stationPlans[s.leg+1],allowance=Math.max(d.allowance,p?.wait||0,planned==null?0:planned-d.arrivedAt);const late=Math.max(0,Math.ceil(d.elapsed-allowance-1e-8));s.delay+=late;s.stationDelay+=late;s.score=Math.max(0,s.score-Math.min(15,Math.ceil(late/5)));if(p?.exchange){s.exchanges++;s.exchangeSeconds+=p.wait}if(d.depot)s.depotComplete=true;s.stationRecords.push({station:d.station,alight:d.alight,board:d.board,seconds:Math.round(d.elapsed),late,error:s.lastError,platform:s.stationOps?p?.platform:null,exchange:!!p?.exchange,depot:!!d.depot});return true}

 function start(s,rng=Math.random){if(s.phase!=="ready")return false;if(s.stops[s.leg].stop&&s.actualTimes[s.leg].departure==null)s.actualTimes[s.leg].departure=s.time;s.phase="running";s.notch=0;syncLimit(s);s.log="発車！ 加速して次の駅を目指そう。";const len=s.stops[s.leg+1].metres,kinds=["signal","weather","vehicle","connection","crowd"].filter(k=>k!==s.eventHistory.at(-1));s.weatherPlan=null;s.scenario=null;if(!s.stops[s.leg+1].depot&&s.events&&(s.leg===0||s.hard||rng()<(s.easy?.4:.7))){const kind=kinds[Math.min(kinds.length-1,Math.floor(rng()*kinds.length))];s.signal={at:Math.round(len*(.55+rng()*.15)),released:false,announced:false,kind};}else s.signal=null;if(!s.stops[s.leg+1].depot&&s.changingWeather&&(s.hard||s.signal?.kind==="weather"||rng()<.55)){const types=(s.season==="winter"?["clear","snow"]:s.season==="summer"?["clear","rain"]:["clear","rain","snow"]).filter(w=>w!==s.weather);s.weatherPlan={at:Math.round(len*(.18+rng()*.12)),weather:types[Math.min(types.length-1,Math.floor(rng()*types.length))]};}return true}
 function power(s,n){if(s.phase!=="running")return false;s.notch=clamp(Math.round(finite(n)), -4,4);return true}
 function target(s){return s.signal&&!s.signal.released?s.signal.at:s.stops[s.leg+1]?.metres||0}
 function remaining(s){return Math.max(0,target(s)-s.x)}
 function safeSpeed(s){
  const p=getProfile(s),baseDecel=1.05*weatherInfo(s).adhesion*(p.brake/.31),buffer=s.easy?9:5,signal=s.signal&&!s.signal.released;let stop=target(s),offset=0,relevant=[];
  for(let j=s.leg;j<s.stops.length-1;j++){const st=s.stops[j+1],zones=s.terrain?s.trackPlans[j]:null;let end=offset+st.metres;if(j===s.leg&&signal)end=stop;else if(j>s.leg&&s.events)end=offset+st.metres*.55;for(const z of zones||[]){const q={...z,from:z.from+offset,to:z.to+offset};if(q.to>s.x&&q.from<end)relevant.push(q)}stop=end;if(j===s.leg&&signal||j>s.leg&&s.events||st.stop!==false)break;offset+=st.metres;}
  const worstGrade=Math.min(0,...relevant.map(z=>z.grade)),decel=Math.max(.2,baseDecel+9.81*worstGrade/1000);
  let safe=Math.min(s.limit,weatherInfo(s).advisory,Math.sqrt(2*decel*Math.max(0,stop-s.x-buffer))*3.6);
  for(const z of relevant){if(z.from<=s.x||z.limit>=s.limit)continue;safe=Math.min(safe,Math.sqrt((z.limit/3.6)**2+2*decel*Math.max(0,z.from-s.x-buffer))*3.6)}
  return safe
 }
 function passStation(s){const i=s.leg+1,velocity=s.v,notch=s.notch,name=s.stops[i].name;s.actualTimes[i].arrival=s.time;s.passed++;recordLeg(s);s.leg=i;s.x=0;s.signal=null;s.dwell=null;s.legStats=freshLeg(s);s.phase="ready";syncLimit(s);start(s);s.v=velocity;s.notch=notch;s.brakeWarning=s.v*3.6>safeSpeed(s)+5;s.log=name+" を通過。次の駅へ進みます。";return s}
 function fail(s,msg){s.phase="retry";s.v=0;s.notch=0;s.score=Math.max(0,s.score-10);s.retries++;s.log=msg;return s}
 function step(s,dt){
  dt=clamp(finite(dt),0,.1);if(!dt)return s;if(s.phase==="station"){stationStep(s,dt);return s}if(s.phase==="ready"&&s.schedule&&s.actualTimes[0].departure!=null){s.time+=dt;return s}if(s.phase!=="running")return s;
  const p=getProfile(s),prev=s.v,traction=s.notch>0?s.notch*p.power:0,brake=s.notch<0?(-s.notch)*p.brake:0,conditions=weatherInfo(s),adh=conditions.adhesion;
  const before=trackInfo(s),slope=(prev>0||s.notch>0)?9.81*before.grade/1000:0;
  s.v=clamp(s.v+(traction-brake*adh-(prev>0?p.drag:0)-slope)*dt,0,((s.stops[s.leg+1]?.depot?25:s.baseLimit??s.limit)+20)/3.6);s.x+=(prev+s.v)*dt*.5;s.time+=dt;syncLimit(s);if(conditions.visibility<=180)s.poorVisibilitySeconds+=dt;if(conditions.factor<1&&s.v*3.6>conditions.advisory+2)s.advisoryOverspeed+=dt;
  const stats=s.legStats;if(stats){stats.seconds+=dt;stats.maxSpeed=Math.max(stats.maxSpeed,s.v*3.6);if(s.v*3.6>s.limit+.5){stats.overspeed+=dt;if(trackInfo(s).curve)stats.curveOverspeed+=dt}}
  if(s.weatherPlan&&s.x>=s.weatherPlan.at){s.weather=s.weatherPlan.weather;s.weatherPlan=null;s.weatherChanges++;s.log="天候が"+weatherInfo(s).label+"に変化。制動・視界・目安速度の違いに注意。"}
  if(s.v*3.6>s.limit+.5){s.overspeed+=dt;s.score=Math.max(0,s.score-dt*.45)}
  const t=target(s),dist=t-s.x,signal=s.signal&&!s.signal.released,tol=s.easy?20:10;
  s.brakeWarning=s.v*3.6>safeSpeed(s)+5;
  if(signal&&dist<Math.max(160,s.v*s.v/(2*.8)+45)&&!s.signal.announced){s.signal.announced=true;s.log="停止信号。信号の手前に停車しよう。"}
  if(signal&&s.x>t+1){s.x=t;s.v=0;s.notch=0;s.score=Math.max(0,s.score-12);s.retries++;s.phase="incident";s.incident=s.signal.kind;s.scenario=variedScenario(s);s.quizOrder=shuffle();s.log="ゲーム内の自動停止。担当者の確認を待とう。";return s}
  if(!signal&&s.stops[s.leg+1].stop===false){if(s.x>=t)return passStation(s);return s}
  if(!signal&&s.x>t+tol){s.x=t+tol;return fail(s,"停止位置を通過しました。駅間をもう一度挑戦できます。")}
  if(s.v<.18&&Math.abs(dist)<=tol&&(signal?dist>=-1:true)){
   s.v=0;s.notch=0;if(signal){s.phase="incident";s.incident=s.signal.kind;s.scenario=variedScenario(s);s.quizOrder=shuffle();s.signalStops++;s.log="安全に停車。状況に合う対応を選ぼう。"}else{s.lastError=Math.abs(dist);s.stopsDone++;s.score=Math.min(100,Math.max(0,s.score-(s.lastError>5?3:0)));recordLeg(s);prepareStop(s)}return s
  }return s
 }
 function resolve(s,choice){if(s.phase!=="incident"||!Number.isInteger(choice)||choice<0||choice>=questions.length)return false;const bank=s.scenario?.questions||questions,q=bank[choice],grade=q.grade??choice,m=grade===0?1:s.hard?2:s.easy?1:1.5,cost=Math.ceil(q.cost*m),loss=Math.min(s.passengers,s.onboard,Math.ceil(q.loss*m)),delay=Math.ceil(q.delay*m),score=Math.ceil(q.score*m);s.incidents++;s.wrong+=grade===0?0:1;s.funds-=cost;s.incidentCost+=cost;s.passengers-=loss;s.onboard-=loss;s.trust=clamp(s.trust+(grade===0?3:-Math.ceil(q.loss*m)),35,100);s.delay+=delay;s.time+=delay;s.score=Math.max(0,s.score-score);s.lastIncident={correct:grade===0,cost,loss,delay,score,feedback:q.feedback,best:bank[s.scenario?.best??0].label};s.signal.released=true;s.eventHistory.push(s.incident||"signal");s.incident=null;s.phase="running";s.notch=0;s.log=(grade===0?"正解！ ":"不正解。 ")+q.feedback+" 費用 −"+cost+"G・乗客 −"+loss+"人・遅延 "+delay+"秒。安全確認後に運転再開。";return true}
 const ranks=[{name:"見習い",xp:0},{name:"一般運転士",xp:150},{name:"上級運転士",xp:450},{name:"主任運転士",xp:900},{name:"マスター運転士",xp:1600}];
 function career(raw){const f=(v,max)=>Math.max(0,Math.min(max,Math.floor(finite(v))));return {xp:f(raw?.xp,1e7),runs:f(raw?.runs,1e6),success:f(raw?.success,1e6),best:f(raw?.best,100)}}
 function rank(c){return [...ranks].reverse().find(r=>c.xp>=r.xp)||ranks[0]}
 function awardCareer(c,s){if(s.phase!=="complete"||s.careerAwarded)return null;const prior=rank(c).name,eligible=s.events&&s.incidents>0,xp=eligible?Math.max(0,Math.round((s.score*.45+(s.missionResult?.ok?55:0)+Math.max(0,s.incidents-s.wrong)*15-s.retries*5)*(s.hard?1.5:s.easy?.75:1))):0;s.careerAwarded=true;c.runs++;if(s.missionResult?.ok)c.success++;c.best=Math.max(c.best,Math.floor(s.score));c.xp+=xp;return {xp,promoted:rank(c).name!==prior,rank:rank(c).name,eligible}}
 function depart(s){if(s.phase!=="station"||!mayDepart(s)||!finishStop(s))return false;if(s.leg===s.stops.length-2){s.phase="complete";const m=missions[s.mission],timing=timetableStats(s),complete=s.stopsDone===requiredStops(s),ok=complete&&s.score>=m.score&&s.delay<=m.delay&&s.initialPassengers-s.passengers<=m.loss&&(s.mission!==0||!s.schedule||timing.finalDelta!=null&&timing.finalDelta<=60)&&(s.mission!==3||timing.finalDelta!=null&&timing.finalDelta<=30&&s.retries===0&&s.overspeed<.05)&&(![4,5].includes(s.mission)||s.retries===0&&s.overspeed<.05&&s.advisoryOverspeed<=2)&&(s.mission!==6||s.depotComplete&&s.onboard===0&&s.lastError<=5&&s.retries===0&&s.overspeed<.05);s.missionResult={ok,bonus:ok?m.bonus:0};s.funds+=s.missionResult.bonus;s.log=ok?"ミッション達成！ 報酬 "+m.bonus+"G":"ミッション未達成。運転記録を確認して再挑戦しよう。";return true}s.leg++;s.x=0;s.v=0;s.notch=0;s.signal=null;s.dwell=null;s.legStats=freshLeg(s);syncLimit(s);s.phase="ready";s.log="次の駅へ出発しよう。";return true}
 function retry(s){if(s.phase!=="retry")return false;s.x=0;s.v=0;s.notch=0;s.signal=null;syncLimit(s);s.phase="ready";s.log="駅間を再挑戦。安全な停車を目指そう。";return true}
 return {profileFor,terrainPlan,trackInfo,stationStatus,choosePlatform,signalAspect,operationStats,services,seasons,weatherInfo,seasonStats,requiredStops,mayDepart,timetableStats,create,start,power,step,target,remaining,safeSpeed,resolve,depart,retry,openDoors,closeDoors,questions,missions,career,rank,ranks,awardCareer,variedScenario};
})();
