(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const board=$("board"), picture=$("picture"), studio=$("studio"), map=$("map"), original=$("original");
  const ctx=map.getContext("2d"), originalCtx=original.getContext("2d",{willReadFrequently:true});
  const count=$("count"), method=$("method"), contours=$("contours"), split=$("split"), upload=$("upload");
  const swatches=$("swatches"), bar=$("area"), coverage=$("coverage"), showAll=$("show-all");
  const mapBtn=$("export-map"), sheetBtn=$("export-sheet");
  let image=null, groups=[], selected=-1, view="split", revision=0, pending=false, dragDepth=0, exporting=false;
  const percent = (x) => x > 0 && x < .0005 ? "<0.1%" : (x*100).toFixed(1)+"%";
  const say=(content,error=false)=>{$("status").textContent=content;$("status").dataset.error=String(error)};
  function setView(next){
    view=next;
    picture.dataset.view=view;
    document.querySelectorAll("[data-view]:is(button)").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.view===view)));
    $("split-row").hidden=view!=="split";
    $("tag-original").hidden=view==="map";
    $("tag-map").hidden=view==="original";
    if(view!=="original"){
      $("tag-map").textContent=selected>=0 ? "VALUE "+(selected+1) : "VALUE MAP";
      map.setAttribute("aria-label",selected>=0 ? "Value map isolating group "+(selected+1)+" in orange" : "Grayscale value map");
    }
  }
  function syncCoverage() {
    Array.from(swatches.children).forEach((sw,i)=>sw.setAttribute("aria-pressed",String(i===selected)));
    showAll.disabled=selected<0;
    coverage.textContent=selected<0 ? (groups.length<Number(count.value) ? "Only "+groups.length+" distinct tone"+(groups.length===1?"":"s")+" in this image." : "The bar shows the area of each shade.") : "Value "+(selected+1)+" covers "+percent(groups[selected].share)+" of the image.";
  }
  function paint(){
    if(!image)return;
    const out=Tone.paint(image.values,groups,selected,contours.checked,image.w);
    ctx.putImageData(new ImageData(out,image.w,image.h),0,0);
    syncCoverage();setView(view);
  }
  function regroup(){
    $("count-show").textContent=count.value;
    $("mode-note").textContent=method.value==="adaptive" ? "Adaptive groups follow the tones already in the image." : "Equal groups use fixed lightness ranges from black to white.";
    if(!image)return;
    selected=-1;
    groups=Tone.bands(image.bins,Number(count.value),method.value);
    swatches.style.setProperty("--n",groups.length);
    swatches.replaceChildren();bar.replaceChildren();
    groups.forEach((g,i)=>{
      const css="rgb("+g.gray+" "+g.gray+" "+g.gray+")";
      const b=document.createElement("button");b.className="swatch";b.type="button";b.textContent=String(i+1);
      b.style.setProperty("--swatch",css);b.style.setProperty("--legend",g.gray>=117?"#000":"#fff");
      b.setAttribute("aria-label","Value "+(i+1)+", "+percent(g.share)+", lightness "+g.lo+" to "+g.hi);
      b.disabled=!g.pixels;
      b.addEventListener("click",()=>{selected=selected===i?-1:i;if(view==="original")view="map";paint();});
      swatches.append(b);
      const seg=document.createElement("span");seg.style.setProperty("--swatch",css);
      seg.style.setProperty("--share",g.share.toFixed(8));bar.append(seg);
    });
    bar.setAttribute("aria-label","Coverage by value: "+groups.map((g,i)=>(i+1)+": "+percent(g.share)).join(", "));
    paint();
  }
  function getDimensions(w,h){
    const f=Math.min(1,4096/Math.max(w,h),Math.sqrt(12000000/(w*h)));
    return [Math.max(1,Math.floor(w*f)),Math.max(1,Math.floor(h*f)),f<1];
  }
  function updateButtons(){mapBtn.disabled=sheetBtn.disabled=!image||pending||exporting;}
  async function openImage(src, name, release=false, example=false){
    const seq=++revision;
    pending=true;studio.setAttribute("aria-busy","true");updateButtons();say("Opening "+name+"…");
    try {
      const img=new Image();
      img.src=src;
      await img.decode();
      if(seq!==revision)return;
      if(!img.naturalWidth||!img.naturalHeight) throw new Error();
      const [w,h,scaled]=getDimensions(img.naturalWidth,img.naturalHeight);
      original.width=map.width=w;original.height=map.height=h;
      originalCtx.fillStyle="#fff";originalCtx.fillRect(0,0,w,h);
      originalCtx.drawImage(img,0,0,w,h);
      image={...Tone.scan(originalCtx.getImageData(0,0,w,h).data),w,h,name,example};
      picture.style.setProperty("--ratio",String(w/h));picture.hidden=false;$("placeholder").hidden=true;
      $("filename").textContent=name;
      $("dimensions").textContent=w+" × "+h+" px"+(scaled?" (scaled from "+img.naturalWidth+" × "+img.naturalHeight+")":"");
      view="split";regroup();
      say(scaled?"Large image scaled to fit the working size.":example?"Example loaded. Try choosing a numbered value.":"Image loaded locally.");
    } catch {
      if(seq===revision)say("That file could not be opened. Try a valid PNG, JPEG or WebP.",true);
    } finally {
      if(release)URL.revokeObjectURL(src);
      if(seq===revision){pending=false;studio.setAttribute("aria-busy","false");updateButtons();}
    }
  }
  function file(value){
    if(!value)return;
    if(value.size>45*1024*1024){say("Select an image under 45 MB.",true);return;}
    if(!/^(image\/(png|jpeg|webp|avif|gif|bmp|x-ms-bmp)|)$/.test(value.type)){say("Use a PNG, JPEG, WebP, AVIF, GIF or BMP image.",true);return;}
    openImage(URL.createObjectURL(value),value.name,true);
  }
  function demo(){return openImage(window.TONE_DEMO,"Late light in Arroyo",false,true);}
  function reset(){count.value="5";method.value="adaptive";contours.checked=false;split.value="48";picture.style.setProperty("--split","48%");view="split";regroup();say("Study settings reset.");}
  function saveName(suffix){
    const name=(image.example?"late-light-in-arroyo":image.name.replace(/\.[^.]+$/,"")).replace(/[^\p{L}\p{N}_-]+/gu,"-").replace(/^-+|-+$/g,"").slice(0,90) || "tonequilt";
    return name+"-"+suffix+".png";
  }
  function mapCanvas(){
    if(selected<0)return map;
    const plain=document.createElement("canvas");plain.width=image.w;plain.height=image.h;
    plain.getContext("2d").putImageData(new ImageData(Tone.paint(image.values,groups,-1,contours.checked,image.w),image.w,image.h),0,0);
    return plain;
  }
  function sheetCanvas(){
    const sheet=document.createElement("canvas"), s=sheet.getContext("2d"), w=2160, margin=100, panel=950, gap=60;
    const ratio=image.w/image.h;
    const h=Math.max(240,Math.min(1150,Math.round(panel/ratio)));
    sheet.width=w;sheet.height=530+h;
    s.fillStyle="#f7f2e5";s.fillRect(0,0,sheet.width,sheet.height);
    s.fillStyle="#a83824";s.font="bold 28px system-ui";s.fillText("TONEQUILT / VALUE STUDY",margin,78);
    s.fillStyle="#272822";s.font="64px Georgia";s.fillText(image.name.length>70?image.name.slice(0,67)+"…":image.name,margin,160,w-2*margin);
    s.font="bold 25px system-ui";s.fillText("01   ORIGINAL COLOR",margin,234);s.fillText("02   GRAYSCALE VALUE MAP",margin+panel+gap,234);
    [original,mapCanvas()].forEach((c,i)=>{
      const x=margin+i*(panel+gap),y=260;
      s.fillStyle="#ded7c8";s.fillRect(x,y,panel,h);
      const f=Math.min(panel/c.width,h/c.height),cw=c.width*f,ch=c.height*f;
      s.drawImage(c,x+(panel-cw)/2,y+(h-ch)/2,cw,ch);
    });
    const ty=260+h+52;const cell=(w-2*margin)/groups.length;
    groups.forEach((g,i)=>{
      const x=margin+i*cell;
      s.fillStyle="rgb("+g.gray+" "+g.gray+" "+g.gray+")";s.fillRect(x,ty,cell-9,60);
      s.fillStyle=g.gray>=117?"#000":"#fff";s.font="bold 24px system-ui";s.fillText(String(i+1),x+15,ty+40);
      s.fillStyle="#272822";s.font="22px system-ui";s.fillText(percent(g.share)+" · L* "+g.lo+"–"+g.hi,x,ty+92,cell-10);
    });
    s.strokeStyle="#c7bcaa";s.beginPath();s.moveTo(margin,ty+121);s.lineTo(w-margin,ty+121);s.stroke();
    s.fillStyle="#625e53";s.font="23px system-ui";
    s.fillText(groups.length+" values · "+(method.value==="adaptive"?"Adaptive grouping":"Equal lightness bands")+" · "+image.w+" × "+image.h+" px",margin,ty+158);
    return sheet;
  }
  async function save(make,name){
    exporting=true;updateButtons();
    try{
      const c=make(), blob=await new Promise((ok)=>c.toBlob(ok,"image/png"));
      if(!blob)throw new Error();
      const link=document.createElement("a"),u=URL.createObjectURL(blob);
      link.href=u;link.download=name;document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(u),30000);say("PNG prepared for download.");
    }catch{say("The PNG could not be generated. Try a smaller image.",true);}
    finally{exporting=false;updateButtons();}
  }
  $("open").addEventListener("click",()=>upload.click());
  upload.addEventListener("change",()=>{file(upload.files[0]);upload.value="";});
  $("demo").addEventListener("click",demo);
  $("reset").addEventListener("click",reset);
  document.querySelectorAll("button[data-view]").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.view)));
  count.addEventListener("input",()=>{$("count-show").textContent=count.value;});
  count.addEventListener("change",regroup);method.addEventListener("change",regroup);
  function positionSplit(){picture.style.setProperty("--split",split.value+"%");}
  split.addEventListener("input",positionSplit);
  const divider=$("divider");
  function moveSplit(e){
    const rect=picture.getBoundingClientRect();
    split.value=String(Math.max(10,Math.min(90,Math.round((e.clientX-rect.left)*100/rect.width))));
    positionSplit();
  }
  divider.addEventListener("pointerdown",e=>{
    if(!e.isPrimary||e.button!==0)return;
    divider.setPointerCapture(e.pointerId);moveSplit(e);
  });
  divider.addEventListener("pointermove",e=>{if(divider.hasPointerCapture(e.pointerId))moveSplit(e);});
  contours.addEventListener("change",()=>{if(view==="original")view="map";paint();});
  showAll.addEventListener("click",()=>{selected=-1;paint();swatches.querySelector("button:enabled")?.focus();});
  mapBtn.addEventListener("click",()=>image&&save(mapCanvas,saveName("value-map")));
  sheetBtn.addEventListener("click",()=>image&&save(sheetCanvas,saveName("reference")));
  board.addEventListener("dragenter",(e)=>{e.preventDefault();dragDepth++;board.classList.add("drag");});
  board.addEventListener("dragover",(e)=>e.preventDefault());
  board.addEventListener("dragleave",()=>{if(--dragDepth<=0){dragDepth=0;board.classList.remove("drag");}});
  board.addEventListener("drop",(e)=>{e.preventDefault();dragDepth=0;board.classList.remove("drag");file(e.dataTransfer.files[0]);});
  demo();
})();
