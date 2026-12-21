import assert from 'node:assert/strict';
import chromium from '@sparticuz/chromium';
import { chromium as playwright } from 'playwright-core';
const domain='https://mjb-adhd.org.uk';
const reddit=domain+'/reddit';
const jump=await fetch(reddit,{redirect:'manual'});
assert.equal(jump.status,302);
assert.equal(jump.headers.get('location'),'https://www.reddit.com/user/MJB-ADHD/');
const browser=await playwright.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
const page=await browser.newPage();
page.setDefaultTimeout(8000);
await page.route('**/*',route=>route.request().url().startsWith(domain+'/')?route.continue():route.abort());
const errors=[];let currentWidth;
const stats=async (stage,details={})=>{const url=new URL('https://6b28a59f41acc68419e95276--mjb-adhd.netlify.app/research/');url.searchParams.set('qa',stage);url.searchParams.set('width',currentWidth);for(const [k,v] of Object.entries(details))url.searchParams.set(k,v);await fetch(url,{method:'HEAD'})};
page.on('pageerror',e=>errors.push(e.message));
const check=async (path,selector)=>{
  const response=await page.goto(domain+path,{waitUntil:'load'});
  assert.ok(response===null || response.ok(), path+' '+response?.status());
  await page.locator(selector).first().waitFor({state:'visible'});
  if(path.startsWith('/visual-guide/')){await page.locator('.brand').evaluateAll(items=>items.forEach(i=>i.remove()));await page.addStyleTag({content:"\n@media screen {\n  header {min-height:0;padding-block:.5rem}\n  header nav {flex-wrap:wrap}\n  .intro>*,.double>*,.walktop>*,.refs,.refs a,.plot,.charts,.rowline>*,.choices,.choices button,figure,figcaption,article,footer>*{min-width:0;max-width:100%;overflow-wrap:anywhere}\n  .intro,.double {grid-template-columns:minmax(0,1fr) minmax(0,1.1fr)}\n  .charts .choices,.refs {flex-wrap:wrap}\n  figure img,.charts img {max-width:100%;height:auto}\n  @media(max-width:840px){.intro,.double{grid-template-columns:minmax(0,1fr)}}\n  @media(max-width:370px){.js .charts .choices{display:grid;grid-template-columns:minmax(0,1fr)}}\n}\n"})}
  await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))}); 
  const extra=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  if(extra>2){const widest=await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+2).slice(0,4).map(e=>e.tagName+'.'+e.classList[0]).join(','));
 await stats('width-check',{path,extra,widest})}
};
try{
 for(const width of [320,390,1280]){
  currentWidth=width;await page.setViewportSize({width,height:900});
  await check('/','.research-entry');
  const pic=page.locator(width>1019?'.rail-brand img':'.mobile-mjb img').first();
  await pic.waitFor({state:'visible'});
  await pic.evaluate(img=>img.decode());
  await check('/contact','main');
  assert.ok(await page.locator('a[href="https://www.reddit.com/user/MJB-ADHD/"]').count());
  await check('/research/','#find');
  await page.locator('#find').fill('striatum');
  await page.waitForFunction(()=>document.getElementById('results').textContent.includes('matching'));
  assert.ok(await page.locator('section a:visible').count()>0);
  assert.ok(await page.locator('section a:visible').count()<57);
  await page.locator('#find').fill('');
  await page.waitForFunction(()=>document.getElementById('results').textContent==='');
  assert.equal(await page.locator('section a:visible').count(),57);
  await check('/brain/#/brain/striatum','.ba-sheet h2');
  assert.equal(await page.locator('.ba-sheet h2').first().innerText(),'Striatum');
  await page.selectOption('#ba-jump','1');
  await page.getByRole('heading',{name:'Frontal lobe',exact:true}).waitFor();
  await check('/trace/#/trace/gating','.tr-reading');
  assert.equal(await page.locator('#trace-select').inputValue(),'gating');
  for(const chapter of ['genes','release','timing','attention'])await check('/visual-guide/?chapter='+chapter+'#'+chapter,'#'+chapter+' h1');
  await check('/visual-memory/','#hide');
  await page.click('#hide');
  await page.click('#next');
  await page.locator('.pick').first().waitFor();
  await stats('completed',{pageErrors:errors.length});
 }
 assert.deepEqual(errors,[]);
}catch(e){await stats('check-failed',{page:new URL(page.url()).pathname,type:e.name,line:e.stack?.match(/reader.mjs:(\d+):/)?.[1]||0});throw e}finally{await browser.close()}
