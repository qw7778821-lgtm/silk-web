/* Optional, local primitives. No fetch, page template or product geometry. */
const silkStudio = (() => {
  const unit = x => Math.max(0, Math.min(1, x));
  function validate({width:w, height:h, data}) {
    if (![w,h].every(v => Number.isSafeInteger(v) && v > 0) ||
        !(data instanceof Uint8ClampedArray) || data.length !== 4*w*h)
      throw TypeError('Expected RGBA8 ImageData');
  }
  // Measure an isolated silhouette. Pixel-edge bounds and opacity centroid.
  function measure(frame, threshold=16) {
    validate(frame);
    if (!Number.isInteger(threshold) || threshold<1 || threshold>255) throw RangeError('Alpha 1..255');
    const {width:w,height:h,data}=frame;
    let left=w,top=h,right=0,bottom=0,sum=0,xsum=0,ysum=0;
    for (let i=0;i<w*h;i++) {
      const a=data[4*i+3];
      if(a<threshold) continue;
      const x=i%w,y=Math.floor(i/w);
      left=Math.min(left,x); right=Math.max(right,x+1);
      top=Math.min(top,y); bottom=Math.max(bottom,y+1);
      sum+=a; xsum+=a*(x+.5); ysum+=a*(y+.5);
    }
    return sum ? {left,top,width:right-left,height:bottom-top,cx:xsum/sum,cy:ysum/sum} : null;
  }
  // Remap around a sampled midtone. Mask is one coverage byte per pixel.
  function tint(frame, mask, from, to) {
    validate(frame);
    const src=frame.data;
    if (!(mask instanceof Uint8Array || mask instanceof Uint8ClampedArray) ||
        mask.length*4!==src.length) throw TypeError('Mask must have one byte per pixel');
    const rgb = value => {
      if (typeof value!=='string'||!/^#[0-9a-f]{6}$/i.test(value)) throw TypeError('Use #rrggbb');
      return value.slice(1).match(/../g).map(x=>parseInt(x,16));
    };
    const a=rgb(from), b=rgb(to), out=src.slice();
    const luma=(r,g,b)=>(.2126*r+.7152*g+.0722*b)/255;
    const pivot=luma(...a);
    if (pivot<=0 || pivot>=1) throw RangeError('Choose a midtone, not black or white');
    if (from.toLowerCase()===to.toLowerCase()) return out;
    for (let k=0;k<src.length;k+=4) {
      const weight=mask[k/4]/255;
      if (!weight || !src[k+3]) continue;
      const y=luma(src[k],src[k+1],src[k+2]);
      for(let c=0;c<3;c++){
        const tone=y<=pivot ? b[c]*y/pivot : b[c]+(255-b[c])*(y-pivot)/(1-pivot);
        out[k+c]=src[k+c]+weight*(tone-src[k+c]);
      }
    }
    return out;
  }
  // Height in pixels, sampled at normalized u,v. null outside silhouette.
  function relief(w,h,heightAt) {
    if (![w,h].every(n=>Number.isInteger(n)&&n>0)||typeof heightAt!=='function')
      throw TypeError('Expected dimensions and height sampler');
    const sample=(u,v)=>{
      const z=heightAt(unit(u),unit(v));
      if(z!=null&&!Number.isFinite(z)) throw RangeError('Invalid height');
      return z;
    };
    return (u,v)=>{
      const z=sample(u,v);
      if(z==null) return null;
      const dx=(sample(u+1/w,v)??z)-(sample(u-1/w,v)??z);
      const dy=(sample(u,v+1/h)??z)-(sample(u,v-1/h)??z);
      return [-dx*.5,-dy*.5,1];
    };
  }
  // Estimate a soft ground shadow; callers choose footprint and elevation.
  function shadow(span,lift=0,light=[-.5,-1]) {
    if(!Number.isFinite(span)||span<=0||!Number.isFinite(lift)||lift<0||
       !Array.isArray(light)||light.length!==2||!light.every(Number.isFinite)||light[1]>=0)
      throw RangeError('Expected positive span, nonnegative lift and overhead light');
    const t=lift/span;
    return {offsetX:lift*light[0]/light[1], blur:span*.018+lift*.4,
            opacity:.23/(1+4*t),width:span/(1+t*.35)};
  }
  return Object.freeze({measure,tint,relief,shadow});
})();
if(typeof module!=='undefined' && module.exports) module.exports=silkStudio;
