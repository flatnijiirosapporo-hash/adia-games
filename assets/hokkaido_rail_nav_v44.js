(function(root){'use strict';
const VERSION='20261210-44.0',PREF='nijifla_hokkaido_menu_slot';
const MODES=[
 {id:'hub',file:'hokkaido_rail_hub.html',label:'統合TOP',desc:'広域マップ・セーブ状況'},
 {id:'history',file:'hokkaido_rail.html',label:'路線再現',desc:'北海道の鉄道史・路線建設',key:'nijifla_hokkaido_rail_v1_'},
 {id:'free',file:'hokkaido_rail_free.html',label:'自由建設',desc:'駅・線路・車両を設計',key:'nijifla_hokkaido_free_v6_'},
 {id:'company',file:'hokkaido_rail_company.html',label:'会社経営',desc:'経営・駅別都市開発・広域ダイヤ',key:'nijifla_hokkaido_company_v5_'},
 {id:'region',file:'hokkaido_rail_region.html',label:'地域発展',desc:'独立した地域・農業シミュレーション',key:'nijifla_hokkaido_region_v7_'},
 {id:'cab',file:'hokkaido_rail_cab.html',label:'運転士',desc:'運転席・乗降・運転記録',key:'nijifla_hokkaido_driver_career_v18_'},
 {id:'saves',file:'hokkaido_rail_saves.html',label:'セーブ管理',desc:'バックアップ・保存管理'}];
const valid=v=>/^[123]$/.test(String(v));
function slotFrom(search){const v=new URLSearchParams(search||'').get('slot');return valid(v)?Number(v):1;}
function href(id,slot,extra={}){const m=MODES.find(m=>m.id===id);if(!m)throw Error('Unknown mode');const p=new URLSearchParams({v:VERSION,slot:String(valid(slot)?slot:1)});for(const k of ['route','station','view','source','unit'])if(extra[k]!==undefined&&extra[k]!==null)p.set(k,String(extra[k]));return m.file+'?'+p.toString();}
function saveStatus(store,id,slot){const m=MODES.find(m=>m.id===id);if(!m?.key)return {kind:'none',label:'保存対象外'};try{const raw=store.getItem(m.key+slot);if(raw===null)return {kind:'empty',label:'保存なし'};const value=JSON.parse(raw);if(!value||typeof value!=='object'||Array.isArray(value))throw Error();return {kind:'present',label:'保存あり（形式未検証）'};}catch{return {kind:'error',label:'保存状況を確認できません'};}}
function overview(store,slot,read){const status=saveStatus(store,'company',slot);if(status.kind!=='present')return {status,routes:[],units:[]};try{const {state,engine}=read(store,slot),routes=[];for(const r of engine.byRoute.values()){const n=Math.min(r.checkpoints.length,Math.max(0,engine.n(state,r)));if(!n)continue;const reg=engine.region(state,r);routes.push({id:r.id,name:r.name,suspended:!!engine.suspended(state,r),stops:r.checkpoints.slice(0,n).map((p,i)=>({name:String(p.name),coord:Array.isArray(p.coord)&&p.coord.length===2&&p.coord.every(Number.isFinite)?p.coord.slice():null,population:Number.isFinite(reg.stations[i]?.population)?reg.stations[i].population:null,developed:!!reg.stations[i]?.cityLayout}))});}
 const units=state.fleet.filter(u=>engine.eligibleCab(state,u)).map(u=>({id:u.id,route:u.route,name:engine.byVehicle.get(u.model)?.name||String(u.model)}));return {status:{kind:'ok',label:'会社データ読込済み'},company:{name:state.name,day:state.day,cash:state.cash},routes,units};}catch{return {status:{kind:'error',label:'会社データを読み込めません（保存は変更していません）'},routes:[],units:[]};}}
function installNav(doc=root.document){const page=root.location.pathname.split('/').pop(),mode=MODES.find(m=>m.file===page);if(!mode||mode.id==='hub'||mode.id==='saves'||doc.getElementById('railNavV44'))return;const header=doc.querySelector('header');if(!header)return;
 const bar=doc.createElement('nav');bar.id='railNavV44';bar.setAttribute('aria-label','北海道鉄道開拓史 共通メニュー');const stamp=doc.createElement('strong');bar.append(stamp);const links=MODES.filter(m=>m.id!=='saves').map(m=>{const a=doc.createElement('a');a.textContent=m.label;if(m.id===mode.id)a.setAttribute('aria-current','page');bar.append(a);return [m,a];});const sel=doc.getElementById('slot');function current(){return sel&&valid(sel.value)?Number(sel.value):slotFrom(root.location.search);}
 function sync(){const slot=current();stamp.textContent='セーブ '+slot;for(const [m,a] of links)a.href=href(m.id,slot);const q=new URLSearchParams(root.location.search);if(sel&&q.get('slot')!==String(slot)){q.set('slot',String(slot));for(const k of ['route','station','view'])q.delete(k);try{root.history.replaceState(root.history.state,'',root.location.pathname+'?'+q.toString()+root.location.hash);}catch{}}}
 // Remove duplicate mode links from the old header only. Game list and activity records remain.
 for(const a of header.querySelectorAll('a[href]')){try{if(MODES.some(m=>m.file===new URL(a.href,root.location.href).pathname.split('/').pop()))a.hidden=true;}catch{}}
 header.after(bar);sel?.addEventListener('change',sync);root.addEventListener('pageshow',sync);sync();
 // Navigation from a driver session is explicit; avoid pretending an unfinished run is persisted.
 if(mode.id==='cab')bar.addEventListener('click',ev=>{const a=ev.target.closest('a');if(a&&!ev.ctrlKey&&!ev.metaKey&&!ev.shiftKey&&!ev.altKey&&!root.confirm('運転中・未送信の運転記録は失われる場合があります。画面を切り替えますか？'))ev.preventDefault();});
}
function installIndex(doc=root.document){const a=doc.getElementById('railHubLinkV44');if(!a)return;function sync(){let slot=slotFrom(root.location.search);const active=doc.querySelector('.hr-slot-choice[aria-pressed="true"]');if(active){const n=active.textContent.match(/[123]/);if(n)slot=Number(n[0]);}else try{const v=root.localStorage.getItem(PREF);if(valid(v))slot=Number(v);}catch{}a.href=href('hub',slot);}doc.querySelector('.hr-menu-panel')?.addEventListener('click',sync);root.addEventListener('pageshow',sync);sync();}
const api={VERSION,MODES,valid,slotFrom,href,saveStatus,overview,installNav,installIndex};root.HOKKAIDO_NAV_V44=api;if(typeof module!=='undefined')module.exports=api;
if(root.document){installNav();installIndex();}
})(typeof window!=='undefined'?window:globalThis);
