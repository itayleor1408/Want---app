/* Thumbnails, against real files with the names that actually break things: a space, a #, a %,
   and Hebrew. The panel draws a frame to a canvas and reads it back, which is the step that
   silently returns nothing when the canvas is tainted - so the test asserts a real JPEG came
   out, not merely that nothing threw. */
const {chromium}=require('/opt/node-tools/node_modules/playwright');
const path=require('path');
const DIR='/tmp/claude-0/s/878815541351/scratchpad/media/B-roll 2026';
const URL='file://'+path.resolve(__dirname,'../index.html');

let pass=0,fail=0;
function ok(name,cond,extra){ if(cond)pass++; else {fail++;console.log('FAIL '+name+(extra?'\n  '+extra:''))} }
function is(name,got,want){
  const good=JSON.stringify(got)===JSON.stringify(want);
  if(good)pass++;else{fail++;console.log('FAIL '+name+'\n  got  '+JSON.stringify(got)+'\n  want '+JSON.stringify(want))}
}

(async()=>{
  const b=await chromium.launch({args:['--no-proxy-server','--allow-file-access-from-files']});
  const ctx=await b.newContext({viewport:{width:390,height:844}});
  const pg=await ctx.newPage();
  const errs=[];
  pg.on('pageerror',e=>errs.push(e.message));
  await pg.goto(URL,{waitUntil:'domcontentloaded'});
  await pg.waitForTimeout(300);

  const clips=[
    {name:'city sunset.mp4',kind:'video'},
    {name:'take#3 100%.mp4',kind:'video'},
    {name:'\u05e6\u05d9\u05dc\u05d5\u05dd.png',kind:'image'}
  ].map((c,i)=>({path:DIR+'/'+c.name,name:c.name,kind:c.kind,ext:c.name.split('.').pop(),
                 size:1000+i,time:1700000000000+i}));

  for(const c of clips){
    const r=await pg.evaluate(c=>draw(c).then(r=>({len:(r.data||'').length,
      head:(r.data||'').slice(0,23),dur:r.dur||0})),c);
    ok('a frame comes out of '+c.name, r.len>800, JSON.stringify(r));
    ok('and it is a jpeg', r.head.indexOf('data:image/jpeg;base64')===0, r.head);
    if(c.kind==='video')ok('with the clip length', r.dur>0.5, 'dur='+r.dur);
  }

  // a file that is not there fails cleanly rather than hanging or throwing
  const bad=await pg.evaluate(()=>draw({path:'/nope/missing.mp4',kind:'video',size:1,time:1})
    .then(r=>({data:r.data||''})));
  is('a missing clip yields nothing, quietly', bad.data, '');

  // the key changes when the file does, so a re-edited clip is not shown its old frame
  const keys=await pg.evaluate(()=>{
    const a={path:'D:/x/a.mp4',size:10,time:5};
    return {same:keyOf(a)===keyOf({path:'D:/x/a.mp4',size:10,time:5}),
            newTime:keyOf(a)!==keyOf({path:'D:/x/a.mp4',size:10,time:9}),
            newSize:keyOf(a)!==keyOf({path:'D:/x/a.mp4',size:11,time:5}),
            newPath:keyOf(a)!==keyOf({path:'D:/x/b.mp4',size:10,time:5})};
  });
  is('the same file keeps its key', keys.same, true);
  is('a newer file gets a new one', keys.newTime, true);
  is('a resized file gets a new one', keys.newSize, true);
  is('another file gets a new one', keys.newPath, true);

  // the progress bar counts the work and then gets out of the way
  const prog=await pg.evaluate(async clips=>{
    const seenPct=[];
    const real=paintProgress;
    window.__watch=setInterval(()=>{
      const s=document.querySelector('#prog span').textContent;
      const m=s.match(/(\d+)%/); if(m)seenPct.push(+m[1]);
    },40);
    for(const c of clips)enqueue(c,null,false);
    const shown=document.querySelector('#prog').classList.contains('o');
    await new Promise(r=>setTimeout(r,6000));
    clearInterval(window.__watch);
    return {shown:shown,hiddenAfter:!document.querySelector('#prog').classList.contains('o'),
            pcts:seenPct,done:DONE,total:TOTAL,queue:QUEUE.length,busy:BUSY};
  },clips);
  ok('the bar appears while there is work', prog.shown);
  ok('it shows a rising percentage', prog.pcts.length>0&&Math.max(...prog.pcts)>0,
     JSON.stringify(prog.pcts));
  ok('the queue empties', prog.queue===0&&prog.busy===0, JSON.stringify(prog));
  ok('and the bar goes away', prog.hiddenAfter, JSON.stringify(prog));

  ok('no page errors', errs.length===0, errs.join('\n'));
  await b.close();
  console.log((fail?'':'all ')+pass+' checks passed'+(fail?', '+fail+' FAILED':''));
  process.exit(fail?1:0);
})();
