const fs = require('node:fs/promises')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const {createRequire} = require('node:module')
const local = createRequire(path.resolve('silk-review.cjs'))

const {spawn} = require('node:child_process')
const {tmpdir} = require('node:os')
const {setTimeout:delay} = require('node:timers/promises')

async function findChrome() {
  if (process.env.SILK_CHROME_PATH) return process.env.SILK_CHROME_PATH
  const names = process.platform==='win32' ? ['chrome.exe','msedge.exe'] : ['google-chrome','google-chrome-stable','chromium','chromium-browser','microsoft-edge']
  const paths = (process.env.PATH||'').split(path.delimiter).filter(Boolean).flatMap(d=>names.map(n=>path.join(d,n)))
  if(process.platform==='darwin'){
    for(const base of ['/Applications',path.join(require('node:os').homedir(),'Applications')]){
      for(const name of ['Google Chrome','Chromium','Microsoft Edge']) paths.push(path.join(base,name+'.app/Contents/MacOS',name))
    }
  }
  if(process.platform==='win32'){
    for(const d of [process.env.PROGRAMFILES,process.env['PROGRAMFILES(X86)'],process.env.LOCALAPPDATA].filter(Boolean)){
      paths.push(path.join(d,'Google/Chrome/Application/chrome.exe'),path.join(d,'Microsoft/Edge/Application/msedge.exe'))
    }
  }
  for(const p of paths) {
    try {await fs.access(p,require('node:fs').constants.X_OK); return p} catch {}
  }
  throw Error('No Chrome/Chromium found. Set SILK_CHROME_PATH to the browser executable.')
}

// Chrome DevTools Protocol over private pipes. No listening port or existing user profile.
async function nativeBrowser(){
  const exe=await findChrome()
  const profile=await fs.mkdtemp(path.join(tmpdir(),'silk-review-'))
  const child=spawn(exe,['--headless','--remote-debugging-pipe','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-extensions','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe'],windowsHide:true})
  let seq=0,buffer='',failure,listener=()=>{}
  const pending=new Map()
  function fail(e){
    failure=e
    for(const job of pending.values()) job.reject(e)
    pending.clear()
  }
  const exited=new Promise(resolve=>{
    child.once('error',e=>{fail(e);resolve()})
    child.once('exit',()=>{fail(Error('Chrome exited. Check browser path and permissions.'));resolve()})
  })
  const input=child.stdio[3],output=child.stdio[4]
  function call(method,params={},sessionId){
    if(failure)return Promise.reject(failure)
    return new Promise((resolve,reject)=>{
      const id=++seq
      const timer=setTimeout(()=>{pending.delete(id);reject(Error(method+' timed out'))},30000)
      pending.set(id,{resolve:v=>{clearTimeout(timer);resolve(v)},reject:e=>{clearTimeout(timer);reject(e)}})
      input.write(JSON.stringify({id,method,params,sessionId})+'\0')
    })
  }
  input.on('error',fail)
  output.on('error',fail)
  output.setEncoding('utf8')
  output.on('data',chunk=>{
    const parts=(buffer+chunk).split('\0')
    buffer=parts.pop()
    for(const raw of parts){
      if(!raw)continue
      const msg=JSON.parse(raw),job=pending.get(msg.id)
      if(job){
        pending.delete(msg.id)
        if(msg.error)job.reject(Error(msg.error.message))
        else job.resolve(msg.result)
      }else if(msg.method)listener(msg)
    }
  })
  return {
    async newPage({viewport}){
      const {targetId}=await call('Target.createTarget',{url:'about:blank'})
      const {sessionId}=await call('Target.attachToTarget',{targetId,flatten:true})
      const send=(method,params)=>call(method,params,sessionId)
      let pageError=()=>{},loaded=false
      listener=msg=>{
        if(msg.sessionId!==sessionId)return
        if(msg.method==='Page.loadEventFired')loaded=true
        if(msg.method==='Runtime.exceptionThrown'){
          const d=msg.params.exceptionDetails
          pageError(Error(d.exception?.description||d.text))
        }
      }
      await send('Page.enable')
      await send('Runtime.enable')
      await send('Emulation.setDeviceMetricsOverride',{...viewport,deviceScaleFactor:1,mobile:false})
      return {
        on(event,fn){if(event==='pageerror')pageError=fn},
        async goto(url){
          loaded=false
          const nav=await send('Page.navigate',{url})
          if(nav.errorText)throw Error(nav.errorText)
          const end=Date.now()+30000
          while(!loaded){if(failure)throw failure;if(Date.now()>end)throw Error('Page load timed out');await delay(30)}
        },
        async evaluate(fn,arg){
          const result=await send('Runtime.evaluate',{expression:'('+fn.toString()+')('+(JSON.stringify(arg)??'')+')',awaitPromise:true,returnByValue:true})
          if(result.exceptionDetails)throw Error(result.exceptionDetails.text)
          return result.result.value
        },
        emulateMedia({reducedMotion}){return send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:reducedMotion}]})},
        waitForTimeout:delay,
        async screenshot(options){
          const config={format:'png',fromSurface:true}
          if(options.fullPage){
            const {cssContentSize:rect}=await send('Page.getLayoutMetrics')
            config.captureBeyondViewport=true
            config.clip={...rect,scale:1}
          }
          const {data}=await send('Page.captureScreenshot',config)
          await fs.writeFile(options.path,Buffer.from(data,'base64'))
        },
        close(){return call('Target.closeTarget',{targetId})}
      }
    },
    async close(){
      if(!failure)call('Browser.close').catch(()=>{})
      const kill=setTimeout(()=>child.kill('SIGKILL'),3000)
      await exited
      clearTimeout(kill)
      await fs.rm(profile,{recursive:true,force:true,maxRetries:4})
    }
  }
}

async function launch(){
  if(!process.env.SILK_CDP && !process.env.SILK_CHROME_PATH){
    try{
      const {chromium}=local('playwright')
      const browser=await chromium.launch(process.env.SILK_CHROME ? {channel:'chrome'} : {})
      console.log('Using Playwright')
      return browser
    }catch(err){console.log('Playwright unavailable ('+err.message.split('\n')[0]+'). Trying system browser.')}
  }
  console.log('Using Chrome CDP (no npm dependencies)')
  return nativeBrowser()
}

// Advisory only. Visible text fragments, never input values or accessible names.
function reviewCopy() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const counts = new Map(), instructions = new Set()
  const range = document.createRange()
  while (walker.nextNode()) {
    const node = walker.currentNode, parent = node.parentElement
    const text = node.data.replace(/\s+/g,' ').trim()
    if (!parent || text.length < 2 || parent.closest('script,style,textarea,select,[contenteditable],svg,template')) continue
    if (parent.checkVisibility && !parent.checkVisibility({opacityProperty:true,visibilityProperty:true})) continue
    const rect = parent.getBoundingClientRect()
    if (rect.width <= 1 || rect.height <= 1 || rect.bottom <= 0 || rect.top >= innerHeight) continue
    range.selectNodeContents(node)
    if (![...range.getClientRects()].some(r=>r.right>0 && r.left<innerWidth && r.bottom>0 && r.top<innerHeight)) continue
    if (text.length <= 32) counts.set(text, (counts.get(text)||0)+1)
    if (/(点击|点按|轻触|按下|拖动|滑动|悬停|长按|双击|左右滑|切换后|当前选中|背景与文字|即可查看|click (here|to)|tap to|drag (the|to)|hover (over|to))/i.test(text))
      instructions.add(text.slice(0,100))
  }
  return {instructions:[...instructions].slice(0,15), repeated:[...counts].filter(([,n])=>n>1).slice(0,15)}
}

function viewports(spec = 'desktop') {
  const presets = {desktop:'1440x900', tablet:'820x900', mobile:'375x812',
    responsive:'1440x900,820x900,375x812,320x568'}
  const sizes = spec.split(',').flatMap(k => Object.hasOwn(presets,k) ? presets[k].split(',') : [k])
  return [...new Set(sizes)].map(size => {
    if (!/^[1-9][0-9]{0,4}x[1-9][0-9]{0,4}$/.test(size)) throw Error('Invalid viewport: '+size)
    return size.split('x').map(Number)
  })
}

async function main() {
  const [target, dir, spec] = process.argv.slice(2)
  const sizes = viewports(spec)
  if (!target || !dir) throw Error('Usage: node capture.cjs <local HTML or localhost URL> <new output folder> [desktop|mobile|tablet|responsive|WIDTHxHEIGHT,...]')
  const url = /^https?:/i.test(target) ? new URL(target) : pathToFileURL(path.resolve(target))
  if (url.protocol !== 'file:' && !['localhost','127.0.0.1','[::1]'].includes(url.hostname)) throw Error('Use a local preview.')
  const browser = await launch()
  const results = []
  try {
    await fs.mkdir(dir)
    for (const [width,height] of sizes) {
      const prefix = sizes.filter(([w])=>w===width).length > 1 ? width+'x'+height : width
      const page = await browser.newPage({viewport:{width,height},reducedMotion:'no-preference'})
      const errors = []
      page.on('pageerror',e=>errors.push(e.message))
      await page.goto(url.href,{waitUntil:'load'})
      await page.evaluate(()=>document.fonts.ready.then(()=>true))
      for (const [state,offset] of [['open',0],['join',.55],['next',1],['reduced',0]]) {
        if (state==='reduced') await page.emulateMedia({reducedMotion:'reduce'})
        await page.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),offset*height)
        await page.waitForTimeout(1000)
        const metrics = await page.evaluate(()=>({
          scroll:scrollY,
          overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),
          failedImages:[...document.images].filter(i=>i.currentSrc && i.complete && !i.naturalWidth).length
        }))
        metrics.copyReview = await page.evaluate(reviewCopy)
        const file = prefix+'-'+state+'.png'
        await page.screenshot({path:path.join(dir,file)})
        results.push({file,width,height,...metrics,errors:[...errors]})
        if (state==='open' && results.length===1) await page.screenshot({path:path.join(dir,'rhythm.png'),fullPage:true})
      }
      await page.close()
    }
    await fs.writeFile(path.join(dir,'observations.json'),JSON.stringify(results,null,2))
    console.log(results.length,'views captured. Inspect the PNGs. Flagged views:',results.filter(r=>r.overflow||r.failedImages||r.errors.length).length)
  } finally {await browser.close()}
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
