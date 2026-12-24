/*
 * Star Gazing — 体験の流れ
 * 入口(海の上の船) → 甲板 → 消灯 → 星が戻る → 名前 → 国を選ぶ → 一人を選ぶ(または流星をつかむ) → 言葉 → カードに直接書く → 外へ
 */
(function(){
'use strict';
/* ---------- 事実(ここだけ直せば、空も字幕も変わる) ---------- */
var FACT={
  when:'2026-03-07T12:00:00Z',lat:33.8,lon:138.0,az0:232,       /* 2026-03-07 21:00 日本時間、遠州灘の沖 */
  cap1:['7 March 2026, 9 pm.'],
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
var P=window.SG_PEOPLE(N);N=P.length;   /* 名簿は最低でも国ごとに一人 */
var W=innerWidth,H=innerHeight,mob=false,short=false;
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

/* ---------- 国の星座 ----------
   実在の星を、国ごとに近いものどうしで束ね、最も短い線で結ぶ。空は本物のまま、星座だけが私たちのもの。
   日本は人数が多いので右手の空にひとまとまり、ほかの 11 か国は正面から左に並ぶ */
var FIGS=[],FIG={},FAR=+Q.get('far')||.45;
function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
/* 縦の画面(スマホ)では、12 か国が一度に見えるように、縦長の範囲の星から選ぶ。どの星も本物なのは同じ。
   u,v は、見上げた時の画面での位置(画面の高さの半分を tan37° とした座標)。どのスマホでも同じ人が同じ星になるよう、画面の大きさでは変えない */
var phone=Math.min(screen.width,screen.height)<520,TALL=Q.get('tall')?Q.get('tall')==='1':phone||innerWidth/innerHeight<.9,TU=.46,TV=.7536;
function tallXY(s){var c=Math.cos(19.5*D2R),n=Math.sin(19.5*D2R),z=s.w[1]*n-s.w[2]*c;if(z<.05)return false;s.u=s.w[0]/z/TV;s.v=(s.w[1]*c+s.w[2]*n)/z/TV;return Math.abs(s.u)<TU&&s.v<.84&&s.v>-.29}
/* ---------- 縦の画面の場面 ----------
   スマホに 12 か国を一度に並べると、どれも小さくて窮屈になる。だから一度に一つの星座だけを、画面いっぱいに出す。
   日本は人数が多いので、近い星どうし十人ほどの星座に分ける。並びは、左から右、上から下。払った向きの、となりの星座へ移る */
var SC=[],scn=null;
function mst(L){var E=[],inn=[L[0]],out=L.slice(1);while(out.length){var b=-2,bi=0,bj=0;for(var i=0;i<inn.length;i++)for(var j=0;j<out.length;j++){var d=dot(inn[i].w,out[j].w);if(d>b){b=d;bi=i;bj=j}}E.push({a:inn[bi],b:out[bj],t:1e9});inn.push(out.splice(bj,1)[0])}return E}
function parts(L,n){function box(A,k){var q=A.map(function(s){return s[k]});return Math.max.apply(0,q)-Math.min.apply(0,q)+.05}if(n<2)return{c:Math.pow(Math.log(box(L,'u')/box(L,'v')/1.1),2),o:[L]};
  var k=n>>1,m=Math.round(L.length*k/n),best=null;['u','v'].forEach(function(ax){var q=L.slice().sort(function(a,b){return a[ax]-b[ax]}),A=parts(q.slice(0,m),k),B=parts(q.slice(m),n-k);if(!best||A.c+B.c<best.c)best={c:A.c+B.c,o:A.o.concat(B.o)}});return best}
function makeScenes(){FIGS.forEach(function(f){var G=f.S.length>14?parts(f.S,Math.round(f.S.length/10)).o:[f.S];if(G.length>1)f.E=[];G.forEach(function(L){var c={f:f,cc:f.cc,S:L,E:G.length>1?mst(L):f.E,u:0,v:0,up:0};if(G.length>1)f.E=f.E.concat(c.E);L.forEach(function(s){s.sc=c;c.u+=s.u/L.length;c.v+=s.v/L.length});SC.push(c)})});
  SC.sort(function(a,b){return b.v-a.v});var o=[];while(SC.length)o=o.concat(SC.splice(0,4).sort(function(a,b){return a.u-b.u}));SC=o;var ct={};SC.forEach(function(c,i){c.i=i;c.n=ct[c.cc]=(ct[c.cc]||0)+1});SC.forEach(function(c){c.of=ct[c.cc]})}
function assign(stars){
  var by={},R=K.rng(37);P.forEach(function(p){(by[p.cc]=by[p.cc]||[]).push(p)});
  function give(L,cc){var c=[0,0,0];L.forEach(function(s){c[0]+=s.w[0];c[1]+=s.w[1];c[2]+=s.w[2]});L.sort(function(a,b){return dot(b.w,c)-dot(a.w,c)});L.forEach(function(s,i){s.p=by[cc][i].id;s.k=Math.hypot(s.yaw*.9,(s.alt-34)*1.1)});
    var f={cc:cc,name:by[cc][0].country,tint:by[cc][0].tint,S:L,E:[],em:0,se:.5,cm:0,t:1e9};FIGS.push(f);FIG[cc]=f}
  function split(L,g){if(g.length===1){give(L,g[0]);return}var n=0,k=0,h=L.length/2;while(k<g.length-1&&(k===0||Math.abs(n+by[g[k]].length-h)<=Math.abs(n-h))){n+=by[g[k]].length;k++}
    var y=L.map(function(s){return s.yaw}),a=L.map(function(s){return s.alt}),wy=(Math.max.apply(0,y)-Math.min.apply(0,y))*.8,wa=Math.max.apply(0,a)-Math.min.apply(0,a),ax=wy>wa*1.02?'yaw':'alt';
    L.sort(function(p,q){return p[ax]-q[ax]});split(L.slice(0,n),g.slice(0,k));split(L.slice(n),g.slice(k))}
  /* 縦の画面用: 切り方をいくつか試し、どの国も細長くならない分け方を選ぶ。名前の長い国ほど、横に広い場所へ */
  function cut(L,g){if(g.length===1){var x=L.map(function(s){return s.u}),y=L.map(function(s){return s.v}),w=Math.max.apply(0,x)-Math.min.apply(0,x)+.07,h=Math.max.apply(0,y)-Math.min.apply(0,y)+.07;return{c:Math.pow(Math.log(w/h/1.3),2),o:[{L:L,n:g[0],w:w}]}}
    var best=null,m=g.length/2;[Math.floor(m),Math.ceil(m)].forEach(function(k,i){if(i&&k===Math.floor(m))return;var n=g.slice(0,k).reduce(function(a,b){return a+b},0);['u','v'].forEach(function(ax){var Q=L.slice().sort(function(p,q){return p[ax]-q[ax]}),A=cut(Q.slice(0,n),g.slice(0,k)),B=cut(Q.slice(n),g.slice(k));if(!best||A.c+B.c<best.c)best={c:A.c+B.c,o:A.o.concat(B.o)}})});return best}
  var ot=['cl','mz','pw','cm','ca','mn','es','nz','do','gr','jm'].filter(function(c){return by[c]});stars.sort(function(a,b){return a.yaw-b.yaw});
  var nj=by.jp?by.jp.length:0,no=stars.length-nj;
  if(TALL&&nj&&ot.length){ /* 日本は右下に、画面と同じ縦長の形で。近づいた時に、ちょうど画面いっぱいになる。残りの国は、その左と上に並ぶ */
    var jq=function(s){return Math.max((TU-s.u)/.72,s.v+.29)};stars.sort(function(a,b){return jq(a)-jq(b)});var J=stars.slice(0,nj),O=stars.slice(nj),jt=jq(J[nj-1])-.29,lo=O.filter(function(s){return s.v<jt}).length,c=0,k=0,G=ot.map(function(x){return by[x].length}).sort(function(a,b){return a-b}),best=null;var ok=function(s){return s.v<jt?s.v:jt+(s.u+TU)*.7+(s.v-jt)};O.sort(function(a,b){return ok(a)-ok(b)});
    for(k=1;k<G.length;k++){c+=G[k-1];if(Math.abs(c-lo)>12)continue;var A=cut(O.slice(0,c),G.slice(0,k)),B=cut(O.slice(c),G.slice(k)),z=A.c+B.c+Math.pow((c-lo)/9,2)*.6;if(!best||z<best.z)best={z:z,o:A.o.concat(B.o)}}if(!best)best=cut(O,G);
    var left=ot.slice();best.o.sort(function(a,b){return b.w-a.w}).forEach(function(q){var i=-1;left.forEach(function(x,j){if(by[x].length===q.n&&(i<0||by[x][0].country.length>by[left[i]][0].country.length))i=j});give(q.L,left.splice(i,1)[0])});give(J,'jp')}
  else{if(ot.length)split(stars.slice(0,no),ot);if(nj)give(stars.slice(no),'jp')}
  FIGS.forEach(function(f){var L=f.S,inn=[L[0]],out=L.slice(1);while(out.length){var b=-2,bi=0,bj=0;for(var i=0;i<inn.length;i++)for(var j=0;j<out.length;j++){var d=dot(inn[i].w,out[j].w);if(d>b){b=d;bi=i;bj=j}}f.E.push({a:inn[bi],b:out[bj],t:1e9});inn.push(out.splice(bj,1)[0])}
    /* 人数の多い国は、引いた眺めでは近い星どうしだけを結ぶ。線より人が目に入るように。近づけば全部つながる */
    if(L.length>24)f.E.slice().sort(function(p,q){return dot(p.a.w,p.b.w)-dot(q.a.w,q.b.w)}).slice(0,Math.round(f.E.length*FAR)).forEach(function(e){e.far=1})});
  if(TALL)makeScenes();
  /* 名前を置く側: 右・左・下・上のうち、その星から出る線と重ならない順 */
  FIGS.forEach(function(f){f.S.forEach(function(s){var c=Math.cos(s.alt*D2R),d=[[1,0],[-1,0],[0,-1],[0,1]].map(function(v,i){var m=i*.12;f.E.forEach(function(e){var o=e.a===s?e.b:e.b===s?e.a:null;if(!o)return;var x=(o.yaw-s.yaw)*c,y=o.alt-s.alt,l=Math.hypot(x,y)||1,k=(x*v[0]+y*v[1])/l;m+=i<2?Math.max(0,k-.55)*4:Math.max(0,k-.1)*2.2});return[m,i]}).sort(function(a,b){return a[0]-b[0]});P[s.p].ord=d.map(function(q){return q[1]});P[s.p].pos=P[s.p].ord[0]})});}
/* 国の名前を置く所: 星にも線にも重ならない、その星座のそばのいちばん広い隙間。画面の大きさで文字の幅(度)が変わるので、そのつど探す */
function placeNames(){var dg=V.fov/H,hh=8.5*dg,base=[13,14.5,16,17.5,19].map(function(a){return[-17,a,-1.6]});S.people.forEach(function(s){base.push([s.yaw,s.alt,.9])});['Alnitak','Alnilam','Mintaka'].forEach(function(n){var w=S.named[n]&&S.named[n].w;if(w)base.push([Math.atan2(w[0],-w[2])*R2D,Math.asin(w[1])*R2D])});
  FIGS.forEach(function(f,fi){f.ly=null;var L=f.S,y0=1e9,y1=-1e9,a0=1e9,a1=-1e9,my=0,ma=0,best=-1e9,n=L.length;L.forEach(function(s){y0=Math.min(y0,s.yaw);y1=Math.max(y1,s.yaw);a0=Math.min(a0,s.alt);a1=Math.max(a1,s.alt);my+=s.yaw/n;ma+=s.alt/n});
    var pts=base.slice();L.forEach(function(s){pts.push([s.yaw,s.alt])});f.E.forEach(function(e){for(var t=.1;t<.95;t+=.1)pts.push([lerp(e.a.yaw,e.b.yaw,t),lerp(e.a.alt,e.b.alt,t)])});var hw=S.labelW(N+fi)*.5*dg,Q=pts.filter(function(q){return q[0]>y0-40&&q[0]<y1+40}),far=1.5+10*dg,near=TALL?.36:.07;
    for(var y=y0-hw-2;y<=y1+hw+2;y+=TALL?.6:.9)for(var a=Math.max(TALL?9:14.5,a0-4);a<=Math.min(TALL?V.sky+Math.atan((1-150/H)*Math.tan(V.fov*D2R/2))*R2D:44,a1+4);a+=TALL?.5:.8){var ca=Math.cos(a*D2R),v0=-near*Math.hypot((y-my)*ca,a-ma);if(far+v0<=best)continue;var m=far;for(var h=-1;h<=1;h+=.5)if(areaId(y+h*hw/ca,a)!==fi)m-=TALL?1.8:1.1;
      for(var i=0;i<Q.length&&m+v0>best;i++){var dx=Math.max(0,Math.abs((Q[i][0]-y)*ca)-hw),dy=Math.max(0,Math.abs(Q[i][1]-a)-hh);m=Math.min(m,Math.hypot(dx,dy)+(Q[i][2]||0))}   /* ほかの国の星は小さいので、少しだけ近くてもよい */
      if(m<.3)m-=1;if(m+v0>best){best=m+v0;f.ly=y;f.lt=a}}
    for(var k=-1;k<=1;k+=.5)base.push([f.ly+k*hw*(TALL?1.15:1)/Math.cos(f.lt*D2R),f.lt,TALL?-1.3:-.4]);
    f.y0=y0;f.y1=y1;f.lab=dirOf(f.ly,f.lt);f.my=my;f.ma=ma})}

/* ---------- 国のエリア ----------
   空のどの場所が、どの国か。いちばん近い星の国のものとし、となりとの境目と、星から離れた所は薄くする。
   色の広がり(sky.js へ送る絵)と、押した所がどの国かの判定に、同じ地図を使う */
var REST=+Q.get('rest')||.30,AR=TALL?{w:152,h:116,y0:-46,y1:46,a0:0,a1:64,g:8}:{w:240,h:80,y0:-76,y1:84,a0:3,a1:59,g:21};
function buildArea(){var n=AR.w*AR.h,i=0,F=FIGS.length,D=new Float32Array(F);AR.id=new Uint8Array(n);AR.k=new Float32Array(n);AR.px=new Uint8Array(n*4);var pts=[];
  FIGS.forEach(function(f,fi){f.S.forEach(function(s){pts.push([s.yaw,s.alt,fi,1])});f.E.forEach(function(e){pts.push([(e.a.yaw+e.b.yaw)/2,(e.a.alt+e.b.alt)/2,fi,.6])})});
  for(var r=0;r<AR.h;r++){var a=AR.a0+(r+.5)/AR.h*(AR.a1-AR.a0),ca=Math.cos(a*D2R);for(var c=0;c<AR.w;c++,i++){var y=AR.y0+(c+.5)/AR.w*(AR.y1-AR.y0),sum=1e-6,b=0,id=0;D.fill(0);
    for(var j=0;j<pts.length;j++){var q=pts[j],dx=(q[0]-y)*ca,dy=q[1]-a,d=dx*dx+dy*dy;if(d<AR.g*9){var g=q[3]*Math.exp(-d/AR.g);D[q[2]]+=g;sum+=g}}
    for(j=0;j<F;j++)if(D[j]>b){b=D[j];id=j}AR.id[i]=id;AR.k[i]=sm(.46,.98,b/sum)*(1-Math.exp(-b*1.5))}}}   /* 雲のように、中ほどが濃く、となりとの境で消える */
function areaId(y,a){var c=Math.floor((y-AR.y0)/(AR.y1-AR.y0)*AR.w),r=Math.floor((a-AR.a0)/(AR.a1-AR.a0)*AR.h);return c<0||r<0||c>=AR.w||r>=AR.h?-1:AR.id[r*AR.w+c]}
function areaAt(x,y){var d=S.toDir(x,y),c=Math.floor((Math.atan2(d[0],-d[2])*R2D-AR.y0)/(AR.y1-AR.y0)*AR.w),r=Math.floor((Math.asin(clamp(d[1],-1,1))*R2D-AR.a0)/(AR.a1-AR.a0)*AR.h);
  if(c<0||r<0||c>=AR.w||r>=AR.h||d[1]<.03)return null;var f=FIGS[AR.id[r*AR.w+c]],ca=Math.cos(Math.asin(d[1]));return f.S.some(function(s){return dot(s.w,d)>(TALL?.992:.978)})?f:null}   /* 星から 12 度(縦の画面では 7 度)以内 */
/* 全体の空では、どの国の色もうすく見えていて、ともった国だけが明るい */
function stepArea(dt){if(TALL)return;var ch=!AR.sent,g=[];FIGS.forEach(function(f){var to=focus?(f.cc===focus?.30:0):f===lit&&T>f.t-.8?(CO.k==='c'?.80+.20*Math.sin(T*3):1)*(f.S.length>24?.62:1):hovF===f?.8:REST*(f.S.length>24?.8:1);f.ag=f.ag||0;f.ag+=(to-f.ag)*(1-Math.exp(-dt*(f===hovF||f===lit?4.5:2.6)));if(Math.abs(f.ag-(f.agS==null?-1:f.agS))>.006)ch=true;g.push([Math.sqrt(f.col[0]*f.ag)*255,Math.sqrt(f.col[1]*f.ag)*255,Math.sqrt(f.col[2]*f.ag)*255])});
  if(!ch||L.pp<.01)return;AR.sent=1;FIGS.forEach(function(f){f.agS=f.ag});var X=AR.px,n=AR.w*AR.h;for(var i=0,j=0;i<n;i++,j+=4){var c=g[AR.id[i]],k=Math.sqrt(AR.k[i]);X[j]=c[0]*k;X[j+1]=c[1]*k;X[j+2]=c[2]*k}S.setArea(AR.w,AR.h,[AR.y0,AR.y1,AR.a0,AR.a1],X)}

/* ---------- 空を用意する ---------- */
var cv=$('sky'),S;
try{S=new K.Sky(cv,{when:FACT.when,lat:FACT.lat,lon:FACT.lon,az0:FACT.az0,people:N,region:{y0:-60,y1:70,a0:TALL?8.5:12.5,a1:TALL?60:47.5,only:TALL?tallXY:null,hide:function(y,a){return Math.abs(y+17)<2.6&&a<19.6}},assign:assign,faint:phone?22000:46000,planets:[[106.44,22.93,-2.35,.9,'Jupiter']]})}
catch(e){document.body.classList.remove('is-loading');$('nogl').hidden=false;$('gate').hidden=true;document.body.classList.add('plain');if(LETTER){var lt=document.createElement('blockquote');[['small','For '+LETTER.to],['p',LETTER.text],['small',LETTER.from?'— '+LETTER.from:'']].forEach(function(a){var e2=document.createElement(a[0]);e2.textContent=a[1];lt.appendChild(e2)});$('nogl').insertBefore(lt,$('nogl').firstChild)}if(Q.get('debug'))console.error(e);return}
var deckJ=null,shipJ=null;
P.forEach(function(p,i){p.star=S.people[i%S.people.length];p.la=0;p.laT=0;p.lit=0;p.rest=.10+.30*Math.pow((i*.61803)%1,1.7);p.flash=0;p.glow=0;p.vis=0;var t=parseInt(p.tint.slice(1),16),k=(512+i)*4;S.ppl[k]=t>>16;S.ppl[k+1]=t>>8&255;S.ppl[k+2]=t&255;S.ppl[k+3]=255});
FIGS.forEach(function(f){var t=parseInt(f.tint.slice(1),16);f.col=hex(f.tint);f.sr=[t>>16,t>>8&255,t&255].map(function(v){return v/255})});buildArea();
var wrote=(store('wrote')||[]).filter(function(i){return P[i]});wrote.forEach(function(i){P[i].lit=1});

/* ---------- 画面の大きさと、見上げる角度 ---------- */
var V={},dprMax=2,q=1;
function layout(){
  W=innerWidth;H=innerHeight;var asp=W/H;mob=W<700||(asp<.9);short=H<480;
  V.fov=asp<.8?74:asp<1.25?68:short?54:64;if(TALL)V.fov=asp<.8?Math.max(74,2*Math.atan((TU+.02)*TV/asp)*R2D):short?52:68;   /* 縦長の星の並びが、どの向きでも全部入る広さ */
  V.sky=V.fov/2-(short?TALL?-.5:11.5:asp<.8?17.5:14);        /* 手すりが、いつも画面の足もとに残る */
  V.deck=asp<.8?-6.5:short?-5:-5.5;
  V.gate=asp<.8?9.5:6.5;V.gfov=asp<.8?56:44;
  S.resize(W,H,Math.min(devicePixelRatio||1,dprMax),q);
  S.makeAtlas(P.map(function(p){return p.name}).concat(FIGS.map(function(f){return{t:f.name,ls:mob?.3:.5,font:'600 '+(TALL&&W<600?(H<620?12.5:13.5):short||W<350?14:mob?16:17)+'px Nunito,sans-serif'}})),'500 '+(mob?14.5:15)+'px Nunito,"Zen Maru Gothic",sans-serif',mob?14.5:15);placeNames();
  setShip();if(HOLD)HOLD.relayout();
}
/* 見回せる範囲。甲板の絵は左右 100 度で終わるので、画面のいちばん外がそこへ届く前に止める。
   窓が横に長いほど、画面の端は遠くまで写るため、止まる角度は窓の形と見上げる角度から毎回決める */
function azMax(p,fov){var tv=Math.tan(fov*D2R/2),th=tv*W/H,c=Math.cos(p*D2R),s=Math.sin(p*D2R),m=0;for(var j=0;j<=12;j++){var y=tv*(j/6-1),Y=s+y*c,Z=c-y*s;if(Math.atan2(Y,Math.hypot(th,Z))*R2D<36)m=Math.max(m,Math.atan2(th,Z)*R2D)}return m}
function yawLim(){var far=cam.tf<V.fov*.9,e=Math.max(6,96-azMax(cam.pitch,cam.fov));if(TALL)e=Math.min(e,far?34:5);return[-Math.min(far?66:50,e),Math.min(far?70:54,e)]}
function toYaw(y){var l=yawLim();return clamp(y,l[0],l[1])}
function toPitch(p){return clamp(p,V.deck-6,cam.tf<V.fov*.9?56:V.sky+2)}   /* 引いた眺めでは、手すりが画面から消えるほど上は向かない */
var ship={D:400,x:0,w:167,h:52,Sl:1,Sn:1,lit:1,texW:1920};
function setShip(){if(!shipJ)return;ship.w=shipJ.metersWide;ship.h=shipJ.metersWide*shipJ.height/shipJ.width;ship.Sl=shipJ.S_lit;ship.Sn=shipJ.S_night;ship.texW=shipJ.tex||1920;
  var hf=2*Math.atan(Math.tan(V.gfov*D2R/2)*W/H),fr=W/H<.8?.90:short?.36:.52;ship.D0=ship.w*.5/Math.tan(hf*fr/2)}

/* ---------- 状態 ---------- */
var st='gate',T=0,last=0,simT=20,adv=0,slow=1,slowTo=1,t0=0;
var cam={yaw:0,pitch:V.gate||8,ty:0,tp:8,fov:56,tf:56},drag=null,roll=0;
var L={sky:.85,lim:5.4,mw:.006,lamps:1,flood:1,str:1,stern:1,ar:0,arT:0,fade:0,expo:3.4,dim:0,dimTo:0,hole:null,deck:0,mets:1,da:1,daT:1,pp:0,ppT:0};
var mets=[],streaks=[],sparks=[],gathers=[],HOLD=null,after=[];
function at(sec,fn){after.push([T+sec,fn])}
function dropAfter(){after=[]}

/* ---------- 流星 ---------- */
var RAD=dirOf(-10,80);                                         /* 放射点: ふたご座のあたり、頭の上 */
function cross(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function nrm(a){var l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]}
function pathTo(d){var c=clamp(RAD[0]*d[0]+RAD[1]*d[1]+RAD[2]*d[2],-1,1),t=nrm([d[0]-RAD[0]*c,d[1]-RAD[1]*c,d[2]-RAD[2]*c]);return{t:t,a:Math.acos(c)}}
function onPath(m,a){var c=Math.cos(a),s=Math.sin(a);return[RAD[0]*c+m.t[0]*s,RAD[1]*c+m.t[1]*s,RAD[2]*c+m.t[2]*s]}
var qi=0,flying={};
function nextPerson(cc){var A=cc?P.filter(function(p){return p.cc===cc}):P;for(var r=0;r<2;r++){for(var i=0;i<A.length;i++){var p=A[i];if(!p.read&&!p.seen&&!flying[p.id]){p.seen=1;return p}}A.forEach(function(p){p.read=p.seen=0})}return A[qi++%A.length]}
/* 言葉を連れた流星。空を流れるものは、どれも押せる。速く現れ、見やすい所に入るとゆっくりになり、手が近づくと待つ */
var PT=[-999,-999,-99],LATE=null;   /* PT: 手やカーソルのある所  LATE: いま消えたばかりの流星(一足遅れても、つかめる) */
function nearHand(m,d){return m.s&&T-PT[2]<4&&Math.hypot(m.s[0]-PT[0],m.s[1]-PT[1])<d}
function glide(m,dt,rdt){m.age=(m.age||0)+dt;var by=drag&&drag.m===m?0:nearHand(m,mob?90:170)?.10:1;m.sl=m.sl==null?1:m.sl+(by-m.sl)*(1-Math.exp(-rdt*(by<m.sl?14:3)));return(6.2+(RM?0:24)*Math.exp(-m.age/.34))*D2R*m.zk*m.sl}
function spawn(o){
  o=o||{};var p=o.p||nextPerson(lit&&lit.cc),tries=0,m=null,yaw=cam.yaw,hf=Math.atan(S.tan*W/H)*R2D;
  while(tries++<14){var ey=yaw+(o.yaw!=null?o.yaw:(Math.random()*2-1)*hf*.70),zk=cam.fov/V.fov,ep=o.pitch!=null?o.pitch:Math.max(9,cam.pitch+lerp(-.27,.15,Math.random())*V.fov*.5*zk),e=dirOf(ey,ep),q=pathTo(e),len=(mob?31:36)*D2R*(o.len||1)*zk;
    m={p:p,t:q.t,a0:q.a-len,a1:q.a+9*D2R*zk,a:q.a-len,v:(mob?14.5:17)*D2R*(RM?.72:1)*zk,big:o.big||1,born:T,named:1,u:0,zk:zk,glide:!o.force};
    var ok=true;mets.forEach(function(n){if(n.t[0]*m.t[0]+n.t[1]*m.t[1]+n.t[2]*m.t[2]>Math.cos((mob?17:15)*D2R*zk))ok=false});
    var s=S.toScr(onPath(m,q.a-len*.5));if(!s||s[0]<W*.08||s[0]>W*.92)ok=false;if(ok||o.force)break;m=null}
  if(!m){if(!o.p)p.seen=0;return null}
  m.col=hex(p.tint);flying[p.id]=1;mets.push(m);var s2=S.toScr(onPath(m,m.a0))||[W/2,0];snd('meteor',clamp(s2[0]/W*2-1,-1,1),m.big);return m}
/* はじめての一つ: ほかに何も動かない空を、ゆっくり落ちてくる。見やすい所まで来たら時間ごと止まり、押されるまで待つ */
var GM=null;
/* 最初の人は、いま画面に星が見えている人から選ぶ。言葉を閉じた時、その星へ帰っていくのが見えるように */
function guideWho(){var hf=Math.atan(S.tan*W/H)*R2D,L=P.filter(function(p){var f=FIG[p.cc];return!p.read&&Math.abs(p.star.yaw-cam.ty)<hf*.66&&Math.abs(f.my-cam.ty)<hf*.6&&p.star.alt<cam.tp+V.fov*.32}),p=L.filter(function(p){return FIG[p.cc].S.length<=24})[0]||L[0];if(p)p.seen=1;return p||nextPerson()}   /* 人数の少ない国を先に。次に開く国が、混み合わないように */
function guideStar(){var p=guideWho(),e=dirOf(cam.ty+.5,cam.tp+V.fov*(short?.12:.13)),q=pathTo(e),len=(mob?27:30)*D2R*(short?.7:1);
  GM={p:p,t:q.t,a0:q.a-len,a1:q.a-len+len/.72,stop:q.a,a:q.a-len,v:0,big:1.55,born:T,named:1,u:0,guide:1};
  GM.col=hex(p.tint);flying[p.id]=1;mets=[GM];streaks=[];snd('meteor',.1,GM.big)}
function stepGuide(){
  if(did.m||st!=='sky'||HOLD||L.mode!=='deck'){if(GM&&(did.m||HOLD))GM=null;return}
  if(!GM||mets.indexOf(GM)<0){if(T>nextAt)guideStar();return}
  var left=GM.stop-GM.a;GM.v=Math.min(9.6*D2R,left*2.3+.5*D2R);
  if(!GM.held&&left<.5*D2R){GM.held=T;slowTo=0;L.dimTo=.42}
  if(GM.held&&T-GM.held>.6&&(!GM.s||GM.s[0]<20||GM.s[0]>W-20||GM.s[1]<50||GM.s[1]>H*.74)){mets=[];delete flying[GM.p.id];GM=null;slowTo=1;L.dimTo=0;nextAt=T+.4}}   /* 画面の向きが変わって見えなくなったら、もう一度落とす */
/* 頭だけでなく、尾を押してもつかめる */
function onGuide(x,y,touch){if(!GM||!GM.s||GM.f<.1)return false;for(var k=0;k<7;k++){var s=S.toScr(onPath(GM,Math.max(GM.a0,GM.a-k*2.4*D2R)));if(s&&Math.hypot(s[0]-x,s[1]-y)<(touch?92:70)-k*4)return true}var w=S.labelW(GM.p.id);return Math.abs(y-GM.s[1])<30&&x>GM.s[0]-w-30&&x<GM.s[0]+w+30}
/* 名前のない、速い流星。空が生きていることだけを伝える */
function streak(delay){var hf=Math.atan(S.tan*W/H)*R2D,e=dirOf(cam.yaw+(Math.random()*2-1)*hf*1.1,lerp(6,46,Math.random())),q=pathTo(e),len=(9+Math.random()*17)*D2R;
  streaks.push({t:q.t,a0:q.a-len,a1:q.a,a:q.a-len,v:(44+Math.random()*34)*D2R*(RM?.6:1),at:T+(delay||0),k:.35+Math.random()*.75,end:0})}
function wave(n,span){for(var i=0;i<n;i++)streak(Math.random()*span)}
function drawTail(m,a,al,k,col,w){ /* 頭から尾へ: 白 → 青緑 → 藍。二つの減り方を重ねて、尾が空に残るように */
  var L1=[],n=22,ln=(m.tl||(mob?17:20)*D2R*k)*Math.min(1,cam.fov/V.fov),s=0;
  for(var i=0;i<=n;i++){var f=i/n,g=f*f*.35+f*.65,aa=a-ln*(1-g);if(aa<m.a0){if(L1.length===0&&i<n)continue;aa=Math.max(aa,m.a0)}var d=onPath(m,aa),p=S.toScr(d);if(!p){L1=[];continue}
    var h=Math.pow(g,2.6),h2=Math.pow(g,9),e=Math.pow(g,1.5)*(.35+.65*sm(0,.12,aa-m.a0));
    L1.push([p[0],p[1],(w||1)*(.6+1.35*h),lerp(.16,col[0]*1.0,h)+h2*1.6,lerp(.42,col[1]*1.02,h)+h2*1.4,lerp(.85,col[2]*.95,h)+h2*1.0,al*e*(.40+1.5*h2)])}
  if(L1.length>1)S.ribbon(L1)}
function stepMets(dt,rdt){
  for(var i=mets.length-1;i>=0;i--){var m=mets[i];m.a+=(m.glide?glide(m,dt,rdt):m.v)*dt;m.u=(m.a-m.a0)/(m.a1-m.a0);
    if(m.u>=1){if(m.named&&m.s)LATE={p:m.p,s:m.s,at:T};mets.splice(i,1);delete flying[m.p.id];continue}
    var h=onPath(m,m.a),s=S.toScr(h),f=Math.min(sm(0,.10,m.u),1-sm(.80,1,m.u))*L.mets;if(s&&HOLD&&!HOLD.closing){var hc=HOLD.C,inn=s[0]>hc.x0-60&&s[0]<hc.x1+60&&s[1]>hc.y0-40&&s[1]<hc.y1+Math.max(90,W*.3*(mob?1:0));m.h=(m.h==null?1:m.h)+((inn?.0:1)-(m.h==null?1:m.h))*(1-Math.exp(-rdt*4))}else m.h=m.h==null?1:m.h+(1-m.h)*(1-Math.exp(-rdt*2));f*=m.h;m.f=f;m.s=s;if(!s)continue;
    if(m.held)f*=1.12+.16*Math.sin((T-m.held)*3.2);else if(m.glide)f*=1+.5*(1-m.sl);
    drawTail(m,m.a,f*1.15*m.big,m.big,m.col,1.15*m.big*(mob?1:1.12));
    var b=m.big;S.point(s[0],s[1],1.25*b,m.col[0]*1.1,m.col[1],m.col[2]*.9,3.6*f*b);S.point(s[0],s[1],4.2*b,m.col[0],m.col[1]*.8,m.col[2]*.55,.13*f*b);
    if(dt>0&&Math.random()<dt*34*f){var p=S.toScr(onPath(m,m.a-Math.random()*.02))||s;spark(p[0],p[1],(Math.random()-.5)*16,6+Math.random()*16,.5+Math.random()*.8,.5+Math.random()*.5,m.col,1.2)}
    if(m.named){var la=sm(.05,.16,m.u)*(1-sm(.84,.97,m.u))*(HOLD?.0:1)*L.mets,fl=s[0]>W-S.labelW(m.p.id)-(m.guide?64:26);var lo=m.guide?52:13;S.label(m.p.id,s[0]+(fl?-lo:lo),s[1]+1,[1,.965,.90],la,fl)}
  }
  for(i=streaks.length-1;i>=0;i--){var r=streaks[i];if(T<r.at&&!r.on)continue;r.on=1;if(!r.end){r.a+=r.v*dt;if(r.a>=r.a1){r.a=r.a1;r.end=1e-6}}else r.end+=dt;
    var fa=r.end?1-sm(0,.42,r.end):1;if(fa<=0){streaks.splice(i,1);continue}
    var hs=S.toScr(onPath(r,r.a)),C2=HOLD&&!HOLD.closing&&HOLD.C,cut=C2&&hs&&hs[0]>C2.x0-60&&hs[0]<C2.x1+60&&hs[1]>C2.y0-40&&hs[1]<C2.y1+W*.42;r.h=r.h==null?1:r.h;r.h+=((cut?0:1)-r.h)*(1-Math.exp(-rdt*(cut?4:2)));fa*=r.h;   /* 言葉の後ろに止まったものは、薄れて道をあける */
    var fu=(r.a-r.a0)/(r.a1-r.a0);r.s=hs;r.f=fa;drawTail({t:r.t,a0:r.a0,tl:13*D2R},r.a,r.k*fa*sm(0,.18,fu)*.95,1,[1,.96,.9],.72);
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
function clearStaff(C){var y=cam.ty;if(!overStaff(C,y))return;for(var d=.5;d<=18;d+=.5)for(var k=1;k>=-1;k-=2)if(toYaw(y+k*d)===y+k*d&&!overStaff(C,y+k*d)){cam.ty=y+k*d;cam.slow=.55;return}}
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
  if(p&&!TALL&&!did.c&&!focus)guideHome(p);if(p&&TALL&&!scn&&did.m){homeTo=p.star.sc;homeAt=T+2.4}if(p&&TALL&&scn){scT=T;touchT=T;if(FST){FST=false;GP={p:p,at:T+5.2,said:1};goScene(scn,{redraw:1,wait:2.6,back:1});at(1.25,function(){if(GP&&st==='sky'&&!HOLD)cap(['This star is '+p.name+'.','Every star is one of us.'],{cls:'tip',gap:1.5,y:seaY()})})}}
  slowTo=1;snd('release');snd('scene','stars');$('top').classList.remove('low');st='sky';nextAt=T+1.6;$('live').textContent='';if(!L.ppT)linkUp()}
function stepGathers(dt){for(var i=gathers.length-1;i>=0;i--){var g=gathers[i];g.k+=dt/g.d;if(g.k>=1){if(g.fin)g.fin();g.g.free();gathers.splice(i,1)}else if(g.k>.45){var u=sm(.45,1,g.k);S.point(g.to[0],g.to[1],.9+1.1*u,1,.88,.66,3.2*u*u);S.point(g.to[0],g.to[1],3+4*u,1,.72,.42,.09*u*u)}}}

/* ---------- 字幕と案内 ---------- */
function cap(lines,o){var c=$('cap');o=o||{};tipOn=false;var old=[].slice.call(c.children);old.forEach(function(s){s.classList.remove('on');s.classList.add('out')});
  if(!lines){setTimeout(function(){old.forEach(function(s){s.remove()})},750);return}
  var go=function(){old.forEach(function(s){s.remove()});c.className='cap'+(o.cls?' '+o.cls:'');c.style.top=o.y!=null?o.y.toFixed(0)+'px':'';c.style.bottom=o.y!=null?'auto':'';lines.forEach(function(t,i){var s=document.createElement('span');s.textContent=t;c.appendChild(s);setTimeout(function(){if(s.isConnected)s.classList.add('on')},60+(o.gap||0)*i*1000)})};if(old.length)setTimeout(go,o.now?0:520);else go()}
var toT=0;function toast(s,ms){var t=$('toast'),y=seaY();t.style.top=y!=null?y+'px':'';t.style.bottom=y!=null?'auto':'';t.textContent=s;t.classList.add('on');clearTimeout(toT);toT=setTimeout(function(){t.classList.remove('on')},ms||4600)}
var byKey=0;addEventListener('keydown',function(e){if(e.key==='Tab')byKey=1},true);addEventListener('pointerdown',function(){byKey=0},true);
function act(on){var a=$('act');if(on){a.hidden=false;void a.offsetWidth;a.classList.add('on');if(byKey)$('bWrite').focus({preventScroll:true})}else{if(byKey&&a.contains(document.activeElement)&&st!=='write'){$('bNext').inert=false;$('bNext').focus({preventScroll:true})}a.classList.remove('on');setTimeout(function(){if(!a.classList.contains('on'))a.hidden=true},700)}}

/* ---------- 幕開け ---------- */
var GO=RM?.4:.8;
function enter(){if(st!=='gate')return;st='open';snd('scene','sea');snd('start');if(muted)snd('muted',true);$('gate').classList.add('off');setTimeout(function(){$('gate').hidden=true},700);$('bSkip').hidden=false;t0=T;dropAfter();at(GO,toDeck)}
function toDeck(){st='deck';L.deck=1;L.mode='deck';var sd=sideYaw();cam.yaw=cam.ty=sd-(RM?0:5);cam.pitch=cam.tp=V.deck;cam.fov=cam.tf=V.fov;if(!RM){cam.ty=sd;cam.slow=.55}L.lim=-1.7;L.sky=.42;L.mw=0;L.lamps=L.flood=L.str=L.stern=1;L.fade=0;L.fadeTo=1;L.fadeV=2.6;snd('scene','deck');
  at(.1,function(){cap(FACT.cap1)});
  at(1.35,function(){st='dark';lightsOut();cap(FACT.cap2,{gap:.7})});   /* 灯りは一息に落とす。言葉が出る時には、もう暗い */
  at(4.4,function(){cap(null);starsRise()})}
/* 字幕の後ろに旗竿(-17度)が立たない向き。狭い画面では、旗竿が画面の外へ出る所まで */
function sideYaw(){mc.font='300 '+clamp(W*.021,21,31)+'px Nunito,sans-serif';var w=Math.min(W-60,Math.max.apply(0,FACT.cap2.map(function(t){return mc.measureText(t).width})))/2+34,t=Math.tan(V.fov*D2R/2),d=Math.atan(w/(H/2)*t)*R2D,hf=Math.atan(t*W/H)*R2D;return clamp(Math.min(d,hf+2)-17,0,20)}
function lightsOut(){ /* 後ろの灯りから、手前、電飾、船尾灯の順に、一息に落ちる */
  ['flood','lamps','str','stern'].forEach(function(k,i){at(i*.09,function(){L[k+'T']=0;snd('lampOff',i,[.0,-.5,.4,-.2][i])})});at(.5,function(){snd('scene','dark')})}
function starsRise(){st='rise';snd('starsRise',3.6);snd('scene','stars');L.rise=T;cam.slow=null;if(RM){cam.pitch=cam.tp=V.sky;cam.yaw=cam.ty=0}else{cam.tp=V.sky;cam.ty=0;cam.slow=.55}
  at(.35,function(){cap(FACT.cap3)});at(2.5,function(){cap(null)});
  at(LETTER?3.0:2.6,LETTER?arrive:rollCall)}
/* 点呼: 176 の星に、176 人の名前が一度ずつ灯る */
function rollCall(){st='roll';$('top').classList.add('on');$('top').inert=false;var R=K.rng(9),o=P.map(function(p,i){return{p:p,k:p.star.k+R()*26}}).sort(function(a,b){return a.k-b.k}),span=1.9,k=0;
  o.forEach(function(e,i){var t=Math.pow(i/o.length,.72)*span;var say=Math.random()*(N<40?1:mob?3:4)<1;e.p.rt=T+t;at(t,function(){if(say){e.p.la=1;e.p.laT=T+(mob?1.2:1.4)}e.p.glow=1;if(i%3===0)snd('name',k++)})});
  L.ppT=1;rollT=T+span+1.6;
  if(!RM&&W/H<.8){cam.ty=9;cam.slow=.5;at(1.2,function(){cam.ty=0})}
  at(did.m?2.2:1.7,function(){$('bSkip').hidden=true;st='sky';if(did.m)cam.slow=null;linkUp();litAt=T;if(!did.m)nextAt=T})}
/* 点呼を見ていない人(手紙から来た人・飛ばした人)にも、同じ空から始める */
function linkUp(){L.ppT=1;L.arT=did.m&&!GP?1:0}
var tipOn=false,rollT=-1,nextAt=1e9;
/* ---------- はじめての人への案内 ----------
   説明の画面は出さない。次に押すものに輪をともし、短い一文を添え、押したら消える。
   m: 流れ星を一つつかむ(時間を止めて、押すまで待つ) → c: 国を一つ選ぶ(押すまで待つ) → s: その国の星を一つ選ぶ → d: 見回せる。
   最初の流れ星をつかむまで、空には国の色もほかの流星も出さない。一度覚えたら、次からは出さない(?first=1 でもう一度) */
var did=store('did2'),CO={k:'',at:0,t:0,p:null},PRESS=matchMedia('(pointer:coarse)').matches?'Tap':'Click';if(!did||typeof did!=='object'||Q.get('first')==='1')did={};
if(TALL)did.d=did.n?1:0;
var SAY={m:'Shooting stars carry messages. '+PRESS+' this one.',c:'Each colour is a country. '+PRESS+' one.',s:PRESS+' a star to read their words.',d:TALL?(PRESS==='Tap'?'Swipe':'Drag')+' to see more of us.':(PRESS==='Tap'?'Swipe':'Drag')+' to look around.'},LAG={m:1.1,s:1.5,d:1.2};
/* 案内文は、押すもののすぐ下に置く。目を下まで動かさなくていいように */
function guideY(){var s=GM&&S.toScr(onPath(GM,GM.stop));return s?s[1]+(short?50:mob?66:72):null}
/* 空が動かせることは、少し動いてみせて伝える */
function peek(){if(RM)return;if(TALL){if(!scn)return;cam.slow=1;cam.ty+=cam.tf*W/H*.16;at(.75,function(){if(CO.k==='d'&&!drag&&scn)goScene(scn,{back:1})});return}var y0=cam.ty,go=y0>toYaw(y0+9)-4?-9:9;cam.slow=.8;cam.ty=toYaw(y0+go);at(1.15,function(){if(CO.k==='d'&&!drag&&!did.d){cam.slow=.8;cam.ty=y0;at(1.4,function(){if(!drag)cam.slow=null})}})}
/* 最初の言葉を閉じたあと: 言葉がその人の星へ帰る → 名前がともる → その人の国が広がる → 国を選ぶ */
var GP=null;
function guideHome(p){GP={p:p,at:T+3.1};at(1.25,function(){var s=S.toScr(p.star.w);if(GP&&st==='sky'&&!HOLD&&!focus&&s&&s[0]>0&&s[0]<W&&s[1]>0&&s[1]<H){GP.said=1;cap(['This star is '+p.name+'.','Every star is one of us.'],{cls:'tip',gap:.55})}})}
function learn(k){if(did[k])return;did[k]=1;if(k==='d'&&TALL)did.n=1;store('did2',did)}
function coachWant(){if(st!=='sky'||HOLD||CODA||$('toast').classList.contains('on')||$('act').classList.contains('on'))return'';if(!did.m)return GM?'m':'';if(L.pp<.6||(!lit&&!focus))return'';if(TALL)return GP||!scn||T<scn.at+.8?'':!did.s?'s':!did.d?'d':'';return focus?(did.s?'':'s'):!did.c?'c':did.s&&!did.d?'d':''}
function stepCoach(){var w=coachWant();
  if(w!==CO.k){if(CO.k){CO.k='';CO.at=0;if(tipOn)cap(null)}if(!w)CO.at=0;else if(!CO.at)CO.at=T+(LAG[w]||(lit?.6:.2));else if(T>CO.at){CO.k=w;CO.t=T;CO.at=0;CO.p=null;cap(w==='m'?SAY.m.split(/(?<=\.) /):[SAY[w]],{cls:'tip',gap:w==='m'?.5:0,y:w==='m'?guideY():seaY()});if(w==='d')peek();tipOn=true}}
  if(CO.k==='s'&&T-CO.t>14)learn('s');if(CO.k==='d'&&T-CO.t>6)learn('d');
  var a=null;if(CO.k==='m'&&GM&&GM.f>.2)a=GM.s;
  else if(CO.k==='c'&&lit)a=S.toScr(dirOf(lit.my,lit.ma));
  if(CO.k==='m'){var gy=guideY(),ct=$('cap').style;if(gy!=null&&Math.abs(gy-parseFloat(ct.top))>6)ct.top=gy.toFixed(0)+'px'}   /* 画面を回しても、星の下に付いていく */
  else if(CO.k==='s'){if(!CO.p){var bd=1e9;P.forEach(function(p){if(p.cc!==focus||!p.s||p.vis<.5||p.read)return;var d=Math.hypot(p.s[0]-W/2,p.s[1]-H*.42);if(d<bd){bd=d;CO.p=p}})}if(CO.p)a=CO.p.s;if(CO.p)CO.p.flash=Math.max(CO.p.flash,.35+.25*Math.sin(T*3))}
  var r=$('ring');if(a&&(a[0]<0||a[0]>W||a[1]<0||a[1]>H))a=null;r.classList.toggle('on',!!a);r.classList.toggle('big',CO.k==='c');r.classList.toggle('mid',CO.k==='m');if(a)r.style.transform='translate('+a[0].toFixed(1)+'px,'+a[1].toFixed(1)+'px)';
  return w}
function skip(){if(st==='gate'||!$('bSkip')||$('bSkip').hidden)return;dropAfter();cap(null);$('bSkip').hidden=true;L.deck=1;L.mode='deck';L.fade=Math.max(L.fade,.001);L.fadeTo=1;L.fadeV=2;L.lampsT=L.floodT=L.strT=L.sternT=0;L.rise=T-3;cam.fov=cam.tf=V.fov;cam.tp=V.sky;cam.ty=0;cam.slow=null;if(RM)cam.pitch=V.sky;snd('scene','stars');$('top').classList.add('on');$('top').inert=false;
  if(LETTER)at(.8,arrive);else{st='sky';linkUp();litAt=T+.4;nextAt=T+.6}}

/* ---------- 言葉をひらく ---------- */
function openPerson(p,from,how,m){
  if(HOLD||st==='write')return;st='read';p.read=1;learn(how==='caught'?'m':'s');delete flying[p.id];if(m){var i=mets.indexOf(m);if(i>=0)mets.splice(i,1)}
  snd('catchStar',clamp(from[0]/W*2-1,-1,1));burst(from[0],from[1],26,[1,.88,.66],90);if(navigator.vibrate)try{navigator.vibrate(12)}catch(e){}
  hold({p:p,name:p.name,place:p.country,placeTx:p.country,tint:FIG[p.cc].sr,text:p.en,orig:p.text,cjk:false,from:from,lead:how==='far'?.8:.95,pace:how==='far'?.8:1,onReady:function(){
    $('bWrite').textContent='Write to '+p.name;$('bLet').textContent='Back to the sky';act(true)}});
  cur={name:p.name,p:p,quote:p.en};if(TALL){FST=how==='caught'&&!scn&&!did.s;if(p.star.sc!==scn)at(.25,function(){if(HOLD&&HOLD.o.p===p)goScene(p.star.sc)})}}
var FST=false;
/* 届いた手紙: 一つだけ、大きな星がこちらへ落ちてくる */
function arrive(){st='arrive';$('bSkip').hidden=true;$('top').classList.add('on');$('top').inert=false;var m=spawn({p:P[starFor(LETTER.from)],yaw:0,pitch:26,big:1.7,force:1});m.named=0;m.v*=.72;snd('arrive');wave(5,2.2);
  at(2.35,function(){var s=m.s||[W/2,H*.35];var i=mets.indexOf(m);if(i>=0)mets.splice(i,1);delete flying[m.p.id];st='read';snd('catchStar',0);burst(s[0],s[1],44,[1,.88,.66],150);
    hold({p:m.p,pre:'To '+LETTER.to+', from',name:LETTER.from||'A shipmate',tint:[1,.9,.76],text:LETTER.text,cjk:isCJ(LETTER.text),from:s,lead:1.15,pace:1.25,onReady:function(){$('bWrite').textContent='Write back'+(LETTER.from&&LETTER.from.length<17?' to '+LETTER.from:'');$('bLet').textContent='Stay under the stars';act(true)}});
    cur={name:LETTER.from||'you',p:m.p,quote:LETTER.text,back:1}})}
function starFor(n){var k=(n||'').toLowerCase();for(var i=0;i<P.length;i++)if(P[i].name.toLowerCase()===k)return i;var h=0;for(i=0;i<k.length;i++)h=(h*31+k.charCodeAt(i))>>>0;return h%Math.min(P.length,24)}
var cur=null;

/* ---------- カードに直接書く(画面そのものは card.js) ---------- */
var drafts=store('drafts'),LET=null,ED=null;if(!drafts||typeof drafts!=='object'||Array.isArray(drafts))drafts={};
/* 書きかけは、この端末に残す。アプリを切り替えても、閉じても消えない */
function keep(n,t){if(typeof t==='string'&&t.trim())drafts[n]=t.slice(0,1200);else delete drafts[n];store('drafts',drafts)}
function keepNow(){if(st==='write'&&cur&&ED&&ED.isOpen())keep(cur.name,ED.get().text)}
addEventListener('pagehide',keepNow);document.addEventListener('visibilitychange',function(){if(document.hidden)keepNow()});
function copy(t,f){function old(){var a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;opacity:0';document.body.appendChild(a);a.select();var ok=false;try{ok=document.execCommand('copy')}catch(e){}a.remove();f(ok)}
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(function(){f(true)},old);else old()}
function openWrite(){
  if(!cur)return;st='write';act(false);var h=HOLD;if(h&&!h.closing){h.closing=1e-6;h.fadeOnly=1}
  slowTo=.35;L.dimTo=1;snd('scene','write');$('top').classList.add('low');cap(null);
  ED.open({to:cur.name,quote:cur.quote,from:(cur.back?LETTER.to:'')||store('me')||'',text:drafts[cur.name]||'',back:cardBack(cur.p)})}
function wroteBack(t){keep(cur.name,t);L.dimTo=0;L.hole=null;if(cur.list){snd('scene','stars');openList(1);return}slowTo=1;snd('release');snd('scene','stars');$('top').classList.remove('low');st='sky';nextAt=T+1.2;if(!L.ppT)linkUp()}
/* カードの下絵: あの夜の空と、その人の国の星座。その人の星だけを強くともす */
function emblem(p,x,y,w,h){var f=FIG[p.cc],me=p.star,A=[me],E=[];
  for(var n=0;n<12&&A.length<12;n++)f.E.forEach(function(e){if(A.length>=12)return;var i=A.indexOf(e.a)>=0,j=A.indexOf(e.b)>=0;if(i!==j){A.push(i?e.b:e.a);E.push(e)}});
  var c=[0,0,0];A.forEach(function(s){for(var i=0;i<3;i++)c[i]+=s.w[i]});c=nrm(c);var r=nrm([-c[2],0,c[0]]),u=cross(r,c),q=A.map(function(s){var z=dot(s.w,c);return[dot(s.w,r)/z,dot(s.w,u)/z]});
  var X=q.map(function(a){return a[0]}),Y=q.map(function(a){return a[1]}),x0=Math.min.apply(0,X),x1=Math.max.apply(0,X),y0=Math.min.apply(0,Y),y1=Math.max.apply(0,Y),k=Math.min(w/(x1-x0||.1),h/(y1-y0||.1),620),
    pt=function(s){var a=q[A.indexOf(s)];return[x+(a[0]-(x0+x1)/2)*k,y-(a[1]-(y0+y1)/2)*k]};
  E.forEach(function(e){line(pt(e.a),pt(e.b),f.col,.20,.85,5)});
  A.forEach(function(s){var a=pt(s),m=s===me;S.point(a[0],a[1],m?1.9:1.0,lerp(1,f.col[0],.5),lerp(1,f.col[1],.5),lerp(1,f.col[2],.5),m?4.4:1.25);
    if(m){S.point(a[0],a[1],7,f.col[0],f.col[1],f.col[2],.12);[[1,0],[0,1]].forEach(function(d){[-1,1].forEach(function(g){S.ribbon([[a[0],a[1],1.1,1,.95,.86,1.5],[a[0]+d[0]*g*6,a[1]+d[1]*g*6,.8,1,.92,.8,.6],[a[0]+d[0]*g*17,a[1]+d[1]*g*17,.3,1,.9,.75,0]])})})}})}
function cardBack(p){
  var cw=1080,ch=1350,sv={W:S.W,H:S.H,d:S.dpr,q:S.q,v:Object.assign({},S.view)};S.resize(cw/2,ch/2,2,1);
  Object.assign(S.view,{yaw:15,pitch:20,roll:0,fov:70,swR:0,swP:0});S.setCam();S.begin();if(p&&FIG[p.cc])emblem(p,cw/4,80,190,84);
  render({fade:1,dim:0,hole:null,cardMode:1});var c=document.createElement('canvas');c.width=cw;c.height=ch;c.getContext('2d').drawImage(cv,0,0,cw,ch);
  S.resize(sv.W,sv.H,sv.d,sv.q);Object.assign(S.view,sv.v);S.setCam();return c}
/* 送り出す: カードの言葉と星が、粒のままほどけて、相手の星へ流れていく */
function cardDust(im,b,max){var w=300,h=375,c=document.createElement('canvas'),x,d,A=[],i,j,k;c.width=w;c.height=h;x=c.getContext('2d',{willReadFrequently:true});
  try{x.drawImage(im,0,0,w,h);d=x.getImageData(0,0,w,h).data}catch(e){return null}
  for(j=0;j<h*.9;j++)for(i=0;i<w;i++){k=(j*w+i)*4;if(d[k]*.5+d[k+1]*.4+d[k+2]*.1>118)A.push([b.left+(i+Math.random())/w*b.width,b.top+(j+Math.random())/h*b.height])}
  for(i=A.length-1;i>0;i--){j=Math.random()*(i+1)|0;k=A[i];A[i]=A[j];A[j]=k}return A.length>40?A.slice(0,max):null}
function leave(msg,pic){var g=ED.get(),p=cur.p;if(cur.list)$('list').hidden=true;LET={to:cur.name,from:g.from,text:g.text,p:p};snd('send');
  var A=pic&&pic.canvas?cardDust(pic.canvas,pic.rect,phone?3800:7500):null;mets=[];flying={};streaks=[];
  if(p&&wrote.indexOf(p.id)<0){wrote.push(p.id);store('wrote',wrote)}keep(LET.to,'');L.dimTo=0;L.hole=null;slowTo=1;st='sky';nextAt=T+9;if(!L.ppT)linkUp();
  if(TALL&&p&&p.star.sc!==scn){goScene(p.star.sc,{jump:1});S.view.yaw=cam.yaw;S.view.pitch=cam.pitch;S.view.fov=cam.fov;S.setCam()}if(TALL)touchT=T;
  var to=p?starScr(p):[W*.5,-30],land=function(){if(p){p.lit=1;p.flash=1;p.la=1;p.laT=T+5;snd('name',p.id)}burst(to[0],to[1],36,[1,.86,.6],80)};
  if(A)gathers.push({g:S.makeGather(A),k:0,d:2.3,to:to,col:[1,.86,.62],fin:land});else at(1.6,land);at(1.7,function(){toast(msg,4200)});
  $('top').classList.remove('low');at(6.4,coda)}
var codaDone=0;

/* ---------- 外へ: 今夜、同じ三つ星を ---------- */
var CODA=null;
function coda(){if(codaDone||st!=='sky'||HOLD)return;codaDone=1;st='coda';if(focus)unfocus();L.ppT=0;lit=null;var d=new Date(),md=(d.getMonth()+1)*100+d.getDate(),on=md>=1120||md<=405;CODA={t:0};cam.ty=2.5;cam.tp=mob?22:V.sky+(short?6:3);cam.slow=.6;if(RM){cam.yaw=cam.ty;cam.pitch=cam.tp}snd('scene','ending');at(1.2,function(){L.daT=0});  /* 甲板が消えて、星だけが残る */
  cap(on?FACT.coda:FACT.codaOff,{cls:'coda',gap:1.8});at(9.6,function(){L.daT=1;L.ppT=1;cap(null);cam.tp=V.sky;cam.ty=0;st='sky';CODA.end=1e-6;litAt=T+2.2;snd('scene','stars');at(1.6,function(){cam.slow=null})})}

/* ---------- 一度に、一つの国 ----------
   空に線と名前が出るのは、いつも一つの国だけ。待っていれば次の国へ移り、空を動かせば、見ている先の国がともる。
   その国の名前か線を押すと近づいて、その国の人の名前が全部見える */
var focus=null,lit=null,litAt=1e9,touchT=-99,panTo=null,bOne=$('bFind'),oneOn=false;
function turnOn(f,wait){if(!f||lit===f)return;wait=wait||0;lit=f;f.on=T;litAt=T+wait+9.6;f.t=T+wait+.55;if(f.em<.08)f.E.forEach(function(e,j){e.t=T+wait+.1+j/f.E.length*.8});nextAt=T+wait+1.2;at(wait+.1,function(){if(lit===f&&st==='sky'&&!HOLD)snd('name',FIGS.indexOf(f))})}
/* その国を画面に入れるのに、あと何度まわればいいか */
function shiftTo(f){if(TALL&&!focus)return 0;var hf=Math.atan(S.tan*W/H)*R2D*.80,c=cam.ty;if(f.y1-f.y0>hf*1.8){var d=f.my-c,k=hf*.35;return Math.abs(d)<k?0:d-k*Math.sign(d)}return f.y0<c-hf?f.y0-c+hf:f.y1>c+hf?f.y1-c-hf:0}
function nextFig(){var still=RM||T-touchT<9||cam.fov<V.fov*.9,b=null,bs=1e9;FIGS.forEach(function(f){if(f===lit)return;var d=Math.abs(shiftTo(f));if(d>(still?2:30))return;var s=f.on==null?d+Math.abs(f.my-cam.ty)*.3:1000+f.on+d*.3;if(short)s+=f.S.filter(function(p){var q=S.toScr(p.w);return q&&q[1]<34}).length*5;if(s<bs){bs=s;b=f}});
  if(b&&!still&&shiftTo(b))panTo=toYaw(cam.ty+shiftTo(b));return b}
function nearFig(){var c=dirOf(cam.yaw,Math.max(26,cam.pitch+(cam.fov>V.fov*.9?7:0))),b=null,bd=-2;FIGS.forEach(function(f){var d=dot(dirOf(f.my,f.ma),c)+(f===lit?.012:0);if(d>bd){bd=d;b=f}});return b}
function fitFig(f,who){var y=who?who.star.yaw:f.my,a=who?who.star.alt:f.ma,asp=W/H,big=f.S.length>24,mx=V.fov*(!mob?.76:big&&!TALL?.46:.80),need=0;
  for(var n=0;n<6;n++){var c=dirOf(y,a),r=nrm([-c[2],0,c[0]]),u=cross(r,c),x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;f.S.forEach(function(s){var z=Math.max(.2,dot(s.w,c)),X=dot(s.w,r)/z,Y=dot(s.w,u)/z;x0=Math.min(x0,X);x1=Math.max(x1,X);y0=Math.min(y0,Y);y1=Math.max(y1,Y)});
    var pw=S.labelW(f.S[0].p)*1.1/W;need=2*Math.atan(Math.max((x1-x0)/2/(.86-pw)/asp,(y1-y0)/2/(short?.52:.60),.17))*R2D;if(who||(big&&need>mx*1.12))break;y+=Math.atan((x0+x1)/2)*R2D/Math.cos(a*D2R);a+=Math.atan((y0+y1)/2)*R2D}
  if(big&&need>mx&&!who&&mob){var near=f.S.slice().sort(function(p,q){return Math.hypot(p.yaw-f.my,p.alt-f.ma)-Math.hypot(q.yaw-f.my,q.alt-f.ma)})[0];y=near.yaw;a=near.alt}
  return{yaw:clamp(y,-66,70),pitch:a,fov:clamp(need,TALL?21:mob?30:26,mx)}}
/* その星座が、海の上に残った空へちょうど収まる向きと近さ */
function fitScene(c){var a=0,y=0,asp=W/H,n=c.S.length,need=0,pw=0;c.S.forEach(function(s){y+=s.yaw/n;a+=s.alt/n;pw=Math.max(pw,S.labelW(s.p)/W)});
  var hy=H/2*(1+Math.tan(V.sky*D2R)/Math.tan(V.fov*D2R/2)),top=short?34:92,bot=Math.min(hy-(short?8:26),H-(short?74:100)),rh=(bot-top)/H;
  for(var k=0;k<6;k++){var d=dirOf(y,a),r=nrm([-d[2],0,d[0]]),u=cross(r,d),x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;c.S.forEach(function(s){var z=Math.max(.2,dot(s.w,d)),X=dot(s.w,r)/z,Y=dot(s.w,u)/z;x0=Math.min(x0,X);x1=Math.max(x1,X);y0=Math.min(y0,Y);y1=Math.max(y1,Y)});
    need=2*Math.atan(Math.max((x1-x0)/2/(.90-pw*1.05)/asp,(y1-y0)/2/(rh*.86),.10))*R2D;y+=Math.atan((x0+x1)/2)*R2D/Math.cos(a*D2R);a+=Math.atan((y0+y1)/2)*R2D}
  var f=clamp(need,12,V.fov*.7);return{yaw:y,fov:f,pitch:a-Math.atan((1-(top+bot)/H)*Math.tan(f*D2R/2))*R2D}}
var lastS=null,homeTo=null,goT=-9,goK=0,scT=0,homeAt=1e9;
/* となりの星座へ。少し引いて、また近づく。空の中を渡っていくのが分かるように */
function goScene(c,o){if(!c)return;o=o||{};var t=fitScene(c),same=scn===c;if(!same){goK=scn?clamp(Math.hypot((t.yaw-cam.ty)*Math.cos(t.pitch*D2R),t.pitch-cam.tp)/26,.25,1)*.7:0;goT=T}
  scn=c;focus=c.cc;lit=c.f;scT=T;c.sn=T;lastS=c;panTo=null;cam.ty=t.yaw;cam.tp=t.pitch;cam.tf=t.fov;cam.slow=o.back?1.5:.95;if(RM&&!same)L.pp*=.15;if(RM||o.jump){cam.yaw=cam.ty;cam.pitch=cam.tp;cam.fov=cam.tf;goK=0}learn('c');mets=[];flying={};nextAt=T+6.5;
  if(!same||o.redraw){var w=o.wait||0;c.E.forEach(function(e,j){e.t=T+w+.7+j/c.E.length*.9});c.at=T+w+.5;if(st==='sky'&&!HOLD)at(w+.7,function(){if(scn===c&&st==='sky')snd('name',FIGS.indexOf(c.f)+2)})}
  $('live').textContent=st==='sky'?c.f.name:$('live').textContent}
function driftTo(){var b=null,bs=1e9;SC.forEach(function(c){if(!scn||c===scn||c.cc===scn.cc)return;var s=Math.hypot(c.u-scn.u,c.v-scn.v)+(c.sn!=null?100+c.sn:0);if(s<bs){bs=s;b=c}});return b||nextScene(1)}
function nextScene(k){return SC[((scn?scn.i:-1)+k+SC.length)%SC.length]}
/* 上下に払った時は、その向きのいちばん近い星座 */
function sceneToward(dy){var b=null,bd=1e9;SC.forEach(function(c){if(c===scn)return;var v=(c.v-scn.v)*dy,u=Math.abs(c.u-scn.u);if(v<.06||u>v*1.3)return;var d=v+u*1.5;if(d<bd){bd=d;b=c}});return b}
function swiped(dx,dy){var ax=Math.abs(dx),ay=Math.abs(dy),c=null;if(ax>44&&ax>ay*.8)c=nextScene(dx<0?1:-1);else if(ay>60)c=sceneToward(dy>0?1:-1);if(c){learn('d');goScene(c)}else goScene(scn,{back:1})}
/* 待っていれば、空の方から次の国がやって来る。触っている間と、触ったすぐ後は動かさない */
function stepTour(){if(!TALL||st!=='sky'||HOLD||CODA||!did.m||!L.ppT)return;if(GP){if(T>GP.at){GP=null;cap(null);scT=T}return}
  if(!scn){if(homeAt>T+9)homeAt=T+(L.rise!=null&&T-rollT<0?1.2:.6);if(T>homeAt&&!nF()&&!gathers.length){goScene(homeTo||lastS||SC[Math.random()*SC.length|0]);homeTo=null;homeAt=1e9}return}
  if(drag||nF()||CO.k||CO.at||coachWant()||$('toast').classList.contains('on')){scT=Math.max(scT,T-6);return}
  if(T-scT>14&&T-touchT>24&&!mets.length){goScene(driftTo());return}
  if(T>nextAt&&!mets.length&&T-scT<11){var A=P.filter(function(p){return p.star.sc!==scn&&!p.read}),ok=A.length&&spawn({p:A[Math.random()*A.length|0],yaw:clearLane()});nextAt=T+(ok?9:.4)}}
/* 流れ星は、人の名前や星にいちばん重ならない所を通す */
function clearLane(){var hf=Math.atan(S.tan*W/H)*R2D,best=0,bs=1e9;for(var k=0;k<13;k++){var u=-.76+k*.127,x=W/2+u*W/2,c=Math.random()*18;scn.S.forEach(function(s){var p=P[s.p],q=p.s;if(!q)return;var a=q[0]-14,b=q[0]+14;if(p.box){a=Math.min(a,p.box[0]);b=Math.max(b,p.box[0]+p.box[2])}var d=Math.max(0,a-x-60,x-16-b);if(q[1]<H*.62)c+=Math.max(0,60-d)});if(x<W*.42)c+=16;   /* 左上には国の名前がある */if(c<bs){bs=c;best=u*hf}}return best}
/* 縦の画面の案内文は、手すりに重ならないよう、水平線のすぐ下の海に置く */
function seaY(){return TALL&&!short?H/2*(1+Math.tan(V.sky*D2R)/Math.tan(V.fov*D2R/2))+Math.max(16,H*.035):null}
function setFocus(cc,who){var f=FIG[cc];if(!f)return;if(TALL){goScene(who?who.star.sc:scn&&scn.cc===cc?scn:SC.filter(function(c){return c.cc===cc})[0]);return}if(GP){if(GP.said)cap(null);GP=null}turnOn(f);focus=cc;panTo=null;var t=fitFig(f,who);cam.ty=t.yaw;cam.tp=t.pitch;cam.tf=t.fov;cam.slow=1.15;if(RM){cam.yaw=cam.ty;cam.pitch=cam.tp;cam.fov=cam.tf}learn('c');
  mets=[];flying={};at(.28,function(){snd('name',FIGS.indexOf(f)+2)});$('live').textContent=f.name+', '+f.S.length+(f.S.length>1?' people':' person')}
function unfocus(){focus=null;scn=null;homeAt=T+7;cam.tf=V.fov;cam.tp=V.sky;if(TALL){cam.ty=0;if(RM)cam.yaw=0}cam.slow=1.05;if(RM){cam.pitch=cam.tp;cam.fov=cam.tf}litAt=T+8;nextAt=T+1.8;touchT=T}
/* 線: 両端の星のすぐ手前で止める */
function line(a,b,c,al,w,gap){var dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);if(l<gap*2.4)return;var k=gap/l,x0=a[0]+dx*k,y0=a[1]+dy*k,x1=b[0]-dx*k,y1=b[1]-dy*k;S.ribbon([[x0,y0,w,c[0],c[1],c[2],al],[(x0+x1)/2,(y0+y1)/2,w,c[0],c[1],c[2],al],[x1,y1,w,c[0],c[1],c[2],al]])}
function drawFigs(dt){var k0=L.pp*(1-.96*L.dim);if(L.mode!=='deck')return;FIGS.forEach(function(f,fi){var on=st!=='list'&&(focus?f.cc===focus:f===lit&&T>f.t-.6),r=function(v){return 1-Math.exp(-dt*(on?3.2:v))};
  f.em+=((on?1:0)-f.em)*r(2.4);f.se+=((on?1:focus?.5:lit?.74:1)-f.se)*r(1.8);f.fz=(f.fz||0)+((focus===f.cc?1:0)-(f.fz||0))*r(2);f.up=f.up==null?0:f.up+((on?((TALL||!focus)&&f.S.length>24?.6:1):0)-f.up)*r(1.8);f.cm+=((on?1:L.arT&&!focus?.62:0)-f.cm)*r(1.6);f.scr=[];f.lp=null;if(k0<.01)return;
  var al=(TALL&&focus?.24:focus?.17:(hovF===f?.19:.13)*(f.S.length>24?.62:1))*f.em*k0;f.al=f.al==null?al:f.al+(al-f.al)*(1-Math.exp(-dt*6));
  if(f.em>.015)(TALL&&scn&&f.cc===scn.cc?scn.E:TALL&&focus?[]:f.E).forEach(function(e){var u=sm(0,.55,T-e.t);if(u<=0)return;var a=S.toScr(e.a.w),b=S.toScr(e.b.w);if(!a||!b||(a[0]<-40&&b[0]<-40)||(a[0]>W+40&&b[0]>W+40))return;if(on)f.scr.push([a,b]);var ea=e.far?f.fz:1;if(ea<.02)return;if(u<1)b=[lerp(a[0],b[0],u),lerp(a[1],b[1],u)];line(a,b,f.col,f.al*ea*sm(14,70,Math.min(a[1],b[1])),mob?1.0:1.1,mob?7:8)});
  if(focus)return;var la=Math.max(sm(0,.9,T-f.t)*f.em,mob||TALL||st==='list'?0:.50*L.ar)*L.pp*Math.pow(1-L.dim,3);if(la<.03)return;   /* 広い画面では、ほかの国の名前も控えめに出しておく */var s=S.toScr(f.lab),w=S.labelW(N+fi);if(!s||s[1]<30||s[1]>H-60)return;var x=clamp(s[0]-w/2,16,W-w-16);if(Math.abs(x-s[0]+w/2)>w*.5+(f.S.length>24?W*.5:20))return;f.lp=[x,s[1]-14,w,28];
  var bus=mets.some(function(m){return m.named&&m.s&&m.f>.1&&m.s[0]+S.labelW(m.p.id)+22>x&&m.s[0]-16<x+w&&Math.abs(m.s[1]-s[1])<24});f.mk=f.mk==null?1:f.mk+((bus?0:1)-f.mk)*(1-Math.exp(-dt*(bus?12:3)));S.label(N+fi,x,s[1],f.sr,la*.95*f.mk)})}
var look1=0,hovF=null,hovT=0,CREAM=[255,240,218];
function pickFig(x,y){var b=null,bd=26,ln=null,le=1e9;FIGS.forEach(function(f){if(f.lp&&x>f.lp[0]-8&&x<f.lp[0]+f.lp[2]+8&&y>f.lp[1]-8&&y<f.lp[1]+f.lp[3]+8){var ld=Math.abs(y-f.lp[1]-14)+Math.max(0,f.lp[0]-x,x-f.lp[0]-f.lp[2]);if(ld<le){le=ld;ln=f}}if(bd>0)(f.scr||[]).forEach(function(e){var a=e[0],c=e[1],dx=c[0]-a[0],dy=c[1]-a[1],t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1),0,1),d=Math.hypot(a[0]+dx*t-x,a[1]+dy*t-y);if(d<bd){bd=d;b=f}})});return ln||b}   /* 名前が隣り合う所では、近い方 */

/* ---------- 名前から探す ---------- */
var lQ=$('lQ');
function fold(s){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()}
/* ---------- 全員の言葉を読むページ ----------
   上に名前の検索と国の一覧、その下に全員の言葉。真ん中に来た一人だけが明るくなり、横の星座でその人の星がともる。
   名前を打つと、これまでどおり人の一覧になり、選ぶとその人の星から言葉が落ちてくる */
var RD={arts:[],sec:{},now:null,top:0,tops:null},rI=$('lI'),rF=$('lF');
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function abc(a,b){return a.name<b.name?-1:1}
/* その国の星座を、空にあるままの形で小さく描く */
function chart(f){var NS='http://www.w3.org/2000/svg',g=document.createElementNS(NS,'svg'),w=240,h=190,pad=16,c=Math.cos(f.ma*D2R),X=f.S.map(function(s){return s.yaw*c}),Y=f.S.map(function(s){return-s.alt}),x0=Math.min.apply(0,X),x1=Math.max.apply(0,X),y0=Math.min.apply(0,Y),y1=Math.max.apply(0,Y),k=Math.min((w-pad*2)/(x1-x0||1),(h-pad*2)/(y1-y0||1)),at={};
  f.S.forEach(function(s,i){at[s.p]=[w/2+(X[i]-(x0+x1)/2)*k,h/2+(Y[i]-(y0+y1)/2)*k]});g.setAttribute('viewBox','0 0 '+w+' '+h);g.setAttribute('class','l-c');g.style.color=f.tint;
  function put(n,o){var e=document.createElementNS(NS,n);for(var j in o)e.setAttribute(j,o[j]);g.appendChild(e);return e}
  f.E.forEach(function(e){var a=at[e.a.p],b=at[e.b.p];put('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1]})});f.S.forEach(function(s){put('circle',{cx:at[s.p][0],cy:at[s.p][1],r:f.S.length>24?1.7:2.4})});
  f.me=put('g',{'class':'me'});[[11,.10],[6.5,.22],[3.6,1]].forEach(function(q){var e=document.createElementNS(NS,'circle');e.setAttribute('r',q[0]);e.setAttribute('opacity',q[1]);f.me.appendChild(e)});f.at=at;return g}
function build(){var A=$('lA');FIGS.slice().sort(abc).forEach(function(f){var s=el('section','l-s'),h=el('h2','l-h',f.name);h.style.color=f.tint;s.appendChild(h);f.sv=chart(f);rF.appendChild(f.sv);
    f.S.map(function(q){return P[q.p]}).sort(function(a,b){return a.id-b.id}).forEach(function(p){var a=el('article','l-m'),t=el('p','l-t',p.en),n=el('p','l-n',p.name),w=el('button','l-w','Write back');w.setAttribute('aria-label','Write back to '+p.name);a.appendChild(t);
      if(p.text){var o=el('p','l-o',p.text);o.lang=p.lang;a.appendChild(o)}w.type='button';w.addEventListener('click',function(){writeFrom(p)});a.appendChild(n);a.appendChild(w);a.p=p;p.art=a;s.appendChild(a);RD.arts.push(a)});
    RD.sec[f.cc]=s;A.appendChild(s)});
  A.addEventListener('click',function(e){var a=e.target.closest('.l-m');if(a&&a!==RD.now&&!String(getSelection()))center(a)});
  A.addEventListener('focusin',function(e){var a=e.target.closest('.l-m');if(a&&byKey&&a!==RD.now)center(a)})}
function mid(){return rI.clientHeight*.46}
function center(a,jump){rI.scrollTo({top:a.offsetTop+a.offsetHeight/2-mid(),behavior:jump||RM?'auto':'smooth'})}
function measure(){RD.tops=RD.arts.map(function(a){return a.offsetTop+a.offsetHeight/2})}
function onRead(){if(st!=='list'||$('lA').hidden)return;if(!RD.tops)measure();var y=rI.scrollTop+mid(),t=RD.tops,lo=0,hi=t.length-1;while(lo<hi){var m=lo+hi>>1;if(t[m]<y)lo=m+1;else hi=m}if(lo&&y-t[lo-1]<t[lo]-y)lo--;
  var a=RD.arts[lo],on=t[lo]-rI.scrollTop<rI.clientHeight*.74?a:null;if(on===RD.now)return;var o=RD.now;RD.now=on;if(o)o.classList.remove('now');if(on)on.classList.add('now');
  var f=on&&FIG[on.p.cc],g=o&&FIG[o.p.cc];if(g&&g!==f)g.sv.classList.remove('on');if(f){f.sv.classList.add('on');var q=f.at[on.p.id];f.me.style.transform='translate('+q[0].toFixed(1)+'px,'+q[1].toFixed(1)+'px)';$('lH').textContent=f.name;$('lH').style.color=f.tint}$('lH').classList.toggle('on',!!f);$('lH').inert=!f;rF.classList.toggle('on',!!f)}
rI.addEventListener('scroll',onRead,{passive:true});addEventListener('resize',function(){var a=RD.now;RD.tops=null;if(st!=='list')return;if(a&&document.activeElement!==lQ)center(a,1);onRead()});
/* 左上の国名を押すと、国の一覧へ戻る */
$('lH').addEventListener('click',function(){rI.scrollTo({top:0,behavior:'auto'});onRead();if(byKey)$('lB').querySelector('button').focus({preventScroll:true})});
$('lE').addEventListener('click',function(){RD.top=0;closeList()});
/* 読んでいる所からそのまま書く。閉じたら、同じ人の所へ戻る */
function writeFrom(p){if(st!=='list')return;RD.top=rI.scrollTop;$('list').classList.remove('on');setTimeout(function(){if(st!=='list')$('list').hidden=true},720);cur={name:p.name,p:p,quote:p.en,list:1};openWrite()}

function fill(){var q=fold(lQ.value),B=$('lB');B.textContent='';B.className=q?'q':'';$('lA').hidden=$('lE').hidden=!!q||!!RD.pick;
  function add(t,sub,f,c,tint){var b=el('button',c,t);b.type='button';if(sub)b.append(' ',el('small','',sub));if(tint)b.style.color=tint;b.addEventListener('click',f);B.appendChild(b)}
  function lands(q){FIGS.slice().sort(abc).forEach(function(f){if(!q||(q.length>1&&fold(f.name).indexOf(q)===0))add(f.name,'',function(){if(lQ.value){lQ.value='';fill()}lQ.blur();if(RD.pick){closeList();setFocus(f.cc);return}var a=RD.sec[f.cc].querySelector('.l-m');center(a,1);onRead();if(byKey)a.querySelector('button').focus({preventScroll:true})},'',f.tint)})}
  lands(q);
  if(q)P.filter(function(p){return fold(p.name).indexOf(q)===0}).sort(function(a,b){return a.name.localeCompare(b.name)}).slice(0,8).forEach(function(p){add(p.name,p.country,function(){closeList();call(p)},wrote.indexOf(p.id)>=0?'w':'')});
  var none=!B.firstChild;if(none){B.className='';B.appendChild(el('p','','No one by that name. Try fewer letters, or a country.'));lands()}RD.tops=null;onRead();
  $('live').textContent=!q?'':none?'No one by that name.':B.children.length+' found'}
lQ.addEventListener('input',fill);lQ.addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.isComposing){e.preventDefault();var b=$('lB').className==='q'&&$('lB').querySelector('button');if(b)b.click()}});
/* どこを読んでいても、文字を打ち始めれば名前を探せる */
/* 名前を打つ間は、入力欄を上へ寄せ、キーボードの上に残った場所を全部、見つかった人に使う */
var vv=window.visualViewport,FH={w:innerWidth,h:innerHeight};function typing(){if(document.activeElement!==lQ||innerWidth!==FH.w)FH={w:innerWidth,h:innerHeight};var up=st==='list'&&!!vv&&vv.height<Math.max(innerHeight,FH.h)*.78&&vv.scale<1.05&&document.activeElement===lQ,l=$('list');if(up!==l.classList.contains('kb')){l.classList.toggle('kb',up);if(up)rI.scrollTop=0;RD.tops=null}rI.style.top=up?vv.offsetTop+'px':'';rI.style.bottom=up?Math.max(0,innerHeight-vv.height-vv.offsetTop)+'px':''}
if(vv){vv.addEventListener('resize',typing);vv.addEventListener('scroll',typing)}lQ.addEventListener('focus',typing);lQ.addEventListener('blur',function(){setTimeout(typing,250)});   /* 見つかった人を押した瞬間に、並びが動かないように少し待つ */
$('list').addEventListener('keydown',function(e){if(e.target===lQ||e.metaKey||e.ctrlKey||e.altKey||e.key.length!==1||e.key===' ')return;rI.scrollTop=0;lQ.focus({preventScroll:true})});
function openList(back,pick){if(!back&&(HOLD||st!=='sky'))return;cap(null);if(!back)RD.pick=!!pick;if(RD.pick){$('lH').classList.remove('on');rF.classList.remove('on')}if(!RD.arts.length)build();
  var l=$('list');l.hidden=false;st='list';streaks=[];lQ.value='';fill();wrote.forEach(function(i){if(P[i]&&P[i].art)P[i].art.classList.add('w')});rI.scrollTop=RD.pick?0:RD.top;RD.now=RD.pick?null:RD.now;RD.tops=null;onRead();void l.offsetWidth;l.classList.add('on');$('top').classList.add('low');slowTo=.25;
  try{var w=back&&byKey&&RD.now&&RD.now.querySelector('button');(w||rI).focus({preventScroll:true})}catch(e){}}
function closeList(){var l=$('list');if(!lQ.value&&!RD.pick)RD.top=rI.scrollTop;$('top').classList.remove('low');lQ.blur();l.classList.remove('on');setTimeout(function(){if(!l.classList.contains('on'))l.hidden=true},720);slowTo=1;st='sky';mets=[];flying={};nextAt=Math.max(nextAt,T+2);$('live').textContent='';if(byKey){bOne.inert=false;bOne.focus({preventScroll:true})}}
/* その人の星へ顔を向けると、星がこたえて落ちてくる */
function call(p){st='turn';var s=p.star;if(!L.ppT)linkUp();setFocus(p.cc,mob&&FIG[p.cc].S.length>24?p:null);p.la=1;p.laT=T+3;p.flash=1;cap(null);
  at(RM?.8:1.55,function(){cam.slow=null;st='sky';var q=S.toScr(s.w)||[W/2,H*.3];openPerson(p,q,'far')})}
bOne.addEventListener('click',function(){if(focus&&!TALL)unfocus();else openList()});$('lX').addEventListener('click',closeList);$('here').addEventListener('click',function(){if(TALL&&focus)openList(0,1)});

/* ---------- 触る ---------- */
var hover=null,hovM=0;
function pickMet(x,y,touch){var b=null,bd=touch?88:66;mets.forEach(function(m){if(!m.named||!m.s||m.f<.12)return;for(var k=0;k<6;k++){var s=k?S.toScr(onPath(m,Math.max(m.a0,m.a-k*2.2*D2R))):m.s;if(!s)continue;var d=Math.hypot(s[0]-x,s[1]-y)+k*3;if(d<bd){bd=d;b=m}}var w=S.labelW(m.p.id);if(x>m.s[0]&&x<m.s[0]+w+22&&Math.abs(y-m.s[1])<24&&bd>10){bd=10;b=m}});if(!b&&LATE&&T-LATE.at<1&&Math.hypot(LATE.s[0]-x,LATE.s[1]-y)<bd)b=LATE;return b}
function pickStar(x,y,touch){if(L.pp<.4)return null;var b=null,bd=touch?26:18;P.forEach(function(p){var s=S.toScr(p.star.w);if(!s)return;var d=Math.hypot(s[0]-x,s[1]-y);if(p.box&&p.vis>.4&&x>p.box[0]-4&&x<p.box[0]+p.box[2]+4&&Math.abs(y-p.box[1])<17)d=Math.min(d,7);if(focus&&p.cc!==focus)d+=8;if(d<bd){bd=d;b=p}});return b}
/* 二本の指(またはホイール)で空に近づく。いちばん引くと、甲板から見上げた元の眺めに戻る */
var fing={},pinch=null;function nF(){return Object.keys(fing).length}
function gap2(){var k=Object.keys(fing),a=fing[k[0]],b=fing[k[1]];return Math.hypot(a[0]-b[0],a[1]-b[1])||1}
function zoomTo(f,x,y){if(st!=='sky'||HOLD||!did.m)return;touchT=T;panTo=null;var a=S.toDir(x,y),f0=cam.tf;cam.tf=clamp(f,TALL?16:24,V.fov);if(cam.tf>V.fov*.985){if(f0<V.fov*.985)unfocus();return}
  if(TALL&&!scn){if(cam.tf<V.fov*.9){var a2=null,b2=-2;SC.forEach(function(c){c.S.forEach(function(q){var z=dot(q.w,a);if(z>b2){b2=z;a2=c}})});goScene(a2)}return}
  if(!focus&&cam.tf<V.fov*.76){var nf=areaAt(x,y)||nearFig();focus=nf.cc;turnOn(nf);learn('c');mets=[];flying={}}   /* 指で近づいても、国に入ったことにする */
  var k=1-cam.tf/f0,yy=Math.atan2(a[0],-a[2])*R2D,pp=Math.asin(clamp(a[1],-1,1))*R2D;if(k>0){cam.ty=toYaw(cam.ty+(yy-cam.ty)*k);cam.tp=toPitch(cam.tp+(pp-cam.tp)*k)}else if(!focus){cam.tp+=(V.sky-cam.tp)*clamp(-k*1.6,0,1)}cam.slow=null}
cv.addEventListener('wheel',function(e){e.preventDefault();zoomTo(cam.tf*Math.exp(clamp(e.deltaY,-60,60)*(e.ctrlKey?.012:.0032)),e.clientX,e.clientY)},{passive:false});
cv.addEventListener('pointerdown',function(e){PT=[e.clientX,e.clientY,T];if(st==='gate')return;touchT=T;panTo=null;fing[e.pointerId]=[e.clientX,e.clientY];if(nF()===2){pinch={d:gap2(),f:cam.tf};drag=null;return}if(nF()>2)return;drag={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,mv:0,touch:e.pointerType!=='mouse',m:pickMet(e.clientX,e.clientY,e.pointerType!=='mouse')};try{cv.setPointerCapture(e.pointerId)}catch(x){}});
cv.addEventListener('pointermove',function(e){PT=[e.clientX,e.clientY,T];if(fing[e.pointerId])fing[e.pointerId]=[e.clientX,e.clientY];if(pinch){if(nF()===2){var k2=Object.keys(fing),A=fing[k2[0]],B=fing[k2[1]];zoomTo(pinch.f*pinch.d/gap2(),(A[0]+B[0])/2,(A[1]+B[1])/2)}return}
  if(st==='sky'&&!HOLD&&!did.m){cv.style.cursor=onGuide(e.clientX,e.clientY)?'pointer':'';return}
  if(!drag){if(e.pointerType==='mouse'&&(st==='sky')&&!HOLD){var m=pickMet(e.clientX,e.clientY),s=m||!focus?null:pickStar(e.clientX,e.clientY),fg=m||focus?null:pickFig(e.clientX,e.clientY)||areaAt(e.clientX,e.clientY);hover=s;if(fg!==hovF)hovT=T;hovF=fg;hovM=T;if(m||s||fg){touchT=T;panTo=null}cv.style.cursor=m||s||fg?'pointer':'grab';if(s){s.la=Math.max(s.la,.6);s.laT=T+.9}}return}
  var dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;drag.mv=Math.max(drag.mv,Math.hypot(dx,dy));if(drag.mv<9||HOLD||(st!=='sky'&&st!=='roll'))return;cv.style.cursor='grabbing';var k=2*Math.atan(S.tan)*R2D/H;cam.slow=null;
  /* 動いた分だけ足していく。端で止まったあと、逆へ動かせばすぐ戻る */
  if(TALL&&scn){cam.ty-=(e.clientX-drag.x)*k/Math.max(.4,Math.cos(cam.pitch*D2R));cam.tp+=(e.clientY-drag.y)*k;drag.x=e.clientX;drag.y=e.clientY;return}if(did.c&&drag.mv>50)learn('d');cam.ty=toYaw(cam.ty-(e.clientX-drag.x)*k/Math.max(.5,Math.cos(cam.pitch*D2R)));cam.tp=toPitch(cam.tp+(e.clientY-drag.y)*k);drag.x=e.clientX;drag.y=e.clientY});
cv.addEventListener('pointerleave',function(){PT[2]=-99;hovF=null;hover=null});
function up(e){delete fing[e.pointerId];if(pinch){if(!nF()){pinch=null;if(TALL&&scn&&st==='sky'&&!HOLD)goScene(scn,{back:1})}drag=null;return}var d=drag;drag=null;cv.style.cursor='';if(TALL&&scn&&d&&(d.mv>=9||e.type==='pointercancel')){if(st==='sky'&&!HOLD)e.type==='pointercancel'?goScene(scn,{back:1}):swiped(e.clientX-d.sx,e.clientY-d.sy);return}if(!d||e.type==='pointercancel')return;if(d.mv>=9)return;tap(e.clientX,e.clientY,d.touch,d.m)}
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
function tap(x,y,touch,pm){
  if(HOLD&&st==='read'){var h=HOLD;if(!h.ui){h.rt=Math.max(h.rt,h.C.end);return}letGo();return}
  if(st!=='sky')return;
  if(!did.m){if(onGuide(x,y,touch))openPerson(GM.p,GM.s.slice(),'caught',GM);else if(GM&&GM.s)burst(GM.s[0],GM.s[1],16,[1,.88,.66],70);return}   /* 外したら、押すものの方が光ってこたえる */
  if(TALL&&scn){var s2=pickStar(x,y,touch);if(s2&&s2.star.sc===scn){var mm=pickMet(x,y,touch);if(!mm||mm===LATE||Math.hypot(mm.s[0]-x,mm.s[1]-y)>42){openPerson(s2,S.toScr(s2.star.w),'star');return}}}
  var m=pickMet(x,y,touch)||(pm&&(mets.indexOf(pm)>=0||pm===LATE)?pm:null);if(m){LATE=null;openPerson(m.p,m.s.slice(),'caught',m);return}
  /* 全体の空では国を選ぶ。一人を選べるのは、国に入ってから */
  if(TALL){if(scn){burst(x,y,6,[.8,.88,1],22);return}var dd=S.toDir(x,y),bs=null,bb=-2;SC.forEach(function(c){c.S.forEach(function(q){var z=dot(q.w,dd);if(z>bb){bb=z;bs=c}})});if(bs)goScene(bs);return}
  if(focus){var s=pickStar(x,y,touch);if(!s)unfocus();else if(s.cc!==focus)setFocus(s.cc);else openPerson(s,S.toScr(s.star.w),'star');return}
  var g=L.pp>.4&&(pickFig(x,y)||areaAt(x,y));if(g){setFocus(g.cc);return}
  burst(x,y,6,[.8,.88,1],22)}
/* 船を押しても乗れる。まだ読み込み中なら、押したことを覚えておき、整いしだい乗せる */
var boardOK=0,want=0;
function board(){if(st!=='gate')return;if(boardOK&&ready)enter();else if(!want){want=1;$('bGo').classList.add('wait');snd('scene','sea');snd('start');if(muted)snd('muted',true)}}
$('bGo').addEventListener('click',board);cv.addEventListener('click',board);$('bSkip').addEventListener('click',skip);
$('bWrite').addEventListener('click',function(){openWrite()});$('bLet').addEventListener('click',function(){letGo()});
$('bNext').addEventListener('click',function(){if(st==='gate'){enter();skip();return}if(st!=='sky')return;if(GM&&GM.s){openPerson(GM.p,GM.s.slice(),'caught',GM);return}var p=nextPerson(focus);openPerson(p,starScr(p),'star')});
/* ドラッグの代わりに矢印で見渡し、+ と - で近づく */
document.addEventListener('keydown',function(e){if(st!=='sky'||HOLD||!did.m||e.metaKey||e.ctrlKey||e.altKey)return;var d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
  if(d&&TALL&&scn){e.preventDefault();touchT=T;swiped(-d[0]*99,d[1]*99);return}
  if(d){e.preventDefault();touchT=T;panTo=null;cam.slow=null;var z=cam.tf/V.fov;cam.ty=toYaw(cam.ty+d[0]*12*z);cam.tp=toPitch(cam.tp+d[1]*7*z);look1=T+1.2}
  else if(e.key==='+'||e.key==='='||e.key==='-'){e.preventDefault();zoomTo(cam.tf*(e.key==='-'?1.25:.8),W/2,H*.42)}});
/* スマホの「戻る」は、開いているものを一つ閉じるだけにする。書いている途中でサイトの外へ出さない */
var hd=history.state&&history.state.sg|0||0,hOut=0,hT=0;
function depth(){return(focus&&!TALL?1:0)+(st==='list'||st==='write'||st==='turn'||(HOLD&&!HOLD.closing)?1:0)}
function tellBack(){var d=depth();if(hOut)return;if(hd<d){hT=0;while(hd<d)history.pushState({sg:++hd},'')}else if(hd>d){if(!hT)hT=T+.5;else if(T>hT){hT=0;hOut=1;history.go(d-hd)}}else hT=0}
function goUp(){if(st==='write')ED.dismiss();else if(st==='list')closeList();else if(HOLD&&!HOLD.closing)letGo();else if(focus&&!TALL&&st==='sky')unfocus()}
addEventListener('popstate',function(e){hd=e.state&&e.state.sg|0||0;if(hOut){hOut=0;return}for(var i=0;i<2&&depth()>hd;i++)goUp()});
document.addEventListener('touchstart',function(){},{passive:true});   /* iPhone で、押した瞬間の見た目を効かせる */
document.addEventListener('keydown',function(e){if(e.key!=='Escape'||st==='write')return;if(st==='list')closeList();else if(HOLD&&HOLD.ui)letGo();else if(focus&&!TALL)unfocus();else skip()});
var muted=store('mute')===true;function showMute(){$('bSnd').setAttribute('aria-pressed',muted?'false':'true')}showMute();
$('bSnd').addEventListener('click',function(){muted=!muted;store('mute',muted);showMute();snd('muted',muted)});

/* ---------- 一枚ごと ---------- */
/* 縦の画面では、海と手すりは足もとに残したまま、星だけが近づいてくる。旗竿が星座に重ならない向きまで、足もとをゆっくり振る */
var SG={k:0,yaw:0,pitch:0,fov:0};
function stage(dt,v){if(!TALL||L.mode!=='deck'){S.stage=null;return}var on=scn&&st!=='coda',hf=Math.atan(Math.tan(V.fov*D2R/2)*W/H)*R2D;
  if(on){if(SG.k<.001){SG.yaw=cam.yaw;SG.pitch=cam.pitch;SG.fov=cam.fov}SG.k=1;var r=1-Math.exp(-dt*1.3),ty=Math.max(4,hf-14.5)+(cam.yaw)*.05;SG.yaw+=(ty-SG.yaw)*r;SG.pitch+=(V.sky-SG.pitch)*r;SG.fov+=(V.fov-SG.fov)*r}
  else SG.k*=Math.exp(-dt*1.6);
  if(goK){var b=Math.sin(3.14159*eio((T-goT)/2.1));if(T-goT>2.1)goK=0;else v.fov=Math.min(V.fov,v.fov*(1+goK*b))}
  if(SG.k<.004){SG.k=0;S.stage=null;return}var k=SG.k;S.stage={yaw:lerp(cam.yaw,SG.yaw,k),pitch:lerp(cam.pitch,SG.pitch,k),fov:lerp(cam.fov,SG.fov,k)}}
/* 星座のまわりに、国の色をうすく漂わせる */
function haze(){if(!TALL)return;SC.forEach(function(c){c.up+=((c===scn&&st==='sky'?1:0)-c.up)*.045;if(c.up<.02)return;var k=c.up*L.pp*(1-L.dim)*.011;c.S.forEach(function(s,i){var q=S.toScr(s.w);if(q)S.point(q[0],q[1],(mob?17:20)*(i%3===0?1.25:.9),c.f.col[0],c.f.col[1],c.f.col[2],k)})})}
function A3(c,k){return[c[0]*k,c[1]*k,c[2]*k]}
var AK=+Q.get('ak')||.024,CFG={lamp:.112,flood:.10,str:.17,night:2.6,stern:4.5,spill:.085,ship:.27};
function deckOpt(card){if(!deckJ)return null;var G=deckJ.groups;function c(g,k){var z=G[g];return A3(z.color,z.S*k)}
  var on=card?0:1;return{lamp:c('lamps',CFG.lamp*L.lamps*on),flood:c('flood',CFG.flood*L.flood*on),string:c('string',CFG.str*L.str*on),night:c('night',CFG.night*(card?1.1:(.55+.45*L.sky)*(1-.8*Math.max(L.lamps,L.flood,L.str*.6)))),stern:c('stern',CFG.stern*(card?.13:(.62-.34*sm(1.6,6.5,L.lim))*L.stern)),spill:A3([1,.72,.44],CFG.spill*(L.flood*.55+L.lamps*.25+L.str*.2)*on+.004)}}
function render(o){
  var g=L.mode!=='deck',c=o.cardMode;
  S.draw({t:T,seaT:simT,adv:g?0:adv,eye:g?9:15,sky:c?1:L.sky,mw:c?.013:L.mw*(1-.50*L.pp),lim:c?8.2:L.lim,starGain:c?.42:.95,pp:c?0:L.pp,bg:.30,starPx:c?1.0:(short?.8:mob?(W<350?.82:.95):1),bloom:.32,bloomTh:.12,exposure:L.expo+(L.flash||0)*1.6,fade:o.fade,vig:c?.55:.75,dim:o.dim,hole:o.hole,area:c||g||TALL?0:AK*L.pp*L.ar*(1-L.dim),
    ship:g?ship:null,shipGain:CFG.ship,deck:g?null:deckOpt(c),deckA:c?1:L.da,texts:o.texts,gathers:o.gathers,grainT:T})}
/* 船尾灯: 消灯の時に、ほかの灯りと一緒に落ちる */
function drawStern(){var b=deckJ&&deckJ.sternLight;if(!b||L.stern<.004)return;var d=Math.hypot(b[0],b[1],b[2]),s=S.toScr([b[0]/d,b[1]/d,b[2]/d],true);if(!s)return;var z=H*.030/d/S.tan,k=L.stern*L.da*L.da*(1-.55*L.dim)*(1-.82*sm(1.6,6.5,L.lim))*(.97+.03*Math.sin(T*1.7));
  S.point(s[0],s[1],z*.42,1,.88,.70,.95*k);S.point(s[0],s[1],z*1.9,1,.76,.50,.045*k)}
function drawBulbs(){drawStern();if(!deckJ||L.str<.004)return;var B=deckJ.string,n=B.length;for(var i=0;i<n;i++){var b=B[i],d=Math.hypot(b[0],b[1],b[2]),s=S.toScr([b[0]/d,b[1]/d,b[2]/d],true);if(!s||s[0]<-40||s[0]>W+40||s[1]<-40||s[1]>H+40)continue;
    var z=clamp(H*.030/d/S.tan,.55,3.4),k=L.str*(.92+.08*Math.sin(T*2.3+i*1.7));S.point(s[0],s[1],z*.8,1,.72,.40,3.4*k);S.point(s[0],s[1],z*3.2,1,.55,.22,.06*k)}
  var R=[];for(i=0;i<n;i++){b=B[i];d=Math.hypot(b[0],b[1],b[2]);s=S.toScr([b[0]/d,(b[1]+.10)/d,b[2]/d],true);if(s)R.push([s[0],s[1],.8,.5,.36,.2,.07*L.str]);else if(R.length>1){S.ribbon(R);R=[]}else R=[]}if(R.length>1)S.ribbon(R)}
function ease(k,to,v,dt){L[k]+=(to-L[k])*(1-Math.exp(-dt*v))}
var here=$('here'),hereOn='',oneT=0,fAvg=16,fN=0,ready=false;
function frame(now){
  requestAnimationFrame(frame);if(S.lost||document.hidden)return;now/=1000;var dt=Math.min(.05,now-last||.016),raw=(now-last)*1000;last=now;T+=dt;
  /* 重い端末では、描く細かさを自動で下げる */
  var i;if(ready&&raw<200){fAvg+=(raw-fAvg)*.05;fN++;var q0=q;if(fN>70&&fAvg>23&&q>.6){if(qUp)qMax=q-.01;q=q>.85?.8:q>.7?.68:.55;fN=0;fAvg=16}else if(fN>480&&fAvg<17.6&&q<1){var qn=q<.6?.68:q<.7?.8:1;if(qn<=qMax){q=qn;qUp=1}fN=0}if(q!==q0)S.resize(W,H,Math.min(devicePixelRatio||1,dprMax),q)}
  if(after.length){after.sort(function(a,b){return a[0]-b[0]});while(after.length&&after[0][0]<=T)after.shift()[1]()}
  slow+=(slowTo-slow)*(1-Math.exp(-dt*(slowTo<slow?7:2.2)));if(slow<.002)slow=0;var sd=dt*slow;simT+=sd;adv+=sd*7.2;
  /* 視線 */
  if(L.mode!=='deck'){ /* 海の上: 船がゆっくり進み、視線がそれを追う */
    var gt=st==='gate'?0:clamp((T-t0)/GO,0,1),e=eio(gt*.5)*2;ship.D=(ship.D0||400)*(1-(RM?0:.52)*Math.pow(gt,2.1));ship.x+=dt*(st==='gate'?.95:.4)*(ship.x<120?1:0);var by=Math.atan2(ship.x,ship.D0||400)*R2D;cam.yaw=by*.92-1.2;cam.pitch=V.gate-(RM?0:gt*gt*4.5);cam.fov=V.gfov;L.fade=ready?(st==='gate'?Math.min(1,L.fade+dt*.7):1-sm(.55,1,gt)):0;void e;
    L.lim=5.6;L.sky=.95;L.mw=.0085}
  else{if(st!=='coda'&&!(TALL&&scn))cam.ty=toYaw(cam.ty);var kv=cam.slow!=null?cam.slow*2.2:(drag?16:5.5);cam.yaw+=(cam.ty-cam.yaw)*(1-Math.exp(-dt*kv));cam.pitch+=(cam.tp-cam.pitch)*(1-Math.exp(-dt*kv));cam.fov+=(cam.tf-cam.fov)*(1-Math.exp(-dt*(cam.slow!=null?kv:pinch?18:7)));if(L.fadeTo!=null){L.fade=Math.min(L.fadeTo,L.fade+dt*(L.fadeV||1))}}
  ['lamps','flood','str','stern'].forEach(function(k){if(L[k+'T']!=null){ease(k,L[k+'T'],14,dt);if(L[k]<.003)L[k]=0}});
  if(L.rise!=null){var r=T-L.rise;L.lim=lerp(-1.7,9.2,Math.pow(clamp(r/3.6,0,1),.66));L.sky=lerp(.42,1,sm(0,3.2,r));L.mw=.022*sm(1.0,4.6,r)}
  L.mets+=((st==='write'||st==='coda'||st==='list'?0:1)-L.mets)*(1-Math.exp(-dt*4));L.dim+=(L.dimTo-L.dim)*(1-Math.exp(-dt*3.2));L.flash=(L.flash||0)*Math.exp(-dt*3.4);L.da+=clamp(L.daT-L.da,-dt/3.6,dt/2.4);L.pp+=(L.ppT-L.pp)*(1-Math.exp(-dt*1.5));L.ar+=(L.arT-L.ar)*(1-Math.exp(-dt*1.4));
  if(st!=='sky'||HOLD){litAt=lit?Math.max(litAt,T+4.5):T+1;panTo=null}if(nF())touchT=T;
  if(hovF&&did.m&&st==='sky'&&!HOLD&&!focus&&!drag){if(T-hovM>14)hovF=null;else{litAt=Math.max(litAt,T+3.2);if(hovF!==lit&&T-hovT>.13)turnOn(hovF)}}   /* 触れている国がともる */
  if(st==='sky'&&!HOLD&&did.m&&L.ppT&&(!GP||T>GP.at-.4))L.arT=1;stepGuide();
  if(did.m&&!did.c&&st==='sky'&&!focus&&!HOLD){nextAt=Math.max(nextAt,T+1);if(lit)litAt=Math.max(litAt,T+4.5)}   /* 最初の一つを押すまでは、国を一つともしたまま待つ */
  var cw=stepCoach();stepArea(dt);
  /* 画面の下に置くものは、いつも一つだけ */
  var so=st==='sky'&&!HOLD&&did.m&&(did.c||focus)&&L.pp>.6&&!cw&&!GP&&!tipOn&&!$('toast').classList.contains('on')?(focus&&!TALL?2:1):0;if(so!==oneOn&&(!so||!oneT||T>oneT)){if(so&&oneOn){oneOn=0;oneT=T+.35}else{oneOn=so;if(so)bOne.textContent=so===2?'Back to everyone':'Read everyone\u2019s messages'}bOne.classList.toggle('on',!!oneOn);bOne.inert=!oneOn}
  var tc=$('top').classList,ti=!tc.contains('on')||tc.contains('low'),ni=st==='list'||st==='write'||!!(HOLD&&!HOLD.closing);if($('top').inert!==ti)$('top').inert=ti;if($('bNext').inert!==ni)$('bNext').inert=ni;tellBack();
  var hr=focus&&st==='sky'&&!HOLD?focus:'',hk=hr&&TALL&&scn?hr+scn.i:hr;if(hk!==hereOn){hereOn=hk;if(hr){here.textContent=FIG[hr].name;if(TALL&&scn&&scn.of>1)here.appendChild(el('small','',scn.n+'/'+scn.of));here.style.color=FIG[hr].tint}here.classList.toggle('on',!!hr);here.classList.toggle('go',TALL);here.inert=!TALL||!hr;if(hr)here.setAttribute('aria-label',FIG[hr].name+(TALL?'. Choose a country':''))}
  var sw=RM?0:1,v=S.view;v.yaw=cam.yaw;v.pitch=cam.pitch;v.fov=cam.fov;v.swR=sw*(Math.sin(simT*.53)*.85+Math.sin(simT*.31+1.2)*.5)*(L.mode==='deck'?1:.18);v.swP=sw*Math.sin(simT*.41+.7)*.42*(L.mode==='deck'?1:.12);if(cam.fov<V.fov){var zs=lerp(.35,1,clamp((cam.fov/V.fov-.4)/.6,0,1));v.swR*=zs;v.swP*=zs}v.roll=0;stage(dt,v);S.setCam();
  S.begin();if(L.mode==='deck')drawBulbs();drawFigs(dt);
  stepTour();haze();if(TALL&&st==='sky'&&!focus&&!HOLD&&!drag&&!nF()&&cam.tf>V.fov*.985){cam.ty*=Math.exp(-dt*2.2);cam.tp+=(V.sky-cam.tp)*(1-Math.exp(-dt*2.2))}   /* 縦の画面では、手を離せば正面へ戻る。どの国も、いつも画面の中 */
  /* 流れてくる調子 */
  if(st==='sky'&&!HOLD&&L.mode==='deck'){if(!TALL&&!focus&&L.ppT&&did.m){
      if(drag&&drag.mv>=9||T<look1||(cam.tf<V.fov*.9&&T-touchT<2)){GP=null;turnOn(nearFig())}else if(GP){if(T>GP.at){var gf=FIG[GP.p.cc];GP=null;turnOn(gf)}}else if(T>litAt&&!mets.length&&!nF()){var nf=nextFig(),aw=panTo!=null?Math.abs(panTo-cam.ty)/7*.55:0;if(nf)turnOn(nf,aw);else litAt=T+5}
      if(panTo!=null){var pd=panTo-cam.ty;cam.ty+=clamp(pd,-6.5*dt,6.5*dt);if(cam.slow==null)cam.slow=.7;if(Math.abs(pd)<.05||toYaw(panTo)!==panTo){panTo=null;cam.slow=null}}
      if(lit&&T>nextAt&&T<litAt-2.2&&mets.length<(W<900?1:2)){var hy=Math.atan(S.tan*W/H)*R2D*.62,ok=spawn({yaw:clamp(lit.my-cam.yaw+(Math.random()-.5)*14,-hy,hy)});nextAt=T+(ok?3.4:.25)}}
    }
  stepMets(sd,dt);
  /* 名前 */
  var bx=[],hide=HOLD||st==='write',zn=focus?1:sm(.74,.60,cam.fov/V.fov);mets.forEach(function(m){if(m.named&&m.s&&m.f>.1)bx.push([m.s[0]-24,m.s[1],S.labelW(m.p.id)+60])});FIGS.forEach(function(f){if(f.lp)bx.push([f.lp[0],f.lp[1]+14,f.lp[2]])});
  var airy=T<rollT,gx=airy?14:0,gy=airy?(mob?30:26):TALL?14.5:16;   /* 点呼の間は、読める数だけ間をあけて名前を出す */
  function free(x,y,w){if(x<6||x+w>W-4||y<58||y>H-70)return false;for(var j=0;j<bx.length;j++){var b=bx[j];if(x<b[0]+b[2]+gx&&x+w+gx>b[0]&&Math.abs(y-b[1])<gy)return false}for(j=0;j<near.length;j++){b=near[j];if(b[0]>x-3&&b[0]<x+w+3&&Math.abs(b[1]-y)<9)return false}return true}
  var near=[];P.forEach(function(p){p.s=S.toScr(p.star.w);if(p.s&&zn>.05&&p.s[0]>-20&&p.s[0]<W+20)near.push(p.s)});
  P.forEach(function(p,i){var here2=TALL&&scn?p.star.sc===scn:null,mine=here2!=null?here2&&T>scn.at:focus?p.cc===focus:!!lit&&p.cc===lit.cc,on=T<p.laT||(mine&&(focus||zn>.05)&&L.pp>.3),fg=FIG[p.cc],em=here2!=null?(here2?1:.1):focus?(p.cc===focus?1:.1):1,k=i*4,kc=(512+i)*4,w=wrote.indexOf(i)>=0;p.la+=((on?(T<p.laT||focus?1:zn):0)-p.la)*(1-Math.exp(-dt*(on?7:2.6)));p.glow*=Math.exp(-dt*1.1);p.flash*=Math.exp(-dt*1.4);
    S.ppl[k]=clamp(255*Math.max(p.la*.55*(1-L.pp*.6),p.glow,w?.6:0),0,255);S.ppl[k+1]=p.lit?(w?200:110):0;S.ppl[k+2]=255*clamp(Math.max(p.flash,hover===p?.35:0),0,1);if(TALL)p.up=(p.up||0)+((here2?1:0)-(p.up||0))*(1-Math.exp(-dt*2.4));
    S.ppl[k+3]=255*clamp(Math.max(lerp(p.rest*fg.se,1,TALL?p.up:fg.up||0),p.flash)*(1-.75*L.dim),0,1);for(var ci=0;ci<3;ci++)S.ppl[kc+ci]=lerp(CREAM[ci],fg.sr[ci]*255,TALL?p.up*.9:fg.cm);
    var s=p.s;p.box=null;if(p.la<.05)p.pos=p.ord[0];if(p.la<.02||hide||!s||s[0]<0||s[0]>W||s[1]<56||s[1]>H){p.vis=0;return}
    var lw=S.labelW(i),g=mob?9:10,at4=[[s[0]+g,s[1]+.5],[s[0]-g-lw,s[1]+.5],[s[0]-lw/2,s[1]+17],[s[0]-lw/2,s[1]-16]],q=-1;if(TALL)at4.push([s[0]+5,s[1]-13],[s[0]+5,s[1]+14],[s[0]-5-lw,s[1]-13],[s[0]-5-lw,s[1]+14]);for(var j=0,jn=TALL?9:4;j<jn;j++){var z=j>4?j-1:j?p.ord[j-1]:p.pos;if(free(at4[z][0],at4[z][1],lw)){q=z;break}}
    if(q>=0){if(q!==p.pos){p.pos=q;p.vis*=.25}bx.push([at4[q][0],at4[q][1],lw])}p.vis+=((q>=0?1:0)-p.vis)*(1-Math.exp(-dt*(q>=0?9:14)));if(p.vis<.03)return;var c=at4[p.pos];p.box=[c[0],c[1],lw];S.label(i,c[0],c[1],w?[1,.86,.64]:[.97,.96,.94],p.la*p.vis*.96*(1-L.dim)*lerp(.25,1,em))});S.touchPeople();
  if(CODA){CODA.t+=dt;if(CODA.end)CODA.end+=dt;var ck=sm(.8,2.4,CODA.t)*(CODA.end?1-sm(0,1.4,CODA.end):1),bl=['Alnitak','Alnilam','Mintaka'].map(function(n){return S.named[n]&&S.toScr(S.named[n].w)});bl.forEach(function(s,i){if(!s)return;var k=ck*sm(1+i*.45,2.2+i*.45,CODA.t);S.point(s[0],s[1],1.35,1,.92,.78,2.1*k);S.point(s[0],s[1],4.6,1,.76,.48,.05*k)});if(CODA.end>1.6)CODA=null}
  stepHold(dt);stepGathers(dt);stepSparks(dt);ED.step(dt);
  var tx2=[];if(HOLD&&!HOLD.gone){tx2.push({b:HOLD.b,tau:HOLD.rt,out:HOLD.closing?clamp(HOLD.closing/(HOLD.fadeOnly?.7:.85),0,1):0})}
  render({fade:L.fade,dim:L.dim*.86,hole:L.hole,texts:tx2,gathers:gathers.map(function(g){return{g:g.g,k:g.k,to:g.to,col:g.col}})});
}

/* 他のアプリへ移っている間に、端末が絵の記憶を捨てることがある。戻ったら、同じ空の続きから始める */
var qMax=1,qUp=0;
function comeBack(){if(!S.lost||document.hidden)return;if(st==='write'&&cur)drafts[cur.name]=ED.get().text;var who=(st==='write'||HOLD)&&cur&&cur.p?cur.p.id:-1;try{sessionStorage.setItem('sg.back',JSON.stringify({at:Date.now(),st:st,who:who,drafts:drafts,sent:codaDone?1:0}))}catch(e){}location.reload()}
document.addEventListener('visibilitychange',function(){setTimeout(comeBack,350)});cv.addEventListener('webglcontextlost',function(){setTimeout(comeBack,900)});
var BACK=null;try{BACK=JSON.parse(sessionStorage.getItem('sg.back'));sessionStorage.removeItem('sg.back');if(!BACK||Date.now()-BACK.at>6e5||BACK.st==='gate')BACK=null}catch(e){}
function resume(){$('gate').classList.add('off');$('gate').hidden=true;t0=T;L.deck=1;L.mode='deck';cam.yaw=cam.ty=0;cam.pitch=cam.tp=V.sky;cam.fov=cam.tf=V.fov;L.lamps=L.flood=L.str=L.stern=0;L.fade=0;L.fadeTo=1;L.fadeV=.9;L.rise=T-9;L.daT=1;st='sky';linkUp();nextAt=T+1.2;$('bSkip').hidden=true;$('top').classList.add('on');$('top').inert=false;
  Object.keys(BACK.drafts||{}).forEach(function(k){drafts[k]=BACK.drafts[k]});if(P[BACK.who]){nextAt=T+9;at(.9,function(){call(P[BACK.who])})}else if(BACK.sent)at(1.6,coda);var go=function(){removeEventListener('pointerdown',go,true);snd('start');if(muted)snd('muted',true);snd('scene','stars')};addEventListener('pointerdown',go,true)}

/* ---------- 読み込み ---------- */
function img(u){return new Promise(function(ok,no){var i=new Image();i.decoding='async';i.onload=function(){(i.decode?i.decode():Promise.resolve()).then(function(){ok(i)},function(){ok(i)})};i.onerror=no;i.src=u})}
function json(u){return fetch(u).then(function(r){if(!r.ok)throw 0;return r.json()})}
var big=!phone&&Math.max(screen.width,screen.height)*(devicePixelRatio||1)>1600,fine=big||(devicePixelRatio>=2&&S.maxTex>=8192),v='?v='+(document.documentElement.getAttribute('data-v')||'1');
var fontAll=document.fonts?Promise.all(['200 40px Nunito','300 40px Nunito','400 20px Nunito','500 16px Nunito','400 20px "Zen Maru Gothic"'].map(function(f){return document.fonts.load(f,'Aあ')})).catch(function(){}):Promise.resolve(),fontIn=0;fontAll.then(function(){fontIn=1});
var fonts=Promise.race([fontAll,new Promise(function(r){setTimeout(r,1500)})]);
var shipP=Promise.all([json('img/ship.json'+v),img('img/ship-lit-1920.webp'+v),img('img/ship-night-1920.webp'+v)]).then(function(a){shipJ=a[0];shipJ.tex=a[1].naturalWidth;S.setImage('shL',a[1],true);S.setImage('shN',a[2],true);S.has.ship=true;setShip()}).catch(function(e){if(Q.get('debug'))console.warn('ship',e)});
var deckP=Promise.all([json('img/deck.json'+v),img('img/deck-a-3072.webp'+v),img('img/deck-b-1536.webp'+v),img('img/deck-c-1536.webp'+v)]).then(function(a){deckJ=a[0];S.setImage('dkA',a[1]);S.setImage('dkB',a[2]);S.setImage('dkC',a[3]);S.has.deck=true}).catch(function(e){if(Q.get('debug'))console.warn('deck',e)});
/* まず軽い絵ですぐ始められるようにし、細かい絵は後ろで読んで、動きの邪魔にならない時に差し替える */
function finer(u,put){img(u+v).then(function(i){(function go(){if(st==='gate'||(st==='sky'&&!HOLD&&!drag&&!mets.length))put(i);else setTimeout(go,500)})()},function(){})}
Promise.all([shipP,deckP]).then(function(){if(big)finer('img/ship-lit-3840.webp',function(i){if(st!=='gate'||!shipJ)return;S.setImage('shL',i,true);shipJ.tex=i.naturalWidth;setShip()});
  if(fine)finer('img/deck-a-5120.webp',function(i){S.setImage('dkA',i)});if(!phone)finer('img/deck-b-3072.webp',function(i){S.setImage('dkB',i)});if(big)finer('img/deck-c-3072.webp',function(i){S.setImage('dkC',i)})});
ED=window.SGCard({isCJ:isCJ,clean:clean,snd:snd,link:letterURL,copy:copy,caption:FACT.card,canShare:!!navigator.share&&Q.get('noshare')!=='1',onName:function(n){store('me',n)},onClose:wroteBack,onSent:leave});
if(LETTER){$('gK').textContent='For '+LETTER.to;$('gT').textContent=(LETTER.from||'A shipmate')+' wrote to you.';$('gP').textContent='The words are waiting in the stars that were above our ship.';$('gGo').textContent='Read it'}
document.body.classList.add('is-loading');
/* 書体が遅れて届いたら、星の名前を描き直す。書いている最中なら、閉じるまで待つ */
function reType(){if(st==='write'){setTimeout(reType,400);return}layout()}
Promise.all([fonts,shipP]).then(function(){layout();ready=true;if(!fontIn)fontAll.then(reType);fN=0;document.body.classList.remove('is-loading');document.body.classList.add('ready');requestAnimationFrame(function(n){last=n/1000;frame(n)})});
Promise.all([fonts,shipP,deckP]).then(function(){boardOK=1;if(BACK&&!LETTER){var w8=setInterval(function(){if(ready){clearInterval(w8);resume()}},30);return}if(want||Q.get('go')==='1')setTimeout(enter,want?30:200)});
var rz=0;addEventListener('resize',function(){if((st==='write'||st==='list')&&Math.abs(innerWidth-W)<2)return;ED.relayout();clearTimeout(rz);rz=setTimeout(function(){if(!ready)return;var sky=cam.tp>5;layout();if(L.mode==='deck'){cam.tf=V.fov;cam.tp=sky?V.sky:V.deck;if(!sky)cam.ty=sideYaw();if(focus&&sky)setFocus(focus)}},120)});
addEventListener('hashchange',function(){var n=readLetter();if(n)location.reload()});
if(Q.get('debug')==='1')window.__sg={SC:SC,scn:function(){return scn&&scn.i},go:function(i){goScene(SC[i])},S:S,L:L,cam:cam,V:V,CFG:CFG,P:P,ship:ship,st:function(){return st},T:function(){return T},mets:function(){return mets},hold:function(){return HOLD},open:function(i,f){openPerson(P[i],f||[W*.6,H*.3],'caught')},skip:skip,enter:enter,coda:coda,call:call,q:function(){return q},fps:function(){return 1000/fAvg},letter:letterURL,back:cardBack,FIGS:FIGS,focus:setFocus,unfocus:unfocus,lit:function(){return lit&&lit.name},did:function(){return did},guide:function(){return GM},streaks:function(){return streaks},lim:function(){return yawLim()},area:function(x,y){var f=areaAt(x,y);return f&&f.name},focused:function(){return focus},on:function(c){turnOn(FIG[c])},ed:function(){return ED},write:openWrite,letGo:letGo,set:function(k,v){L[k]=v}};
})();
