const BASE=process.env.URL||'http://localhost:8765';
const PAIR=process.env.PAIR||'http://localhost:8787';
const { chromium } = require('playwright');
(async()=>{
const b=await chromium.launch({args:['--disable-features=WebRtcHideLocalIpsWithMdns']});let f=0;
const ok=(c,m)=>{console.log((c?'OK   ':'ECHEC ')+m);if(!c)f++};
const mk=async(mobile)=>{const ctx=await b.newContext(mobile?{viewport:{width:390,height:780},hasTouch:false,locale:'fr-FR'}:{viewport:{width:1440,height:900},locale:'fr-FR'});
  await ctx.route('**/js/config.js',r=>r.fulfill({contentType:'application/javascript',body:`window.FONDFONT_PAIR_SERVER='${PAIR}';window.FONDFONT_PAD_BASE='';`}));
  const p=await ctx.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));return p};
const pc=await mk(false);await pc.goto(BASE+'/index.html');await pc.waitForTimeout(500);
ok(await pc.evaluate(()=>!!window.__pairShim),'le jumelage Cloudflare est actif (et non PeerJS)');
await pc.click('#padbtn');await pc.waitForFunction(()=>document.getElementById('padlink').value.includes('#pad='),null,{timeout:8000});
const link=await pc.inputValue('#padlink');ok(/#pad=typo[0-9a-f]{24}$/.test(link),'lien du téléphone : '+link.replace(/typo.{24}/,'typo…'));
// téléphone
const ph=await mk(true);await ph.goto(link);
await ph.waitForFunction(()=>document.getElementById('pstat')&&/Connecté/.test(document.getElementById('pstat').textContent),null,{timeout:15000}).catch(()=>{});
ok(/Connecté/.test(await ph.textContent('#pstat')),'téléphone connecté : '+await ph.textContent('#pstat'));
ok(/connect/i.test(await pc.textContent('#padmsg').catch(()=>'')+await pc.textContent('#padstate').catch(()=>'')),'ordinateur : '+(await pc.textContent('#padstate')));
// changement de caractère depuis le téléphone
const l0=await ph.textContent('#plabel');await ph.click('#pnext');await ph.waitForTimeout(600);
const l1=await ph.textContent('#plabel');ok(l0!==l1,'« suivant » du téléphone change de caractère ('+l0+' → '+l1+')');
const dcur=await pc.evaluate(()=>window.__typo.state.cur.id);ok(dcur===l1,'l’ordinateur suit : '+dcur);
// dessin
const box=await ph.locator('#pc').boundingBox();
await ph.mouse.move(box.x+box.width*.3,box.y+box.height*.5);await ph.mouse.down();
for(let i=1;i<=12;i++)await ph.mouse.move(box.x+box.width*(.3+i*.04),box.y+box.height*(.5+(i%3)*.03));
await ph.mouse.up();await ph.waitForTimeout(800);
const ns=await pc.evaluate(()=>{const s=window.__typo.state;return s.data[s.cur.id]?s.data[s.cur.id].v.reduce((a,v)=>a+v.s.length,0):0});
ok(ns>=1,'le trait dessiné sur le téléphone arrive sur l’ordinateur ('+ns+' trait)');
// perte de connexion : l'ordinateur coupe le jumelage
await pc.click('#padstop');await ph.waitForTimeout(1500);
ok(!/Connecté/.test(await ph.textContent('#pstat')),'après coupure : '+await ph.textContent('#pstat'));
// salle inexistante
const ph2=await mk(true);await ph2.goto(BASE+'/index.html#pad=typo'+'0'.repeat(24));await ph2.waitForTimeout(2500);
ok(/introuvable/.test(await ph2.textContent('#pstat')),'ordinateur absent : '+await ph2.textContent('#pstat'));
ok(pc.errs.length+ph.errs.length+ph2.errs.length===0,'aucune erreur JavaScript '+[...pc.errs,...ph.errs,...ph2.errs]);
console.log('échecs:',f);await b.close()})()
