(function (root) {
  "use strict";
  const linear = Float64Array.from({length: 256}, (_, v) => {
    const s = v / 255;
    return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
  });
  const tone = (y) => 116 * (y > 216/24389 ? Math.cbrt(y) : y * (841/108) + 4/29) - 16;
  function lightness(r, g, b) {
    return Math.max(0, Math.min(100, Math.round(tone(.2126*linear[r]+.7152*linear[g]+.0722*linear[b]))));
  }
  function gray(L) {
    const f = (L + 16) / 116;
    const y = L > 8 ? f ** 3 : L * (27/24389);
    return Math.round(255*(y <= .0031308 ? 12.92*y : 1.055*y**(1/2.4)-.055));
  }
  function scan(rgba) {
    const bins = new Uint32Array(101);
    const values = new Uint8Array(rgba.length / 4);
    for (let p = 0, i = 0; p < rgba.length; p += 4, i++) {
      const a = rgba[p+3] / 255;
      const c = (v) => Math.round(v*a + 255*(1-a));
      const L = a === 1 ? lightness(rgba[p],rgba[p+1],rgba[p+2]) : lightness(c(rgba[p]),c(rgba[p+1]),c(rgba[p+2]));
      values[i] = L;
      bins[L]++;
    }
    return {bins,values};
  }
  function adaptive(bins, target) {
    const occupied = Array.from(bins.keys()).filter(i => bins[i]);
    const n = occupied.length, k = Math.min(target, n);
    if (!k) return [];
    const w=[0], s=[0], q=[0];
    for (const v of occupied) {
      w.push(w.at(-1)+bins[v]); s.push(s.at(-1)+bins[v]*v); q.push(q.at(-1)+bins[v]*v*v);
    }
    const dp = Array.from({length:k+1},()=>new Float64Array(n+1).fill(Infinity));
    const back = Array.from({length:k+1},()=>new Int16Array(n+1));
    dp[0][0] = 0;
    // Dynamic programming finds the global minimum of weighted within-band squared error.
    for(let i=1;i<=k;i++) for(let j=i;j<=n;j++) for(let h=i-1;h<j;h++) {
      const weight=w[j]-w[h], sum=s[j]-s[h], error=q[j]-q[h]-sum*sum/weight;
      const total=dp[i-1][h]+Math.max(0,error);
      if(total < dp[i][j]-1e-8){dp[i][j]=total;back[i][j]=h;}
    }
    const boundaries=[];
    for(let i=k,j=n; i>1;i--) {
      j=back[i][j];
      boundaries.unshift(Math.floor((occupied[j-1]+occupied[j])/2));
    }
    return [...boundaries,100];
  }
  function bands(bins, count, mode) {
    if(!Number.isInteger(count)||count<3||count>9) throw new RangeError("Expected 3 to 9 values");
    const ends=mode==="adaptive" ? adaptive(bins,count) : Array.from({length:count},(_,i)=>Math.ceil((i+1)*101/count)-1);
    const total=bins.reduce((a,b)=>a+b,0); let lo=0;
    return ends.map(hi=>{
      let pixels=0, sum=0;
      for(let v=lo;v<=hi;v++){pixels+=bins[v];sum+=v*bins[v];}
      const mean=pixels?sum/pixels:(lo+hi)/2;
      const out={lo,hi,pixels,share:total?pixels/total:0,gray:gray(mean),mean};
      lo=hi+1;
      return out;
    });
  }
  function indexByValue(groups){
    const out=new Uint8Array(101);
    groups.forEach((b,i)=>out.fill(i,b.lo,b.hi+1));
    return out;
  }
  function paint(values, groups, selected=-1, contours=false, width=0) {
    const map=indexByValue(groups), out=new Uint8ClampedArray(values.length*4);
    for(let i=0;i<values.length;i++){
      const j=map[values[i]], p=i*4, g=groups[j].gray;
      const border = contours && ((i%width && map[values[i-1]]!==j) || (i>=width && map[values[i-width]]!==j));
      if(selected===j){out[p]=border?94:222;out[p+1]=border?38:79;out[p+2]=border?24:46;}
      else {const v=border ? (g>110?44:209) : selected>=0 ? Math.round(g*.30+173) : g;out[p]=out[p+1]=out[p+2]=v;}
      out[p+3]=255;
    }
    return out;
  }
  const api={lightness,gray,scan,adaptive,bands,indexByValue,paint};
  if(typeof module==="object" && module.exports)module.exports=api;
  else root.Tone=api;
})(globalThis);
