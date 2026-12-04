/* © 2026 Margaux Minodier — Studio Routine. Logiciel libre sous licence GNU GPL v3 ou plus récente (voir COPYING). Le nom FondFont, son titre et son identité visuelle sont réservés. */
(function(){
var mm=(location.hash||"").match(/pad=([A-Za-z0-9_-]+)/);
if(!mm)return;
window.__PAD=mm[1];
var en=/^en/i.test(navigator.language||""),EN={"Tablette — FondFont": "Tablet — FondFont", "Connexion…": "Connecting…", "Toujours en attente ? Mettez le téléphone sur le même Wi-Fi que l’ordinateur.": "Still waiting? Put the phone on the same Wi-Fi as the computer.", "La connexion avec votre ordinateur ne marche pas ? Consulter l’aide": "Connection with your computer not working? See the help", "Aide": "Help", "Utiliser la version mobile du site": "Use the mobile version of the site", "Rubrique": "Topic", "Fermer": "Close", "Épaisseur": "Thickness", "Brut": "Raw", "Caractère précédent": "Previous character", "Caractère suivant": "Next character", "Annuler": "Undo", "Effacer": "Clear", "accents": "accents", "hauteur capitales et b, d, h, l": "cap height and b, d, h, l", "hauteur de a, e, n, o": "height of a, e, n, o", "ligne de base": "baseline", "queues (Q, Y, Ç, virgule)": "descenders (Q, Y, Ç, comma)", "Variante ": "Variant ", "Ajouter une variante": "Add a variant", "Connexion à l’ordinateur…": "Connecting to the computer…", "Connecté — dessinez ici": "Connected — draw here", "Connexion perdue, nouvel essai…": "Connection lost, retrying…", "Ordinateur introuvable : gardez la page ouverte sur l’ordinateur (bouton « Téléphone »).": "Computer not found: keep the page open on the computer (“Phone” button).", "Bibliothèque de connexion indisponible.": "Connection library unavailable.", "Erreur de connexion (": "Connection error (", "), nouvel essai…": "), retrying…"};
function t(x){return en&&EN[x]?EN[x]:x}
var padId=mm[1],CW=560,CH=640,BASE=460,CAP=320,ACC=70,DESC=550,XH=300;
var app=document.querySelector(".app");if(app)app.remove();
document.body.className="padmode";
document.title=t("Tablette — FondFont");
var vp=document.querySelector('meta[name="viewport"]');
if(vp)vp.setAttribute("content","width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover");
var st=document.createElement("style");
st.textContent=
"body.padmode{overflow:hidden;position:fixed;inset:0;overscroll-behavior:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}"+
"#pad{position:fixed;inset:0;display:grid;grid-template-areas:'bar' 'stage' 'tools';grid-template-rows:auto minmax(0,1fr) auto;background:var(--bg);color:var(--fg);padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}"+
"@media (orientation:landscape){#pad{grid-template-areas:'stage bar' 'stage tools';grid-template-columns:minmax(0,1fr) 230px;grid-template-rows:auto 1fr}}"+
"#pad .pbar{grid-area:bar;display:flex;align-items:center;gap:10px;padding:10px 12px;border-bottom:1px solid var(--line);box-shadow:0 1px 0 var(--hi);font-size:16px;font-style:italic;color:var(--muted);flex-wrap:wrap}"+
"#pad .pbar #pstat{flex:1;min-width:120px;line-height:1.15}"+
"#phov{position:fixed;inset:0;z-index:50;background:var(--bg);color:var(--fg);display:flex;flex-direction:column;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}#phov[hidden]{display:none}"+
"#phov .hb{display:flex;gap:8px;padding:10px 12px;border-bottom:1px solid var(--line)}#phov select{flex:1;min-width:0;font:inherit;font-size:16px;padding:8px;border:1px solid var(--line);border-radius:0;background:#fff;color:var(--fg)}"+
"#phov .hc{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:12px 16px 24px;font-size:17px;line-height:1.4}#phov .hm{flex:none;padding:14px 16px;border-top:1px solid var(--line);color:var(--fg);text-decoration:underline;font-size:16px}#phov .hc h1{font-size:20px;margin:0 0 .6em}#phov .hc p{margin:0 0 .8em}#phov .hc .it{font-style:italic;color:var(--muted)}#phov .hc ol{padding-left:1.2em}#phov .hc li{margin-bottom:.6em}"+
"#pad .plink{flex:0 0 100%;font-size:14px;color:var(--muted);text-decoration:underline;opacity:.8}#pad .plink[hidden]{display:none}"+
"#pad .dot{width:10px;height:10px;background:var(--red);flex:none}#pad .dot.on{background:var(--green)}"+
"#pad .stage{grid-area:stage;display:flex;align-items:center;justify-content:center;min-width:0;min-height:0;padding:10px}"+
"#pad canvas{background-color:#FBFAF7;background-image:var(--grain);background-size:240px 240px;border:1px solid rgba(42,42,45,.55);box-shadow:0 0 0 6px var(--plate),0 0 0 7px var(--line);touch-action:none;display:block}"+
"#pad .ptools{grid-area:tools;display:flex;flex-direction:column;gap:10px;padding:10px 12px 14px;border-top:1px solid var(--line);box-shadow:0 -1px 0 var(--hi)}"+
"#pad .trow{display:flex;gap:8px;align-items:center;justify-content:space-between}"+
"#pad .vrow{justify-content:flex-start;flex-wrap:wrap}#pad .vrow .vs{display:flex;gap:8px;flex-wrap:wrap}#pad .vrow .acts{display:flex;gap:8px;margin-left:auto}"+
"#pad .btn{min-height:48px}#pad .btn.sq{width:48px}#pad .btn.s{min-height:36px;padding:0 12px;font-size:15px}"+
"#pad .btn.var.f{background:var(--plate);box-shadow:var(--down-s);color:var(--muted)}"+
"#pad .btn.var.cur{background:var(--dark);color:#fff;box-shadow:inset 2px 2px 5px rgba(0,0,0,.5)}"+
"#pad .plabel{flex:1;text-align:center;min-width:0}#pad .plabel b{font:400 52px/1 var(--apl);display:block;color:var(--fg)}#pad .plabel small{color:var(--muted);font-style:italic;font-size:16px}";
document.head.appendChild(st);
var root=document.createElement("div");root.id="pad";
root.innerHTML=
'<div class="pbar"><span class="dot" id="pdot"></span><span id="pstat">'+t("Connexion…")+'</span><button class="btn s" id="phelp">'+t("Aide")+'</button><a id="plink" class="plink" href="#" hidden>'+t("La connexion avec votre ordinateur ne marche pas ? Consulter l’aide")+'</a><button class="btn s" id="pthick" aria-pressed="false" hidden>'+t("Épaisseur")+'</button><button class="btn s" id="praw" aria-pressed="false" hidden>'+t("Brut")+'</button></div>'+
'<div class="stage" id="pstage"><canvas id="pc"></canvas></div>'+
'<div class="ptools"><div class="trow"><button class="btn sq" id="pprev" aria-label="'+t("Caractère précédent")+'"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="square"><path d="m15 18-6-6 6-6"/></svg></button><div class="plabel"><b id="plabel">A</b><small id="pinfo"></small></div><button class="btn sq" id="pnext" aria-label="'+t("Caractère suivant")+'"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="square"><path d="m9 18 6-6-6-6"/></svg></button></div>'+
'<div class="trow vrow"><div class="vs" id="pvars"></div><div class="acts"><button class="btn sq" id="pundo" aria-label="'+t("Annuler")+'"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="square"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg></button><button class="btn sq" id="pclear" aria-label="'+t("Effacer")+'"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="square"><path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 12h12l1-12"/><path d="M9 7V4h6v3"/></svg></button></div></div></div>';
document.body.appendChild(root);
var $=function(i){return document.getElementById(i)};
var cv=$("pc"),ctx=cv.getContext("2d"),stage=$("pstage");
var texC={key:"",L:null},S={strokes:[],label:"?",vi:0,nv:3,filled:[],smooth:3,weight:15,tex:0,texf:0,thick:true,raw:false},curS=null,active=null,penSeen=false,k=1;

/* lissage identique à l'ordinateur */
function resample(p,step){if(p.length<2)return p.slice();var out=[p[0]],acc=0;for(var i=1;i<p.length;i++){var a=p[i-1],b=p[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d===0)continue;var t=step-acc;while(t<=d){out.push([a[0]+(b[0]-a[0])*t/d,a[1]+(b[1]-a[1])*t/d]);t+=step}acc=d-(t-step)}var l=p[p.length-1],o=out[out.length-1];if(Math.hypot(l[0]-o[0],l[1]-o[1])>0.5)out.push(l);return out}
function smoothPts(p,level){if(p.length<3||level<=0)return p.slice();var q=resample(p,3),r=Math.max(1,Math.round(level*1.3));for(var pass=0;pass<3;pass++){var n=q.length,out=[];for(var i=0;i<n;i++){var a=Math.min(r,i,n-1-i),sx=0,sy=0,c=0;for(var j=i-a;j<=i+a;j++){sx+=q[j][0];sy+=q[j][1];c++}out.push([sx/c,sy/c])}q=out}return q}
function strokePath(p){ctx.beginPath();if(!p.length)return;ctx.moveTo(p[0][0],p[0][1]);if(p.length===1){ctx.lineTo(p[0][0]+0.01,p[0][1]);return}if(p.length===2){ctx.lineTo(p[1][0],p[1][1]);return}for(var i=1;i<p.length-1;i++){var mx=(p[i][0]+p[i+1][0])/2,my=(p[i][1]+p[i+1][1])/2;ctx.quadraticCurveTo(p[i][0],p[i][1],mx,my)}var l=p[p.length-1];ctx.lineTo(l[0],l[1])}
function css(n){return getComputedStyle(document.documentElement).getPropertyValue(n).trim()}

function drawGhost(ctx,ch,fg,GUIDEF){
  var low=ch!==ch.toUpperCase()&&ch.length===1,fam=GUIDEF;
  ctx.save();ctx.globalAlpha=.14;ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='alphabetic';
  ctx.font='400 100px '+fam;
  function m(c){return ctx.measureText(c)}
  if(!low){   /* capitale, chiffre, signe : hauteur de capitale = repère b */
    var size=100*CAP/(m('H').actualBoundingBoxAscent||65);
    ctx.font='400 '+size.toFixed(1)+'px '+fam;ctx.fillText(ch,CW/2,BASE);ctx.restore();return;
  }
  /* minuscule : étirée par tranches pour que le corps touche le repère c, les tiges le repère b et les queues le repère e */
  var xh=m('x').actualBoundingBoxAscent||45,asc=m('l').actualBoundingBoxAscent||70,dsc=m('p').actualBoundingBoxDescent||20;
  ctx.textAlign='left';var g=m(ch),up=Math.max(g.actualBoundingBoxAscent,xh),dn=Math.max(g.actualBoundingBoxDescent,0),w=g.actualBoundingBoxLeft+g.actualBoundingBoxRight;
  var k=4,y0=Math.ceil(up*k)+4,oc=document.createElement('canvas');
  oc.width=Math.ceil(w*k)+8;oc.height=y0+Math.ceil(dn*k)+4;
  var o=oc.getContext('2d');o.font='400 '+(100*k)+'px '+fam;o.fillStyle=fg;o.textBaseline='alphabetic';o.textAlign='left';
  o.fillText(ch,4+g.actualBoundingBoxLeft*k,y0);
  var s1=(BASE-XH)/xh,s3=(DESC-BASE)/Math.max(1,dsc);
  /* le corps va jusqu'à la hauteur des rondes (« o »), un peu au-dessus de celle des lettres plates : leur dépassement n'est pas étiré avec les tiges */
  var oh=Math.min(Math.max(m('o').actualBoundingBoxAscent||xh,xh),up),bh=oh*s1;
  var dw=oc.width/k*s1,dx=CW/2-dw/2,yb=BASE,yx=yb-bh,sx=y0-oh*k,stem='bdfhklß'.indexOf(ch)>=0;
  ctx.drawImage(oc,0,sx,oc.width,oh*k,dx,yx,dw,bh);                                   /* corps */
  if(sx>0){
    var Uh=sx/k;
    if(!stem){ctx.drawImage(oc,0,0,oc.width,sx,dx,yx-Uh*s1,dw,Uh*s1)}      /* accents, points : forme gardée */
    else{   /* tiges : l'étirement est concentré sur la tige ; le haut (crochet du f, boucle du ß) garde ses proportions */
      var T=Uh*.55,r=sx-(Uh-T)*k,Ht=(CAP-bh)*Uh/Math.max(1,asc-oh),Hl=Math.max(1,Ht-T*s1);
      ctx.drawImage(oc,0,r,oc.width,sx-r,dx,yx-Hl,dw,Hl);
      ctx.drawImage(oc,0,0,oc.width,r,dx,yx-Hl-r/k*s1,dw,r/k*s1)}
  }
  if(oc.height>y0)ctx.drawImage(oc,0,y0,oc.width,oc.height-y0,dx,yb,dw,(oc.height-y0)/k*s3); /* queues */
  ctx.restore();
}
function draw(){
  ctx.setTransform(k,0,0,k,0,0);ctx.clearRect(0,0,CW,CH);
  var guide=css("--guide"),fg=css("--fg");
  ctx.save();ctx.lineWidth=1;ctx.font="italic 15px \"EB Garamond\",Georgia,serif";ctx.fillStyle=guide;
  [[ACC,t("accents")],[BASE-CAP,t("hauteur capitales et b, d, h, l")],[XH,t("hauteur de a, e, n, o")],[BASE,t("ligne de base")],[DESC,t("queues (Q, Y, Ç, virgule)")]].forEach(function(g,i){
    ctx.strokeStyle=guide;ctx.setLineDash(g[0]===BASE?[]:[5,5]);ctx.beginPath();ctx.moveTo(0,g[0]+0.5);ctx.lineTo(CW,g[0]+0.5);ctx.stroke();ctx.setLineDash([]);ctx.fillText(g[1],6,g[0]-4)});
  ctx.restore();
  /* guide : la lettre en gris très clair derrière le dessin (même réglage que sur l'ordinateur) */
  if(S.ghost&&S.label&&S.label.length===1&&"´`^¨".indexOf(S.label)<0){
    drawGhost(ctx,S.label,fg,'"Helvetica Neue",Helvetica,Arial,sans-serif')}
  var all=S.strokes.concat(curS?[curS]:[]);
  ctx.save();ctx.lineCap="round";ctx.lineJoin="round";
  if(S.raw){ctx.strokeStyle=css("--green");ctx.lineWidth=1.5;ctx.globalAlpha=0.6;all.forEach(function(s){strokePath(s);ctx.stroke()})}
  ctx.strokeStyle=fg;ctx.lineWidth=S.thick?S.weight/100*CAP:5;ctx.globalAlpha=1;
  if(S.thick&&S.tex&&window.FondFontTex){
    /* pinceau : trait posé = calque mis en cache ; trait en cours = net (il prend son pinceau au lever du doigt) */
    var lw=S.weight/100*CAP,done=S.strokes,key=[S.tex,S.texf,S.smooth,lw,k,done.length,done.map(function(q){var l=q[q.length-1];return q.length+":"+q[0][0]+","+q[0][1]+","+l[0]+","+l[1]}).join(";")].join("|");
    if(texC.key!==key)texC={key:key,L:done.length?FondFontTex.layer(done.map(function(q){return smoothPts(q,S.smooth)}),lw,S.tex,k,FondFontTex.rgb(fg),FondFontTex.opts(S.texf||0)):null};
    ctx.globalAlpha=1;
    if(texC.L)ctx.drawImage(texC.L.cv,texC.L.x,texC.L.y,texC.L.w,texC.L.h);
    if(curS){ctx.strokeStyle=fg;ctx.lineWidth=lw;strokePath(smoothPts(curS,S.smooth));ctx.stroke()}
  }else all.forEach(function(s){strokePath(smoothPts(s,S.smooth));ctx.stroke()});
  ctx.restore();
}
function fit(){
  var w=stage.clientWidth-22,h=stage.clientHeight-22;if(w<50||h<50)return;
  var s=Math.min(w/CW,h/CH),d=window.devicePixelRatio||1;
  cv.style.width=Math.floor(CW*s)+"px";cv.style.height=Math.floor(CH*s)+"px";
  k=s*d;cv.width=Math.round(CW*k);cv.height=Math.round(CH*k);draw();
}
window.addEventListener("resize",fit);window.addEventListener("orientationchange",function(){setTimeout(fit,200)});

function ui(){
  $("plabel").textContent=S.label;
  $("pthick").classList.toggle("sel",!!S.thick);$("pthick").setAttribute("aria-pressed",!!S.thick);
  $("praw").classList.toggle("sel",!!S.raw);$("praw").setAttribute("aria-pressed",!!S.raw);
  var n=(S.filled||[]).reduce(function(a,b){return a+b},0);
  $("pinfo").textContent=en?n+" variant"+(n>1?"s":"")+" drawn":n+" variante"+(n>1?"s":"")+" dessinée"+(n>1?"s":"");
  var box=$("pvars");box.innerHTML="";
  for(var i=0;i<S.nv;i++){(function(i){var b=document.createElement("button");b.className="btn sq var"+(i===S.vi?" cur":((S.filled||[])[i]?" f":""));b.textContent=i+1;b.setAttribute("aria-label",t("Variante ")+(i+1));b.onclick=function(){send({t:"var",i:i})};box.appendChild(b)})(i)}
  if(S.nv<8){var a=document.createElement("button");a.className="btn sq";a.textContent="+";a.setAttribute("aria-label",t("Ajouter une variante"));a.onclick=function(){send({t:"addv"})};box.appendChild(a)}
}

/* connexion */
var peer=null,conn=null,retryT=null,tried=false;
function setStat(t,ok){$("pstat").textContent=t;$("plink").hidden=!!ok;$("pdot").className="dot"+(ok?" on":"")}
function connected(){return conn&&conn.open}
function send(o){if(connected()){try{conn.send(o)}catch(e){}}}
function lost(){clearTimeout(retryT);retryT=setTimeout(connect,2500)}
function connect(){
  clearTimeout(retryT);
  try{if(conn)conn.close()}catch(e){}
  try{if(peer)peer.destroy()}catch(e){}
  conn=null;
  if(!tried){setStat(t("Connexion à l’ordinateur…"),false);tried=true;setTimeout(function(){if(!connected())setStat(t("Toujours en attente ? Mettez le téléphone sur le même Wi-Fi que l’ordinateur."),false)},8000)}
  var me=peer=new Peer();
  me.on("open",function(){
    if(me!==peer)return;
    var c=conn=me.connect(padId,{reliable:true,serialization:"json"});
    c.on("open",function(){setStat(t("Connecté — dessinez ici"),true);send({t:"hello"})});
    c.on("data",function(m){if(m&&m.t==="state"){S=m;if(!S.strokes)S.strokes=[];ui();draw()}});
    c.on("close",function(){if(c===conn){setStat(t("Connexion perdue, nouvel essai…"),false);lost()}});
    c.on("error",function(){if(c===conn){setStat(t("Connexion perdue, nouvel essai…"),false);lost()}});
  });
  me.on("error",function(e){
    if(me!==peer)return;
    var ty=e&&e.type;
    setStat(ty==="peer-unavailable"?t("Ordinateur introuvable : gardez la page ouverte sur l’ordinateur (bouton « Téléphone »)."):t("Erreur de connexion (")+ty+t("), nouvel essai…"),false);
    lost();
  });
  me.on("disconnected",function(){try{me.reconnect()}catch(e){}});
}
document.addEventListener("visibilitychange",function(){
  if(document.visibilityState==="visible"){
    if(!connected())connect();
    try{if(navigator.wakeLock)navigator.wakeLock.request("screen").catch(function(){})}catch(e){}
  }
});
try{if(navigator.wakeLock)navigator.wakeLock.request("screen").catch(function(){})}catch(e){}

/* dessin au doigt / stylet */
function pos(e){var r=cv.getBoundingClientRect();return[Math.round((e.clientX-r.left)*CW/r.width*10)/10,Math.round((e.clientY-r.top)*CH/r.height*10)/10]}
cv.addEventListener("pointerdown",function(e){
  if(e.pointerType==="pen")penSeen=true;else if(penSeen&&e.pointerType==="touch")return;
  if(active!==null||!connected())return;
  active=e.pointerId;try{cv.setPointerCapture(e.pointerId)}catch(x){}
  var p=pos(e);curS=[p];send({t:"s",p:p});draw();e.preventDefault();
});
cv.addEventListener("pointermove",function(e){
  if(e.pointerId!==active||!curS)return;
  var evs=(e.getCoalescedEvents&&e.getCoalescedEvents())||[];if(!evs.length)evs=[e];
  var pts=evs.map(pos);
  pts.forEach(function(p){curS.push(p)});
  send({t:"m",p:pts});draw();e.preventDefault();
});
function up(e){
  if(e.pointerId!==active)return;
  active=null;
  if(curS){send({t:"e"});if(curS.length===1)curS=[curS[0],[curS[0][0]+0.01,curS[0][1]]];S.strokes.push(curS);curS=null;draw()}
}
cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",up);
root.addEventListener("touchmove",function(e){e.preventDefault()},{passive:false});
document.addEventListener("gesturestart",function(e){e.preventDefault()});
document.addEventListener("contextmenu",function(e){e.preventDefault()});

$("pundo").onclick=function(){send({t:"undo"})};
$("pclear").onclick=function(){send({t:"clear"})};
$("pnext").onclick=function(){send({t:"next"})};
$("pprev").onclick=function(){send({t:"prev"})};
$("pthick").onclick=function(){S.thick=!S.thick;ui();draw();send({t:"opt",thick:S.thick})};
$("praw").onclick=function(){S.raw=!S.raw;ui();draw();send({t:"opt",raw:S.raw})};
ui();fit();
(function(){
var ov=null,sel,hc;
function esc(x){return String(x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}
function page(i){
  var H=(window.HELP&&(window.HELP[en?"en":"fr"]||window.HELP.fr));if(!H)return;
  var pg=H.pages[i],h="<h1>"+esc(pg.h)+"</h1>";
  if(pg.intro)h+='<p class="it">'+esc(pg.intro)+"</p>";
  if(pg.steps)h+="<ol>"+pg.steps.map(function(x){return"<li><b>"+esc(x[0])+".</b> "+esc(x[1])+"</li>"}).join("")+"</ol>";
  if(pg.p)h+=pg.p.map(function(x){return"<p>"+esc(x)+"</p>"}).join("");
  if(pg.tip)h+="<p><i>"+esc(pg.tip)+"</i></p>";
  hc.innerHTML=h;hc.scrollTop=0;sel.value=i;
}
function open(i){
  var H=(window.HELP&&(window.HELP[en?"en":"fr"]||window.HELP.fr));if(!H)return;
  if(!ov){
    ov=document.createElement("div");ov.id="phov";ov.setAttribute("role","dialog");ov.setAttribute("aria-modal","true");
    ov.innerHTML='<div class="hb"><select id="phsel" aria-label="'+t("Rubrique")+'"></select><button type="button" class="btn s" id="phx">'+t("Fermer")+'</button></div><div class="hc" id="phc"></div><a class="hm" href="'+location.pathname+'?m=1">'+t("Utiliser la version mobile du site")+' →</a>';
    document.body.appendChild(ov);sel=ov.querySelector("#phsel");hc=ov.querySelector("#phc");
    H.topics.forEach(function(x,j){var o=document.createElement("option");o.value=j;o.textContent=x;sel.appendChild(o)});
    sel.onchange=function(){page(+sel.value)};
    ov.querySelector("#phx").onclick=function(){ov.hidden=true};
  }
  ov.hidden=false;page(i);
}
$("phelp").onclick=function(){open(4)};
$("plink").onclick=function(e){e.preventDefault();open(4)};
})();
if(typeof Peer==="undefined")setStat(t("Bibliothèque de connexion indisponible."),false);else connect();
})();
