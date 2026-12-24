/*
 * カードに直接書く。見えているものが、そのまま相手に届く。
 * カードは常に 540x675 の箱として組み、画面には拡大縮小して置く。
 *   → 行の折り返しが、書き出す絵(1080x1350)と必ず一致する。iPhone が入力欄へ勝手に寄ることもない。
 * 使い方: var c=SGCard(opts); c.open({to,quote,from,text,back}); 毎フレーム c.step(dt)
 */
(function(){
'use strict';
var CW=540,CH=675,TW=422,TX=(CW-TW)/2,MAX=280;                     /* 箱の大きさと、言葉の幅 */
var Y_TO=150,Y_NM=203,Y_TX=240,Y_CP=650,FS1=25,FS0=15,ROOM=312;     /* 置く高さ(基線)、言葉の大きさの上限と下限、言葉に使う高さ */
var FAM='Nunito,"M PLUS Rounded 1c","Zen Maru Gothic",sans-serif',CJF='"Zen Maru Gothic",Nunito,sans-serif';
var START=['Do you remember\u2026','When can we meet?'];   /* 二つだけ。思い出すことと、また会うこと */
function clamp(v,a,b){return v<a?a:v>b?b:v}
function el(tag,cls,o){var e=document.createElement(tag);if(cls)e.className=cls;for(var k in o||{}){if(k==='text')e.textContent=o[k];else e.setAttribute(k,o[k])}return e}

window.SGCard=function(opts){
  var isCJ=opts.isCJ,clean=opts.clean,snd=opts.snd||function(){},RM=matchMedia('(prefers-reduced-motion: reduce)'),IOS=!!(window.CSS&&CSS.supports('-webkit-touch-callout','none'));
  var FH={w:innerWidth,h:innerHeight};function tallest(){var a=document.activeElement;if(innerWidth!==FH.w||!a||!/^(INPUT|TEXTAREA)$/.test(a.tagName))FH={w:innerWidth,h:innerHeight}}addEventListener('resize',tallest);   /* キーボードが出ると画面ごと縮むブラウザ(アプリの中のものに多い)のために、出る前の高さを覚えておく */
  var on=false,O={to:'',quote:''},L=null,k=1,slide=0,kb=false,sw=false,bare=false,qOff=false,BH=0,AV=0,TOP=0,sc=0,kbT=0,kbH=0,guess=0,gT=0,gl=0,asked=false,kept=false,busy=false,SEND='',typed=0,prev='',closeT=0;

  /* ---------- 部品 ---------- */
  var root=el('div','ed',{id:'ed',role:'dialog','aria-modal':'true','aria-label':'Write a card'});root.hidden=true;
  var x=el('button','ed-x',{type:'button','aria-label':'Close'}),inn=el('div','ed-in'),q=el('p','ed-q'),hd=el('p','ed-hd',{'aria-hidden':'true'}),box=el('div','ed-box'),glow=el('i','ed-glow',{'aria-hidden':'true'}),rise=el('div','ed-rise'),sl=el('div','ed-sl'),cd=el('div','ed-card');
  var bk=el('canvas','ed-bk',{width:1080,height:1350,'aria-hidden':'true'}),gr=el('div','ed-gr',{'aria-hidden':'true'}),pTo=el('p','ed-to',{text:'To'}),pNm=el('p','ed-nm');
  var ln=el('div','ed-ln',{'aria-hidden':'true'}),tx=el('textarea','ed-tx',{maxlength:MAX,rows:1,enterkeyhint:'enter',spellcheck:'true',autocomplete:'off'}),pr=el('div','ed-pr',{'aria-hidden':'true'}),pr2=el('div','ed-pr',{'aria-hidden':'true'});
  var sg=el('label','ed-sg'),dash=el('span','',{text:'\u2014\u00a0'}),nm=el('input','ed-in-nm',{type:'text',maxlength:40,placeholder:'your name','aria-label':'Your name',autocomplete:'given-name',enterkeyhint:'done',spellcheck:'false'});
  var cp=el('p','ed-cp',{text:opts.caption||''}),fx=el('canvas','ed-fx',{width:1080,height:1350,'aria-hidden':'true'});
  var ui=el('div','ed-ui'),st=el('div','ed-st',{role:'group','aria-label':'Ways to begin'}),go=el('div','ed-go'),bGo=el('button','pill',{type:'button'}),row=el('div','ed-row'),bLink=el('button','quiet',{type:'button',text:'Copy link'}),bSave=el('button','quiet',{type:'button',text:'Save picture'}),note=el('p','ed-n',{role:'status'});
  sg.append(dash,nm);cd.append(bk,gr,pTo,pNm,ln,tx,sg,cp,pr,pr2,fx);sl.append(cd);rise.append(sl);box.append(rise,glow);
  START.forEach(function(s){var b=el('button','',{type:'button',text:s});b.addEventListener('click',function(){begin(s)});st.append(b)});
  row.append(bLink,bSave);go.append(bGo,row,note);ui.append(st,go);inn.append(q,hd,box,ui);root.append(inn,x);document.body.appendChild(root);
  bLink.hidden=!opts.canShare;bSave.hidden=!!opts.canShare;   /* 送るボタンの下に置くのは、もしもの時の一つだけ */

  /* ---------- 測る ---------- */
  var mc=document.createElement('canvas').getContext('2d');
  function wide(t,font){mc.font=font;return mc.measureText(t).width}
  /* 行の箱の上端から基線までの距離。画面の文字と、書き出す絵の文字を同じ高さに置くため */
  function base(font,lh){pr2.style.cssText='font:'+font+';line-height:'+lh+'px;white-space:nowrap';pr2.textContent='x';var b=el('span');b.style.cssText='display:inline-block;width:1px;height:0';pr2.append(b);var r=pr2.getBoundingClientRect(),s=cd.getBoundingClientRect().width/CW||1;return(b.getBoundingClientRect().bottom-r.top)/s}
  function txFont(fs,cj){return(cj?'400 ':'350 ')+fs+'px '+(cj?CJF:FAM)}
  function css(e,fs,lh,cj){e.style.font=txFont(fs,cj);e.style.lineHeight=lh+'px'}
  /* 言葉の長さに合わせて、読める範囲で少しずつ小さくする */
  function fit(t,cj){var fs,lh,n;pr.textContent=t?(/\n$/.test(t)?t+'\u200b':t):'\u200b';pr.style.width=TW+'px';for(fs=FS1;fs>=FS0;fs-=1){lh=fs*(cj?1.74:1.6);css(pr,fs,lh,cj);n=Math.max(1,Math.round(pr.offsetHeight/lh));if(n*lh<=ROOM)break}return{fs:Math.max(fs,FS0),lh:lh,n:n}}
  /* 段落ごとに、行数を変えないまま幅を詰める。最後の行に一語だけ残るのを防ぐ */
  function balance(t,f,cj){ln.textContent='';css(ln,f.fs,f.lh,cj);var mx=0,n=0;t.split('\n').forEach(function(s){var p=el('p');p.textContent=s||'\u200b';ln.append(p);p.style.width=TW+'px';var h=Math.round(p.offsetHeight/f.lh);if(h>1){var lo=TW*.45,hi=TW,i,m;for(i=0;i<11;i++){m=(lo+hi)/2;p.style.width=m+'px';if(Math.round(p.offsetHeight/f.lh)>h)lo=m;else hi=m}hi=Math.min(TW,hi+.6);p.style.width=hi+'px';mx=Math.max(mx,hi)}else mx=Math.max(mx,s?TW*.5:0);n+=h});return{w:mx||TW,n:n}}
  /* 画面に出ている折り返しを、そのまま読み取る。書き出す絵はこの行を使う */
  function rows(f){var o=[],s=cd.getBoundingClientRect().width/CW||1;[].forEach.call(ln.children,function(p){var nd=p.firstChild,t=nd?nd.data:'',r=document.createRange(),top=null,cur='',i=0;Array.from(t).forEach(function(c){r.setStart(nd,i);i+=c.length;r.setEnd(nd,i);var a=r.getClientRects(),b=a[a.length-1];if(b&&/\S/.test(c)){if(top!=null&&b.top-top>f.lh*s*.5){o.push(cur.trim());cur='';top=b.top}else if(top==null)top=b.top}cur+=c});o.push(cur.replace(/\u200b/g,'').trim())});return o}

  /* ---------- 組む ---------- */
  function tidy(){return clean(tx.value,MAX).replace(/\n{3,}/g,'\n\n')}
  function compose(){
    var live=document.activeElement===tx||!tidy(),t=live?tx.value:tidy(),cj=isCJ(t||''),f=fit(t,cj),w=TW,n=f.n,nS=56,sS=23,who=nm.value||'';
    root.classList.toggle('live',live);
    if(!live){var b=balance(t,f,cj);n=b.n;w=b.w}
    /* 宛名 */
    while(nS>14&&wide(O.to,'300 '+nS+'px '+FAM)>TW)nS-=1;var nB=Y_NM-(56-nS)*.25;
    put(pTo,'400 21px '+FAM,Y_TO,28);put(pNm,'300 '+nS+'px '+FAM,nB,nS*1.3);
    /* 言葉 */
    css(tx,f.fs,f.lh,cj);var tl=(CW-w)/2;tx.style.top=ln.style.top=Y_TX+'px';tx.style.setProperty('--w',w+'px');tx.style.setProperty('--x',tl+'px');tx.style.height=n*f.lh+'px';
    if(live&&tx.value&&IOS&&!root.classList.contains('pad')){tx.style.height='0px';var tn=Math.round(tx.scrollHeight/f.lh);tx.style.height=n*f.lh+'px';if(tn>n)root.classList.add('pad')}   /* 古い iPhone の入力欄が隠し持つ左右の余白を、見つけたら打ち消す */
    if(tx.value){tx.style.textAlign='';tx.style.paddingLeft=''}else{ /* 空の時は、案内の文の先頭にカーソルを置く */
      tx.style.textAlign='left';tx.style.paddingLeft=Math.max(0,(TW-wide(tx.placeholder,txFont(f.fs,cj)))/2)+'px'}
    /* 名前 */
    var end=Y_TX+n*f.lh;while(sS>10&&wide('\u2014 '+who,'400 '+sS+'px '+FAM)>TW-8)sS-=1;var sB=end+38;put(sg,'400 '+sS+'px '+FAM,sB,56);nm.style.width=Math.ceil(wide(who||nm.placeholder,'400 '+sS+'px '+FAM)+(who?3:6))+'px';sg.classList.toggle('no',!who.trim());
    /* 言葉の下だけ、空を静かにする */
    var h=sB+5-133,cy=133+h/2,R=Math.max(280,h*.8);gr.style.background='radial-gradient(circle at '+CW/2+'px '+cy+'px,rgba(5,9,18,.50) 30px,rgba(5,9,18,.30) '+(30+(R-30)*.6)+'px,rgba(5,9,18,0) '+R+'px)';
    put(cp,'400 17px '+FAM,Y_CP,22);
    L={t:t,cj:cj,f:f,n:n,nS:nS,nB:nB,sS:sS,sB:sB,cy:cy,R:R,live:live}}
  function put(e,font,y,lh){e.style.font=font;e.style.lineHeight=lh+'px';e.style.top=y-base(font,lh)+'px'}

  /* 画面へ置く。文字を打っている間、カードの全体が入らない画面(スマホ)では、額縁を外して言葉だけを空に大きく出す(sw)。
     キーボードをしまうと、書いた言葉のまわりに額縁と絵が戻り、一枚のカードになる */
  function place(){
    if(!on)return;var v=window.visualViewport,W=innerWidth,H=v?v.height:innerHeight,full=Math.max(innerHeight,document.documentElement.clientHeight,root.contains(document.activeElement)&&FH.w===W?FH.h:0),was=kb,wasBare=bare;
    kb=!!v&&H<full*.78&&v.scale<1.05;var side=full<480&&W>full;if(kb){kbH=H/full;guess=0}else if(guess&&performance.now()<guess&&!side){H=Math.round(full*(kbH||.4));kb=true}
    if(kb!==was)kbT=performance.now();root.style.top=(v?v.offsetTop:0)+'px';root.style.height=H+'px';root.classList.toggle('kb',kb);root.classList.toggle('side',side);
    var nmf=document.activeElement===nm;root.classList.toggle('nmf',nmf);
    var from=root.classList.contains('on')&&!RM.matches?cd.getBoundingClientRect():null;
    root.classList.remove('sw','lone');var cs=getComputedStyle(inn),pv=parseFloat(cs.paddingTop)+parseFloat(cs.paddingBottom),gap=parseFloat(cs.rowGap)||0,ph=parseFloat(cs.paddingLeft)+parseFloat(cs.paddingRight),av,bh;
    if(side){av=H-pv;k=kb?Math.min(W*.54/CW,.86):av/CH;bh=Math.min(av,CH*k)}
    else{av=H-pv-gap*(q.hidden?1:2)-(q.hidden?0:q.offsetHeight)-ui.offsetHeight;k=kb?Math.min((W-ph)/CW,1.02):Math.min((W-ph)/CW,av/CH,1.2);bh=Math.min(av,CH*k)}
    sw=kb&&!side&&av/CH<.6;
    if(!kb&&!side&&W<600&&!q.hidden&&root.classList.contains('has')&&av/CH<.6&&(W-ph)/CW>k){root.classList.add('lone');av=H-pv-gap-ui.offsetHeight;k=Math.min((W-ph)/CW,av/CH,1.2);bh=Math.min(av,CH*k)}   /* 背の低いスマホで仕上がりを見る時は、引用をしまってカードを大きく */
   bare=sw||(side&&kb);root.classList.toggle('bare',bare);bGo.textContent=bare?'Done':SEND;
    if(bare!==wasBare&&from)root.classList.add('cut');
    if(sw){root.classList.add('sw','calm');write(W,H,nmf);cd.style.transform='translateX('+((W-CW*k)/2).toFixed(2)+'px) scale('+k.toFixed(4)+')';box.style.width=W+'px';box.style.height=BH+'px';pan()}
    else{if(!bare)root.classList.remove('slid');else{TOP=2;AV=bh-4;root.classList.add('calm')}q.style.webkitLineClamp='';k=Math.max(.2,k);BH=Math.max(bh,60);box.style.width=Math.round(CW*k)+'px';box.style.height=Math.floor(BH)+'px';cd.style.transform='scale('+k+')';look()}
    if(bare!==wasBare&&from)glide(from)}
  /* 額縁の有り無しが替わる時も、言葉は飛ばずに、いた場所から滑って動く */
  function glide(a){root.classList.add('free');clearTimeout(gl);gl=setTimeout(function(){root.classList.remove('free')},380);var t=cd.style.transform,b=cd.getBoundingClientRect(),x=sw?(innerWidth-CW*k)/2:0;try{cd.animate([{transform:'translate('+(x+a.left-b.left)+'px,'+(a.top-b.top)+'px) scale('+a.width/CW+')'},{transform:'translate('+x+'px,0px) scale('+k+')'}],{duration:360,easing:'cubic-bezier(.3,.75,.2,1)'})}catch(e){}
    void cd.offsetWidth;requestAnimationFrame(function(){root.classList.remove('cut')})}
  /* 言葉だけの画面の割り付け。相手の言葉は、自分の言葉が三、四行になるまで上に残す。
     字は幅いっぱいの大きさから始め、長くなるほど少しずつ引いて、書いた全部を見せ続ける */
  function write(W,H,nmf){
    var pt=parseFloat(getComputedStyle(inn).paddingTop),lh=L.f.lh,KX=Math.min((W-40)/TW,1.02),KN=Math.min(KX,17/L.f.fs),U=nmf?L.sB+16-Y_TX:L.n*lh;
    BH=H-ui.offsetHeight-14;var ql=parseFloat(getComputedStyle(q).lineHeight)||22;q.style.webkitLineClamp=clamp(Math.floor((BH-pt-14-lh*KX-4)/ql),1,4);
    var hd0=pt+36,wq=pt+q.offsetHeight+(BH>190?20:12),room=BH-wq-4;
    if(q.hidden||nmf)qOff=true;else if(!tx.value)qOff=false;else if(!qOff)qOff=U*KX*.94>room;else qOff=(U+lh)*KX>room;
    root.classList.toggle('noq',qOff);TOP=qOff?hd0:wq;AV=BH-TOP-4;k=AV/U<KN&&AV/U>KN*.92?AV/U:clamp(AV/U,KN,KX)}   /* あと少しで入る時は、送らずに収める */
  /* 入りきらない長さになったら、書いている行を追う */
  function pan(){var U=(document.activeElement===nm?L.sB+16-Y_TX:L.n*L.f.lh)*k,mx=Math.max(0,U-AV),c;
    if(mx<1)sc=0;else if(document.activeElement===nm)sc=mx;else{c=(caret().y-Y_TX)*k;var h=L.f.lh*k*.5;if(c+h+2-sc>AV)sc=c+h+2-AV;if(c-h-10-sc<0)sc=c-h-10;sc=clamp(sc,0,mx)}
    root.classList.toggle('slid',mx>=1);box.style.setProperty('--t',TOP+'px');box.style.setProperty('--f',sc>1?'14px':'0px');box.style.setProperty('--b',mx-sc>1?'14px':'0px');
    slide=Y_TX*k-TOP+sc;sl.style.transform='translateY('+(-slide).toFixed(1)+'px)'}
  /* 書いている行が隠れないように、カードを上へ送る */
  function look(){if(bare){pan();return}var bh=BH,a=document.activeElement,y=0,mx=Math.max(0,CH*k-bh);if(mx>0&&L){var b=a===nm?L.sB+18:Math.min(caret().y+L.f.lh*.5+(tx.selectionEnd>=tx.value.length?58:20),L.sB+22);y=clamp(b*k-bh,0,mx);var t=(a===nm?L.sB-30:caret().y-L.f.lh*.9)*k;if(y>t)y=Math.max(0,t)}slide=y;sl.style.transform=y?'translateY('+-y.toFixed(1)+'px)':'none'}
  function caret(){var e=tx.selectionEnd,t=pr.firstChild,r=document.createRange(),c=cd.getBoundingClientRect(),s=c.width/CW||1,p=pr.getBoundingClientRect();if(!e||!t||!tx.value||!L)return{x:CW/2,y:Y_TX+(L?L.f.lh*.5:20)};e=Math.min(e,t.length);
    if(tx.value[e-1]==='\n'){var m=tx.value.slice(0,e);r.setStart(t,Math.min(e,t.length-1));r.setEnd(t,Math.min(e+1,t.length))}else{r.setStart(t,e-1);r.setEnd(t,e)}
    var a=r.getClientRects(),b=a[a.length-1];if(!b)return{x:CW/2,y:Y_TX+L.f.lh*.5};return{x:TX+(b.right-p.left)/s,y:Y_TX+(b.top+b.height/2-p.top)/s}}
  function relayout(){if(!on)return;compose();place()}
  function face(){var has=!!tidy();root.classList.toggle('has',has);st.inert=has;go.inert=!has}
  function say(s,ask){note.textContent=s;root.classList.toggle('ask',!!ask)}
  function plain(){say('')}

  /* ---------- 書く ---------- */
  function begin(s){tx.focus({preventScroll:true});tx.value=s.replace(/\u2026$/,'')+' ';tx.setSelectionRange(tx.value.length,tx.value.length);input()}
  function input(){var n=tx.value.length-prev.length;prev=tx.value;kept=false;if(asked!==2)plain();face();relayout();if(n>0&&tx.value){var c=caret();rain(c.x,c.y,Math.min(n,6));snd('typed',typed++)}}
  tx.addEventListener('input',input);
  nm.addEventListener('input',function(){kept=false;if(asked&&nm.value.trim()){asked=false;plain()}opts.onName&&opts.onName(clean(nm.value,40));relayout()});
  nm.addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.isComposing){e.preventDefault();nm.blur()}});
  tx.addEventListener('keydown',function(e){if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)&&!e.isComposing){e.preventDefault();if(tidy())send()}});
  [tx,nm].forEach(function(e){e.addEventListener('focus',relayout);e.addEventListener('blur',function(){setTimeout(relayout,0)})});
  document.addEventListener('selectionchange',function(){if(on&&kb&&document.activeElement===tx)look()});
  cd.addEventListener('click',function(e){if(e.target!==tx&&e.target!==nm&&!sg.contains(e.target))tx.focus({preventScroll:true})});
  box.addEventListener('scroll',function(){box.scrollTop=box.scrollLeft=0});inn.addEventListener('scroll',function(){inn.scrollTop=0});root.addEventListener('scroll',function(){root.scrollTop=0});
  /* 押した瞬間にキーボードが閉じて、ボタンが逃げるのを防ぐ */
  ui.addEventListener('mousedown',function(e){if(e.target.closest('button'))e.preventDefault()});
  document.addEventListener('keydown',function(e){if(!on)return;if(e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopImmediatePropagation();shut()}
    else if(e.key==='Tab'){var f=[].filter.call(root.querySelectorAll('button,textarea,input'),function(b){return b.offsetParent&&!b.closest('[inert]')}),i=f.indexOf(document.activeElement),a=e.shiftKey?-1:1;if(f.length&&(i<0||(i===0&&a<0)||(i===f.length-1&&a>0))){e.preventDefault();f[a>0?0:f.length-1].focus()}}},true);

  /* ---------- 打った文字からのぼる光 ---------- */
  var SP=[],c2=fx.getContext('2d'),dirty=false,dot=document.createElement('canvas');dot.width=dot.height=32;(function(){var c=dot.getContext('2d'),g=c.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,'rgba(255,240,214,1)');g.addColorStop(.25,'rgba(255,220,164,.6)');g.addColorStop(1,'rgba(255,196,120,0)');c.fillStyle=g;c.fillRect(0,0,32,32)})();
  function rain(x0,y0,n){n=n*2+1;if(RM.matches)n=Math.ceil(n/2);while(n--){if(SP.length>160)SP.shift();SP.push({x:x0-Math.random()*12,y:y0+(Math.random()-.5)*20,u:(Math.random()-.5)*34,v:-18-Math.random()*50,t:0,l:1+Math.random()*1.5,s:2.2+Math.random()*3.4,p:Math.random()*6.28})}}
  function step(dt){if(!on||(!SP.length&&!dirty))return;c2.setTransform(2,0,0,2,0,0);c2.clearRect(0,0,CW,CH);c2.globalCompositeOperation='lighter';for(var i=SP.length-1;i>=0;i--){var p=SP[i];p.t+=dt;if(p.t>=p.l){SP.splice(i,1);continue}p.u*=1-dt*1.2;p.v=p.v*(1-dt*.9)-14*dt;p.x+=(p.u+Math.sin(p.t*3+p.p)*5)*dt;p.y+=p.v*dt;var a=p.t/p.l,r=p.s*(1-.4*a);c2.globalAlpha=Math.min(1,a*9)*Math.pow(1-a,1.5)*(.8+.2*Math.sin(p.t*13+p.p));c2.drawImage(dot,p.x-r,p.y-r,r*2,r*2)}c2.globalAlpha=1;dirty=SP.length>0}

  /* ---------- 絵にする ---------- */
  function paint(){
    var t=tidy(),who=clean(nm.value,40),act=document.activeElement;if(!L||L.live){ /* 打っている途中でも、整えた行で書き出す */
      var cj=isCJ(t),f=fit(t,cj);balance(t,f,cj);var n=ln.children.length,R=rows(f);n=R.length;L=Object.assign({},L,{t:t,cj:cj,f:f,n:n,sB:Y_TX+n*f.lh+38});var h=L.sB+5-133;L.cy=133+h/2;L.R=Math.max(280,h*.8)}
    else R=rows(L.f);
    var c=document.createElement('canvas');c.width=1080;c.height=1350;var g=c.getContext('2d'),F=L.f;g.drawImage(bk,0,0);g.scale(2,2);
    var gd=g.createRadialGradient(CW/2,L.cy,30,CW/2,L.cy,L.R);gd.addColorStop(0,'rgba(5,9,18,.50)');gd.addColorStop(.6,'rgba(5,9,18,.30)');gd.addColorStop(1,'rgba(5,9,18,0)');g.fillStyle=gd;g.fillRect(0,0,CW,CH);
    g.textAlign='center';g.textBaseline='alphabetic';
    /* 光と影は、紙の外に置いた文字から落とす。文字そのものは一度だけ描き、画面より太らせない */
    function w(s,font,y,col,gl){g.font=font;g.fillStyle=col;g.shadowOffsetX=4000;[['rgba(255,196,120,'+gl+')',36],['rgba(6,10,20,.55)',7]].forEach(function(a){g.shadowColor=a[0];g.shadowBlur=a[1];g.fillText(s,CW/2-2000,y)});g.shadowOffsetX=0;g.shadowColor='transparent';g.fillText(s,CW/2,y)}
    w('To','400 21px '+FAM,Y_TO,'#ffe8ca',.3);w(O.to,'300 '+L.nS+'px '+FAM,L.nB,'#fffaf2',.42);
    var bo=base(txFont(F.fs,L.cj),F.lh);R.forEach(function(s,i){if(s)w(s,txFont(F.fs,L.cj),Y_TX+i*F.lh+bo,'#fff3e2',.30)});
    if(who)w('\u2014 '+who,'400 '+L.sS+'px '+FAM,L.sB,'#ffe3bb',.5);
    g.shadowColor='rgba(6,10,20,.8)';g.shadowBlur=10;g.fillStyle='rgba(255,240,220,.86)';g.font='400 17px '+FAM;g.fillText(opts.caption||'',CW/2,Y_CP);
    api._lines=R;if(act===tx)relayout();return c}
  function file(c){var b=atob(c.toDataURL('image/jpeg',.93).split(',')[1]),u=new Uint8Array(b.length),n='star-for-'+(O.to.normalize('NFD').replace(/[^\w]+/g,'').toLowerCase()||'you')+'.jpg',i;for(i=0;i<b.length;i++)u[i]=b.charCodeAt(i);var B=new Blob([u],{type:'image/jpeg'}),f=null;try{f=new File([B],n,{type:'image/jpeg'})}catch(e){}return{blob:B,file:f,name:n}}
  function get(){return{to:O.to,from:clean(nm.value,40),text:tidy()}}

  /* ---------- 送る ---------- */
  function askName(){asked=2;say('Add your name, so '+O.to+' knows it\u2019s you.',true);nm.focus({preventScroll:true});relayout()}
  /* 書き終える: 名前がまだなら、そのまま名前へ。あればキーボードをしまい、できあがったカードを見せる */
  function done(){if(tidy()&&!clean(nm.value,40)&&!asked){askName();return}if(!nm.value.trim()||asked)plain();guess=0;var a=document.activeElement;if(a&&root.contains(a))a.blur()}
  function send(){
    if(busy||!on)return;var d=get();if(!d.text){tx.focus({preventScroll:true});return}
    if(!d.from&&!asked){askName();return}
    var u=opts.link(d),c=paint();
    if(!opts.canShare){opts.copy(u,function(ok){if(ok)leave('Link copied. Now paste it to '+O.to+'.',c);else say('Could not copy the link. Save the picture instead.')});return}
    var f=file(c).file,s={title:'Star Gazing',text:O.to+', I wrote you something in the sky above our ship.\n'+u},done=function(){busy=false;leave('On its way to '+O.to+'.',c)};
    try{if(f&&navigator.canShare&&navigator.canShare({files:[f]}))s.files=[f]}catch(e){}
    busy=true;var no=function(e){busy=false;if(e&&e.name!=='AbortError')say('Your apps did not open. Copy the link instead.',true),relayout()};
    try{navigator.share(s).then(done,function(e){if(e&&e.name!=='AbortError'&&s.files){delete s.files;navigator.share(s).then(done,no)}else no(e)})}catch(e){no(e)}}
  function leave(msg,c){if(!on)return;try{document.activeElement&&root.contains(document.activeElement)&&document.activeElement.blur()}catch(e){}compose();var r=cd.getBoundingClientRect();r={left:r.left,top:r.top,width:r.width,height:r.height,right:r.right,bottom:r.bottom};on=false;root.classList.add('away');gone(1100);if(opts.onSent)opts.onSent(msg,{canvas:c,rect:r})}
  bGo.addEventListener('click',function(){if(performance.now()-kbT<350)return;if(bGo.textContent==='Done')done();else send()});   /* 二度押しで、カードを見ないまま送らないように */
  bLink.addEventListener('click',function(){opts.copy(opts.link(get()),function(ok){kept=ok||kept;say(ok?'Link copied. Paste it to '+O.to+'.':'Could not copy. Try Send instead.')})});
  bSave.addEventListener('click',function(){var f=file(paint()),u=URL.createObjectURL(f.blob),a=document.createElement('a');a.href=u;a.download=f.name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},20000);kept=true;say('Saved. It is yours to send.')});
  x.addEventListener('click',shut);
  /* 閉じる。すでにリンクや絵を手にしているなら、言葉は星へ送り出す */
  function shut(){if(!on)return;if(kept&&tidy()){leave('Now send it to '+O.to+'.',paint());return}var t=tx.value;close();if(opts.onClose)opts.onClose(t)}
  function gone(ms){clearTimeout(closeT);closeT=setTimeout(function(){root.hidden=true;root.classList.remove('on','away','kb','sw','bare','noq','nmf','slid','cut','calm','lone','free');SP=[];c2.setTransform(1,0,0,1,0,0);c2.clearRect(0,0,1080,1350)},ms)}
  function close(){if(!on)return;try{document.activeElement&&root.contains(document.activeElement)&&document.activeElement.blur()}catch(e){}on=false;root.classList.remove('on');gone(620)}

  /* ---------- ひらく ---------- */
  function open(o){
    clearTimeout(closeT);O={to:o.to||'you',quote:o.quote||''};on=true;asked=false;kept=false;busy=false;SP=[];kb=sw=bare=qOff=false;sc=0;kbT=0;SEND=opts.canShare?'Send to '+O.to:'Copy the link for '+O.to;hd.textContent='To '+O.to;root.classList.remove('sw','bare','noq','nmf','slid','cut','calm','lone','free');
    guess=0;clearTimeout(gT);if(matchMedia('(pointer:coarse)').matches&&innerWidth<600&&window.visualViewport){guess=performance.now()+1100;gT=setTimeout(function(){guess=0;place()},1150)}   /* スマホではすぐキーボードが出るので、はじめから言葉だけの画面でひらく。出なければカードに戻す */
    var g=bk.getContext('2d');g.clearRect(0,0,1080,1350);if(o.back)g.drawImage(o.back,0,0,1080,1350);
    var s=O.quote.replace(/\s+/g,' ').replace(/\u201C/g,'\u2018').replace(/\u201D/g,'\u2019');q.hidden=!s;q.textContent=s?O.to+' wrote: \u201C'+s+'\u201D':'';
    pNm.textContent=O.to;tx.placeholder=O.to.length<=16?'Write to '+O.to+' here':'Write here';tx.setAttribute('aria-label','Your message to '+O.to);
    tx.value=Array.from(o.text||'').slice(0,MAX).join('');prev=tx.value;nm.value=o.from||'';plain();root.classList.remove('on','away');root.classList.add('cut');root.hidden=false;face();relayout();
    void root.offsetWidth;root.classList.add('on');requestAnimationFrame(function(){root.classList.remove('cut')});
    try{tx.focus({preventScroll:true});tx.setSelectionRange(tx.value.length,tx.value.length)}catch(e){}relayout()}
  var vv=window.visualViewport;if(vv){vv.addEventListener('resize',place);vv.addEventListener('scroll',place)}addEventListener('resize',relayout);if(document.fonts&&document.fonts.addEventListener)document.fonts.addEventListener('loadingdone',relayout);

  var api={open:open,close:close,dismiss:shut,step:step,relayout:relayout,get:get,isOpen:function(){return on},_paint:paint};
  return api};
})();
