// Browser integration test, no npm dependencies. Keep both proofs for inspection.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'silk-focus-'))
console.log(dir)
const shared=`<!doctype html><meta charset="utf-8"><style>
body{margin:50px;font:16px system-ui;text-align:center;color:#23252b}
h1{font-size:56px} h2{font-size:36px} button{font:inherit;background:#181818;border:0;color:white;border-radius:40px;padding:10px 24px}
</style><nav>观测手册</nav><h1>日食</h1>
<div style="overflow:hidden;height:1px;width:1px"><p>点击这里查看隐藏文本</p></div>
<div role="radiogroup"><button style="background:red">红</button><button style="background:blue">蓝</button><button style="background:green">绿</button></div>
<input type="hidden" value="private-value"><p style="opacity:0">点击这里查看隐藏文本</p>`
for(const messy of [true,false]){
  const name=messy?'busy':'quiet', file=path.join(dir,name+'.html'), out=path.join(dir,name)
  fs.writeFileSync(file,shared+(messy?`<h2>观测指南</h2><p style="font-size:21px;color:red">点击这里查看详情</p>
  <p style="font-size:14px;color:green">切换后查看</p><div style="font-size:24px;color:blue">观测指南</div>
  <button>进入</button><button>继续</button><button>开始</button>`:'<button>开始观测</button>'))
  execFileSync(process.execPath,[path.resolve(__dirname,'../skills/silk-web/scripts/capture.cjs'),file,out,'desktop'],{stdio:'inherit',timeout:90000})
  const data=JSON.parse(fs.readFileSync(path.join(out,'observations.json')))
  assert.equal(data.length,4)
  for(const row of data){
    const f=row.focusReview,c=row.copyReview
    assert.deepEqual(row.errors,[])
    assert.equal(f.notes.length,messy?4:0)
    assert.equal(f.filledActions,messy?3:1)
    assert.equal(f.hueDegrees.length,messy?3:0)
    assert.equal(c.instructions.length,messy?2:0)
    assert.equal(c.repeated.length,messy?1:0)
    assert(!/隐藏文本|private-value/.test(JSON.stringify(row)))
  }
}
