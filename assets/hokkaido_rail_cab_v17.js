window.HOKKAIDO_CAB=(function cabEngine(){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), finite=(v,f=0)=>Number.isFinite(Number(v))?Number(v):f;
 const questions=[{label:"運転を見合わせ、担当者へ状況を伝え、案内と安全確認を行う",cost:100,loss:0,delay:0,score:0,feedback:"状況共有と乗客案内が整いました。"},{label:"安全確認だけ依頼し、乗客への案内は後回し",cost:180,loss:7,delay:30,score:10,feedback:"案内不足で問い合わせや乗客の離脱が増えました。"},{label:"信号の担当ではなく、車両整備チームだけに依頼する",cost:280,loss:12,delay:60,score:20,feedback:"担当違いで再手配が必要になりました。"},{label:"運休を続けるだけで、点検の依頼を先送りする",cost:400,loss:18,delay:90,score:30,feedback:"復旧が遅れ、利用者の信用を失いました。"}];
 const makeScenario=function scenario(s){const n=s.passengers, deadline=45+Math.floor(Math.random()*7)*10, weather=s.weather==="snow"?20:s.weather==="rain"?10:0;const plans=["安全確認後に定期便を再開","確認済み道路の代替便","確認済み区間で列車・代替便を併用","確認済み経路で臨時輸送"].map((name,i)=>({name,capacity:Math.max(1,Math.round(n*(.55+Math.random()*.85))),time:20+weather+Math.floor(Math.random()*10)*10,cost:100+i*35+Math.floor(Math.random()*12)*20}));const k=Math.floor(Math.random()*4);plans[k].capacity=Math.max(n,plans[k].capacity);plans[k].time=Math.min(deadline,plans[k].time);const best=plans.map((p,i)=>({...p,i})).filter(p=>p.capacity>=n&&p.time<=deadline).sort((a,b)=>a.cost-b.cost||a.time-b.time||a.i-b.i)[0];return {text:"乗客 "+n+"人、接続期限 "+deadline+"分。天候："+({snow:"雪",rain:"雨",clear:"晴れ"}[s.weather])+"。すべて担当者の安全確認・運行許可を前提とした計画です。全員を期限内に輸送できる最安の案を選択。同額なら所要時間が短い案、さらに同じなら記載順を優先。",best:best.i,questions:plans.map((p,i)=>{const short=p.capacity<n,late=p.time>deadline,g=i===best.i?0:short&&late?3:short||late?2:1;return {label:p.name+"｜"+p.capacity+"人・"+p.time+"分・"+p.cost+"G",grade:g,cost:p.cost+[0,80,180,300][g],loss:[0,7,12,18][g],delay:[0,30,60,90][g],score:[0,10,20,30][g],feedback:g===0?"期限・容量・費用の条件を満たす最適案です。":short&&late?"容量と期限の両方が不足します。":short?"輸送容量が不足しています。":late?"接続期限を超えています。":"同じ条件を満たす、より低費用または短時間の案があります。"}})}};
 function shuffle(){const a=[0,1,2,3];for(let i=3;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
 const missions=[{"name":"定時運転","desc":"全駅停車・得点85点以上・追加遅延60秒以内","score":85,"delay":60,"loss":30,"bonus":150},{"name":"乗客満足度","desc":"全駅停車・得点75点以上・乗客減少8人以内","score":75,"delay":120,"loss":8,"bonus":200},{"name":"ベテラン運転士","desc":"全駅停車・得点90点以上・追加遅延なし・乗客減少なし","score":90,"delay":0,"loss":0,"bonus":350}];
 function create(stations,{limit=75,easy=true,events=true,weather="clear",mission=0}={}){
  if(!Array.isArray(stations)||stations.length<2||stations.length>5)throw Error("Choose 2–5 stops");
  const stops=stations.map((st,i)=>({name:String(st.name).slice(0,80),metres:i?clamp(Math.round(finite(st.metres,1000)),550,2200):0}));
  return {stops,leg:0,x:0,v:0,notch:0,limit:clamp(finite(limit,75),25,120),easy:!!easy,events:!!events,weather:["clear","snow","rain"].includes(weather)?weather:"clear",phase:"ready",time:0,score:100,stopsDone:0,overspeed:0,signalStops:0,incidents:0,retries:0,lastError:0,signal:null,incident:null,log:"発車準備。ドアを閉めて出発しよう。",brakeWarning:false,quizOrder:shuffle(),funds:3000,passengers:80,trust:100,wrong:0,delay:0,incidentCost:0,lastIncident:null,scenario:null,mission:clamp(Math.floor(finite(mission)),0,missions.length-1),missionResult:null};
 }
 function start(s){if(s.phase!=="ready")return false;s.phase="running";s.notch=0;s.log="発車！ 加速して次の駅を目指そう。";if(s.events&&s.leg%2===0){const len=s.stops[s.leg+1].metres;s.signal={at:Math.round(len*.58),released:false,announced:false};s.quizOrder=shuffle();s.scenario=makeScenario(s);}else s.signal=null;return true}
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
 function resolve(s,choice){if(s.phase!=="incident"||!Number.isInteger(choice)||choice<0||choice>=questions.length)return false;const bank=s.scenario?.questions||questions,q=bank[choice],grade=q.grade??choice,m=s.easy||grade===0?1:1.5,cost=Math.ceil(q.cost*m),loss=Math.min(s.passengers,Math.ceil(q.loss*m)),delay=Math.ceil(q.delay*m),score=Math.ceil(q.score*m);s.incidents++;s.wrong+=grade===0?0:1;s.funds-=cost;s.incidentCost+=cost;s.passengers-=loss;s.trust=clamp(s.trust+(grade===0?3:-Math.ceil(q.loss*m)),35,100);s.delay+=delay;s.time+=delay;s.score=Math.max(0,s.score-score);s.lastIncident={correct:grade===0,cost,loss,delay,score,feedback:q.feedback,best:bank[s.scenario?.best??0].label};s.signal.released=true;s.incident=null;s.phase="running";s.notch=0;s.log=(grade===0?"正解！ ":"不正解。 ")+q.feedback+" 費用 −"+cost+"G・乗客 −"+loss+"人・遅延 "+delay+"秒。安全確認後に運転再開。";return true}
 function depart(s){if(s.phase!=="station")return false;if(s.leg===s.stops.length-2){s.phase="complete";const m=missions[s.mission],ok=s.stopsDone===s.stops.length-1&&s.score>=m.score&&s.delay<=m.delay&&80-s.passengers<=m.loss;s.missionResult={ok,bonus:ok?m.bonus:0};s.funds+=s.missionResult.bonus;s.log=ok?"ミッション達成！ 報酬 "+m.bonus+"G":"ミッション未達成。運転記録を確認して再挑戦しよう。";return true}s.leg++;s.x=0;s.v=0;s.notch=0;s.signal=null;s.phase="ready";s.log="次の駅へ出発しよう。";return true}
 function retry(s){if(s.phase!=="retry")return false;s.x=0;s.v=0;s.notch=0;s.signal=null;s.phase="ready";s.log="駅間を再挑戦。安全な停車を目指そう。";return true}
 return {create,start,power,step,target,remaining,safeSpeed,resolve,depart,retry,questions,missions};
})();
