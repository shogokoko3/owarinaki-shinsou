'use strict';
// index.html の整合性ハッシュを配信物（改行LF）と照合する。
//   node tools/integrity.cjs           照合のみ。ずれがあれば終了コード1
//   node tools/integrity.cjs --write   ハッシュを書き直す（?v= は変更したファイルだけ手で上げる）
// 予備の配信元（GAME_MIRROR）の固定コミットと内容が違うファイルは警告として一覧にする。
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '..'), page = path.join(root, 'index.html');
const write = process.argv.includes('--write');
let html = fs.readFileSync(page, 'utf8');
// Windowsの作業ツリー（CRLF）で計算しても、GitHub Pagesが配信するLFの内容と一致させる。
const digest = data => 'sha256-' + crypto.createHash('sha256').update(String(data).replace(/\r\n/g, '\n')).digest('base64');
const entry = /'((?:js\/[\w-]+\.js|style\.css)\?v=[\w-]+)': '(sha256-[A-Za-z0-9+/=]+)'/g;
const listed = new Map([...html.matchAll(entry)].map(m => [m[1], m[2]]));
const loaded = [...html.matchAll(/\['(js\/[\w-]+\.js\?v=[\w-]+)'/g)].map(m => m[1]);
loaded.push(html.match(/href="(style\.css\?v=[\w-]+)" id="gameStyle"/)[1]);
const mirror = html.match(/owarinaki-shinsou@([0-9a-f]{40})\//)?.[1];
const problems = [], stale = [];
for (const url of loaded) if (!listed.has(url)) problems.push('ハッシュ未登録（版の更新漏れ）: ' + url);
for (const [url, hash] of listed) {
  if (!loaded.includes(url)) problems.push('読み込み一覧にない版: ' + url);
  const file = url.split('?')[0], now = digest(fs.readFileSync(path.join(root, file), 'utf8'));
  if (now !== hash) {
    if (write) html = html.replace(`'${url}': '${hash}'`, `'${url}': '${now}'`);
    else problems.push('ハッシュ不一致: ' + url);
  }
  if (mirror) {
    try {
      const pinned = execFileSync('git', ['show', mirror + ':' + file], { cwd: root, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
      if (digest(pinned.toString('utf8')) !== now) stale.push(file);
    } catch (_) { /* 浅いクローンなどで固定コミットを読めない場合は照合しない */ }
  }
}
if (write) fs.writeFileSync(page, html);
if (stale.length) {
  console.warn(`予備の配信元 @${mirror.slice(0, 7)} と内容が違うファイル ${stale.length} 件（公開元が空応答のとき読み込めません）:\n  ` + stale.join(' '));
  console.warn('  対処: このコミットをpushしたあと、GAME_MIRROR のコミットIDだけを更新するコミットを続けてください。');
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`${write ? '更新' : 'OK'}: ${listed.size} ファイルのハッシュ`);
