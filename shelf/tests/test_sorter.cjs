/* The panel and the sorter only ever meet over one pipe: the panel writes a job file and
 * reads a line of JSON per clip. Python is not on his machine in this container's shape and
 * CEP is nowhere, so both halves are checked against the contract itself - the panel's
 * side with a stand-in python, the Python side by running it for real.
 */
const {chromium}=require('/opt/node-tools/node_modules/playwright');
const cp=require('child_process'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'..');
const URL='file://'+ROOT+'/index.html';
let pass=0,fail=0;
const ok=(c,m)=>{c?pass++:(fail++,console.log('  FAIL '+m))};

(async()=>{
// ---- the Python half, for real
const cats=JSON.parse(fs.readFileSync(ROOT+'/sorter/cats.json','utf8'));
ok(cats.cats.length>=15,'there are categories to sort into: '+cats.cats.length);
ok(cats.cats.every(c=>c.v.length===512),'each is a 512-number vector');
ok(cats.cats.every(c=>c.he&&c.en&&c.id),'each has a name in both languages');
ok(Array.isArray(cats.none)&&cats.none.length===512,
   'and there is somewhere plain to land, so nothing is forced into a category');
const ids=cats.cats.map(c=>c.id);
ok(new Set(ids).size===ids.length,'no category is listed twice');
for(const need of ['body','workout','sea','food','flight','render'])
  ok(ids.includes(need),'the ones he asked for are there: '+need);

const job='/tmp/claude-0/s/878815541351/scratchpad/clip/t-job.json';
fs.writeFileSync(job,JSON.stringify({frames:3,clips:[
  {key:'bars',path:'/tmp/claude-0/s/878815541351/scratchpad/media/B-roll 2026/city sunset.mp4',dur:4},
  {key:'gone',path:'/nowhere/at/all.mov',dur:3}]}));
const r=cp.spawnSync('python3',[ROOT+'/sorter/sort.py','--job',job],{encoding:'utf8'});
const lines=r.stdout.trim().split('\n').map(l=>{try{return JSON.parse(l)}catch(e){return null}});
ok(lines.every(Boolean),'every line it prints is JSON the panel can read');
ok(lines.some(l=>l.step==='start'&&l.total===2),'it says how many are coming, so the bar can fill');
ok(lines.some(l=>l.step==='done'),'and says when it is finished');
const bars=lines.find(l=>l.key==='bars');
ok(bars&&bars.ok,'a clip it could read comes back ok');
ok(bars&&bars.tags.includes('render'),
   'and a computer-generated clip is tagged as one: '+JSON.stringify(bars&&bars.tags));
const gone=lines.find(l=>l.key==='gone');
ok(gone&&gone.ok===false,'a missing file fails on its own line');
ok(lines.find(l=>l.step==='done'),'without taking the run down with it');

// ---- the panel half, with a stand-in python
const b=await chromium.launch({args:['--no-proxy-server']});
const ctx=await b.newContext({viewport:{width:390,height:844}});
const pg=await ctx.newPage();
pg.on('pageerror',e=>{fail++;console.log('  PAGEERROR '+e.message)});
await pg.addInitScript(([catsText])=>{
  Object.defineProperty(navigator,'platform',{get:()=>'Win32'});
  window.__spawns=[];window.__files={};
  const fakeFs={mkdirSync(){},existsSync:p=>/sort\.py$/.test(p),statSync(){throw new Error('no')},
    readdirSync:()=>[],
    writeFileSync(p,d){window.__files[p]=String(d)},
    readFileSync(p){if(/cats\.json$/.test(p))return catsText;throw new Error('no '+p)}};
  const fakeCp={spawn(cmd,a,o){
    const outs=[];const h={stdout:{on(_,f){outs.push(f)}},on(ev,f){h['_'+ev]=f}};
    const errs=[];h.stderr={on(_,f){errs.push(f)}};
    window.__spawns.push({cmd,a,env:(o&&o.env)||{},done:false,
      feed:s=>outs.forEach(f=>f(s)),cry:s=>errs.forEach(f=>f(s)),
      close:()=>h._close&&h._close(),
      err:()=>h._error&&h._error(new Error('ENOENT'))});
    return h;}};
  window.require=m=>{if(m==='fs')return fakeFs;if(m==='child_process')return fakeCp;
                     if(m==='path')return{};throw new Error('no '+m)};
  window.process={env:{APPDATA:'C:\\Users\\itay\\AppData\\Roaming',
                       LOCALAPPDATA:'C:\\Users\\itay\\AppData\\Local'}};
  window.__adobe_cep__={evalScript:(s,cb)=>cb('{"ok":true,"host":"AEFT"}'),
    getHostEnvironment:()=>'{"appName":"AEFT"}',
    getSystemPath:()=>'C:/Users/itay/AppData/Roaming/Adobe/CEP/extensions/com.itayleor.shelf'};
},[fs.readFileSync(ROOT+'/sorter/cats.json','utf8')]);
await pg.goto(URL,{waitUntil:'domcontentloaded'});
await pg.waitForTimeout(400);

const started=await pg.evaluate(()=>{
  DEMO=false;LOADING=false;COLLS=[];
  LIB=[{path:'D:/b/one.mov',name:'one.mov',ext:'mov',kind:'video',size:1,time:1},
       {path:'D:/b/two.mov',name:'two.mov',ext:'mov',kind:'video',size:2,time:2}];
  paint();
  window.__spawns.length=0;
  sortRun();
  const sp=window.__spawns[0]||{};
  const jobFile=Object.keys(window.__files).find(f=>/sort-job\.json$/.test(f))||'';
  return {cmd:sp.cmd,a:sp.a||[],job:jobFile?JSON.parse(window.__files[jobFile]):null,
          keys:LIB.map(c=>keyOf(c))};
});
ok(/^py$|python/.test(started.cmd||''),'it starts a python: '+started.cmd);
ok(started.a.some(x=>/sorter[\\/]sort\.py$/.test(x)),'pointed at sort.py');
ok(started.a.includes('--job'),'with a job file rather than a command line of paths');
ok(started.job&&started.job.clips.length===2,'the job lists every clip');
ok(started.job&&started.job.clips[0].path==='D:\\b\\one.mov','in Windows spelling');
ok(started.job&&started.job.clips[0].key===started.keys[0],'keyed the same way the cache is');

// a python that is not installed must not be the end of it
const fell=await pg.evaluate(()=>{window.__spawns[0].err();
  return new Promise(r=>setTimeout(()=>r(window.__spawns.length),60))});
ok(fell>1,'if one python is missing the next is tried, not an error (tried '+fell+')');

const done=await pg.evaluate(k=>{
  const sp=window.__spawns[window.__spawns.length-1];
  sp.feed('{"ok":true,"step":"start","total":2}\n');
  sp.feed('{"ok":true,"key":"'+k[0]+'","top":"food","tags":["food","render"]}\n');
  sp.feed('{"ok":true,"key":"'+k[1]+'","top":"sea","tags":["sea"]}\n');
  sp.feed('{"ok":true,"step":"done"}\n');
  sp.close();
  return new Promise(r=>setTimeout(()=>r({colls:COLLS.map(c=>({n:c.name,cat:c.cat,
    auto:c.auto,p:c.paths.length})),sorting:SORTING}),120));
},started.keys);
ok(done.sorting===false,'it stops saying it is sorting when it is done');
ok(done.colls.length===3,'a group per category it found: '+JSON.stringify(done.colls));
const food=done.colls.find(c=>c.cat==='food');
ok(food&&food.p===1&&food.auto===true,'holding the clips it was told about, marked as made here');
ok(done.colls.some(c=>c.cat==='render'),'a clip lands in more than one group');
ok(done.colls.every(c=>/[\u0590-\u05FF]|[A-Za-z]/.test(c.n)),'named, not left as an id: '+
   done.colls.map(c=>c.n).join(', '));

// running it again updates, it does not pile up a second set
const twice=await pg.evaluate(k=>{
  window.__spawns.length=0;
  COLLS.push({id:'mine',name:'My own',paths:['D:/b/one.mov']});
  sortRun();
  const sp=window.__spawns[0];
  sp.feed('{"ok":true,"step":"start","total":2}\n');
  sp.feed('{"ok":true,"key":"'+k[0]+'","top":"food","tags":["food"]}\n');
  sp.feed('{"ok":true,"step":"done"}\n');
  sp.close();
  return new Promise(r=>setTimeout(()=>r(COLLS.map(c=>({n:c.name,auto:!!c.auto}))),120));
},started.keys);
ok(twice.filter(c=>c.auto).length===1,'the old automatic groups are replaced, not doubled: '+
   JSON.stringify(twice));
ok(twice.some(c=>c.n==='My own'),'and a group he made himself is left alone');

// ---- the four ways it can be unavailable each say their own thing
const says=await pg.evaluate(()=>{
  const out={};
  const run=()=>{SORTING=false;SORTWHY='';window.__spawns.length=0;sortRun();
                 return SORTWHY};
  // Shelf itself is older than the sorter
  const real=window.require;
  window.__noPy=true;
  out.old=(()=>{const f=require('fs');const was=f.existsSync;f.existsSync=()=>false;
    const r=run();f.existsSync=was;return r})();
  out.oldSpawned=window.__spawns.length;
  return out;
});
ok(/Install Shelf\.bat|Install Shelf/.test(says.old),
   'a Shelf without the sorter says to update Shelf, not to install the sorter: '+says.old);
ok(says.oldSpawned===0,'and does not go looking for a python it would not use');

const noPy=await pg.evaluate(()=>new Promise(res=>{
  SORTING=false;SORTWHY='';window.__spawns.length=0;
  sortRun();
  // every python it knows of refuses to start
  const tick=()=>{
    const left=window.__spawns.filter(s=>!s.done);
    if(left.length){left.forEach(s=>{s.done=true;s.err()});return setTimeout(tick,20)}
    setTimeout(()=>res({why:SORTWHY,tried:window.__spawns.length,sorting:SORTING}),60);
  };
  setTimeout(tick,20);
}));
ok(noPy.tried>=3,'it tries every python it knows of first: '+noPy.tried);
ok(/python\.org|Python/i.test(noPy.why),'then says there is no Python: '+noPy.why);
ok(noPy.sorting===false,'and stops saying it is sorting');

const noPkg=await pg.evaluate(()=>new Promise(res=>{
  SORTING=false;SORTWHY='';window.__spawns.length=0;
  sortRun();
  setTimeout(()=>{
    const sp=window.__spawns[0];
    sp.cry("ModuleNotFoundError: No module named 'onnxruntime'");
    sp.feed('{"ok":false,"step":"fatal","why":"No module named onnxruntime"}\n');
    sp.close();
    setTimeout(()=>res({why:SORTWHY,sorting:SORTING}),80);
  },30);
}));
ok(/Install sorter|sorter\.bat/i.test(noPkg.why),
   'a python with no packages says to run the sorter installer: '+noPkg.why);
ok(noPkg.sorting===false,'and stops');

const broke=await pg.evaluate(()=>new Promise(res=>{
  SORTING=false;SORTWHY='';window.__spawns.length=0;
  sortRun();
  setTimeout(()=>{
    const sp=window.__spawns[0];
    sp.cry('Traceback (most recent call last)\nOSError: something odd');
    sp.feed('{"ok":true,"step":"start","total":2}\n');
    sp.close();
    setTimeout(()=>res(SORTWHY),80);
  },30);
}));
ok(/something odd/.test(broke),'anything else is repeated word for word: '+broke);

await b.close();
console.log(fail?fail+' of '+(pass+fail)+' checks FAILED':'all '+pass+' checks passed');
process.exit(fail?1:0);
})();
