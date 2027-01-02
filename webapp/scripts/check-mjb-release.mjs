import { readFileSync as read, existsSync as exists } from 'node:fs';
import { strict as assert } from 'node:assert';
import { Script } from 'node:vm';
import { renderWebManifest } from './grok-pwa-shared.mjs';
const html = path => read('public/'+path+'/index.html','utf8');
const home = html('research');
// Verify guide entry points and the six rendered menu assets before building.
for (const dir of ['research','research/functions','brain','trace','visual-guide','visual-memory','medihacker','console','creators']) {
  assert.equal(html(dir).split('src="/mjb-ui/nav.js"').length - 1, 1, dir);
  assert.ok(html(dir).includes('href="/research/frame.css"'), dir);
}
for (const path of ['research/frame.css','guide-previews/helix.svg','companion/cat.js']) {
  assert.ok(exists('public/'+path),path);
}
for(let n=1;n<=6;n++){
  const path='/guide-previews/0'+n+'.webp';
  const img=read('public'+path);
  assert.ok(home.includes('src="'+path+'"'), path);
  assert.equal(img.toString('ascii',8,12),'WEBP',path);
}
const reddit = 'https://www.reddit.com/user/MJB-ADHD/';
assert.ok(read('src/config/links.ts','utf8').includes(reddit));
const manifest = JSON.parse(renderWebManifest('mjb-adhd.org.uk'));
assert.equal(manifest.name, 'MJB ADHD');
for (const icon of manifest.icons) assert.ok(exists('public'+icon.src), icon.src);
for (const path of ['media/mjb-emblem.jpg','assets/og-share.jpg','favicon.svg','assets/apple-touch-icon.png','research/nav.css','og.jpg']) assert.ok(exists('public/'+path), path);
assert.deepEqual(manifest,JSON.parse(read('public/site.webmanifest','utf8')));
for(const dir of ['research','research/functions','brain','trace','visual-memory','visual-guide','medihacker','console','creators','accountability/audit','reader-shell']){
  const head = html(dir).split(/<\/head>|<body|<style/)[0];
  assert.equal(head.split('rel="manifest"').length-1,1,dir);
  assert.equal(head.split('rel="apple-touch-icon"').length-1,1,dir);
  assert.equal(head.split('rel="icon"').length-1,4,dir);
  assert.ok(head.includes('href="/site.webmanifest"') && head.includes('href="/apple-touch-icon.png"'),dir);
}
const routes = ['research','brain','trace','visual-memory','visual-guide'];
for (const route of routes) {
  const page = html(route);
  assert.ok(page.includes(reddit) && page.includes('/media/mjb-emblem.jpg'), route);
  assert.doesNotMatch(page,/workbook-kit|\/editorial\/|tellmeGen|MY Genetics|\brs\d{4,}\b|private review copy/i);
  for (const [,code] of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Script(code, {filename:route});
  for (const [,url] of page.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https?:|data:|#|\/)/.test(url)) continue;
    assert.ok(exists('public/'+route+'/'+url),url);
  }
}
assert.ok(!exists('public/editorial') && !exists('public/workbook') && !exists('public/Open-MJB.html'));
const atlas=html('brain'), trace=html('trace');
for (const [group,n] of [['brain',22],['mechanisms',18],['trace',17]]) {
  const ids=[...home.matchAll(new RegExp('href="/(?:brain|trace)/#/'+group+'/([a-z0-9-]+)"','g'))].map(m=>m[1]);
  assert.equal(new Set(ids).size,n);
  for (const id of ids) assert.ok((group==='trace'?trace:atlas).includes('"'+id+'"'),id);
}
for (const file of ['catalog','bodies/RT-science-genetics-gen-10','articles','search-text','search-index']) {
  const source=read('content/imported/'+file+'.json','utf8');
  JSON.parse(source);
  assert.ok(source.includes('95% CI 73–86%') && !source.includes('81% figure is a pooled estimate'));
}


assert.ok(!exists('public/reader-shell/mjb-grok-reader-shell.zip'),'Prototype archive is public');
const clips=read('content/imported/bodies/RT-accountability.json','utf8');
for(const id of ['why-clips','july-2026','written-record']) assert.ok(clips.includes('"id": "'+id+'"'),id);
assert.ok(!clips.includes('Cardiology clearance dated 19 June'));
assert.equal(JSON.parse(clips).body.c.filter(node=>node.t==='video').length,3);

assert.ok(!exists('public/medihacker/data/open-in-medihacker.json'),'Held social index is public');
console.log('MJB public assets, links and data checks passed.');
