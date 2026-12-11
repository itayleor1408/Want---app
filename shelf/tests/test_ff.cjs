/* ffmpeg is what makes a frame for the clips the panel's own Chromium cannot decode - HEVC
 * off an iPhone, ProRes, MXF. The panel builds that command line and never sees it run, so
 * this takes the arguments straight out of index.html, runs them against a real HEVC .MOV,
 * and checks a JPEG comes out. It also checks the premise: that Chromium cannot do it.
 */
const {chromium}=require('/opt/node-tools/node_modules/playwright');
const cp=require('child_process'),fs=require('fs'),path=require('path');
const DIR='/tmp/claude-0/s/878815541351/scratchpad/media/B-roll 2026';
const OUT='/tmp/claude-0/s/878815541351/scratchpad/media/ffout';
const URL='file://'+path.resolve(__dirname,'../index.html');
const ROOT_CHK=path.resolve(__dirname,'../host/check.ps1');
let pass=0,fail=0;
const ok=(c,m)=>{c?pass++:(fail++,console.log('  FAIL '+m))};

(async()=>{
fs.rmSync(OUT,{recursive:true,force:true});fs.mkdirSync(OUT,{recursive:true});
const b=await chromium.launch({args:['--no-proxy-server','--allow-file-access-from-files']});
const ctx=await b.newContext({viewport:{width:390,height:844}});
const pg=await ctx.newPage();
pg.on('pageerror',e=>{fail++;console.log('  PAGEERROR '+e.message)});
// FF, CP and FS are lexical bindings, not window properties: the only way in is require()
await pg.addInitScript(out=>{
  Object.defineProperty(navigator,'platform',{get:()=>'Win32'});
  window.__spawns=[];
  const fakeFs={
    existsSync:p=>/ffmpeg-win|\.jpg$/.test(p),
    statSync:()=>({size:9999}),
    readdirSync:d=>/_internal\/imageio_ffmpeg\/binaries$/.test(d)?['ffmpeg-win-x86_64-v7.1.exe']:[],
    mkdirSync(){},writeFileSync(){}
  };
  const fakeCp={spawn(cmd,a){
    window.__spawns.push({cmd,a});
    const h={on(ev,f){if(ev==='close')setTimeout(()=>f(0),0)},stdout:{on(){}},stderr:{on(){}}};
    return h;
  }};
  window.require=m=>{
    if(m==='fs')return fakeFs;
    if(m==='child_process')return fakeCp;
    if(m==='path')return{};
    throw new Error('no '+m);
  };
  window.process={env:{APPDATA:'C:\\Users\\itay\\AppData\\Roaming',
                       LOCALAPPDATA:'C:\\Users\\itay\\AppData\\Local',
                       ProgramFiles:'C:\\Program Files'}};
  window.__out=out;
},OUT);
await pg.goto(URL,{waitUntil:'domcontentloaded'});
await pg.waitForTimeout(300);

const clip={path:DIR+'/IMG_8304 hevc.mov',name:'IMG_8304 hevc.mov',ext:'mov',
            kind:'video',size:28314,time:1700000000000};

// --- the premise: the panel itself cannot draw this, but does read its length
const r=await pg.evaluate(c=>draw(c).then(r=>({len:(r.data||'').length,dur:r.dur||0})),clip);
ok(r.len===0,'Chromium gives no frame for HEVC, which is why ffmpeg is needed (got '+r.len+')');
// The clip has an AAC track, like everything off an iPhone. Chromium can read that, so it
// reports a length for a file it cannot show a single frame of - which is exactly how the
// tiles came out: a duration, and nothing above it.
ok(r.dur>5&&r.dur<7,'but it does read the length, from the audio track: '+r.dur);

// --- where it looks for one, and the arguments it hands over
const found=await pg.evaluate(()=>ffFind().then(()=>({ff:FF,where:ffWhere()})));
ok(/TakeReview\/resources\/engine\/_internal\/imageio_ffmpeg\/binaries\/ffmpeg-win-x86_64-v7\.1\.exe$/.test(found.ff),
   'it picks up the ffmpeg TakeReview ships: '+found.ff);
ok(found.where.some(p=>/WinGet\/Links\/ffmpeg\.exe$/.test(p)),'and would take one installed with winget');
ok(found.where.some(p=>/^C:\/ffmpeg\/bin\/ffmpeg\.exe$/.test(p)),'and the usual unpacked one');

const args=await pg.evaluate(([c,out])=>{
  window.cacheDir=()=>out;
  META[keyOf(c)]=6;
  window.__spawns.length=0;
  return ffDraw(c).then(()=>window.__spawns[0]||null);
},[clip,OUT]);
ok(args&&/ffmpeg/.test(args.cmd),'it runs ffmpeg');
const a=(args&&args.a)||[];
ok(a.indexOf('-nostdin')>=0,'without waiting on a console that is not there');
ok(a.indexOf('-ss')>=0&&a[a.indexOf('-ss')+1]==='1.00','seeking a second in, before -i, so it does not decode up to it');
ok(a.indexOf('-ss')<a.indexOf('-i'),'and -ss really is before -i');
ok(a.indexOf('-frames:v')>=0&&a[a.indexOf('-frames:v')+1]==='1','taking one frame');
ok(a.some(x=>/scale='min\(320,iw\)':-2/.test(x)),'scaled to 320 at most, never up: '+a.join(' '));
ok(/\.jpg$/.test(a[a.length-1]),'and written as a jpeg');

// --- run exactly those arguments for real, with the local ffmpeg standing in
const real=a.map(x=>x.replace(/\\/g,'/'));
const res=cp.spawnSync('ffmpeg',real,{encoding:'utf8'});
const made=real[real.length-1];
ok(res.status===0,'the command runs clean: '+(res.stderr||'').trim().split('\n')[0]);
let size=0;try{size=fs.statSync(made).size}catch(e){}
ok(size>900,'a real frame lands on disk ('+size+' bytes)');
const head=size?fs.readFileSync(made).slice(0,3).toString('hex'):'';
ok(head==='ffd8ff','and it is a jpeg, not an empty file: '+head);
const dim=cp.spawnSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries',
  'stream=width,height','-of','csv=p=0',made],{encoding:'utf8'}).stdout.trim();
ok(/^320,/.test(dim),'at the size the panel asked for: '+dim);

// --- a clip shorter than the seek still gets its first frame
cp.spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i',
  'testsrc=size=320x180:rate=25:duration=0.2','-c:v','libx265','-tag:v','hvc1',
  '-pix_fmt','yuv420p','-y',OUT+'/tiny.mov']);
const late=cp.spawnSync('ffmpeg',['-nostdin','-loglevel','error','-y','-ss','5.00','-i',
  OUT+'/tiny.mov','-frames:v','1','-vf',"scale='min(320,iw)':-2",'-q:v','4',OUT+'/tiny.jpg'],
  {encoding:'utf8'});
let lateSize=0;try{lateSize=fs.statSync(OUT+'/tiny.jpg').size}catch(e){}
ok(lateSize===0||late.status!==0,'seeking past the end of a short clip writes nothing, so the retry matters');
const first=cp.spawnSync('ffmpeg',['-nostdin','-loglevel','error','-y','-i',
  OUT+'/tiny.mov','-frames:v','1','-vf',"scale='min(320,iw)':-2",'-q:v','4',OUT+'/tiny2.jpg'],
  {encoding:'utf8'});
let t2=0;try{t2=fs.statSync(OUT+'/tiny2.jpg').size}catch(e){}
ok(first.status===0&&t2>500,'and the retry without -ss does get one ('+t2+' bytes)');

// --- the checker looks in the same places the panel does
const chk=fs.readFileSync(ROOT_CHK,'utf8');
for(const where of ['TakeReview','WinGet','ffmpeg\\\\bin','imageio_ffmpeg'])
  ok(chk.includes(where),'Check Shelf.bat looks where the panel looks: '+where);
ok(/No ffmpeg\./.test(chk),'and says plainly when there is none');

await b.close();
console.log(fail?fail+' of '+(pass+fail)+' checks FAILED':'all '+pass+' checks passed');
process.exit(fail?1:0);
})();
