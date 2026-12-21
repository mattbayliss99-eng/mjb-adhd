import { readFileSync as read, existsSync as exists } from 'node:fs';
import { strict as assert } from 'node:assert';
import { Script } from 'node:vm';
import { renderWebManifest } from './grok-pwa-shared.mjs';
const html = path => read('public/'+path+'/index.html','utf8');
const home = html('research');
const reddit = 'https://www.reddit.com/user/MJB-ADHD/';
assert.ok(read('src/config/links.ts','utf8').includes(reddit));
const manifest = JSON.parse(renderWebManifest('mjb-adhd.org.uk'));
assert.equal(manifest.name, 'MJB ADHD');
for (const icon of manifest.icons) assert.ok(exists('public'+icon.src), icon.src);
for (const path of ['media/mjb-emblem.jpg','assets/og-share.jpg','favicon.svg','assets/apple-touch-icon.png','research/nav.css','og.jpg']) assert.ok(exists('public/'+path), path);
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
console.log('MJB public assets, links and data checks passed.');
