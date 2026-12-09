window.HOKKAIDO_CAB=(function cabEngine(){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), finite=(v,f=0)=>Number.isFinite(Number(v))?Number(v):f;
 function create(stations,{limit=75,easy=true,events=true,weather="clear"}={}){
  if(!Array.isArray(stations)||stations.length<2||stations.length>5)throw Error("Choose 2–5 stops");
  const stops=stations.map((st,i)=>({name:String(st.name).slice(0,80),metres:i?clamp(Math.round(finite(st.metres,1000)),550,2200):0}));
  return {stops,leg:0,x:0,v:0,notch:0,limit:clamp(finite(limit,75),25,120),easy:!!easy,events:!!events,weather:["clear","snow","rain"].includes(weather)?weather:"clear",phase:"ready",time:0,score:100,stopsDone:0,overspeed:0,signalStops:0,incidents:0,retries:0,lastError:0,signal:null,incident:null,log:"発車準備。ドアを閉めて出発しよう。",brakeWarning:false};
 }
 function start(s){if(s.phase!=="ready")return false;s.phase="running";s.notch=0;s.log="発車！ 加速して次の駅を目指そう。";if(s.events&&s.leg%2===0){const len=s.stops[s.leg+1].metres;s.signal={at:Math.round(len*.58),released:false,announced:false};}else s.signal=null;return true}
 function power(s,n){if(s.phase!=="running")return false;s.notch=clamp(Math.round(finite(n)), -4,4);return true}
 function target(s){return s.signal&&!s.signal.released?s.signal.at:s.stops[s.leg+1]?.metres||0}
 function remaining(s){return Math.max(0,target(s)-s.x)}
 function safeSpeed(s){return Math.min(s.limit,Math.sqrt(2*(s.weather==="snow"?.85:1.05)*Math.max(0,remaining(s)-(s.easy?9:5)))*3.6)}
 function fail(s,msg){s.phase="retry";s.v=0;s.notch=0;s.score=Math.max(0,s.score-10);s.retries++;s.log=msg;return s}
 function step(s,dt){
  if(s.phase!=="running")return s;dt=clamp(finite(dt),0,.1);if(!dt)return s;
  const prev=s.v,traction=s.notch>0?s.notch*.18:0,brake=s.notch<0?(-s.notch)*.31:0,adh=s.weather==="snow"?.8:s.weather==="rain"?.9:1;
  s.v=clamp(s.v+(traction-brake*adh-(prev>0?.035:0))*dt,0,(s.limit+20)/3.6);s.x+=(prev+s.v)*dt*.5;s.time+=dt;
  if(s.v*3.6>s.limit+.5){s.overspeed+=dt;s.score=Math.max(0,s.score-dt*.45)}
  const t=target(s),dist=t-s.x,signal=s.signal&&!s.signal.released,tol=s.easy?20:10;
  s.brakeWarning=s.v*3.6>safeSpeed(s)+5;
  if(signal&&dist<Math.max(160,s.v*s.v/(2*.8)+45)&&!s.signal.announced){s.signal.announced=true;s.log="停止信号。信号の手前に停車しよう。"}
  if(signal&&s.x>t+1){s.x=t;s.v=0;s.notch=0;s.score=Math.max(0,s.score-12);s.retries++;s.phase="incident";s.incident="signal";s.log="保安装置による自動停止。安全確認を待とう。";return s}
  if(!signal&&s.x>t+tol){s.x=t+tol;return fail(s,"停止位置を通過しました。駅間をもう一度挑戦できます。")}
  if(s.v<.18&&Math.abs(dist)<=tol&&(signal?dist>=-1:true)){
   s.v=0;s.notch=0;if(signal){s.phase="incident";s.incident="signal";s.signalStops++;s.log="停止信号の手前で停車。安全確認を行おう。"}else{s.lastError=Math.abs(dist);s.stopsDone++;s.score=Math.min(100,Math.max(0,s.score-(s.lastError>5?3:0)));s.phase="station";s.log="駅に停車！ 乗客の乗り降りを待とう。"}return s
  }return s
 }
 function resolve(s,choice){if(s.phase!=="incident"||!["wait","team"].includes(choice))return false;s.incidents++;s.signal.released=true;s.incident=null;s.phase="running";s.notch=0;s.log="担当者の安全確認が完了。進行できます。";return true}
 function depart(s){if(s.phase!=="station")return false;if(s.leg===s.stops.length-2){s.phase="complete";s.log="終点到着！ 運転ミッション完了。";return true}s.leg++;s.x=0;s.v=0;s.notch=0;s.signal=null;s.phase="ready";s.log="次の駅へ出発しよう。";return true}
 function retry(s){if(s.phase!=="retry")return false;s.x=0;s.v=0;s.notch=0;s.signal=null;s.phase="ready";s.log="駅間を再挑戦。安全な停車を目指そう。";return true}
 return {create,start,power,step,target,remaining,safeSpeed,resolve,depart,retry};
})();
