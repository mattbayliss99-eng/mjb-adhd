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
const errors=[];let size; const report=[];
page.on('pageerror',e=>errors.push(e.message));
const check=async (path,selector)=>{
  const response=await page.goto(domain+path,{waitUntil:'load'});
  assert.ok(response.ok(), path+' '+response.status());
  await page.locator(selector).first().waitFor({state:'visible'});
  const extra=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  if(extra>2) report.push(size+' '+path+' overflow '+extra+'px '+await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+2).slice(0,3).map(e=>e.tagName+'.'+e.className).join(',')));
};
try{
 for(const width of [320,390,1280]){
  size=width;await page.setViewportSize({width,height:900});
  await check('/','.research-entry');
  const pic=page.locator(width>1019?'.rail-brand img':'.mobile-mjb img').first();
  await pic.waitFor({state:'visible'});
  await pic.evaluate(img=>img.decode());
  await check('/contact','main');
  assert.ok(await page.locator('a[href="https://www.reddit.com/user/MJB-ADHD/"]').count());
  await check('/research/','#find');
  await page.fill('#find','striatum');
  report.push(size+' filtered '+await page.locator('section a:visible').count());
  await page.fill('#find','');
  report.push(size+' cleared '+await page.locator('section a:visible').count());
  await check('/brain/#/brain/striatum','.ba-sheet h2');
  assert.equal(await page.locator('.ba-sheet h2').first().innerText(),'Striatum');
  await page.selectOption('#ba-jump','1');
  await page.getByRole('heading',{name:'Frontal lobe',exact:true}).waitFor();
  await check('/trace/#/trace/gating','.tr-reading');
  assert.equal(await page.locator('#trace-select').inputValue(),'gating');
  await check('/visual-guide/#timing','#timing h1');
  await check('/visual-memory/','#hide');
  await page.click('#hide');
  await page.click('#next');
  await page.locator('.pick').first().waitFor();
  report.push('Completed '+width);
 }
 assert.deepEqual(errors,[]);
}catch(e){report.push('Stopped on '+size+' '+page.url().split('/').slice(3).join('/')+' '+e.message.slice(0,165))}finally{await browser.close();const fs=await import('node:fs');fs.writeFileSync('qa-summary.txt',report.concat(errors.slice(0,3)).join(' | ').slice(0,1200))}
