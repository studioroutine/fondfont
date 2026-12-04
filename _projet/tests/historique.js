const BASE=process.env.URL||'http://localhost:8765';
const { chromium } = require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();let f=0;const ok=(c,m)=>{console.log((c?'OK   ':'ECHEC ')+m);if(!c)f++};
const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto(BASE+'/index.html');await p.waitForTimeout(500);
await p.click('#histBtn');await p.waitForTimeout(300);
ok((await p.textContent('#histList')).includes('Pas encore'),'historique vide au départ : message');
await p.click('#histBtn');
await p.setInputFiles('#impFile',__dirname+'/fixtures/projet-complet.json');await p.waitForTimeout(1800);
await p.click('#histBtn');await p.waitForTimeout(500);
let n=await p.$$eval('#histList button',e=>e.length);ok(n===1,'une version gardée après le premier enregistrement ('+n+')');
const txt=await p.textContent('#histList');ok(/86 caractères/.test(txt),'libellé : '+txt.trim());
// vider les dessins puis revenir à la version
await p.evaluate(()=>{localStorage.setItem('typoperso-v1','{"schema":1,"data":{}}')});await p.reload();await p.waitForTimeout(600);
let t=await p.evaluate(()=>document.getElementById('progn').textContent);
await p.click('#histBtn');await p.waitForTimeout(400);
await p.click('#histList button');await p.waitForTimeout(1500);
const t2=await p.evaluate(()=>Object.keys(window.__typo.state.data).filter(k=>window.__typo.state.data[k].v.some(v=>v.s.length)).length);
ok(t2===86,'retour à la version : 86 caractères retrouvés ('+t2+')');
ok(errs.length===0,'aucune erreur JavaScript '+errs);
console.log('échecs:',f);await b.close()})()
