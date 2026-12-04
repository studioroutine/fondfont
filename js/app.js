/* © 2026 Margaux Minodier — Studio Routine. Logiciel libre sous licence GNU GPL v3 ou plus récente (voir COPYING). Le nom FondFont, son titre et son identité visuelle sont réservés. */
/* FondFont — application (ordinateur). */
(function(){
'use strict';
if(window.__PAD)return; /* mode « tablette » sur le téléphone : voir phone.js */

var $=function(id){return document.getElementById(id)};
var CW=560,CH=640,BASE=460,CAP=320,ACC=70,DESC=550,XH=300;   /* XH : hauteur des minuscules (hauteur d’x) */      /* zone de dessin */
var OX=54,OY=40,TW=622,TH=688;                            /* plaque : règles + zone de dessin */

/* ---------- caractères ---------- */
function chars(s){return s.split('').map(function(c){return[c,c]})}
var GROUPS=[
 {k:'g_letters',col:'--fg',items:chars('ABCDEFGHIJKLMNOPQRSTUVWXYZ')},
 {k:'g_lower',col:'--fg',items:chars('abcdefghijklmnopqrstuvwxyz')},
 {k:'g_accents',col:'--red',items:chars('ÉÈÀÙÇ').concat([['acute','´'],['grave','`'],['circ','^'],['diaer','¨']],chars('ÁÍÓÚÜÑÂÊÎÔÛÄËÏÖÌÒÝŸéèàùçáíóúüñâêîôûäëïöìòýÿ'))},
 {k:'g_digits',col:'--green',items:chars('0123456789')},
 {k:'g_symbols',col:'--ochre',items:chars('&@€$%#+−×/*?!;:,.()[]«»"’-—=_')},
 {k:'g_extras',col:'--muted',items:chars('ŒœÆæß¿¡°…~<>|')}
];
var ALL=[];GROUPS.forEach(function(g){g.items.forEach(function(x){ALL.push(x)})});
var BYCHAR={};ALL.forEach(function(x){BYCHAR[x[1]]=x[0];BYCHAR[x[0]]=x[0]});
function label(id){var f=ALL.filter(function(x){return x[0]===id})[0];return f?f[1]:id}

/* ---------- graisses ---------- */
var WEIGHTS=[
 {k:'xl',style:'ExtraLight',wclass:200,mult:.55,n:'wn_xl'},
 {k:'l', style:'Light',     wclass:300,mult:.75,n:'wn_l'},
 {k:'r', style:'Regular',   wclass:400,mult:1,  n:'wn_r'},
 {k:'b', style:'Bold',      wclass:700,mult:1.35,n:'wn_b'},
 {k:'k', style:'Black',     wclass:900,mult:1.7, n:'wn_k'}
];
function pct(w){return Math.max(2,Math.round(settings.weight*w.mult))}

/* ---------- état ---------- */
var data={};
var settings={smooth:3,weight:15,thick:true,raw:false,tex:0,texf:0,lang:'en',sound:false,snap:true,ghost:false};
var snapY=null;   /* repère aimanté en ce moment (ou null) */
var font={name:'Ma police',tracking:0,wordSpace:0,on:{xl:false,l:true,r:true,b:true,k:false}};
var cur={id:'A',vi:0},drawing=null,penDown=false,lastPt=null,saveT=null;
var filter='all',query='',pvWeight='r';

function G(id){if(!data[id])data[id]={v:[{s:[]},{s:[]},{s:[]}]};return data[id]}
function filled(id){var g=data[id];if(!g)return 0;return g.v.filter(function(v){return v.s.length}).length}
function css(n){return getComputedStyle(document.documentElement).getPropertyValue(n).trim()}
function L(k,vars){
  var s=(I18N[settings.lang]||I18N.en)[k];if(s===undefined)s=I18N.fr[k];if(s===undefined)return k;
  if(vars)for(var v in vars)s=s.split('{'+v+'}').join(vars[v]);
  return s;
}

/* ---------- géométrie du tracé ---------- */
function resample(p,step){
  if(p.length<2)return p.slice();
  var out=[p[0]],acc=0;
  for(var i=1;i<p.length;i++){
    var a=p[i-1],b=p[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(d===0)continue;
    var t=step-acc;
    while(t<=d){out.push([a[0]+(b[0]-a[0])*t/d,a[1]+(b[1]-a[1])*t/d]);t+=step}
    acc=d-(t-step);
  }
  var l=p[p.length-1],o=out[out.length-1];
  if(Math.hypot(l[0]-o[0],l[1]-o[1])>0.5)out.push(l);
  return out;
}
function smoothPts(p,level){
  if(p.length<3||level<=0)return p.slice();
  var q=resample(p,3),r=Math.max(1,Math.round(level*1.3));
  for(var pass=0;pass<3;pass++){
    var n=q.length,out=[];
    for(var i=0;i<n;i++){
      var a=Math.min(r,i,n-1-i),sx=0,sy=0,c=0;
      for(var j=i-a;j<=i+a;j++){sx+=q[j][0];sy+=q[j][1];c++}
      out.push([sx/c,sy/c]);
    }
    q=out;
  }
  return q;
}
function strokePath(ctx,p,ox,oy){
  ctx.beginPath();if(!p.length)return;
  ctx.moveTo(p[0][0]+ox,p[0][1]+oy);
  if(p.length===1){ctx.lineTo(p[0][0]+ox+0.01,p[0][1]+oy);return}
  if(p.length===2){ctx.lineTo(p[1][0]+ox,p[1][1]+oy);return}
  for(var i=1;i<p.length-1;i++){
    var mx=(p[i][0]+p[i+1][0])/2,my=(p[i][1]+p[i+1][1])/2;
    ctx.quadraticCurveTo(p[i][0]+ox,p[i][1]+oy,mx+ox,my+oy);
  }
  var l=p[p.length-1];ctx.lineTo(l[0]+ox,l[1]+oy);
}
function pathD(p,ox,oy){
  var f=function(v){return Math.round(v*10)/10};
  if(!p.length)return '';
  var d='M'+f(p[0][0]+ox)+' '+f(p[0][1]+oy);
  if(p.length===1)return d+'h0.01';
  if(p.length===2)return d+'L'+f(p[1][0]+ox)+' '+f(p[1][1]+oy);
  for(var i=1;i<p.length-1;i++){
    var mx=(p[i][0]+p[i+1][0])/2,my=(p[i][1]+p[i+1][1])/2;
    d+='Q'+f(p[i][0]+ox)+' '+f(p[i][1]+oy)+' '+f(mx+ox)+' '+f(my+oy);
  }
  var l=p[p.length-1];return d+'L'+f(l[0]+ox)+' '+f(l[1]+oy);
}
function drawStrokes(ctx,strokes,ox,oy,lw,color,alpha,level){
  ctx.save();ctx.strokeStyle=color;ctx.globalAlpha=alpha;ctx.lineWidth=lw;ctx.lineCap='round';ctx.lineJoin='round';
  strokes.forEach(function(st){strokePath(ctx,smoothPts(st,level),ox,oy);ctx.stroke()});
  ctx.restore();
}
/* pinceaux texturés (voir tex.js) : calque mis en cache, recalculé seulement si le trait ou les réglages changent */
var texC={key:'',L:null};
function drawTexLayer(ctx,strokes,ox,oy,lw,fg,level){
  var key=[settings.tex,settings.texf,level,lw,K,fg,ox,oy,strokes.length,strokes.map(function(s){var l=s[s.length-1];return s.length+':'+s[0][0]+','+s[0][1]+','+l[0]+','+l[1]}).join(';')].join('|');
  if(texC.key!==key){
    var polys=strokes.map(function(s){return smoothPts(s,level).map(function(p){return [p[0]+ox,p[1]+oy]})});
    texC={key:key,L:FondFontTex.layer(polys,lw,settings.tex,K,FondFontTex.rgb(fg),FondFontTex.opts(settings.texf||0))};
  }
  var L=texC.L;if(L&&L.cv)ctx.drawImage(L.cv,L.x,L.y,L.w,L.h);
}
function renderTexSeg(){
  var box=$('texseg');if(!box)return;box.innerHTML='';
  for(var i=0;i<=3;i++)(function(i){
    var b=document.createElement('button');b.type='button';b.className='btn s';b.style.padding='0 10px';
    b.setAttribute('aria-pressed',(settings.tex||0)===i);b.textContent=L(i?'tex'+i:'texoff');
    b.onclick=function(){settings.tex=i;Snd.tick();renderTexSeg();redraw();renderFontPanel();scheduleSave();pushState();if(!$('dlgPreview').hidden)renderPreview()};
    box.appendChild(b);
  })(i);
  var fb=$('texfseg'),ff=$('texffld');if(!fb)return;fb.innerHTML='';ff.style.display=settings.tex?'':'none';
  for(var j=0;j<=2;j++)(function(j){
    var b=document.createElement('button');b.type='button';b.className='btn s';b.style.padding='0 10px';
    b.setAttribute('aria-pressed',(settings.texf||0)===j);b.textContent=L('texf'+j);
    b.onclick=function(){settings.texf=j;Snd.tick();renderTexSeg();redraw();renderFontPanel();scheduleSave();pushState();if(!$('dlgPreview').hidden)renderPreview()};
    fb.appendChild(b);
  })(j);
}
function glyphBox(strokes,lvl){
  var a=1e9,b=-1e9;
  strokes.forEach(function(s){smoothPts(s,lvl).forEach(function(p){if(p[0]<a)a=p[0];if(p[0]>b)b=p[0]})});
  return a>b?null:[a,b];
}

/* ---------- zone de dessin ---------- */
var cv=$('cv'),cx=cv.getContext('2d'),K=1;
function fitCanvas(){
  var r=cv.getBoundingClientRect();if(r.width<20)return;
  var d=window.devicePixelRatio||1;K=r.width*d/TW;
  cv.width=Math.round(TW*K);cv.height=Math.round(TH*K);redraw();
}
/* grain de papier de la surface de dessin (bruit fixe, toujours le même) */
var paperPat=null;
function paper(cx){
  if(paperPat)return paperPat;
  var t=document.createElement('canvas');t.width=t.height=256;
  var c=t.getContext('2d'),im=c.createImageData(256,256),s=12345;
  for(var i=0;i<im.data.length;i+=4){
    s=(s*1664525+1013904223)>>>0;var r=s/4294967296;
    im.data[i]=107;im.data[i+1]=100;im.data[i+2]=88;im.data[i+3]=r<.45?0:Math.round((r-.45)/.55*46);
  }
  c.putImageData(im,0,0);paperPat=cx.createPattern(t,'repeat');return paperPat;
}
function redraw(){
  cx.setTransform(K,0,0,K,0,0);cx.clearRect(0,0,TW,TH);
  var fg=css('--fg'),plate=css('--plate'),muted=css('--muted'),red=css('--red'),ghost=css('--ghost'),acc=css('--green');
  cx.fillStyle=plate;cx.fillRect(0,0,TW,TH);
  /* règles (typomètre) */
  cx.strokeStyle=fg;cx.fillStyle=fg;cx.lineWidth=1.1;cx.font='italic 16px "EB Garamond",Georgia,serif';
  cx.beginPath();
  for(var v=0;v<=CW;v+=10){var Lh=v%100===0?14:(v%50===0?9:5);cx.moveTo(OX+v+.5,OY-3);cx.lineTo(OX+v+.5,OY-3-Lh)}
  for(var w=0;w<=CH;w+=10){var Lw=w%100===0?14:(w%50===0?9:5);cx.moveTo(OX-3,OY+w+.5);cx.lineTo(OX-3-Lw,OY+w+.5)}
  cx.stroke();
  cx.textAlign='left';for(v=0;v<=CW;v+=100)cx.fillText(String(v),OX+v+3,OY-21);
  cx.textAlign='right';for(w=100;w<=CH;w+=100)cx.fillText(String(w),OX-20,OY+w+4);
  /* feuille */
  cx.fillStyle='#FBFAF7';cx.fillRect(OX,OY,CW,CH);cx.fillStyle=paper(cx);cx.fillRect(OX,OY,CW,CH);
  cx.strokeStyle='rgba(42,42,45,.6)';cx.lineWidth=1.5;cx.strokeRect(OX,OY,CW,CH);
  if(settings.ghost)drawGuide(fg);
  var g1=cx.createLinearGradient(0,OY,0,OY+14);g1.addColorStop(0,'rgba(92,90,86,.28)');g1.addColorStop(1,'rgba(92,90,86,0)');
  cx.fillStyle=g1;cx.fillRect(OX,OY,CW,14);
  var g2=cx.createLinearGradient(OX,0,OX+14,0);g2.addColorStop(0,'rgba(92,90,86,.28)');g2.addColorStop(1,'rgba(92,90,86,0)');
  cx.fillStyle=g2;cx.fillRect(OX,OY,14,CH);
  /* repères a à e */
  cx.textAlign='left';cx.font='italic 17px "EB Garamond",Georgia,serif';
  [[ACC,'gd1'],[BASE-CAP,'gd2'],[XH,'gd5'],[BASE,'gd3'],[DESC,'gd4']].forEach(function(g,i){
    cx.save();var hot=snapY===g[0],bl=g[0]===BASE;cx.strokeStyle=hot?fg:muted;cx.lineWidth=hot?2:(bl?1.8:1);cx.setLineDash(bl||hot?[]:[7,6]);
    cx.beginPath();cx.moveTo(OX,OY+g[0]+.5);cx.lineTo(OX+CW,OY+g[0]+.5);cx.stroke();cx.restore();
    cx.fillStyle=muted;cx.fillText('abcde'.charAt(i)+'. '+L(g[1]),OX+12,OY+g[0]-7);
  });
  /* tracés */
  var gl=G(cur.id),thick=settings.thick,lw=thick?settings.weight/100*CAP:5,lvl=settings.smooth;
  var fo=settings.ghost?-1:firstOther();   /* guide allumé : il remplace le gris de la variante précédente */
  if(fo>=0)drawStrokes(cx,gl.v[fo].s,OX,OY,Math.max(3,lw*.6),ghost,.8,lvl);
  var vv=gl.v[cur.vi],all=vv.s.concat(drawing?[drawing]:[]);
  if(settings.raw)drawStrokes(cx,all,OX,OY,1.5,acc,.6,0);
  if(thick&&settings.tex){
    if(vv.s.length)drawTexLayer(cx,vv.s,OX,OY,lw,fg,lvl);
    if(drawing)drawStrokes(cx,[drawing],OX,OY,lw,fg,1,lvl);   /* trait en cours : net, il prend son pinceau au lever du stylo */
  }else drawStrokes(cx,all,OX,OY,lw,fg,1,lvl);
}
/* guide : la lettre en gris très clair derrière le dessin (une seule police : sans empattements). Capitales calées sur la hauteur des capitales ; minuscules étirées par tranches : corps sur le repère c, tiges sur le repère b, queues sur le repère e */
var GUIDEF='"Helvetica Neue",Helvetica,Arial,sans-serif';
function drawGuide(fg){
  var ch=label(cur.id);if(!ch||ch.length!==1||'´`^¨'.indexOf(ch)>=0)return;
  drawGhost(fg);
}
function drawGhost(fg){
  var ch=label(cur.id),low=ch!==ch.toUpperCase()&&ch.length===1,fam=GUIDEF;
  cx.save();cx.globalAlpha=.14;cx.fillStyle=fg;cx.textAlign='center';cx.textBaseline='alphabetic';
  cx.font='400 100px '+fam;
  function m(c){return cx.measureText(c)}
  if(!low){   /* capitale, chiffre, signe : hauteur de capitale = repère b */
    var size=100*CAP/(m('H').actualBoundingBoxAscent||65);
    cx.font='400 '+size.toFixed(1)+'px '+fam;cx.fillText(ch,OX+CW/2,OY+BASE);cx.restore();return;
  }
  /* minuscule : étirée par tranches pour que le corps touche le repère c, les tiges le repère b et les queues le repère e */
  var xh=m('x').actualBoundingBoxAscent||45,asc=m('l').actualBoundingBoxAscent||70,dsc=m('p').actualBoundingBoxDescent||20;
  cx.textAlign='left';var g=m(ch),up=Math.max(g.actualBoundingBoxAscent,xh),dn=Math.max(g.actualBoundingBoxDescent,0),w=g.actualBoundingBoxLeft+g.actualBoundingBoxRight;
  var k=4,y0=Math.ceil(up*k)+4,oc=document.createElement('canvas');
  oc.width=Math.ceil(w*k)+8;oc.height=y0+Math.ceil(dn*k)+4;
  var o=oc.getContext('2d');o.font='400 '+(100*k)+'px '+fam;o.fillStyle=fg;o.textBaseline='alphabetic';o.textAlign='left';
  o.fillText(ch,4+g.actualBoundingBoxLeft*k,y0);
  var s1=(BASE-XH)/xh,s3=(DESC-BASE)/Math.max(1,dsc);
  /* le corps va jusqu'à la hauteur des rondes (« o »), un peu au-dessus de celle des lettres plates : leur dépassement n'est pas étiré avec les tiges */
  var oh=Math.min(Math.max(m('o').actualBoundingBoxAscent||xh,xh),up),bh=oh*s1;
  var dw=oc.width/k*s1,dx=OX+CW/2-dw/2,yb=OY+BASE,yx=yb-bh,sx=y0-oh*k,stem='bdfhklß'.indexOf(ch)>=0;
  cx.drawImage(oc,0,sx,oc.width,oh*k,dx,yx,dw,bh);                                   /* corps */
  if(sx>0){
    var Uh=sx/k;
    if(!stem){cx.drawImage(oc,0,0,oc.width,sx,dx,yx-Uh*s1,dw,Uh*s1)}      /* accents, points : forme gardée */
    else{   /* tiges : l'étirement est concentré sur la tige ; le haut (crochet du f, boucle du ß) garde ses proportions */
      var T=Uh*.55,r=sx-(Uh-T)*k,Ht=(CAP-bh)*Uh/Math.max(1,asc-oh),Hl=Math.max(1,Ht-T*s1);
      cx.drawImage(oc,0,r,oc.width,sx-r,dx,yx-Hl,dw,Hl);
      cx.drawImage(oc,0,0,oc.width,r,dx,yx-Hl-r/k*s1,dw,r/k*s1)}
  }
  if(oc.height>y0)cx.drawImage(oc,0,y0,oc.width,oc.height-y0,dx,yb,dw,(oc.height-y0)/k*s3); /* queues */
  cx.restore();
}
function firstOther(){var g=G(cur.id);for(var i=0;i<g.v.length;i++){if(i!==cur.vi&&g.v[i].s.length)return i}return -1}
/* ---------- interactions de dessin ---------- */
function pos(e){var r=cv.getBoundingClientRect();return[(e.clientX-r.left)*TW/r.width-OX,(e.clientY-r.top)*TH/r.height-OY]}
var GUIDES=[ACC,BASE-CAP,XH,BASE,DESC];
function snap(p,e){
  snapY=null;
  if((!settings.snap&&window.matchMedia('(max-width:1100px)').matches)||(e&&e.altKey))return p;
  var T=7,best=null;
  GUIDES.forEach(function(g){var d=Math.abs(p[1]-g);if(d<T&&(best===null||d<Math.abs(p[1]-best)))best=g});
  if(best!==null){snapY=best;return [p[0],best]}
  return p;
}
function startStroke(p){lastRawY=p[1];drawing=[p];Snd.penStart();redraw()}
var lastRawY=null,lastBuzz=0;
function buzz(y){
  if(!navigator.vibrate||!window.matchMedia||!matchMedia('(pointer:coarse)').matches)return;
  if(lastRawY!==null){
    var lo=Math.min(lastRawY,y),hi=Math.max(lastRawY,y),now=Date.now();
    for(var i=0;i<GUIDES.length;i++){var g=GUIDES[i];
      if(g>lo&&g<=hi||g>=lo&&g<hi){ if(now-lastBuzz>60){lastBuzz=now;try{navigator.vibrate(i===2?18:10)}catch(_){}} break; }}
  }
  lastRawY=y;
}
function addPt(p,e){if(!drawing)return;buzz(p[1]);p=snap([Math.max(0,p[0]),Math.max(0,p[1])],e);var l=drawing[drawing.length-1],d=Math.hypot(p[0]-l[0],p[1]-l[1]);if(d>=1.5){drawing.push(p);Snd.penMove(d);redraw()}}
function endStroke(){
  if(!drawing)return;
  var s=drawing;drawing=null;snapY=null;Snd.penEnd();
  if(s.length===1)s=[s[0],[s[0][0]+0.01,s[0][1]]];
  G(cur.id).v[cur.vi].s.push(s);strokeSeq++;changed();
}
cv.addEventListener('pointerdown',function(e){
  var p=pos(e);
  if(penDown)return;
  if(p[0]<0||p[0]>CW+12||p[1]<0||p[1]>CH+12)return;
  try{cv.setPointerCapture(e.pointerId)}catch(x){}
  startStroke(snap(p,e));e.preventDefault();
});
cv.addEventListener('pointermove',function(e){var p=pos(e);lastPt=p;if(drawing)addPt(p,e)});
function up(){if(!penDown)endStroke()}
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
window.addEventListener('keydown',function(e){
  if(e.key==='Escape'){closeDlg();return}
  var t=e.target;
  if(t&&(t.tagName==='TEXTAREA'||(t.tagName==='INPUT'&&t.type==='text')))return;
  if(anyDlg())return;
  var keepSpace=t&&(t.tagName==='BUTTON'||t.tagName==='SELECT'||(t.tagName==='INPUT'&&t.type!=='range'));
  if(e.code==='Space'&&!keepSpace){
    e.preventDefault();if(e.repeat)return;
    if(!penDown){penDown=true;startStroke(lastPt||[CW/2,BASE])}
    else{penDown=false;endStroke()}
  }
  if((e.metaKey||e.ctrlKey)&&(e.key==='z'||e.key==='Z')){e.preventDefault();undo()}
  /* flèches gauche / droite : caractère précédent / suivant (sauf sur un curseur ou une liste, qui s'en servent, et pendant un trait) */
  if((e.key==='ArrowLeft'||e.key==='ArrowRight')&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.shiftKey&&!penDown&&!drawing
     &&!(t&&(t.tagName==='SELECT'||(t.tagName==='INPUT'&&t.type==='range')))){
    e.preventDefault();if(e.key==='ArrowLeft')prevChar();else nextChar();
  }
});

var acts=[],strokeSeq=0;
function undo(){
  var t=acts[acts.length-1];
  if(t&&t.seq===strokeSeq){          // dernière action = suppression de variante ou effacement
    acts.pop();var g=G(t.id);
    if(t.k==='del'){g.v.splice(Math.min(t.vi,g.v.length),0,t.v)}else{g.v[t.vi].s=t.s}
    Snd.undo();select(t.id,t.vi,true);changed();return;
  }
  var v=G(cur.id).v[cur.vi];if(v.s.length){v.s.pop();if(strokeSeq>0)strokeSeq--;Snd.undo();changed()}
}
function clearVar(){var v=G(cur.id).v[cur.vi];if(v.s.length)acts.push({k:'clr',id:cur.id,vi:cur.vi,s:v.s,seq:strokeSeq});v.s=[];Snd.bin();changed()}
function addVar(){var g=G(cur.id);if(g.v.length<8){g.v.push({s:[]});Snd.tick();select(cur.id,g.v.length-1,true)}}
function delVar(){
  var g=G(cur.id);if(g.v.length<=1)return;
  acts.push({k:'del',id:cur.id,vi:cur.vi,v:g.v[cur.vi],seq:strokeSeq});
  g.v.splice(cur.vi,1);if(cur.vi>=g.v.length)cur.vi=g.v.length-1;Snd.undo();changed();
}
function step(d){var i=ALL.findIndex(function(x){return x[0]===cur.id});select(ALL[(i+d+ALL.length)%ALL.length][0],0)}
function nextChar(){step(1)}function prevChar(){step(-1)}
function changed(){redraw();renderCasse();renderTabs();renderProgress();renderFontPanel();scheduleSave();pushState();if($('dlgPreview').hidden===false)renderPreview()}
function select(id,vi,quiet){
  cur.id=id;cur.vi=vi||0;if(!quiet)Snd.clack();
  redraw();renderCasse();renderTabs();pushState();
  var sel=$('list').querySelector('.tile.sel');if(sel&&sel.scrollIntoView)sel.scrollIntoView({block:'nearest'});
}

/* ---------- la casse ---------- */
$('list').addEventListener('mouseover',function(e){var t=e.target.closest&&e.target.closest('.tile');if(t&&!t.contains(e.relatedTarget))Snd.hover()});
document.addEventListener('input',function(e){var t=e.target;if(t&&t.type==='range'){var mn=+t.min||0,mx=+t.max||100;Snd.slide((t.value-mn)/(mx-mn||1))}});
function renderCasse(){
  var box=$('list'),keep=box.scrollTop;box.innerHTML='';
  var shown=0;
  GROUPS.forEach(function(gr){
    var items=gr.items.filter(function(x){
      if(filter==='todo'&&filled(x[0])>0)return false;
      if(query&&x[1].toLowerCase().indexOf(query)<0&&x[0].toLowerCase().indexOf(query)<0)return false;
      return true;
    });
    if(!items.length)return;
    shown+=items.length;
    var done=gr.items.filter(function(x){return filled(x[0])>0}).length;
    var sec=document.createElement('section');sec.style.setProperty('--gc','var('+gr.col+')');
    var h=document.createElement('div');h.className='gh';
    h.innerHTML='<i></i><h3 class="sc"></h3><span class="hair"></span><span class="cnt it"></span>';
    h.querySelector('h3').textContent=L(gr.k);h.querySelector('.cnt').textContent=done+' / '+gr.items.length;
    sec.appendChild(h);
    var grid=document.createElement('div');grid.className='grid';
    items.forEach(function(x){
      var n=filled(x[0]),b=document.createElement('button');
      b.type='button';b.className='tile'+(x[0]===cur.id?' sel':'')+(n?'':' todo');
      b.textContent=x[1];b.setAttribute('aria-label',x[1]+(n?'':' ('+L('todo').toLowerCase()+')'));
      var pips=document.createElement('span');pips.className='pips';
      var g=data[x[0]],tot=Math.max(3,g?g.v.length:3);
      for(var i=0;i<tot;i++){var p=document.createElement('i');p.className='pip'+(g&&g.v[i]&&g.v[i].s.length?' f':'');pips.appendChild(p)}
      b.appendChild(pips);
      b.onclick=function(){select(x[0],0);if(window.__compact&&window.__compact())window.__goStep(2)};
      grid.appendChild(b);
    });
    sec.appendChild(grid);box.appendChild(sec);
  });
  if(!shown){var p=document.createElement('p');p.className='empty';p.textContent=L('none');box.appendChild(p)}
  box.scrollTop=keep;
  var todo=ALL.filter(function(x){return !filled(x[0])}).length;
  $('fAll').textContent=L('all')+' · '+ALL.length;$('fTodo').textContent=L('todo')+' · '+todo;
  $('fAll').setAttribute('aria-pressed',filter==='all');$('fTodo').setAttribute('aria-pressed',filter==='todo');
}
function renderTabs(){
  var g=G(cur.id),box=$('vtabs');box.innerHTML='';
  var ci=ALL.filter(function(x){return x[0]===cur.id})[0];$('curchar').textContent=ci?ci[1]:'';$('curchar').setAttribute('aria-label',(ci?ci[1]:'')+'');
  g.v.forEach(function(v,i){
    var b=document.createElement('button');b.type='button';b.className='btn sq s';b.setAttribute('aria-pressed',i===cur.vi);
    b.setAttribute('aria-label',L('var')+' '+(i+1)+(v.s.length?'':' ('+L('todo').toLowerCase()+')'));b.title=L('var')+' '+(i+1);
    b.textContent=i+1;if(!v.s.length)b.style.color='var(--muted)';
    b.onclick=function(){cur.vi=i;Snd.tick();redraw();renderTabs();pushState()};box.appendChild(b);
  });
  if(g.v.length>1){var m=document.createElement('button');m.type='button';m.className='btn sq s';m.textContent='−';m.setAttribute('aria-label',L('delvar'));m.title=L('delvar');m.onclick=delVar;box.appendChild(m)}
  if(g.v.length<8){var a=document.createElement('button');a.type='button';a.className='btn sq s dash';a.textContent='+';a.setAttribute('aria-label',L('addvar'));a.title=L('addvar');a.onclick=addVar;box.appendChild(a)}
}
function renderProgress(){
  var d=ALL.filter(function(x){return filled(x[0])>0}).length;
  $('progn').textContent=d+' / '+ALL.length;$('barfill').style.width=(100*d/ALL.length)+'%';
  $('barwrap').setAttribute('aria-label',d+' / '+ALL.length+' '+L('progl'));
}

/* ---------- panneau : tracé ---------- */
function syncUI(){
  $('smooth').value=settings.smooth;$('smv').textContent=settings.smooth;renderTexSeg();$('snapchk').checked=settings.snap!==false;$('ghostchk').checked=!!settings.ghost;
  $('weight').value=settings.weight;$('wv').textContent=settings.weight;
  $('thick').checked=!!settings.thick;$('rawv').checked=!!settings.raw;
  $('fname').value=font.name;
  $('trk').value=font.tracking;$('trkv').textContent=signed(font.tracking);
  $('wsp').value=font.wordSpace;$('wspv').textContent=signed(font.wordSpace);
  $('pspace').value=font.tracking;
}
function signed(n){return (n>0?'+':'')+n}
$('snapchk').onchange=function(e){settings.snap=e.target.checked;Snd.tick();scheduleSave()};
$('ghostchk').onchange=function(e){settings.ghost=e.target.checked;Snd.tick();redraw();scheduleSave();pushState()};
$('smooth').oninput=function(e){settings.smooth=+e.target.value;$('smv').textContent=settings.smooth;redraw();renderFontPanel();scheduleSave();pushState()};
$('weight').oninput=function(e){settings.weight=+e.target.value;$('wv').textContent=settings.weight;redraw();renderFontPanel();scheduleSave();pushState()};
$('thick').onchange=function(e){settings.thick=e.target.checked;Snd.tick();redraw();scheduleSave();pushState()};
$('rawv').onchange=function(e){settings.raw=e.target.checked;Snd.tick();redraw();scheduleSave();pushState()};

/* ---------- panneau : police ---------- */
/* lettres accentuées fabriquées comme dans la police (fontbuild.js) : lettre + accent dessiné posé au-dessus */
var COMP={'Á':['A','acute'],'Â':['A','circ'],'Ä':['A','diaer'],'Ê':['E','circ'],'Ë':['E','diaer'],
 'Ì':['I','grave'],'Í':['I','acute'],'Î':['I','circ'],'Ï':['I','diaer'],'Ò':['O','grave'],'Ó':['O','acute'],'Ô':['O','circ'],'Ö':['O','diaer'],
 'Ú':['U','acute'],'Û':['U','circ'],'Ü':['U','diaer'],'Ý':['Y','acute'],'Ÿ':['Y','diaer']};
/* minuscules accentuées : minuscule dessinée + accent (sinon la capitale accentuée prend le relais) */
(function(L){for(var c in L)COMP[c]=L[c]})({'é':['e','acute'],'è':['e','grave'],'à':['a','grave'],'ù':['u','grave'],'á':['a','acute'],'í':['i','acute'],'ó':['o','acute'],'ú':['u','acute'],'ü':['u','diaer'],
 'â':['a','circ'],'ê':['e','circ'],'î':['i','circ'],'ô':['o','circ'],'û':['u','circ'],'ä':['a','diaer'],'ë':['e','diaer'],'ï':['i','diaer'],'ö':['o','diaer'],
 'ì':['i','grave'],'ò':['o','grave'],'ý':['y','acute'],'ÿ':['y','diaer']});
function drawn(id){var g=data[id];return g?g.v.filter(function(v){return v.s.length}):[]}
function compVariants(ch,wpct){
  var bs=drawn(COMP[ch][0]),as=drawn(COMP[ch][1]);if(!as.length)return [];
  function box(ss){var b=[1e9,1e9,-1e9,-1e9];ss.forEach(function(st){st.forEach(function(p){b[0]=Math.min(b[0],p[0]);b[1]=Math.min(b[1],p[1]);b[2]=Math.max(b[2],p[0]);b[3]=Math.max(b[3],p[1])})});return b}
  if(COMP[ch][0]==='i')bs=bs.map(function(bv){   /* í ì î ï : on retire le point du i */
    var ss=bv.s,bx=ss.map(function(st){return box([st])}),m=0;bx.forEach(function(b,k){if(b[3]-b[1]>bx[m][3]-bx[m][1])m=k});
    return {s:ss.filter(function(st,k){return k===m||bx[k][3]>bx[m][1]})};
  });
  return bs.map(function(bv,i){
    var a=as[i%as.length].s,bb=box(bv.s),ab=box(a);
    var dx=(bb[0]+bb[2])/2-(ab[0]+ab[2])/2,dy=bb[1]-wpct/100*CAP-10-ab[3];
    return {s:bv.s.concat(a.map(function(st){return st.map(function(p){return [p[0]+dx,p[1]+dy]})}))};
  });
}
function runSVG(text,sc,wpct,opts){
  opts=opts||{};
  var S0=700/(CAP+settings.weight/100*CAP);
  var gapPx=0.16*CAP+font.tracking/S0,spPx=0.5*CAP+font.wordSpace/S0;
  var x=20,seen={},parts=[],glyphs=[],lvl=settings.smooth,missing=0,first=true;
  Array.from(text).forEach(function(ch){
    if(ch===' '){x+=spPx;first=true;return}
    var vs=[],id=ch;
    /* dessinée à la main, sinon fabriquée (lettre + accent), sinon la capitale */
    for(var up=ch;!vs.length;){
      id=BYCHAR[up]||up;vs=drawn(id);if(!vs.length&&COMP[up])vs=compVariants(up,wpct);
      var u=up.toUpperCase();if(vs.length||u===up||u.length>1)break;up=u;
    }
    if(!vs.length){missing++;return}
    var i=(seen[id]||0)%vs.length;seen[id]=(seen[id]||0)+1;
    var b=glyphBox(vs[i].s,lvl);if(!b)return;
    if(!first)x+=gapPx;
    var ox=x-b[0],d='';
    vs[i].s.forEach(function(st){d+=pathD(smoothPts(st,lvl),ox,-60)});
    parts.push('<path d="'+d+'"/>');
    glyphs.push({s:vs[i].s,ox:ox});
    x+=b[1]-b[0];first=false;
  });
  var W=Math.max(40,Math.round((x+20)*sc)),H=Math.round((DESC-60+20)*sc);
  if(settings.tex&&parts.length){
    var cs=sc*2,polys=[];
    glyphs.forEach(function(g){g.s.forEach(function(st){polys.push(smoothPts(st,lvl).map(function(p){return [(p[0]+g.ox)*cs,(p[1]-50)*cs]}))})});
    var cvb=FondFontTex.brush(Math.max(1,W*2),Math.max(1,H*2),polys,wpct/100*CAP*cs,settings.tex,FondFontTex.rgb(css('--fg')),FondFontTex.opts(settings.texf||0));
    if(cvb)return {w:W,h:H,count:parts.length,missing:missing,
      svg:'<svg viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'" style="display:block;max-width:100%;height:auto" role="img" aria-label="'+esc(text)+'"><image href="'+cvb.toDataURL()+'" width="'+W+'" height="'+H+'"/></svg>'};
  }
  return {w:W,h:H,count:parts.length,missing:missing,
   svg:'<svg viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'" fill="none" stroke="'+css('--fg')+'" stroke-width="'+(wpct/100*CAP)+'" stroke-linecap="round" stroke-linejoin="round" style="display:block;max-width:100%;height:auto" role="img" aria-label="'+esc(text)+'"><g transform="scale('+sc+') translate(0 '+10+')">'+parts.join('')+'</g></svg>'};
}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;')}
var SWKEY='fondfont-mot',SWDEF='Champs Fleury',SWMAX=16;
function sampleWord(){return SWDEF}
$('spword').value=sampleWord();$('spword').maxLength=SWMAX;
$('spword').oninput=function(e){renderFontPanel()};
function renderFontPanel(){
  $('fnamehint').textContent=L('fnamehint',{name:font.name||'Ma police'});
  var w=sampleWord(),r=w.trim()?runSVG(w,.17,settings.weight):{count:0};
  $('spsample').innerHTML=(r.count?r.svg:'')+'<p class="samplenote">'+esc(L('spnote'))+'</p>';
  var box=$('wlist');box.innerHTML='';
  WEIGHTS.forEach(function(w){
    var on=!!font.on[w.k],p=pct(w);
    var row=document.createElement('label');row.className='wrow'+(on?' on':'');
    row.innerHTML='<input class="chk" type="checkbox"'+(on?' checked':'')+'><span class="nm"></span><span class="it"></span>'+wsample(p);
    row.querySelector('.nm').textContent=L(w.n);row.querySelector('.it').textContent=p+' %';
    row.querySelector('input').onchange=function(e){font.on[w.k]=e.target.checked;Snd.tick();renderFontPanel();scheduleSave()};
    box.appendChild(row);
  });
  var n=WEIGHTS.filter(function(w){return font.on[w.k]}).length;
  var b=$('exportBtn');b.textContent=n===0?L('export0'):n===1?L('export1'):L('exportn',{n:n});b.disabled=n===0;b.style.opacity=n?1:.5;
  renderPvSeg();
}
function wsample(p){
  var sc=.13,x=6,parts='';
  ['F','F'].forEach(function(ch){
    var g=data[ch],v=g&&g.v.filter(function(q){return q.s.length})[0];
    var b=v&&glyphBox(v.s,settings.smooth);
    if(!b){ /* pas encore de F dessiné : un F de repère pour que l'aperçu des graisses s'affiche toujours */
      var ox=x/sc,oy=8/sc-140;
      parts+='<g transform="scale('+sc+')" opacity=".55"><path d="M'+(ox+10)+','+(140+oy)+'L'+(ox+10)+','+(460+oy)+'M'+(ox+10)+','+(140+oy)+'L'+(ox+210)+','+(140+oy)+'M'+(ox+10)+','+(300+oy)+'L'+(ox+160)+','+(300+oy)+'"/></g>';x+=230*sc+7;return;}
    var d='';v.s.forEach(function(st){d+=pathD(smoothPts(st,settings.smooth),x/sc-b[0],8/sc-140)});
    parts+='<g transform="scale('+sc+')"><path d="'+d+'"/></g>';x+=(b[1]-b[0])*sc+7;
  });
  return '<svg aria-hidden="true" width="80" height="58" viewBox="0 0 80 58" fill="none" stroke="'+css('--fg')+'" stroke-width="'+(p/100*CAP).toFixed(2)+'" stroke-linecap="round" stroke-linejoin="round">'+parts+'</svg>';
}
$('fname').oninput=function(e){font.name=e.target.value;renderFontPanel();scheduleSave()};
$('trk').oninput=function(e){font.tracking=+e.target.value;$('trkv').textContent=signed(font.tracking);$('pspace').value=font.tracking;renderFontPanel();scheduleSave();if(!$('dlgPreview').hidden)renderPreview()};
$('wsp').oninput=function(e){font.wordSpace=+e.target.value;$('wspv').textContent=signed(font.wordSpace);renderFontPanel();scheduleSave();if(!$('dlgPreview').hidden)renderPreview()};
$('spreset').onclick=function(){var was=font.tracking!==0||font.wordSpace!==0;font.tracking=0;font.wordSpace=0;Snd.tick();setStatus(L(was?'spresetok':'spresetno'));syncUI();renderFontPanel();scheduleSave();if(!$('dlgPreview').hidden)renderPreview()};

/* ---------- export du projet ---------- */
function slug(s){return (s||'fondfont').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'fondfont'}
function buildProject(){
  var out={format:'fondfont-projet/1',canvas:{w:CW,h:CH,baseline:BASE,capHeight:CAP,accentLine:ACC,descenderLine:DESC},
    settings:{smooth:settings.smooth,weightPct:settings.weight,tex:settings.tex||0,texf:settings.texf||0},
    font:{name:font.name||'Ma police',tracking:font.tracking,wordSpace:font.wordSpace,
      weights:WEIGHTS.filter(function(w){return font.on[w.k]}).map(function(w){return{key:w.k,style:w.style,wclass:w.wclass,pct:pct(w)}})},
    glyphs:{}};
  ALL.forEach(function(x){
    var g=data[x[0]];if(!g)return;
    var vs=g.v.filter(function(v){return v.s.length});if(!vs.length)return;
    out.glyphs[x[0]]={char:x[1],variants:vs.map(function(v){return{strokes:v.s.map(function(s){return s.map(function(p){return[Math.round(p[0]*10)/10,Math.round(p[1]*10)/10]})})}})};
  });
  return out;
}
function download(name,text,type){
  var blob=new Blob([text],{type:type||'application/json'}),a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500);
}
function projectFile(){return slug(font.name)+'-projet.json'}
$('saveBtn').onclick=function(){Snd.stamp();download(projectFile(),JSON.stringify(buildProject()))};
$('copyBtn').onclick=function(){
  var txt=JSON.stringify(buildProject());
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(txt).then(function(){setStatus(L('copied'))},function(){setStatus(L('copyfail'))})}
  else{var ta=document.createElement('textarea');ta.value=txt;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');setStatus(L('copied'))}catch(e){setStatus(L('copyfail'))}ta.remove()}
};
$('exportBtn').onclick=function(){
  var ws=WEIGHTS.filter(function(w){return font.on[w.k]});if(!ws.length)return;
  var fn=(font.name||'Ma police').trim()||'Ma police';
  $('eweights').textContent=ws.map(function(w){return w.style==='Regular'?fn:fn+' '+w.style}).join(' · ');
  $('eprog').hidden=true;$('enote').hidden=true;zipFile=null;efLabel('e_font');
  openDlg('dlgExport');
};
$('edl').onclick=function(){Snd.stamp();download(projectFile(),JSON.stringify(buildProject()))};
var building=false,cancelBuild=false,zipFile=null;
function saveZip(){
  if(!zipFile)return;var a=document.createElement('a');
  a.href=URL.createObjectURL(zipFile);a.download=zipFile.name;document.body.appendChild(a);a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},1000);
}
if($('editorBtn'))$('editorBtn').onclick=function(){
  var proj=buildProject();
  if(!Object.keys(proj.glyphs).length){setStatus(L('ed_empty'));return}
  Snd.tick();
  try{localStorage.setItem('fondfont-editeur-projet',JSON.stringify({lang:settings.lang,proj:proj}))}catch(e){setStatus(L('savefail'));return}
  location.href='editeur.html';
};
function efLabel(k){var s=$('efl');s.setAttribute('data-i18n',k);s.textContent=L(k)}
$('efont').onclick=function(){
  if(building){cancelBuild=true;return}
  if(zipFile){Snd.stamp();saveZip();return}
  if(!window.FondFontBuild)return;
  var proj=buildProject();if(!proj.font.weights.length)return;
  var nb=Object.keys(proj.glyphs).length,miss=ALL.filter(function(x){return /^[A-Z]$/.test(x[0])&&!proj.glyphs[x[0]]}).length;
  if(!nb){var n0=$('enote');n0.hidden=false;n0.textContent=L('e_empty');return}
  building=true;cancelBuild=false;Snd.stamp();
  var btn=$('efont'),pr=$('eprog'),bar=$('ebar'),tx=$('etxt'),nt=$('enote');
  efLabel('e_cancel');btn.classList.remove('pri');nt.hidden=true;pr.hidden=false;bar.style.width='0%';tx.textContent=L('e_busy');
  FondFontBuild.build(proj,{cancelled:function(){return cancelBuild},onProgress:function(f,t){bar.style.width=Math.round(f*100)+'%';tx.textContent=Math.round(f*100)+' % — '+t}}).then(function(r){
    zipFile=new File([r.zip],r.family+'.zip',{type:'application/zip'});
    var touch=window.matchMedia&&matchMedia('(pointer:coarse)').matches;
    if(!touch)saveZip();   /* sur téléphone, le téléchargement doit venir d'un appui : le bouton devient « Télécharger le .zip » */
    bar.style.width='100%';tx.textContent=touch?L('e_done2'):L('e_done');
    var msg=[];
    if(miss)msg.push(L('e_miss',{n:miss}));
    if(r.report.length)msg.push(L('e_adj',{n:r.report.length}));
    if(msg.length){nt.hidden=false;nt.textContent=msg.join(' ')}
  }).catch(function(e){
    if(e&&e.message==='annule'){bar.style.width='0%';tx.textContent=L('e_cancelled');Snd.undo()}
    else{console.error(e);tx.textContent=L('e_fail')}
  }).then(function(){building=false;cancelBuild=false;btn.classList.add('pri');efLabel(zipFile?'e_zip':'e_font')});
};


/* ---------- enregistrement local ---------- */
function setStatus(t){$('status').textContent=t}
function scheduleSave(){clearTimeout(saveT);saveT=setTimeout(saveAll,600)}
var KEY='fondfont-v1',OLDKEY='typoperso-v1',lockSave=false,rescued=false;
/* reprise des dessins enregistrés sous l'ancien nom du projet (« typoperso-v1 ») : copiés vers la nouvelle clé, l'ancienne n'est jamais effacée */
function migrateKey(){try{if(localStorage.getItem(KEY)===null){var old=localStorage.getItem(OLDKEY);if(old!==null)localStorage.setItem(KEY,old)}}catch(e){}}
migrateKey();
var IDS={};ALL.forEach(function(x){IDS[x[0]]=1});
function num(v,a,b,d){v=+v;return isFinite(v)?Math.max(a,Math.min(b,Math.round(v))):d}
function cleanStroke(s){
  if(!Array.isArray(s)||!s.length||s.length>20000)return null;
  var out=[];
  for(var i=0;i<s.length;i++){var p=s[i];if(!Array.isArray(p)||p.length<2)return null;var x=+p[0],y=+p[1];if(!isFinite(x)||!isFinite(y)||Math.abs(x)>5000||Math.abs(y)>5000)return null;out.push([x,y])}
  return out;
}
function cleanData(d,stat){
  var out={};
  if(!d||typeof d!=='object'||Array.isArray(d)){stat.bad=1;return out}
  Object.keys(d).forEach(function(id){
    var g=d[id];
    if(!IDS[id]||!g||!Array.isArray(g.v)){stat.bad=1;return}
    if(g.v.length>8)stat.bad=1;
    var vs=g.v.slice(0,8).map(function(v){
      var ss=(v&&Array.isArray(v.s))?v.s:[],o=[];
      if(ss.length>300)stat.bad=1;
      ss.slice(0,300).forEach(function(s){var c=cleanStroke(s);if(c)o.push(c);else stat.bad=1});
      return {s:o};
    });
    while(vs.length<3)vs.push({s:[]});
    out[id]={v:vs};
  });
  return out;
}
function cleanLocal(o,stat){
  if(!o||typeof o!=='object'||Array.isArray(o)){stat.bad=1;return null}
  var st=o.settings&&typeof o.settings==='object'?o.settings:{},ft=o.font&&typeof o.font==='object'?o.font:{};
  var s={smooth:num(st.smooth,0,12,3),weight:num(st.weight,6,22,15),tex:num(st.tex,0,3,0),texf:num(st.texf,0,2,0),thick:true,raw:false,lang:st.lang==='fr'?'fr':'en',sound:!!st.sound,snap:st.snap!==false,ghost:!!st.ghost};
  var on={xl:false,l:true,r:true,b:true,k:false};
  if(ft.on&&typeof ft.on==='object')Object.keys(on).forEach(function(k){if(k in ft.on)on[k]=!!ft.on[k]});
  var f={name:typeof ft.name==='string'?ft.name.slice(0,40):'Ma police',tracking:num(ft.tracking,-40,80,0),wordSpace:num(ft.wordSpace,-100,100,0),on:on};
  return {settings:s,font:f,data:cleanData(o.data,stat)};
}
function serialize(){var o={schema:1,settings:settings,font:font,data:{}};Object.keys(data).forEach(function(id){if(filled(id))o.data[id]=data[id]});return o}
function saveAll(){
  if(lockSave){setStatus(L('locked'));return}
  try{localStorage.setItem(KEY,JSON.stringify(serialize()));setStatus(L('saved'));histSnap();mainMirror()}catch(e){setStatus(L('savefail'))}
}
/* copies de secours : on ne jette jamais un enregistrement qu'on n'a pas pu relire entièrement */
function rescueKeys(){var ks=[];try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf(KEY+'-secours-')===0)ks.push(k)}}catch(e){}return ks.sort()}
function rescue(raw){
  try{
    localStorage.setItem(KEY+'-secours-'+Date.now(),raw);
    var ks=rescueKeys();while(ks.length>3)localStorage.removeItem(ks.shift());
    return true;
  }catch(e){return false}
}
function loadLocal(){
  var raw=null;try{raw=localStorage.getItem(KEY)}catch(e){return}
  if(!raw)return;
  var o=null,stat={bad:0};
  try{o=JSON.parse(raw)}catch(e){stat.bad=1}
  var c=o?cleanLocal(o,stat):null;
  if(stat.bad||!c){rescued=true;if(!rescue(raw))lockSave=true}
  if(c){settings=Object.assign(settings,c.settings);font=Object.assign(font,c.font);data=c.data}
}
function applyLocal(c){
  settings=Object.assign(settings,c.settings);font=Object.assign(font,c.font);data=c.data;
  syncUI();applySound();applyLang();scheduleSave();updateRestore();
}
/* ---------- importer un projet .json ---------- */
function projectToLocal(P){
  if(!P||typeof P!=='object'||!/^(fondfont-projet|ma-typo-projet)/.test(String(P.format||'')))return null;
  var data={},gl=P.glyphs&&typeof P.glyphs==='object'?P.glyphs:{};
  Object.keys(gl).forEach(function(id){
    var g=gl[id];if(!g||!Array.isArray(g.variants))return;
    data[id]={v:g.variants.map(function(v){return {s:(v&&Array.isArray(v.strokes))?v.strokes:[]}})};
  });
  var pf=P.font||{},ps=P.settings||{},on={xl:false,l:false,r:false,b:false,k:false};
  (Array.isArray(pf.weights)?pf.weights:[]).forEach(function(w){if(w&&typeof w.key==='string'&&w.key in on)on[w.key]=true});
  if(!on.xl&&!on.l&&!on.r&&!on.b&&!on.k)on={xl:false,l:true,r:true,b:true,k:false};
  return {settings:{smooth:ps.smooth,weight:ps.weightPct,tex:settings.tex||0,texf:settings.texf||0,thick:settings.thick,raw:settings.raw,lang:settings.lang,sound:settings.sound,snap:settings.snap},font:{name:pf.name,tracking:pf.tracking,wordSpace:pf.wordSpace,on:on},data:data};
}
function updateRestore(){$('rstBtn').hidden=rescueKeys().length===0}
function hasStrokes(c){return Object.keys(c.data).some(function(k){var g=c.data[k];return g&&g.v&&g.v.some(function(v){return v.s&&v.s.length})})}
$('impBtn').onclick=function(){$('impFile').click()};
$('impFile').onchange=function(e){
  var f=e.target.files&&e.target.files[0];e.target.value='';if(!f)return;
  if(f.size>20*1024*1024){setStatus(L('impfail'));return}
  var r=new FileReader();r.onerror=function(){setStatus(L('impfail'))};
  r.onload=function(){
    var P;try{P=JSON.parse(r.result)}catch(x){setStatus(L('impfail'));return}
    var stat={bad:0},loc=projectToLocal(P),c=loc?cleanLocal(loc,stat):null;
    if(!c||!hasStrokes(c)){setStatus(L('impfail'));return}
    if(ALL.some(function(x){return filled(x[0])>0})&&!window.confirm(L('impconfirm')))return;
    if(!rescue(JSON.stringify(serialize()))){setStatus(L('impnosafe'));return}
    applyLocal(c);setTimeout(function(){setStatus(L('impok'))},900);
  };
  r.readAsText(f);
};
$('zeroBtn').onclick=function(){
  if(!window.confirm(L('zeroconfirm')))return;
  if(ALL.some(function(x){return filled(x[0])>0})&&!rescue(JSON.stringify(serialize()))){setStatus(L('impnosafe'));return}
  var keep={lang:settings.lang,sound:settings.sound};
  data={};
  font={name:'Ma police',tracking:0,wordSpace:0,on:{xl:false,l:true,r:true,b:true,k:false}};
  settings=Object.assign({},{smooth:3,weight:15,thick:true,raw:false,tex:0,texf:0,lang:'fr',sound:false,snap:true},keep);
  cur={id:'A',vi:0};acts=[];
  syncUI();applySound();applyLang();redraw();scheduleSave();updateRestore();Snd.bin&&Snd.bin();
  setTimeout(function(){setStatus(L('zerook'))},900);
};
$('rstBtn').onclick=function(){
  var ks=rescueKeys();if(!ks.length)return;
  var raw=null;try{raw=localStorage.getItem(ks[ks.length-1])}catch(e){}
  var o=null,stat={bad:0};try{o=JSON.parse(raw)}catch(e){}
  var c=o?cleanLocal(o,stat):null;
  if(!c||!hasStrokes(c)){setStatus(L('rstfail'));return}
  if(!window.confirm(L('rstconfirm')))return;
  if(!rescue(JSON.stringify(serialize()))){setStatus(L('impnosafe'));return}
  try{localStorage.removeItem(ks[ks.length-1])}catch(e){}
  applyLocal(c);setTimeout(function(){setStatus(L('rstok'))},900);
};


/* ---------- historique (IndexedDB, en plus de la sauvegarde habituelle) ---------- */
var HIST_MAX=20,HIST_GAP=10*60*1000,histLast=0,histOpen=null;
function histDB(){
  if(histOpen)return histOpen;
  histOpen=new Promise(function(ok,ko){
    if(!window.indexedDB){ko();return}
    var r;try{r=indexedDB.open('fondfont-histo',2)}catch(e){ko();return}
    r.onupgradeneeded=function(){var d=r.result;if(!d.objectStoreNames.contains('snaps'))d.createObjectStore('snaps',{keyPath:'t'});if(!d.objectStoreNames.contains('main'))d.createObjectStore('main')};
    r.onsuccess=function(){ok(r.result)};r.onerror=function(){ko()};
  });
  histOpen.catch(function(){histOpen=null});
  return histOpen;
}
function histAll(){
  return histDB().then(function(db){return new Promise(function(ok,ko){
    var q=db.transaction('snaps').objectStore('snaps').getAll();
    q.onsuccess=function(){ok((q.result||[]).sort(function(a,b){return b.t-a.t}))};q.onerror=function(){ko()};
  })});
}
function histSnap(force){
  var now=Date.now();
  if(!force&&now-histLast<HIST_GAP)return;
  var n=ALL.filter(function(x){return filled(x[0])>0}).length;
  if(!n)return;
  var json=JSON.stringify(serialize());
  histLast=now;
  histDB().then(function(db){
    var tx=db.transaction('snaps','readwrite'),st=tx.objectStore('snaps');
    st.put({t:now,n:n,json:json});
    var k=st.getAllKeys();
    k.onsuccess=function(){var ks=(k.result||[]).sort(function(a,b){return b-a});ks.slice(HIST_MAX).forEach(function(x){st.delete(x)})};
    tx.oncomplete=histRender;
  }).catch(function(){});
}
function histRender(){
  var box=$('histList');if(box.hidden)return;
  box.textContent='';
  histAll().then(function(list){
    if(!list.length){var p=document.createElement('p');p.className='note';p.textContent=L('histnone');box.appendChild(p);return}
    list.forEach(function(s){
      var b=document.createElement('button');b.className='btn s';b.type='button';
      b.textContent=new Date(s.t).toLocaleString(settings.lang==='en'?'en-GB':'fr-FR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' — '+s.n+' '+L('histchars');
      b.onclick=function(){histRestore(s)};
      box.appendChild(b);
    });
  }).catch(function(){var p=document.createElement('p');p.className='note';p.textContent=L('histnone');box.appendChild(p)});
}
function histRestore(s){
  var o=null,stat={bad:0};try{o=JSON.parse(s.json)}catch(e){}
  var c=o?cleanLocal(o,stat):null;
  if(!c||!hasStrokes(c)){setStatus(L('rstfail'));return}
  if(!window.confirm(L('histconfirm')))return;
  if(!rescue(JSON.stringify(serialize()))){setStatus(L('impnosafe'));return}
  applyLocal(c);setTimeout(function(){setStatus(L('rstok'))},900);
}

/* copie miroir de la sauvegarde principale dans IndexedDB (filet de sécurité si le localStorage est vidé) */
function mainMirror(){
  var n=ALL.filter(function(x){return filled(x[0])>0}).length;if(!n)return;
  var json=JSON.stringify(serialize());
  histDB().then(function(db){db.transaction('main','readwrite').objectStore('main').put({t:Date.now(),json:json},'cur')}).catch(function(){});
}
function mainRecover(){
  var had=true;try{had=localStorage.getItem(KEY)!==null}catch(e){had=false}
  if(had||ALL.some(function(x){return filled(x[0])>0}))return;
  histDB().then(function(db){return new Promise(function(ok){
    var q=db.transaction('main').objectStore('main').get('cur');
    q.onsuccess=function(){ok(q.result)};q.onerror=function(){ok(null)};
  })}).then(function(r){
    if(!r||ALL.some(function(x){return filled(x[0])>0}))return;
    var o=null,stat={bad:0};try{o=JSON.parse(r.json)}catch(e){}
    var c=o?cleanLocal(o,stat):null;
    if(!c||!hasStrokes(c))return;
    applyLocal(c);setTimeout(function(){setStatus(L('mirrorok'))},900);
  }).catch(function(){});
}
$('histBtn').onclick=function(){var b=$('histList');b.hidden=!b.hidden;if(!b.hidden)histRender()};

/* ---------- fenêtres ---------- */
var openId=null,lastFocus=null;
function anyDlg(){return !!openId}
function openDlg(id){
  closeDlg(true);Snd.open();lastFocus=document.activeElement;openId=id;$(id).hidden=false;
  if(id==='dlgPreview'){$('ptext').value=$('ptext').value||L('ptext');renderPreview()}
  if(id==='dlgHelp')renderHelp(0);
  var f=$(id).querySelector('[data-close]');if(f)f.focus();
}
function closeDlg(quiet){
  if(!openId)return;if(openId==='dlgExport'&&building)cancelBuild=true;$(openId).hidden=true;openId=null;if(!quiet)Snd.shut();
  if(!quiet&&lastFocus&&lastFocus.focus)lastFocus.focus();
}
Array.prototype.forEach.call(document.querySelectorAll('.ov'),function(ov){
  ov.addEventListener('mousedown',function(e){if(e.target===ov)closeDlg()});
  Array.prototype.forEach.call(ov.querySelectorAll('[data-close]'),function(b){b.onclick=function(){closeDlg()}});
});
$('openPreview').onclick=function(){openDlg('dlgPreview')};
$('helpbtn').onclick=function(){openDlg('dlgHelp')};

function renderPvSeg(){
  var box=$('pseg');box.innerHTML='';
  WEIGHTS.forEach(function(w){
    var b=document.createElement('button');b.type='button';b.className='btn s';b.style.padding='0 10px';
    b.setAttribute('aria-pressed',pvWeight===w.k);b.textContent=L(w.n);
    b.onclick=function(){pvWeight=w.k;Snd.tick();renderPvSeg();renderPreview()};box.appendChild(b);
  });
}
function renderPreview(){
  var w=WEIGHTS.filter(function(x){return x.k===pvWeight})[0],p=pct(w);
  var size=+$('psize').value,scMain=.16+size/100*.4;
  var txt=$('ptext').value||'';
  var lines=[[txt,scMain],['ABCDEFGHIJKLM',.24],['NOPQRSTUVWXYZ',.24]];
  if(ALL.some(function(x){return /^[a-z]$/.test(x[0])&&filled(x[0])>0}))lines.push(['abcdefghijklm',.24],['nopqrstuvwxyz',.24]);   /* minuscules : seulement si au moins une est dessinée */
  lines.push(['0123456789 &?!',.24]);
  var html='',count=0;
  lines.forEach(function(l,i){var r=runSVG(l[0],l[1],p);count+=r.count;if(r.count)html+=r.svg+(i===0?'<hr style="border:0;border-top:1px solid var(--line);margin:8px 0">':'')});
  $('pbody').innerHTML=count?html:'<p class="it">'+L('pempty')+'</p>';
  var done=ALL.filter(function(x){return filled(x[0])>0}).length;
  $('pst1').textContent=L('pst1',{w:L(w.n),p:p});$('pst2').textContent=L('pst2',{n:done});$('pst3').textContent=L('pst3');
}
$('ptext').oninput=renderPreview;$('psize').oninput=renderPreview;
$('pspace').oninput=function(e){font.tracking=+e.target.value;$('trk').value=font.tracking;$('trkv').textContent=signed(font.tracking);renderFontPanel();scheduleSave();renderPreview()};

var helpIdx=0;
function renderHelp(i){
  helpIdx=i;var H=HELP[settings.lang]||HELP.fr,pg=H.pages[i];
  var sel=$('topicSel');sel.innerHTML='';sel.setAttribute('aria-label',settings.lang==='en'?'Topic':'Rubrique');
  H.topics.forEach(function(t,j){var o=document.createElement('option');o.value=j;o.textContent=t;sel.appendChild(o)});sel.value=i;sel.onchange=function(){Snd.tick();renderHelp(+sel.value)};
  var nav=$('topics');nav.innerHTML='';
  H.topics.forEach(function(t,j){var b=document.createElement('button');b.type='button';b.className='topic';b.textContent=t;if(j===i)b.setAttribute('aria-current','true');b.onclick=function(){renderHelp(j)};nav.appendChild(b)});
  var h='<h1>'+esc(pg.h)+'</h1>';
  if(pg.intro)h+='<p class="it">'+esc(pg.intro)+'</p>';
  if(pg.steps)h+='<ol>'+pg.steps.map(function(s){return '<li><b>'+esc(s[0])+'.</b> '+esc(s[1])+'</li>'}).join('')+'</ol>';
  if(pg.p)h+=pg.p.map(function(t){return '<p>'+esc(t)+'</p>'}).join('');
  if(pg.link&&window.FONDFONT_DON_URL)h+='<p><a class="btn" href="'+esc(window.FONDFONT_DON_URL)+'" target="_blank" rel="noopener">'+esc(pg.link)+'</a></p>';
  if(pg.tip)h+='<div class="tip"><b aria-hidden="true">i</b><p>'+esc(pg.tip)+'</p></div>';
  $('hcontent').innerHTML=h;
  $('hst').textContent=(settings.lang==='en'?'Topic ':'Rubrique ')+(i+1)+(settings.lang==='en'?' of ':' sur ')+H.topics.length;
}

/* ---------- langue, sons ---------- */
function applyLang(){
  document.documentElement.lang=settings.lang;document.title=L('doctitle');
  Array.prototype.forEach.call(document.querySelectorAll('[data-i18n]'),function(el){el.textContent=L(el.getAttribute('data-i18n'))});
  Array.prototype.forEach.call(document.querySelectorAll('[data-i18n-ph]'),function(el){el.placeholder=L(el.getAttribute('data-i18n-ph'))});
  Array.prototype.forEach.call(document.querySelectorAll('[data-i18n-aria]'),function(el){el.setAttribute('aria-label',L(el.getAttribute('data-i18n-aria')))});
  Array.prototype.forEach.call(document.querySelectorAll('[data-i18n-title]'),function(el){el.title=L(el.getAttribute('data-i18n-title'))});
  Array.prototype.forEach.call(document.querySelectorAll('[data-i18n-aria]'),function(el){el.setAttribute('aria-label',L(el.getAttribute('data-i18n-aria')))});
  Array.prototype.forEach.call(document.querySelectorAll('[data-close]'),function(el){if(el.tagName==='BUTTON'&&el.parentNode.className==='wt')el.setAttribute('aria-label',L('close'))});
  $('langFr').setAttribute('aria-pressed',settings.lang==='fr');$('langEn').setAttribute('aria-pressed',settings.lang==='en');
  $('padstate').textContent=padConn&&padConn.open?L('pad_ok'):L('off');
  $('sndbtn').setAttribute('aria-label',L(settings.sound?'snd_on':'snd_off'));
  var dl=$('donlink');if(dl){dl.hidden=!window.FONDFONT_DON_URL;dl.href=window.FONDFONT_DON_URL||'#'}
  renderCasse();renderTabs();renderProgress();renderFontPanel();renderTexSeg();redraw();
  if(!$('dlgHelp').hidden)renderHelp(helpIdx);
  if(!$('dlgPreview').hidden)renderPreview();
}
$('langFr').onclick=function(){settings.lang='fr';if($('ptext').value===I18N.en.ptext)$('ptext').value=I18N.fr.ptext;applyLang();scheduleSave()};
$('langEn').onclick=function(){settings.lang='en';if($('ptext').value===I18N.fr.ptext)$('ptext').value=I18N.en.ptext;applyLang();scheduleSave()};
function applySound(){
  Snd.setOn(settings.sound);$('sndbtn').setAttribute('aria-pressed',!!settings.sound);
  $('sndbtn').setAttribute('aria-label',L(settings.sound?'snd_on':'snd_off'));
  var ws=$('sndbtn').querySelectorAll('.w');Array.prototype.forEach.call(ws,function(p){p.style.display=settings.sound?'':'none'});
}
$('sndbtn').onclick=function(){settings.sound=!settings.sound;applySound();scheduleSave()};

/* après un clic de souris, on rend le focus : la barre d'espace reste le « stylo » */
document.addEventListener('click',function(e){
  if(e.detail===0)return;
  var b=e.target.closest&&e.target.closest('button,input[type=checkbox]');
  if(b&&!b.closest('.ov'))b.blur();
});

/* ---------- boutons du dessin ---------- */
$('undo').onclick=undo;$('clear').onclick=clearVar;
/* dans la version hors ligne (fichier ouvert sur l'ordinateur), le lien de téléchargement n'a pas de sens */
if(location.protocol==='file:'){var offl=$('offlinelink');if(offl)offl.hidden=true}
$('nextchar').onclick=nextChar;$('prevchar').onclick=prevChar;
$('fAll').onclick=function(){filter='all';Snd.tick();renderCasse()};
$('fTodo').onclick=function(){filter='todo';Snd.tick();renderCasse()};

/* ---------- téléphone comme tablette (côté ordinateur) ---------- */
var padPeer=null,padConn=null,padT=null,padId=null;
function padMsg(t){$('padmsg').textContent=t}
function padUrl(){return (window.FONDFONT_PAD_BASE||location.href.split('#')[0]).split('#')[0]+'#pad='+padId}
function round1(p){return[Math.round(p[0]*10)/10,Math.round(p[1]*10)/10]}
function padSet(on){$('padstatus').classList.toggle('on',on);$('padstate').textContent=on?L('pad_ok'):L('off')}
function pushState(now){
  if(!padConn||!padConn.open)return;
  clearTimeout(padT);
  var go=function(){
    var g=G(cur.id);
    try{padConn.send({t:'state',label:label(cur.id),vi:cur.vi,nv:g.v.length,
      filled:g.v.map(function(v){return v.s.length?1:0}),
      strokes:g.v[cur.vi].s.map(function(s){return s.map(round1)}),
      smooth:settings.smooth,weight:settings.weight,tex:settings.tex||0,texf:settings.texf||0,thick:!!settings.thick,raw:!!settings.raw,ghost:!!settings.ghost})}catch(e){}
  };
  if(now)go();else padT=setTimeout(go,60);
}
function addPts(a){
  if(!drawing)return;
  a.forEach(function(p){var l=drawing[drawing.length-1],d=Math.hypot(p[0]-l[0],p[1]-l[1]);if(d>=1.5){drawing.push(p);Snd.penMove(d)}});
  redraw();
}
function padPt(p){
  return Array.isArray(p)&&p.length===2&&isFinite(p[0])&&isFinite(p[1])&&typeof p[0]==='number'&&typeof p[1]==='number'&&Math.abs(p[0])<5000&&Math.abs(p[1])<5000?[p[0],p[1]]:null;
}
function onPad(m){
  if(!m||typeof m!=='object'||typeof m.t!=='string')return;
  if(m.t==='s'){var p0=padPt(m.p);if(!p0||penDown)return;if(drawing)endStroke();startStroke(p0)}
  else if(m.t==='m'){
    if(!Array.isArray(m.p)||m.p.length>200)return;
    var ok=[];m.p.forEach(function(q){var r=padPt(q);if(r)ok.push(r)});
    if(ok.length)addPts(ok)}
  else if(m.t==='e'){if(drawing)endStroke()}
  else if(m.t==='undo')undo();
  else if(m.t==='clear')clearVar();
  else if(m.t==='next')nextChar();
  else if(m.t==='prev')prevChar();
  else if(m.t==='var'){if(Number.isInteger(m.i)&&m.i>=0&&m.i<G(cur.id).v.length){cur.vi=m.i;redraw();renderTabs();pushState()}}
  else if(m.t==='addv')addVar();
  else if(m.t==='opt'){syncUI();redraw();scheduleSave();pushState(true)}
  else if(m.t==='hello')pushState(true);
}
function showQR(){
  var url=padUrl();$('padlink').value=url;
  try{var q=qrcode(0,'M');q.addData(url);q.make();$('padqrimg').innerHTML=q.createSvgTag({cellSize:4,margin:0,scalable:true})}catch(e){$('padqrimg').textContent=''}
}
function padRand(){
  var a=new Uint8Array(12);
  if(window.crypto&&crypto.getRandomValues)crypto.getRandomValues(a);else for(var i=0;i<12;i++)a[i]=Math.floor(Math.random()*256);
  return Array.prototype.map.call(a,function(b){return (b<16?'0':'')+b.toString(16)}).join('');
}
function startPad(){
  if(padPeer)return;
  if(typeof Peer==='undefined'){padMsg(L('pad_nolib'));return}
  padId='typo'+padRand();padMsg(L('pad_conn'));
  var p=padPeer=new Peer(padId);
  p.on('open',function(){showQR();$('padqr').hidden=false;padMsg(L('pad_wait'))});
  p.on('connection',function(c){
    if(padConn&&padConn!==c){try{padConn.close()}catch(e){}}
    padConn=c;
    c.on('open',function(){padMsg(L('pad_ok'));padSet(true);$('padqr').hidden=true;pushState(true)});
    c.on('data',onPad);
    c.on('close',function(){if(padConn===c){padConn=null;padSet(false);padMsg(L('pad_lost'));$('padqr').hidden=false;Snd.penEnd()}});
    c.on('error',function(){});
  });
  p.on('disconnected',function(){try{p.reconnect()}catch(e){}});
  p.on('error',function(e){padMsg(L('pad_err')+' ('+((e&&e.type)||'?')+').')});
}
function stopPad(){
  try{if(padConn)padConn.close()}catch(e){}
  try{if(padPeer)padPeer.destroy()}catch(e){}
  padConn=null;padPeer=null;padSet(false);$('padbox').hidden=true;padMsg('');
}
$('padbtn').onclick=function(){var b=$('padbox');if(b.hidden){b.hidden=false;startPad()}else b.hidden=true};
$('padstop').onclick=stopPad;
$('padcopy').onclick=function(){var i=$('padlink');i.select();try{navigator.clipboard.writeText(i.value)}catch(e){try{document.execCommand('copy')}catch(e2){}}};

/* ---------- démarrage ---------- */
loadLocal();
if(!ALL.some(function(x){return x[0]===cur.id}))cur.id='A';
syncUI();applySound();
window.addEventListener('resize',fitCanvas);
if(window.ResizeObserver)new ResizeObserver(fitCanvas).observe(cv);
applyLang();fitCanvas();updateRestore();mainRecover();if(rescued)setStatus(L(lockSave?'locked':'rescued'));
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){redraw();renderFontPanel()});
window.__typo={get state(){return{data:data,settings:settings,font:font,cur:cur}},buildProject:buildProject,select:select};

/* ---------- visite guidée : un voile qui laisse voir une partie du site à la fois ---------- */
(function(){
  var tour=$('tour'),hole=$('tourHole'),card=$('tourCard'),app=document.querySelector('.app'),i=-1,open=false,back=null,rt=0;
  /* id, partie du site, étape à afficher sur téléphone/tablette (0 = toujours visible), 'desk' = ordinateur seulement */
  var S=[['prog','.prog',0],['casse','.col.casse',1],['dessin','.col.mid .work',2],['trace','#sec-trace',3],['tel','#sec-phone',3,'desk'],['police','#sec-font',3],['apercu','#openPreview',0],['aide','#helpbtn',0]];
  function compact(){return !!(window.__compact&&window.__compact())}
  function list(){return S.filter(function(s){return !(s[3]==='desk'&&compact())})}
  function touch(){try{return matchMedia('(pointer:coarse)').matches}catch(e){return false}}
  function lock(on){try{if(app)app.inert=on}catch(e){}}
  function visible(s){var el=document.querySelector(s[1]);if(!el)return null;var r=el.getBoundingClientRect();return r.width>0&&r.height>0?el:null}
  function desc(id){var k='tour_'+id+'_d'+(touch()?'_touch':'_desk'),v=L(k);return v===k?L('tour_'+id+'_d'):v}
  function html(){
    var l=list(),n=l.length;
    if(i<0)return '<h2 id="tourT">'+L('welcome_t')+'</h2><p>'+L('welcome_1')+'</p><p>'+L('welcome_2')+'</p><p>'+L('welcome_3')+'</p>'+'<p>'+L('welcome_4')+'</p><p>'+L('welcome_5')+'</p>'
      +'<div class="tour-lang" role="group" aria-label="Langue / Language"><button class="btn s" data-act="lang-fr" aria-pressed="'+(settings.lang==='fr')+'">FR</button><button class="btn s" data-act="lang-en" aria-pressed="'+(settings.lang==='en')+'">EN</button></div>'
      +'<div class="tour-act"><button class="btn s" data-act="skip">'+L('welcome_skip')+'</button><span class="sp"></span><button class="btn pri" data-act="next">'+L('welcome_go')+'</button></div>';
    if(i>=n)return '<h2 id="tourT">'+L('tour_fin_1')+'</h2><p>'+L('tour_fin_2')+' <a href="mailto:margaux@studioroutinestudio.com">margaux@studioroutinestudio.com</a></p><p class="it">'+L('tour_fin_3')+'</p>'
      +'<div class="tour-act"><button class="btn s" data-act="prev">'+L('tour_prev')+'</button><span class="sp"></span><button class="btn pri" data-act="next">'+L('tour_fin_go')+'</button></div>';
    var id=l[i][0];
    return '<p class="tour-n it">'+(i+1)+' / '+n+'</p><h2 id="tourT">'+L('tour_'+id+'_t')+'</h2><p>'+desc(id)+'</p>'
      +'<div class="tour-act"><button class="btn s" data-act="skip">'+L('welcome_skip')+'</button><span class="sp"></span><button class="btn s" data-act="prev">'+L('tour_prev')+'</button><button class="btn pri" data-act="next">'+L('tour_next')+'</button></div>';
  }
  function place(l,t,w,h,cw,ch,vw,vh){
    var g=16,m=12,c=function(v,a,b){return Math.max(a,Math.min(b,v))};
    var o={below:[c(l,m,vw-cw-m),t+h+g],above:[c(l,m,vw-cw-m),t-g-ch],right:[l+w+g,c(t,m,vh-ch-m)],left:[l-g-cw,c(t,m,vh-ch-m)]};
    var order=h>vh*.5?['right','left','below','above']:['below','above','right','left'];
    for(var k=0;k<4;k++){var p=o[order[k]];if(p[0]>=m&&p[1]>=m&&p[0]+cw<=vw-m&&p[1]+ch<=vh-m)return p}
    return [(vw-cw)/2,vh-ch-m];
  }
  function draw(el){
    var vw=innerWidth,vh=innerHeight,x,y,big=!el;
    var first=card.getAttribute('data-first')==='1';card.removeAttribute('data-first');
    card.className='tour-card'+(big?' welcome':'')+(first?' nomove pop':'');
    card.innerHTML=html();
    var cw=card.offsetWidth,ch=card.offsetHeight;
    if(big){hole.style.left=vw/2+'px';hole.style.top=vh/2+'px';hole.style.width='0px';hole.style.height='0px';x=(vw-cw)/2;y=(vh-ch)/2}
    else{
      var r=el.getBoundingClientRect(),p=8,l=Math.max(6,r.left-p),t=Math.max(6,r.top-p),w=Math.min(vw-6,r.right+p)-l,h=Math.min(vh-6,r.bottom+p)-t;
      hole.style.left=l+'px';hole.style.top=t+'px';hole.style.width=w+'px';hole.style.height=h+'px';
      var q=place(l,t,w,h,cw,ch,vw,vh);x=q[0];y=q[1];
    }
    card.style.left=x+'px';card.style.top=y+'px';
    if(first){void card.offsetWidth;card.classList.remove('nomove')}
    var b=card.querySelector('.pri');if(b)try{b.focus({preventScroll:true})}catch(e){}
  }
  function go(n,dir){
    var l=list();
    if(n>l.length){stop();return}
    i=n<0?-1:n;
    if(i>=0&&i<l.length&&l[i][2]&&compact()&&window.__goStep)window.__goStep(l[i][2]);
    requestAnimationFrame(function(){
      var el=null;
      if(i>=0&&i<l.length){el=visible(l[i]);if(!el){go(i+(dir||1),dir||1);return}el.scrollIntoView({block:'nearest',inline:'nearest'})}
      draw(el);
    });
  }
  function start(){
    if(open)return;open=true;back=document.activeElement;lock(true);i=-1;card.setAttribute('data-first','1');
    tour.hidden=false;void tour.offsetWidth;tour.classList.add('on');go(-1);
  }
  function stop(){
    if(!open)return;open=false;tour.classList.remove('on');lock(false);
    setTimeout(function(){if(!open)tour.hidden=true},450);
    if(back&&back.focus)try{back.focus()}catch(e){}
  }
  card.onclick=function(e){
    var b=e.target.closest?e.target.closest('[data-act]'):null;if(!b)return;
    var a=b.getAttribute('data-act');Snd.tick();
    if(a==='lang-fr'||a==='lang-en'){$(a==='lang-fr'?'langFr':'langEn').click();go(-1);return}
    if(a==='next')go(i+1,1);else if(a==='prev')go(i-1,-1);else stop();
  };
  document.addEventListener('keydown',function(e){
    if(!open)return;
    if(e.key==='Escape'){e.preventDefault();stop()}
    else if(e.key==='ArrowRight'){e.preventDefault();go(i+1,1)}
    else if(e.key==='ArrowLeft'&&i>=0){e.preventDefault();go(i-1,-1)}
  });
  window.addEventListener('resize',function(){if(!open)return;clearTimeout(rt);rt=setTimeout(function(){go(i,1)},120)});
  window.__tour={start:start,stop:stop,isOpen:function(){return open}};
})();

/* ---------- écran d'introduction (puis visite guidée à la première visite) ---------- */
(function(){
  var AIDE=/[?&]aide=tel/.test(location.search),IK='fondfont-intro-vu',intro=$('intro'),s1=$('introS1'),app=document.querySelector('.app'),back=null,tm=0,tm2=0;
  function seen(){try{return localStorage.getItem(IK)==='1'}catch(e){return false}}
  function mark(){try{localStorage.setItem(IK,'1')}catch(e){}}
  function lock(on){try{if(app)app.inert=on}catch(e){}}
  function show(tuto){
    back=document.activeElement;lock(true);
    s1.hidden=false;intro.classList.remove('out');intro.hidden=false;
    intro.classList.remove('play');void intro.offsetWidth;intro.classList.add('play');
    var vw=innerWidth,vh=innerHeight,z0=Math.min(150,vw*.4)/1587,z1=Math.max(vw/488,vh/345)*1.05,g=intro.querySelector('.cut-g');
    intro.style.setProperty('--s0',z0);g.getAnimations().forEach(function(a){a.cancel()});intro.classList.add('cut');
    clearTimeout(tm);clearTimeout(tm2);
    if(locked()){gateWait(function(){play(tuto,z0,z1,g,350)});return}
    play(tuto,z0,z1,g,700);
  }
  function play(tuto,z0,z1,g,delay){
    clearTimeout(tm);tm=setTimeout(function(){
      if(intro.hidden||s1.hidden)return;
      var tourToo=tuto||(!seen()&&!AIDE);{if(!matchMedia('(prefers-reduced-motion:reduce)').matches){var kf=[],k=z1/z0,i,t;for(i=0;i<=60;i++){t=i/60;kf.push({transform:'scale('+z0*Math.pow(k,t*t*t*(t*(6*t-15)+10))+')'})}g.animate(kf,{duration:2000,fill:'both'})}
        if(tourToo&&window.__tour)tm2=setTimeout(window.__tour.start,1300);
        tm=setTimeout(hide,2000)}
    },delay);
  }
  /* mot de passe bêta (protection légère, côté navigateur) */
  var GK='fondfont-beta',GH='5e49e8ce8b8d63a1e2e464ee4051b79ec671056df12f4b9b21f2db610357cc6c';
  function locked(){return false} /* mot de passe bêta retiré : site public */
  function sha256(str){
    if(window.crypto&&crypto.subtle&&window.TextEncoder){
      return crypto.subtle.digest('SHA-256',new TextEncoder().encode(str)).then(function(b){return Array.prototype.map.call(new Uint8Array(b),function(x){return('0'+x.toString(16)).slice(-2)}).join('')});
    }
    return Promise.resolve(sha256js(unescape(encodeURIComponent(str))));
  }
  function sha256js(m){
    var K=[],H=[],i,j,w=[],p=2,n=0;
    function f(x){return(x-Math.floor(x))*4294967296|0}
    for(;n<64;p++){for(i=2;i*i<=p&&p%i;i++);if(i*i>p){if(n<8)H[n]=f(Math.pow(p,.5));K[n++]=f(Math.cbrt?Math.cbrt(p):Math.pow(p,1/3))}}
    var l=m.length,bits=l*8,a=[];
    for(i=0;i<l;i++)a[i>>2]|=m.charCodeAt(i)<<(24-(i%4)*8);
    a[l>>2]|=0x80<<(24-(l%4)*8);a[(((l+8)>>6)<<4)+15]=bits;
    for(j=0;j<a.length;j+=16){
      var v=H.slice(0),t1,t2;
      for(i=0;i<64;i++){
        if(i<16)w[i]=a[j+i]|0;else{var x=w[i-15],y=w[i-2];w[i]=(w[i-16]+(((x>>>7)|(x<<25))^((x>>>18)|(x<<14))^(x>>>3))+w[i-7]+(((y>>>17)|(y<<15))^((y>>>19)|(y<<13))^(y>>>10)))|0}
        var e=v[4],A=v[0];
        t1=(v[7]+(((e>>>6)|(e<<26))^((e>>>11)|(e<<21))^((e>>>25)|(e<<7)))+((e&v[5])^(~e&v[6]))+K[i]+w[i])|0;
        t2=((((A>>>2)|(A<<30))^((A>>>13)|(A<<19))^((A>>>22)|(A<<10)))+((A&v[1])^(A&v[2])^(v[1]&v[2])))|0;
        v=[(t1+t2)|0,A,v[1],v[2],(v[3]+t1)|0,e,v[5],v[6]];
      }
      for(i=0;i<8;i++)H[i]=(H[i]+v[i])|0;
    }
    return H.map(function(x){return('0000000'+(x>>>0).toString(16)).slice(-8)}).join('');
  }
  function gateWait(done){
    var f=$('gate'),inp=$('gatePw'),err=$('gateErr');
    var eye=$('gateEye');inp.type='password';eye.setAttribute('aria-pressed','false');
    eye.onclick=function(){var on=inp.type==='password';inp.type=on?'text':'password';eye.setAttribute('aria-pressed',on?'true':'false');inp.focus()};
    f.hidden=false;f.classList.remove('go','bad');err.hidden=true;inp.value='';
    setTimeout(function(){try{inp.focus()}catch(e){}},50);
    f.onsubmit=function(e){
      e.preventDefault();
      var v=inp.value.trim().toLowerCase();
      sha256('fondfont-beta:'+v).then(function(h){
        if(h===GH){
          try{localStorage.setItem(GK,GH)}catch(e){}
          f.onsubmit=null;f.classList.add('go');inp.blur();
          document.documentElement.classList.remove('gated');
          setTimeout(function(){f.hidden=true},380);
          done();
        }else{
          err.hidden=false;f.classList.remove('bad');void f.offsetWidth;f.classList.add('bad');inp.select();
        }
      });
    };
  }
  function hide(){clearTimeout(tm);clearTimeout(tm2);var to=window.__tour&&window.__tour.isOpen();intro.hidden=true;intro.classList.remove('out','zoom','cut');if(!to)lock(false);mark();intro.classList.remove('play');if(!to&&back&&back.focus)try{back.focus()}catch(e){}if(AIDE&&!to){AIDE=false;openDlg('dlgHelp');renderHelp(4)}}
  $('introAgain').onclick=function(){closeDlg(true);show(true)};
  document.addEventListener('keydown',function(e){
    if(intro.hidden)return;
    if(e.key==='Escape'){e.preventDefault();if(!locked())hide()}
  });
  var q=location.search,force=/[?&]intro=1/.test(q),off=/[?&]intro=0/.test(q);
  if(locked()||force||(!off&&!navigator.webdriver))show(force);else if(AIDE){AIDE=false;openDlg('dlgHelp');renderHelp(4)}
})();
})();


/* ---------- version tablette / téléphone : une étape à la fois ---------- */
(function(){
  var cols=document.querySelector('.cols'),nav=document.getElementById('steps');if(!cols||!nav)return;
  var mq=window.matchMedia('(max-width:1100px)');
  function setStep(n){
    cols.setAttribute('data-step',n);
    Array.prototype.forEach.call(nav.querySelectorAll('button'),function(b){b.setAttribute('aria-pressed',b.getAttribute('data-step')==String(n))});
    window.scrollTo(0,0);
  }
  Array.prototype.forEach.call(nav.querySelectorAll('button'),function(b){b.onclick=function(){Snd.tick();setStep(+b.getAttribute('data-step'))}});
  window.__compact=function(){return mq.matches};
  window.__goStep=setStep;
  setStep(2);
})();
