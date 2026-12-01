import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:900,height:450}})
 page.on('pageerror',error=>console.error(error))
 await page.goto('http://127.0.0.1:4173/spaceGPT/')
 await page.waitForFunction(()=>document.querySelector('#scene')?.dataset.renderer,{},{timeout:60000})
 assert.equal(await page.locator('#scene').getAttribute('data-havok'),'ready')
 await page.locator('#ignite').click()
 await page.locator('#warp').click();await page.locator('#warp').click()
 await page.waitForFunction(()=>Number(document.querySelector('#altitude').textContent)>.1,{},{timeout:30000})
 console.log('Babylon/Havok startup and liftoff passed')
}finally{await browser.close()}
