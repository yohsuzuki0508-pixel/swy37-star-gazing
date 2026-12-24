/*
 * 空・海・船を描くエンジン(WebGL2)。
 * 座標: x=右, y=上, z=手前。視線の先は -z。画面の中心(yaw 0)は船尾の方向(方位 AZ0)。
 * すべての光は線形の明るさで足し合わせ、最後に一度だけ、にじみ(bloom)と階調をかける。写真と同じ順番。
 */
(function(){
'use strict';
var R2D=180/Math.PI,D2R=Math.PI/180;
function clamp(v,a,b){return v<a?a:v>b?b:v}
function sm(a,b,v){var t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}
/* 列優先の 3x3 */
function mul(a,b){var o=new Float32Array(9);for(var c=0;c<3;c++)for(var r=0;r<3;r++)o[c*3+r]=a[r]*b[c*3]+a[3+r]*b[c*3+1]+a[6+r]*b[c*3+2];return o}
function tr(a){return new Float32Array([a[0],a[3],a[6],a[1],a[4],a[7],a[2],a[5],a[8]])}
function mv(a,v){return[a[0]*v[0]+a[3]*v[1]+a[6]*v[2],a[1]*v[0]+a[4]*v[1]+a[7]*v[2],a[2]*v[0]+a[5]*v[1]+a[8]*v[2]]}
function rx(t){var c=Math.cos(t),s=Math.sin(t);return new Float32Array([1,0,0,0,c,s,0,-s,c])}
function ry(t){var c=Math.cos(t),s=Math.sin(t);return new Float32Array([c,0,-s,0,1,0,s,0,c])}
function rz(t){var c=Math.cos(t),s=Math.sin(t);return new Float32Array([c,s,0,-s,c,0,0,0,1])}
function dirOf(yaw,pitch){var y=yaw*D2R,p=pitch*D2R;return[Math.sin(y)*Math.cos(p),Math.sin(p),-Math.cos(y)*Math.cos(p)]}
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

/* ---------- あの夜の空: 日時と場所から、星の座標 → 画面の座標の行列を作る ---------- */
function skyMatrix(cfg){
  var jd=Date.parse(cfg.when)/86400000+2440587.5,d=jd-2451545,T=d/36525;
  var lst=((280.46061837+360.98564736629*d+cfg.lon)%360+360)%360*D2R,lat=cfg.lat*D2R,A0=cfg.az0*D2R;
  /* 歳差(J2000 → 当夜) */
  var z1=(2306.2181*T+.30188*T*T)/3600*D2R,z2=(2306.2181*T+1.09468*T*T)/3600*D2R,th=(2004.3109*T-.42665*T*T)/3600*D2R;
  function Rz(t){var c=Math.cos(t),s=Math.sin(t);return new Float32Array([c,s,0,-s,c,0,0,0,1])}
  function Ry(t){var c=Math.cos(t),s=Math.sin(t);return new Float32Array([c,0,-s,0,1,0,s,0,c])}
  var P=mul(Rz(z2),mul(Ry(-th),Rz(z1)));
  /* 赤道座標 → 地平座標(東, 上, 南) → 画面(右, 上, 手前) */
  var sl=Math.sin(lst),cl=Math.cos(lst),sp=Math.sin(lat),cp=Math.cos(lat);
  var E=[-sl,cl,0],U=[cp*cl,cp*sl,sp],N=[-sp*cl,-sp*sl,cp];
  var Rr=[],F=[],i;for(i=0;i<3;i++){Rr[i]=Math.cos(A0)*E[i]-Math.sin(A0)*N[i];F[i]=Math.sin(A0)*E[i]+Math.cos(A0)*N[i]}
  var H=new Float32Array([Rr[0],U[0],-F[0],Rr[1],U[1],-F[1],Rr[2],U[2],-F[2]]);
  return mul(H,P);
}
/* 赤道(J2000) → 銀河座標 */
var EQ2GAL=new Float32Array([-.0548755604,.4941094279,-.8676661490,-.8734370902,-.4448296300,-.1980763734,-.4838350155,.7469822445,.4559837762]);

/* ---------- シェーダ ---------- */
var HD='#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n';
var FSQ=HD+'out vec2 v;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));v=p;gl_Position=vec4(p*2.-1.,0.,1.);}';
var NOISE=[
'float h21(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}',
'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}',
'float fb(vec2 p,int n){float a=.5,s=0.,w=0.;for(int i=0;i<n;i++){s+=a*vn(p);w+=a;p=mat2(.8,.6,-.6,.8)*p*2.03+17.3;a*=.52;}return s/w;}'].join('\n');

/* 天の川。横=銀経, 縦=銀緯(-40..40)。冬の側(オリオン・ふたご・ぎょしゃ)の淡い帯と暗い筋、星雲の紅 */
var MWF=HD+NOISE+[
'in vec2 v;out vec4 o;',
'float gs(float l,float b,float l0,float b0,float s){float dl=mod(l-l0+540.,360.)-180.;return exp(-(dl*dl+(b-b0)*(b-b0))/(s*s));}',
'void main(){float l=v.x*360.,b=(v.y-.5)*80.;',
' float per=v.x*6.2831853;vec2 c=vec2(cos(per),sin(per))*9.5;',            /* 銀経方向の継ぎ目をなくす */
' vec2 q=vec2(l/11.,b/11.);float seam=smoothstep(0.,14.,l)*smoothstep(360.,346.,l);',
' float w1=fb(q*1.1+3.,5)-.5,w2=fb(q*1.1+41.,5)-.5;vec2 qq=q+vec2(w1,w2)*1.5;',
' float ctr=(fb(vec2(l/40.,2.),3)-.5)*7.;float bb=b-ctr;',
' float sig=8.2+3.2*(fb(q*.55+9.,3)-.5)*2.;',
' float band=exp(-bb*bb/(2.*sig*sig)),wide=exp(-bb*bb/(2.*19.*19.));',
' float cl=fb(qq*1.9+7.,7);cl=smoothstep(.20,.84,cl);',
' float fine=fb(qq*8.5+2.,6);float gr=pow(vn(vec2(l,b)*7.),6.)*1.6+pow(vn(vec2(l,b)*13.+9.),9.)*2.6;',
' float rid=1.-abs(fb(qq*vec2(1.3,2.3)+60.,6)*2.-1.);rid=pow(rid,3.4);',
' float lane=rid*exp(-bb*bb/(2.*5.4*5.4))*smoothstep(.30,.62,fb(q*.9+80.,4));',
' float g=band*(.62+.52*cl)*(.70+.46*fine+.34*gr)+wide*.26*(.9+.25*gr);',
' float bulge=gs(l,b,0.,-2.,24.)*1.6+gs(l,b,285.,-1.,18.)*.5+gs(l,b,240.,-3.,16.)*.22;',
' g*=1.+bulge;g*=1.-.60*clamp(lane*1.25,0.,1.);',
' vec3 cool=vec3(.74,.84,1.04),warm=vec3(1.0,.96,.90);',
' vec3 col=mix(cool,warm,clamp(cl*.85+bulge*.4-.12,0.,1.))*g;',
' vec3 ha=vec3(1.,.30,.36);float t2=fb(q*9.+5.,4);',
' col+=ha*(gs(l,b,206.3,-2.1,1.3)*.22+gs(l,b,173.4,-1.7,1.6)*.20+gs(l,b,190.,.5,1.2)*.18)*(.5+t2);',
' float arc=abs(length(vec2(mod(l-206.+540.,360.)-180.,b+17.5))-6.6);col+=ha*exp(-arc*arc/1.3)*.075*smoothstep(-19.,-9.,-abs(b+22.)+3.)*(.2+1.3*t2*t2);',
' col+=vec3(.95,.62,.80)*gs(l,b,209.0,-19.4,.62)*1.9+vec3(.75,.7,1.)*gs(l,b,209.0,-19.4,1.5)*.42;',
' col+=vec3(.55,.75,1.2)*gs(l,b,166.6,-23.5,1.5)*.42*(.5+t2);',
' col*=mix(.8,1.,seam);',
' o=vec4(sqrt(clamp(col/3.,0.,1.))+(h21(gl_FragCoord.xy)-.5)/255.,1.);}'].join('\n');

/* 波の傾き(継ぎ目なし) */
var WVF=HD+NOISE+[
'in vec2 v;out vec4 o;',
'void main(){vec2 s=vec2(0.);float h=0.;',
' for(int i=0;i<54;i++){float f=float(i);float a=(h21(vec2(f,3.7))-.5)*2.6+1.35;float m=2.+floor(pow(h21(vec2(f,9.1)),1.7)*34.);',
'  vec2 k=floor(vec2(cos(a),sin(a))*m+.5);float kl=max(length(k),1.);float A=.062/pow(kl,.86);float ph=h21(vec2(f,1.3))*6.2831853;',
'  float th=6.2831853*dot(k,v)+ph;float c=cos(th);float sh=1.+.5*sin(th);s+=k/kl*c*A*kl*.42*sh;h+=A*sin(th);}',
' o=vec4(s*.5+.5,h*1.4+.5,1.);}'].join('\n');

/* 空・海・船・甲板。全画素で一度だけ計算する */
var WF=HD+NOISE+[
'out vec4 o;',
'uniform vec2 uRes;uniform float uTan,uT,uAdv,uH,uSky,uMW,uBrK,uExpo;',
'uniform mat3 uWM,uSM,uW2G;',
'uniform sampler2D uMwT,uWav,uNz;',
'uniform float uShipOn;uniform vec4 uShip;uniform sampler2D uShL,uShN;uniform vec2 uShS;uniform float uShLit;uniform vec3 uShipB;',
'uniform float uDeckOn;uniform sampler2D uDkA,uDkB,uDkC;uniform vec3 uLamp,uFlood,uStr,uNight,uStern;uniform vec3 uSpill;',
'uniform vec4 uBr[4];uniform vec3 uBrC[4];uniform sampler2D uAr;uniform vec4 uArB;uniform float uArK;',
'vec3 mw(vec3 d,float lod){vec3 g=uW2G*d;float b=asin(clamp(g.z,-1.,1.))*57.29578;float l=atan(g.y,g.x)/6.2831853;l=fract(l+1.);',
' float e=smoothstep(39.5,30.,abs(b));if(e<=0.)return vec3(0.);vec3 t=textureLod(uMwT,vec2(l,b/80.+.5),lod).rgb;return t*t*3.*e;}',
'vec3 skyB(vec3 d){float h=max(d.y,0.);float g=exp(-h*4.2),g2=exp(-h*15.),g3=exp(-h*55.);',
' vec3 c=vec3(.0019,.0034,.0075)+vec3(.0026,.0066,.0122)*g+vec3(.0066,.0098,.0118)*g2;',
' float w=pow(max(0.,dot(normalize(d.xz+vec2(1e-5,0.)),vec2(.52,-.854))),2.5);',   /* 日の沈んだ側に残る、ごくわずかな暖かさ */
' c+=vec3(.0150,.0088,.0056)*g3*(.40+1.0*w)+vec3(.0050,.0030,.0026)*g2*w;',
' return c;}',
'vec3 sky(vec3 d,float lod){vec3 c=skyB(d);float air=exp(-.16/(max(d.y,0.)+.05));',
' float cl=fb(d.xz/(d.y+.35)*1.7+vec2(uT*.004,3.),4);c*=.86+.3*cl;',
' return (c+mw(d,lod)*uMW*air)*uSky;}',
'vec3 shipT(vec2 uv,float lod,out float a){if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.){a=0.;return vec3(0.);}',
' vec4 L=textureLod(uShL,uv,lod),N=textureLod(uShN,uv,max(0.,lod-1.));a=L.a;return (L.rgb*L.rgb*uShS.x*uShLit+N.rgb*N.rgb*uShS.y*(.4+.6*uSky));}',
'vec2 slope(vec2 P,float t,float dist){vec2 a=vec2(0.);float gu=.55+.9*texture(uNz,P/1900.+t*.0006).r;float gv=.6+.8*texture(uNz,P/430.+vec2(.3,t*.002)).r;',
' a+=(texture(uWav,mat2(.97,.24,-.24,.97)*P/211.+vec2(t*.0021,t*.0062)).xy-.5)*.34;',
' a+=(texture(uWav,mat2(.52,.85,-.85,.52)*P/71.3+vec2(t*.0075,-t*.013)).xy-.5)*.40*gv;',
' a+=(texture(uWav,mat2(.86,.5,-.5,.86)*P/26.7+vec2(-t*.021,t*.027)).xy-.5)*.50*gu;',
' a+=(texture(uWav,mat2(.6,-.8,.8,.6)*P/8.9+vec2(t*.050,t*.041)).xy-.5)*.50*gu*gv;',
' a+=(texture(uWav,mat2(.95,.31,-.31,.95)*P/2.93+vec2(-t*.10,t*.13)).xy-.5)*.34*gu;return a;}',
'vec3 sea(vec3 d){float y=max(-d.y,2.5e-4);float t=min(uH/y,60000.);vec2 p=d.xz*t;vec2 P=vec2(p.x,p.y+uAdv);',
' vec2 s=slope(P,uT,t);float far=1.-exp(-t/900.);s*=mix(1.,.55,far);',
' vec3 n=normalize(vec3(-s.x,1.,-s.y));vec3 r=reflect(d,n);r.y=abs(r.y)+.045*far+.02;r=normalize(r);',
' float F=.02+.98*pow(1.-clamp(dot(n,-d),0.,1.),5.);F*=mix(1.,.58,far);',
' vec3 deep=vec3(.0006,.0021,.0037)*uSky;',
' vec3 c=sky(r,4.5)*F+deep*(1.-F);',
/* 明るい星が水に落とす光の柱 */
' for(int i=0;i<4;i++){vec3 L=uBr[i].xyz;if(uBr[i].w<=0.)continue;vec2 az=normalize(L.xz),dz=normalize(d.xz);float da=1.-dot(az,dz);',
'  float g=exp(-da*2600.);if(g<.002)continue;vec3 hh=normalize(L-d);float nh=clamp(dot(n,hh),0.,1.);float sp=pow(nh,300.)*3.6+pow(nh,40.)*.14;c+=uBrC[i]*uBr[i].w*g*sp*uBrK;}',
/* 船の映り込み: 波の傾きを少しずつ変えて数回たどり、縦に長く伸びる光にする */
' if(uShipOn>0.){float D=uShip.x;if(-p.y<D){vec3 acc=vec3(0.);float aw=0.;float jit=h21(gl_FragCoord.xy+fract(uT)*61.);',
'  for(int i=0;i<7;i++){float k=(float(i)+jit)/7.;vec2 s2=s*(.35+1.5*k)+vec2(0.,(k-.5)*.10);vec3 nn=normalize(vec3(-s2.x*.42,1.,-s2.y));vec3 q=reflect(d,nn);',
'   q.y=abs(q.y);if(q.z>-.02)continue;float tt=(-D-p.y)/q.z;vec2 hit=vec2(p.x+q.x*tt,q.y*tt);vec2 uv=vec2((hit.x-uShip.y)/uShip.z+.5,1.-hit.y/uShip.w);float a;vec3 q3=shipT(uv,3.2,a);acc+=q3*(a>0.?1.:0.);aw+=a;}',
'  float sx=(p.x-uShip.y)/uShip.z,dz=-p.y-(D-7.);float fw=texture(uNz,vec2(p.x*.021-uT*.03,p.y*.09)).g*.6+texture(uNz,vec2(p.x*.09-uT*.1,p.y*.31)).b*.6;float ln=smoothstep(-.47,-.40,sx)*smoothstep(.425,.37,sx);float tr=smoothstep(-.42,-.50,sx)*exp((sx+.5)*3.2);float br=smoothstep(.34,.72,texture(uNz,vec2(p.x*.013-uT*.021,.37)).g*.55+texture(uNz,vec2(p.x*.055-uT*.06,.71)).b*.55);',
'  float fo=(exp(-dz*dz/9.)*ln*.62+exp(-dz*dz/40.)*tr*.34+exp(-pow(dz-3.,2.)/9.)*smoothstep(.22,.40,sx)*smoothstep(.445,.415,sx)*.55)*smoothstep(.45,.85,fw)*br;c+=fo*(vec3(.16,.115,.07)*uShLit*ln+vec3(.020,.027,.033)*uSky);',
'  float occ=clamp(aw/7.,0.,1.);c=mix(c,c*.35,occ*.75);c+=acc/7.*uExpo*clamp(F*1.55+.10,0.,1.);}}',
/* 航跡: 船尾から水平線へ伸びる、泡の道 */
' if(uDeckOn>0.){float z=max(-p.y,0.),x=p.x;float wd=8.+z*.030;float lat=x/wd;',
'  float core=exp(-lat*lat*1.15);float edge=exp(-pow(abs(lat)-1.05,2.)*9.);',
'  float wx=(fb(vec2(P.x*.09,P.y*.030),4)-.5)*7.;vec2 fu=vec2((P.x+wx)*.115,P.y*.034);',
'  float f1=texture(uNz,fu*.9).r,f2=texture(uNz,fu*3.1+.37).g,f3=texture(uNz,fu*9.3+.71).b;',
'  float fm=f1*.50+f2*.32+f3*.24;float near=exp(-z/150.),mid=exp(-z/620.),fr=exp(-z/3600.);',
'  float th=mix(.66,.44,near);float foam=smoothstep(th,th+.26,fm)*(core*.95+edge*.65)*(near*1.+mid*.55);',
'  float slick=core*(.10+.26*fr)*(.7+.6*f1);',
'  float arm=abs(abs(x)-(6.+z*.34));float kv=exp(-arm*arm/(20.+z*1.6))*exp(-z/420.)*smoothstep(.50,.72,fm)*.30;',
'  vec3 lit=uSpill*(exp(-z/36.)*1.+exp(-z/130.)*.16)+vec3(.0165,.0255,.0330)*uSky;',
'  float glow=smoothstep(.62,.86,f2*.55+f3*.55)*core*exp(-z/170.);',                       /* 夜光虫: かき立てられた水だけが、かすかに光る */
'  c=mix(c,lit*(1.15+.7*f3),clamp(foam+kv,0.,.94));c+=vec3(.0105,.0165,.0205)*slick*uSky;c+=vec3(.011,.023,.031)*glow*uSky*(1.-min(1.,dot(uSpill,vec3(.4))));',
'  c+=uSpill*.018*exp(-z/60.)*exp(-x*x/1800.)*(.4+F);}',
' float hz=exp(-y*34.);return mix(c,sky(vec3(d.x,.012,d.z),5.)*.80,hz*.86);}',
'void main(){vec2 q=(gl_FragCoord.xy/uRes*2.-1.)*vec2(uRes.x/uRes.y,1.)*uTan;vec3 c0=normalize(vec3(q,-1.));vec3 d=uWM*c0;',
' float px=2.*uTan/uRes.y;vec3 c;float e=smoothstep(-px,px,d.y);',
' if(e>=1.)c=sky(d,0.);else if(e<=0.)c=sea(d);else c=mix(sea(vec3(d.x,min(d.y,-1e-4),d.z)),sky(vec3(d.x,max(d.y,1e-4),d.z),0.),e);',
/* 国のエリア: その国の人の星がある所に、国の色をうすく広げる。雲のむらを掛けて、塗り絵に見えないように */
' if(uArK>0.&&e>0.){vec2 g=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)))*57.29578,a=(g-uArB.xy)*uArB.zw;if(a.x>0.&&a.x<1.&&a.y>0.&&a.y<1.){vec3 k=textureLod(uAr,a,0.).rgb;',
'  float n=textureLod(uNz,g/57.,0.).r*.6+textureLod(uNz,g/19.+.3,0.).g*.4;c+=k*k*uArK*e*(.66+.68*n);}}',
' if(uShipOn>0.&&d.z<-.02){float D=uShip.x;float tt=-D/d.z;vec2 h=vec2(d.x*tt,d.y*tt+uH);vec2 uv=vec2((h.x-uShip.y)/uShip.z+.5,1.-h.y/uShip.w);',
'  float lod=log2(max(px*D/uShip.z*uShipB.x,1.));float a;vec3 s=shipT(uv,lod,a);c=mix(c,vec3(0.),a)+s*uExpo*a;}',
' if(uDeckOn>0.){vec3 s=uSM*c0;float yaw=atan(s.x,-s.z)*57.29578,pit=asin(clamp(s.y,-1.,1.))*57.29578;vec2 uv=vec2((yaw+100.)/200.,(35.-pit)/100.);',
'  if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){vec4 A=textureLod(uDkA,uv,0.);if(A.a>0.002){vec4 B=textureLod(uDkB,uv,0.);vec3 K=textureLod(uDkC,uv,0.).rgb*2.;',
'   vec3 L=A.r*A.r*uLamp+A.g*A.g*uFlood+A.b*A.b*uStr+B.r*B.r*uNight+B.g*B.g*uStern;c=mix(c,K*L,A.a*uDeckOn);}}}',
' o=vec4(max(c,0.),1.);}'].join('\n');

/* 星 */
var SV=HD+[
'layout(location=0)in vec3 aD;layout(location=1)in vec4 aM;layout(location=2)in vec3 aC;',  /* aM: 等級, 種, 人の番号(-1=なし), 点灯の遅れ */
'uniform mat3 uE2W,uW2C,uW2S;uniform float uTan,uAsp,uT,uLim,uPx,uGain,uDim;uniform sampler2D uDkA;uniform float uDeckOn;uniform sampler2D uPpl;',
'uniform float uShipOn;uniform vec4 uShip;uniform float uH;uniform sampler2D uShL;uniform vec4 uHole;uniform vec2 uRes;uniform float uPp,uBg;uniform float uStg,uTanS;uniform mat3 uWMs,uSMs;',
'out vec4 vC;out float vR;out vec2 vP;',
'float h1(float n){return fract(sin(n)*43758.5453);}',
'void main(){vec3 w=uE2W*aD;w.y+=.0003/(w.y*8.+.25);vec3 c=uW2C*w;gl_PointSize=1.;gl_Position=vec4(2.,2.,2.,1.);vC=vec4(0.);vR=1.;vP=vec2(9.,0.);if(c.z>-.02||w.y<.0012)return;',
' vec2 q=c.xy/-c.z/uTan/vec2(uAsp,1.);if(abs(q.x)>1.06||abs(q.y)>1.06)return;',
' float ho=1.;vec3 cs=vec3(q*vec2(uAsp,1.)*uTanS,-1.);if(uStg>.5){float y=(uWMs*normalize(cs)).y;if(y<=0.)return;ho=smoothstep(.0,.07,y);}',
' if(uDeckOn>.35){vec3 s=uStg>.5?normalize(uSMs*cs):uW2S*w;float yaw=atan(s.x,-s.z)*57.29578,pit=asin(clamp(s.y,-1.,1.))*57.29578;if(pit<34.9){float a=textureLod(uDkA,vec2((yaw+100.)/200.,(35.-pit)/100.),0.).a;if(a>.6)return;}}',
' if(uShipOn>0.&&w.z<-.02){float tt=-uShip.x/w.z;vec2 uv=vec2((w.x*tt-uShip.y)/uShip.z+.5,1.-(w.y*tt+uH)/uShip.w);if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.&&textureLod(uShL,uv,0.).a>.5)return;}',
' float air=1./(max(w.y,0.)+.045);float ext=exp2(-.17*air);float m=aM.x;',
' vec4 P=vec4(0.),Q=vec4(1.);bool per=aM.z>=0.;float pp=0.;if(per){ivec2 k=ivec2(int(aM.z)%64,int(aM.z)/64);P=texelFetch(uPpl,k,0);Q=texelFetch(uPpl,k+ivec2(0,8),0);pp=uPp;',  /* 人の星: r=名前がともった明るさ g=言葉を読んだ b=今 a=いま見分けたい度合い / 下半分=国の色 */
'  m=mix(m,clamp(1.55+.20*m,.9,2.8),pp);ext=mix(ext,1.,.82*pp);}',
' float vis=smoothstep(0.,1.1,uLim-m+aM.w*.7);if(per)vis=max(max(vis,P.r),pp);if(vis<=0.)return;',
' float fl=pow(10.,-.4*(m-2.));float bo=1.+P.r*3.6+P.g*1.8+P.b*9.;',
' float tw=1.;{float k=clamp(air*.055,.05,.62);float s=aM.y*97.;tw=1.+k*(sin(uT*(5.+h1(s)*7.)+s)*.55+sin(uT*(11.+h1(s+3.)*9.)+s*3.)*.45);}',
' float e=uGain*pow(fl*bo,.66)*ext*vis*tw*smoothstep(8.6,4.6,m-(bo-1.)*.6);',
' float em=per?mix(1.,.10+.90*P.a,pp):mix(1.,uBg,uPp);e*=em*ho;',
' float rad=(.50+.62*pow(fl*bo*min(1.,ext*1.6),.27))*uPx*(1.+.46*pp*(.35+.65*P.a));e*=min(1.,rad*rad/.46);rad=max(rad,.68);vR=rad;vP=vec2(9.+11.*pp,pp*P.a*smoothstep(.34,.85,P.a)*(1.+.8*P.b));gl_PointSize=min(ceil(rad*vP.x),200.);',
' vec3 col=aC;col=mix(col,vec3(1.,.80,.52),clamp(P.r*.55+P.g*.5+P.b*.4,0.,.75)*(1.-pp));col=mix(col,Q.rgb*Q.rgb*1.25,pp*.86);col*=mix(vec3(1.),vec3(1.,.74,.48),clamp(1.-ext,0.,.85));',
' float dm=1.;vec2 sp=(q*.5+.5)*uRes;if(uHole.z>0.){vec2 z=(sp-uHole.xy)/uHole.zw;dm=mix(1.,smoothstep(.55,1.7,length(z)),uDim);}',
' vC=vec4(col*e*dm*(1.-uDim*.30),e);gl_Position=vec4(q,0.,1.);}'].join('\n');
var SF=HD+[
'in vec4 vC;in float vR;in vec2 vP;out vec4 o;void main(){vec2 p=(gl_PointCoord-.5)*vP.x;float r2=dot(p,p);',
' float g=exp(-r2*.92)+.030/(1.+r2*1.9)*smoothstep(20.,6.,r2);vec3 c=vC.rgb*g;',
/* 人の星だけが持つ、細い十字の光 */
' if(vP.y>.01){vec2 a=abs(p);float s=exp(-a.y*a.y*7.)*exp(-a.x*.60)+exp(-a.x*a.x*7.)*exp(-a.y*.60);c+=vC.rgb*s*.62*vP.y*smoothstep(10.,5.,max(a.x,a.y));c+=vC.rgb*.075*vP.y*exp(-r2*.075);}',
' o=vec4(c,0.);}'].join('\n');

/* 帯(流星・線)と光の粒と文字 */
var RV=HD+'layout(location=0)in vec2 aP;layout(location=1)in vec4 aC;layout(location=2)in float aU;uniform vec2 uRes;out vec4 vC;out float vU;void main(){vC=aC;vU=aU;vec2 q=aP/uRes*2.-1.;gl_Position=vec4(q.x,-q.y,0.,1.);}';
var RF=HD+'in vec4 vC;in float vU;out vec4 o;void main(){float a=1.-vU*vU;a=a*a;o=vec4(vC.rgb*vC.a*(a*.42+pow(a,6.)*1.5),0.);}';
var PV=HD+'layout(location=0)in vec3 aP;layout(location=1)in vec4 aC;uniform vec2 uRes;uniform float uPx;out vec4 vC;out float vS;void main(){vC=aC;vec2 q=aP.xy/uRes*2.-1.;gl_Position=vec4(q.x,-q.y,0.,1.);vS=max(aP.z*uPx,1.);gl_PointSize=min(vS*6.,220.);}';
var PF=HD+'in vec4 vC;in float vS;out vec4 o;void main(){vec2 p=(gl_PointCoord-.5)*6.;float r=dot(p,p);o=vec4(vC.rgb*vC.a*(exp(-r*1.5)+.05/(1.+r*3.)*smoothstep(9.,3.,r)),0.);}';
/* 文字が粒になって集まる */
var GV=HD+[
'layout(location=0)in vec2 aP;layout(location=1)in vec4 aS;uniform vec2 uRes,uTo;uniform float uK,uPx,uT;uniform vec3 uCol;out vec4 vC;out float vS;',
'float ez(float t){return t*t*t*(t*(t*6.-15.)+10.);}',
'void main(){float d=aS.x*.50;float k=ez(clamp((uK-d)/(1.-.50),0.,1.));float an=aS.y*6.2831853;vec2 dv=uTo-aP;float L=length(dv);',
' vec2 pr=vec2(-dv.y,dv.x)/max(L,1.);float ar=sin(k*3.14159);vec2 c=aP+dv*.34+pr*(L*.30+26.)*(.55+.9*(aS.z-.5))+vec2(0.,-18.)+vec2(cos(an),sin(an))*(8.+34.*aS.w*aS.w);vec2 fl=vec2(sin(k*9.+aP.x*.021),cos(k*7.+aP.y*.03))*ar*7.;',
' vec2 p=(1.-k)*(1.-k)*aP+2.*k*(1.-k)*c+k*k*uTo+fl;p+=vec2(cos(an*3.+uT*2.),sin(an*2.+uT*2.))*1.6*smoothstep(0.,.1,uK);',
' vec2 q=p/uRes*2.-1.;gl_Position=vec4(q.x,-q.y,0.,1.);float sp=pow(aS.w,9.);float b=.30+1.9*sp*(.6+.4*sin(uT*14.+an*5.));float a=smoothstep(0.,.05,uK+aS.x*.02)*mix(1.,.05,smoothstep(.1,.95,k))*(1.-smoothstep(.95,1.,k));',
' vC=vec4(uCol*b,a);vS=(.46+.62*sp)*uPx;gl_PointSize=vS*6.;}'].join('\n');
var TV=HD+[
'layout(location=0)in vec2 aP;layout(location=1)in vec2 aT;layout(location=2)in vec4 aL;layout(location=3)in vec4 aC;',  /* aL: 行の x 比, 始まり, 終わり, 強さ */
'uniform vec2 uRes;uniform vec2 uOff;out vec2 vT;out vec4 vL;out vec4 vC;void main(){vT=aT;vL=aL;vC=aC;vec2 q=(aP+uOff)/uRes*2.-1.;gl_Position=vec4(q.x,-q.y,0.,1.);}'].join('\n');
var TF=HD+NOISE+[
'in vec2 vT;in vec4 vL;in vec4 vC;uniform sampler2D uTx;uniform float uTau,uOut,uHot,uMul;out vec4 o;',
'void main(){float a=texture(uTx,vT).a;float t=mix(vL.y,vL.z,vL.x);float ag=uTau-t;float rv=smoothstep(-.015,.07,ag);float ht=exp(-max(ag,0.)*2.6)*step(0.,ag);',
' float ds=1.;if(uOut>0.){float n=vn(vT*vec2(textureSize(uTx,0))*.09)*.55+vn(vT*vec2(textureSize(uTx,0))*.3)*.45;ds=1.-smoothstep(n-.25,n+.05,uOut*1.3-.15);}',
' float k=a*rv*ds*vC.a;vec3 c=mix(vC.rgb,vec3(1.,.95,.84),ht*.8)*(1.+ht*uHot);o=vec4(c*k*uMul,k*min(1.,uMul));}'].join('\n');

/* にじみ(縮めて、広げて足す)と仕上げ */
var DF=HD+'in vec2 v;uniform sampler2D uA;uniform vec2 uP;uniform float uTh;out vec4 o;void main(){vec3 c=vec3(0.);vec2 p=uP;c+=texture(uA,v).rgb*4.;c+=(texture(uA,v+p).rgb+texture(uA,v-p).rgb+texture(uA,v+vec2(p.x,-p.y)).rgb+texture(uA,v-vec2(p.x,-p.y)).rgb);c/=8.;if(uTh>0.){c=min(c,vec3(14.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(uTh*.35,uTh*1.6,l);}o=vec4(c,1.);}';
var UF=HD+'in vec2 v;uniform sampler2D uA,uB;uniform vec2 uP;uniform float uW;out vec4 o;void main(){vec2 p=uP;vec3 c=texture(uB,v+vec2(-2.*p.x,0.)).rgb+texture(uB,v+vec2(2.*p.x,0.)).rgb+texture(uB,v+vec2(0.,2.*p.y)).rgb+texture(uB,v+vec2(0.,-2.*p.y)).rgb;c+=2.*(texture(uB,v+p).rgb+texture(uB,v-p).rgb+texture(uB,v+vec2(p.x,-p.y)).rgb+texture(uB,v+vec2(-p.x,p.y)).rgb);o=vec4(texture(uA,v).rgb+c/12.*uW,1.);}';
var CF=HD+NOISE+[
'in vec2 v;uniform sampler2D uA,uB;uniform float uBl,uEx,uFade,uT,uVig;uniform vec2 uRes;uniform vec3 uTint;out vec4 o;',
'vec3 tm(vec3 x){x*=uEx;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}',
'void main(){vec3 c=texture(uA,v).rgb+texture(uB,v).rgb*uBl;vec2 q=v-.5;c*=1.-uVig*dot(q,q)*1.1;c*=uTint;c=tm(c*uFade);c=pow(c,vec3(1./2.2));',
' float n=h21(gl_FragCoord.xy+fract(uT*.37)*311.)+h21(gl_FragCoord.yx*1.3+fract(uT*.53)*173.)-1.;c+=n*(1.35/255.);o=vec4(c,1.);}'].join('\n');

/* ========================================================================= */
function Sky(canvas,cfg){
  var gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false,stencil:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
  if(!gl)throw new Error('no-webgl2');
  var self=this,hdr=!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'));gl.getExtension('OES_texture_float_linear');
  this.gl=gl;this.cfg=cfg;this.hdr=hdr;this.maxTex=gl.getParameter(gl.MAX_TEXTURE_SIZE);this.lost=false;
  canvas.addEventListener('webglcontextlost',function(e){e.preventDefault();self.lost=true});
  function sh(t,s){var o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o}
  function prog(vs,fs){var p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,vs));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)){var L=gl.getProgramInfoLog(p)||'';gl.getAttachedShaders(p).forEach(function(s){L+='\n'+(gl.getShaderInfoLog(s)||'')});throw new Error('shader: '+L)}
    var u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(var i=0;i<n;i++){var a=gl.getActiveUniform(p,i).name.replace('[0]','');u[a]=gl.getUniformLocation(p,a)}return{p:p,u:u}}
  var P={mw:prog(FSQ,MWF),wv:prog(FSQ,WVF),world:prog(FSQ.replace('out vec2 v;','').replace('v=p;',''),WF),star:prog(SV,SF),rib:prog(RV,RF),pt:prog(PV,PF),ga:prog(GV,PF.replace('vC.rgb*vC.a*','vC.rgb*vC.a*')),tx:prog(TV,TF),dn:prog(FSQ,DF),up:prog(FSQ,UF),fin:prog(FSQ,CF)};
  var vao0=gl.createVertexArray();
  function tex(w,h,int,fmt,type,data,o){var t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,int,w,h,0,fmt,type,data||null);
    o=o||{};gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,o.mip?gl.LINEAR_MIPMAP_LINEAR:(o.near?gl.NEAREST:gl.LINEAR));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,o.near?gl.NEAREST:gl.LINEAR);
    var wr=o.rep?gl.REPEAT:gl.CLAMP_TO_EDGE;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wr);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,o.repS?gl.CLAMP_TO_EDGE:wr);if(o.repS)gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);return t}
  function fbo(t){var f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return f}
  function target(w,h){var t=hdr?tex(w,h,gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT):tex(w,h,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE);return{t:t,f:fbo(t),w:w,h:h}}
  function use(p){gl.useProgram(p.p);return p.u}
  function bind(u,loc,t){gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(loc,u)}
  function tri(){gl.bindVertexArray(vao0);gl.drawArrays(gl.TRIANGLES,0,3)}
  function mips(t){gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D)}
  var aniso=gl.getExtension('EXT_texture_filter_anisotropic');

  /* 一度だけ焼く絵: 天の川・波・ざらつき */
  var mwT=tex(2048,512,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,null,{mip:1,repS:1});var f=fbo(mwT);gl.viewport(0,0,2048,512);use(P.mw);tri();mips(mwT);gl.deleteFramebuffer(f);
  var wvT=hdr?tex(512,512,gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT,null,{mip:1,rep:1}):tex(512,512,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,null,{mip:1,rep:1});f=fbo(wvT);gl.viewport(0,0,512,512);use(P.wv);tri();mips(wvT);gl.deleteFramebuffer(f);
  if(aniso){gl.bindTexture(gl.TEXTURE_2D,wvT);gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))}
  var nzT=(function(){ /* 継ぎ目のない雲状のざらつき(R 大, G 中, B 小) */
    var S=256,o=new Uint8Array(S*S*4),r=rng(11),k;
    function lay(cell){var g=[],n=S/cell,i;for(i=0;i<n*n;i++)g[i]=r();return function(x,y){var X=x/cell,Y=y/cell,x0=Math.floor(X),y0=Math.floor(Y),fx=X-x0,fy=Y-y0;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);
      var a=g[(y0%n)*n+x0%n],b=g[(y0%n)*n+(x0+1)%n],c=g[((y0+1)%n)*n+x0%n],d=g[((y0+1)%n)*n+(x0+1)%n];return a+(b-a)*fx+(c-a)*fy+(a-b-c+d)*fx*fy}}
    var A=[lay(64),lay(32),lay(16),lay(8),lay(4),lay(2)];
    for(var y=0;y<S;y++)for(var x=0;x<S;x++){k=(y*S+x)*4;var a=A[0](x,y),b=A[1](x,y),c=A[2](x,y),d=A[3](x,y),e=A[4](x,y),g=A[5](x,y);
      o[k]=255*(a*.42+b*.28+c*.18+d*.12);o[k+1]=255*(1-Math.abs(2*(b*.4+c*.3+d*.2+e*.1)-1));o[k+2]=255*(c*.25+d*.3+e*.25+g*.2);o[k+3]=255}
    var t=tex(S,S,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,o,{mip:1,rep:1});mips(t);if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,4);return t})();
  var blk=tex(1,1,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,0]));

  /* ---------- 星 ---------- */
  this.E2W=skyMatrix(cfg);var W2E=tr(this.E2W);this.W2G=mul(EQ2GAL,W2E);
  function bvCol(b){ /* 色指数 → 色。目で見た時のように、ほんのり */
    var t=4600*(1/(.92*b+1.7)+1/(.92*b+.62)),x=t/100,r,g,bl;r=x<=66?255:329.7*Math.pow(x-60,-.1332);g=x<=66?99.47*Math.log(x)-161.12:288.12*Math.pow(x-60,-.0755);bl=x>=66?255:138.52*Math.log(x-10)-305.04;
    r=Math.pow(clamp(r,0,255)/255,2.2);g=Math.pow(clamp(g,0,255)/255,2.2);bl=Math.pow(clamp(bl,0,255)/255,2.2);var l=.3*r+.59*g+.11*bl;return[r/l*.92+.08,g/l*.92+.08,bl/l*.92+.08]}
  var ST=[],S0=window.SKY_STARS||[],i,self2=this;
  function eq(ra,de){ra*=D2R;de*=D2R;return[Math.cos(de)*Math.cos(ra),Math.cos(de)*Math.sin(ra),Math.sin(de)]}
  for(i=0;i<S0.length;i++){var e=eq(S0[i][0],S0[i][1]),w=mv(this.E2W,e);if(w[1]<-.03)continue;ST.push({e:e,w:w,m:S0[i][2],bv:S0[i][3],n:S0[i][4],p:-1})}
  (cfg.planets||[]).forEach(function(p){var e=eq(p[0],p[1]);ST.push({e:e,w:mv(self2.E2W,e),m:p[2],bv:p[3],n:p[4],p:-1,planet:1})});
  this.named={};ST.forEach(function(s){if(s.n)self2.named[s.n]=s});
  /* 176 人の星: 見渡せる範囲の明るい星を、互いに近すぎないように選ぶ。どの星が誰かは cfg.assign が決める。旗竿の灯りに隠れる星(RG.hide)は使わない。
     惑星は毎年動くので、人の星にはしない。三つ星は、最後に全員で探す星なので、誰のものにもしない */
  var RG=cfg.region||{y0:-82,y1:82,a0:9,a1:80},own={Alnitak:1,Alnilam:1,Mintaka:1};
  var cand=ST.filter(function(s){s.alt=Math.asin(clamp(s.w[1],-1,1))*R2D;s.yaw=Math.atan2(s.w[0],-s.w[2])*R2D;return !s.planet&&!own[s.n]&&s.alt>RG.a0&&s.alt<RG.a1&&s.yaw>RG.y0&&s.yaw<RG.y1&&!(RG.hide&&RG.hide(s.yaw,s.alt))&&(!RG.only||RG.only(s))}).sort(function(a,b){return a.m-b.m});
  var chosen=[],sep=RG.sep||3.6,avoid=['Alnitak','Alnilam','Mintaka'].map(function(n){return self2.named[n]}).filter(Boolean);
  for(;sep>.6;sep*=.93){chosen=[];var cs=Math.cos(sep*D2R),ca=Math.cos(1.6*D2R);for(i=0;i<cand.length&&chosen.length<cfg.people;i++){var c=cand[i],ok=!avoid.some(function(q){return c.w[0]*q.w[0]+c.w[1]*q.w[1]+c.w[2]*q.w[2]>ca});for(var j=0;ok&&j<chosen.length;j++){var q=chosen[j].w;if(c.w[0]*q[0]+c.w[1]*q[1]+c.w[2]*q[2]>cs)ok=false}if(ok)chosen.push(c)}if(chosen.length>=cfg.people)break}
  this.sep=sep;if(cfg.assign)cfg.assign(chosen);else chosen.forEach(function(s,i){s.p=i});
  chosen.sort(function(a,b){return a.p-b.p});this.people=chosen;
  /* 目に見えるか見えないかの暗い星。天の川に沿って濃くする(これだけは乱数。明るい星はすべて実在) */
  var R=rng(2026),faint=0,G=this.W2G;while(faint<cfg.faint){var u=R()*2-1,a=R()*6.2832,k=Math.sqrt(1-u*u),wd=[k*Math.cos(a),u,k*Math.sin(a)];if(wd[1]<0)continue;var g=mv(G,wd),b=Math.asin(clamp(g[2],-1,1))*R2D;
    if(R()>.13+.87*Math.exp(-b*b/(2*9.5*9.5)))continue;ST.push({e:mv(W2E,wd),w:wd,m:6.0+2.3*Math.pow(R(),.48),bv:R()*1.1-.1,p:-1});faint++}
  var va=new Float32Array(ST.length*10);for(i=0;i<ST.length;i++){var s=ST[i],cc=bvCol(s.bv);va.set([s.e[0],s.e[1],s.e[2],s.m,(i*.6180339)%1,s.p,R(),cc[0],cc[1],cc[2]],i*10)}
  this.nStars=ST.length;var sVao=gl.createVertexArray();gl.bindVertexArray(sVao);var sB=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,sB);gl.bufferData(gl.ARRAY_BUFFER,va,gl.STATIC_DRAW);
  [[0,3,0],[1,4,12],[2,3,28]].forEach(function(a){gl.enableVertexAttribArray(a[0]);gl.vertexAttribPointer(a[0],a[1],gl.FLOAT,false,40,a[2])});
  var pplD=new Uint8Array(64*16*4),pplT=tex(64,16,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,pplD,{near:1});this.ppl=pplD;
  this.touchPeople=function(){gl.bindTexture(gl.TEXTURE_2D,pplT);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,64,16,gl.RGBA,gl.UNSIGNED_BYTE,pplD)};
  /* 海に光の柱を落とす明るい星 */
  var br=ST.filter(function(s){return s.w[1]>.12&&s.m<.6&&Math.abs(Math.atan2(s.w[0],-s.w[2]))<1.6}).sort(function(a,b){return a.m-b.m}).slice(0,4),brA=new Float32Array(16),brC=new Float32Array(12);
  br.forEach(function(s,i){var c=bvCol(s.bv);brA.set([s.w[0],s.w[1],s.w[2],.010*Math.pow(10,-.4*s.m*.6)],i*4);brC.set(c,i*3)});

  /* ---------- 動く形 ---------- */
  function dyn(stride,attrs){var vao=gl.createVertexArray(),b=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,b);attrs.forEach(function(a,i){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,a[0],gl.FLOAT,false,stride*4,a[1]*4)});return{v:vao,b:b,s:stride,cap:0}}
  function upload(d,arr,n){gl.bindVertexArray(d.v);gl.bindBuffer(gl.ARRAY_BUFFER,d.b);if(n>d.cap){d.cap=Math.max(n,d.cap*2,256);gl.bufferData(gl.ARRAY_BUFFER,d.cap*4,gl.DYNAMIC_DRAW)}gl.bufferSubData(gl.ARRAY_BUFFER,0,arr,0,n)}
  var rib=dyn(7,[[2,0],[4,2],[1,6]]),pts=dyn(7,[[3,0],[4,3]]),ribA=new Float32Array(7*6*3000),ribN=0,ptA=new Float32Array(7*3000),ptN=0;
  /* 帯: 点の列 [x,y,太さ,r,g,b,a] を渡す(CSS px) */
  this.ribbon=function(L){for(var i=0;i<L.length-1;i++){if(ribN+42>ribA.length)return;var A=L[i],B=L[i+1],dx=B[0]-A[0],dy=B[1]-A[1],l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l;
    var P0=L[i-1]||A,N0=L[i+2]||B,ax=B[0]-P0[0],ay=B[1]-P0[1],al=Math.hypot(ax,ay)||1,bx=N0[0]-A[0],by=N0[1]-A[1],bl=Math.hypot(bx,by)||1,nax=-ay/al,nay=ax/al,nbx=-by/bl,nby=bx/bl;
    function v(p,x,y,s){ribA[ribN++]=p[0]+x*p[2]*s;ribA[ribN++]=p[1]+y*p[2]*s;ribA[ribN++]=p[3];ribA[ribN++]=p[4];ribA[ribN++]=p[5];ribA[ribN++]=p[6];ribA[ribN++]=s}
    v(A,nax,nay,-1);v(A,nax,nay,1);v(B,nbx,nby,-1);v(B,nbx,nby,-1);v(A,nax,nay,1);v(B,nbx,nby,1)}};
  this.point=function(x,y,s,r,g,b,a){if(ptN+7>ptA.length)return;ptA[ptN++]=x;ptA[ptN++]=y;ptA[ptN++]=s;ptA[ptN++]=r;ptA[ptN++]=g;ptA[ptN++]=b;ptA[ptN++]=a};

  /* 光る文字。lines: [{text,font,x,y(基線),ls,col:[r,g,b],a,t0,t1}] CSS px */
  this.makeText=function(lines,W,H){
    var k=Math.min(3,self.dpr*(self.dpr<1.5?1.5:1)),x0=1e9,y0=1e9,x1=-1e9,y1=-1e9,cv=document.createElement('canvas'),c=cv.getContext('2d');
    lines.forEach(function(L){c.font=L.font;try{c.letterSpacing=(L.ls||0)+'px'}catch(e){}L.w=c.measureText(L.text).width;var fs=+/([\d.]+)px/.exec(L.font)[1];L.fs=fs;x0=Math.min(x0,L.x-8);x1=Math.max(x1,L.x+L.w+8);y0=Math.min(y0,L.y-fs*1.15);y1=Math.max(y1,L.y+fs*.45)});
    x0=Math.floor(x0);y0=Math.floor(y0);var mx=4096;k=Math.min(k,mx/(x1-x0),mx/(y1-y0));cv.width=Math.ceil((x1-x0)*k);cv.height=Math.ceil((y1-y0)*k);
    c.setTransform(k,0,0,k,-x0*k,-y0*k);c.fillStyle='#fff';c.textBaseline='alphabetic';lines.forEach(function(L){c.font=L.font;try{c.letterSpacing=(L.ls||0)+'px'}catch(e){}c.fillText(L.text,L.x,L.y)});
    var t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,cv);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.generateMipmap(gl.TEXTURE_2D);
    var A=[],vw=x1-x0,vh=y1-y0;lines.forEach(function(L){var a=L.x-6,b=L.x+L.w+6,tp=L.y-L.fs*1.12,bt=L.y+L.fs*.42,co=L.col||[1,1,1];
      function v(x,y,f){A.push(x,y,(x-x0)/vw,(y-y0)/vh,f,L.t0||0,L.t1||0,1,co[0],co[1],co[2],L.a==null?1:L.a)}
      v(a,tp,0);v(a,bt,0);v(b,tp,1);v(b,tp,1);v(a,bt,0);v(b,bt,1)});
    var d=dyn(12,[[2,0],[2,2],[4,4],[4,8]]);var arr=new Float32Array(A);upload(d,arr,arr.length);
    /* 粒にする時のために、文字の点を拾っておく */
    function sample(max){var id=c.getImageData(0,0,cv.width,cv.height).data,L=[],w=cv.width,h=cv.height,st=Math.max(1,Math.round(k*.9));for(var y=0;y<h;y+=st)for(var x=0;x<w;x+=st)if(id[(y*w+x)*4+3]>120)L.push([x/k+x0,y/k+y0]);
      var o=[],step=Math.max(1,L.length/max);for(var i=0;i<L.length;i+=step)o.push(L[Math.floor(i)]);return o}
    return{t:t,d:d,n:A.length/12,x0:x0,y0:y0,x1:x1,y1:y1,sample:sample,free:function(){gl.deleteTexture(t);gl.deleteBuffer(d.b);gl.deleteVertexArray(d.v)}}};
  this.makeGather=function(P){var A=new Float32Array(P.length*6),r=Math.random,x0=1e9,x1=-1e9;P.forEach(function(p){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0])});P.forEach(function(p,i){A.set([p[0],p[1],clamp((p[0]-x0)/(x1-x0||1)*.55+r()*.45,0,1),r(),r(),r()],i*6)});
    var d=dyn(6,[[2,0],[4,2]]);upload(d,A,A.length);return{d:d,n:P.length,free:function(){gl.deleteBuffer(d.b);gl.deleteVertexArray(d.v)}}};

  /* 名前の札: 全員の名前を一枚に描いておき、星の横に置く */
  var atlas=null,labD=dyn(12,[[2,0],[2,2],[4,4],[4,8]]),labA=new Float32Array(12*6*300),labN=0;
  this.makeAtlas=function(names,font,lsz){var k=Math.min(3,Math.max(2,self.dpr)),cv=document.createElement('canvas'),c=cv.getContext('2d'),W=1024,x=0,y=0,rh=Math.ceil(lsz*1.7),R=[];c.font=font;
    function set(n){var o=typeof n==='string'?{t:n}:n;c.font=o.font||font;try{c.letterSpacing=(o.ls||0)+'px'}catch(e){}return o.t}
    names.forEach(function(n){var t=set(n),w=Math.ceil(c.measureText(t).width)+8;if(x+w>W){x=0;y+=rh}R.push([x,y,w,rh]);x+=w});cv.width=W*k;cv.height=(y+rh)*k;c.setTransform(k,0,0,k,0,0);c.font=font;c.fillStyle='#fff';c.textBaseline='middle';names.forEach(function(n,i){var t=set(n);c.fillText(t,R[i][0]+4,R[i][1]+rh/2)});
    if(atlas)gl.deleteTexture(atlas.t);var t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,cv);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    atlas={t:t,R:R,W:W,H:y+rh}};
  this.label=function(i,x,y,col,a,right){if(!atlas||labN+72>labA.length)return;var r=atlas.R[i];if(!r)return;if(right)x-=r[2];y-=r[3]/2;x=Math.round(x*self.dpr)/self.dpr;y=Math.round(y*self.dpr)/self.dpr;
    function v(px,py,u,w){labA[labN++]=px;labA[labN++]=py;labA[labN++]=u/atlas.W;labA[labN++]=w/atlas.H;labA[labN++]=0;labA[labN++]=-9;labA[labN++]=-9;labA[labN++]=1;labA[labN++]=col[0];labA[labN++]=col[1];labA[labN++]=col[2];labA[labN++]=a}
    var X=x+r[2],Y=y+r[3];v(x,y,r[0],r[1]);v(x,Y,r[0],r[1]+r[3]);v(X,y,r[0]+r[2],r[1]);v(X,y,r[0]+r[2],r[1]);v(x,Y,r[0],r[1]+r[3]);v(X,Y,r[0]+r[2],r[1]+r[3])};
  this.labelW=function(i){return atlas?atlas.R[i][2]:0};

  /* ---------- 絵(Blender で描いた船と甲板) ---------- */
  /* 国のエリアの色の地図。w×h の小さな絵を、明るさが変わった時だけ送り直す */
  var arT=null,arB=[0,0,1,1];this.setArea=function(w,h,box,data){if(!arT){arT=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,arT);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,data);[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]].forEach(function(p){gl.texParameteri(gl.TEXTURE_2D,p[0],p[1])});arB=[box[0],box[2],1/(box[1]-box[0]),1/(box[3]-box[2])]}else{gl.bindTexture(gl.TEXTURE_2D,arT);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data)}};
  var T={shL:blk,shN:blk,dkA:blk,dkB:blk,dkC:blk};this.has={ship:false,deck:false};
  this.setImage=function(key,img,mip){var t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,img);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    if(mip){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)}else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);if(T[key]!==blk)gl.deleteTexture(T[key]);T[key]=t};

  /* ---------- 画面の大きさ ---------- */
  var S=null,mipsB=[];this.q=1;
  this.resize=function(cw,ch,dpr,q){self.W=cw;self.H=ch;self.dpr=dpr;self.q=q||1;canvas.width=Math.round(cw*dpr);canvas.height=Math.round(ch*dpr);alloc(Math.round(cw*dpr*self.q),Math.round(ch*dpr*self.q))};
  function alloc(w,h){[S].concat(mipsB).forEach(function(t){if(t){gl.deleteTexture(t.t);gl.deleteFramebuffer(t.f)}});S=target(w,h);mipsB=[];var a=w,b=h;for(var i=0;i<6;i++){a=Math.max(2,a>>1);b=Math.max(2,b>>1);if(b<8||a<8)break;mipsB.push(target(a,b))}}

  /* ---------- 視線 ---------- */
  this.view={yaw:0,pitch:0,roll:0,fov:60,swR:0,swP:0};this.stage=null;   /* stage: 海と甲板だけを別の視線で写す時の {yaw,pitch,fov}。星だけを近くへ寄せられる */
  this.setCam=function(){var v=this.view,L=mul(ry(-v.yaw*D2R),rx(v.pitch*D2R));
    /* 船の揺れを、甲板と水平線へ半分ずつ分ける(人の体は、どちらにも少しだけ付いていく) */
    var sw=mul(rz(v.swR*D2R),rx(v.swP*D2R)),half=mul(rz(v.swR*.45*D2R),rx(v.swP*.45*D2R)),rest=mul(rz(-v.swR*.55*D2R),rx(-v.swP*.55*D2R));
    this.WM=mul(half,mul(L,rz(v.roll*D2R)));this.SM=mul(rest,mul(L,rz(v.roll*D2R)));this.W2C=tr(this.WM);this.S2C=tr(this.SM);this.W2S=mul(this.SM,this.W2C);this.tan=Math.tan(v.fov*D2R/2);var g=this.stage;if(g){L=mul(ry(-g.yaw*D2R),rx(g.pitch*D2R));sw=v.sg==null?1:v.sg;half=mul(rz(v.swR*.45*sw*D2R),rx(v.swP*.45*sw*D2R));rest=mul(rz(-v.swR*.55*sw*D2R),rx(-v.swP*.55*sw*D2R));this.WMs=mul(half,L);this.SMs=mul(rest,L);this.S2C=tr(this.SMs);this.tanS=Math.tan(g.fov*D2R/2)}else{this.WMs=this.WM;this.SMs=this.SM;this.tanS=this.tan}};
  /* 世界の向き → 画面(CSS px)。後ろなら null */
  this.toScr=function(w,ship){var c=mv(ship?this.S2C:this.W2C,w);if(c[2]>-.03)return null;var k=1/(-c[2]*(ship?this.tanS:this.tan)),asp=this.W/this.H;return[(c[0]*k/asp*.5+.5)*this.W,(.5-c[1]*k*.5)*this.H]};
  this.toDir=function(x,y){var asp=this.W/this.H,q=[(x/this.W*2-1)*asp*this.tan,(1-y/this.H*2)*this.tan,-1],l=Math.hypot(q[0],q[1],1);return mv(this.WM,[q[0]/l,q[1]/l,-1/l])};

  /* ---------- 一枚描く ---------- */
  this.begin=function(){ribN=0;ptN=0;labN=0};
  this.draw=function(o){
    if(self.lost)return;var u,W=self.W,H=self.H;
    gl.disable(gl.BLEND);gl.bindFramebuffer(gl.FRAMEBUFFER,S.f);gl.viewport(0,0,S.w,S.h);
    u=use(P.world);gl.uniform2f(u.uRes,S.w,S.h);gl.uniform1f(u.uTan,self.tanS);gl.uniform1f(u.uT,o.seaT);gl.uniform1f(u.uAdv,o.adv);gl.uniform1f(u.uH,o.eye);gl.uniform1f(u.uSky,o.sky);gl.uniform1f(u.uMW,o.mw);gl.uniform1f(u.uExpo,o.shipGain||1);gl.uniform1f(u.uBrK,.62*sm(1.5,7,o.lim));
    gl.uniformMatrix3fv(u.uWM,false,self.WMs);gl.uniformMatrix3fv(u.uSM,false,self.SMs);gl.uniformMatrix3fv(u.uW2G,false,self.W2G);
    bind(0,u.uMwT,mwT);bind(1,u.uWav,wvT);bind(2,u.uNz,nzT);bind(3,u.uShL,T.shL);bind(4,u.uShN,T.shN);bind(5,u.uDkA,T.dkA);bind(6,u.uDkB,T.dkB);bind(7,u.uDkC,T.dkC);bind(9,u.uAr,arT||blk);gl.uniform4fv(u.uArB,arB);gl.uniform1f(u.uArK,arT&&o.area||0);
    var sh=o.ship&&self.has.ship?o.ship:null,dk=o.deck&&self.has.deck?o.deck:null;gl.uniform1f(u.uShipOn,sh?1:0);gl.uniform1f(u.uDeckOn,dk?(o.deckA==null?1:o.deckA):0);
    if(sh){gl.uniform4f(u.uShip,sh.D,sh.x,sh.w,sh.h);gl.uniform2f(u.uShS,sh.Sl,sh.Sn);gl.uniform1f(u.uShLit,sh.lit);gl.uniform3f(u.uShipB,sh.texW,0,0)}
    if(dk){gl.uniform3fv(u.uLamp,dk.lamp);gl.uniform3fv(u.uFlood,dk.flood);gl.uniform3fv(u.uStr,dk.string);gl.uniform3fv(u.uNight,dk.night);gl.uniform3fv(u.uStern,dk.stern);gl.uniform3fv(u.uSpill,dk.spill)}
    gl.uniform4fv(u.uBr,brA);gl.uniform3fv(u.uBrC,brC);tri();
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
    if(o.lim>-3){u=use(P.star);gl.uniformMatrix3fv(u.uE2W,false,self.E2W);gl.uniformMatrix3fv(u.uW2C,false,self.W2C);gl.uniformMatrix3fv(u.uW2S,false,self.W2S);gl.uniform1f(u.uTan,self.tan);gl.uniform1f(u.uStg,self.stage?1:0);gl.uniform1f(u.uTanS,self.tanS);gl.uniformMatrix3fv(u.uWMs,false,self.WMs);gl.uniformMatrix3fv(u.uSMs,false,self.SMs);gl.uniform1f(u.uAsp,W/H);gl.uniform1f(u.uT,o.t);gl.uniform1f(u.uLim,o.lim);
      gl.uniform1f(u.uPx,self.dpr*self.q*(o.starPx||1));gl.uniform1f(u.uGain,o.starGain);gl.uniform1f(u.uDim,o.dim||0);gl.uniform1f(u.uPp,o.pp||0);gl.uniform1f(u.uBg,o.bg==null?1:o.bg);var hl=o.hole;gl.uniform4f(u.uHole,hl?hl[0]:0,hl?H-hl[1]:0,hl?hl[2]:0,hl?hl[3]:0);gl.uniform2f(u.uRes,W,H);
      bind(5,u.uDkA,T.dkA);gl.uniform1f(u.uDeckOn,dk?(o.deckA==null?1:o.deckA):0);bind(3,u.uShL,T.shL);gl.uniform1f(u.uShipOn,sh?1:0);if(sh)gl.uniform4f(u.uShip,sh.D,sh.x,sh.w,sh.h);gl.uniform1f(u.uH,o.eye);bind(8,u.uPpl,pplT);gl.bindVertexArray(sVao);gl.drawArrays(gl.POINTS,0,self.nStars)}
    if(ribN){u=use(P.rib);gl.uniform2f(u.uRes,W,H);upload(rib,ribA,ribN);gl.drawArrays(gl.TRIANGLES,0,ribN/7)}
    if(ptN){u=use(P.pt);gl.uniform2f(u.uRes,W,H);gl.uniform1f(u.uPx,self.dpr*self.q);upload(pts,ptA,ptN);gl.drawArrays(gl.POINTS,0,ptN/7)}
    (o.gathers||[]).forEach(function(g){u=use(P.ga);gl.uniform2f(u.uRes,W,H);gl.uniform2f(u.uTo,g.to[0],g.to[1]);gl.uniform1f(u.uK,g.k);gl.uniform1f(u.uPx,self.dpr*self.q);gl.uniform1f(u.uT,o.t);gl.uniform3fv(u.uCol,g.col);gl.bindVertexArray(g.g.d.v);gl.drawArrays(gl.POINTS,0,g.g.n)});
    function texts(mul,hot){(o.texts||[]).forEach(function(t){if(t.a===0)return;u=use(P.tx);gl.uniform2f(u.uRes,W,H);gl.uniform2f(u.uOff,t.dx||0,t.dy||0);gl.uniform1f(u.uTau,t.tau);gl.uniform1f(u.uOut,t.out||0);gl.uniform1f(u.uHot,hot);gl.uniform1f(u.uMul,mul*(t.a==null?1:t.a));bind(0,u.uTx,t.b.t);gl.bindVertexArray(t.b.d.v);gl.drawArrays(gl.TRIANGLES,0,t.b.n)})}
    texts(o.textGlow==null?.05:o.textGlow,10);
    if(labN&&atlas){u=use(P.tx);gl.uniform2f(u.uRes,W,H);gl.uniform2f(u.uOff,0,0);gl.uniform1f(u.uTau,9);gl.uniform1f(u.uOut,0);gl.uniform1f(u.uHot,0);gl.uniform1f(u.uMul,.030);bind(0,u.uTx,atlas.t);upload(labD,labA,labN);gl.drawArrays(gl.TRIANGLES,0,labN/12)}
    gl.disable(gl.BLEND);
    /* にじみ */
    var src=S,i;for(i=0;i<mipsB.length;i++){gl.bindFramebuffer(gl.FRAMEBUFFER,mipsB[i].f);gl.viewport(0,0,mipsB[i].w,mipsB[i].h);u=use(P.dn);bind(0,u.uA,src.t);gl.uniform2f(u.uP,.5/mipsB[i].w,.5/mipsB[i].h);gl.uniform1f(u.uTh,i===0?(o.bloomTh||.10):0);tri();src=mipsB[i]}
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
    for(i=mipsB.length-1;i>0;i--){gl.bindFramebuffer(gl.FRAMEBUFFER,mipsB[i-1].f);gl.viewport(0,0,mipsB[i-1].w,mipsB[i-1].h);u=use(P.up);bind(0,u.uA,blk);bind(1,u.uB,mipsB[i].t);gl.uniform2f(u.uP,.5/mipsB[i].w,.5/mipsB[i].h);gl.uniform1f(u.uW,.92);tri()}
    gl.disable(gl.BLEND);
    /* 仕上げ */
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height);u=use(P.fin);bind(0,u.uA,S.t);bind(1,u.uB,mipsB[0].t);gl.uniform1f(u.uBl,o.bloom==null?.30:o.bloom);gl.uniform1f(u.uEx,o.exposure||1);gl.uniform1f(u.uFade,o.fade==null?1:o.fade);gl.uniform1f(u.uT,o.grainT==null?o.t:o.grainT);gl.uniform1f(u.uVig,o.vig==null?.7:o.vig);gl.uniform2f(u.uRes,canvas.width,canvas.height);gl.uniform3f(u.uTint,1,1,1);tri();
    /* 文字は、にじみの上にもう一度、くっきりと置く */
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);texts(o.fade==null?1:Math.min(1,o.fade),.2);
    if(labN&&atlas){u=use(P.tx);gl.uniform2f(u.uRes,W,H);gl.uniform2f(u.uOff,0,0);gl.uniform1f(u.uTau,9);gl.uniform1f(u.uOut,0);gl.uniform1f(u.uHot,0);gl.uniform1f(u.uMul,1);bind(0,u.uTx,atlas.t);gl.bindVertexArray(labD.v);gl.drawArrays(gl.TRIANGLES,0,labN/12)}
    gl.disable(gl.BLEND);
  };
  this.err=function(){return gl.getError()};
}
window.SGSky={Sky:Sky,dirOf:dirOf,mv:mv,clamp:clamp,sm:sm,rng:rng,R2D:R2D,D2R:D2R};
})();
