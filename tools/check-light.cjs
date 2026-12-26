const assert = require('node:assert/strict');
const shade = require('../skills/silk-web/assets/surface-light.js');
const shape = (u,v) => {
  const x = 2*u-1, y = 2*v-1, zz = 1-x*x-y*y;
  return zz < 0 ? null : [x,y,Math.sqrt(zz)];
};
const frame = opts => shade(51,51,shape,{grain:0,...opts});
const left = frame({light:[-1,0,1]}), right = frame({light:[1,0,1]});
assert.equal(left.length,51*51*4);
assert.equal(left[3],0);
assert.equal(left[(25*51+25)*4+3],255);
assert.ok(left[(25*51+15)*4]>left[(25*51+35)*4]);
for(let y=0;y<51;y++) for(let x=0;x<51;x++)
  assert.ok(Math.abs(left[(y*51+x)*4]-right[(y*51+50-x)*4])<=1);
assert.deepEqual(frame({grain:.05}),frame({grain:.05}));
assert.notDeepEqual(frame({roughness:.9}),frame({roughness:.1}));
assert.notDeepEqual(frame({metalness:0}),frame({metalness:1}));
assert.throws(()=>shade(9999,9999,shape),RangeError);
assert.throws(()=>frame({color:'silver'}),RangeError);
assert.throws(()=>frame({light:[0,0,0]}),RangeError);
console.log('Surface checks passed');
