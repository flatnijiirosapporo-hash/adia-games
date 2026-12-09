window.HOKKAIDO_RAIL_STORY_FACTORY=function storyFactory(routes,vehicles){
const byId=new Map(routes.map(r=>[r.id,r])),fleet=new Map(vehicles.map(v=>[v.id,v]));
const initial=["yoshitsune","benkei"],raw=[
{id:"1880",year:1880,title:"第1章 鉄道開拓の始まり",desc:"手宮から札幌へ。最初の鉄道の記念区間を完成させよう。",icon:"🚂",targets:[["first-rail",6]],reward:["shizuka"]},
{id:"1905",year:1905,title:"第2章 道南から道央へ",desc:"函館・室蘭方面の資料区間を建設。長距離鉄道の基礎を学ぶ。",icon:"🏔️",targets:[["muroran-branch",5],["hakodate",8],["furano",5]],reward:["9600","d51","c57"]},
{id:"1937",year:1937,title:"第3章 道内の鉄道網拡大",desc:"道央・道東の路線に挑戦する。",icon:"🗺️",targets:[["nemuro-west",8],["chitose",6],["hidaka",4]],reward:["kiha40","dd51","sub1000","sub2000"]},
{id:"1987",year:1987,title:"第4章 都市交通と気動車",desc:"地下鉄と石勝線の資料区間を建設し、都市と地域を結ぶ。",icon:"🚇",targets:[["sapporo-namboku",6],["sekisho",7]],reward:["kiha183","e721","e733","h5","kiha40-isari","sub5000"]},
{id:"2026",year:2026,title:"第5章 現代の北海道鉄道",desc:"空港アクセス、道南いさりび鉄道、新幹線を攻略。",icon:"🚄",targets:[["airport",2],["isari",6],["shinkansen",2]],reward:["h100","kiha261","kiha2611000","kiha283","df200","e789","a1200","hak9600"]},
{id:"restore",year:2026,title:"EX 廃線復活プロジェクト",desc:"廃止日が登録された旧線を再建する架空ミッション。",icon:"🛤️",targets:[["historic-2",8],["historic-7",7],["historic-11",5],["historic-13",9]],reward:vehicles.map(v=>v.id)}
];
const stages=raw.map(x=>({...x,targets:x.targets.map(([id,count])=>{const r=byId.get(id);if(!r||r.checkpoints.length<count)throw Error("invalid target "+id);return {id,name:r.name,count,total:r.checkpoints.length}}),reward:x.reward.filter(id=>fleet.has(id))}));
const fresh=()=>({active:null,cleared:[],runs:{}});
function normalize(raw){const s=fresh();if(!raw)return s;for(const d of stages){if(!Array.isArray(raw.cleared)||!raw.cleared.includes(d.id))break;s.cleared.push(d.id)}for(const d of stages){const ids=Array.isArray(raw.runs?.[d.id])?raw.runs[d.id]:[];s.runs[d.id]=[...new Set(ids.filter(id=>d.targets.some(t=>t.id===id)))]}if(stages.some(d=>d.id===raw.active&&available(s,d.id)))s.active=raw.active;return s}
function available(s,id){const i=stages.findIndex(d=>d.id===id);return i>=0&&i<=s.cleared.length}
function select(s,id){if(id===null){s.active=null;return true}if(!available(s,id))return false;s.active=id;return true}
function active(s){return stages.find(d=>d.id===s.active)||null}
function count(progress,id){const r=byId.get(id);return Math.max(0,Math.min(r?.checkpoints.length||0,Math.floor(Number(progress?.[id])||0)))}
function view(s,progress){const d=active(s);if(!d)return null;const targets=d.targets.map(t=>({...t,built:count(progress,t.id)}));const operated=(s.runs[d.id]||[]).some(id=>targets.some(t=>t.id===id&&t.built>=t.count));return {...d,targets,operated,complete:targets.every(t=>t.built>=t.count)&&operated,cleared:s.cleared.includes(d.id)}}
function canBuild(s,id){const d=active(s);return !d||d.targets.some(t=>t.id===id)}
function recordRun(s,progress,id){const d=active(s),t=d?.targets.find(t=>t.id===id);if(!t||count(progress,id)<t.count)return false;const list=s.runs[d.id]||[];if(list.includes(id))return false;s.runs[d.id]=[...list,id];return true}
function unlocks(s){return [...new Set([...initial,...stages.filter(d=>s.cleared.includes(d.id)).flatMap(d=>d.reward)])].filter(id=>fleet.has(id))}
function canUse(s,id){return !s.active||unlocks(s).includes(id)}
function claim(s,progress){const d=view(s,progress);if(!d||!d.complete||d.cleared||stages[s.cleared.length]?.id!==d.id)return null;const before=new Set(unlocks(s));s.cleared.push(d.id);return {name:d.title,unlocked:unlocks(s).filter(id=>!before.has(id)),next:stages[s.cleared.length]?.id||null}}
return {stages,fresh,normalize,available,select,active,view,canBuild,recordRun,unlocks,canUse,claim}
};
