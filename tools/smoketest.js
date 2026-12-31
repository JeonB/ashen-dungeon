'use strict';
/*
 * 잿빛 던전 — 헤드리스 스모크 테스트
 *
 * index.html 의 <script> 를 추출해 최소 DOM/Canvas 스텁 위에서 실행하고,
 * 네 무기 × 심연 0/3 조합으로 보스까지 전체 런을 수천 프레임 시뮬레이션한다.
 * 매 프레임 P/적/투사체의 좌표·체력이 유한한지, P.hp 가 최대치를 넘지 않는지 검사한다.
 *
 * 사용법:  node tools/smoketest.js [index.html 경로]
 * 종료코드: 이상 0건이면 0, 아니면 1.
 *
 * 주: 게임 내부 함수는 IIFE 블록에 감싸여 있어, 부팅 라인 뒤에 테스트 훅(globalThis.__T)
 *     을 문자열 주입해 구동한다. 부팅 라인이 바뀌면 ANCHOR 를 함께 갱신할 것.
 */
const fs=require('fs');
const path=process.argv[2]||require('path').join(__dirname,'..','index.html');
const html=fs.readFileSync(path,'utf8');
let code=html.match(/<script>([\s\S]*?)<\/script>/)[1];

const ANCHOR='fit();cxText();updAsc();metaBtnText();drawTitle();requestAnimationFrame(loop);';
if(code.indexOf(ANCHOR)<0){console.error('BOOT ANCHOR NOT FOUND — tools/smoketest.js 의 ANCHOR 를 갱신하세요');process.exit(2);}
code=code.replace(ANCHOR, ANCHOR+`
globalThis.__T={
 startRun,update,loop,special,dodge,hit,addE,pickRelic,enterDoor,makeDoors,openReward,openAltar,openShop,buyMeta,saveCx,
 E:()=>E,P:()=>P,ST:()=>st,CH:()=>choices,RK:()=>roomKind,DO:()=>doors,HZ:()=>HZ,CL:()=>CL,PB:()=>PB,EB:()=>EB,
 RELICS:()=>RELICS,weapon:()=>weapon,codex:()=>codex,kills:()=>kills,gold:()=>gold,
 setAsc:v=>{selAsc=v},
 resolveChoice:i=>{if(choices){const it=choices[i%choices.length];const ok=it&&it.act?it.act():true;if(ok===false)return false;choices=null;showOv(null);st='play';makeDoors();return true}}
};`);

// ---------- 호스트 스텁 ----------
let CLK=0;
function makeCtx(){
 const t={imageSmoothingEnabled:false,fillStyle:'#000',strokeStyle:'#000',globalAlpha:1,lineWidth:1,font:'',
  textAlign:'',textBaseline:'',lineJoin:'',lineCap:'',globalCompositeOperation:'',shadowBlur:0,shadowColor:'',filter:''};
 const grad={addColorStop(){}};
 return new Proxy(t,{get(o,k){
   if(k in o)return o[k];
   if(k==='measureText')return()=>({width:0});
   if(k==='createLinearGradient'||k==='createRadialGradient'||k==='createPattern')return()=>grad;
   if(k==='getImageData'||k==='createImageData')return(a,b,w,h)=>({data:new Uint8ClampedArray(Math.max(4,((w|0)||1)*((h|0)||1)*4)),width:(w|0)||1,height:(h|0)||1});
   return()=>{};
 },set(o,k,v){o[k]=v;return true}});
}
function makeStyle(){return new Proxy({},{get(o,k){return k==='setProperty'?(()=>{}):(k==='getPropertyValue'?(()=>''):(o[k]||''))},set(o,k,v){o[k]=v;return true}});}
function makeEl(tag){
 return {tagName:(tag||'div').toUpperCase(),_ctx:null,width:0,height:0,textContent:'',innerHTML:'',value:'',
  offsetWidth:0,offsetHeight:0,dataset:{},style:makeStyle(),
  classList:{_s:new Set(),add(c){this._s.add(c)},remove(c){this._s.delete(c)},
   toggle(c,f){if(f===true)this._s.add(c);else if(f===false)this._s.delete(c);else this._s.has(c)?this._s.delete(c):this._s.add(c);return this._s.has(c)},
   contains(c){return this._s.has(c)}},
  getContext(){return this._ctx||(this._ctx=makeCtx())},toDataURL(){return 'data:,'},
  appendChild(x){return x},removeChild(x){return x},append(){},prepend(){},
  addEventListener(){},removeEventListener(){},dispatchEvent(){return true},
  closest(){return null},querySelector(){return null},querySelectorAll(){return []},
  setPointerCapture(){},releasePointerCapture(){},
  getBoundingClientRect(){return{left:0,top:0,width:0,height:0,right:0,bottom:0}},
  focus(){},blur(){},remove(){},setAttribute(){},getAttribute(){return null},cloneNode(){return makeEl(tag)}};
}
const els={};
const document={
 getElementById(id){return els[id]||(els[id]=makeEl('div'))},
 createElement(t){return makeEl(t)},createElementNS(ns,t){return makeEl(t)},
 querySelector(){return null},querySelectorAll(){return []},
 addEventListener(){},removeEventListener(){},hidden:false,visibilityState:'visible',
 body:makeEl('body'),documentElement:makeEl('html'),
 fonts:{ready:Promise.resolve(),load:()=>Promise.resolve(),add(){},check:()=>true}
};
const _ls={};
const localStorage={getItem(k){return k in _ls?_ls[k]:null},setItem(k,v){_ls[k]=String(v)},removeItem(k){delete _ls[k]},clear(){for(const k in _ls)delete _ls[k]}};
let rafCb=null;
const G={document,localStorage,performance:{now:()=>CLK},
 requestAnimationFrame:cb=>{rafCb=cb;return 1},cancelAnimationFrame:()=>{},
 innerWidth:412,innerHeight:915,devicePixelRatio:2,addEventListener(){},removeEventListener(){},
 matchMedia:()=>({matches:false,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){}}),
 Image:function(){return makeEl('img')},getComputedStyle:()=>makeStyle()};
for(const k in G){try{globalThis[k]=G[k];}catch(_){try{Object.defineProperty(globalThis,k,{value:G[k],configurable:true,writable:true});}catch(__){}}}
try{Object.defineProperty(globalThis,'navigator',{value:{userAgent:'node',maxTouchPoints:1,vibrate(){}},configurable:true});}catch(_){}
globalThis.window=globalThis;

// ---------- 게임 로드 ----------
let errors=[];
process.on('uncaughtException',e=>{errors.push('UNCAUGHT: '+(e&&e.stack||e));});
try{ (0,eval)(code); }catch(e){ console.error('LOAD FAIL:\n',e.stack||e); process.exit(1); }
const T=globalThis.__T;
if(!T){console.error('HOOK MISSING');process.exit(1);}

// ---------- 드라이버 ----------
function frame(){ CLK+=16; if(rafCb) rafCb(CLK); }
function sane(tag){
 const P=T.P();
 if(P){
  for(const [k,v] of Object.entries(P)) if(typeof v==='number'&&!Number.isFinite(v)) errors.push(`${tag}: P.${k}=${v}`);
  if(P.hp>P.mh+0.001) errors.push(`${tag}: P.hp(${P.hp})>P.mh(${P.mh})`);
 }
 for(const e of T.E()) if(!Number.isFinite(e.x)||!Number.isFinite(e.y)||!Number.isFinite(e.hp)) errors.push(`${tag}: ${e.t} non-finite`);
 for(const b of T.PB()) if(!Number.isFinite(b.x)||!Number.isFinite(b.y)) errors.push(`${tag}: PB non-finite`);
}
function runOne(weapon,asc,label){
 T.setAsc(asc); T.startRun(weapon);
 let step=0,rooms=0,picks=0,specials=0,maxE=0,bossSeen=false;
 for(step=0; step<20000; step++){
  const st=T.ST();
  if(st==='play'){
   const E=T.E(); if(E.length>maxE)maxE=E.length; if(E.some(e=>e.t==='boss'))bossSeen=true;
   for(let f=0;f<3;f++) frame();
   if(step%17===0){T.special();specials++;}
   if(step%23===0)T.dodge(Math.random()*2-1,-1);
   for(const e of T.E()) T.hit(e,99999);
   frame(); sane(label+' play');
  } else if(st==='reward'){
   picks++;
   if(T.CH()) T.resolveChoice((Math.random()*4)|0);
   else { const w=T.weapon(); const pool=T.RELICS().filter(r=>!r.w||r.w===w); T.pickRelic(pool[(Math.random()*pool.length)|0].id); }
   const ds=T.DO(); if(ds&&ds.length){ T.enterDoor(ds[(Math.random()*ds.length)|0]); rooms++; }
   sane(label+' reward');
  } else if(st==='end'){ break; } else { frame(); }
  if(picks>300){errors.push(label+': runaway');break;}
 }
 return {label,steps:step,rooms,picks,specials,maxE,bossSeen,end:T.ST(),kills:T.kills()};
}

const results=[];
for(const w of ['dag','gun','great','wand','spear','bow']) for(const asc of [0,3]){
 const cx=T.codex(); cx.ascMax=Math.max(cx.ascMax||0,5);
 results.push(runOne(w,asc,`${w}@asc${asc}`));
}
const cx=T.codex(); cx.ash=99999;
for(const m of ['vit','pow','gold','spd','luck']) for(let i=0;i<20;i++) T.buyMeta(m);
results.push({label:'meta',ash:cx.ash,meta:JSON.stringify(cx.meta)});
results.push(runOne('dag',0,'dag+fullmeta'));

console.log('=== RESULTS ===');
for(const r of results) console.log(JSON.stringify(r));
const uniq=[...new Set(errors)];
console.log('=== ERRORS ('+errors.length+', unique '+uniq.length+') ===');
for(const e of uniq.slice(0,80)) console.log(e);
console.log(errors.length? `FAIL ${errors.length} issues`:'ALL CLEAN ✓');
process.exit(errors.length?1:0);
