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
  w.HOKKAIDO_REGION_VIEW = function createRegionView() {
    let routeId=null, stationIndex=0;
    function render({engine:e,state:s,route:r,quote:q,act}) {
      const host=document.getElementById('regionDevelopment');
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
      if(!z.stations.length){select.disabled=true;host.append(el('p','まず路線の最初の駅を建設してください。建設済みの駅から街づくりを始められます。','notice'));return;}
      const p=z.stations[stationIndex],name=r.checkpoints[stationIndex].name;
      const grid=el('div',undefined,'region-development-grid');
      for(const [type,title] of Object.entries(names)){
        const cost=e.developmentQuote(s,r.id,stationIndex,type),card=el('div',undefined,'region-development-card');
        card.append(el('strong',title+' Lv.'+p[type]+' / 3'));
        const b=button(cost===null?(p[type]>=3?'最大レベル':'休止中は開発できません'):'整備する '+gold(cost),()=>act(e.develop(s,r.id,stationIndex,type)),cost===null||s.cash<cost||s.bank.bankrupt);
        b.dataset.develop=type;card.append(b);grid.append(card);
      }
      host.append(grid,el('p',name+'：人口 '+fmt(p.population)+'人 ／ 前日利用 '+fmt(p.users)+'人 ／ 累計 '+fmt(p.totalUsers)+'人'));
      const preview=el('div',undefined,'city-preview');
      preview.append(el('h3','都市開発マップ｜第32版に向けた基盤'),cityScene(p,name,season.name==='冬',!z.suspended&&q.details.some(x=>x.route===r.id)));
      preview.append(el('p','黄：住宅　青：商業　桃：観光。独自の模式図です。人口で住宅数、開発レベルで建物の高さ・数が変化します。地形編集・道路敷設・自由な区画配置は今後追加します。','small'));host.append(preview);
    }
    function finance(e,s,q) {
      const out=document.getElementById('routeAnalysis'),rows=e.routeAnalysis(s,q);
      out.replaceChildren(el('h3','路線別収支'),el('p','予想は本日の残り自動運行便と線路・基地維持費。手動運転の確定分・会社全体の借入利息は含みません。前日実績には手動運転を含みます。','small'));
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
