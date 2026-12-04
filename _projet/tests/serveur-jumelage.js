const PAIR=(process.env.PAIR||'http://localhost:8787');const WS=PAIR.replace(/^http/,'ws');
let f=0;const ok=(c,m)=>{console.log((c?'OK   ':'ECHEC ')+m);if(!c)f++};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function open(path,headers){return new Promise(res=>{const ws=new WebSocket(WS+path,headers?{headers}:undefined);ws.msgs=[];ws.closed=false;ws.onmessage=e=>ws.msgs.push(JSON.parse(e.data));ws.onclose=e=>{ws.closed=true;ws.code=e.code};ws.onerror=()=>{ws.failed=true;res(ws)};ws.onopen=()=>res(ws)})}
(async()=>{
const id='typo'+'a1'.repeat(12);
let bad=await open('/ws/Abc!');await sleep(300);ok(bad.failed||bad.closed,'identifiant invalide refusé');
const g0=await open('/ws/'+id+'?role=guest');await sleep(300);ok(g0.msgs.some(m=>m.type==='peer-unavailable'),'invité sans hôte : « peer-unavailable »');
const h=await open('/ws/'+id+'?role=host');await sleep(300);ok(h.msgs.some(m=>m.t==='ready'),'hôte accepté');
const gs=[];for(let i=0;i<5;i++){gs.push(await open('/ws/'+id+'?role=guest'));await sleep(150)}
await sleep(300);
ok(gs[4].msgs.some(m=>m.type==='busy'),'5e invité refusé (limite 4)');
const gid=(gs[0].msgs.find(m=>m.t==='ready')||{}).gid;ok(/^[0-9a-f]{12}$/.test(gid||''),'identifiant d’invité aléatoire');
gs[0].send(JSON.stringify({t:'offer',d:{sdp:'x'}}));await sleep(300);
ok(h.msgs.some(m=>m.t==='offer'&&m.from===gid),'offre relayée à l’hôte avec l’identifiant de l’invité');
h.send(JSON.stringify({t:'answer',to:gid,d:{sdp:'y'}}));await sleep(300);
ok(gs[0].msgs.some(m=>m.t==='answer'),'réponse relayée au bon invité');
ok(!gs[1].msgs.some(m=>m.t==='answer'),'les autres invités ne la reçoivent pas');
gs[0].send(JSON.stringify({t:'hack',d:1}));gs[0].send('pas du json');await sleep(300);
ok(!h.msgs.some(m=>m.t==='hack'),'types de message inconnus ignorés');
gs[1].send('x'.repeat(9000));await sleep(400);ok(gs[1].closed,'message trop gros : connexion coupée');
const h2=await open('/ws/'+id+'?role=host');await sleep(500);ok(h.closed,'un nouvel hôte remplace l’ancien');
const r=await fetch(PAIR+'/ice');const j=await r.json();ok(Array.isArray(j.iceServers)&&j.iceServers.length>=1,'/ice renvoie au moins un serveur STUN');
console.log('échecs:',f);process.exit(f?1:0)})()
