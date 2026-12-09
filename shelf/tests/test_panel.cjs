/* The panel's half of an import: what it actually sends the Adobe app when a button is pressed.
   A handler wired straight to onclick is called with the click event, and an argument that
   should have been a path arrived as "[object Object]" - an import that could only fail, with
   nothing to show for it but the host saying it could not find that file.

   So the test stands a fake Adobe app in front of the real panel and presses the real button. */
const {chromium}=require('/opt/node-tools/node_modules/playwright');
const URL='file://'+require('path').resolve(__dirname,'../index.html');

let pass=0,fail=0;
function is(name,got,want){
  const ok=JSON.stringify(got)===JSON.stringify(want);
  if(ok)pass++;else{fail++;console.log('FAIL '+name+'\n  got  '+JSON.stringify(got)+'\n  want '+JSON.stringify(want))}
}
function ok(name,cond,extra){ if(cond)pass++; else {fail++;console.log('FAIL '+name+(extra?'\n  '+extra:''))} }

const FAKE_HOST=()=>{
  window.__SENT__=[];
  window.__adobe_cep__={
    getHostEnvironment:()=>JSON.stringify({appName:'AEFT'}),
    getSystemPath:()=>'C:/ext/com.itayleor.shelf',
    evalScript:(script,cb)=>{
      window.__SENT__.push(script);
      if(script.indexOf('Shelf.host')>=0)return cb('{"ok":true,"host":"AEFT"}');
      if(script.indexOf('Shelf.importFiles')>=0)
        return cb('{"ok":true,"added":2,"reused":0,"placed":0,"missing":[],"failed":[],"nocomp":false}');
      return cb('');
    }
  };
};
const reqOf=call=>JSON.parse(JSON.parse(call.slice('Shelf.importFiles('.length,-1)));

(async()=>{
  const b=await chromium.launch({args:['--no-proxy-server']});
  const ctx=await b.newContext({viewport:{width:390,height:844}});
  const pg=await ctx.newPage();
  const errs=[];
  pg.on('pageerror',e=>errs.push(e.message));
  await pg.addInitScript(FAKE_HOST);
  await pg.goto(URL,{waitUntil:'domcontentloaded'});
  await pg.waitForTimeout(400);

  // the host script is loaded before anything else is asked of it
  const first=await pg.evaluate(()=>window.__SENT__.slice());
  ok('it checks the host script is there', first.some(s=>s.indexOf('Shelf.host')>=0),
     JSON.stringify(first));

  // press the real Import button with two clips selected
  const sent=await pg.evaluate(async()=>{
    window.__SENT__.length=0;
    SEL.clear(); SEL.add('D:/Footage/a.mp4'); SEL.add('D:/Footage/b b.mov');
    paintBar();
    document.querySelector('#imp').click();
    await new Promise(r=>setTimeout(r,300));
    return window.__SENT__.slice();
  });
  const call=sent.find(s=>s.indexOf('Shelf.importFiles')>=0);
  ok('the button asks the host to import', !!call, 'sent: '+JSON.stringify(sent));
  if(call){
    const req=reqOf(call);
    is('it sends both selected clips', req.paths, ['D:/Footage/a.mp4','D:/Footage/b b.mov']);
    ok('every path is a string', req.paths.every(p=>typeof p==='string'), JSON.stringify(req.paths));
    ok('no path is a stringified object', !req.paths.some(p=>String(p)==='[object Object]'));
    is('each path also travels encoded', req.uris, ['D:/Footage/a.mp4','D:/Footage/b%20b.mov']);
    is('the bin is named', req.bin, 'Shelf');
  }

  // a successful import clears the selection and says what happened
  const after=await pg.evaluate(()=>({sel:SEL.size,toast:document.querySelector('#toast').textContent}));
  is('the selection is cleared', after.sel, 0);
  ok('and the count is reported', /2/.test(after.toast), 'toast: '+after.toast);

  // importing one clip from the preview means that one clip
  const one=await pg.evaluate(async()=>{
    window.__SENT__.length=0; SEL.clear();
    await doImport('D:/F/single.mp4');
    return window.__SENT__.find(s=>s.indexOf('Shelf.importFiles')>=0);
  });
  ok('the preview imports one clip', !!one);
  if(one)is('and only that one', reqOf(one).paths, ['D:/F/single.mp4']);

  // the host script going missing is noticed and loaded again, not reported as a failed import
  const revived=await pg.evaluate(async()=>{
    let gone=true;
    window.__adobe_cep__.evalScript=(script,cb)=>{
      window.__SENT__.push(script);
      if(script.indexOf('evalFile')>=0){gone=false;return cb('')}
      if(script.indexOf('Shelf.host')>=0)return cb(gone?'EvalScript error.':'{"ok":true,"host":"AEFT"}');
      return cb('{"ok":true,"added":1,"reused":0,"placed":0,"missing":[],"failed":[],"nocomp":false}');
    };
    window.__SENT__.length=0;
    await doImport('D:/F/one.mp4');
    return window.__SENT__.slice();
  });
  ok('it reloads the host script when it is gone', revived.some(s=>s.indexOf('evalFile')>=0),
     JSON.stringify(revived));
  ok('and still imports', revived.some(s=>s.indexOf('Shelf.importFiles')>=0));

  ok('no page errors', errs.length===0, errs.join('\n'));
  await b.close();
  console.log((fail?'':'all ')+pass+' checks passed'+(fail?', '+fail+' FAILED':''));
  process.exit(fail?1:0);
})();
