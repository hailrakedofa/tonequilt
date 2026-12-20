const test=require("node:test");
const a=require("node:assert/strict");
const T=require("../src/engine.cjs");
const make=(pairs)=>{const h=new Uint32Array(101);for(const [x,w] of pairs)h[x]=w;return h;};
const sum=(x)=>x.reduce((a,b)=>a+b,0);
test("D65 grayscale and RGB primary lightness",()=>{
  a.deepEqual([[0,0,0],[255,255,255],[255,0,0],[0,255,0],[0,0,255]].map(c=>T.lightness(...c)),[0,100,53,88,32]);
  for(let L=0;L<=100;L++) a.ok(Math.abs(T.lightness(...Array(3).fill(T.gray(L)))-L)<=1);
});
test("transparent pixels composite over white",()=>{
  const p=T.scan(Uint8ClampedArray.from([255,0,0,0,0,0,0,255,0,0,0,128,255,255,255,255]));
  a.deepEqual([...p.values],[100,0,T.lightness(127,127,127),100]);
  a.equal(sum(p.bins),4);
});
test("equal intervals partition all lightness codes without gaps",()=>{
  for(let n=3;n<=9;n++){
    const g=T.bands(new Uint32Array(101).fill(1),n,"equal");
    for(let v=0;v<=100;v++)a.equal(g.filter(b=>v>=b.lo&&v<=b.hi).length,1);
    a.equal(g.length,n);a.ok(Math.abs(sum(g.map(b=>b.share))-1)<1e-10);
  }
});
test("adaptive does not fabricate tones for flat or sparse source",()=>{
  const g=T.bands(make([[20,5],[70,7]]),9,"adaptive");
  a.equal(g.length,2);a.deepEqual(g.map(x=>x.pixels),[5,7]);
  a.equal(T.bands(make([[0,5]]),3,"adaptive").length,1);
  a.deepEqual(T.bands(make([]),3,"adaptive"),[]);
});
test("adaptive guarantees global optimum on exhaustive cut enumeration",()=>{
  let seed=985714;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;}
  function segment(points,begin,end){
    let sz=0,s=0;for(let i=begin;i<end;i++){sz+=points[i][1];s+=points[i][0]*points[i][1];}
    let err=0;for(let i=begin;i<end;i++)err+=points[i][1]*(points[i][0]-s/sz)**2;return err;
  }
  for(let run=0;run<750;run++){
    const n=3+rand()%7,k=3+rand()%(n-2),set=new Set();
    while(set.size<n)set.add(rand()%101);
    const pts=[...set].sort((u,v)=>u-v).map(v=>[v,1+rand()%39]);
    let best=Infinity;
    function solve(i,left,cost){
      if(left===1){best=Math.min(best,cost+segment(pts,i,n));return;}
      for(let j=i+1;j<=n-left+1;j++)solve(j,left-1,cost+segment(pts,i,j));
    }
    solve(0,k,0);
    const g=T.bands(make(pts),k,"adaptive");
    let total=0;
    for(const [v,w] of pts){const b=g.find(x=>v>=x.lo&&v<=x.hi);total+=(v-b.mean)**2*w;}
    a.ok(Math.abs(total-best)<1e-7,JSON.stringify({run,pts,k,total,best}));
  }
});
test("coverage and mean palette are weighted by pixels, not shade count",()=>{
  const g=T.bands(make([[2,100],[3,120],[20,80],[50,5],[100,3]]),3,"equal");
  a.deepEqual(g.map(x=>x.pixels),[300,5,3]);
  a.equal(g[0].gray,T.gray(2160/300));
  a.equal(g[1].share,5/308);
});
test("highlight paints only selected group and never leaks into flat output",()=>{
  const values=Uint8Array.of(0,100,100,0);
  const g=T.bands(make([[0,2],[100,2]]),3,"adaptive");
  const map=T.paint(values,g), high=T.paint(values,g,1);
  a.deepEqual([...map],[0,0,0,255,255,255,255,255,255,255,255,255,0,0,0,255]);
  a.deepEqual([...high.slice(4,7)],[222,79,46]);a.equal(high[0],high[1]);
});
test("contours do not wrap from one row to the next",()=>{
  const values=Uint8Array.of(0,100,0,100),g=T.bands(make([[0,2],[100,2]]),3,"adaptive");
  const map=T.paint(values,g,-1,true,2);
  a.equal(map[0],0);a.equal(map[4],44);a.equal(map[8],0);a.equal(map[12],44);
});
test("invalid band count fails instead of emitting partial palette",()=>{
  for(const bad of [2,10,4.5,undefined,"5"]) a.throws(()=>T.bands(make([[0,2]]),bad,"equal"),RangeError);
});
