/* © 2026 Margaux Minodier — Studio Routine. Logiciel libre sous licence GNU GPL v3 ou plus récente (voir COPYING). Le nom FondFont, son titre et son identité visuelle sont réservés. */
/* Sons discrets, fabriqués dans le navigateur (aucun fichier audio). */
window.Snd=(function(){
  var ctx=null,master=null,noise=null,pen=null,on=false,idle=0;
  function rest(){clearTimeout(idle);idle=setTimeout(function(){if(pen){rest();return}try{if(ctx)ctx.suspend()}catch(e){}},2500)}   /* on rend la carte son quand rien ne joue : la musique de l'utilisateur n'est plus coupée */
  function init(){
    if(ctx)return true;
    var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;
    try{
      try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch(e){}   /* se mélange à la musique en cours (iPhone, Safari) */
      ctx=new AC();master=ctx.createGain();master.gain.setValueAtTime(0,ctx.currentTime);master.gain.linearRampToValueAtTime(.5,ctx.currentTime+.03);master.connect(ctx.destination);
      noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);var d=noise.getChannelData(0);
      for(var i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    }catch(e){ctx=null;return false}
    return true;
  }
  function ok(){if(!on||!init())return false;if(ctx.state==='suspended')ctx.resume();rest();return true}
  function burst(freq,q,dur,gain){
    var s=ctx.createBufferSource();s.buffer=noise;
    var f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=freq;f.Q.value=q;
    var g=ctx.createGain(),t=ctx.currentTime;
    g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
    s.connect(f);f.connect(g);g.connect(master);s.start(t,Math.random()*.5);s.stop(t+dur+.02);
  }
  function thump(freq,dur,gain){
    var o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;
    o.type='sine';o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(freq*.5,t+dur);
    g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
    o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.02);
  }
  function j(v,a){return v*(1+(Math.random()-.5)*(a||.16))}
  function tone(freq,dur,gain,type,when){
    var o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+(when||0);
    o.type=type||'sine';o.frequency.value=freq;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.004);g.gain.exponentialRampToValueAtTime(.0008,t+dur);
    o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.02);
  }
  function glide(f0,f1,dur,gain){   // un seul son doux qui monte ou descend
    var o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;
    o.type='sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.01);g.gain.exponentialRampToValueAtTime(.0008,t+dur);
    o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.02);
  }
  var lastSlide=0,lastHover=0;
  return {
    isOn:function(){return on},
    warm:function(){if(on&&init()&&ctx.state==='suspended')ctx.resume()},
    setOn:function(v){on=!!v;if(on&&init()){if(ctx.state==='suspended')ctx.resume();burst(2600,1.2,.04,.3);rest()}if(!on){this.penEnd();try{if(ctx)ctx.suspend()}catch(e){}}},
    tick:function(){if(ok())burst(j(2600,.3),1.2,.03,.2)},
    /* poubelle métallique : choc + résonances inharmoniques + petit cliquetis */
    bin:function(){if(!ok())return;burst(j(3400,.1),.6,.05,.45);[[410,.42],[1130,.3],[1870,.22],[2790,.14]].forEach(function(p,i){tone(j(p[0],.05),.22+i*.05,.09*p[1]/.42,'triangle',0)});burst(j(5200,.1),2,.03,.18);setTimeout(function(){if(ctx)burst(j(4200,.1),1.5,.025,.12)},95+Math.random()*40)},
    /* curseurs : petit bip qui monte en hauteur et en volume avec la valeur */
    slide:function(v){if(!ok())return;var n=performance.now();if(n-lastSlide<70)return;lastSlide=n;v=Math.max(0,Math.min(1,v));tone(j(330+v*620,.02),.07,.025+v*.09,'sine')},
    /* survol de la casse : très léger souffle de papier */
    /* ouverture / fermeture d'une fenêtre : petit souffle de papier qui monte / qui descend */
    open:function(){if(ok())glide(j(430,.06),j(640,.06),.11,.05)},
    shut:function(){if(ok())glide(j(560,.06),j(380,.06),.09,.04)},
    hover:function(){if(!ok())return;var n=performance.now();if(n-lastHover<45)return;lastHover=n;burst(j(4300,.35),1.8,.018,.05)},
    clack:function(){if(ok()){burst(j(1700,.25),.9,.07,.4);thump(j(150,.2),.09,.28)}},
    undo:function(){if(ok())burst(900,1,.05,.22)},
    stamp:function(){if(ok()){thump(90,.25,.6);burst(500,.8,.12,.35)}},
    penStart:function(){
      if(!ok()||pen)return;
      var s=ctx.createBufferSource();s.buffer=noise;s.loop=true;
      var f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=3000;f.Q.value=.7;
      var g=ctx.createGain();g.gain.value=0;s.connect(f);f.connect(g);g.connect(master);s.start();
      pen={s:s,f:f,g:g};
    },
    penMove:function(speed){
      if(!pen)return;
      var t=ctx.currentTime;
      pen.g.gain.setTargetAtTime(Math.min(.2,speed*.012),t,.03);
      pen.f.frequency.setTargetAtTime(2400+Math.min(speed,40)*40,t,.05);
    },
    penEnd:function(){
      if(!pen)return;var p=pen;pen=null;
      try{p.g.gain.setTargetAtTime(0,ctx.currentTime,.04);p.s.stop(ctx.currentTime+.3)}catch(e){}
    }
  };
})();
/* on réveille le son dès le premier appui (avant le clic), pour éviter le petit « clic » du tout premier son */
document.addEventListener('pointerdown',function(){if(window.Snd&&Snd.warm)Snd.warm()},true);
document.addEventListener('keydown',function(){if(window.Snd&&Snd.warm)Snd.warm()},true);
