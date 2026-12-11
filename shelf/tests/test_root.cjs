/* Where the panel thinks it is installed. CEP's own call answers with a percent-encoded
 * file:// URI, not a path; CSInterface.js strips that and this panel does not carry it. Handed
 * on as it comes, every file the panel owns is a file it cannot find - and the symptom is never
 * "bad path", it is "the sorter is not installed" about a sorter that plainly is.
 */
const {chromium}=require('/opt/node-tools/node_modules/playwright');
const path=require('path');
const URL='file://'+path.resolve(__dirname,'../index.html');
let pass=0,fail=0;
const ok=(c,m)=>{c?pass++:(fail++,console.log('  FAIL '+m))};

const CASES=[
  ['file:///C:/Users/Admin/AppData/Roaming/Adobe/CEP/extensions/com.itayleor.shelf',
   'C:/Users/Admin/AppData/Roaming/Adobe/CEP/extensions/com.itayleor.shelf',
   'what After Effects on Windows actually returns'],
  ['file:///C:/Users/Admin/AppData/Roaming/Adobe/CEP/extensions/com.itayleor.shelf/',
   'C:/Users/Admin/AppData/Roaming/Adobe/CEP/extensions/com.itayleor.shelf',
   'with a trailing slash'],
  ['file:///C:/Users/%D7%90%D7%99%D7%AA%D7%99/AppData/shelf',
   'C:/Users/איתי/AppData/shelf',
   'a Hebrew user name, which arrives percent-encoded'],
  ['file:///C:/Users/My%20Name/shelf','C:/Users/My Name/shelf','a space in the path'],
  ['C:\\Users\\Admin\\shelf','C:/Users/Admin/shelf','a plain Windows path, if a host gives one'],
  ['file:///Users/itay/Library/Application Support/Adobe/CEP/extensions/shelf',
   '/Users/itay/Library/Application Support/Adobe/CEP/extensions/shelf',
   'and a Mac path keeps its leading slash'],
];

(async()=>{
const b=await chromium.launch({args:['--no-proxy-server']});
for(const [raw,want,what] of CASES){
  const ctx=await b.newContext({viewport:{width:390,height:844}});
  const pg=await ctx.newPage();
  pg.on('pageerror',e=>{fail++;console.log('  PAGEERROR '+e.message)});
  await pg.addInitScript(r=>{
    window.__adobe_cep__={evalScript:(s,cb)=>cb('{"ok":true,"host":"AEFT"}'),
      getHostEnvironment:()=>'{"appName":"AEFT"}',getSystemPath:()=>r};
  },raw);
  await pg.goto(URL,{waitUntil:'domcontentloaded'});
  await pg.waitForTimeout(250);
  const got=await pg.evaluate(()=>ROOT);
  ok(got===want,what+'\n    got  '+got+'\n    want '+want);
  await ctx.close();
}

// and the places that path is handed on to
const ctx=await b.newContext({viewport:{width:390,height:844}});
const pg=await ctx.newPage();
pg.on('pageerror',e=>{fail++;console.log('  PAGEERROR '+e.message)});
await pg.addInitScript(()=>{
  Object.defineProperty(navigator,'platform',{get:()=>'Win32'});
  window.__spawns=[];window.__asked=[];
  const fs={mkdirSync(){},writeFileSync(){},readdirSync:()=>[],
    statSync(){throw new Error('no')},
    existsSync(p){window.__asked.push(p);return /sort\.py$/.test(p)},
    readFileSync(){throw new Error('no')}};
  const cp={spawn(cmd,a){window.__spawns.push({cmd,a});
    return {stdout:{on(){}},stderr:{on(){}},on(){}}}};
  window.require=m=>{if(m==='fs')return fs;if(m==='child_process')return cp;
                     if(m==='path')return{};throw new Error('no '+m)};
  window.process={env:{APPDATA:'C:\\Users\\Admin\\AppData\\Roaming'}};
  window.__adobe_cep__={evalScript:(s,cb)=>cb('{"ok":true,"host":"AEFT"}'),
    getHostEnvironment:()=>'{"appName":"AEFT"}',
    getSystemPath:()=>'file:///C:/Users/Admin/AppData/Roaming/Adobe/CEP/extensions/com.itayleor.shelf'};
},null);
await pg.goto(URL,{waitUntil:'domcontentloaded'});
await pg.waitForTimeout(350);

const r=await pg.evaluate(()=>{
  DEMO=false;LOADING=false;
  LIB=[{path:'D:/b/one.mov',name:'one.mov',ext:'mov',kind:'video',size:1,time:1}];
  paint();
  window.__asked.length=0;window.__spawns.length=0;
  sortRun();
  return {asked:window.__asked.slice(),spawns:window.__spawns.slice(),why:SORTWHY};
});
ok(r.asked.some(p=>p==='C:/Users/Admin/AppData/Roaming/Adobe/CEP/extensions/com.itayleor.shelf/sorter/sort.py'),
   'it looks for the sorter where the sorter is: '+JSON.stringify(r.asked));
ok(!/does not carry|לא כוללת/.test(r.why||''),
   'so an installed sorter is not reported missing: '+(r.why||'(nothing)'));
ok(r.spawns.length>0,'and it gets as far as starting a python');
const a=(r.spawns[0]||{}).a||[];
ok(a.some(x=>/^C:\\Users\\Admin\\.*sort\.py$/.test(x)),
   'handing python a real Windows path: '+a.join(' '));
ok(!a.some(x=>/file:/.test(x)),'with no file: left in it');

// the Windows thumbnail route takes the same path
const th=await pg.evaluate(()=>{
  window.__spawns.length=0;
  SHELLQ=[{c:{path:'D:/b/x.MOV',name:'x.MOV',ext:'mov',kind:'video',size:1,time:1},box:null}];
  SHELLBUSY=false;NOSHELL=false;TOTAL=1;
  shellRun();
  return (window.__spawns[0]||{}).a||[];
});
ok(th.some(x=>/^C:\\Users\\Admin\\.*thumbs\.ps1$/.test(x)),
   'and PowerShell is pointed at a real path too: '+th.join(' '));
ok(!th.some(x=>/file:/.test(x)),'not at a file: URI it would never open');

await b.close();
console.log(fail?fail+' of '+(pass+fail)+' checks FAILED':'all '+pass+' checks passed');
process.exit(fail?1:0);
})();
