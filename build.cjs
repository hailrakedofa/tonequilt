const fs=require("node:fs");
const path=require("node:path");
const root=__dirname;
const read=name=>fs.readFileSync(path.join(root,"src",name),"utf8");
const values={
  STYLE:read("style.css"),
  ENGINE:read("engine.cjs"),
  APP:read("app.js"),
  DEMO:"data:image/svg+xml;base64,"+Buffer.from(read("demo.svg")).toString("base64")
};
fs.mkdirSync(path.join(root,"dist"),{recursive:true});
fs.writeFileSync(path.join(root,"dist/Tonequilt.html"),read("index.html").replace(/__(STYLE|ENGINE|APP|DEMO)__/g,(_,key)=>values[key]));
