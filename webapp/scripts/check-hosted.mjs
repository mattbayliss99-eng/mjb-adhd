// Pass a Netlify permalink or the public site origin to test the hosted reader.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const origin = new URL(process.argv[2]);
assert.match(origin.origin,/^https:\/\/(?:[a-z0-9-]+--mjb-adhd\.netlify\.app|mjb-adhd\.org\.uk)$/);
const reddit = 'https://www.reddit.com/user/MJB-ADHD/';
const pages = [
  ['/', '/research/', '/media/mjb-emblem.jpg', reddit], ['/contact', reddit],
  ['/research/', 'Search all 57 topics', '/trace/', reddit],
  ['/brain/', 'MECHANISMS_LIST', 'Striatum', reddit],
  ['/trace/', 'From amino acids to a dopamine signal', reddit],
  ['/visual-memory/', 'Remembering without a picture', reddit],
  ['/visual-guide/', 'neighbourhood.svg', reddit],
  ['/__grok/manifest.webmanifest','MJB ADHD','512x512'],
  ['/science/genetics/gen-10/', '95% CI', 'country-specific estimates'],
  ['/forms/contact.html', '<form'],
];
const sha = data => createHash('sha256').update(data).digest('hex');
async function verify([path,...markers]) {
  const res=await fetch(new URL(path,origin),{signal:AbortSignal.timeout(25000),headers:{accept:markers.length?'text/html,*/*':'*/*'}});
  assert.equal(res.status,200,path);
  if(markers.length) {
    const html=await res.text();
    for(const key of markers) assert.ok(html.includes(key),path+' missing '+key);
  } else {
    assert.equal(sha(new Uint8Array(await res.arrayBuffer())),sha(readFileSync('public'+path)),path);
  }
  console.log(path+' OK');
}
const assets=['/favicon.ico','/media/mjb-emblem.jpg','/assets/share-mark.jpg','/assets/icon-512.jpg','/assets/og-share.jpg','/og.jpg','/visual-guide/neighbourhood.svg'].map(path=>[path]);
for (const list of [pages,assets]) for(let i=0;i<list.length;i+=4) await Promise.all(list.slice(i,i+4).map(verify));
