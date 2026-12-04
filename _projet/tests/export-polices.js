// Export des polices : import d'un projet, fabrication dans le navigateur, .zip valide, messages d'avertissement.
const BASE=process.env.URL||'http://localhost:8765';const fs=require('fs'),os=require('os'),path=require('path');
const TMP=os.tmpdir()+'/fondfont-tests';fs.mkdirSync(TMP,{recursive:true});
const {chromium}=require('playwright');
let fails=0;const ok=(c,m)=>{console.log((c?'OK   ':'ECHEC ')+m);if(!c)fails++};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({acceptDownloads:true,viewport:{width:1440,height:900}});const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto(BASE+'/index.html');await p.waitForTimeout(600);
// 1) projet vide : message, pas de téléchargement
await p.evaluate(()=>{var i=document.querySelector('#wlist input');i.checked=true;i.dispatchEvent(new Event('change'))});
await p.click('#exportBtn');await p.click('#efont');await p.waitForTimeout(300);
ok((await p.textContent('#enote')).includes('au moins une lettre'),'1) projet vide : message « dessinez au moins une lettre »');
await p.evaluate(()=>document.getElementById('dlgExport').hidden=true);
// 2) projet réaliste
await p.setInputFiles('#impFile',path.join(__dirname,'fixtures','projet-lettres.json'));await p.waitForTimeout(800);
await p.click('#exportBtn');
const [dl]=await Promise.all([p.waitForEvent('download',{timeout:120000}),p.click('#efont')]);
const zp=TMP+'/export.zip';await dl.saveAs(zp);
const buf=fs.readFileSync(zp);
ok(buf.slice(0,2).toString()==='PK','2) un .zip est téléchargé ('+dl.suggestedFilename()+', '+buf.length+' octets)');
const names=[];let o=0;while(true){const i=buf.indexOf(Buffer.from([0x50,0x4B,1,2]),o);if(i<0)break;const n=buf.readUInt16LE(i+28),e=buf.readUInt16LE(i+30),c=buf.readUInt16LE(i+32);names.push(buf.slice(i+46,i+46+n).toString());o=i+46+n+e+c}
ok(names.length===6&&names.filter(n=>n.endsWith('.otf')).length===3&&names.filter(n=>n.endsWith('.ttf')).length===3,'2) 3 graisses × (.otf + .ttf) : '+names.join(', '));
const sig=names.length?buf.readUInt32LE(buf.indexOf(Buffer.from([0x50,0x4B,3,4]))+14):0;
ok((await p.textContent('#enote')).includes('lettre(s) de A à Z'),'2) avertissement des lettres manquantes');
ok(errs.length===0,'aucune erreur JavaScript '+errs.join(' | '));
await b.close();console.log('échecs:',fails);process.exit(fails?1:0)})()
