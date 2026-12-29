'use strict';
// 署名、課金開始、外部アップロードを行わないWebView用の素材一式。
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dir=path.resolve(root,'../preview');
const stamp=new Date().toISOString().replace(/\D/g,'');
const out=path.join(dir,'abyss-mobile-'+stamp),web=path.join(out,'www');
execFileSync(process.execPath,['tools/integrity.cjs'],{cwd:root,stdio:'inherit'});
const read=f=>fs.readFileSync(path.join(root,f),'utf8').replace(/\r\n/g,'\n');
// WebViewには元のMP3に加え、デコードと同期位置の補正を済ませたモノラルPCMを同梱する。
function packEffects(){
  const cues=JSON.parse(read('audio/dungeon.json')),rate=32000;
  const args=['-v','error','-i',path.join(root,'audio/dungeon.mp3'),'-ac','1','-ar',String(rate),'-f','s16le','pipe:1'];
  const decode=exe=>execFileSync(exe,args,{maxBuffer:16*1024*1024});
  let bytes;
  try{bytes=decode(process.env.FFMPEG_PATH||'ffmpeg');}
  catch(e){
    if(e.code!=='ENOENT'||process.env.FFMPEG_PATH)throw e;
    const exe=execFileSync(process.platform==='win32'?'python':'python3',
      ['-c','import imageio_ffmpeg as f;print(f.get_ffmpeg_exe())'],{encoding:'utf8'}).trim();
    bytes=decode(exe);
  }
  const raw=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.length/2);
  let mark=0;
  for(let i=1;i<rate*.115;i++)if(Math.abs(raw[i])>Math.abs(raw[mark]))mark=i;
  const shift=mark-Math.round(rate*.031);
  assert(Math.abs(raw[mark])>1600 && Math.abs(shift)<rate*.065,'SE sync marker');
  const pcm=Buffer.alloc(raw.byteLength);
  for(const [name,[start,ms,count]] of Object.entries(cues)){
    for(let take=0;take<count;take++){
      const a=(start+take*(ms+80))*rate/1000,b=a+ms*rate/1000;
      assert(a+shift>=0 && b+shift<=raw.length && raw.subarray(a+shift,b+shift).some(v=>Math.abs(v)>4000),name);
      bytes.copy(pcm,2*a,2*(a+shift),2*(b+shift));
    }
  }
  return {pcm,meta:{rate,cues,samples:pcm.length/2}};
}
const effects=packEffects();
const page=read('index.html')
  .replace(/^<link .*href="https:\/\/fonts\..*$/gm,'')
  .replace(/const PREVIEW_GOLD = .*;/,'const PREVIEW_GOLD = false;')
  .replace(/window\.GAME_MIRROR = '[^']+';/,"window.GAME_MIRROR = ''; window.BUNDLED_SE = "+JSON.stringify(effects.meta)+";")
  .replace('if (attempt === 2 && integrity','if (window.GAME_MIRROR && attempt === 2 && integrity');
assert(page.includes('const PREVIEW_GOLD = false;')&&!page.includes('https://cdn.jsdelivr.net/'));
assert(!page.includes('fonts.googleapis.com'));
assert(read('js/autoskill.js').includes('const onSale = false;'),'販売を有効にしたビルドの出力は対象外です');
assert.equal(JSON.parse(read('manifest.webmanifest')).orientation,'portrait');
const assets=execFileSync('git',['ls-files','-z','art','audio','icons','voices'],{cwd:root,encoding:'utf8'}).split('\0')
  .filter(f=>/\.(webp|png|svg|wav|mp3|json)$/.test(f));
const scripts=[...page.matchAll(/\['(js\/[\w-]+\.js)\?v=/g)].map(m=>m[1]);
assert(scripts.includes('js/guild.js')&&scripts.includes('js/ui.js'));
assert(page.includes('window.BUNDLED_SE = '));
const files=['index.html','manifest.webmanifest','style.css','support.html',...scripts,...assets,'audio/dungeon.bin'];
for(const m of page.matchAll(/(?:href|src)="((?:art|icons)\/[^"?]+)/g))assert(assets.includes(m[1]),m[1]);
fs.mkdirSync(dir,{recursive:true});fs.mkdirSync(out);
const manifest={};
for(const file of files){
  const dest=path.join(web,file);
  const data=file==='index.html'?Buffer.from(page):file==='audio/dungeon.bin'?effects.pcm:fs.readFileSync(path.join(root,file));
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.writeFileSync(dest,data,{flag:'wx'});
  manifest[file]=createHash('sha256').update(data).digest('hex');
  assert.equal(manifest[file],createHash('sha256').update(fs.readFileSync(dest)).digest('hex'));
}
fs.writeFileSync(path.join(out,'sha256.json'),JSON.stringify(manifest,null,2));
fs.copyFileSync(path.join(root,'docs/mobile-prep.md'),path.join(out,'README.md'));
console.log(files.length+' files checked. Local WebView assets only. No release or signing.');
console.log(out);
