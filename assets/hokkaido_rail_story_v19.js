window.HOKKAIDO_RAIL_STORY_FACTORY=function storyFactory(routes,vehicles,events){
const byId=new Map(routes.map(r=>[r.id,r])),fleet=new Map(vehicles.map(v=>[v.id,v]));
const initial=["yoshitsune","benkei"],raw=[
{id:"1880",year:1880,title:"第1章 鉄道開拓の始まり",desc:"手宮から札幌へ。最初の鉄道の記念区間を完成させよう。",icon:"🚂",targets:[["first-rail",6]],reward:["shizuka"]},
{id:"1905",year:1905,title:"第2章 道南から道央へ",desc:"函館・室蘭方面の資料区間を建設。長距離鉄道の基礎を学ぶ。",icon:"🏔️",targets:[["muroran-branch",5],["hakodate",8],["furano",5]],reward:["9600","d51","c57"]},
{id:"1937",year:1937,title:"第3章 道内の鉄道網拡大",desc:"道央・道東の路線に挑戦する。",icon:"🗺️",targets:[["nemuro-west",8],["chitose",6],["hidaka",4]],reward:["kiha40","dd51","sub1000","sub2000"]},
{id:"1987",year:1987,title:"第4章 都市交通と気動車",desc:"地下鉄と石勝線の資料区間を建設し、都市と地域を結ぶ。",icon:"🚇",targets:[["sapporo-namboku",6],["sekisho",7]],reward:["kiha183","e721","e733","h5","kiha40-isari","sub5000"]},
{id:"2026",year:2026,title:"第5章 現代の北海道鉄道",desc:"空港アクセス、道南いさりび鉄道、新幹線を攻略。",icon:"🚄",targets:[["airport",2],["isari",6],["shinkansen",2]],reward:["h100","kiha261","kiha2611000","kiha283","df200","e789","a1200","hak9600"]},
{id:"restore",year:2026,title:"EX 廃線復活プロジェクト",desc:"廃止日が登録された旧線を再建する架空ミッション。",icon:"🛤️",targets:[["historic-2",8],["historic-7",7],["historic-11",5],["historic-13",9]],reward:vehicles.map(v=>v.id)},
{id:"north-east",year:1932,title:"EX2 道北・道東の長距離鉄道",desc:"宗谷本線・石北本線・釧網本線をつなぐ長距離建設チャレンジ。",icon:"🗻",targets:[["soya",15],["sekihoku",15],["senmo",12]],reward:[],medal:"北の鉄道開拓者"},
{id:"urban",year:2015,title:"EX3 札幌の都市交通",desc:"地下鉄東西線・東豊線・市電を整備する都市交通チャレンジ。",icon:"🚇",targets:[["sapporo-tozai",12],["sapporo-toho",10],["sapporo-tram",15]],reward:[],medal:"都市交通マスター"},
{id:"heritage",year:2026,title:"EX4 鉄道遺産を未来へ",desc:"幌内線・羽幌線・日高本線などの資料区間を再建する架空チャレンジ。",icon:"🏅",targets:[["historic-25",8],["historic-57",17],["historic-12",10],["historic-15",12],["historic-16",17],["historic-29",4]],reward:[],medal:"北海道鉄道遺産マスター"}
];
const stages=raw.map(x=>({...x,targets:x.targets.map(([id,count])=>{const r=byId.get(id);if(!r||r.checkpoints.length<count)throw Error("invalid target "+id);return {id,name:r.name,count,total:r.checkpoints.length}}),reward:x.reward.filter(id=>fleet.has(id))}));
const quiz=(function quizFactory(events,stages){
 const pool=events.filter(e=>/^\d{4}(?:-\d{2}-\d{2})?$/.test(e.date)&&typeof e.title==="string"&&/^https:\/\//.test(e.source)).map(e=>({...e,year:Number(e.date.slice(0,4))}));
 const fresh=()=>({round:1,answers:[],passed:false});
 const n=(v,min,max,f)=>Number.isSafeInteger(v)?Math.max(min,Math.min(max,v)):f;
 function clean(raw){const x=fresh();if(!raw)return x;x.round=n(raw.round,1,1000000,1);x.answers=Array.isArray(raw.answers)?raw.answers.slice(0,4).filter(a=>Number.isInteger(a)&&a>=0&&a<4):[];return x}
 function generate(stage,round){let z=(Math.imul(stages.indexOf(stage)+1,2654435761)^Math.imul(round,1597334677))>>>0;const rand=k=>{z=(z+0x6D2B79F5)>>>0;let t=z;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)%k};function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){const j=rand(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
 const local=pool.filter(e=>stage.targets.some(t=>t.id===e.routeId));const period=pool.filter(e=>Math.abs(e.year-stage.year)<=25);const focus=local.length?local:period.length?period:pool;const pick=a=>a[rand(a.length)];const make=(prompt,options,correct,why,refs)=>{const list=shuffle(options);return {prompt,options:list,correct:list.indexOf(correct),why,refs:[...new Map(refs.map(e=>[e.source,{date:e.date,title:e.title,url:e.source}])).values()]}};
 const a=pick(focus),others=shuffle([...new Set(pool.map(e=>e.year))].filter(y=>y!==a.year)).slice(0,3);const q1=make("資料に記録されている「"+a.title+"」の年は？",[a.year,...others].map(y=>y+"年"),a.year+"年","資料の日付："+a.date,[a]);
 const b=pick(focus.filter(e=>e.title!==a.title).length?focus.filter(e=>e.title!==a.title):pool.filter(e=>e.title!==a.title));const uniqueYears=new Set([b.year]),alternatives=[b];for(const e of shuffle(pool)){if(uniqueYears.has(e.year))continue;uniqueYears.add(e.year);alternatives.push(e);if(alternatives.length===4)break}const q2=make(b.year+"年に資料上で記録された出来事はどれ？",alternatives.map(e=>e.title),b.title,b.date+"："+b.title,[b]);
 const c=pick(focus),chron=[c],ys=new Set([c.year]);for(const e of shuffle(pool)){if(ys.has(e.year))continue;ys.add(e.year);chron.push(e);if(chron.length===4)break}const ordered=chron.slice().sort((a,b)=>a.year-b.year);const last=rand(2)===1,target=ordered[last?3:0];const q3=make("4つの出来事のうち、資料の年が最も"+(last?"新しい":"古い")+"ものは？",chron.map(e=>e.title),target.title,ordered.map(e=>e.year+"年："+e.title).join(" ／ "),ordered);
 const x=pick(focus),y=pick(pool.filter(e=>e.year!==x.year)),diff=Math.abs(x.year-y.year),nums=shuffle([...new Set([Math.max(0,diff-1),Math.max(0,diff-5),diff+1,diff+5,diff+10])].filter(v=>v!==diff)).slice(0,3);const q4=make("「"+x.title+"」と「"+y.title+"」の年の差は？（月日は考えない）",[diff,...nums].map(v=>v+"年"),diff+"年",x.year+"年と"+y.year+"年の差は"+diff+"年。",[x,y]);return [q1,q2,q3,q4]
 }
 function state(stage,x){const qs=generate(stage,x.round),score=x.answers.filter((a,i)=>a===qs[i].correct).length;return {questions:qs,index:x.answers.length,score,done:x.answers.length===4,passed:x.answers.length===4&&score>=3,last:x.answers.length?{question:qs[x.answers.length-1],answer:x.answers.at(-1)}:null}}
 function answer(stage,x,choice){if(!Number.isInteger(choice)||choice<0||choice>=4||x.answers.length>=4)return null;const q=generate(stage,x.round)[x.answers.length];x.answers.push(choice);return {correct:choice===q.correct,...state(stage,x)}}
 function retry(stage,x){const v=state(stage,x);if(!v.done||v.passed)return false;x.round=x.round>=1000000?1:x.round+1;x.answers=[];return true}
 return {fresh,clean,generate,state,answer,retry,poolSize:pool.length}
})(events,stages);
const fresh=()=>({active:null,cleared:[],runs:{},quizzes:{}});
function normalize(raw){const s=fresh();if(!raw)return s;for(const d of stages){if(!Array.isArray(raw.cleared)||!raw.cleared.includes(d.id))break;s.cleared.push(d.id)}for(const d of stages){const ids=Array.isArray(raw.runs?.[d.id])?raw.runs[d.id]:[];s.runs[d.id]=[...new Set(ids.filter(id=>d.targets.some(t=>t.id===id)))]}for(const d of stages)if(raw.quizzes?.[d.id])s.quizzes[d.id]=quiz.clean(raw.quizzes[d.id]);if(stages.some(d=>d.id===raw.active&&available(s,d.id)))s.active=raw.active;return s}
function available(s,id){const i=stages.findIndex(d=>d.id===id);return i>=0&&i<=s.cleared.length}
function select(s,id){if(id===null){s.active=null;return true}if(!available(s,id))return false;s.active=id;return true}
function active(s){return stages.find(d=>d.id===s.active)||null}
function count(progress,id){const r=byId.get(id);return Math.max(0,Math.min(r?.checkpoints.length||0,Math.floor(Number(progress?.[id])||0)))}
function view(s,progress){const d=active(s);if(!d)return null;const targets=d.targets.map(t=>({...t,built:count(progress,t.id)}));const operated=(s.runs[d.id]||[]).some(id=>targets.some(t=>t.id===id&&t.built>=t.count));const built=targets.every(t=>t.built>=t.count),cleared=s.cleared.includes(d.id),q=quiz.state(d,s.quizzes[d.id]||quiz.fresh());return {...d,targets,operated,quiz:q,complete:built&&operated&&(q.passed||cleared),constructionComplete:built,cleared}}
function canBuild(s,id){const d=active(s);return !d||d.targets.some(t=>t.id===id)}
function recordRun(s,progress,id){const d=active(s),t=d?.targets.find(t=>t.id===id);if(!t||count(progress,id)<t.count)return false;const list=s.runs[d.id]||[];if(list.includes(id))return false;s.runs[d.id]=[...list,id];return true}
function unlocks(s){return [...new Set([...initial,...stages.filter(d=>s.cleared.includes(d.id)).flatMap(d=>d.reward)])].filter(id=>fleet.has(id))}
function canUse(s,id){return !s.active||unlocks(s).includes(id)}
function claim(s,progress){const d=view(s,progress);if(!d||!d.complete||d.cleared||stages[s.cleared.length]?.id!==d.id)return null;const before=new Set(unlocks(s));s.cleared.push(d.id);return {name:d.title,medal:d.medal||null,unlocked:unlocks(s).filter(id=>!before.has(id)),next:stages[s.cleared.length]?.id||null}}
function answerQuiz(s,choice){const d=active(s);if(!d)return null;const x=s.quizzes[d.id]||(s.quizzes[d.id]=quiz.fresh());return quiz.answer(d,x,choice)}
function retryQuiz(s){const d=active(s),x=d&&s.quizzes[d.id];return !!x&&quiz.retry(d,x)}
function medals(s){return stages.filter(d=>d.medal&&s.cleared.includes(d.id)).map(d=>d.medal)}
return {stages,fresh,normalize,available,select,active,view,canBuild,recordRun,unlocks,canUse,claim,answerQuiz,retryQuiz,medals,quiz}
};
