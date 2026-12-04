/* © 2026 Margaux Minodier — Studio Routine. Logiciel libre sous licence GNU GPL v3 ou plus récente (voir COPYING).
   Jumelage téléphone ↔ ordinateur par le serveur FondFont (Cloudflare), sans PeerJS.
   Activé seulement si js/config.js donne l'adresse du serveur ; sinon PeerJS reste en place.
   Même interface que PeerJS pour la partie utilisée : new Peer([id]), .on('open'|'connection'|'disconnected'|'error'),
   .connect(id), .reconnect(), .destroy(), et pour une connexion : .open, .on('open'|'data'|'close'|'error'), .send(obj), .close(). */
(function(){
'use strict';
var SERVER=(window.FONDFONT_PAIR_SERVER||'').replace(/\/+$/,'');
if(!SERVER||!window.RTCPeerConnection||!window.WebSocket)return;
var WSB=SERVER.replace(/^http/,'ws'),HTTPB=SERVER.replace(/^ws/,'http');
var STUN=[{urls:['stun:stun.cloudflare.com:3478']}];
var CONNECT_TIMEOUT=15000;
/* diagnostic : sur la page du téléphone, une ligne discrète en bas d'écran montre où ça en est */
var D={ws:'-',sig:'-',ice:'-',h:0,s:0,r:0};
function up(){
  var t='ws:'+D.ws+' sig:'+D.sig+' ice:'+D.ice+' chemins h'+D.h+' s'+D.s+' r'+D.r;
  try{if(window.console)console.log('[jumelage]',t);
    if(window.__PAD){var d=document.getElementById('pairdiag');
      if(!d){d=document.createElement('div');d.id='pairdiag';d.style.cssText='position:fixed;left:6px;bottom:2px;font:11px/1.3 monospace;color:#66666B;z-index:9;pointer-events:none;max-width:96vw;word-break:break-all';document.body.appendChild(d)}
      d.textContent=t}}catch(e){}
}
function cnt(cd){var m=/ typ (\w+)/.exec(cd.candidate||'');if(m){var k=m[1];if(k==='host')D.h++;else if(k==='srflx')D.s++;else if(k==='relay')D.r++;up()}}

function Emitter(){this._h={}}
Emitter.prototype.on=function(e,f){(this._h[e]=this._h[e]||[]).push(f);return this};
Emitter.prototype.emit=function(e,a){(this._h[e]||[]).slice().forEach(function(f){try{f(a)}catch(x){if(window.console)console.error(x)}})};

function rand(n){var a=new Uint8Array(n);(window.crypto||{getRandomValues:function(x){for(var i=0;i<x.length;i++)x[i]=Math.floor(Math.random()*256)}}).getRandomValues(a);return Array.prototype.map.call(a,function(b){return(b<16?'0':'')+b.toString(16)}).join('')}

var icePromise=null;
function getIce(){
  if(icePromise)return icePromise;
  icePromise=new Promise(function(ok){
    var done=false,t=setTimeout(function(){if(!done){done=true;ok(STUN)}},3500);
    try{fetch(HTTPB+'/ice',{cache:'no-store'}).then(function(r){return r.json()}).then(function(j){
      if(done)return;done=true;clearTimeout(t);ok(j&&Array.isArray(j.iceServers)&&j.iceServers.length?j.iceServers:STUN);
    }).catch(function(){if(!done){done=true;clearTimeout(t);ok(STUN)}})}catch(e){done=true;clearTimeout(t);ok(STUN)}
  });
  return icePromise;
}

/* ---- une connexion de données ---- */
function Conn(peer,remote){
  Emitter.call(this);this.peer=remote;this.open=false;this._closed=false;this._pc=null;this._dc=null;this._owner=peer;this._timer=null;
}
Conn.prototype=Object.create(Emitter.prototype);
Conn.prototype._wire=function(dc){
  var c=this;c._dc=dc;
  dc.onopen=function(){clearTimeout(c._timer);c.open=true;c.emit('open')};
  dc.onmessage=function(ev){var m;try{m=JSON.parse(ev.data)}catch(e){return}c.emit('data',m)};
  dc.onclose=function(){c._end()};
  dc.onerror=function(){};
};
Conn.prototype._watch=function(pc){
  var c=this;c._pc=pc;
  pc.onconnectionstatechange=function(){var s=pc.connectionState;if(s==='failed'||s==='closed'||s==='disconnected')c._end(s==='failed'&&!c.open)};
  c._timer=setTimeout(function(){if(!c.open)c._end(true)},CONNECT_TIMEOUT);
};
Conn.prototype._end=function(isError){
  if(this._closed)return;this._closed=true;this.open=false;clearTimeout(this._timer);
  try{if(this._dc)this._dc.close()}catch(e){}
  try{if(this._pc)this._pc.close()}catch(e){}
  if(isError)this.emit('error',{type:'network'});
  this.emit('close');
  if(this._owner)this._owner._forget(this);
};
Conn.prototype.send=function(o){if(!this.open||!this._dc||this._dc.readyState!=='open')return;this._dc.send(JSON.stringify(o))};
Conn.prototype.close=function(){this._end(false)};

/* ---- le pair ---- */
function Peer(id){
  Emitter.call(this);
  this.isHost=!!id;this.id=id||('p'+rand(8));this.destroyed=false;this._ws=null;this._conns=[];this._byGid={};
  if(this.isHost)this._hostConnect();
  else{var me=this;setTimeout(function(){if(!me.destroyed)me.emit('open',me.id)},0)}
}
Peer.prototype=Object.create(Emitter.prototype);
Peer.prototype._forget=function(c){var i=this._conns.indexOf(c);if(i>=0)this._conns.splice(i,1);for(var g in this._byGid)if(this._byGid[g]===c)delete this._byGid[g]};
Peer.prototype._fail=function(type){if(!this.destroyed)this.emit('error',{type:type})};

/* côté ordinateur */
Peer.prototype._hostConnect=function(){
  var me=this,ws;
  try{ws=new WebSocket(WSB+'/ws/'+me.id+'?role=host')}catch(e){me._fail('network');return}
  me._ws=ws;
  ws.onmessage=function(ev){
    if(me._ws!==ws)return;var m;try{m=JSON.parse(ev.data)}catch(e){return}
    if(m.t==='ready')me.emit('open',me.id);
    else if(m.t==='offer')me._onOffer(m);
    else if(m.t==='ice'){var c=me._byGid[m.from];if(c&&c._pc&&m.d)c._pc.addIceCandidate(m.d).catch(function(){})}
    else if(m.t==='bye'){var b=me._byGid[m.from];if(b)setTimeout(function(){if(!b.open)b._end(false)},10000)}
  };
  ws.onclose=function(){if(me._ws===ws&&!me.destroyed){me._ws=null;me.emit('disconnected')}};
  ws.onerror=function(){};
};
Peer.prototype._onOffer=function(m){
  var me=this,gid=m.from;
  if(me._byGid[gid]){me._byGid[gid]._end(false)}
  getIce().then(function(servers){
    if(me.destroyed||!me._ws)return;
    var pc=new RTCPeerConnection({iceServers:servers}),c=new Conn(me,gid);
    me._byGid[gid]=c;me._conns.push(c);c._watch(pc);
    pc.onicecandidate=function(e){if(e.candidate&&me._ws&&me._ws.readyState===1)me._ws.send(JSON.stringify({t:'ice',to:gid,d:e.candidate}))};
    pc.ondatachannel=function(e){c._wire(e.channel)};
    me.emit('connection',c);
    pc.setRemoteDescription(m.d).then(function(){return pc.createAnswer()}).then(function(a){return pc.setLocalDescription(a)}).then(function(){
      if(me._ws&&me._ws.readyState===1)me._ws.send(JSON.stringify({t:'answer',to:gid,d:pc.localDescription}));
    }).catch(function(){c._end(true)});
  });
};
Peer.prototype.reconnect=function(){if(this.isHost&&!this.destroyed&&!this._ws)this._hostConnect()};

/* côté téléphone */
Peer.prototype.connect=function(hostId){
  var me=this,c=new Conn(me,hostId);me._conns.push(c);
  getIce().then(function(servers){
    if(me.destroyed||c._closed)return;
    var ws,pc=new RTCPeerConnection({iceServers:servers});c._watch(pc);
    try{ws=new WebSocket(WSB+'/ws/'+encodeURIComponent(hostId)+'?role=guest')}catch(e){c._end(false);me._fail('network');return}
    c._ws=ws;
    function closeWs(){try{ws.close()}catch(e){}}
    pc.onicecandidate=function(e){if(e.candidate){cnt(e.candidate);if(ws.readyState===1)ws.send(JSON.stringify({t:'ice',d:e.candidate}))}};
    pc.oniceconnectionstatechange=function(){D.ice=pc.iceConnectionState;up()};
    D.ws='ouverture';up();ws.onopen=function(){D.ws='ok';up()};
    ws.onmessage=function(ev){
      var m;try{m=JSON.parse(ev.data)}catch(e){return}
      if(m.t==='ready')D.sig='ready';else if(m.t==='answer')D.sig='answer reçue';else if(m.t==='error')D.sig='erreur '+m.type;up();
      if(m.t==='error'){c._end(false);me._fail(m.type==='peer-unavailable'?'peer-unavailable':m.type)}
      else if(m.t==='ready'){
        var dc=pc.createDataChannel('d',{ordered:true});c._wire(dc);
        pc.createOffer().then(function(o){return pc.setLocalDescription(o)}).then(function(){ws.send(JSON.stringify({t:'offer',d:pc.localDescription}))}).catch(function(){c._end(true)});
      }
      else if(m.t==='answer')pc.setRemoteDescription(m.d).catch(function(){c._end(true)});
      else if(m.t==='ice'&&m.d)pc.addIceCandidate(m.d).catch(function(){});
    };
    ws.onerror=function(){D.ws='erreur';up();if(!c.open){c._end(false);me._fail('network')}};
    ws.onclose=function(){D.ws='fermé';up()};
    c.on('open',closeWs);c.on('close',closeWs);
  });
  return c;
};

Peer.prototype.destroy=function(){
  this.destroyed=true;
  this._conns.slice().forEach(function(c){c._end(false)});
  try{if(this._ws){var w=this._ws;this._ws=null;w.close()}}catch(e){}
};

window.Peer=Peer;
window.__pairShim=true;
})();
