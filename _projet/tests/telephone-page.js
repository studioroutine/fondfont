const BASE=process.env.URL||'http://localhost:8765';const TMP=require('os').tmpdir()+'/fondfont-tests';require('fs').mkdirSync(TMP,{recursive:true});
const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();
for(const loc of ['en-US','fr-FR']){
const ctx=await b.newContext({locale:loc,viewport:{width:390,height:780},hasTouch:true,isMobile:true});const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.context().route('**/js/config.js',r=>r.fulfill({contentType:'application/javascript',body:"window.FONDFONT_PAIR_SERVER='';window.FONDFONT_PAD_BASE='';"}));
await p.route('**/peerjs.min.js',r=>r.fulfill({contentType:'application/javascript',body:`window.Peer=function(){var s=this;this.on=function(e,f){s[e]=f};this.connect=function(){var c={on:function(e,f){c[e]=f},send:function(){}};setTimeout(function(){c.open&&c.open()},50);return c};setTimeout(function(){s.open&&s.open('x')},10)}`}));
await p.goto(BASE+'/index.html#pad=abc123');await p.waitForTimeout(800);
const txt=await p.evaluate(()=>document.body.innerText.replace(/\s+/g,' '));
const al=await p.evaluate(()=>[...document.querySelectorAll('[aria-label]')].map(e=>e.getAttribute('aria-label')).join('|'));
console.log(loc,'|',txt,'|',al,'| title',await p.title(),'| err',errs);
await p.screenshot({path:TMP+`/phone-${loc}.png`});await ctx.close()}
await b.close()})()
