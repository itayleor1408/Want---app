/* The clips Chromium cannot decode - HEVC off an iPhone, ProRes, MXF, HEIC - are handed to
 * Windows. None of that can run on this machine, so Node and PowerShell are faked and the
 * panel's side of the bargain is checked: what it queues, what it spawns, what it paints,
 * and that it never calls a clip undrawable before Windows has had its turn.
 */
const {chromium}=require('/opt/node-tools/node_modules/playwright');
const URL='file:///home/user/Want---app/shelf/index.html';
let pass=0,fail=0;
const ok=(c,m)=>{c?pass++:(fail++,console.log('  FAIL '+m))};

(async()=>{
const b=await chromium.launch({args:['--no-proxy-server','--allow-file-access-from-files']});
const ctx=await b.newContext({viewport:{width:390,height:844}});
const pg=await ctx.newPage();
pg.on('pageerror',e=>{fail++;console.log('  PAGEERROR '+e.message)});

await pg.addInitScript(()=>{
  Object.defineProperty(navigator,'platform',{get:()=>'Win32'});
  window.__spawns=[];window.__written={};
  const files={};
  const fakeFs={
    mkdirSync(){},existsSync(p){return !!files[p]},
    writeFileSync(p,d){files[p]=d;window.__written[p]=String(d)},
    readdirSync(){return[]},statSync(){throw new Error('no')}
  };
  const fakeCp={
    spawn(cmd,args){
      const outs=[];
      const h={stdout:{on(_,f){outs.push(f)}},on(ev,f){h['_'+ev]=f}};
      window.__spawns.push({cmd,args,feed:s=>outs.forEach(f=>f(s)),close:()=>h._close&&h._close(),
                            err:()=>h._error&&h._error()});
      return h;
    }
  };
  window.require=m=>{
    if(m==='fs')return fakeFs;
    if(m==='child_process')return fakeCp;
    if(m==='path')return{};
    throw new Error('no module '+m);
  };
  window.process={env:{APPDATA:'C:\\Users\\itay\\AppData\\Roaming'}};
  window.__adobe_cep__={
    evalScript:(s,cb)=>cb('{"ok":true,"host":"AEFT"}'),
    getHostEnvironment:()=>'{"appName":"AEFT"}',
    getSystemPath:()=>'C:/Users/itay/AppData/Roaming/Adobe/CEP/extensions/com.itayleor.shelf'
  };
});
await pg.goto(URL,{waitUntil:'domcontentloaded'});
await pg.waitForTimeout(400);

// --- 1. a clip whose picture track will not decode goes to Windows, not to the bin
const r1=await pg.evaluate(async()=>{
  const c={path:'D:/b/עותק של IMG_6444.MOV',name:'עותק של IMG_6444.MOV',ext:'mov',kind:'video',size:9,time:1};
  const before=[...NOPE].length;
  window.__spawns.length=0;
  SHELLQ=[];QUEUE=[];BUSY=0;DONE=0;TOTAL=0;SHELLBUSY=false;
  // stand in for a file Chromium opens but cannot draw: metadata only, no frame
  window.draw=()=>Promise.resolve({data:'',dur:21});
  enqueue(c,null,true);
  await new Promise(r=>setTimeout(r,120));
  const sp=window.__spawns[0];
  return {sent:!!sp&&(window.__written[Object.keys(window.__written)[0]]||'').indexOf(keyOf(c))===0,
          gaveUp:[...NOPE].length-before, dur:META[keyOf(c)]};
});
ok(r1.sent,'an undecodable clip is handed to Windows');
ok(r1.gaveUp===0,'it is not written off before Windows has tried');
ok(r1.dur===21,'its duration is kept even with no frame');

// --- 2. the batch is spawned with the arguments PowerShell needs
const r2=await pg.evaluate(async()=>{
  window.__spawns.length=0;
  SHELLQ=[];QUEUE=[];BUSY=0;DONE=0;TOTAL=0;SHELLBUSY=false;
  const made=[];
  for(let i=0;i<3;i++){
    const c={path:'D:/b/IMG_'+i+'.MOV',name:'IMG_'+i+'.MOV',ext:'mov',kind:'video',size:i+1,time:i+1};
    made.push(keyOf(c));SHELLQ.push({c:c,box:null});TOTAL++;
  }
  shellRun();
  await new Promise(r=>setTimeout(r,60));
  const sp=window.__spawns[0]||{};
  const list=Object.keys(window.__written)[0]||'';
  return {cmd:sp.cmd,args:sp.args||[],keys:made,list:list,body:window.__written[list]||''};
});
ok(r2.cmd==='powershell.exe','PowerShell is what gets started');
ok(r2.args.indexOf('-ExecutionPolicy')>=0&&r2.args.indexOf('Bypass')>=0,'it is run with the policy bypassed');
ok(r2.args.some(a=>/thumbs\.ps1$/.test(a)),'it is pointed at thumbs.ps1');
ok(r2.args.some(a=>/\\thumbs$/.test(a)),'and told to write into the thumbs folder');
ok(!r2.args.some(a=>a.indexOf('/')>=0),'every path handed to it is in backslashes');
ok(/\\Shelf\\thumbs\\queue\.txt$|queue\.txt/.test(r2.list),'the list is written to disk first');
ok(r2.body.split('\r\n').length===3,'one line per clip');
ok(r2.body.split('\r\n')[0]===r2.keys[0]+'\tD:\\b\\IMG_0.MOV','each line is key, tab, Windows path');

// --- 3. what it reports back lands on the right tiles, and the rest are written off
const r3=await pg.evaluate(async(keys)=>{
  const sp=window.__spawns[0];
  const got=[];
  window.paintThumb=(box,src)=>got.push(src);
  sp.feed('ok '+keys[0]+'\nno '+keys[1]+'\n');
  await new Promise(r=>setTimeout(r,40));
  const mid={done:DONE,painted:got.length};
  sp.feed('ok '+keys[2]+'\n');
  sp.close();
  await new Promise(r=>setTimeout(r,80));
  return {mid:mid,got:got,done:DONE,total:TOTAL,busy:SHELLBUSY,
          wroteOff:[...NOPE].indexOf(keys[1])>=0,kept:[...NOPE].indexOf(keys[0])<0};
},r2.keys);
ok(r3.mid.done===2,'the count moves with every line, not only at the end (got '+r3.mid.done+')');
ok(r3.got.length===2,'only the frames it actually got are painted');
ok(/thumbs\/.+\.jpg$/.test(r3.got[0]||''),'painted from the jpeg Windows wrote: '+r3.got[0]);
ok(/^file:\/\/\/C:/.test(r3.got[0]||''),'as a file URL the panel can load');
ok(r3.wroteOff,'a clip Windows could not draw either is written off');
ok(r3.kept,'one it could draw is not');
ok(r3.busy===false,'the batch closes itself out');
ok(r3.total===0&&r3.done===0,'and the progress bar resets once nothing is left');

// --- 4. no PowerShell on this machine: fall back, once, quietly
const r4=await pg.evaluate(async()=>{
  window.__spawns.length=0;
  SHELLQ=[];QUEUE=[];BUSY=0;DONE=0;TOTAL=0;SHELLBUSY=false;NOSHELL=false;
  const c={path:'D:/b/x.MOV',name:'x.MOV',ext:'mov',kind:'video',size:4,time:4};
  SHELLQ.push({c:c,box:null});TOTAL++;
  shellRun();
  await new Promise(r=>setTimeout(r,30));
  window.__spawns[0].err();
  await new Promise(r=>setTimeout(r,60));
  const after=NOSHELL;
  window.draw=()=>Promise.resolve({data:'',dur:3});
  const c2={path:'D:/b/y.MOV',name:'y.MOV',ext:'mov',kind:'video',size:5,time:5};
  enqueue(c2,null,true);
  await new Promise(r=>setTimeout(r,120));
  return {noshell:after,queued:SHELLQ.length,tried:window.__spawns.length,
          wroteOff:[...NOPE].indexOf(keyOf(c2))>=0};
});
ok(r4.noshell===true,'a PowerShell that will not start is remembered');
ok(r4.tried===1,'it is not started again for every clip');
ok(r4.queued===0&&r4.wroteOff,'and the panel goes back to showing an icon instead of hanging');

// --- 5. the script it calls is really in the extension
const fs=require('fs');
const ps1=fs.readFileSync('/home/user/Want---app/shelf/host/thumbs.ps1','utf8');
ok(/param\(/.test(ps1)&&/\$List/.test(ps1)&&/\$Out/.test(ps1)&&/\$Size/.test(ps1),'thumbs.ps1 takes the three arguments the panel passes');
ok(/IShellItemImageFactory/.test(ps1),'it asks Explorer for the frame');
ok(/0x8/.test(ps1),'with THUMBNAILONLY, so a generic icon is never saved as a frame');
ok(/ImageFormat\]::Jpeg/.test(ps1),'and writes a jpeg');
ok(/WriteLine\(\$said/.test(ps1),'reporting each one as it goes');

await b.close();
console.log(fail?fail+' of '+(pass+fail)+' checks FAILED':'all '+pass+' checks passed');
process.exit(fail?1:0);
})();
