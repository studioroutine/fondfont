const BASE=process.env.URL||'http://localhost:8765';
const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();let f=0;const ok=(c,m)=>{console.log((c?'OK   ':'ECHEC ')+m);if(!c)f++};
const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
const cnt=()=>p.evaluate(()=>Object.keys(window.__typo.state.data).filter(k=>window.__typo.state.data[k].v.some(v=>v.s.length)).length);
await p.goto(BASE+'/index.html');await p.waitForTimeout(500);
await p.setInputFiles('#impFile',__dirname+'/fixtures/projet-complet.json');await p.waitForTimeout(1800);
ok(await cnt()===86,'projet importé');
await p.evaluate(()=>localStorage.clear());await p.reload();await p.waitForTimeout(1200);
ok(await cnt()===86,'localStorage vidé : dessins retrouvés dans la copie miroir ('+await cnt()+')');
ok((await p.textContent('#status')).includes('retrouvés'),'message affiché');
// vidage volontaire : la sauvegarde existe mais sans dessin -> rien ne doit revenir
await p.evaluate(()=>localStorage.setItem('typoperso-v1','{"schema":1,"data":{}}'));await p.reload();await p.waitForTimeout(1200);
ok(await cnt()===0,'sauvegarde volontairement vide : rien ne ressuscite ('+await cnt()+')');
ok(errs.length===0,'aucune erreur JavaScript '+errs);
console.log('échecs:',f);await b.close()})()
