window.HOKKAIDO_RAIL_LINK=(()=>{function linkedNetwork(raw,engine){
 if(!raw||!Array.isArray(raw.stations)||!Array.isArray(raw.routes))throw Error("自由建設の保存形式を確認できません。");
 const state=engine.normalize(raw),original=new Map(raw.routes.filter(r=>r&&typeof r.id==="string").map(r=>[r.id,r])),routes=[];
 for(const r of state.routes){const src=original.get(r.id);if(!src||!Array.isArray(src.edges)||!Array.isArray(src.stops))continue;let count=Math.min(engine.openCount(r),r.stops.length);
 for(let i=0;i<count-1;i++){const old=src.edges[i];if(!old||src.stops[i]!==r.stops[i]||src.stops[i+1]!==r.stops[i+1]||!Object.hasOwn(old,"work")||(old.work!==null&&!(Number.isFinite(old.work?.left)&&old.work.left===0&&Number.isFinite(old.work?.total)&&old.work.total>0))){count=i+1;break}}
 if(count<2)continue;const checkpoints=[];for(let i=0;i<count;i++){const st=engine.getStation(state,r.stops[i]);if(!st)break;const km=i?engine.measure(engine.geometry(state,r,i-1)).length:0;if(!Number.isFinite(km)||km<0)break;checkpoints.push({name:st.name,coord:st.coord.slice(),kmFromPrevious:km,sourceIndex:i,stationId:st.id})}if(checkpoints.length<2)continue;
 routes.push({id:r.id,name:r.name,type:r.type,color:r.color,checkpoints,free:true,total:r.stops.length,assigned:[...new Set(state.trains.filter(t=>t.route===r.id&&t.active).map(t=>t.model))]})
 }return {name:state.name,routes};
}
function between(a,b){return a.sourceIndex<b.sourceIndex?b.kmFromPrevious:a.kmFromPrevious}
return {linkedNetwork,between};})();