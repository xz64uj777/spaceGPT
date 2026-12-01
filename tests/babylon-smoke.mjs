import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:900,height:450}})
 page.on('pageerror',error=>console.error(error))
 page.on('console',msg=>{if(['error','warning'].includes(msg.type()))console.error(msg.text())})
 page.on('requestfailed',r=>console.error('Request failed:',r.url(),r.failure()?.errorText))
 page.on('response',r=>{if(r.status()>=400)console.error('HTTP',r.status(),r.url())})
 await page.goto('http://127.0.0.1:4173/')
 await page.waitForFunction(()=>document.querySelector('#scene')?.dataset.renderer || document.querySelector('#phase')?.textContent==='ENGINE ERROR',{},{timeout:60000})
 assert.notEqual(await page.locator('#phase').textContent(),'ENGINE ERROR',await page.locator('#notice').textContent())
 assert.equal(await page.locator('#scene').getAttribute('data-havok'),'ready')
 await page.locator('#ignite').click()
 await page.locator('#warp').click();await page.locator('#warp').click()
 await page.waitForFunction(()=>Number(document.querySelector('#altitude').textContent)>.1,{},{timeout:30000})
 console.log('Babylon/Havok startup and liftoff passed')
}finally{await browser.close()}
