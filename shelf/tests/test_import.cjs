/* The other panel's store is whatever its author chose, so the parser is tested against the
   shapes a panel like that actually uses, not against one we invented and then matched. */
const fs=require('fs');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const src=html.match(/<script>([\s\S]*)<\/script>/)[1];

// take just the parser out of the panel, with no DOM around it
const from=src.indexOf('const MEDIA='), to=src.indexOf('function importGroups(');
if(from<0||to<0||to<from)throw new Error('the parser moved: fix this test');
const parseGroups=new Function(src.slice(from,to)+';return parseGroups')();

let pass=0,fail=0;
function is(name,got,want2){
  const ok=JSON.stringify(got)===JSON.stringify(want2);
  if(ok)pass++;else{fail++;console.log('FAIL '+name+'\n  got  '+JSON.stringify(got)+'\n  want '+JSON.stringify(want2))}
}
const names=g=>g.map(x=>x.name).sort();
const count=g=>g.reduce((n,x)=>n+x.paths.length,0);

// 1. a list of named groups, each holding its clips
is('named groups', names(parseGroups(JSON.stringify([
  {name:'Openers',clips:['D:\\Footage\\a.mp4','D:\\Footage\\b.mov']},
  {name:'City',clips:['D:\\Footage\\c.mp4']}]))), ['City','Openers']);

// 2. an object keyed by the group name
is('keyed by name', names(parseGroups(JSON.stringify({
  collections:{'Night b-roll':['C:/x/n1.mp4'],'Day b-roll':['C:/x/d1.mov','C:/x/d2.mov']}}))),
  ['Day b-roll','Night b-roll']);

// 3. clips as objects, not bare strings, with the path under a different key
is('clip objects', count(parseGroups(JSON.stringify([
  {title:'Drone',assets:[{file:'E:/dr/1.mp4',dur:4},{file:'E:/dr/2.mp4',dur:9}]}]))), 2);

// 4. the whole thing wrapped in versioned state, the way a panel saves
const wrapped={version:3,user:'x',library:{bins:[
  {label:'Interviews',media:[{src:'F:/i/a.mxf'},{src:'F:/i/b.mxf'}]},
  {label:'Cutaways',media:[{src:'F:/c/a.mov'}]}]}};
is('wrapped state', names(parseGroups(JSON.stringify(wrapped))), ['Cutaways','Interviews']);

// 5. not JSON at all: a leveldb-ish blob with JSON buried in it
const blob='\u0001\u0000meta\u0000'+JSON.stringify([{name:'Openers',paths:['G:/o/1.mp4']}])+
           '\u0000\u0003junk\u0000'+JSON.stringify([{name:'Textures',paths:['G:/t/1.png','G:/t/2.png']}]);
is('buried json', names(parseGroups(blob)), ['Openers','Textures']);

// 6. same group twice merges instead of duplicating
is('merge same name', parseGroups(JSON.stringify([
  {name:'Openers',paths:['D:/a.mp4']},{name:'openers',paths:['D:/b.mp4','D:/a.mp4']}]))[0].paths,
  ['D:/a.mp4','D:/b.mp4']);

// 7. backslashes become one shape, so a path matches whatever added it
is('one path shape', parseGroups(JSON.stringify([{name:'G',paths:['D:\\F\\a.mp4']}]))[0].paths,
  ['D:/F/a.mp4']);

// 8. a store with no organisation in it says so, instead of inventing one
is('nothing to find', parseGroups(JSON.stringify({theme:'dark',lastTab:2,zoom:1.5})), []);
is('not a store at all', parseGroups('<html><body>hello</body></html>'), []);

// 9. a group with a name but no media is not a group
is('no media no group', parseGroups(JSON.stringify([{name:'Empty',paths:[]},{name:'Real',paths:['D:/a.mov']}]))
  .map(g=>g.name), ['Real']);

// 10. file: URLs are unwrapped
is('file urls', parseGroups(JSON.stringify([{name:'G',paths:['file:///D:/a.mp4']}]))[0].paths, ['D:/a.mp4']);

// 11. a bare name with no separator is not a path
is('needs a folder', parseGroups(JSON.stringify([{name:'G',paths:['a.mp4']}])), []);

// ---- the path a host actually receives ----
const uriPath=new Function('return '+src.slice(src.indexOf('function uriPath'),src.indexOf('let ROOT=')))();
is('plain path untouched', uriPath('D:/Footage/a.mp4'), 'D:/Footage/a.mp4');
is('spaces survive', uriPath('D:/My Footage/a b.mp4'), 'D:/My%20Footage/a%20b.mp4');
is('percent is escaped, not read as one', uriPath('D:/F/100%25.mp4'), 'D:/F/100%2525.mp4');
is('hash is escaped', uriPath('D:/F/take#3.mov'), 'D:/F/take%233.mov');
is('hebrew is escaped', uriPath('D:/F/\u05e6\u05d9\u05dc\u05d5\u05dd.mp4'),
   'D:/F/%D7%A6%D7%99%D7%9C%D7%95%D7%9D.mp4');
is('backslashes stay separators', uriPath('D:\\My F\\a.mp4'), 'D:\\My%20F\\a.mp4');
// and decoding it the way File() does must give the original back
for(const p of ['D:/Footage/a.mp4','D:/My Footage/a b.mp4','D:/F/100%.mp4','D:/F/take#3.mov',
                'D:/F/\u05e6\u05d9\u05dc\u05d5\u05dd.mp4','D:\\My F\\a.mp4'])
  is('round trip '+p, decodeURIComponent(uriPath(p)), p);

console.log((fail?'':'all ')+pass+' checks passed'+(fail?', '+fail+' FAILED':''));
process.exit(fail?1:0);
