/*
 * Star Gazing — 体験の流れ
 * 入口(海の上の船) → 甲板 → 消灯 → 星が戻る → 名前 → 流星 → 言葉 → その場で返事 → カード → 外へ
 */
(function(){
'use strict';
/* ---------- 事実(ここだけ直せば、空も字幕も変わる) ---------- */
var FACT={
  when:'2026-03-07T12:00:00Z',lat:33.8,lon:138.0,az0:232,       /* 2026-03-07 21:00 日本時間、遠州灘の沖 */
  cap1:['7 March 2026, 9 pm.','One of our last nights at sea.'],
  cap2:['We were her last Ship for World Youth.','By summer, she was gone.'],   /* 出典: 内閣府報告書 / Cruise Industry News 2026-07-03 */
  cap3:['The stars are right where we left them.'],
  coda:['Tonight at nine, find these three stars.','They rise over all twelve of our countries.'],
  codaOff:['The same stars come back every March.','Find these three, and think of us.'],
  card:'The stars above Nippon Maru, 7 March 2026'
};
var K=window.SGSky,clamp=K.clamp,sm=K.sm,D2R=K.D2R,R2D=K.R2D,dirOf=K.dirOf;
var $=function(s){return document.getElementById(s)},Q=new URLSearchParams(location.search);
var N=clamp(Math.round(+Q.get('n')||176),1,260),RM=matchMedia('(prefers-reduced-motion: reduce)').matches||Q.get('rm')==='1';
var Snd=window.SGSound||{};function snd(m){try{if(Snd[m])Snd[m].apply(Snd,[].slice.call(arguments,1))}catch(e){}}
var P=window.SG_PEOPLE(N),W=innerWidth,H=innerHeight,mob=false,short=false;
function lerp(a,b,t){return a+(b-a)*t}
function eo(t){t=clamp(t,0,1);return 1-Math.pow(1-t,3)}
function eio(t){t=clamp(t,0,1);return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2}
function hex(h){var n=parseInt(h.slice(1),16);return[n>>16,n>>8&255,n&255].map(function(v){return Math.pow(v/255,2.2)})}
function store(k,v){try{if(v===undefined)return JSON.parse(localStorage.getItem('sg.'+k));localStorage.setItem('sg.'+k,JSON.stringify(v))}catch(e){return null}}

/* ---------- 届いた手紙(URL の # の後ろ。サーバーには送られない) ---------- */
function b64e(s){var b=new TextEncoder().encode(s),o='';b.forEach(function(c){o+=String.fromCharCode(c)});return btoa(o).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function b64d(s){var b=atob(s.replace(/-/g,'+').replace(/_/g,'/')),u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new TextDecoder().decode(u)}
function clean(s,n){return Array.from(String(s==null?'':s).replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'')).slice(0,n).join('').trim()}
function readLetter(){var m=/#m=([\w-]+)/.exec(location.hash);if(!m||m[1].length>6000)return null;try{var a=JSON.parse(b64d(m[1])),L={to:clean(a[0],40),from:clean(a[1],40),text:clean(a[2],280).replace(/\n{3,}/g,'\n\n')};return L.text&&L.to?L:null}catch(e){return null}}
var LETTER=readLetter();
function letterURL(L){return location.origin+location.pathname+'#m='+b64e(JSON.stringify([L.to,L.from,L.text]))}

/* ---------- 空を用意する ---------- */
var cv=$('sky'),S;
var phone=Math.min(screen.width,screen.height)<520;
try{S=new K.Sky(cv,{when:FACT.when,lat:FACT.lat,lon:FACT.lon,az0:FACT.az0,people:N,faint:phone?22000:46000,planets:[[106.44,22.93,-2.35,.9,'Jupiter']]})}
catch(e){document.body.classList.remove('is-loading');$('nogl').hidden=false;$('gate').hidden=true;document.body.classList.add('plain');if(LETTER){var lt=document.createElement('blockquote');[['small','For '+LETTER.to],['p',LETTER.text],['small',LETTER.from?'— '+LETTER.from:'']].forEach(function(a){var e2=document.createElement(a[0]);e2.textContent=a[1];lt.appendChild(e2)});$('nogl').insertBefore(lt,$('nogl').firstChild)}if(Q.get('debug'))console.error(e);return}
var deckJ=null,shipJ=null;
P.forEach(function(p,i){p.star=S.people[i%S.people.length];p.la=0;p.laT=0;p.lit=0;p.flash=0;p.glow=0});
var wrote=(store('wrote')||[]).filter(function(i){return P[i]}),readN=0;wrote.forEach(function(i){P[i].lit=1});

/* ---------- 画面の大きさと、見上げる角度 ---------- */
var V={},dprMax=2,q=1;
function layout(){
  W=innerWidth;H=innerHeight;var asp=W/H;mob=W<700||(asp<.9);short=H<480;
  V.fov=asp<.8?74:asp<1.25?68:short?54:64;
  V.sky=V.fov/2-(short?11.5:asp<.8?17.5:15.5);        /* 手すりが、いつも画面の足もとに残る */
  V.deck=asp<.8?-6.5:short?-5:-5.5;
  V.gate=asp<.8?9.5:6.5;V.gfov=asp<.8?56:44;
  S.resize(W,H,Math.min(devicePixelRatio||1,dprMax),q);
  S.makeAtlas(P.map(function(p){return p.name}),'500 '+(mob?14.5:15)+'px Nunito,"Zen Maru Gothic",sans-serif',mob?14.5:15);
  setShip();if(HOLD)HOLD.relayout();
}
var ship={D:400,x:0,w:167,h:52,Sl:1,Sn:1,lit:1,texW:1920};
function setShip(){if(!shipJ)return;ship.w=shipJ.metersWide;ship.h=shipJ.metersWide*shipJ.height/shipJ.width;ship.Sl=shipJ.S_lit;ship.Sn=shipJ.S_night;ship.texW=shipJ.tex||1920;
  var hf=2*Math.atan(Math.tan(V.gfov*D2R/2)*W/H),fr=W/H<.8?.90:short?.36:.52;ship.D0=ship.w*.5/Math.tan(hf*fr/2)}

/* ---------- 状態 ---------- */
var st='gate',T=0,last=0,simT=20,adv=0,slow=1,slowTo=1,t0=0;
var cam={yaw:0,pitch:V.gate||8,ty:0,tp:8,fov:56,tf:56},drag=null,roll=0;
var L={sky:.85,lim:5.4,mw:.006,lamps:1,flood:1,str:1,stern:1,fade:0,expo:3.4,dim:0,dimTo:0,hole:null,deck:0,mets:1,da:1,daT:1};
var mets=[],streaks=[],sparks=[],gathers=[],HOLD=null,LET=null,after=[];
function at(sec,fn){after.push([T+sec,fn])}
function dropAfter(){after=[]}

/* ---------- 流星 ---------- */
var RAD=dirOf(-10,80);                                         /* 放射点: ふたご座のあたり、頭の上 */
function cross(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function nrm(a){var l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]}
function pathTo(d){var c=clamp(RAD[0]*d[0]+RAD[1]*d[1]+RAD[2]*d[2],-1,1),t=nrm([d[0]-RAD[0]*c,d[1]-RAD[1]*c,d[2]-RAD[2]*c]);return{t:t,a:Math.acos(c)}}
function onPath(m,a){var c=Math.cos(a),s=Math.sin(a);return[RAD[0]*c+m.t[0]*s,RAD[1]*c+m.t[1]*s,RAD[2]*c+m.t[2]*s]}
var qi=0,flying={};
function nextPerson(){for(var i=0;i<P.length;i++){var k=(qi+i)%P.length;if(!P[k].read&&!flying[k]){qi=k+1;return P[k]}}P.forEach(function(p){p.read=0});return P[qi++%P.length]}
function inView(m){return S.toScr(m)}
/* 言葉を連れた流星。画面の見やすい所を、押せる速さで横切る */
function spawn(o){
  o=o||{};var p=o.p||nextPerson(),tries=0,m=null,yaw=cam.yaw,hf=Math.atan(S.tan*W/H)*R2D;
  while(tries++<14){var ey=yaw+(o.yaw!=null?o.yaw:(Math.random()*2-1)*hf*.70),ep=o.pitch!=null?o.pitch:lerp(9,24,Math.random()),e=dirOf(ey,ep),q=pathTo(e),len=(mob?31:36)*D2R*(o.len||1);
    m={p:p,t:q.t,a0:q.a-len,a1:q.a+9*D2R,a:q.a-len,v:(mob?14.5:17)*D2R*(RM?.72:1),big:o.big||1,born:T,named:1,u:0};
    var ok=true;mets.forEach(function(n){if(n.t[0]*m.t[0]+n.t[1]*m.t[1]+n.t[2]*m.t[2]>Math.cos((mob?17:15)*D2R))ok=false});
    var s=S.toScr(onPath(m,q.a-len*.5));if(!s||s[0]<W*.08||s[0]>W*.92)ok=false;if(ok||o.force)break;m=null}
  if(!m){if(!o.p)qi=p.id;return null}
  m.col=hex(p.tint);flying[p.id]=1;mets.push(m);var s2=S.toScr(onPath(m,m.a0))||[W/2,0];snd('meteor',clamp(s2[0]/W*2-1,-1,1),m.big);return m}
/* 名前のない、速い流星。空が生きていることだけを伝える */
function streak(delay){var hf=Math.atan(S.tan*W/H)*R2D,e=dirOf(cam.yaw+(Math.random()*2-1)*hf*1.1,lerp(6,46,Math.random())),q=pathTo(e),len=(9+Math.random()*17)*D2R;
  streaks.push({t:q.t,a0:q.a-len,a1:q.a,a:q.a-len,v:(44+Math.random()*34)*D2R*(RM?.6:1),at:T+(delay||0),k:.35+Math.random()*.75,end:0})}
function wave(n,span){for(var i=0;i<n;i++)streak(Math.random()*span)}
function drawTail(m,a,al,k,col,w){ /* 頭から尾へ: 白 → 青緑 → 藍。二つの減り方を重ねて、尾が空に残るように */
  var L1=[],n=22,ln=m.tl||(mob?17:20)*D2R*k,s=0;
  for(var i=0;i<=n;i++){var f=i/n,g=f*f*.35+f*.65,aa=a-ln*(1-g);if(aa<m.a0){if(L1.length===0&&i<n)continue;aa=Math.max(aa,m.a0)}var d=onPath(m,aa),p=S.toScr(d);if(!p){L1=[];continue}
    var h=Math.pow(g,2.6),h2=Math.pow(g,9),e=Math.pow(g,1.5)*(.35+.65*sm(0,.12,aa-m.a0));
    L1.push([p[0],p[1],(w||1)*(.6+1.35*h),lerp(.16,col[0]*1.0,h)+h2*1.6,lerp(.42,col[1]*1.02,h)+h2*1.4,lerp(.85,col[2]*.95,h)+h2*1.0,al*e*(.40+1.5*h2)])}
  if(L1.length>1)S.ribbon(L1)}
function stepMets(dt,rdt){
  for(var i=mets.length-1;i>=0;i--){var m=mets[i];m.a+=m.v*dt*(1+.0*m.u);m.u=(m.a-m.a0)/(m.a1-m.a0);
    if(m.u>=1){mets.splice(i,1);delete flying[m.p.id];continue}
    var h=onPath(m,m.a),s=S.toScr(h),f=Math.min(sm(0,.10,m.u),1-sm(.80,1,m.u))*L.mets;if(s&&HOLD&&!HOLD.closing){var hc=HOLD.C,inn=s[0]>hc.x0-60&&s[0]<hc.x1+60&&s[1]>hc.y0-40&&s[1]<hc.y1+Math.max(90,W*.3*(mob?1:0));m.h=(m.h==null?1:m.h)+((inn?.0:1)-(m.h==null?1:m.h))*(1-Math.exp(-rdt*4))}else m.h=m.h==null?1:m.h+(1-m.h)*(1-Math.exp(-rdt*2));f*=m.h;m.f=f;m.s=s;if(!s)continue;
    drawTail(m,m.a,f*1.15*m.big,m.big,m.col,1.15*m.big*(mob?1:1.12));
    var b=m.big;S.point(s[0],s[1],1.25*b,m.col[0]*1.1,m.col[1],m.col[2]*.9,3.6*f*b);S.point(s[0],s[1],4.2*b,m.col[0],m.col[1]*.8,m.col[2]*.55,.13*f*b);
    if(dt>0&&Math.random()<dt*34*f){var p=S.toScr(onPath(m,m.a-Math.random()*.02))||s;spark(p[0],p[1],(Math.random()-.5)*16,6+Math.random()*16,.5+Math.random()*.8,.5+Math.random()*.5,m.col,1.2)}
    if(m.named){var la=sm(.05,.16,m.u)*(1-sm(.84,.97,m.u))*(HOLD?.0:1)*L.mets,fl=s[0]>W-S.labelW(m.p.id)-26;S.label(m.p.id,s[0]+(fl?-13:13),s[1]+1,[1,.965,.90],la,fl)}
  }
  for(i=streaks.length-1;i>=0;i--){var r=streaks[i];if(T<r.at&&!r.on)continue;r.on=1;if(!r.end){r.a+=r.v*dt;if(r.a>=r.a1){r.a=r.a1;r.end=1e-6}}else r.end+=dt;
    var fa=r.end?1-sm(0,.42,r.end):1;if(fa<=0){streaks.splice(i,1);continue}
    var hs=S.toScr(onPath(r,r.a)),C2=HOLD&&!HOLD.closing&&HOLD.C,cut=C2&&hs&&hs[0]>C2.x0-60&&hs[0]<C2.x1+60&&hs[1]>C2.y0-40&&hs[1]<C2.y1+W*.42;r.h=r.h==null?1:r.h;r.h+=((cut?0:1)-r.h)*(1-Math.exp(-rdt*(cut?4:2)));fa*=r.h;   /* 言葉の後ろに止まったものは、薄れて道をあける */
    var fu=(r.a-r.a0)/(r.a1-r.a0);drawTail({t:r.t,a0:r.a0,tl:13*D2R},r.a,r.k*fa*sm(0,.18,fu)*.95,1,[1,.96,.9],.72);
    if(!r.end){var z=hs;if(z)S.point(z[0],z[1],.95,1,.97,.92,2.4*r.h*r.k*sm(0,.2,fu)*(1-sm(.82,1,fu)*.8))}}
}
/* ---------- 光の粒 ---------- */
function spark(x,y,vx,vy,life,size,col,b,g){if(sparks.length>520)sparks.shift();sparks.push({x:x,y:y,vx:vx,vy:vy,t:0,l:life,s:size,c:col,b:b||1,g:g==null?10:g,p:Math.random()*6.28})}
function stepSparks(dt){for(var i=sparks.length-1;i>=0;i--){var p=sparks[i];p.t+=dt;if(p.t>p.l){sparks.splice(i,1);continue}var u=p.t/p.l;p.vx*=1-dt*1.5;p.vy=p.vy*(1-dt*1.5)+p.g*dt;p.x+=(p.vx+Math.sin(p.t*3+p.p)*3)*dt;p.y+=p.vy*dt;
  S.point(p.x,p.y,p.s*(1-.45*u),p.c[0],p.c[1],p.c[2],p.b*sm(0,.08,u)*Math.pow(1-u,1.6)*(1+.4*Math.sin(p.t*13+p.p)))}}
function burst(x,y,n,col,v){for(var i=0;i<n;i++){var a=Math.random()*6.283,k=Math.pow(Math.random(),.6)*v;spark(x,y,Math.cos(a)*k,Math.sin(a)*k,.7+Math.random()*1.3,.5+Math.random()*.9,col,1.6,6)}}

/* ---------- 光で書く ---------- */
function F(o){var b=mob?1:1.16,fam='Nunito,"M PLUS Rounded 1c","Zen Maru Gothic",sans-serif',cj='"Zen Maru Gothic",Nunito,"M PLUS Rounded 1c",sans-serif';
  var nm=short?30:mob?46:68,ms=short?16.5:mob?21:27,n=(o.text||'').length;if(n>170)ms*=.84;else if(n>110)ms*=.92;
  return{nm:'300 '+nm+'px '+fam,nmS:nm,pl:'400 '+(short?12:mob?14:16)+'px '+fam,plS:short?12:mob?14:16,ms:(o.cjk||short?'400 ':'300 ')+ms+'px '+(o.cjk?cj:fam),msS:ms,or:'400 '+(short?12.5:mob?15:17.5)+'px '+cj,orS:short?12.5:mob?15:17.5,mw:Math.min(W-(mob?52:160),mob?360:680)}}
var mc=document.createElement('canvas').getContext('2d');
function wrap(str,font,mw,cj){mc.font=font;var out=[];str.split('\n').forEach(function(par){
  var tk=cj?Array.from(par):par.split(' '),j=cj?'':' ';function fit(w){var o=[],c='';tk.forEach(function(t){while(mc.measureText(t).width>w&&t.length>1){if(c){o.push(c);c=''}var k=t.length;while(k>1&&mc.measureText(t.slice(0,k)).width>w)k--;o.push(t.slice(0,k));t=t.slice(k)}var n=c?c+j+t:t;if(mc.measureText(n).width>w&&c){o.push(c);c=t}else c=n});if(c||!o.length)o.push(c);return o}
  var b=fit(mw);if(b.length>1){var lo=mw*.45,hi=mw;for(var i=0;i<12;i++){var m=(lo+hi)/2;if(fit(m).length>b.length)lo=m;else hi=m}b=fit(hi+1)}out=out.concat(b)});return out}
function isCJ(s){return /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(s)}
/* 行を組み、一行ずつ書かれる時刻を決める */
function compose(o){
  var f=F(o),Ls=[],y=0,t=o.t0||0,pace=o.pace||1;mc.font=f.nm;var nw=mc.measureText(o.name).width,nx=W-(mob?44:160);if(nw>nx){f.nmS*=nx/nw;f.nm='300 '+f.nmS+'px '+f.nm.split('px ')[1]}
  function add(txt,font,fs,lh,gap,col,a,pen,sp){y+=gap;Ls.push({text:txt,font:font,fs:fs,yy:y+lh*.74,col:col,a:a,pen:pen,sp:sp||1});y+=lh}
  if(o.pre)add(o.pre,f.pl,f.plS,f.plS*1.7,0,[.92,.82,.68],.62,false);
  add(o.name,f.nm,f.nmS,f.nmS*1.16,o.pre?2:0,[1,.985,.955],1,true,1);
  if(o.place)add(o.place,f.pl,f.plS,f.plS*1.5,2,o.tint,.66,false);
  wrap(o.text,f.ms,f.mw,o.cjk).forEach(function(l,i){add(l,f.ms,f.msS,f.msS*(o.cjk?1.72:1.52),i?0:(short?10:mob?22:30),[1,.945,.86],1,true,1.35)});
  if(o.orig)wrap(o.orig,f.or,f.mw,isCJ(o.orig)).forEach(function(l,i){add(l,f.or,f.orS,f.orS*1.62,i?0:(short?6:mob?16:20),[.74,.79,.94],.74,false)});
  var top=short?18:mob?H*.115:H*.13,bot=H-(short?84:mob?186:196),h=y;y=Math.max(top,top+(bot-top-h)*(short?.4:.42));
  var path=[],x0=1e9,x1=-1e9;Ls.forEach(function(l){mc.font=l.font;var w=mc.measureText(l.text).width;l.x=W/2-w/2;l.y=y+l.yy;l.ls=0;x0=Math.min(x0,l.x);x1=Math.max(x1,l.x+w);
    if(l.pen){var d=clamp(w/(mob?300:520)/l.sp,.16,1.05)*pace*(l===Ls[o.pre?1:0]?.95:.86);t+=path.length?.10*pace:0;l.t0=t;l.t1=t+d;path.push([l.t0,l.x-2,l.y-l.fs*.32,1],[l.t1,l.x+w+2,l.y-l.fs*.32,0]);t+=d}else{l.t0=t+.05;l.t1=t+.35}});
  return{lines:Ls,path:path,end:t,x0:x0,x1:x1,y0:y,y1:y+h,cx:W/2,cy:y+h/2}}
function penAt(C,tau){var p=C.path;if(tau<=p[0][0])return[p[0][1],p[0][2]];for(var i=0;i<p.length-1;i++){if(tau<p[i+1][0]){var u=(tau-p[i][0])/(p[i+1][0]-p[i][0]||1);if(p[i][3])return[lerp(p[i][1],p[i+1][1],u),p[i][2]+Math.sin(tau*17)*C.lines[0].fs*.05];u=eio(u);return[lerp(p[i][1],p[i+1][1],u),lerp(p[i][2],p[i+1][2],u)-Math.sin(u*3.14159)*18]}}var e=p[p.length-1];return[e[1],e[2]]}

/* 捕まえた言葉を空に留める */
function hold(o){
  var me={o:o,rt:0,from:o.from,closing:0,ui:false,words:0};
  me.relayout=function(){var keep=me.b;me.C=compose({pre:o.pre,name:o.name,place:o.place,tint:o.tint,text:o.text,orig:o.orig,cjk:o.cjk,t0:o.lead,pace:o.pace});me.b=S.makeText(me.C.lines,W,H);if(keep)keep.free()};
  me.relayout();HOLD=me;L.dimTo=1;slowTo=0;snd('scene','held');$('top').classList.add('low');cap(null);
  $('live').textContent=(o.pre?o.pre+' ':'')+o.name+(o.placeTx?', '+o.placeTx:'')+'. '+o.text;
  return me}
/* 旗竿(-17度)が言葉の後ろを横切るなら、書き始めに視線を少しだけ振って外へ逃がす。振る角度は、いちばん小さく済む側 */
function overStaff(C,yaw){var P0=cam.tp*D2R,tv=S.tan,th=S.tan*W/H;for(var a=-4;a<=23;a+=1){var p=a*D2R,q=(-17-yaw)*D2R,z=Math.cos(p)*Math.cos(q)*Math.cos(P0)+Math.sin(p)*Math.sin(P0);if(z<=.05)continue;
  var x=W/2+W/2*Math.cos(p)*Math.sin(q)/z/th,y=H/2-H/2*(Math.sin(p)*Math.cos(P0)-Math.cos(p)*Math.cos(q)*Math.sin(P0))/z/tv;if(x>C.x0-(mob?14:34)&&x<C.x1+(mob?14:34)&&y>C.y0-20&&y<C.y1+20)return true}return false}
function clearStaff(C){var y=cam.ty;if(!overStaff(C,y))return;for(var d=.5;d<=18;d+=.5)for(var k=1;k>=-1;k-=2)if(Math.abs(y+k*d)<66&&!overStaff(C,y+k*d)){cam.ty=y+k*d;cam.slow=.55;return}}
function stepHold(dt){var h=HOLD;if(!h)return;h.rt+=dt;var C=h.C,tau=h.rt,o=h.o,lead=o.lead,pen;if(!h.turned&&!h.closing&&tau>lead*.8){h.turned=1;if(!drag)clearStaff(C)}if(h.closing&&h.turned===1){h.turned=2;cam.slow=null}
  L.hole=[C.cx,C.cy,Math.max((C.x1-C.x0)*.62,W*.30),Math.max((C.y1-C.y0)*.72,90)];
  if(!h.closing){
    if(tau<lead){ /* 捕まえた場所で一拍、強く光ってから、書き出しへ弧を描いて飛ぶ */
      var hd=lead*.36,u=eio((tau-hd)/(lead-hd)),a=h.from,b=[C.path[0][1],C.path[0][2]],mx=(a[0]+b[0])/2+(b[1]-a[1])*.22,my=(a[1]+b[1])/2-Math.abs(b[0]-a[0])*.18-30;
      pen=[(1-u)*(1-u)*a[0]+2*u*(1-u)*mx+u*u*b[0],(1-u)*(1-u)*a[1]+2*u*(1-u)*my+u*u*b[1]];var fl=Math.exp(-tau*5)*1.6+1;S.point(pen[0],pen[1],1.5*fl,1,.93,.78,4.2);S.point(pen[0],pen[1],5.5*fl,1,.72,.40,.17);
      if(u>0&&Math.random()<dt*90)spark(pen[0],pen[1],(Math.random()-.5)*24,(Math.random()-.5)*24,.6+Math.random()*.8,.5+Math.random()*.6,[1,.86,.62],1.5)
    }else if(tau<C.end+.5){pen=penAt(C,tau);var k=1-sm(C.end,C.end+.5,tau);S.point(pen[0],pen[1],1.3,1,.94,.80,3.8*k);S.point(pen[0],pen[1],5,1,.74,.42,.13*k);
      var n=dt*(RM?40:110)*k;while(n>0){if(Math.random()<n)spark(pen[0]+(Math.random()-.5)*5,pen[1]+(Math.random()-.5)*C.lines[0].fs*.35,(Math.random()-.5)*34-10,(Math.random()-.4)*34,.5+Math.random()*1.3,.35+Math.random()*.6,[1,.84,.58],1.3,14);n-=1}
      var w=Math.floor((tau-lead)/.21);if(w>h.words&&tau<C.end){h.words=w;snd('writeWord',w)}}
    if(!h.ui&&tau>Math.min(C.end+.15,lead+3.4)){h.ui=true;if(o.onReady)o.onReady()}
  }else{h.closing+=dt;if(h.closing>1.05&&!h.gone){h.gone=1;h.b.free();if(HOLD===h)HOLD=null}}
}
/* 言葉をほどいて、その人の星へ帰す */
function starScr(p){var s=S.toScr(p.star.w);if(s&&s[0]>-30&&s[0]<W+30&&s[1]>-30&&s[1]<H)return s;var y=p.star.yaw-cam.yaw;return[clamp(W/2+y*W/60,-60,W+60),-40]}
function letGo(quick){var h=HOLD;if(!h||h.closing)return;h.closing=1e-6;act(false);L.dimTo=0;var p=h.o.p;
  if(p){var to=starScr(p),g=S.makeGather(h.b.sample(phone?2600:5200));gathers.push({g:g,k:0,d:quick?1.0:1.5,to:to,col:[1,.84,.58],fin:function(){p.lit=1;p.flash=1;p.la=1;p.laT=T+4;burst(to[0],to[1],18,[1,.85,.6],46);snd('name',p.id)}})}
  slowTo=1;snd('release');snd('scene','stars');$('top').classList.remove('low');st='sky';nextAt=T+1.6;$('live').textContent=''}
function stepGathers(dt){for(var i=gathers.length-1;i>=0;i--){var g=gathers[i];g.k+=dt/g.d;if(g.k>=1){if(g.fin)g.fin();g.g.free();gathers.splice(i,1)}else if(g.k>.45){var u=sm(.45,1,g.k);S.point(g.to[0],g.to[1],.9+1.1*u,1,.88,.66,3.2*u*u);S.point(g.to[0],g.to[1],3+4*u,1,.72,.42,.09*u*u)}}}

/* ---------- 字幕と案内 ---------- */
function cap(lines,o){var c=$('cap');o=o||{};var old=[].slice.call(c.children);old.forEach(function(s){s.classList.remove('on');s.classList.add('out')});
  if(!lines){setTimeout(function(){old.forEach(function(s){s.remove()})},750);return}
  var go=function(){old.forEach(function(s){s.remove()});c.className='cap'+(o.cls?' '+o.cls:'');lines.forEach(function(t,i){var s=document.createElement('span');s.textContent=t;c.appendChild(s);setTimeout(function(){if(s.isConnected)s.classList.add('on')},60+(o.gap||0)*i*1000)})};if(old.length)setTimeout(go,o.now?0:520);else go()}
var toT=0;function toast(s,ms){var t=$('toast');t.textContent=s;t.classList.add('on');clearTimeout(toT);toT=setTimeout(function(){t.classList.remove('on')},ms||4600)}
function act(on){var a=$('act');if(on){a.hidden=false;void a.offsetWidth;a.classList.add('on')}else{a.classList.remove('on');setTimeout(function(){if(!a.classList.contains('on'))a.hidden=true},700)}}

/* ---------- 幕開け ---------- */
var lampOrder=[];
function enter(){if(st!=='gate')return;st='open';snd('scene','sea');snd('start');if(muted)snd('muted',true);$('gate').classList.add('off');setTimeout(function(){$('gate').hidden=true},1100);$('bSkip').hidden=false;t0=T;dropAfter();
  var go=RM?.9:1.5;at(go,toDeck)}
function toDeck(){st='deck';L.deck=1;L.mode='deck';cam.yaw=cam.ty=RM?0:-7;cam.pitch=cam.tp=V.deck;cam.fov=cam.tf=V.fov;if(!RM){cam.ty=0;cam.slow=.55}L.lim=1.7;L.sky=.42;L.mw=0;L.lamps=L.flood=L.str=1;L.fade=0;L.fadeTo=1;L.fadeV=1.25;snd('scene','deck');
  at(.45,function(){cap(FACT.cap1,{gap:.75})});
  at(3.1,function(){cap(null)});
  at(3.2,function(){st='dark';lightsOut()});
  at(5.0,function(){cap(FACT.cap2,{gap:1.45})});
  at(8.1,function(){cap(null)});
  at(8.1,starsRise)}
function lightsOut(){ /* 後ろの灯りから、手前、電飾の順に落ちる。船尾の灯りだけは航海中ずっと消えない */
  [[0,'flood',0],[.42,'lamps',.45],[.80,'lamps',0],[1.10,'str',.5],[1.42,'str',0]].forEach(function(a,i){at(a[0],function(){L[a[1]+'T']=a[2];snd('lampOff',i,[.0,-.5,.4,.2,-.1][i])})});at(1.5,function(){snd('scene','dark')})}
function starsRise(){st='rise';snd('starsRise',5);snd('scene','stars');L.rise=T;cam.slow=null;if(RM){cam.pitch=cam.tp=V.sky}else{cam.tp=V.sky;cam.slow=.42}
  at(.7,function(){cap(FACT.cap3)});at(3.5,function(){cap(null)});
  at(LETTER?4.6:4.0,LETTER?arrive:rollCall)}
/* 点呼: 176 の星に、176 人の名前が一度ずつ灯る */
function rollCall(){st='roll';$('top').classList.add('on');$('top').inert=false;var R=K.rng(9),o=P.map(function(p,i){return{p:p,k:p.star.k+R()*26}}).sort(function(a,b){return a.k-b.k}),span=3.3,k=0;
  o.forEach(function(e,i){var t=Math.pow(i/o.length,.72)*span;at(t,function(){e.p.la=1;e.p.laT=T+(mob?1.5:1.7);e.p.glow=1;if(i%3===0)snd('name',k++)})});
  if(!RM&&W/H<.8){cam.ty=13;cam.slow=.35;at(1.7,function(){cam.ty=-9});at(3.8,function(){cam.ty=0;})}
  at(1.9,function(){wave(mob?5:8,1.6)});
  at(2.9,function(){$('bSkip').hidden=true;st='sky';cam.slow=null;spawn({yaw:mob?-5:-12,pitch:15,force:1});at(.45,function(){if(st==='sky'&&!HOLD)spawn({yaw:mob?9:15,pitch:19,force:1})});nextAt=T+1.6;cap(['Each one carries a message. Catch one.'],{cls:'tip'});tip=1})}
var tip=0,nextAt=1e9,waveAt=1e9,nameAt=0;
function skip(){if(st==='gate'||!$('bSkip')||$('bSkip').hidden)return;dropAfter();cap(null);$('bSkip').hidden=true;L.deck=1;L.mode='deck';L.fade=Math.max(L.fade,.001);L.fadeTo=1;L.fadeV=2;L.lampsT=L.floodT=L.strT=0;L.rise=T-3;cam.fov=cam.tf=V.fov;cam.tp=V.sky;cam.ty=0;cam.slow=null;if(RM)cam.pitch=V.sky;snd('scene','stars');$('top').classList.add('on');$('top').inert=false;
  if(LETTER)at(.8,arrive);else{st='sky';nextAt=T+.6;wave(4,1.4);at(.8,function(){cap(['Each one carries a message. Catch one.'],{cls:'tip'});tip=1})}}

/* ---------- 言葉をひらく ---------- */
function openPerson(p,from,how,m){
  if(HOLD||st==='write'||st==='card')return;st='read';p.read=1;readN++;tip=0;delete flying[p.id];if(m){var i=mets.indexOf(m);if(i>=0)mets.splice(i,1)}
  snd('catchStar',clamp(from[0]/W*2-1,-1,1));burst(from[0],from[1],26,[1,.88,.66],90);if(navigator.vibrate)try{navigator.vibrate(12)}catch(e){}
  hold({p:p,name:p.name,place:p.country,placeTx:p.country,tint:hex(p.tint),text:p.en,orig:p.text,cjk:false,from:from,lead:how==='far'?.8:.95,pace:how==='far'?.8:1,onReady:function(){
    $('bWrite').textContent='Write to '+p.name;$('bLet').textContent='Let it go';act(true)}});
  cur={name:p.name,p:p,quote:p.en}}
/* 届いた手紙: 一つだけ、大きな星がこちらへ落ちてくる */
function arrive(){st='arrive';$('bSkip').hidden=true;$('top').classList.add('on');$('top').inert=false;var m=spawn({p:P[starFor(LETTER.from)],yaw:0,pitch:26,big:1.7,force:1});m.named=0;m.v*=.72;snd('arrive');wave(5,2.2);
  at(2.35,function(){var s=m.s||[W/2,H*.35];var i=mets.indexOf(m);if(i>=0)mets.splice(i,1);delete flying[m.p.id];st='read';snd('catchStar',0);burst(s[0],s[1],44,[1,.88,.66],150);
    hold({p:m.p,pre:'To '+LETTER.to+', from',name:LETTER.from||'A shipmate',tint:[1,.9,.76],text:LETTER.text,cjk:isCJ(LETTER.text),from:s,lead:1.15,pace:1.25,onReady:function(){$('bWrite').textContent='Write back'+(LETTER.from&&LETTER.from.length<17?' to '+LETTER.from:'');$('bLet').textContent='Stay under the stars';act(true)}});
    cur={name:LETTER.from||'you',p:m.p,quote:LETTER.text,back:1}})}
function starFor(n){var k=(n||'').toLowerCase();for(var i=0;i<P.length;i++)if(P[i].name.toLowerCase()===k)return i;var h=0;for(i=0;i<k.length;i++)h=(h*31+k.charCodeAt(i))>>>0;return h%Math.min(P.length,24)}
var cur=null;

/* ---------- その場で書く ---------- */
var tx=$('wTx'),nm=$('wNm'),ghosts=['Do you remember…','I never told you this, but…','I still think about…','How are you, really?','When can we…'],ghI=0,ghT=0,drafts={};
function openWrite(edit){
  if(!cur)return;st='write';act(false);var h=HOLD;if(h&&!h.closing){h.closing=1e-6;h.fadeOnly=1}
  slowTo=.35;L.dimTo=1;snd('scene','write');$('top').classList.add('low');
  $('wTo').textContent='To '+cur.name;$('wQ').textContent='\u201C'+cur.quote.replace(/\s+/g,' ').replace(/\u201C/g,'\u2018').replace(/\u201D/g,'\u2019')+'\u201D';if(!edit)tx.value=drafts[cur.name]||'';nm.value=nm.value||(cur.back?LETTER.to:'')||store('me')||'';
  var w=$('write');w.classList.remove('go');w.hidden=false;void w.offsetWidth;w.classList.add('on');grow();ghost();valid();try{tx.focus({preventScroll:true})}catch(e){}fitVV()}
function closeWrite(){var w=$('write');w.classList.remove('on','kb','kb-s');try{document.activeElement&&document.activeElement.blur()}catch(e){}setTimeout(function(){if(!w.classList.contains('on'))w.hidden=true},720)}
function cancelWrite(){drafts[cur.name]=tx.value;closeWrite();L.dimTo=0;L.hole=null;slowTo=1;snd('release');snd('scene','stars');$('top').classList.remove('low');st='sky';nextAt=T+1.2}
function grow(){tx.style.height='auto';tx.style.height=tx.scrollHeight+'px'}
function valid(){$('wGo').disabled=!clean(tx.value,280)}
function ghost(){clearTimeout(ghT);var g=$('wGh');if(tx.value||st!=='write'){g.classList.remove('on');return}g.textContent=ghosts[ghI++%ghosts.length];g.classList.add('on');ghT=setTimeout(function(){g.classList.remove('on');ghT=setTimeout(ghost,900)},3400)}
var pv='',tyK=0;
tx.addEventListener('input',function(){grow();valid();ghost();var n=tx.value.length-pv.length;pv=tx.value;if(n<=0)return;
  /* 打った文字の場所から、光が一粒ずつ空へのぼる */
  var m=$('wMir'),e=tx.selectionEnd;m.textContent=tx.value.slice(0,e);var r=document.createRange(),tn=m.firstChild;if(!tn)return;r.setStart(tn,Math.max(0,tn.length-1));r.setEnd(tn,tn.length);var b=r.getBoundingClientRect(),x=b.right-3,y=b.top+b.height*.5-tx.scrollTop;
  for(var i=0;i<Math.min(n,6)*2+1;i++)spark(x-Math.random()*9,y+(Math.random()-.5)*16,(Math.random()-.5)*26,-14-Math.random()*40,1.1+Math.random()*1.7,.45+Math.random()*.7,[1,.85,.60],1.7,-16);snd('typed',tyK++)});
nm.addEventListener('input',function(){store('me',clean(nm.value,40))});
nm.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();if(!$('wGo').disabled)make();else tx.focus()}});
$('write').addEventListener('submit',function(e){e.preventDefault();make()});
$('wX').addEventListener('click',cancelWrite);
function fitVV(){var v=window.visualViewport;if(!v)return;var r=document.documentElement;r.style.setProperty('--vh',v.height+'px');r.style.setProperty('--vt',v.offsetTop+'px');var kb=st==='write'&&v.height<innerHeight*.78;$('write').classList.toggle('kb',kb);$('write').classList.toggle('kb-s',kb&&v.height<330);if(st==='write')grow()}
if(window.visualViewport){visualViewport.addEventListener('resize',fitVV);visualViewport.addEventListener('scroll',fitVV)}

/* 書いた言葉が空に並び、一つの光に集まり、カードになる */
function make(){
  var t=clean(tx.value,280).replace(/\n{3,}/g,'\n\n');if(!t||st!=='write')return;LET={to:cur.name,from:clean(nm.value,40),text:t,p:cur.p};drafts[cur.name]=tx.value;
  if(LET.from)store('me',LET.from);st='gather';$('write').classList.add('go');closeWrite();
  var o={pre:'To',name:LET.to,text:LET.text+(LET.from?'\n\u2014 '+LET.from:''),cjk:isCJ(LET.text)},C=compose({pre:o.pre,name:o.name,text:o.text,cjk:o.cjk,tint:[1,1,1],t0:-1.4,pace:.01}),b=S.makeText(C.lines,W,H);
  var me={C:C,b:b,rt:0,o:{},mine:1};MINE=me;L.hole=[C.cx,C.cy,(C.x1-C.x0)*.7+60,(C.y1-C.y0)*.8+40];
  var pic=null;at(.12,function(){pic=drawCard(LET)});
  at(.95,function(){snd('gather');me.out=1e-6;var to=[W/2,short?H*.5:H*.36];gathers.push({g:S.makeGather(b.sample(phone?3600:7000)),k:0,d:1.45,to:to,col:[1,.86,.62],fin:function(){burst(to[0],to[1],60,[1,.88,.66],190);L.flash=1;MINE=null;b.free();var c=$('cPic');c.style.transformOrigin='50% 40%';showCard(pic)}})})}
var MINE=null;

/* ---------- カード: その人の星が見える、あの夜の空の写真に、言葉を置く ---------- */
function drawCard(o){
  var cw=1080,ch=1350,sv={W:S.W,H:S.H,d:S.dpr,q:S.q,v:Object.assign({},S.view)};
  S.resize(cw/2,ch/2,2,1);var fov=70,py=o.p?o.p.star.yaw:0,pa=o.p?o.p.star.alt:36,hf=Math.atan(Math.tan(35*D2R)*.8)*R2D,pitch=clamp(pa-24,14.5,22.5),yaw=clamp(py*.62,-46,46);if(Math.abs(py-yaw)>hf*.72)yaw=py-Math.sign(py)*hf*.6;
  if(yaw>-43&&yaw<9)yaw=py>9-hf*.88?9:-43;                 /* 旗竿(-17度)が、言葉に重ならない向きへ */
  Object.assign(S.view,{yaw:yaw,pitch:pitch,roll:0,fov:fov,swR:0,swP:0});S.setCam();S.begin();
  var sp=o.p?S.toScr(o.p.star.w):null;if(sp){S.point(sp[0],sp[1],1.8,1,.84,.58,4);S.point(sp[0],sp[1],6,1,.7,.4,.14)}
  render({fade:1,dim:0,hole:null,cardMode:1});
  var c=document.createElement('canvas');c.width=cw;c.height=ch;var x=c.getContext('2d');x.drawImage(cv,0,0,cw,ch);
  S.resize(sv.W,sv.H,sv.d,sv.q);Object.assign(S.view,sv.v);S.setCam();
  /* 文字の下だけ、空をほんの少し静かにする */
  var fam='Nunito,"M PLUS Rounded 1c","Zen Maru Gothic",sans-serif',cj=isCJ(o.text),bf=cj?'"Zen Maru Gothic",Nunito,sans-serif':fam,mw=cw-236,fs=50,ls,lh;
  var wt=cj?'400 ':'300 ';for(;fs>=30;fs-=2){ls=wrap(o.text,wt+fs+'px '+bf,mw,cj);lh=fs*(cj?1.74:1.6);if(ls.length*lh<=580)break}
  var nmS=112;mc.font='300 '+nmS+'px '+fam;while(mc.measureText(o.to).width>mw&&nmS>48){nmS-=4;mc.font='300 '+nmS+'px '+fam}
  var h=44+nmS*1.12+46+ls.length*lh+(o.from?86:0),y=Math.max(104,(ch*.80-h)*.46);
  var g=x.createRadialGradient(cw/2,y+h/2,60,cw/2,y+h/2,Math.max(560,h*.8));g.addColorStop(0,'rgba(5,9,18,.50)');g.addColorStop(.6,'rgba(5,9,18,.30)');g.addColorStop(1,'rgba(5,9,18,0)');x.fillStyle=g;x.fillRect(0,0,cw,ch);
  x.textAlign='center';x.textBaseline='alphabetic';
  function put(t,font,yy,col,gl){x.font=font;x.fillStyle=col;x.shadowColor='rgba(255,196,120,'+gl+')';x.shadowBlur=36;x.fillText(t,cw/2,yy);x.shadowColor='rgba(6,10,20,.55)';x.shadowBlur=7;x.fillText(t,cw/2,yy)}
  put('To','400 34px '+fam,y+34,'rgba(255,232,202,.86)',.3);y+=44;put(o.to,'300 '+nmS+'px '+fam,y+nmS*.86,'#fffaf2',.42);y+=nmS*1.12+46;
  ls.forEach(function(l){put(l,wt+fs+'px '+bf,y+fs*.98,'#fff3e2',.30);y+=lh});
  if(o.from){y+=40;put('\u2014 '+o.from,'400 40px '+fam,y+36,'#ffe3bb',.5)}
  x.shadowColor='rgba(6,10,20,.8)';x.shadowBlur=10;x.fillStyle='rgba(255,240,220,.78)';x.font='400 24px '+fam;x.fillText(FACT.card,cw/2,ch-46);
  return c}
var FILE=null,URLb='';
function showCard(c){
  st='card';var d=c.toDataURL('image/jpeg',.93),bin=atob(d.split(',')[1]),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  var b=new Blob([u],{type:'image/jpeg'}),name='star-for-'+(LET.to.normalize('NFD').replace(/[^\w]+/g,'').toLowerCase()||'you')+'.jpg';if(URLb)URL.revokeObjectURL(URLb);URLb=URL.createObjectURL(b);try{FILE=new File([b],name,{type:'image/jpeg'})}catch(e){FILE=null}LET.name=name;LET.kept=0;
  $('cImg').src=URLb;$('cImg').alt='A card to '+LET.to+': '+LET.text;$('cS').textContent='The link opens this sky, and your words appear in it.';
  var can=!!navigator.share&&Q.get('noshare')!=='1';$('cGo').textContent=can?'Send to '+LET.to:'Copy the link for '+LET.to;$('cLink').hidden=!can;$('cN').textContent=can?'Opens your own apps. Nothing is posted here.':'Paste it wherever you two talk. Nothing is posted here.';
  var k=$('card');k.classList.remove('away');k.hidden=false;void k.offsetWidth;k.classList.add('on');setTimeout(function(){try{$('cGo').focus({preventScroll:true})}catch(e){}},900)}
function shareText(){return LET.to+', I wrote you something in the sky above our ship.'}
function send(){var u=letterURL(LET),d={title:'Star Gazing',text:shareText()+'\n'+u};if(!navigator.share||Q.get('noshare')==='1'){copy(u,function(ok){if(ok)leave('Link copied. Now paste it to '+LET.to+'.')});return}
  try{if(FILE&&navigator.canShare&&navigator.canShare({files:[FILE]}))d.files=[FILE]}catch(e){}
  navigator.share(d).then(function(){leave('On its way to '+LET.to+'.')},function(e){if(e&&e.name!=='AbortError'){delete d.files;navigator.share(d).then(function(){leave('On its way to '+LET.to+'.')},function(){})}})}
function copy(t,f){function old(){var a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;opacity:0';document.body.appendChild(a);a.select();var ok=false;try{ok=document.execCommand('copy')}catch(e){}a.remove();f(ok)}
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(function(){f(true)},old);else old()}
/* 送り出す: カードの言葉と星が、粒のままほどけて、相手の星へ流れていく */
function cardDust(max){var im=$('cImg'),b=im.getBoundingClientRect(),w=300,h=375,c=document.createElement('canvas'),x,d,A=[],i,j,k;c.width=w;c.height=h;x=c.getContext('2d',{willReadFrequently:true});
  try{x.drawImage(im,0,0,w,h);d=x.getImageData(0,0,w,h).data}catch(e){return null}
  for(j=0;j<h*.9;j++)for(i=0;i<w;i++){k=(j*w+i)*4;if(d[k]*.5+d[k+1]*.4+d[k+2]*.1>118)A.push([b.left+(i+Math.random())/w*b.width,b.top+(j+Math.random())/h*b.height])}
  for(i=A.length-1;i>0;i--){j=Math.random()*(i+1)|0;k=A[i];A[i]=A[j];A[j]=k}return A.length>40?A.slice(0,max):null}
function leave(msg){var k=$('card');k.classList.add('away');setTimeout(function(){k.classList.remove('on');k.hidden=true;k.classList.remove('away')},1100);snd('send');
  var A=cardDust(phone?3800:7500);mets=[];flying={};streaks=[];
  var p=LET.p;if(p&&wrote.indexOf(p.id)<0){wrote.push(p.id);store('wrote',wrote)}drafts[LET.to]='';tx.value='';pv='';L.dimTo=0;L.hole=null;slowTo=1;st='sky';nextAt=T+9;waveAt=T+22;
  var to=p?starScr(p):[W*.5,-30],land=function(){if(p){p.lit=1;p.flash=1;p.la=1;p.laT=T+5;snd('name',p.id)}burst(to[0],to[1],36,[1,.86,.6],80)};
  if(A)gathers.push({g:S.makeGather(A),k:0,d:2.3,to:to,col:[1,.86,.62],fin:land});else at(1.6,land);at(1.7,function(){toast(msg,4200)});
  $('top').classList.remove('low');at(6.4,coda)}
var codaDone=0;
function closeCard(){var k=$('card');k.classList.remove('on');setTimeout(function(){k.hidden=true},720);L.dimTo=0;L.hole=null;slowTo=1;st='sky';nextAt=T+1.4;snd('release');snd('scene','stars');$('top').classList.remove('low')}
$('cGo').addEventListener('click',send);
$('cLink').addEventListener('click',function(){copy(letterURL(LET),function(ok){$('cN').textContent=ok?'Link copied. Paste it to '+LET.to+'.':'Could not copy. Try Send instead.';LET.kept=1})});
$('cSave').addEventListener('click',function(){var a=document.createElement('a');a.href=URLb;a.download=LET.name;document.body.appendChild(a);a.click();a.remove();$('cN').textContent='Saved. It is yours to send.';LET.kept=1});
$('cEdit').addEventListener('click',function(){var k=$('card');k.classList.remove('on');setTimeout(function(){k.hidden=true},720);tx.value=LET.text;pv=tx.value;openWrite(true)});
$('cX').addEventListener('click',function(){LET.kept?leave('Now send it to '+LET.to+'.'):closeCard()});

/* ---------- 外へ: 今夜、同じ三つ星を ---------- */
var CODA=null;
function coda(){if(codaDone||st!=='sky'||HOLD)return;codaDone=1;st='coda';var d=new Date(),md=(d.getMonth()+1)*100+d.getDate(),on=md>=1120||md<=405;CODA={t:0};cam.ty=2.5;cam.tp=mob?22:V.sky+(short?6:3);cam.slow=.6;if(RM){cam.yaw=cam.ty;cam.pitch=cam.tp}snd('scene','ending');at(1.2,function(){L.daT=0});  /* 甲板が消えて、星だけが残る */
  cap(on?FACT.coda:FACT.codaOff,{cls:'coda',gap:1.8});at(9.6,function(){L.daT=1;cap(null);cam.tp=V.sky;cam.ty=0;st='sky';CODA.end=1e-6;nextAt=T+1.6;snd('scene','stars');at(1.6,function(){cam.slow=null})})}

/* ---------- 名前から探す ---------- */
function openList(){if(HOLD||st==='write'||st==='card'||st==='gate')return;cap(null);var B=$('lB');B.textContent='';var by={};P.forEach(function(p){(by[p.country]=by[p.country]||[]).push(p)});
  Object.keys(by).sort().forEach(function(c){var d=document.createElement('div');d.className='l-c';var h=document.createElement('h3');h.textContent=c;var r=document.createElement('div');by[c].sort(function(a,b){return a.name.localeCompare(b.name)}).forEach(function(p){var b=document.createElement('button');b.type='button';b.textContent=p.name;if(wrote.indexOf(p.id)>=0)b.className='w';b.addEventListener('click',function(){closeList();call(p)});r.appendChild(b)});d.appendChild(h);d.appendChild(r);B.appendChild(d)});
  var l=$('list');l.hidden=false;void l.offsetWidth;l.classList.add('on');slowTo=.25;stBack=st;st='list';try{$('lX').focus({preventScroll:true})}catch(e){}}
var stBack='sky';
function closeList(){var l=$('list');l.classList.remove('on');setTimeout(function(){l.hidden=true},720);slowTo=1;st='sky';nextAt=Math.max(nextAt,T+2)}
/* その人の星へ顔を向けると、星がこたえて落ちてくる */
function call(p){st='turn';var s=p.star;cam.ty=clamp(s.yaw,-60,60);cam.tp=clamp(s.alt-14,V.sky-4,46);cam.slow=1.3;if(RM){cam.yaw=cam.ty;cam.pitch=cam.tp}p.la=1;p.laT=T+3;p.flash=1;cap(null);
  at(RM?.8:1.55,function(){cam.slow=null;st='sky';var q=S.toScr(s.w)||[W/2,H*.3];openPerson(p,q,'far')})}
$('bFind').addEventListener('click',openList);$('lX').addEventListener('click',closeList);

/* ---------- 触る ---------- */
var hover=null;
function pickMet(x,y,touch){var b=null,bd=touch?78:52;mets.forEach(function(m){if(!m.named||!m.s||m.f<.12)return;for(var k=0;k<5;k++){var s=k?S.toScr(onPath(m,m.a-k*2.2*D2R)):m.s;if(!s)continue;var d=Math.hypot(s[0]-x,s[1]-y)+k*3;if(d<bd){bd=d;b=m}}var w=S.labelW(m.p.id);if(x>m.s[0]&&x<m.s[0]+w+22&&Math.abs(y-m.s[1])<24&&bd>10){bd=10;b=m}});return b}
function pickStar(x,y,touch){var b=null,bd=touch?30:20;P.forEach(function(p){if(p.la<.25&&!p.lit&&touch)return;var s=S.toScr(p.star.w);if(!s)return;var d=Math.hypot(s[0]-x,s[1]-y);if(p.la>.3&&x>s[0]&&x<s[0]+S.labelW(p.id)+16&&Math.abs(y-s[1])<16)d=Math.min(d,8);if(d<bd){bd=d;b=p}});return b}
cv.addEventListener('pointerdown',function(e){if(st==='gate')return;drag={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,t:performance.now(),yaw:cam.ty,pitch:cam.tp,mv:0,touch:e.pointerType!=='mouse',m:pickMet(e.clientX,e.clientY,e.pointerType!=='mouse')};try{cv.setPointerCapture(e.pointerId)}catch(x){}});
cv.addEventListener('pointermove',function(e){if(!drag){if(e.pointerType==='mouse'&&(st==='sky')&&!HOLD){var m=pickMet(e.clientX,e.clientY),s=m?null:pickStar(e.clientX,e.clientY);hover=s;cv.style.cursor=m||s?'pointer':'grab';if(s){s.la=Math.max(s.la,.6);s.laT=T+.9}}return}
  var dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;drag.mv=Math.max(drag.mv,Math.hypot(dx,dy));if(drag.mv<9||HOLD||(st!=='sky'&&st!=='roll'))return;cv.style.cursor='grabbing';var k=2*Math.atan(S.tan)*R2D/H;cam.slow=null;
  cam.ty=clamp(drag.yaw-dx*k,-66,66);cam.tp=clamp(drag.pitch+dy*k,V.deck-6,Math.max(52,V.sky));drag.vx=e.clientX-drag.x;drag.x=e.clientX});
function up(e){var d=drag;drag=null;cv.style.cursor='';if(!d||e.type==='pointercancel')return;if(d.mv>=9)return;tap(e.clientX,e.clientY,d.touch,d.m)}
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
function tap(x,y,touch,pm){
  if(HOLD&&st==='read'){var h=HOLD;if(!h.ui){h.rt=Math.max(h.rt,h.C.end);return}letGo();return}
  if(st!=='sky')return;
  var m=pickMet(x,y,touch)||(pm&&mets.indexOf(pm)>=0?pm:null);if(m){openPerson(m.p,m.s.slice(),'caught',m);return}
  var s=pickStar(x,y,touch);if(s){openPerson(s,S.toScr(s.star.w),'star');return}
  burst(x,y,6,[.8,.88,1],22)}
/* 船を押しても乗れる。まだ読み込み中なら、押したことを覚えておき、整いしだい乗せる */
var boardOK=0,want=0;
function board(){if(st!=='gate'||!ready)return;if(boardOK)enter();else if(!want){want=1;$('bGo').classList.add('wait');snd('scene','sea');snd('start');if(muted)snd('muted',true)}}
$('bGo').addEventListener('click',board);cv.addEventListener('click',board);$('bSkip').addEventListener('click',skip);
$('bWrite').addEventListener('click',function(){openWrite()});$('bLet').addEventListener('click',function(){letGo()});
$('bNext').addEventListener('click',function(){if(st==='gate'){enter();skip();return}if(st!=='sky')return;var p=nextPerson();openPerson(p,starScr(p),'star')});
document.addEventListener('keydown',function(e){if(e.key!=='Escape')return;if(st==='write')cancelWrite();else if(st==='card')$('cX').click();else if(st==='list')closeList();else if(HOLD&&HOLD.ui)letGo();else skip()});
var muted=store('mute')===true;function showMute(){$('bSnd').setAttribute('aria-pressed',muted?'false':'true')}showMute();
$('bSnd').addEventListener('click',function(){muted=!muted;store('mute',muted);showMute();snd('muted',muted)});

/* ---------- 一枚ごと ---------- */
function A3(c,k){return[c[0]*k,c[1]*k,c[2]*k]}
var CFG={lamp:.112,flood:.10,str:.17,night:2.6,stern:4.5,spill:.085,ship:.27};
function deckOpt(card){if(!deckJ)return null;var G=deckJ.groups;function c(g,k){var z=G[g];return A3(z.color,z.S*k)}
  var on=card?0:1;return{lamp:c('lamps',CFG.lamp*L.lamps*on),flood:c('flood',CFG.flood*L.flood*on),string:c('string',CFG.str*L.str*on),night:c('night',CFG.night*(card?1.1:(.55+.45*L.sky)*(1-.8*Math.max(L.lamps,L.flood,L.str*.6)))),stern:c('stern',CFG.stern*(card?.13:.62-.34*sm(1.6,6.5,L.lim))),spill:A3([1,.72,.44],CFG.spill*(L.flood*.55+L.lamps*.25+L.str*.2)*on+.004)}}
function render(o){
  var g=L.mode!=='deck',c=o.cardMode;
  S.draw({t:T,seaT:simT,adv:g?0:adv,eye:g?9:15,sky:c?1:L.sky,mw:c?.022:L.mw,lim:c?9:L.lim,starGain:.95,starPx:c?1.15:(mob?.95:1),bloom:.32,bloomTh:.12,exposure:L.expo+(L.flash||0)*1.6,fade:o.fade,vig:c?.55:.75,dim:o.dim,hole:o.hole,
    ship:g?ship:null,shipGain:CFG.ship,deck:g?null:deckOpt(c),deckA:c?1:L.da,texts:o.texts,gathers:o.gathers,grainT:T})}
/* 船尾灯: 航海中は消えない、最後の一つ。消灯のあと、にじんで残る */
function drawStern(){var b=deckJ&&deckJ.sternLight;if(!b)return;var d=Math.hypot(b[0],b[1],b[2]),s=S.toScr([b[0]/d,b[1]/d,b[2]/d],true);if(!s)return;var z=H*.030/d/S.tan,k=L.da*L.da*(1-.55*L.dim)*(1-.82*sm(1.6,6.5,L.lim))*(.97+.03*Math.sin(T*1.7));
  S.point(s[0],s[1],z*.42,1,.88,.70,.95*k);S.point(s[0],s[1],z*1.9,1,.76,.50,.045*k)}
function drawBulbs(){drawStern();if(!deckJ||L.str<.004)return;var B=deckJ.string,n=B.length;for(var i=0;i<n;i++){var b=B[i],d=Math.hypot(b[0],b[1],b[2]),s=S.toScr([b[0]/d,b[1]/d,b[2]/d],true);if(!s||s[0]<-40||s[0]>W+40||s[1]<-40||s[1]>H+40)continue;
    var z=clamp(H*.030/d/S.tan,.55,3.4),k=L.str*(.92+.08*Math.sin(T*2.3+i*1.7));S.point(s[0],s[1],z*.8,1,.72,.40,3.4*k);S.point(s[0],s[1],z*3.2,1,.55,.22,.06*k)}
  var R=[];for(i=0;i<n;i++){b=B[i];d=Math.hypot(b[0],b[1],b[2]);s=S.toScr([b[0]/d,(b[1]+.10)/d,b[2]/d],true);if(s)R.push([s[0],s[1],.8,.5,.36,.2,.07*L.str]);else if(R.length>1){S.ribbon(R);R=[]}else R=[]}if(R.length>1)S.ribbon(R)}
function ease(k,to,v,dt){L[k]+=(to-L[k])*(1-Math.exp(-dt*v))}
var fAvg=16,fN=0,slowN=0,ready=false;
function frame(now){
  requestAnimationFrame(frame);if(S.lost||document.hidden)return;now/=1000;var dt=Math.min(.05,now-last||.016),raw=(now-last)*1000;last=now;T+=dt;
  /* 重い端末では、描く細かさを自動で下げる */
  var i;if(ready&&raw<200){fAvg+=(raw-fAvg)*.05;fN++;var q0=q;if(fN>70&&fAvg>23&&q>.6){if(qUp)qMax=q-.01;q=q>.85?.8:q>.7?.68:.55;fN=0;fAvg=16}else if(fN>480&&fAvg<17.6&&q<1){var qn=q<.6?.68:q<.7?.8:1;if(qn<=qMax){q=qn;qUp=1}fN=0}if(q!==q0)S.resize(W,H,Math.min(devicePixelRatio||1,dprMax),q)}
  if(after.length){after.sort(function(a,b){return a[0]-b[0]});while(after.length&&after[0][0]<=T)after.shift()[1]()}
  slow+=(slowTo-slow)*(1-Math.exp(-dt*(slowTo<slow?7:2.2)));if(slow<.002)slow=0;var sd=dt*slow;simT+=sd;adv+=sd*7.2;
  /* 視線 */
  if(L.mode!=='deck'){ /* 海の上: 船がゆっくり進み、視線がそれを追う */
    var gt=st==='gate'?0:clamp((T-t0)/(RM?.9:1.5),0,1),e=eio(gt*.5)*2;ship.D=(ship.D0||400)*(1-(RM?0:.52)*Math.pow(gt,2.1));ship.x+=dt*(st==='gate'?.95:.4)*(ship.x<120?1:0);var by=Math.atan2(ship.x,ship.D0||400)*R2D;cam.yaw=by*.92-1.2;cam.pitch=V.gate-(RM?0:gt*gt*4.5);cam.fov=V.gfov;L.fade=ready?(st==='gate'?Math.min(1,L.fade+dt*.7):1-sm(.55,1,gt)):0;void e;
    L.lim=5.6;L.sky=.95;L.mw=.0085}
  else{var kv=cam.slow!=null?cam.slow*2.2:(drag?16:5.5);cam.yaw+=(cam.ty-cam.yaw)*(1-Math.exp(-dt*kv));cam.pitch+=(cam.tp-cam.pitch)*(1-Math.exp(-dt*kv));cam.fov+=(cam.tf-cam.fov)*(1-Math.exp(-dt*4));if(L.fadeTo!=null){L.fade=Math.min(L.fadeTo,L.fade+dt*(L.fadeV||1))}}
  ['lamps','flood','str'].forEach(function(k){if(L[k+'T']!=null){ease(k,L[k+'T'],9,dt);if(L[k]<.003)L[k]=0}});
  if(L.rise!=null){var r=T-L.rise;L.lim=lerp(1.2,9.2,Math.pow(clamp(r/4.8,0,1),.82));L.sky=lerp(.42,1,sm(0,4.2,r));L.mw=.022*sm(1.6,6,r)}
  L.mets+=((st==='write'||st==='card'||st==='gather'||st==='coda'?0:1)-L.mets)*(1-Math.exp(-dt*4));L.dim+=(L.dimTo-L.dim)*(1-Math.exp(-dt*3.2));L.flash=(L.flash||0)*Math.exp(-dt*3.4);L.da+=clamp(L.daT-L.da,-dt/3.6,dt/2.4);
  var sw=RM?0:1,v=S.view;v.yaw=cam.yaw;v.pitch=cam.pitch;v.fov=cam.fov;v.swR=sw*(Math.sin(simT*.53)*.85+Math.sin(simT*.31+1.2)*.5)*(L.mode==='deck'?1:.18);v.swP=sw*Math.sin(simT*.41+.7)*.42*(L.mode==='deck'?1:.12);v.roll=0;S.setCam();
  S.begin();if(L.mode==='deck')drawBulbs();
  /* 流れてくる調子 */
  if(st==='sky'&&!HOLD&&L.mode==='deck'){if(T>nextAt&&mets.length<(mob?3:4)){var ok=spawn();nextAt=T+(ok?(mob?1.15:.95)+Math.random()*1.0:.25)}if(waveAt>1e8)waveAt=T+3;if(T>waveAt){wave(mob?5:8,1.5);waveAt=T+5+Math.random()*3.5}
    if(T>nameAt){nameAt=T+.75;var c=P[Math.floor(Math.random()*P.length)],cs=S.toScr(c.star.w);if(cs&&cs[0]>20&&cs[0]<W-20&&cs[1]>70&&cs[1]<H*.72){c.la=Math.max(c.la,.01);c.laT=T+2.8}}}
  stepMets(sd,dt);
  /* 名前 */
  var bx=[];mets.forEach(function(m){if(m.named&&m.s&&m.f>.1)bx.push([m.s[0]-24,m.s[1],S.labelW(m.p.id)+60])});P.forEach(function(p,i){var on=T<p.laT;p.la+=((on?1:0)-p.la)*(1-Math.exp(-dt*(on?7:2.6)));p.glow*=Math.exp(-dt*1.1);p.flash*=Math.exp(-dt*1.4);var k=i*4,w=wrote.indexOf(i)>=0;S.ppl[k]=clamp(255*Math.max(p.la*.55,p.glow,w?.6:0),0,255);S.ppl[k+1]=p.lit?(w?200:110):0;S.ppl[k+2]=255*clamp(p.flash,0,1);
    if(p.la<.02||HOLD||st==='write'||st==='card'||st==='gather')return;var s=S.toScr(p.star.w);if(!s||s[0]<0||s[0]>W||s[1]<56||s[1]>H)return;var lw=S.labelW(i),f=s[0]>W-lw-18,x0=f?s[0]-lw-9:s[0]+9;for(var j=0;j<bx.length;j++){var b=bx[j];if(x0<b[0]+b[2]&&x0+lw>b[0]&&Math.abs(s[1]-b[1])<15){return}}bx.push([x0,s[1],lw]);S.label(i,f?s[0]-9:s[0]+9,s[1]+.5,w?[1,.86,.64]:[.96,.95,.93],p.la*.94*(1-L.dim),f)});S.touchPeople();
  /* 書いた相手どうしを、細い線で結ぶ */
  if(wrote.length>1&&L.mode==='deck'&&L.lim>6){for(i=1;i<wrote.length;i++){var a=S.toScr(P[wrote[i-1]].star.w),b=S.toScr(P[wrote[i]].star.w);if(a&&b)S.ribbon([[a[0],a[1],.9,1,.82,.55,.12*(1-L.dim)],[(a[0]+b[0])/2,(a[1]+b[1])/2,.9,1,.82,.55,.12*(1-L.dim)],[b[0],b[1],.9,1,.82,.55,.12*(1-L.dim)]])}}
  if(CODA){CODA.t+=dt;if(CODA.end)CODA.end+=dt;var ck=sm(.8,2.4,CODA.t)*(CODA.end?1-sm(0,1.4,CODA.end):1),bl=['Alnitak','Alnilam','Mintaka'].map(function(n){return S.named[n]&&S.toScr(S.named[n].w)});bl.forEach(function(s,i){if(!s)return;var k=ck*sm(1+i*.45,2.2+i*.45,CODA.t);S.point(s[0],s[1],1.35,1,.92,.78,2.1*k);S.point(s[0],s[1],4.6,1,.76,.48,.05*k)});if(CODA.end>1.6)CODA=null}
  stepHold(dt);stepGathers(dt);stepSparks(dt);
  var tx2=[];if(HOLD&&!HOLD.gone){tx2.push({b:HOLD.b,tau:HOLD.rt,out:HOLD.closing?clamp(HOLD.closing/(HOLD.fadeOnly?.7:.85),0,1):0})}if(MINE){MINE.rt+=dt;if(MINE.out)MINE.out+=dt;tx2.push({b:MINE.b,tau:MINE.rt,a:sm(0,.35,MINE.rt),out:MINE.out?clamp(MINE.out/.8,0,1):0})}
  render({fade:L.fade,dim:L.dim*.86,hole:L.hole,texts:tx2,gathers:gathers.map(function(g){return{g:g.g,k:g.k,to:g.to,col:g.col}})});
}

/* 他のアプリへ移っている間に、端末が絵の記憶を捨てることがある。戻ったら、同じ空の続きから始める */
var qMax=1,qUp=0;
function comeBack(){if(!S.lost||document.hidden)return;if(st==='write'&&cur)drafts[cur.name]=tx.value;var who=(st==='write'||HOLD)&&cur&&cur.p?cur.p.id:-1;try{sessionStorage.setItem('sg.back',JSON.stringify({at:Date.now(),st:st,who:who,drafts:drafts,sent:st==='card'||codaDone?1:0}))}catch(e){}location.reload()}
document.addEventListener('visibilitychange',function(){setTimeout(comeBack,350)});cv.addEventListener('webglcontextlost',function(){setTimeout(comeBack,900)});
var BACK=null;try{BACK=JSON.parse(sessionStorage.getItem('sg.back'));sessionStorage.removeItem('sg.back');if(!BACK||Date.now()-BACK.at>6e5||BACK.st==='gate')BACK=null}catch(e){}
function resume(){$('gate').classList.add('off');$('gate').hidden=true;t0=T;L.deck=1;L.mode='deck';cam.yaw=cam.ty=0;cam.pitch=cam.tp=V.sky;cam.fov=cam.tf=V.fov;L.lamps=L.flood=L.str=0;L.fade=0;L.fadeTo=1;L.fadeV=.9;L.rise=T-9;L.daT=1;st='sky';nextAt=T+1.2;$('bSkip').hidden=true;$('top').classList.add('on');$('top').inert=false;
  Object.keys(BACK.drafts||{}).forEach(function(k){drafts[k]=BACK.drafts[k]});if(P[BACK.who]){nextAt=T+9;at(.9,function(){call(P[BACK.who])})}else if(BACK.sent)at(1.6,coda);var go=function(){removeEventListener('pointerdown',go,true);snd('start');if(muted)snd('muted',true);snd('scene','stars')};addEventListener('pointerdown',go,true)}

/* ---------- 読み込み ---------- */
function img(u){return new Promise(function(ok,no){var i=new Image();i.decoding='async';i.onload=function(){(i.decode?i.decode():Promise.resolve()).then(function(){ok(i)},function(){ok(i)})};i.onerror=no;i.src=u})}
function json(u){return fetch(u).then(function(r){if(!r.ok)throw 0;return r.json()})}
var big=!phone&&Math.max(screen.width,screen.height)*(devicePixelRatio||1)>1600,fine=big||(devicePixelRatio>=2&&S.maxTex>=8192),v='?v='+(document.documentElement.getAttribute('data-v')||'1');
var fonts=document.fonts?Promise.race([Promise.all(['200 40px Nunito','300 40px Nunito','400 20px Nunito','500 16px Nunito','400 20px "Zen Maru Gothic"'].map(function(f){return document.fonts.load(f,'Aあ')})),new Promise(function(r){setTimeout(r,3500)})]).catch(function(){}):Promise.resolve();
var shipP=Promise.all([json('img/ship.json'+v),img('img/ship-lit-'+(big?3840:1920)+'.webp'+v),img('img/ship-night-1920.webp'+v)]).then(function(a){shipJ=a[0];shipJ.tex=a[1].naturalWidth;S.setImage('shL',a[1],true);S.setImage('shN',a[2],true);S.has.ship=true;setShip()}).catch(function(e){if(Q.get('debug'))console.warn('ship',e)});
var deckP=Promise.all([json('img/deck.json'+v),img('img/deck-a-'+(fine?5120:3072)+'.webp'+v),img('img/deck-b-'+(phone?1536:3072)+'.webp'+v),img('img/deck-c-'+(big?3072:1536)+'.webp'+v)]).then(function(a){deckJ=a[0];S.setImage('dkA',a[1]);S.setImage('dkB',a[2]);S.setImage('dkC',a[3]);S.has.deck=true}).catch(function(e){if(Q.get('debug'))console.warn('deck',e)});
$('nAll').textContent=N;
if(LETTER){$('gK').textContent='For '+LETTER.to;$('gT').textContent=(LETTER.from||'A shipmate')+' wrote to you.';$('gP').textContent='The words are waiting in the stars that were above our ship.';$('gGo').textContent='Come aboard to read them'}
document.body.classList.add('is-loading');
Promise.all([fonts,shipP]).then(function(){layout();ready=true;fN=0;document.body.classList.remove('is-loading');document.body.classList.add('ready');requestAnimationFrame(function(n){last=n/1000;frame(n)})});
Promise.all([fonts,shipP,deckP]).then(function(){boardOK=1;if(BACK&&!LETTER){var w8=setInterval(function(){if(ready){clearInterval(w8);resume()}},30);return}if(want||Q.get('go')==='1')setTimeout(enter,want?30:200)});
var rz=0;addEventListener('resize',function(){if(st==='write'&&Math.abs(innerWidth-W)<2)return;clearTimeout(rz);rz=setTimeout(function(){if(!ready)return;var sky=cam.tp>5;layout();if(L.mode==='deck'){cam.tf=V.fov;cam.tp=sky?V.sky:V.deck}},120)});
addEventListener('hashchange',function(){var n=readLetter();if(n)location.reload()});
if(Q.get('debug')==='1')window.__sg={S:S,L:L,cam:cam,V:V,CFG:CFG,P:P,ship:ship,st:function(){return st},T:function(){return T},mets:function(){return mets},hold:function(){return HOLD},open:function(i,f){openPerson(P[i],f||[W*.6,H*.3],'caught')},skip:skip,enter:enter,coda:coda,call:call,q:function(){return q},fps:function(){return 1000/fAvg},letter:letterURL,draw:drawCard,letGo:letGo,set:function(k,v){L[k]=v}};
})();
