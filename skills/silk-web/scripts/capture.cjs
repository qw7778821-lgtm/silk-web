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
  const sizes = new Set(), hues = new Set(), actions = new Set(), headings = new Set()
  const controls = 'button,a[href],[role="button"]'
  const excluded = 'nav,header[role="banner"],footer,[role="navigation"],[role="radiogroup"],[role="tablist"],[role="toolbar"],[aria-pressed],[role="radio"]'
  // Count distinct chromatic families on text and labelled controls only.
  function ink(color) {
    const parts = color.match(/^rgba?\((.+)\)$/)
    if (!parts) return
    const [r,g,b,a=1] = parts[1].split(',').map(Number)
    const top = Math.max(r,g,b), delta = top-Math.min(r,g,b)
    if (a<0.5 || delta<40 || delta/top<0.32) return
    const sector = top===r ? (g-b)/delta : top===g ? 2+(b-r)/delta : 4+(r-g)/delta
    hues.add(Math.round((sector+6)*60)%360)
  }
  function visible(r,el) {
    let left=Math.max(0,r.left), right=Math.min(innerWidth,r.right)
    let top=Math.max(0,r.top), bottom=Math.min(innerHeight,r.bottom)
    for (;el && el!==document.body;el=el.parentElement) {
      const css=getComputedStyle(el)
      if (css.opacity==='0' || css.contentVisibility==='hidden') return false
      if (css.display==='contents' || css.display==='inline') continue
      const box=el.getBoundingClientRect()
      if (css.overflowX!=='visible') {left=Math.max(left,box.left);right=Math.min(right,box.right)}
      if (css.overflowY!=='visible') {top=Math.max(top,box.top);bottom=Math.min(bottom,box.bottom)}
    }
    return right-left>1 && bottom-top>1
  }
  while (walker.nextNode()) {
    const node = walker.currentNode, parent = node.parentElement
    const text = node.data.replace(/\s+/g,' ').trim()
    if (!parent || !text || parent.closest('script,style,textarea,select,[contenteditable],svg,template')) continue
    if (parent.checkVisibility && !parent.checkVisibility({opacityProperty:true,visibilityProperty:true})) continue
    const rect = parent.getBoundingClientRect()
    if (rect.width <= 1 || rect.height <= 1 || rect.bottom <= 0 || rect.top >= innerHeight) continue
    range.selectNodeContents(node)
    if (![...range.getClientRects()].some(r=>r.right>0 && r.left<innerWidth && r.bottom>0 && r.top<innerHeight && visible(r,parent))) continue
    if (!parent.closest(excluded)) {
      const style=getComputedStyle(parent)
      sizes.add(Math.round(parseFloat(style.fontSize)))
      ink(style.color)
      const title=parent.closest('h1,h2,[role="heading"]')
      if (title && parseFloat(style.fontSize)>=32) headings.add(title)
      const action=parent.closest(controls)
      if (action && !actions.has(action)) {
        const fill=getComputedStyle(action).backgroundColor
        if (/^rgb\(/.test(fill) || /^rgba\(.+, (0\.[6-9]\d*|1)\)$/.test(fill)) {
          ink(fill)
          actions.add(action)
        }
      }
    }
    if (text.length < 2) continue
    if (text.length <= 32) counts.set(text, (counts.get(text)||0)+1)
    if (/(点击|点按|轻触|按下|拖动|滑动|悬停|长按|双击|左右滑|切换后|当前选中|背景与文字|即可查看|click (here|to)|tap to|drag (the|to)|hover (over|to))/i.test(text))
      instructions.add(text.slice(0,100))
  }
  const families=[]
  for (const hue of [...hues].sort((a,b)=>a-b)) {
    if (families.every(h=>Math.abs(h-hue)>=40 && Math.abs(h-hue)<=320)) families.push(hue)
  }
  const focusReview={fontPx:[...sizes].sort((a,b)=>a-b),hueDegrees:families,
    filledActions:actions.size,largeHeadings:headings.size,notes:[]}
  const notes=focusReview.notes
  if (sizes.size>=6) notes.push('字号较多，先比较同级文字能否共用字号。')
  if (families.length>=3) notes.push('文字和操作出现多种强调色，检查是否各有语义。')
  if (actions.size>=3) notes.push('多个实底操作同时出现，确认主操作容易找到。')
  if (headings.size>=2) notes.push('多个大标题同屏，检查是否处于正常章节交界。')
  return {focusReview,instructions:[...instructions].slice(0,15), repeated:[...counts].filter(([,n])=>n>1).slice(0,15)}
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
        const {focusReview,...copyReview} = await page.evaluate(reviewCopy)
        Object.assign(metrics,{focusReview,copyReview})
        const file = prefix+'-'+state+'.png'
        await page.screenshot({path:path.join(dir,file)})
        results.push({file,width,height,...metrics,errors:[...errors]})
        if (state==='open' && results.length===1) await page.screenshot({path:path.join(dir,'rhythm.png'),fullPage:true})
      }
      await page.close()
    }
    await fs.writeFile(path.join(dir,'observations.json'),JSON.stringify(results,null,2))
    console.log(results.length,'views captured. Inspect the PNGs. Technical issues in views:',results.filter(r=>r.overflow||r.failedImages||r.errors.length).length)
    const seen=new Set()
    for (const {file,focusReview,copyReview} of results) {
      const notes=[...focusReview.notes]
      if (copyReview.instructions.length) notes.push('复看操作旁白。')
      if (copyReview.repeated.length) notes.push('复看重复短句。')
      if (!notes.length || seen.has(notes.join())) continue
      seen.add(notes.join())
      console.log('Review',file,notes.join(' '))
    }
  } finally {await browser.close()}
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
