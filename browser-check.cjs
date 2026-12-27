// Run from the trusted repository only: node browser-check.cjs. Opens a loopback-only browser test fixture.
// Each /?case=<id> runs one first-level action of each type per screen on isolated virtual term copies.
// Do not serve this test fixture via Pages. No submitted data or file traffic.
const fs=require('node:fs'),http=require('node:http');
const html=fs.readFileSync('index.html','utf8');
const test=async function(){

  const test={pages:[],errors:[],events:[],missing:[],dialogs:[],done:false,registered:Object.keys(actions)}, seen=new Set();
  globalThis.__report=test;
  const skip=new Set(['viewHelp','manual','queryHelp','foldQuery','nav','homeInbox','starWork','closeInstruction','mp5Open','openBasisRegistration','resetConfirm','labAdminResetConfirm','neisPrepBulk','experiment','labAdminResetPrompt']);
  const silence=history.replaceState; history.replaceState=()=>{};
  const orig=window.print;window.print=()=>{};
  const issues=[]; addEventListener('error',e=>issues.push(e.message));addEventListener('unhandledrejection',e=>issues.push(String(e.reason)));
  const initial=structuredClone(state);const startBasis=basisId;
  try{
    for(const [i,k] of Object.keys(screens).entries()){
      const prepare=()=>{if($('#modal').open)$('#modal').close();state=structuredClone(initial);syncSent(true);basisId=startBasis;tabs=[];subject='kor1';room=1;studentId=engine.students(1,'kor1')[0].id;assessmentId='mid';trainingMode=false;go(k);$('#toast').textContent=''};
      try{
        prepare();const main=$('main');const ctrls=[...main.querySelectorAll('button[data-do]')];
        const options=new Map();for(const btn of ctrls){const id=btn.dataset.do;
          if(typeof actions[id]!=='function')test.missing.push([k,id]);
          if(btn.disabled||skip.has(id)||!/^[a-z]/i.test(id)||/download|resetPractice/i.test(id))continue;
          if(!options.has(id))options.set(id,btn.dataset.value);
        }
        test.pages.push({id:k,name:names[k],count:ctrls.length,controls:[...new Map(ctrls.map(b=>[b.dataset.do+'/'+b.disabled,[b.dataset.do,b.title||b.innerText||b.getAttribute('aria-label'),b.disabled]])).values()]});
        for(const [cmd,value] of options){
          prepare();const b=[...document.querySelectorAll('main button[data-do]')].find(n=>n.dataset.do===cmd&&n.dataset.value===value&&!n.disabled);if(!b)continue;
          const before=JSON.stringify(T()),html=$('main').innerHTML;issues.length=0;
          b.click();await Promise.resolve();await Promise.resolve();await Promise.resolve();
          if($('#modal').open){for(const next of document.querySelectorAll('#modal button[data-do]')){const action=next.dataset.do;if(!actions[action])test.missing.push([k,cmd,action]);test.dialogs.push([k,cmd,action,next.disabled]);}}
          const msg=$('#toast').textContent, fail=$('#toast').classList.contains('bad')&&!!msg;
          const type=fail?'guard':before!==JSON.stringify(T())?'write':$('#modal').open?'dialog':view!==k?'navigate':html!==$('main').innerHTML?'render':msg?'notice':'no-text-change';
          test.events.push([k,cmd,type,msg.slice(0,180),b.textContent.trim().slice(0,64)]);
          if(issues.length||fail&&/undefined|null|is not |is not defined|Cannot |not a valid selector|Failed to execute|SyntaxError|TypeError|\.map\b|ReferenceError/.test(msg))test.errors.push([k,cmd,msg,...issues]);
        }
      }catch(err){test.errors.push([k,String(err),err.stack?.split('\n')[1]])}
      if(i%30===0)await new Promise(r=>setTimeout(r,1));
    }
  }finally{test.done=true;history.replaceState=silence;window.print=orig;}

};
const fixture=html.replace('</script></body>',()=>';('+test.toString()+')().catch(err=>{window.__report={done:true,errors:[String(err)]}})</script></body>');
module.exports=fixture;
if(require.main===module){const server=http.createServer((req,res)=>{if(req.method!=='GET'||!req.url.startsWith('/?case=')){res.writeHead(404);return res.end()}res.writeHead(200,{'Cache-Control':'no-store','Content-Type':'text/html;charset=UTF-8','Content-Security-Policy':"default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';img-src data:;form-action 'none';frame-ancestors 'none'"});res.end(fixture)});server.listen(0,'127.0.0.1',()=>console.log('Open http://127.0.0.1:'+server.address().port+'/?case=academic then read window.__report in developer tools.'))}
