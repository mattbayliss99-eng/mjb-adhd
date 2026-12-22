// Pass a Netlify permalink or the public site origin to test the hosted reader.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const origin = new URL(process.argv[2]);
assert.match(origin.origin,/^https:\/\/(?:[a-z0-9-]+--mjb-adhd\.netlify\.app|mjb-adhd\.org\.uk)$/);
const reddit = 'https://www.reddit.com/user/MJB-ADHD/';
const pages = [
  ['/accountability/', 'july-2026', 'Why I am sharing these recordings', 'Approximately April 2025'],
  ['/proposals', 'Working proposals'],
  ['/', '/research/', '/media/mjb-emblem.jpg', reddit], ['/contact', reddit],
  ['/research/', 'Search 111 entries', '/trace/', reddit],
  ['/brain/', 'MECHANISMS_LIST', 'Striatum', reddit],
  ['/trace/', 'From amino acids to a dopamine signal', reddit],
  ['/visual-memory/', 'Remembering without a picture', reddit],
  ['/visual-guide/', 'neighbourhood.svg', reddit],
  ['/site.webmanifest','MJB ADHD','/favicon-512x512.png'],
  ['/console/', '/site.webmanifest', 'Brain console'],
  ['/accountability/audit/', 'p15-action','Standard 17.3'],
  ['/__grok/manifest.webmanifest','MJB ADHD','512x512'],
  ['/science/genetics/gen-10/', '95% CI', 'country-specific estimates'],
  ['/forms/contact.html', '<form'],
];
const sha = data => createHash('sha256').update(data).digest('hex');
async function verify([path,...markers]) {
  const res=await fetch(new URL(path,origin),{signal:AbortSignal.timeout(25000),headers:{accept:markers.length?'text/html,*/*':'*/*'}});
  assert.equal(res.status,200,path);
  if (path.endsWith('.webmanifest')) assert.equal(res.headers.get('content-type')?.split(';')[0].trim(),'application/manifest+json',path);
  if (path.endsWith('.mp3')) assert.equal(res.headers.get('content-type')?.split(';')[0].trim(),'audio/mpeg',path);
  if(markers.length) {
    const html=await res.text();
    if(path==='/') assert.ok(!html.includes('grok-app-builder/extensions.js'),'Builder script is still present');
    for(const key of markers) assert.ok(html.includes(key),path+' missing '+key);
  } else {
    assert.equal(sha(new Uint8Array(await res.arrayBuffer())),sha(readFileSync('public'+path)),path);
  }
  console.log(path+' OK');
}
const assets=["/console/audio/overview_console_intro.mp3","/console/audio/sfx_book_open.mp3","/console/audio/sfx_engine_hud.mp3","/console/audio/sfx_mode_shift.mp3","/console/audio/sfx_os_boot.mp3","/console/audio/sfx_plug_restore.mp3","/console/audio/sfx_pull_apart.mp3","/console/audio/sfx_region_select.mp3","/console/audio/sfx_unplug_arc.mp3",'/favicon.ico','/media/mjb-emblem.jpg','/assets/share-mark.jpg','/favicon-48x48.png','/favicon-96x96.png','/favicon-192x192.png','/favicon-512x512.png','/apple-touch-icon.png','/favicon.svg','/assets/og-share.jpg','/og.jpg','/visual-guide/neighbourhood.svg'].map(path=>[path]);
for (const list of [pages,assets]) for(let i=0;i<list.length;i+=4) await Promise.all(list.slice(i,i+4).map(verify));
