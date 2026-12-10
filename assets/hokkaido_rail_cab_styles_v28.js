(function(w){
"use strict";
// Stylized game-only cab equipment, not authentic vehicle controls or railway instructions.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number(v)||0));
const themes={
 standard:{name:"標準運転台",panel:"#243d50",edge:"#54748a",accent:"#8ac9cb",frame:"#2b414f",trim:"#7395a6",layout:"analog",form:"split",metric:"駆動指令",horn:[185,247],notch:160,wave:"triangle"},
 steam:{name:"蒸気機関車運転台",panel:"#403a31",edge:"#86694a",accent:"#f3c37e",frame:"#3b3029",trim:"#b39054",layout:"analog",form:"steam",metric:"蒸気出力（演出）",horn:[520,710],notch:110,wave:"sine"},
 diesel:{name:"普通気動車運転台",panel:"#35473e",edge:"#71816a",accent:"#d9e0a1",frame:"#35483f",trim:"#8c9e88",layout:"analog",form:"split",metric:"エンジン負荷（演出）",horn:[220,275],notch:145,wave:"triangle"},
 dieselExpress:{name:"特急気動車運転台",panel:"#514139",edge:"#9e7960",accent:"#ffcf9c",frame:"#4c3b33",trim:"#ab8b73",layout:"analog",form:"wide",metric:"エンジン負荷（演出）",horn:[246,330],notch:180,wave:"triangle"},
 electric:{name:"電車運転台",panel:"#233e47",edge:"#5c8f89",accent:"#86ebd4",frame:"#263e43",trim:"#70a39a",layout:"hybrid",form:"wide",metric:"駆動出力（演出）",horn:[330,440],notch:260,wave:"sine"},
 locomotive:{name:"ディーゼル機関車・客車運転台",panel:"#4d4235",edge:"#927b59",accent:"#f2ce8a",frame:"#443d33",trim:"#b0a080",layout:"analog",form:"split",metric:"機関負荷（演出）",horn:[147,196],notch:120,wave:"triangle"},
 electricLoco:{name:"電気機関車運転台",panel:"#344452",edge:"#748caa",accent:"#a7d0f7",frame:"#354651",trim:"#8198a6",layout:"analog",form:"split",metric:"駆動出力（演出）",horn:[196,294],notch:210,wave:"triangle"},
 shinkansen:{name:"新幹線運転台",panel:"#233947",edge:"#82a9b8",accent:"#88e7ff",frame:"#244553",trim:"#a9c6d0",layout:"digital",form:"panorama",metric:"駆動出力（演出）",horn:[294,392,494],notch:420,wave:"sine"},
 subway:{name:"地下鉄運転台",panel:"#30394e",edge:"#7d8fb3",accent:"#bfcbff",frame:"#2c374b",trim:"#95a5c1",layout:"digital",form:"wide",metric:"駆動出力（演出）",horn:[392,523],notch:340,wave:"sine"},
 tram:{name:"路面電車運転台",panel:"#504336",edge:"#9a8565",accent:"#ffe0a0",frame:"#52402f",trim:"#b8a17c",layout:"analog",form:"tram",metric:"駆動出力（演出）",horn:[660,880],notch:300,wave:"sine"}
};
const forms={
 steam:{shell:"M0 0H900V340H0Z M92 35H375V270H92Z M525 35H808V270H525Z",trim:"M92 35H375V270H92Z M525 35H808V270H525Z",detail:"M398 0V340M502 0V340M70 290H830",glass:"M92 35H375V270H92Z M525 35H808V270H525Z",cameraX:0},
 split:{shell:"M0 0H900V340H0Z M39 30H438V280H39Z M462 30H861V280H462Z",trim:"M39 30H438V280H39Z M462 30H861V280H462Z",detail:"M450 15V285M35 303H865",glass:"M39 30H438V280H39Z M462 30H861V280H462Z",cameraX:0},
 wide:{shell:"M0 0H900V340H0Z M40 25H860V280H40Z",trim:"M40 25H860V280H40Z",detail:"M27 298H873M106 28L80 280",glass:"M40 25H860V280H40Z",cameraX:0},
 panorama:{shell:"M0 0H900V340H0Z M62 22Q450 2 838 22L875 268Q450 305 25 268Z",trim:"M62 22Q450 2 838 22L875 268Q450 305 25 268Z",detail:"M35 303Q450 274 865 303",glass:"M62 22Q450 2 838 22L875 268Q450 305 25 268Z",cameraX:0},
 tram:{shell:"M0 0H900V340H0Z M32 28H282V278H32Z M305 28H595V278H305Z M618 28H868V278H618Z",trim:"M32 28H282V278H32Z M305 28H595V278H305Z M618 28H868V278H618Z",detail:"M294 15V290M606 15V290M30 303H870",glass:"M32 28H282V278H32Z M305 28H595V278H305Z M618 28H868V278H618Z",cameraX:0}
};
function themeFor(profile){const id=typeof profile==="string"?profile:profile?.id,key=Object.hasOwn(themes,id)?id:"standard",t=themes[key];return {id:key,...t,shape:{...forms[t.form]},horn:[...t.horn]}}
function viewFor(view,profile){
 const t=themeFor(profile);
 if(view==="open")return {id:"open",label:"前面展望（窓枠なし）",frame:false,transform:"",zoom:1};
 if(view==="wide")return {id:"wide",label:"広角運転台",frame:true,transform:"translate(18 7) scale(.96)",zoom:.96};
 return {id:"seat",label:"運転席",frame:true,transform:"translate(-45 -17) scale(1.1)",zoom:1.1}
}
function gaugeScale(base){const max=clamp(Math.ceil((clamp(base,25,120)+20)/20)*20,60,140),step=max<=80?10:20;return {max,step,ticks:Array.from({length:max/(step/2)+1},(_,i)=>{const value=i*step/2,rad=(-120+value/max*240)*Math.PI/180,major=i%2===0,at=r=>[100+Math.sin(rad)*r,100-Math.cos(rad)*r];return {value,major,outer:at(80),inner:at(major?69:74),label:at(57)}})}}
function needle(speed,max){return -120+clamp(speed,0,max)/max*240}
function instruments(state,profile){const t=themeFor(profile),v=clamp((Number(state?.v)||0)*3.6,0,140),n=clamp(state?.notch,-4,4),limit=clamp(state?.limit,0,140),power=Math.max(0,n)*25,brake=Math.max(0,-n)*25,load=clamp(power*.85+(v>0?v/140*15:0),0,100);return {metric:t.metric,load:Math.round(load),brake:Math.round(brake),ratio:Math.round(limit?v/limit*100:0),mode:n>0?"加速":n<0?"制動":"惰行",speed:Math.round(v),limit}}
function cueFor(kind,profile){
 const t=themeFor(profile),common={arrival:[660,880],door:[480,620],close:[620,480],alert:[330,330],success:[523,659,784]},seq=kind==="horn"?t.horn:kind==="notch"?[t.notch]:kind==="door"&&t.layout==="digital"?[720,920]:kind==="close"&&t.layout==="digital"?[920,720]:common[kind];if(!seq)return null;
 return {seq:[...seq],wave:kind==="horn"?t.wave:kind==="notch"?"triangle":"sine",duration:kind==="horn"?(t.id==="steam"?.42:.27):kind==="notch"?.065:.12,interval:kind==="horn"?.15:.13,gain:kind==="horn"?.14:.09}
}
w.HOKKAIDO_CAB_STYLES={themeFor,viewFor,gaugeScale,needle,instruments,cueFor};
})(window);
