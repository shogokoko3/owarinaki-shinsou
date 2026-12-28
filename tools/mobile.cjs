'use strict';
// 署名、課金開始、外部アップロードを行わないWebView用の素材一式。
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dir=path.resolve(root,'../preview');
const stamp=new Date().toISOString().replace(/\D/g,'');
const out=path.join(dir,'abyss-mobile-'+stamp),web=path.join(out,'www');
execFileSync(process.execPath,['tools/integrity.cjs'],{cwd:root,stdio:'inherit'});
const read=f=>fs.readFileSync(path.join(root,f),'utf8').replace(/\r\n/g,'\n');
const page=read('index.html')
  .replace(/^<link .*href="https:\/\/fonts\..*$/gm,'')
  .replace(/const PREVIEW_GOLD = .*;/,'const PREVIEW_GOLD = false;')
  .replace(/window\.GAME_MIRROR = '[^']+';/,"window.GAME_MIRROR = '';")
  .replace('if (attempt === 2 && integrity','if (window.GAME_MIRROR && attempt === 2 && integrity');
assert(page.includes('const PREVIEW_GOLD = false;')&&!page.includes('https://cdn.jsdelivr.net/'));
assert(!page.includes('fonts.googleapis.com'));
assert(read('js/autoskill.js').includes('const onSale = false;'),'販売を有効にしたビルドの出力は対象外です');
assert.equal(JSON.parse(read('manifest.webmanifest')).orientation,'portrait');
const assets=execFileSync('git',['ls-files','-z','art','audio','icons','voices'],{cwd:root,encoding:'utf8'}).split('\0')
  .filter(f=>/\.(webp|png|svg|wav|mp3|json)$/.test(f));
const scripts=[...page.matchAll(/\['(js\/[\w-]+\.js)\?v=/g)].map(m=>m[1]);
assert(scripts.includes('js/guild.js')&&scripts.includes('js/ui.js'));
const files=['index.html','manifest.webmanifest','style.css','support.html',...scripts,...assets];
for(const m of page.matchAll(/(?:href|src)="((?:art|icons)\/[^"?]+)/g))assert(assets.includes(m[1]),m[1]);
fs.mkdirSync(dir,{recursive:true});fs.mkdirSync(out);
const manifest={};
for(const file of files){
  const dest=path.join(web,file);
  const data=file==='index.html'?Buffer.from(page):fs.readFileSync(path.join(root,file));
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.writeFileSync(dest,data,{flag:'wx'});
  manifest[file]=createHash('sha256').update(data).digest('hex');
  assert.equal(manifest[file],createHash('sha256').update(fs.readFileSync(dest)).digest('hex'));
}
fs.writeFileSync(path.join(out,'sha256.json'),JSON.stringify(manifest,null,2));
fs.copyFileSync(path.join(root,'docs/mobile-prep.md'),path.join(out,'README.md'));
console.log(files.length+' files checked. Local WebView assets only. No release or signing.');
console.log(out);
