const BASE=process.env.URL||'http://localhost:8765';const TMP=require('os').tmpdir()+'/fondfont-tests';require('fs').mkdirSync(TMP,{recursive:true});
const { chromium } = require('playwright'); const fs=require('fs');
const KEY='typoperso-v1';
(async()=>{
  const b=await chromium.launch(); let fails=0;
  const ok=(c,m)=>{console.log((c?'OK   ':'ECHEC ')+m); if(!c)fails++};
  async function fresh(pre){
    const ctx=await b.newContext({viewport:{width:1440,height:900}}); const p=await ctx.newPage();
    p.errs=[]; p.on('pageerror',e=>p.errs.push(e.message)); p.on('dialog',d=>d.accept());
    await p.goto(BASE+'/index.html'); 
    if(pre!==undefined){await p.evaluate(([k,v])=>localStorage.setItem(k,v),[KEY,pre]); await p.reload();}
    await p.waitForTimeout(700); return p;
  }
  const info=p=>p.evaluate(()=>({tiles:document.querySelectorAll('.tile').length,status:document.getElementById('status').textContent,rst:!document.getElementById('rstBtn').hidden,keys:Object.keys(localStorage),prog:document.getElementById('progn').textContent}));
  // 1 JSON coupé
  let raw='{"settings":{"smooth":3},"data":{"A":{"v":[{"s":[[[1,2],[3,4]]]}]},"B":';
  let p=await fresh(raw); let i=await info(p);
  ok(i.tiles>0,'1) JSON coupé : l’appli démarre ('+i.tiles+' tuiles)');
  ok(i.keys.some(k=>k.startsWith(KEY+'-secours-')),'1) copie de secours créée');
  ok(i.rst,'1) bouton « Rétablir » visible'); console.log('   statut :',i.status);
  const cv=await p.$('canvas'),bb=await cv.boundingBox();
  await p.mouse.move(bb.x+200,bb.y+300);await p.mouse.down();await p.mouse.move(bb.x+300,bb.y+400,{steps:5});await p.mouse.up();await p.waitForTimeout(900);
  const kept=await p.evaluate(([k])=>Object.keys(localStorage).filter(x=>x.startsWith(k+'-secours-')).map(x=>localStorage.getItem(x)),[KEY]);
  ok(kept.includes(raw),'1) l’original illisible est conservé à l’identique après le premier trait');
  // 2 structure invalide
  p=await fresh('{"data":{"A":5},"settings":null}'); i=await info(p);
  ok(i.tiles>0&&p.errs.length===0,'2) structure invalide : plus de plantage, 0 erreur ('+i.tiles+' tuiles)');
  // 3 partiel
  const good=[[10,10],[50,60],[90,120]];
  p=await fresh(JSON.stringify({settings:{smooth:5,weight:18},font:{name:'Test'},data:{A:{v:[{s:[good]},{s:[]},{s:[]}]},B:{v:'oups'},Z:{v:[{s:[[["x",1]]]},{s:[]},{s:[]}]}}}));
  i=await info(p);
  ok(i.prog.startsWith('1 /'),'3) enregistrement partiel : la lettre valide A est gardée ('+i.prog+')');
  ok(i.keys.some(k=>k.startsWith(KEY+'-secours-')),'3) et l’original est mis de côté');
  ok(await p.evaluate(()=>window.__typo.state.settings.smooth===5&&window.__typo.state.font.name==='Test'),'3) réglages conservés');
  // 4 enregistrement sain : rien mis de côté
  p=await fresh(JSON.stringify({schema:1,settings:{smooth:3,weight:15},font:{name:'Ok'},data:{A:{v:[{s:[good]},{s:[]},{s:[]}]}}}));
  i=await info(p); ok(!i.keys.some(k=>k.includes('secours')),'4) enregistrement sain : aucune copie de secours inutile');
  // 5 aller-retour export -> import
  const proj=JSON.parse(fs.readFileSync(__dirname+'/fixtures/projet-complet.json','utf8'));
  fs.writeFileSync(TMP+'/import.json',JSON.stringify(proj));
  p=await fresh(); 
  await p.setInputFiles('#impFile',TMP+'/import.json'); await p.waitForTimeout(1600); i=await info(p);
  ok(i.prog.startsWith('86 /'),'5) import d’un projet de 86 caractères ('+i.prog+')'); console.log('   statut :',i.status);
  const back=await p.evaluate(()=>JSON.stringify(window.__typo.buildProject()));
  const a=JSON.parse(back), orig=proj;
  const same=JSON.stringify(a.glyphs)===JSON.stringify(orig.glyphs)&&a.font.name===orig.font.name&&a.font.tracking===orig.font.tracking&&JSON.stringify(a.font.weights.map(w=>w.key))===JSON.stringify(orig.font.weights.map(w=>w.key));
  ok(same,'5) aller-retour export → import : glyphes, nom, espacements et graisses identiques');
  ok(p.errs.length===0,'5) aucune erreur JavaScript');
  // 6 fichiers invalides
  fs.writeFileSync(TMP+'/bad1.json','{pas du json'); fs.writeFileSync(TMP+'/bad2.json','{"format":"autre","glyphs":{}}'); fs.writeFileSync(TMP+'/bad3.json',JSON.stringify({format:'fondfont-projet/1',glyphs:{A:{variants:[{strokes:[[["a","b"]]]}]}}}));
  for(const f of ['bad1','bad2','bad3']){ const before=await p.evaluate(()=>window.__typo.buildProject().glyphs&&Object.keys(window.__typo.buildProject().glyphs).length);
    await p.setInputFiles('#impFile',TMP+'/'+f+'.json'); await p.waitForTimeout(500);
    const after=await p.evaluate(()=>Object.keys(window.__typo.buildProject().glyphs).length); const st=(await info(p)).status;
    ok(before===after&&/illisible|Unreadable/.test(st),'6) '+f+' refusé, rien changé, message : « '+st+' »'); }
  // 7 restaurer
  const nb=await p.evaluate(()=>Object.keys(window.__typo.buildProject().glyphs).length);
  await p.evaluate(()=>{window.__typo.state.data.A.v[0].s=[]}); // abîme volontairement l’état en mémoire
  const hasRst=await p.evaluate(()=>!document.getElementById('rstBtn').hidden); ok(hasRst,'7) le bouton Rétablir est visible après un import (copie de secours présente)');
  console.log('erreurs page:',p.errs, '| échecs:',fails); await b.close(); process.exit(fails?1:0);
})();
