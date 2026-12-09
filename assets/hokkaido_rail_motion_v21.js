window.HOKKAIDO_MOTION_PLUS=(function motionPlus(){
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 function anchor(center,point,w,h,oldZ,newZ){const k=2**(newZ-oldZ);return [(center[0]+point[0]-w/2)*k-point[0]+w/2,(center[1]+point[1]-h/2)*k-point[1]+h/2]}
 function wheel(handler){let sum=0,last=-Infinity,prev=0;return ev=>{ev.preventDefault();const t=ev.timeStamp||performance.now();if(t-prev>220)sum=0;prev=t;sum+=ev.deltaY*(ev.deltaMode===1?16:ev.deltaMode===2?240:1);if(Math.abs(sum)<45||t-last<110)return;const d=sum<0?1:-1;sum=0;last=t;handler(d,ev)}}
 function camera(o){let dx=0,dy=0,last=0,commitAt=0;const layers=o.layers.filter(Boolean);
 function shift(){for(const n of layers){const value="translate("+dx.toFixed(2)+" "+dy.toFixed(2)+")";if(dx||dy){if(n.getAttribute("transform")!==value)n.setAttribute("transform",value)}else if(n.hasAttribute("transform"))n.removeAttribute("transform")}}
 function clear(){dx=dy=last=0;shift()}
 function commit(t){if(!dx&&!dy)return false;const p=o.project(o.center()),c=o.clamp(o.unproject(p[0]-dx,p[1]-dy));clear();commitAt=t;o.set(c);o.draw();return true}
 function track(coord,t){if(!coord||!o.enabled()||o.mode()==="off"){commit(t);return}const p=o.project(coord),c=o.project(o.center()),x=p[0]-c[0],y=p[1]-c[1],dt=last?clamp(t-last,0,80):16;last=t;if(!commitAt)commitAt=t;const dead=(v,r)=>Math.sign(v)*Math.max(0,Math.abs(v)-r),tx=-dead(x,o.width*.14),ty=-dead(y,o.height*.14);if(Math.abs(x)>o.width*.65||Math.abs(y)>o.height*.65){clear();o.set(o.clamp(coord));commitAt=t;o.draw();return}const alpha=1-Math.exp(-dt/230);dx+=(tx-dx)*alpha;dy+=(ty-dy)*alpha;if(Math.hypot(dx,dy)<.3){dx=dy=0}shift();if(Math.max(Math.abs(dx),Math.abs(dy))>64||(t-commitAt>330&&Math.hypot(dx,dy)>7))commit(t)}
 return {track,clear,settle:()=>commit(last)}}
 return {anchor,wheel,camera};
})();
