// Supply an installed @napi-rs/canvas module path; no download is needed.
// node tools/verify-filled-annotations.cjs <canvas-module-path> [demo.png]
const assert = require("node:assert/strict");
const {createCanvas, loadImage} = require(process.argv[2] || "@napi-rs/canvas");
const {writeFileSync} = require("node:fs");
const loadTs = require("../tests/unit/helpers/load-ts.cjs");
const {drawAnnotation} = loadTs("image-editor/annotation-renderer.ts");
const {rotateAnnotation} = loadTs("image-editor/annotation-rotation.ts");
const {createNumberAnnotation} = loadTs("image-editor/number-annotation.ts");
const pixel = (context, x, y) => Array.from(context.getImageData(x, y, 1, 1).data);
const base = {start:{x:20.25,y:20.25},end:{x:80.75,y:60.75},color:"#000000",strokeWidth:2};

(async () => {
for (const source of ["#ff00ff", "#00ff00", "transparent"]) {
  const canvas = createCanvas(100, 100), context = canvas.getContext("2d");
  context.fillStyle = source; context.fillRect(0, 0, 100, 100);
  context.globalAlpha = 0.1; context.globalCompositeOperation = "multiply";
  const originalAlpha = context.globalAlpha;
  drawAnnotation(context, {...base,tool:"redact"});
  for (const [x,y] of [[20,20],[40,40],[80,60]]) assert.deepEqual(pixel(context,x,y), [0,0,0,255]);
  assert.equal(context.globalAlpha, originalAlpha);
  assert.equal(context.globalCompositeOperation, "multiply");
  drawAnnotation(context, {...base,tool:"redact",color:"#ff000000"});
  assert.deepEqual(pixel(context,40,40), [0,0,0,255], "alpha-bearing colors must never make a mask transparent");
  const exported = createCanvas(100,100).getContext("2d");
  exported.drawImage(await loadImage(canvas.toBuffer("image/png")),0,0);
  for (const [x,y] of [[20,20],[40,40],[80,60]]) assert.deepEqual(pixel(exported,x,y),[0,0,0,255]);
}

const bounded = createNumberAnnotation({x:0,y:0},64,"#cc0000",[],{x:20,y:30,w:12,h:15});
assert.deepEqual([bounded.start.x,bounded.start.y],[20,30]);
assert.deepEqual([bounded.end.x,bounded.end.y],[32,42]);

const context = createCanvas(100, 100).getContext("2d");
context.fillStyle = "#ffffff"; context.fillRect(0, 0, 100, 100);
drawAnnotation(context, {...base,tool:"highlight",color:"#ffff00"});
const highlighted = pixel(context,40,40);
assert.equal(highlighted[0],255); assert.equal(highlighted[1],255);
assert.ok(highlighted[2] >= 175 && highlighted[2] <= 185);
drawAnnotation(context, {...base,tool:"redact",color:"#ff0000"});
assert.deepEqual(pixel(context,40,40),[255,0,0,255], "highlight alpha must not leak into the next mask");

for (const tool of ["highlight", "redact", "number"]) {
  const shape = tool === "number" ? createNumberAnnotation({x:50,y:40},32,"#cc0000",[]) : {...base,tool};
  const rotated = rotateAnnotation(shape,37);
  const target = createCanvas(100,100).getContext("2d");
  drawAnnotation(target,rotated);
  assert.ok(pixel(target,50,40)[3] > 0, `${tool} must remain visible after rotation`);
}

if (process.argv[3]) {
  const canvas = createCanvas(760,300), ctx = canvas.getContext("2d");
  ctx.fillStyle="#f5f6f7"; ctx.fillRect(0,0,760,300);
  ctx.fillStyle="#ffffff"; ctx.fillRect(24,24,712,252);
  ctx.font='22px "Segoe UI", sans-serif'; ctx.fillStyle="#17212b";
  ctx.fillText("Step 1: Select the area",90,80);
  ctx.fillText("Step 2: Highlight the key detail",90,145);
  ctx.fillText("Account: 1234 5678 9012",90,215);
  drawAnnotation(ctx,{...base,tool:"highlight",start:{x:90,y:122},end:{x:415,y:153},color:"#ffff00"});
  drawAnnotation(ctx,{...base,tool:"redact",start:{x:180,y:191},end:{x:370,y:220}});
  const shapes=[];
  for(const y of [72,137,207]) {
    const badge=createNumberAnnotation({x:56,y},32,"#198754",shapes); shapes.push(badge); drawAnnotation(ctx,badge);
  }
  writeFileSync(process.argv[3],canvas.toBuffer("image/png"));
}
console.log("Filled annotation pixels verified: opaque masks, fractional edges, redirected alpha, highlight, rotation and badges.");
})().catch(error => { console.error(error); process.exitCode = 1; });
