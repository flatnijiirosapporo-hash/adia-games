(function (w) {
  'use strict';
  // Presentation only: all money, development and save changes use the company app's act().
  const names = {housing:'住宅地', commerce:'商業施設', tourism:'観光施設'};
  const fmt = n => Number(n).toLocaleString('ja-JP');
  const gold = n => fmt(n) + ' G';
  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function button(text, action, disabled) {
    const b = el('button', text); b.type = 'button'; b.disabled = !!disabled; b.onclick = action; return b;
  }
  function table(headers, rows) {
    const t = el('table'), head = el('thead'), hr = el('tr'), body = el('tbody');
    headers.forEach(x => hr.append(el('th', x))); head.append(hr);
    rows.forEach(row => { const tr = el('tr'); row.forEach(x => tr.append(el('td', x))); body.append(tr); });
    t.append(head, body); return t;
  }
  const svgNS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, text) {
    const n = document.createElementNS(svgNS, tag);
    for (const [k,v] of Object.entries(attrs || {})) n.setAttribute(k, v);
    if (text !== undefined) n.textContent = text;
    return n;
  }
  // Original vector artwork. Scene tiles are illustrative, not geographic or new save data.
  function cityScene(station, name, winter, running) {
    const out = svg('svg', {id:'cityMap', viewBox:'0 0 800 440', role:'img', 'aria-label':name+'の駅周辺。住宅・商業・観光の開発レベルと人口に連動した模式都市'});
    out.append(svg('title', {}, name+' 駅周辺の都市開発プレビュー'));
    out.append(svg('rect', {width:800,height:440,fill:winter?'#e4eef1':'#dceef2'}));
    const point=(x,y,z=0)=>[400+(x-y)*35,68+(x+y)*17-z];
    const poly=(points,fill,stroke='#ffffff50')=>svg('polygon',{points:points.map(p=>p.join(',')).join(' '),fill,stroke,'stroke-width':1});
    const tile=(x,y,color)=>poly([point(x,y),point(x+1,y),point(x+1,y+1),point(x,y+1)],color);
    const buildings=[];
    const density=Math.min(10,Math.max(2,Math.ceil(station.population/550)));
    for(let i=0;i<density;i++)buildings.push({x:1+i%3,y:1+Math.floor(i/3),height:13+station.housing*7,type:'housing'});
    for(let i=0;i<station.commerce*2;i++)buildings.push({x:6+i%3,y:1+Math.floor(i/3),height:24+station.commerce*10,type:'commerce'});
    for(let i=0;i<station.tourism*2;i++)buildings.push({x:1+i%3,y:7+Math.floor(i/3),height:20+station.tourism*6,type:'tourism'});
    const colors={housing:['#f1d5a0','#d09f66','#fff0c7'],commerce:['#67aeb8','#387a91','#b5e1e2'],tourism:['#d6959e','#ac647b','#f7c9c8']};
    function block(x,y,height,palette,type){
      const a=point(x+.12,y+.12),b=point(x+.88,y+.12),c=point(x+.88,y+.88),d=point(x+.12,y+.88),up=p=>[p[0],p[1]-height];
      const group=svg('g',type?{'data-building':type}:{});
      group.append(poly([a,b,up(b),up(a)],palette[0]),poly([b,c,up(c),up(b)],palette[1]),poly([up(a),up(b),up(c),up(d)],palette[2]));
      if(height>20){const p=up(b);group.append(svg('path',{d:`M${p[0]+5} ${p[1]+10}l8 4m-8 5l8 4`,stroke:'#eafaff','stroke-width':3}));}
      return group;
    }
    for(let sum=0;sum<=18;sum++)for(let x=0;x<10;x++){
      const y=sum-x;if(y<0||y>=10)continue;
      const water=x>=8&&y>=7,road=x===4||y===6,track=y===5;
      out.append(tile(x,y,water?'#74bdce':track?'#829290':road?'#b7b9ae':winter?'#f5faf5':(x+y)%2?'#b4ce93':'#abc68a'));
    }
    const railA=point(0,5.3),railB=point(10,5.3),railC=point(0,5.7),railD=point(10,5.7);
    out.append(svg('path',{d:`M${railA}L${railB}M${railC}L${railD}`,fill:'none',stroke:'#354b51','stroke-width':2}));
    for(let x=0;x<10;x+=.4)out.append(svg('path',{d:`M${point(x,5.15)}L${point(x,5.85)}`,stroke:'#536565','stroke-width':2}));
    buildings.push({x:5,y:4,height:20,type:'station'});
    buildings.sort((a,b)=>(a.x+a.y)-(b.x+b.y)).forEach(b=>out.append(block(b.x,b.y,b.height,colors[b.type]||['#f1ede0','#adb6ae','#537969'],b.type)));
    const stationPoint=point(5,4,45);
    out.append(svg('text',{x:stationPoint[0],y:stationPoint[1],'text-anchor':'middle','font-size':15,'font-weight':700,fill:'#193e3b',stroke:'#fff','stroke-width':4,'paint-order':'stroke'},name));
    const train=svg('g',{class:running?'city-train':'city-train city-train-stopped'});
    train.append(block(1,5.1,10,['#f4cc64','#af7642','#fff0c5']));out.append(train);
    out.append(svg('text',{x:24,y:414,'font-size':13,fill:'#32535b'},running?'運行中の列車を模式表示（表示だけでは日数・収支は進みません）':'列車は停車中：路線の運行設定をご確認ください'));
    return out;
  }
  // v32: UI-only camera, independent of company saves, cash and operation days.
  function cityCamera(v, zoom, ax=.5, ay=.5, dx=0, dy=0) {
    const z=Math.max(1,Math.min(2.5,zoom)), width=800/z,height=440/z;
    return {zoom:z,x:Math.max(0,Math.min(800-width,v.x+(800/v.zoom-width)*ax+dx)),y:Math.max(0,Math.min(440-height,v.y+(440/v.zoom-height)*ay+dy))};
  }
  function mountCityCamera(preview,map,initial,onChange){
    let v={...initial},drag=null;
    const controls=el('div',undefined,'actions city-camera-tools');
    controls.setAttribute('role','group');controls.setAttribute('aria-label','都市マップの視点操作');
    const value=el('strong');value.id='cityZoomValue';value.setAttribute('aria-live','polite');value.style.cssText='align-self:center;min-width:52px;text-align:center;font-size:14px';
    const buttons={};
    function add(id,text,label,fn){const b=button(text,fn);b.id=id;b.setAttribute('aria-label',label);b.style.minWidth='42px';buttons[id]=b;return b;}
    function paint(){
      map.setAttribute('viewBox',[v.x,v.y,800/v.zoom,440/v.zoom].join(' '));
      value.textContent=Math.round(v.zoom*100)+'%';
      buttons.cityZoomOut.disabled=v.zoom<=1;buttons.cityZoomIn.disabled=v.zoom>=2.5;buttons.cityReset.disabled=v.zoom===1;
      buttons.cityLeft.disabled=v.x<=.001;buttons.cityRight.disabled=v.x>=800-800/v.zoom-.001;
      buttons.cityUp.disabled=v.y<=.001;buttons.cityDown.disabled=v.y>=440-440/v.zoom-.001;
      map.style.cursor=v.zoom>1?(drag?'grabbing':'grab'):'default';
      map.style.touchAction=v.zoom>1?'none':'pan-y';
      onChange({...v});
    }
    function zoom(delta,ax=.5,ay=.5){v=cityCamera(v,Math.round((v.zoom+delta)*100)/100,ax,ay);paint();}
    function pan(dx,dy){v=cityCamera(v,v.zoom,.5,.5,dx/v.zoom,dy/v.zoom);paint();}
    function reset(){v={zoom:1,x:0,y:0};paint();}
    controls.append(add('cityZoomOut','−','都市マップ縮小',()=>zoom(-.25)),value,add('cityZoomIn','＋','都市マップ拡大',()=>zoom(.25)),add('cityLeft','←','視点を左へ',()=>pan(-100,0)),add('cityRight','→','視点を右へ',()=>pan(100,0)),add('cityUp','↑','視点を上へ',()=>pan(0,-75)),add('cityDown','↓','視点を下へ',()=>pan(0,75)),add('cityReset','全体表示','都市マップを全体表示',reset));
    preview.append(controls,map,el('p','＋／−で100〜250%に拡大・縮小。拡大時はドラッグまたは矢印で移動。Ctrl＋ホイール、マップ上での矢印キー・＋・−・Homeにも対応します。','small'));
    map.setAttribute('tabindex','0');map.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight ArrowUp ArrowDown + - Home');
    map.style.aspectRatio='800 / 440';
    map.addEventListener('pointerdown',ev=>{
      if(v.zoom<=1||!ev.isPrimary||ev.button!==0)return;
      const rect=map.getBoundingClientRect(),scale=Math.min(rect.width/800,rect.height/440)*v.zoom;
      if(!scale)return;
      drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY,view:{...v},scale};
      map.setPointerCapture(ev.pointerId);map.focus({preventScroll:true});paint();
    });
    map.addEventListener('pointermove',ev=>{
      if(!drag||drag.id!==ev.pointerId)return;
      v=cityCamera(drag.view,drag.view.zoom,.5,.5,(drag.x-ev.clientX)/drag.scale,(drag.y-ev.clientY)/drag.scale);paint();
    });
    function end(ev){if(drag&&drag.id===ev.pointerId){drag=null;paint();}}
    for(const event of ['pointerup','pointercancel','lostpointercapture'])map.addEventListener(event,end);
    map.addEventListener('wheel',ev=>{
      if(!ev.ctrlKey||!ev.deltaY)return;
      const rect=map.getBoundingClientRect();if(!rect.width||!rect.height)return;
      ev.preventDefault();const clamp=n=>Math.max(0,Math.min(1,n));
      zoom(ev.deltaY<0?.25:-.25,clamp((ev.clientX-rect.left)/rect.width),clamp((ev.clientY-rect.top)/rect.height));
    },{passive:false});
    map.addEventListener('keydown',ev=>{
      const action={ArrowLeft:()=>pan(-100,0),ArrowRight:()=>pan(100,0),ArrowUp:()=>pan(0,-75),ArrowDown:()=>pan(0,75),'+':()=>zoom(.25),'=':()=>zoom(.25),'-':()=>zoom(-.25),Home:reset}[ev.key];
      if(typeof action==='function'&&Object.hasOwn({ArrowLeft:1,ArrowRight:1,ArrowUp:1,ArrowDown:1,'+':1,'=':1,'-':1,Home:1},ev.key)){ev.preventDefault();action();}
    });
    paint();
  }
  // v33: independent station-layout sandbox. Never mutates company state or finance.
  const citySize=12, cityTypes={grass:'平地',forest:'森林',water:'水域',hill:'山地',road:'道路',housing:'住宅',commerce:'商業施設',industry:'工場',tourism:'観光施設',school:'学校',hospital:'病院',park:'公園',bus:'バス停',power:'発電所',waterworks:'浄水場',firestation:'消防署',police:'警察署',cityhall:'行政施設',rail:'鉄道',station:'駅'};
  const terrainTypes=new Set(['grass','forest','water','hill']);
  const buildTypes=new Set(['road','housing','commerce','industry','tourism','school','hospital','park','bus','power','waterworks','firestation','police','cityhall']);
  const cityIndex=(x,y)=>y*citySize+x;
  const cityIn=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<citySize&&y>=0&&y<citySize;
  const reservedCity=(x,y)=>y===6?'rail':x===6&&y===5?'station':null;
  function freshCityLayout(){
    const cells=[];
    for(let y=0;y<citySize;y++)for(let x=0;x<citySize;x++){
      cells.push(reservedCity(x,y)||(x>=10&&y>=9?'water':x>=9&&y<2?'hill':x<2&&y<3?'forest':x===5||y===8?'road':'grass'));
    }
    return {version:1,cells};
  }
// v45: optional city density and road capacity extensions, compatible with v1 cell layouts.
const cityDenseTypes=new Set(['housing','commerce','industry']);
function cityLevel(layout,i){
 const t=layout?.cells?.[i];return cityDenseTypes.has(t)||t==='road'?(layout.levels?.[i]||1):0;
}
function cityValidLevels(layout){
 if(!Object.hasOwn(layout,'levels'))return true;
 const a=layout.levels;
 return Array.isArray(a)&&a.length===citySize*citySize&&Array.from(a).every((v,i)=>v===0||Number.isInteger(v)&&v>=2&&v<=(layout.cells[i]==='road'?2:cityDenseTypes.has(layout.cells[i])?3:0));
}
function cityWithLevels(cells,levels,old){
 const a=levels.slice();return cityWithCivic({version:1,cells:cells.slice(),...(a.some(v=>v!==0)?{levels:a}:{})},old);
}
function cityRetainLevels(old,next){
 const levels=next.cells.map((t,i)=>t===old.cells[i]?(old.levels?.[i]||0):0);
 return cityWithLevels(next.cells,levels,old);
}
function cityDensityAdvance(layout,population,users,service,day){
 // One growth pass every third game day. No additional charge for densification;
 // maintenance increases on the following day. No building is created or moved.
 if(!layout||!validCityLayout(layout)||!service||!Number.isInteger(day)||day<1||day%3!==0)return {layout,upgraded:0};
 if(!Number.isFinite(population)||!Number.isFinite(users))return {layout,upgraded:0};
 const m=cityMetrics(layout);if(m.mobility.congestion>.55||population<800||users<15)return {layout,upgraded:0};
 let upgraded=0;const levels=layout.cells.map((_,i)=>layout.levels?.[i]||0);
 const candidates=m.mobility.sites.filter(f=>cityDenseTypes.has(f.type)&&f.path.every(i=>m.mobility.ratio[i]<=1.3)).sort((a,b)=>cityLevel(layout,a.i)-cityLevel(layout,b.i)||a.i-b.i);
 for(const f of candidates){
  const lv=cityLevel(layout,f.i);if(lv===3||lv===2&&(population<1800||users<35||day%6!==0))continue;
  levels[f.i]=lv+1;if(++upgraded>=2)break;
 }
 return {layout:upgraded?cityWithLevels(layout.cells,levels,layout):layout,upgraded};
}

// v46. Optional district-management rules. Existing layouts keep v45 behavior until opted in.
const cityUtilities=new Set(['power','waterworks']);
const cityZoneTypes=new Set(['housing','commerce','industry']);
const cityZonePrice=Object.freeze({housing:35,commerce:55,industry:75});
const cityZoneName=Object.freeze({housing:'住宅地区',commerce:'商業地区',industry:'工業地区'});
function cityValidCivic(layout){
 if(Object.hasOwn(layout,'civic')&&layout.civic!==true)return false;
 if((Object.hasOwn(layout,'zones')||layout.cells.some(t=>cityUtilities.has(t)))&&layout.civic!==true)return false;
 if(!Object.hasOwn(layout,'zones'))return true;
 return Array.isArray(layout.zones)&&layout.zones.length===citySize*citySize&&Array.from(layout.zones).every((z,i)=>z===''||cityZoneTypes.has(z)&&(layout.cells[i]==='grass'||layout.cells[i]===z));
}
function cityWithCivic(out,old){
 if(!old?.civic)return cityCopyProjects(out,old);
 out.civic=true;
 const zones=out.cells.map((t,i)=>{const z=old.zones?.[i];return cityZoneTypes.has(z)&&(t==='grass'||t===z)?z:'';});
 if(zones.some(Boolean))out.zones=zones;
 return cityCopyProjects(cityCopyInfra(out,old),old);
}
function cityZonePlan(layout,arg){
 const type=arg.tool==='zone_clear'?'':arg.tool.slice(5),x=arg.x,y=arg.y;
 if(!validCityLayout(layout)||!cityIn(x,y)||reservedCity(x,y)||(!cityZoneTypes.has(type)&&type!==''))return {ok:false,message:'地区指定できない区画です。'};
 const i=cityIndex(x,y),t=layout.cells[i],old=layout.zones?.[i]||'';
 if(type&&t!=='grass'&&t!==type)return {ok:false,message:'平地または同じ種類の建物を選択してください。'};
 if(old===type)return {ok:false,message:'地区指定は変更されていません。'};
 const zones=layout.cells.map((_,j)=>layout.zones?.[j]||'');zones[i]=type;
 return {ok:true,next:cityWithLevels(layout.cells,layout.cells.map((_,j)=>layout.levels?.[j]||0),{...layout,civic:true,zones}),cost:type?cityZonePrice[type]:0,message:type?cityZoneName[type]+'を指定しました。':'地区指定を解除しました（施設は保持）。'};
}
function cityCivicMetrics(layout,m){
 const enabled=layout?.civic===true,a=m.activeUnits,counts=m.counts;
 const powerWeights={housing:2,commerce:3,industry:5,tourism:2,school:2,hospital:3,park:0,bus:1};
 const waterWeights={housing:2,commerce:2,industry:4,tourism:2,school:2,hospital:3,park:1,bus:0};
 const demand=w=>Object.entries(w).reduce((sum,[k,n])=>sum+n*(a[k]||0),0);
 const powerDemand=demand(powerWeights),waterDemand=demand(waterWeights),powerCapacity=(a.power||0)*24,waterCapacity=(a.waterworks||0)*24;
 const powerCoverage=powerDemand?Math.min(1,powerCapacity/powerDemand):1,waterCoverage=waterDemand?Math.min(1,waterCapacity/waterDemand):1,coverage=Math.min(powerCoverage,waterCoverage);
 const workforce=(a.housing||0)*12,jobs=(a.commerce||0)*15+(a.industry||0)*24+6*((a.school||0)+(a.hospital||0)+(a.tourism||0));
 const employment=workforce?Math.min(1,jobs/workforce):1,amenities=Math.min(1,.5+.12*((a.school||0)+(a.hospital||0)+(a.park||0)));
 const satisfaction=Math.max(0,Math.min(100,Math.round(35*coverage+25*employment+20*m.mobility.access+10*(1-m.mobility.congestion)+10*amenities)));
 const zoneCount=layout?.zones?.filter(Boolean).length||0,waiting=layout?.zones?.filter((z,i)=>z&&layout.cells[i]==='grass').length||0;
 return {enabled,powerDemand,waterDemand,powerCapacity,waterCapacity,powerCoverage,waterCoverage,coverage,workforce,jobs,employment,satisfaction,zoneCount,waiting,disconnectedUtilities:(counts.power||0)+(counts.waterworks||0)-(a.power||0)-(a.waterworks||0)};
}
function cityPopulationAdjustment(layout,population,users,service,baseChange=0){
 if(!layout?.civic)return service&&layout?cityGrowth(layout,users,service):0;
 const m=cityMetrics(layout),c=m.civic;
 // Below 45: cancel ordinary positive population growth and cause bounded net outflow.
 if(c.satisfaction<45||c.coverage<.5){const loss=Math.min(60,Math.max(1,Math.ceil(Math.max(0,population-100)*.012)));return -Math.max(0,baseChange)-loss;}
 return service?cityGrowth(layout,users,service):0;
}
function cityAdvanceBase(layout,population,users,service,day){
 if(!layout?.civic)return cityDensityAdvance(layout,population,users,service,day);
 if(!validCityLayout(layout)||!Number.isFinite(population)||!Number.isFinite(users)||!Number.isInteger(day)||day<1||day%3!==0)return {layout,upgraded:0,built:0,downgraded:0};
 let next=layout,upgraded=0,built=0,downgraded=0,m=cityMetrics(next);
 const levels=()=>next.cells.map((_,i)=>next.levels?.[i]||0);
 if(m.civic.coverage<.75||m.civic.satisfaction<45){
  // Lower one density stage, without deleting user facilities or refunding construction.
  const idx=next.cells.findIndex((t,i)=>cityDenseTypes.has(t)&&cityLevel(next,i)>1);
  if(idx>=0){const a=levels();a[idx]=cityLevel(next,idx)===3?2:0;next=cityWithLevels(next.cells,a,next);downgraded=1;}
  return {layout:next,upgraded,built,downgraded};
 }
 if(!service||population<500||users<8||m.mobility.congestion>.55)return {layout:next,upgraded,built,downgraded};
 // Private investment builds on designated, road-connected plots; no further company construction charge.
 // At most two new buildings per station per third day; verify prospective utility/traffic capacity.
 for(let i=0;i<next.cells.length&&built<2;i++){
  const z=next.zones?.[i];if(!cityZoneTypes.has(z)||next.cells[i]!=='grass')continue;
  const x=i%citySize,y=Math.floor(i/citySize);
  if(![[x-1,y],[x+1,y],[x,y-1],[x,y+1]].some(([a,b])=>cityIn(a,b)&&m.connectedRoads.includes(cityIndex(a,b))))continue;
  const cells=next.cells.slice();cells[i]=z;const candidate=cityWithLevels(cells,levels(),next),cm=cityMetrics(candidate);
  if(cm.civic.coverage<1||cm.civic.satisfaction<45||cm.mobility.congestion>.55)continue;
  next=candidate;m=cm;built++;
 }
 // Do not increase existing density on the same day as new construction.
 if(!built&&m.civic.coverage===1&&m.civic.satisfaction>=60){
  const growth=cityDensityAdvance(next,population,users,service,day),g=cityMetrics(growth.layout);
  if(g.civic.coverage===1&&g.civic.satisfaction>=60){next=growth.layout;upgraded=growth.upgraded;}
 }
 return {layout:next,upgraded,built,downgraded};
}

// v47: opt-in road utility layers, civic services and an independent municipal reference ledger.
const cityPublicTypes=new Set(['firestation','police','cityhall']);
const cityInfraEvents=['','fire','outage','watercut'];
const cityEventNames={fire:'火災対応',outage:'停電',watercut:'断水'};
const cityNear=i=>[[i%citySize-1,Math.floor(i/citySize)],[i%citySize+1,Math.floor(i/citySize)],[i%citySize,Math.floor(i/citySize)-1],[i%citySize,Math.floor(i/citySize)+1]].filter(([x,y])=>cityIn(x,y)).map(([x,y])=>cityIndex(x,y));
const cityLineSite=(cells,i)=>cells[i]==='road'||i===cityIndex(5,6);
const cityBound=(n,a,b)=>Math.max(a,Math.min(b,n));
function cityFreshInfra(){return {network:false,lines:Array(citySize*citySize).fill(0),day:0,taxes:0,expenses:0,event:''};}
function cityValidInfra(layout){
 const v=layout.infra;
 if(!Object.hasOwn(layout,'infra'))return !layout.cells.some(t=>cityPublicTypes.has(t));
 return layout.civic===true&&v&&typeof v.network==='boolean'&&Array.isArray(v.lines)&&v.lines.length===citySize*citySize&&Array.from(v.lines).every((n,i)=>Number.isInteger(n)&&n>=0&&n<=3&&(!n||v.network&&cityLineSite(layout.cells,i)))&&Number.isInteger(v.day)&&v.day>=0&&v.day<=100000&&[v.taxes,v.expenses].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e12)&&cityInfraEvents.includes(v.event)&&(!v.event||v.day>0);
}
function cityCopyInfra(out,old){
 if(old?.infra){const v=old.infra;out.infra={network:v.network,lines:out.cells.map((_,i)=>cityLineSite(out.cells,i)?v.lines[i]:0),day:v.day,taxes:v.taxes,expenses:v.expenses,event:v.event};}
 return out;
}
function cityLinePlan(layout,arg){
 if(!validCityLayout(layout)||!cityIn(arg.x,arg.y))return {ok:false,message:'区画を確認してください。'};
 const i=cityIndex(arg.x,arg.y),bit=arg.tool==='powerline'?1:arg.tool==='waterpipe'?2:0;
 if(!cityLineSite(layout.cells,i))return {ok:false,message:'道路または既存踏切に敷設してください。'};
 const v=layout.infra||cityFreshInfra(),old=v.lines[i],value=bit?old|bit:0;
 if(old===value)return {ok:false,message:'敷設状況は変更されていません。'};
 const next=cityWithLevels(layout.cells,layout.cells.map((_,j)=>layout.levels?.[j]||0),{...layout,civic:true,infra:{...v,network:true}});next.infra.lines[i]=value;
 return {ok:true,next,cost:bit===1?8:bit===2?10:0,message:bit?(v.network?'インフラを敷設しました。':'個別供給網を開始しました。未接続の施設は供給されません。'):'送電線・水道管を撤去しました。'};
}
const cityPowerNeed={housing:2,commerce:3,industry:5,tourism:2,school:2,hospital:3,bus:1,firestation:2,police:2,cityhall:2};
const cityWaterNeed={housing:2,commerce:2,industry:4,tourism:2,school:2,hospital:3,park:1,firestation:2,police:1,cityhall:1};
function citySupply(layout,m,bit,weights,producer,event){
 const {cells,infra:v}=layout,road=new Set(m.connectedRoads),active=i=>cityNear(i).some(j=>road.has(j)),groups=[],labels=Array(cells.length).fill(-1),site=Array(cells.length).fill(1);
 // A source and its consumers must touch the same continuous road-utility component.
 if(v.network){for(let i=0;i<cells.length;i++){if(!(v.lines[i]&bit)||!road.has(i)||labels[i]>=0)continue;const id=groups.length,q=[i];labels[i]=id;for(let k=0;k<q.length;k++)for(const j of cityNear(q[k]))if((v.lines[j]&bit)&&road.has(j)&&labels[j]<0){labels[j]=id;q.push(j);}groups.push({capacity:0,demand:0,sites:[]});}}
 else groups.push({capacity:0,demand:0,sites:[]});
 const group=i=>v.network?cityNear(i).map(j=>labels[j]).filter(j=>j>=0).sort((a,b)=>a-b)[0]:0;
 let demand=0,capacity=0,connectedSources=0;
 for(let i=0;i<cells.length;i++)if(active(i)&&cells[i]===producer){const g=groups[group(i)];if(g){g.capacity+=event?12:24;capacity+=event?12:24;connectedSources++;}}
 for(let i=0;i<cells.length;i++){const w=weights[cells[i]];if(!w)continue;const need=w*Math.max(1,cityLevel(layout,i));demand+=need;const g=active(i)?groups[group(i)]:null;if(g){g.demand+=need;g.sites.push(i);}else site[i]=0;}
 let served=0;for(const g of groups){served+=Math.min(g.capacity,g.demand);const ratio=g.demand?Math.min(1,g.capacity/g.demand):1;for(const i of g.sites)site[i]=ratio;}
 for(let i=0;i<cells.length;i++)if(cells[i]==='grass'){const g=active(i)?groups[group(i)]:null;site[i]=g&&g.capacity?Math.min(1,g.capacity/Math.max(1,g.demand)):0;}
 return {demand,capacity,connectedSources,coverage:demand?served/demand:1,site,labels};
}
function cityPublicMetrics(layout,m,c){
 const v=layout?.infra;if(!v)return null;
 const power=citySupply(layout,m,1,cityPowerNeed,'power',v.event==='outage'),water=citySupply(layout,m,2,cityWaterNeed,'waterworks',v.event==='watercut');
 const cells=layout.cells,road=new Set(m.connectedRoads),distance=(i,j)=>Math.abs(i%citySize-j%citySize)+Math.abs(Math.floor(i/citySize)-Math.floor(j/citySize)),active=i=>cityNear(i).some(j=>road.has(j)),served=i=>Math.min(power.site[i],water.site[i]);
 const facilities={firestation:[],police:[],cityhall:[]};for(let i=0;i<cells.length;i++)if(cityPublicTypes.has(cells[i])&&active(i)&&served(i)>=.75)facilities[cells[i]].push(i);
 const sites=cells.map((t,i)=>cityDenseTypes.has(t)?i:-1).filter(i=>i>=0),near=(type,i)=>facilities[type].some(j=>distance(i,j)<=3),fraction=type=>sites.length?sites.filter(i=>near(type,i)).length/sites.length:0;
 const fire=fraction('firestation'),police=fraction('police'),admin=fraction('cityhall'),coverage=Math.min(power.coverage,water.coverage),eventPenalty=v.event==='fire'?Math.round(16*(1-fire)):0;
 const satisfaction=cityBound(Math.round(c.satisfaction+35*(coverage-c.coverage)+6*fire+6*police+4*admin-eventPenalty),0,100);
 const land=cells.map((t,i)=>{if(t!=='grass'&&!cityDenseTypes.has(t))return null;const connection=active(i),utility=served(i);return cityBound(Math.round(12+(connection?22:0)+28*utility+18*satisfaction/100+6*Number(near('firestation',i))+6*Number(near('police',i))+5*Number(near('cityhall',i))+(t==='industry'?-6:0)),0,100);});
 const taxes=sites.reduce((sum,i)=>sum+(active(i)?Math.floor(({housing:2,commerce:4,industry:5})[cells[i]]*cityLevel(layout,i)*served(i)*(.5+land[i]/100)):0),0);
 const sections=v.lines.reduce((sum,n)=>sum+Number(!!(n&1))+Number(!!(n&2)),0),lineUpkeep=Math.ceil(sections/4);
 const expenses=lineUpkeep+Object.keys(facilities).reduce((sum,t)=>sum+(m.counts[t]||0)*({firestation:4,police:4,cityhall:3})[t],0)+(v.event==='fire'?Math.round(8*(1-fire)):0);
 return {network:v.network,power,water,coverage,satisfaction,fire,police,admin,land,taxes,expenses,lineUpkeep,sections,event:v.event,totalTaxes:v.taxes,totalExpenses:v.expenses,day:v.day};
}
function cityNextEvent(layout,day){
 if(!layout.cells.some(t=>cityDenseTypes.has(t)))return '';
 // Repeatable in-game events, no wall clock or external randomness. One-day effects.
 if(day%13===0)return 'fire';if(day%11===0)return 'watercut';if(day%7===0)return 'outage';return '';
}
function citySettleInfra(layout,day){
 if(!layout?.infra||!Number.isInteger(day)||day<1||day>100000||day<=layout.infra.day)return layout;
 const c=cityMetrics(layout).public;return {...layout,infra:{...layout.infra,lines:layout.infra.lines.slice(),day,taxes:Math.min(1e12,layout.infra.taxes+c.taxes),expenses:Math.min(1e12,layout.infra.expenses+c.expenses),event:cityNextEvent(layout,day)}};
}

function cityAdvanceV48(layout,population,users,service,day){
 if(layout?.infra&&validCityLayout(layout)&&Number.isInteger(day)&&day<=layout.infra.day)return {layout,upgraded:0,built:0,downgraded:0};
 const result=cityAdvanceBase(layout,population,users,service,day);
 if(result.layout?.infra&&validCityLayout(result.layout)&&Number.isFinite(population)&&Number.isFinite(users)){
  // Settle the day's opening layout before private building/density changes; the event starts next day.
  const settled=citySettleInfra(layout,day);result.layout={...result.layout,infra:{...result.layout.infra,day:settled.infra.day,taxes:settled.infra.taxes,expenses:settled.infra.expenses,event:settled.infra.event}};
 }
 return result;
}
// v49 construction projects: game-day settlement, paid on start, no refund.
const cityProjectTypes=Object.freeze({terminal:{name:'駅ビル',cost:460,days:4,upkeep:6},plaza:{name:'駅前広場',cost:160,days:2,upkeep:2},depot:{name:'車庫景観',cost:320,days:3,upkeep:4},viaduct:{name:'高架橋景観',cost:240,days:3,upkeep:3},tunnel:{name:'地下線景観',cost:280,days:4,upkeep:3}});
function cityProjectSite(layout,i,type){
 const t=layout.cells[i];if(type==='terminal')return t==='station';if(type==='viaduct'||type==='tunnel')return t==='rail'&&i!==cityIndex(5,6);return (type==='plaza'||type==='depot')&&t==='grass'&&!layout.zones?.[i];
}
function cityValidProjects(layout){
 if(!Object.hasOwn(layout,'projects'))return true;
 const a=layout.projects,seen=new Set();return Array.isArray(a)&&a.length<=citySize*citySize&&Array.from(a).every(p=>{
  if(!p||!Number.isInteger(p.i)||p.i<0||p.i>=layout.cells.length||seen.has(p.i)||!Object.hasOwn(cityProjectTypes,p.type)||!cityProjectSite(layout,p.i,p.type)||!Number.isInteger(p.start)||p.start<1||p.end!==p.start+cityProjectTypes[p.type].days-1||p.end>99999||typeof p.done!=='boolean')return false;seen.add(p.i);return true;
 });
}
function cityCopyProjects(out,old){if(old?.projects?.length)out.projects=old.projects.map(p=>({...p}));return out;}
function cityProjectAt(layout,i){return layout?.projects?.find(p=>p.i===i);}
function cityProjectPlan(layout,arg,day){
 if(!validCityLayout(layout)||!cityIn(arg?.x,arg?.y))return {ok:false,message:'区画を確認してください。'};
 const i=cityIndex(arg.x,arg.y),p=cityProjectAt(layout,i),next=cityWithLevels(layout.cells,layout.cells.map((_,j)=>layout.levels?.[j]||0),layout);
 if(arg.tool==='project_remove'){
  if(!p)return {ok:false,message:'工事または完成施設がありません。'};
  next.projects=next.projects.filter(q=>q.i!==i);if(!next.projects.length)delete next.projects;
  return {ok:true,next,cost:0,message:'工事・景観施設を撤去しました（返金なし）。'};
 }
 const type=arg.tool.slice(8);if(!Object.hasOwn(cityProjectTypes,type)||p||!cityProjectSite(layout,i,type))return {ok:false,message:'駅・鉄道・未指定の平地など、工事に適した空き区画を選択してください。'};
 const d=cityProjectTypes[type];if(!Number.isInteger(day)||day<1||day+d.days-1>99999)return {ok:false,message:'工事期間がゲーム日数の上限を超えます。'};
 if(['plaza','depot'].includes(type)&&!cityNear(i).some(j=>cityMetrics(layout).connectedRoads.includes(j)))return {ok:false,message:'駅に接続した道路に隣接させてください。'};
 (next.projects??=[]).push({i,type,start:day,end:day+d.days-1,done:false});next.projects.sort((a,b)=>a.i-b.i);
 return {ok:true,next,cost:d.cost,message:d.name+'に着工。'+(day+d.days-1)+'日目終了時に完成予定。'};
}
function cityProjectAdvance(layout,day){
 if(!layout?.projects?.length||!validCityLayout(layout)||!Number.isInteger(day)||day<1||day>99999)return layout;
 if(!layout.projects.some(p=>!p.done&&p.end<=day))return layout;
 return {...layout,projects:layout.projects.map(p=>({...p,done:p.done||p.end<=day}))};
}
function cityProjectProgress(p,day){if(p.done)return 100;return Math.max(0,Math.min(99,Math.floor(100*(day-p.start)/(p.end-p.start+1))));}
function cityProjectUpkeep(layout){return (layout?.projects||[]).reduce((a,p)=>a+(p.done?cityProjectTypes[p.type].upkeep:0),0);}

function cityAdvance(layout,population,users,service,day){
 const result=cityAdvanceV48(layout,population,users,service,day);result.layout=cityProjectAdvance(result.layout,day);return result;
}
  function validCityLayout(layout){
    return !!layout&&layout.version===1&&Array.isArray(layout.cells)&&layout.cells.length===citySize*citySize&&Array.from(layout.cells).every((t,i)=>{
      const locked=reservedCity(i%citySize,Math.floor(i/citySize));
      return locked?t===locked:terrainTypes.has(t)||buildTypes.has(t);
    })&&cityValidLevels(layout)&&cityValidCivic(layout)&&cityValidInfra(layout)&&cityValidProjects(layout);
  }
  function editCityLayout(layout,x,y,tool){
    if(!validCityLayout(layout)||!cityIn(x,y))return {ok:false,message:'区画データが不正です。'};
    if(reservedCity(x,y))return {ok:false,message:'既存の駅・鉄道は変更できません。'};
    const i=cityIndex(x,y),old=layout.cells[i],next=tool==='remove'?'grass':tool;
    if(!terrainTypes.has(next)&&!buildTypes.has(next))return {ok:false,message:'配置の種類が不正です。'};
    if(old===next)return {ok:false,message:'すでに同じ種類です。'};
    if(tool==='remove'&&!buildTypes.has(old))return {ok:false,message:'撤去できる道路・施設がありません。地形変更を選択してください。'};
    if(tool!=='remove'&&terrainTypes.has(next)&&!terrainTypes.has(old))return {ok:false,message:'先に道路・建物を撤去してください。'};
    if(buildTypes.has(next)&&old!=='grass')return {ok:false,message:'平地に配置してください。既存施設は先に撤去します。'};
    const cells=layout.cells.slice();cells[i]=next;
    return {ok:true,layout:{version:1,cells},message:(x+1)+'列・'+(y+1)+'行：'+cityTypes[old]+' → '+cityTypes[next]};
  }
  function cityLayoutKey(companyId,slot,routeId,stationIndex){
    if(typeof companyId!=='string'||!companyId||!['1','2','3'].includes(String(slot))||typeof routeId!=='string'||!routeId||!Number.isInteger(stationIndex)||stationIndex<0)return null;
    return 'nijifla_hokkaido_city_layout_v1_'+encodeURIComponent(JSON.stringify([companyId,String(slot),routeId,stationIndex]));
  }
  function readCityLayout(storage,key){
    if(!key)return {ok:false,layout:freshCityLayout(),raw:null,message:'会社またはセーブ番号を確認できないため編集を停止しています。'};
    try{
      const raw=storage.getItem(key),layout=raw===null?freshCityLayout():JSON.parse(raw);
      if(!validCityLayout(layout))throw Error('invalid layout');
      return {ok:true,layout,raw};
    }catch{return {ok:false,layout:freshCityLayout(),raw:null,message:'配置データを読み込めません。既存データを保護するため編集を停止しています。'};}
  }
  function writeCityLayout(storage,key,base,next){
    if(!key||!base.ok||!validCityLayout(next))return {ok:false,message:'保存できない状態です。再読み込みしてください。'};
    try{
      if(storage.getItem(key)!==base.raw)return {ok:false,conflict:true,message:'別の画面で配置が更新されました。配置データを再読み込みしてください。'};
      const raw=JSON.stringify(next);storage.setItem(key,raw);
      return {ok:true,layout:next,raw};
    }catch{return {ok:false,message:'配置を保存できませんでした。変更を取り消しました。'};}
  }
  // Orthographic isometric artwork. The same transform drives drawing and hit-testing.
  const layoutPoint=(x,y,z=0)=>[400+(x-y)*30,35+(x+y)*16-z];
  function cityTileAt(px,py){
    const a=(px-400)/30,b=(py-35)/16;
    const x=Math.floor((a+b)/2),y=Math.floor((b-a)/2);
    return cityIn(x,y)?{x,y}:null;
  }
  // v35: deterministic, local, illustrative traffic. No company state is written.
  const trafficCrossing=cityIndex(5,6),trafficAccess=cityIndex(6,5);
  const trafficXY=i=>[i%citySize+.5,Math.floor(i/citySize)+.5];
  const trafficNear=i=>{
    const x=i%citySize,y=Math.floor(i/citySize);
    return [[x-1,y],[x+1,y],[x,y-1],[x,y+1]].filter(([a,b])=>cityIn(a,b)).map(([a,b])=>cityIndex(a,b));
  };
  function trafficPlan(layout,running){
    if(!validCityLayout(layout))throw Error('Invalid traffic layout');
    const cells=layout.cells,parents=new Map(),queue=[];
    const link=i=>cells[i]==='road'||i===trafficCrossing;
    for(const i of trafficNear(trafficAccess))if(link(i)){parents.set(i,null);queue.push(i)}
    for(let k=0;k<queue.length;k++)for(const i of trafficNear(queue[k]))if(link(i)&&!parents.has(i)){parents.set(i,queue[k]);queue.push(i)}
    const path=i=>{const a=[];while(i!==null&&parents.has(i)){a.push(i);i=parents.get(i)}return a};
    const roads=queue.filter(i=>cells[i]==='road'),roadPaths=roads.map(path).filter(a=>a.length>=2).sort((a,b)=>b.length-a.length||a[0]-b[0]);
    const actors=[];
    function add(kind,nodes,speed){if(nodes.length>1&&nodes[0]!==trafficCrossing&&nodes.at(-1)!==trafficCrossing)actors.push({kind,nodes,speed});}
    const chosen=[];
    for(const a of roadPaths){if(chosen.length>=3)break;if(chosen.some(i=>trafficNear(i).includes(a[0])||i===a[0]))continue;chosen.push(a[0]);add('car',a,.95);}
    let trucks=0,people=0;
    for(let i=0;i<cells.length;i++){
      const type=cells[i];if(!buildTypes.has(type)||type==='road')continue;
      const access=trafficNear(i).filter(j=>parents.has(j)&&cells[j]==='road').map(path).sort((a,b)=>a.length-b.length||a[0]-b[0])[0];
      if(!access)continue;
      if(type==='industry'&&trucks<4){
        if(access.length===1){const alt=trafficNear(access[0]).find(j=>parents.has(j)&&cells[j]==='road');if(alt!==undefined)access.push(alt);}
        if(access.length>1){add('truck',access,.8);trucks++;}
      }
      if(type!=='industry'&&people<7){add('person',[i,...access,trafficAccess],.72);people++;}
    }
    if(running&&!people&&roads.length){const root=roads.find(i=>parents.get(i)===null);if(root!==undefined)add('person',[root,trafficAccess],.72)}
    return {running:!!running,actors,connected:roads.length};
  }
  function trafficState(plan){
    return {train:plan.running?{x:1,dir:1,dwell:.6,stationDone:false}:null,
      actors:plan.actors.map((a,i)=>({...a,idx:0,dir:1,progress:0,dwell:.25+(i%4)*.33,waiting:false})),time:0};
  }
  function trafficOccupied(a){
    return a.nodes[a.idx]===trafficCrossing||(a.progress>0&&a.nodes[a.idx+a.dir]===trafficCrossing);
  }
  function trafficGate(sim){return !!sim.train&&Math.abs(sim.train.x-5.5)<=3.0;}
  function trafficPosition(a){
    const p=trafficXY(a.nodes[a.idx]),next=a.nodes[a.idx+a.dir];
    if(next===undefined)return {x:p[0],y:p[1],dx:0,dy:0};
    const q=trafficXY(next),dx=q[0]-p[0],dy=q[1]-p[1];
    return {x:p[0]+dx*a.progress,y:p[1]+dy*a.progress,dx,dy};
  }
  function trafficStep(sim,seconds){
    // Cap each step and skip hidden time; visual activity never catches up accounting.
    const dt=Math.max(0,Math.min(.1,Number.isFinite(seconds)?seconds:0));
    if(!dt)return;
    sim.time+=dt;
    const train=sim.train,gate=trafficGate(sim);
    for(const a of sim.actors){
      a.waiting=false;
      if(a.dwell>0){a.dwell=Math.max(0,a.dwell-dt);continue;}
      const next=a.nodes[a.idx+a.dir];
      if(next===undefined){a.dir*=-1;a.dwell=.6;continue;}
      if(gate&&next===trafficCrossing&&a.progress===0){a.waiting=true;continue;}
      a.progress+=dt*a.speed;
      if(a.progress>=1){a.idx+=a.dir;a.progress=0;if(a.idx===0||a.idx===a.nodes.length-1){a.dir*=-1;a.dwell=.55;}}
    }
    if(!train)return;
    if(train.dwell>0){train.dwell=Math.max(0,train.dwell-dt);return;}
    const target=train.stationDone?(train.dir>0?11:1):6.5;
    const next=train.dir>0?Math.min(target,train.x+1.15*dt):Math.max(target,train.x-1.15*dt);
    // Interlock the illustrative crossing: a vehicle already crossing may clear it first.
    if(Math.abs(next-5.5)<=1.15&&sim.actors.some(trafficOccupied))return;
    train.x=next;
    if(next===target){if(!train.stationDone){train.stationDone=true;train.dwell=2.1;}else{train.dir*=-1;train.stationDone=false;train.dwell=.8;}}
  }
  function mountCityTraffic(section,map,layer,ui,running){
    const reduced=w.matchMedia?.('(prefers-reduced-motion: reduce)');
    if(!ui.traffic)ui.traffic={enabled:!reduced?.matches,speed:1};
    const pref=ui.traffic;
    const toolbar=el('div',undefined,'actions city-traffic-tools');toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','都市交通アニメーション');
    const toggle=button('',()=>{pref.enabled=!pref.enabled;update();});toggle.id='cityTrafficToggle';
    const speed=el('select');speed.id='cityTrafficSpeed';speed.setAttribute('aria-label','交通アニメーション速度');
    for(const [v,label] of [[.5,'0.5倍'],[1,'1倍'],[2,'2倍']]){const o=el('option',label);o.value=String(v);speed.append(o)}
    speed.value=String(pref.speed);speed.onchange=()=>{pref.speed=[.5,1,2].includes(Number(speed.value))?Number(speed.value):1;};
    const status=el('p',undefined,'small');status.id='cityTrafficStatus';status.setAttribute('role','status');
    toolbar.append(toggle,speed);section.append(toolbar,status,el('p','交通は駅につながる道路と施設に応じた模式アニメーションです。停止・速度変更でゲーム内の日数・収支・需要は変化しません。','small'));
    let sim=null,actors=[],trainNode=null,signal=null,frame=0,last=null,visible=!("IntersectionObserver" in w),disposed=false,lastStatus='';
    function body(kind){
      const g=svg('g',{'data-city-traffic':kind,'pointer-events':'none','aria-hidden':'true'});
      if(kind==='person')g.append(svg('ellipse',{cx:0,cy:0,rx:3,ry:1.5,fill:'#243b3b55'}),svg('path',{d:'M-1 0L-1 -4M2 0L1 -4',stroke:'#334354','stroke-width':1.8}),svg('path',{d:'M0 -4V-9',stroke:'#e6a353','stroke-width':4}),svg('circle',{cx:0,cy:-10,r:2.3,fill:'#f3d0a7'}));
      else if(kind==='train'){
        for(const x of [-20,1])g.append(svg('rect',{x,y:-8,width:19,height:10,rx:2,fill:'#e8e8dc',stroke:'#304b54','stroke-width':1}),svg('rect',{x:x+1,y:-5,width:17,height:2,fill:'#177c68'}),svg('rect',{x:x+4,y:-8,width:5,height:3,fill:'#527b92'}),svg('rect',{x:x+11,y:-8,width:5,height:3,fill:'#527b92'}));
      }else{
        const truck=kind==='truck',bus=kind==='bus',width=bus?20:truck?15:11;
        g.append(svg('ellipse',{cx:0,cy:1,rx:width/2+2,ry:3,fill:'#243b3b55'}),svg('rect',{x:-width/2,y:-5,width,height:8,rx:1.5,fill:bus?'#e8d676':truck?'#d89c48':'#5795c1',stroke:'#304b54','stroke-width':.9}),svg('rect',{x:truck?2:0,y:-4,width:4,height:5,fill:'#d7e9ee'}),svg('rect',{x:-width/2+1,y:2,width:3,height:2,fill:'#35434b'}),svg('rect',{x:width/2-4,y:2,width:3,height:2,fill:'#35434b'}));
      }
      return g;
    }
    const angle=(dx,dy)=>Math.atan2((dx+dy)*16,(dx-dy)*30)*180/Math.PI;
    function paint(){
      if(!sim)return;
      const gate=trafficGate(sim);
      layer.setAttribute('data-crossing',gate?'closed':'open');
      if(signal){signal.setAttribute('fill',gate?'#e85d4f':'#65b98a');signal.setAttribute('stroke',gate?'#762e24':'#276b4c');}
      if(trainNode){const p=layoutPoint(sim.train.x,6.5,4);trainNode.setAttribute('transform','translate('+p.join(' ')+') rotate('+angle(1,0)+')');trainNode.setAttribute('data-stopped',String(sim.train.dwell>0));trainNode.setAttribute('data-station-stop',String(sim.train.x===6.5&&sim.train.dwell>0));}
      for(let i=0;i<actors.length;i++){
        const a=sim.actors[i],pos=trafficPosition(a),ped=a.kind==='person';
        // A small lateral offset separates walkers and road vehicles visually.
        const off=ped?.22:.13,px=pos.x-pos.dy*off,py=pos.y+pos.dx*off,p=layoutPoint(px,py,2);
        actors[i].setAttribute('transform','translate('+p.join(' ')+')'+(ped?'':' rotate('+angle(pos.dx,pos.dy)+')'));
        actors[i].setAttribute('data-waiting',String(a.waiting));
      }
    }
    function update(){
      if(disposed)return;
      const active=!!sim&&pref.enabled&&visible&&!document.hidden&&map.isConnected;
      layer.setAttribute('data-motion',active?'playing':pref.enabled?'offscreen':'paused');
      toggle.textContent=pref.enabled?'交通を一時停止':'交通を再生';toggle.setAttribute('aria-pressed',String(pref.enabled));
      if(sim){const a=sim.actors,summary='列車 '+(sim.train?1:0)+' ｜ 自動車 '+a.filter(v=>v.kind==='car').length+' ｜ 貨物車 '+a.filter(v=>v.kind==='truck').length+' ｜ バス '+a.filter(v=>v.kind==='bus').length+' ｜ 歩行者 '+a.filter(v=>v.kind==='person').length+' ｜ '+(pref.enabled?'再生設定':'停止設定');if(summary!==lastStatus){status.textContent=summary;lastStatus=summary;}}
      if(!active){if(frame)w.cancelAnimationFrame(frame);frame=0;last=null;return;}
      if(!frame)frame=w.requestAnimationFrame(tick);
    }
    function tick(now){frame=0;if(!map.isConnected){dispose();return;}if(!pref.enabled||!visible||document.hidden){update();return;}
      if(last!==null)trafficStep(sim,(now-last)/1000*pref.speed);last=now;paint();frame=w.requestAnimationFrame(tick);
    }
    const io='IntersectionObserver' in w?new w.IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);update();}):null;
    io?.observe(map);
    const visibility=()=>update(),motionChange=e=>{if(e.matches){pref.enabled=false;update();}};
    document.addEventListener('visibilitychange',visibility);reduced?.addEventListener?.('change',motionChange);
    function dispose(){if(disposed)return;disposed=true;if(frame)w.cancelAnimationFrame(frame);frame=0;io?.disconnect();document.removeEventListener('visibilitychange',visibility);reduced?.removeEventListener?.('change',motionChange);}
    ui.disposeTraffic=dispose;
    function replaceLayout(layout,mobility){
      layer.replaceChildren();const plan=trafficPlan(layout,running);
      for(const stop of mobility.stops.slice(0,4)){if(stop.path.length>=2)plan.actors.push({kind:"bus",nodes:stop.path,speed:.75});}
      for(const actor of plan.actors){if(actor.kind!=="person")actor.speed*=1-.5*Math.min(1,Math.max(0,...actor.nodes.map(i=>(mobility.ratio[i]||0)-1)));}
      sim=trafficState(plan);last=null;
      signal=svg('circle',{cx:layoutPoint(5.2,6.05)[0],cy:layoutPoint(5.2,6.05,5)[1],r:4,fill:'#65b98a','stroke-width':1.2,'pointer-events':'none','data-city-crossing-signal':'true'});layer.append(signal);
      trainNode=sim.train?body('train'):null;if(trainNode)layer.append(trainNode);
      actors=sim.actors.map(a=>{const g=body(a.kind);layer.append(g);return g;});paint();update();
    }
    return {replaceLayout,dispose};
  }
  function mountCityLayout(preview,context,camera,onCamera){
    const {name,winter,running,companyId,slot,routeId,stationIndex,engine,state,act,ui}=context;
    let storage;try{storage=w.localStorage}catch{storage=null}
    const key=cityLayoutKey(companyId,slot,routeId,stationIndex);
    let base,selected=ui.selected||{x:4,y:4},tool=ui.tool||'road',busy=false,gesture=null;
    const oldLayout=readCityLayout(storage,key);
    function current(){const p=engine.region(state,engine.byRoute.get(routeId)).stations[stationIndex];return {ok:!!p,layout:p?.cityLayout||freshCityLayout(),raw:JSON.stringify(p?.cityLayout||null),hasLayout:!!p?.cityLayout};}
    base=current();
    const section=el('section');section.id='cityLayoutEditor';
    section.append(el('p','会社資金で都市を建設します。駅とつながる道路に隣接した施設が需要に寄与します。施設維持費は接続の有無にかかわらず発生します。人口は運行日を進めたときに増えます。','small'));
    const palette=el('div',undefined,'actions');palette.style.alignItems='end';
    function selectField(title,id,options,value){
      const label=el('label',title),s=el('select');s.id=id;
      for(const [v,t] of options){const o=el('option',t);o.value=String(v);s.append(o)}s.value=String(value);label.append(s);palette.append(label);return s;
    }
    const tools=[['road','道路'],['avenue','道路拡張（35G）'],['redevelop','駅前再開発（住宅・商業・工業）'],...Object.entries(cityProjectTypes).map(([k,p])=>['project_'+k,p.name+'工事（'+p.cost+'G・'+p.days+'日）']),['project_remove','工事・景観施設撤去（返金なし）'],['zone_housing','住宅地区指定（35G）'],['zone_commerce','商業地区指定（55G）'],['zone_industry','工業地区指定（75G）'],['zone_clear','地区指定解除'],['power','発電所（240G）'],['waterworks','浄水場（180G）'],['powerline','送電線（8G/区画）'],['waterpipe','水道管（10G/区画）'],['clear_lines','送電線・水道管撤去'],['firestation','消防署（190G）'],['police','警察署（170G）'],['cityhall','行政施設（160G）'],['housing','住宅'],['commerce','商業施設'],['industry','工場'],['tourism','観光施設'],['school','学校'],['hospital','病院'],['park','公園'],['bus','バス停'],['grass','地形：平地'],['forest','地形：森林'],['water','地形：水域'],['hill','地形：山地'],['remove','道路・建物を撤去']];
    const toolSelect=selectField('配置する種類','cityLayoutTool',tools,tool);
    const numbers=Array.from({length:citySize},(_,i)=>[i,i+1]);
    const xSelect=selectField('列','cityLayoutX',numbers,selected.x),ySelect=selectField('行','cityLayoutY',numbers,selected.y);
    const place=button('配置・変更',()=>apply());place.id='cityLayoutApply';place.classList.add('primary');
    palette.append(place);section.append(palette);
    const status=el('p',undefined,'small');status.id='cityLayoutStatus';status.setAttribute('role','status');
    const info=el('p',undefined,'small');info.id='cityLayoutInfo';
    const map=svg('svg',{id:'cityLayoutMap',viewBox:'0 0 800 440',role:'img','aria-label':name+'の編集用都市マップ。区画は列と行の選択欄からも指定できます。'});
    const title=svg('title',{},name+' 都市配置マップ'),sky=svg('rect',{width:800,height:440,fill:winter?'#dce8ee':'#d9edf2'});
    const ground=svg('g'),rails=svg('g'),objects=svg('g'),trains=svg('g',{id:'cityTrafficLayer','aria-hidden':'true','pointer-events':'none'}),focus=svg('g');
    map.append(title,sky,ground,rails,objects,trains,focus);
    const poly=(points,fill,stroke='#ffffff80',extra={})=>svg('polygon',{points:points.map(p=>p.join(',')).join(' '),fill,stroke,'stroke-width':1,...extra});
    const tilePoints=(x,y)=>[layoutPoint(x,y),layoutPoint(x+1,y),layoutPoint(x+1,y+1),layoutPoint(x,y+1)];
    const path=(a,b,stroke,width,extra={})=>svg('path',{d:'M'+a.join(',')+'L'+b.join(','),fill:'none',stroke,'stroke-width':width,...extra});
    const color={grass:winter?'#edf5f1':'#a8c78a',forest:'#83a870',water:'#74b8d1',hill:'#b2b0a4',road:'#7c8a8c',rail:'#a8aaa0',station:'#ced7cc',housing:'#b5ce91',commerce:'#b5ce91',industry:'#b5ce91',tourism:'#b5ce91',school:'#b5ce91',hospital:'#b5ce91',park:'#8bbd83',bus:'#b9d9df',power:'#e0cf96',waterworks:'#a1d3d7',firestation:'#e6b0a1',police:'#b6c5db',cityhall:'#d7cdb9'};
    const blocks={housing:['#e6c489','#b28859','#fbdeb1',20],commerce:['#68a8b2','#377889','#a6d7d9',34],industry:['#a4aab2','#6c7781','#d3d8de',22],tourism:['#c98c99','#9b627d','#f0bfc6',27],school:['#e5b989','#ad8662','#f9d9aa',24],hospital:['#e5e8ea','#a3b3bd','#fbffff',30],bus:['#90bbca','#568799','#d2ebef',12],station:['#ded9cc','#929e99','#537c75',19],power:['#dbbc7a','#9a794b','#f1d89a',26],waterworks:['#8bc1cc','#477c92','#c9e5e9',22],firestation:['#db806a','#a65043','#f0c5b9',25],police:['#8fa9ce','#566f99','#d0dcec',24],cityhall:['#d0bf9e','#9b886b','#e8dec9',29]};
    function tone(hex,f){return '#'+[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*f).toString(16).padStart(2,'0')).join('');}
    function block(x,y,colors,type,lv=1){
      colors=colors.slice();colors[3]=Math.min(colors[3]+(lv-1)*(type==='industry'?11:24),Math.max(20,35+(x+y)*16-8));
      if(ui.night)for(let k=0;k<3;k++)colors[k]=tone(colors[k],.56);
      const [a,b,c,d]=[layoutPoint(x+.13,y+.13),layoutPoint(x+.87,y+.13),layoutPoint(x+.87,y+.87),layoutPoint(x+.13,y+.87)];
      const up=p=>[p[0],p[1]-colors[3]],g=svg('g',{'data-layout-object':type,'data-level':lv,'pointer-events':'none'});
      g.append(poly([b,c,up(c),up(b)],colors[1]),poly([c,d,up(d),up(c)],colors[0]),poly([up(a),up(b),up(c),up(d)],colors[2]));
      if(cityDenseTypes.has(type)||type==='station'||type==='school'||type==='hospital'||type==='tourism'){
        const floors=Math.max(1,Math.floor(colors[3]/10));
        for(let f=0;f<floors;f++)for(const off of [.30,.55]){
          const z=5+f*10,wp=[layoutPoint(x+off,y+.88,z),layoutPoint(x+off+.13,y+.88,z),layoutPoint(x+off+.13,y+.88,z+4),layoutPoint(x+off,y+.88,z+4)];
          g.append(poly(wp,ui.night?'#fbe3a1':'#375c70','none',{'data-city-window':'1'}));
        }
      }
      if(cityPublicTypes.has(type)){const [cx,cy]=layoutPoint(x+.5,y+.5,colors[3]+5);g.append(svg('text',{x:cx,y:cy,'text-anchor':'middle','font-size':11,'font-weight':900,fill:'#24364a',stroke:'#fff','stroke-width':.35},({firestation:'消',police:'警',cityhall:'庁'})[type]));}
      if(cityUtilities.has(type)){
        const [cx,cy]=layoutPoint(x+.5,y+.5,colors[3]+5);g.append(svg('text',{x:cx,y:cy,'text-anchor':'middle','font-size':12,'font-weight':900,fill:'#253d50',stroke:'#fff','stroke-width':.4},type==='power'?'電':'水'));
      }
      if(type==='hospital'){const p=layoutPoint(x+.5,y+.5,colors[3]+1);g.append(path([p[0]-4,p[1]],[p[0]+4,p[1]],'#bd4545',2),path([p[0],p[1]-3],[p[0],p[1]+3],'#bd4545',2));}
      if(type==='industry'){const p=layoutPoint(x+.73,y+.27,colors[3]);g.append(svg('rect',{x:p[0]-3,y:p[1]-10,width:6,height:10,fill:'#52616b'}));}
      return g;
    }
    function tree(x,y){const [a,b]=layoutPoint(x,y);const g=svg('g',{'pointer-events':'none'});g.append(svg('rect',{x:a-1.5,y:b-7,width:3,height:8,fill:'#86684f'}),poly([[a-7,b-5],[a,b-20],[a+7,b-5]],winter?'#7b9b85':'#3d8060','#527a59'));return g}
    function projectGraphic(x,y,p){
      const g=svg('g',{'data-project':p.type,'data-project-state':p.done?'complete':'building','pointer-events':'none'}),d=cityProjectTypes[p.type],c=layoutPoint(x+.5,y+.5),pct=cityProjectProgress(p,state.day);
      if(!p.done){
        g.append(poly(tilePoints(x,y),'#e3b657','#754e29',{'opacity':.85,'stroke-dasharray':'5 3'}));
        const foot=layoutPoint(x+.26,y+.65),top=[foot[0],foot[1]-42],end=[top[0]+34,top[1]+5];
        g.append(path(foot,top,'#db8b25',4),path(top,end,'#db8b25',4),path(top,[foot[0]-13,top[1]-2],'#5e5342',3),path(end,[end[0],end[1]+17],'#554c40',1),svg('rect',{x:end[0]-4,y:end[1]+17,width:8,height:5,fill:'#e5e1cb',class:'city-project-hook'}));
        g.append(svg('rect',{x:c[0]-19,y:c[1]+4,width:38,height:5,rx:2,fill:'#475568'}),svg('rect',{x:c[0]-19,y:c[1]+4,width:38*pct/100,height:5,rx:2,fill:'#f8e5a0'}),svg('text',{x:c[0],y:c[1]-7,'font-size':10,'text-anchor':'middle',fill:'#2e343c','font-weight':800,stroke:'#fff','stroke-width':.6,'paint-order':'stroke'},pct+'%'));
      }else if(p.type==='terminal')g.append(block(x,y,['#e3bfa0','#8b7771','#658fa8',54],'station',3));
      else if(p.type==='depot'){g.append(block(x,y,['#b8bdc4','#6b7b83','#8899a7',23],'industry'));g.append(path(layoutPoint(x+.24,y+.90,2),layoutPoint(x+.76,y+.90,2),'#334857',3));}
      else if(p.type==='plaza'){g.append(poly(tilePoints(x,y),'#d5d9d5','#899c9b'),svg('ellipse',{cx:c[0],cy:c[1],rx:12,ry:5,fill:'#519cbd',stroke:'#e4eff2','stroke-width':2}),tree(x+.2,y+.2),tree(x+.8,y+.8));}
      else if(p.type==='viaduct'){
        for(const yy of [y+.30,y+.70])g.append(path(layoutPoint(x+.25,yy),layoutPoint(x+.25,yy,20),'#8b9293',5));
        g.append(poly([layoutPoint(x,y+.12,20),layoutPoint(x+1,y+.12,20),layoutPoint(x+1,y+.88,20),layoutPoint(x,y+.88,20)],'#a5afb1','#69777e'));
        for(const yy of [y+.28,y+.72])g.append(path(layoutPoint(x,yy,22),layoutPoint(x+1,yy,22),'#405258',2));
      }else if(p.type==='tunnel'){
        const a=layoutPoint(x+.5,y+.5);g.append(poly(tilePoints(x,y),'#667d70','#455c51',{'opacity':.95}),svg('path',{d:'M'+(a[0]-17)+' '+(a[1]+3)+'v-13a17 17 0 0 1 34 0v13Z',fill:'#263c45',stroke:'#a1a9a8','stroke-width':4}));
      }
      const label=svg('title',{},d.name+(p.done?' 完成':' 工事中 '+pct+'%'));g.append(label);return g;
    }
    function paintMap(){
      ground.replaceChildren();rails.replaceChildren();objects.replaceChildren();trains.replaceChildren();
      const cells=base.layout.cells,publicMap=engine.cityMetrics(base.layout).public;
      map.setAttribute('data-city-night',String(!!ui.night));sky.setAttribute('fill',ui.night?'#15283e':winter?'#dce8ee':'#d9edf2');
      ground.style.filter=ui.night?'brightness(.58)':'';rails.style.filter=ui.night?'brightness(.72)':'';
      const mm=engine.cityMetrics(base.layout).mobility;
      for(let depth=0;depth<=2*(citySize-1);depth++)for(let x=0;x<citySize;x++){
        const y=depth-x;if(!cityIn(x,y))continue;
        const idx=cityIndex(x,y),t=cells[idx],lv=Math.max(1,cityLevel(base.layout,idx)),g=svg('g',{'data-city-tile':x+','+y,'data-type':t,'data-level':lv});
        g.append(poly(tilePoints(x,y),t==='road'&&lv===2?'#4d646c':color[t],'#ffffff70'));
        const zone=base.layout.zones?.[idx];if(zone){g.setAttribute('data-zone',zone);g.append(poly(tilePoints(x,y),t==='grass'?({housing:'#65c78c',commerce:'#62a9dc',industry:'#e8bf63'})[zone]:'none',({housing:'#19764c',commerce:'#2467a4',industry:'#936111'})[zone],{'stroke-width':2,'stroke-dasharray':'5 2','opacity':t==='grass'?.85:.95,'pointer-events':'none'}));}
        if(x===5&&y===6)g.append(path(layoutPoint(5.5,6),layoutPoint(5.5,7),'#ece2c3',4));
        if(t==='road'){
          const c=layoutPoint(x+.5,y+.5),neighbors=[[1,0],[-1,0],[0,1],[0,-1]].filter(([dx,dy])=>cityIn(x+dx,y+dy)&&(['road','station'].includes(cells[cityIndex(x+dx,y+dy)])||(x+dx===5&&y+dy===6)));
          if(neighbors.length===2&&neighbors[0][0]*neighbors[1][0]+neighbors[0][1]*neighbors[1][1]===0){const [a,b]=neighbors.map(([dx,dy])=>layoutPoint(x+.5+dx*.5,y+.5+dy*.5));g.append(svg('path',{d:'M'+a.join(',')+' Q'+c.join(',')+' '+b.join(','),fill:'none',stroke:'#dce3df','stroke-width':2,'stroke-linecap':'round','data-road-curve':'true'}));}
          if(neighbors.length>=3){g.setAttribute('data-intersection','true');g.append(svg('circle',{cx:c[0],cy:c[1],r:4,fill:'#b7c9ce'}));}
          if(lv===2)for(const [dx,dy] of neighbors)for(const off of [-.15,.15])g.append(path(layoutPoint(x+.5-dy*off,y+.5+dx*off),layoutPoint(x+.5+dx*.5-dy*off,y+.5+dy*.5+dx*off),'#e4e8df',.9));
          for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]])if(cityIn(x+dx,y+dy)&&['road','station'].includes(cells[cityIndex(x+dx,y+dy)]))g.append(path(c,layoutPoint(x+.5+dx*.5,y+.5+dy*.5),'#e8e1ca',1.4,{'stroke-dasharray':'4 3'}));
        }
        const line=base.layout.infra?.lines[idx]||0;
        if(line&1)g.append(path(layoutPoint(x+.10,y+.32,2),layoutPoint(x+.90,y+.32,2),'#ffd356',3,{'data-utility':'power','pointer-events':'none'}));
        if(line&2)g.append(path(layoutPoint(x+.10,y+.68,2),layoutPoint(x+.90,y+.68,2),'#41d1ff',3,{'data-utility':'water','pointer-events':'none'}));
        if(ui.land&&publicMap?.land[idx]!=null){const v=publicMap.land[idx];g.append(poly(tilePoints(x,y),v>=70?'#37a985':v>=40?'#e7bf58':'#d67b61','none',{'opacity':.65,'data-land-value':v,'pointer-events':'none'}));}
        ground.append(g);
        const project=cityProjectAt(base.layout,idx);
        if(project)objects.append(projectGraphic(x,y,project));
        else if(blocks[t])objects.append(block(x,y,blocks[t],t,lv));
        else if(t==='forest'||t==='park')objects.append(tree(x+.3,y+.3),tree(x+.65,y+.6));
        else if(t==='hill')objects.append(poly([layoutPoint(x+.1,y+.7),layoutPoint(x+.5,y+.4,23),layoutPoint(x+.9,y+.8)],winter?'#e6e8e7':'#888f87','#687871'));
      }
      for(const y of [6.28,6.72])rails.append(path(layoutPoint(0,y),layoutPoint(citySize,y),'#405258',2.4));
      for(let x=.15;x<citySize;x+=.36)rails.append(path(layoutPoint(x,6.14),layoutPoint(x,6.86),'#62716b',1.7));
      if(ui.heatmap){for(let i=0;i<cells.length;i++){if(cells[i]!=='road'&&i!==cityIndex(5,6))continue;const x=i%citySize,y=Math.floor(i/citySize),load=mm.ratio[i];ground.append(poly(tilePoints(x,y),load>=1?'#c94e43':load>=.6?'#e0ac40':'#67b89a','none',{'opacity':.67,'pointer-events':'none','data-city-load':String(load.toFixed(2))}));}}
      traffic.replaceLayout(base.layout,mm);
      // A separate selection outline is always drawn over the city.
      paintSelection();
    }
    function paintSelection(){
      const {x,y}=selected;focus.replaceChildren(poly(tilePoints(x,y),'none','#ffdf65',{'stroke-width':3,'pointer-events':'none','stroke-linejoin':'round'}));
      const counts={};for(const t of base.layout.cells)counts[t]=(counts[t]||0)+1;
      const n=base.layout.cells[cityIndex(x,y)],built=[...buildTypes].filter(t=>t!=='road').reduce((sum,t)=>sum+(counts[t]||0),0);
      info.textContent='選択：'+(x+1)+'列・'+(y+1)+'行／'+cityTypes[n]+' ｜ 道路 '+(counts.road||0)+'区画 ｜ 施設 '+built+'区画';
      xSelect.value=String(x);ySelect.value=String(y);toolSelect.value=tool;
      const plan=engine.cityPlan(state,routeId,stationIndex,'edit',{x,y,tool});
      const m=engine.cityMetrics(base.layout),rr=engine.cityRouteMetrics(state,engine.byRoute.get(routeId));
      const mm=m.mobility,station=engine.region(state,engine.byRoute.get(routeId)).stations[stationIndex],stage=engine.cityStage(base.layout,station.population,station.users);
      const civic=m.civic;const pct=x=>Math.round(x*100)+'%';
      civicStats.textContent=civic.enabled?'地区管理 ｜ 電力 '+civic.powerDemand+'/'+civic.powerCapacity+' ｜ 水道 '+civic.waterDemand+'/'+civic.waterCapacity+' ｜ 供給率 '+pct(civic.coverage)+' ｜ 市民満足度 '+civic.satisfaction+'/100 ｜ 雇用枠 '+civic.jobs+'／住宅由来労働力 '+civic.workforce+' ｜ 未接続インフラ '+civic.disconnectedUtilities+' ｜ 地区指定 '+civic.zoneCount+'・建設待ち '+civic.waiting:'地区管理：未導入（従来ルール）。地区指定またはインフラ建設で導入。';
      if(civic.enabled&&(civic.coverage<.5||civic.satisfaction<45))civicStats.textContent+=' ｜ 人口流出の条件に該当';
      const publicInfo=m.public;
      infraStats.textContent=publicInfo?(publicInfo.network?'個別供給網':'従来の道路供給')+' ｜ 線・管 '+publicInfo.sections+'区画分 ｜ 消防 '+pct(publicInfo.fire)+'・警察 '+pct(publicInfo.police)+'・行政 '+pct(publicInfo.admin)+' ｜ '+(publicInfo.event?'発生中：'+cityEventNames[publicInfo.event]:'災害なし')+' ｜ 選択区画の地価 '+(publicInfo.land[cityIndex(x,y)]??'対象外'):'都市行政：未導入';
      taxStats.textContent=publicInfo?'自治体参考会計 ｜ 日次税収 '+publicInfo.taxes+'G・支出 '+publicInfo.expenses+'G ｜ 累計収支 '+(publicInfo.totalTaxes-publicInfo.totalExpenses)+'G（会社資金には加算しません）':'税収・自治体参考会計は未導入';
      const living=engine.cityLivingMetrics(base.layout,station.population,station.users),move=station.lastMigration||0;
      migrationStats.textContent='駅周辺の魅力度 '+living.score+'/100 ｜ 前日転入・転出 '+(move>0?'+':'')+move+'人 ｜ 受入上限 '+living.room+'人/日';
      travelStats.textContent='目的別参考需要（人/日） 通勤 '+living.commute+' ｜ 通学 '+living.school+' ｜ 買い物 '+living.shopping+'（実績・運賃に加算しません）';
      const projects=base.layout.projects||[];projectStats.replaceChildren(el('strong','建設工事 ｜ 工事中 '+projects.filter(p=>!p.done).length+'件・完成 '+projects.filter(p=>p.done).length+'件 ｜ 完成施設維持費 '+cityProjectUpkeep(base.layout)+'G/日'));
      for(const p of projects){const row=el('div');row.textContent=cityProjectTypes[p.type].name+'（'+(p.i%citySize+1)+'列・'+(Math.floor(p.i/citySize)+1)+'行） '+(p.done?'完成':cityProjectProgress(p,state.day)+'%・'+p.end+'日目終了予定');if(!p.done){const bar=el('progress');bar.max=100;bar.value=cityProjectProgress(p,state.day);bar.setAttribute('aria-label',cityProjectTypes[p.type].name+' 工事進捗');row.append(bar);}projectStats.append(row);}
      growthStats.textContent='高密度化 '+m.extraFloors+'段階 ｜ 拡張道路 '+m.wideRoads+'区画 ｜ 住宅容量 '+(m.activeUnits.housing||0)+' ｜ 商業容量 '+(m.activeUnits.commerce||0)+' ｜ 工業容量 '+(m.activeUnits.industry||0);
      mobilityStats.textContent=stage.name+'（発展度 '+stage.score+'/100）｜ 接続施設 '+mm.served+'・未接続 '+mm.unserved+' ｜ バス接続 '+mm.stops.length+' ｜ 道路混雑 '+Math.round(mm.congestion*100)+'% ｜ 最大負荷 '+Math.round(mm.peak*100)+'%';
      stats.textContent='都市維持費 '+m.upkeep+'G/日 ｜ 駅接続道路 '+m.roadConnected+'区画 ｜ 接続住宅 '+(m.active.housing||0)+' ｜ 前日利用者基準の追加人口 '+engine.cityGrowth(base.layout,station.users,running)+'人/運行日 ｜ 路線旅客倍率 '+rr.passengerFactor.toFixed(2)+'・貨物倍率 '+rr.cargoFactor.toFixed(2);
      place.textContent=plan.ok?'配置・変更 '+plan.cost+'G':'配置不可';
      place.disabled=busy||!base.ok||!plan.ok||!plan.affordable;toolSelect.disabled=!base.ok;reset.disabled=!base.hasLayout||!engine.cityPlan(state,routeId,stationIndex,'reset').ok;
      const iq=oldLayout.ok&&oldLayout.raw!==null?engine.cityPlan(state,routeId,stationIndex,'import',oldLayout.layout):null;
      importOld.disabled=!iq?.ok||!iq.affordable;importOld.textContent=iq?.ok?'旧版設計を取り込む '+iq.cost+'G':'旧版設計の取り込み不可';
      info.textContent+=' ｜ '+(base.layout.zones?.[cityIndex(x,y)]?cityZoneName[base.layout.zones[cityIndex(x,y)]]+' ｜ ':'')+(cityLevel(base.layout,cityIndex(x,y))?'Lv.'+cityLevel(base.layout,cityIndex(x,y))+' ｜ ':'')+'資金 '+state.cash+'G'+(plan.ok?(plan.affordable?'':'（資金不足）'):' ｜ '+plan.message);
      ui.selected={...selected};ui.tool=tool;
      map.setAttribute('aria-label',name+'の都市配置マップ。選択：'+(x+1)+'列・'+(y+1)+'行、'+cityTypes[n]);
    }
    function say(message,ok=true){status.textContent=message;status.style.fontWeight='700';status.style.color=ok?'inherit':'#cf6249'}
    function reload(){base=current();paintMap();say(base.hasLayout?'会社の都市配置を読み込みました。':'初期配置。建設すると会社セーブに保存されます。',base.ok);}
    function commit(action,arg){
      if(busy||!base.ok)return;
      const result=engine.cityCommit(state,routeId,stationIndex,action,arg,base.raw);
      if(!result.ok){say(result.message,false);return;}
      busy=true;
      // Existing company act() performs checked save and rerender, or rolls back on failure.
      act(result);
    }
    function apply(){commit('edit',{x:selected.x,y:selected.y,tool});}
    function select(x,y){if(!cityIn(x,y))return;selected={x,y};paintSelection();}
    toolSelect.onchange=()=>{tool=toolSelect.value;paintSelection()};
    xSelect.onchange=()=>select(Number(xSelect.value),selected.y);ySelect.onchange=()=>select(selected.x,Number(ySelect.value));
    const lower=el('div',undefined,'actions'),reset=button('都市配置を初期化（返金なし）',()=>{if(base.ok&&confirm('都市配置を初期化しますか？ 費用は返金されず、都市需要・維持費が変わります。'))commit('reset')});reset.id='cityLayoutReset';
    const importOld=button('旧版設計を取り込む',()=>{const q=engine.cityPlan(state,routeId,stationIndex,'import',oldLayout.layout);if(q.ok&&q.affordable&&confirm('旧版設計を '+q.cost+'G で取り込みますか？ 元の設計データは保持します。'))commit('import',oldLayout.layout)});importOld.id='cityLayoutImport';
    const stats=el('p',undefined,'small');stats.id='cityEconomyStats';
    const mobilityStats=el('p',undefined,'small');mobilityStats.id='cityMobilityStats';
    const growthStats=el('p',undefined,'small');growthStats.id='cityGrowthStats';
    const civicStats=el('p',undefined,'small');civicStats.id='cityCivicStats';
    const infraStats=el('p',undefined,'small');infraStats.id='cityInfraStats';
    const taxStats=el('p',undefined,'small');taxStats.id='cityTaxStats';
    const migrationStats=el('p',undefined,'small');migrationStats.id='cityMigrationStats';
    const travelStats=el('p',undefined,'small');travelStats.id='cityTravelStats';
    const projectStats=el('div',undefined,'small');projectStats.id='cityProjectStats';
    const land=button(ui.land?'地価を非表示':'地価を表示',()=>{ui.land=!ui.land;land.textContent=ui.land?'地価を非表示':'地価を表示';land.setAttribute('aria-pressed',String(!!ui.land));paintMap();});land.id='cityLandValue';land.setAttribute('aria-pressed',String(!!ui.land));lower.append(land);
    const night=button(ui.night?'昼の街へ':'夜の街へ',()=>{ui.night=!ui.night;night.textContent=ui.night?'昼の街へ':'夜の街へ';night.setAttribute('aria-pressed',String(!!ui.night));paintMap();});night.id='cityNight';night.setAttribute('aria-pressed',String(!!ui.night));lower.append(night);
    const heat=button(ui.heatmap?'道路混雑を非表示':'道路混雑を表示',()=>{ui.heatmap=!ui.heatmap;heat.textContent=ui.heatmap?'道路混雑を非表示':'道路混雑を表示';heat.setAttribute('aria-pressed',String(!!ui.heatmap));paintMap();});heat.id='cityHeatmap';heat.setAttribute('aria-pressed',String(!!ui.heatmap));lower.append(heat);
    const refresh=button('配置データ再読み込み',reload);refresh.id='cityLayoutReload';lower.append(reset,importOld,refresh);
    section.append(info,stats,mobilityStats,growthStats,civicStats,infraStats,taxStats,migrationStats,travelStats,projectStats,status,el('p','工事は着工時に一括支払い、ゲーム日終了時に完成します。完成翌日から維持費が発生。駅ビルは駅、広場・車庫は接続道路沿いの未指定平地、高架・地下線景観は踏切以外の鉄道区画に配置。景観設備は既存の線路・輸送能力・車両基地機能を変更しません。撤去・初期化は返金なし。','small'),el('p','人口移動は実際に旅客利用のあった接続路線内の駅周辺地区で、魅力度12点差以上・受入住宅などを条件に行います。同名近接駅の重複地区は移動対象外。自然増減とは別で、移動だけでは会社内の人口合計は変化しません。再開発は既存住宅・商業・工業施設を1段階高密度化し、人口・前日利用者・道路・供給の条件を満たした場合のみ有料で実施できます。','small'),el('p','送電線（黄）・水道管（水色）は道路と既存踏切に敷設。最初の敷設で個別供給網へ切り替わり、発電所・浄水場と同じ連続網に接続した施設に供給します。公共施設は接続・供給が必要。地価は0〜100のゲーム指標。自治体会計は参考値で会社に二重課金しません。災害はゲーム内の一定周期で1日だけ発生し、建物は消えません。','small'),el('p','地区指定は緑（住宅）・青（商業）・黄（工業）。3日ごと、鉄道運行・人口500人・利用者8人・接続道路・電力と水道の供給を条件に最大2区画を民間建設します。指定料以外の会社建設費は不要、翌日から維持費が発生。従来供給では発電所・浄水場は駅接続道路に隣接すると各24単位供給。個別供給網では線・管も必要。供給不足で成長停止・高密度建物の縮小や人口流出が起こります。地区解除は既存建物を撤去しません。','small'),el('p','住宅・商業・工業は、駅接続・人口・利用者・道路混雑の条件を満たすと3日ごとに最大2区画が成長します。Lv.2：800人・15人利用、Lv.3：1,800人・35人利用かつ6日ごと。成長は建設費なし、翌日から維持費増。道路拡張は35G、追加維持費1G/日。昼夜表示は演出のみ。','small'),el('p','道路負荷は施設の駅アクセス経路から計算するゲーム内推計です。緑：余裕、黄：混雑注意、赤：容量超過。バス停は駅から3区画以上離れた接続道路が必要。近隣施設の道路負荷を軽減します。','small'));preview.append(section);
    // Camera handles dragging. Only an unmoved pointer gesture selects a cell, including when zoomed.
    map.addEventListener('pointerdown',ev=>{if(ev.isPrimary&&ev.button===0)gesture={id:ev.pointerId,x:ev.clientX,y:ev.clientY,moved:false};});
    map.addEventListener('pointermove',ev=>{if(gesture&&ev.pointerId===gesture.id&&Math.hypot(ev.clientX-gesture.x,ev.clientY-gesture.y)>6)gesture.moved=true;});
    map.addEventListener('pointercancel',()=>{gesture=null;});
    map.addEventListener('pointerup',ev=>{
      if(!gesture||gesture.id!==ev.pointerId)return;
      const moved=gesture.moved||Math.hypot(ev.clientX-gesture.x,ev.clientY-gesture.y)>6;gesture=null;if(moved)return;
      const ctm=map.getScreenCTM();if(!ctm)return;
      const p=map.createSVGPoint();p.x=ev.clientX;p.y=ev.clientY;const q=p.matrixTransform(ctm.inverse()),cell=cityTileAt(q.x,q.y);if(cell)select(cell.x,cell.y);
    });
    mountCityCamera(section,map,camera,onCamera);
    const traffic=mountCityTraffic(section,map,trains,ui,running);
    section.append(el('p','地図をタップして区画を選び、配置・変更を押します。駅・鉄道は固定です。6列7行の既設踏切を経由して道路がつながります。建物・道路は平地に配置してください。','small'),lower);
    const style=el('style');style.textContent='#cityLayoutEditor .actions label{min-width:0;max-width:100%}#cityLayoutEditor svg{display:block;width:100%;height:auto}';section.append(style);
    reload();
  }
  w.HOKKAIDO_REGION_VIEW = function createRegionView() {
    let routeId=null, stationIndex=0, cameraKey=null, camera={zoom:1,x:0,y:0}, cityUI={};
    function render({engine:e,state:s,route:r,quote:q,act}) {
      const host=document.getElementById('regionDevelopment');
      cityUI.disposeTraffic?.();
      if(routeId!==r.id){routeId=r.id;stationIndex=0;}
      const z=e.region(s,r),d=e.regionalDemand(s,r),season=e.season(s),goals=e.regionGoals(s,r);
      stationIndex=Math.max(0,Math.min(stationIndex,z.stations.length-1));
      host.replaceChildren(el('h2','駅周辺のまちづくり'),el('p',r.name+' ｜ '+season.name+' ｜ '+(z.suspended?'休止中':'営業中'),'region-heading'));
      host.append(el('p','沿線人口 '+fmt(d.population)+'人 ｜ 運行 '+goals.days+'日 ｜ 開発レベル合計 '+goals.levels));
      host.append(el('p','季節の需要倍率：通勤 '+Math.round(season.commute*100)+'%・通学 '+Math.round(season.school*100)+'%・観光 '+Math.round(season.tourism*100)+'%（7日で季節が変わります）','small'));
      const actions=el('div',undefined,'actions');
      const suspend=button(z.suspended?'運行を復活 '+gold(50+e.n(s,r)*15):'路線を休止',()=>{
        if(confirm(z.suspended?'費用を支払って運行を復活しますか？':'路線を休止しますか？ 線路・配属車両は残り、沿線人口が徐々に減少します。'))act(e.setSuspended(s,r.id,!z.suspended));
      },e.n(s,r)<2||s.bank.bankrupt);suspend.id='regionSuspend';actions.append(suspend);
      for(const [type,title] of [['support','自治体支援'],['mission','地域活性化ミッション']]){
        const goal=goals[type];actions.append(button(title+(goal.claimed?'（受取済み）':' '+gold(goal.reward)),()=>act(e.claimRegion(s,r.id,type)),!goal.ready||s.bank.bankrupt));
      }
      host.append(actions,el('p','自治体支援：2駅以上・運行3日・信用70%以上。活性化：2駅以上・運行5日・開発合計3・初期比人口5%増。各路線1回限り、休止中は受取不可。','small'));
      const select=el('select');select.id='regionStation';
      z.stations.forEach((p,i)=>{const o=el('option',r.checkpoints[i].name+' ｜ '+fmt(p.population)+'人');o.value=i;select.append(o);});select.value=String(stationIndex);
      select.onchange=()=>{
        stationIndex=Number(select.value);
        render({engine:e,state:s,route:r,quote:q,act});
        document.getElementById('regionStation').focus({preventScroll:true});
      };
      const label=el('label','開発する駅');label.append(select);host.append(label);
      if(!z.stations.length){cameraKey=null;camera={zoom:1,x:0,y:0};select.disabled=true;host.append(el('p','まず路線の最初の駅を建設してください。建設済みの駅から街づくりを始められます。','notice'));return;}
      const p=z.stations[stationIndex],name=r.checkpoints[stationIndex].name;
      const nextKey=JSON.stringify([s.companyId,r.id,stationIndex,document.getElementById('slot')?.value]);
      if(cameraKey!==nextKey){cameraKey=nextKey;camera={zoom:1,x:0,y:0};cityUI={};}
      const grid=el('div',undefined,'region-development-grid');
      for(const [type,title] of Object.entries(names)){
        const cost=e.developmentQuote(s,r.id,stationIndex,type),card=el('div',undefined,'region-development-card');
        card.append(el('strong',title+' Lv.'+p[type]+' / 3'));
        const b=button(cost===null?(p[type]>=3?'最大レベル':'休止中は開発できません'):'整備する '+gold(cost),()=>act(e.develop(s,r.id,stationIndex,type)),cost===null||s.cash<cost||s.bank.bankrupt);
        b.dataset.develop=type;card.append(b);grid.append(card);
      }
      host.append(grid,el('p',name+'：人口 '+fmt(p.population)+'人 ／ 前日利用 '+fmt(p.users)+'人 ／ 累計 '+fmt(p.totalUsers)+'人'));
      const preview=el('div',undefined,'city-preview');
      preview.append(el('h3','都市開発マップ｜第49版'));
      const running=!z.suspended&&q.details.some(x=>x.route===r.id);
      mountCityLayout(preview,{name,winter:season.name==='冬',running,companyId:s.companyId,slot:document.getElementById('slot')?.value,routeId:r.id,stationIndex,engine:e,state:s,act,ui:cityUI},camera,next=>{camera=next;});
      const reference=el('details');reference.append(el('summary','従来の人口・開発レベル連動プレビュー'),cityScene(p,name,season.name==='冬',running));
      preview.append(reference);
      preview.append(el('p','都市配置は会社の資金・人口・輸送需要・維持費に連動します。従来の駅設備レベルとは別の機能です。数値はゲーム用の架空設定です。','small'));host.append(preview);
    }
    function finance(e,s,q) {
      const out=document.getElementById('routeAnalysis'),rows=e.routeAnalysis(s,q);
      out.replaceChildren(el('h3','路線別収支'),el('p','予想は本日の残り自動運行便と線路・基地・都市維持費。手動運転の確定分・会社全体の借入利息は含みません。前日実績には手動運転を含みます。','small'));
      if(!rows.length)out.append(el('p','路線を建設すると収支を表示します。'));
      else out.append(table(['路線','状態','予想収入','予想費用','予想利益','前日実績'],rows.map(x=>[x.name,x.suspended?'休止':'営業',gold(x.revenue),gold(x.expenses),gold(x.profit),x.last?x.last.day+'日目 '+gold(x.last.profit):'未運行'])));
      const ranking=document.getElementById('stationRanking'),stations=e.stationRanking(s);
      ranking.replaceChildren(el('h3','駅別利用者ランキング'),el('p','前日の利用者順・上位20駅。同名駅も路線ごとに集計するゲーム内の架空数値です。','small'));
      if(!stations.length)ranking.append(el('p','旅客列車を1日運行すると利用者数が表示されます。'));
      else ranking.append(table(['順位','駅','路線','前日利用者','累計利用者','人口'],stations.map((x,i)=>[i+1,x.station,x.route,fmt(x.users)+'人',fmt(x.total)+'人',fmt(x.population)+'人'])));
    }
    return {render,finance};
  };
})(window);
