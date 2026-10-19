// Matriz de telas e interações nativas em aba isolada. Ver docs/validacao-aluno.md.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const tab=await(await fetch('http://127.0.0.1:9227/json/new?about:blank',{method:'PUT'})).json();
const ws=new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r,{once:true}));
let seq=0;const pending=new Map();const errors=[];
ws.addEventListener('message',({data})=>{const m=JSON.parse(data);if(m.method==='Runtime.exceptionThrown')errors.push(m.params);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}});
const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
const ev=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
const frame=()=>ev('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
const key=async(key,code,num)=>{for(const type of ['keyDown','keyUp'])await cdp('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:num,...(key==='Enter'&&type==='keyDown'?{text:'\r'}:{})});await frame();};
const metrics=async(width,height)=>{await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<768});await frame();};
const shot=async name=>{await new Promise(r=>setTimeout(r,400));await writeFile(`docs/evidence/aluno-etapa8/${name}.png`,Buffer.from((await cdp('Page.captureScreenshot',{format:'png'})).data,'base64'));};
await mkdir('docs/evidence/aluno-etapa8',{recursive:true});await cdp('Network.enable');await cdp('Network.setCacheDisabled',{cacheDisabled:true});await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Page.bringToFront');await cdp('Emulation.setFocusEmulationEnabled',{enabled:true});
const base='http://127.0.0.1:8766/frontend/views/html/';
const until=async(expression)=>{for(let i=0;i<300;i++){if(await ev(expression))return;await new Promise(r=>setTimeout(r,100));}throw Error('Timeout: '+expression)};
const go=async(path)=>{const loaded=new Promise(resolve=>{const listener=({data})=>{if(JSON.parse(data).method==='Page.loadEventFired'){ws.removeEventListener('message',listener);resolve()}};ws.addEventListener('message',listener)});await cdp('Page.navigate',{url:base+path});await loaded;await until("document.readyState==='complete'");};
const route=async(name)=>{await until(`document.querySelector('main')?.dataset.page==='${name}'&&!document.querySelector('main').hasAttribute('aria-busy')&&decodeURIComponent(location.hash)==='#${name}'`)};
const click=async(selector)=>{if(await ev(`document.querySelector(${JSON.stringify(selector)}).matches('[command=show-modal]')`)){await ev(`document.querySelector(${JSON.stringify(selector)}).focus()`);await key('Enter','Enter',13)}else await ev(`document.querySelector(${JSON.stringify(selector)}).click()`);await frame()};
const login=async(user)=>{await go('auth/auth.html');await until("document.getElementById('login-local')?.dataset.acessoLocal==='ready'");await ev(`document.getElementById('login-email').value='${user}';document.getElementById('login-senha').value='1234';document.getElementById('login-local').requestSubmit()`);await route(user==='icaro123'?'dashboardAluno':'dashboard')};
const report={data:'2026-10-17',browser:(await cdp('Browser.getVersion')).product,testes:[]};
// Matriz visual das quatro telas já integradas: não altera os arquivos da UI.

report.layout=[];report.modais=[];report.estresse=[];report.filtros=[];
const paginas=['dashboardAluno','cardapioAluno','ticketsAluno','perfilAluno'];
await login('icaro123');
for(const [width,height] of [[320,852],[393,852],[430,932],[768,1024],[1440,900]]) {
  await metrics(width,height);
  for(const pagina of paginas) {
    await click(`.aluno-nav [data-spa-route="${pagina}"]`);await route(pagina);await frame();
    const estrutura=await ev(`(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return {
      pageWidth:document.documentElement.scrollWidth,idsUnicos:ids.length===new Set(ids).size,
      refsValidas:[...document.querySelectorAll('[aria-labelledby],[aria-describedby],[aria-controls],[commandfor],label')].every(e=>['aria-labelledby','aria-describedby','aria-controls','commandfor','for'].every(a=>(e.getAttribute(a)||'').split(' ').filter(Boolean).every(id=>document.getElementById(id)))),
      nav:[...document.querySelectorAll('.aluno-nav-item')].map(e=>({width:e.offsetWidth,height:e.offsetHeight})),
      zoomPermitido:!document.querySelector('[name=viewport]').content.includes('maximum-scale')
    }})()`);
    assert(estrutura.pageWidth<=width&&estrutura.idsUnicos&&estrutura.refsValidas&&estrutura.zoomPermitido);
    assert(estrutura.nav.every(n=>n.width>=44&&n.height>=44));
    await shot(`${pagina}-${width}`);
    await ev("window.scrollTo({top:document.body.scrollHeight,behavior:'instant'})");await frame();
    assert(await ev("document.querySelector('main').lastElementChild.getBoundingClientRect().bottom<=document.querySelector('.aluno-nav').getBoundingClientRect().top||document.querySelector('main').lastElementChild.tagName==='DIALOG'"));
    if(width===393)await shot(`${pagina}-393-final`);
    report.layout.push({pagina,width,height,...estrutura});
    if(pagina==='cardapioAluno')for(const tipo of ['cafe','almoco','jantar']) {
      await click(`#aluno-abrir-${tipo}`);await frame();
      const m=await ev(`(()=>{const d=document.querySelector('dialog[open]'),r=d.getBoundingClientRect();return {id:d.id,modal:d.matches(':modal'),x:r.x,y:r.y,width:r.width,height:r.height,scrollWidth:d.scrollWidth,clientWidth:d.clientWidth,close:d.querySelector('button').getBoundingClientRect().toJSON(),reserva:d.querySelector('.aluno-modal-reservar').disabled}})()`);
      assert(m.modal&&m.reserva&&m.scrollWidth<=m.clientWidth&&m.close.width>=44&&m.close.height>=44);
      assert(Math.abs((width-m.width)/2-m.x)<=8&&Math.abs((height-m.height)/2-m.y)<=1);
      if(tipo==='cafe')await shot(`modal-${width}`);
      await key('Escape','Escape',27);await until("document.querySelectorAll('dialog[open]').length===0");
      report.modais.push({viewport:[width,height],...m});
    }
  }
  console.log(`PASS quatro telas e três modais em ${width}px`);
}
// Interações nativas: teclado, foco modal, área de toque e lista semanal.
await metrics(393,852);await click('[data-spa-route="cardapioAluno"]');await route('cardapioAluno');
await ev("document.getElementById('aluno-dia-seg').focus()");
for(const dia of ['seg','ter','qua','qui','sex','sab']) {
  assert(await ev(`document.getElementById('aluno-dia-${dia}').checked&&[...document.querySelectorAll('.aluno-cardapio-painel')].filter(e=>getComputedStyle(e).display!=='none').length===1&&getComputedStyle(document.getElementById('aluno-cardapio-${dia}')).display!=='none'`));
  await key('ArrowRight','ArrowRight',39);
}
await ev("document.getElementById('aluno-abrir-cafe').focus()");await key('Enter','Enter',13);
assert(await ev("document.activeElement.matches('.aluno-modal-fechar')"));
for(let i=0;i<4;i++){await key('Tab','Tab',9);assert(await ev("document.activeElement===document.body||!!document.activeElement.closest('dialog[open]')"));}
const ax=(await cdp('Accessibility.getFullAXTree')).nodes.filter(n=>!n.ignored);
assert.equal(ax.filter(n=>n.role?.value==='dialog').length,1);assert(!ax.some(n=>n.role?.value==='heading'&&n.name?.value==='Cardápio'));
await key('Escape','Escape',27);assert.equal(await ev('document.activeElement.id'),'aluno-abrir-cafe');
const tap=async(selector)=>{await ev(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center',behavior:'instant'})`);await frame();const p=await ev(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);await cdp('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});await cdp('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await frame();};
await cdp('Emulation.setTouchEmulationEnabled',{enabled:true});await tap('#aluno-abrir-cafe');assert(await ev("document.querySelector('dialog[open]').matches(':modal')"));await tap('dialog[open] .aluno-modal-fechar');assert.equal(await ev("document.querySelectorAll('dialog[open]').length"),0);
await tap('#aluno-abrir-cafe');await cdp('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:2,y:2}]});await cdp('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await frame();assert.equal(await ev("document.querySelectorAll('dialog[open]').length"),0);
report.testes.push('seis dias por teclado; modal por Enter/toque, Escape, fechar e fundo; foco e árvore acessível');
await click('[data-spa-route="dashboardAluno"]');await route('dashboardAluno');await ev("document.querySelector('.aluno-semana-faixa').focus()");await key('ArrowRight','ArrowRight',39);await until("document.querySelector('.aluno-semana-faixa').scrollLeft>0");report.testes.push('lista semanal rola por teclado');
await click('.aluno-nav [data-spa-route="ticketsAluno"]');await route('ticketsAluno');
for(const month of ['todos','09','10'])for(const year of ['todos','2026'])for(const status of ['todos','reservado','utilizado','cancelado','expirado']) {
 await ev(`document.getElementById('aluno-filtro-mes').value='${month}';document.getElementById('aluno-filtro-ano').value='${year}';document.getElementById('aluno-filtro-status').value='${status}'`);await frame();
 const f=await ev(`(()=>{const vis=e=>getComputedStyle(e).display!=='none',all=[...document.querySelectorAll('.aluno-ticket')];return {actual:all.filter(vis).map(e=>e.dataset.alunoStatus),expected:all.filter(e=>('${month}'==='todos'||e.dataset.alunoMes==='${month}')&&('${year}'==='todos'||e.dataset.alunoAno==='${year}')&&('${status}'==='todos'||e.dataset.alunoStatus==='${status}')).map(e=>e.dataset.alunoStatus),counts:[...document.querySelectorAll('.aluno-tickets-contagem span')].filter(vis).map(e=>e.textContent),empty:vis(document.querySelector('.aluno-tickets-vazio'))}})()`);
 assert.deepEqual(f.actual,f.expected);assert.equal(f.counts.length,1);assert.equal(parseInt(f.counts[0]),f.actual.length);assert.equal(f.empty,f.actual.length===0);report.filtros.push({month,year,status,...f});
}
await ev("document.querySelector('summary').focus()");await key('Enter','Enter',13);assert.equal(await ev("document.querySelector('details').open"),false);await tap('summary');assert.equal(await ev("document.querySelector('details').open"),true);
report.testes.push('30 combinações de filtros e recolhimento por teclado/toque');
// Stress: todas as telas com texto ampliado, nomes longos e viewport baixo.
for(const [width,height] of [[320,852],[393,400],[768,1024],[1440,900]])for(const pagina of paginas) {
 await metrics(width,height);await click(`.aluno-nav [data-spa-route="${pagina}"]`);await route(pagina);
 await ev("document.documentElement.style.fontSize='200%';document.querySelector('main h1').textContent+=' — título muito longo para conferir todas as informações';var alvo=document.querySelector('main .aluno-perfil-texto,main .aluno-ticket-valor,main .aluno-refeicao-resumo,main .aluno-indicador-detalhe');if(alvo)alvo.textContent='PalavraSemEspacos'.repeat(15)");await frame();
 assert(await ev('document.documentElement.scrollWidth<=innerWidth'));
 await ev("window.scrollTo({top:document.body.scrollHeight,behavior:'instant'})");await frame();
 const sobreposto=await ev("(()=>{const main=document.querySelector('main'),nav=document.querySelector('.aluno-nav').getBoundingClientRect();const filhos=[...main.children].filter(e=>e.getBoundingClientRect().height);return filhos.at(-1).getBoundingClientRect().bottom>nav.top})()");assert(!sobreposto);
 if(width===393)await shot(`${pagina}-texto200-altura400`);
 if(pagina==='cardapioAluno') {
  await ev("document.querySelector('#aluno-modal-cafe .aluno-modal-titulo').textContent+=' — refeição com nome muito longo';document.querySelector('#aluno-modal-cafe dd').textContent='IngredienteSemEspacos'.repeat(12)");await click('#aluno-abrir-cafe');
  assert(await ev("(()=>{const d=document.querySelector('dialog[open]');return d.scrollWidth<=d.clientWidth&&d.getBoundingClientRect().top>=0})()"));
  await ev("document.querySelector('dialog[open]').scrollTop=100000");await frame();assert(await ev("document.querySelector('dialog[open] .aluno-modal-reservar').getBoundingClientRect().bottom<=innerHeight"));await key('Escape','Escape',27);
 }
 report.estresse.push({pagina,width,height,fonte:'200%',semOverflow:true,semSobreposicaoNoFinal:true});await ev("document.documentElement.style.fontSize=''");
}
console.log('PASS filtros e stress em todas as telas');
// Safe areas emuladas: não representa teste em aparelho físico.
await metrics(393,400);await click('[data-spa-route="cardapioAluno"]');await route('cardapioAluno');
await cdp('Emulation.setSafeAreaInsetsOverride',{insets:{top:47,bottom:34,left:0,right:0}});await frame();await click('#aluno-abrir-cafe');
report.safeArea=await ev("(()=>{const r=document.querySelector('dialog[open]').getBoundingClientRect();return {top:r.top,bottom:r.bottom,navPadding:getComputedStyle(document.querySelector('.aluno-nav')).paddingBottom,altura:innerHeight}})()");
assert(report.safeArea.top>=47&&report.safeArea.bottom<=366,'Modal invade área segura');await shot('modal-area-segura-corrigida');
await key('Escape','Escape',27);await cdp('Emulation.setSafeAreaInsetsOverride',{insets:{top:0,bottom:0,left:0,right:0}});
await cdp('Emulation.setSafeAreaInsetsOverride',{insets:{top:0,bottom:21,left:47,right:0}});await click('#aluno-abrir-cafe');report.safeAreaLateral=await ev("document.querySelector('dialog[open]').getBoundingClientRect().toJSON()");assert(report.safeAreaLateral.left>=47&&report.safeAreaLateral.right<=377);await key('Escape','Escape',27);await cdp('Emulation.setSafeAreaInsetsOverride',{insets:{top:0,bottom:0,left:0,right:0}});
await metrics(393,852);await click('[data-spa-route="dashboardAluno"]');await route('dashboardAluno');
// A outra aba usa o mesmo perfil isolado do Chrome, nunca o perfil do usuário.
const nova=await(await fetch('http://127.0.0.1:9227/json/new?'+encodeURIComponent(base+'aluno/perfil.html'),{method:'PUT'})).json();
const ws2=new WebSocket(nova.webSocketDebuggerUrl);await new Promise(r=>ws2.addEventListener('open',r,{once:true}));
const eval2=expression=>new Promise(resolve=>{ws2.addEventListener('message',({data})=>{const m=JSON.parse(data);if(m.id===1)resolve(m)},{once:true});ws2.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression}}));});
await new Promise(r=>setTimeout(r,500));await eval2("localStorage.removeItem('sara_acesso_local_v1')");await until("location.pathname.endsWith('/auth/auth.html')&&document.getElementById('login-local')?.dataset.acessoLocal==='ready'");ws2.close();await fetch('http://127.0.0.1:9227/json/close/'+nova.id);report.testes.push('saída em segunda aba real retorna primeira aba ao login');
await login('icaro123');await click('[data-acesso-sair]');await until("location.pathname.endsWith('/auth/auth.html')&&document.readyState==='complete'");await ev('history.back()');await new Promise(r=>setTimeout(r,700));await until("location.pathname.endsWith('/auth/auth.html')&&document.getElementById('login-local')?.dataset.acessoLocal==='ready'");assert.equal(await ev("localStorage.getItem('sara_acesso_local_v1')"),null);report.testes.push('voltar após sair não restaura sessão');
report.excecoes=errors;assert.equal(errors.length,0);
await writeFile('docs/evidence/aluno-etapa8/validacao.json',JSON.stringify(report,null,2)+'\n');console.log('PASS auditoria completa');ws.close();await fetch('http://127.0.0.1:9227/json/close/'+tab.id);
