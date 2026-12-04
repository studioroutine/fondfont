const BASE=process.env.URL||'http://localhost:8765';const TMP=require('os').tmpdir()+'/fondfont-tests';require('fs').mkdirSync(TMP,{recursive:true});
const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:900}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.context().route('**/js/config.js',r=>r.fulfill({contentType:'application/javascript',body:"window.FONDFONT_PAIR_SERVER='';window.FONDFONT_PAD_BASE='';"}));
await p.route('**/peerjs.min.js',r=>r.fulfill({contentType:'application/javascript',body:`window.Peer=function(id){this.id=id;this.h={};window.__peer=this;var s=this;this.on=function(e,f){s.h[e]=f};this.destroy=function(){};setTimeout(function(){s.h.open&&s.h.open(id)},10)}`}));
await p.goto(BASE+'/index.html');await p.waitForTimeout(500);
await p.click('#padbtn');await p.waitForTimeout(200);
const id=await p.evaluate(()=>window.__peer.id);console.log('id',id,/^typo[0-9a-f]{24}$/.test(id)?'OK':'ECHEC');
const n=()=>p.evaluate(()=>{const s=window.__typo.state;return s.data[s.cur.id]?JSON.stringify(s.data[s.cur.id]).length:0});
await p.evaluate(()=>{const c={h:{},on(e,f){c.h[e]=f},send(){},close(){}};window.__c=c;window.__peer.h.connection(c);c.h.open();});
const send=m=>p.evaluate(m=>window.__c.h.data(m),m);
const before=await n();
for(const m of [null,5,'x',{},{t:5},{t:'s',p:'a'},{t:'s',p:[NaN,1]},{t:'s',p:[1e9,1]},{t:'s',p:["1","2"]},{t:'m',p:'zz'},{t:'m',p:[[1,2,3],[null,1]]},{t:'var',i:'1'},{t:'var',i:1.5}]) await send(m);
await send({t:'e'});
console.log('mauvais messages: rien dessiné',(await n())===before?'OK':'ECHEC');
await send({t:'s',p:[100,100]});await send({t:'m',p:[[120,120],[140,150],[200,210],['x',1]]});await send({t:'e'});
const after=await n();console.log('trait valide dessiné',after>before?'OK':'ECHEC');
console.log('erreurs page',errs);await b.close()})()
