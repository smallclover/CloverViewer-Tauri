const assert = require("node:assert/strict");
const test = require("node:test");
const loadTs = require("./helpers/load-ts.cjs");
const deferred = () => {let resolve; const promise = new Promise(done => {resolve = done;}); return {promise,resolve};};
const tick = () => new Promise(resolve => setImmediate(resolve));
function setup() {
  const png = deferred(), share = deferred(); const calls = [], stopped = [], shown = [], busy = [];
  const {createScreenshotActionController} = loadTs("screenshot/screenshot-action-controller.ts", {
    "../api": {startLanShare: value => {calls.push(value); return share.promise;}, stopLanShare: async id => stopped.push(id)},
    "./selection-image": {selectionToPngBase64: () => png.promise},
  });
  const controller = createScreenshotActionController({getSelection: () => ({x:0,y:0,w:10,h:10}), getScreens: () => [], getShapes: () => [],
    drawShape() {}, translate: key => key, setOcrBusy() {}, setActionBusy: value => busy.push(value), showNotice() {}, showLanShare: info => shown.push(info)});
  return {controller,png,share,calls,stopped,shown,busy};
}
test("cancelling during PNG encoding never starts a share", async () => {
  const f = setup(); const pending = f.controller.shareImage(); f.controller.reset(); f.png.resolve("png"); await pending;
  assert.equal(f.calls.length, 0); assert.equal(f.shown.length, 0);
});
test("cancelling an active share stops only its returned ID and ignores duplicate clicks", async () => {
  const f = setup(); const pending = f.controller.shareImage(); f.png.resolve("png"); await tick();
  await f.controller.shareImage(); assert.equal(f.calls.length, 1);
  f.controller.reset(); f.share.resolve({share_id: "old"}); await pending;
  assert.deepEqual(f.stopped, ["old"]); assert.equal(f.shown.length, 0);
});
test("a current share is displayed and releases action busy state", async () => {
  const f = setup(); const pending = f.controller.shareImage(); f.png.resolve("png"); f.share.resolve({share_id: "new"}); await pending;
  assert.equal(f.shown[0].share_id, "new"); assert.deepEqual(f.busy, [true,false]);
});

test("copy, save, open and share use the decorated output while OCR includes only masks and mosaics", async () => {
  const outputs=[], drawn=[], ocr=[], finished=[], shares=[];
  const {createScreenshotActionController}=loadTs("screenshot/screenshot-action-controller.ts",{
    "../api":{finishScreenshot:async (...args)=>finished.push(args),closeScreenshot:async()=>{},
      startLanShare:async png=>{shares.push(png);return {share_id:"new"};},stopLanShare:async()=>{},
      ocrImageDocument:async png=>{ocr.push(png);return {text:"recognized",lines:[]};}},
    "./selection-image":{selectionToPngBase64:async options=>{options.drawAnnotations({});return "masked";}},
  },{window:{setTimeout:callback=>{callback();}}});
  const controller=createScreenshotActionController({getSelection:()=>({x:0,y:0,w:20,h:20}),getScreens:()=>[],getShapes:()=>["redact","text","mosaic","highlight"].map(tool=>({tool})),drawShape:(_,shape)=>drawn.push(shape.tool),
    translate:key=>key,setOcrBusy(){},setActionBusy(){},showNotice(){},showLanShare(){},getOutputPng:async()=>{outputs.push(1);return "decorated";}});
  for(const action of ["clipboard","save","open"])await controller.exportImage(action);
  await controller.shareImage(); await controller.runOcr();
  assert.equal(outputs.length,4);assert.deepEqual(shares,["decorated"]);
  assert.deepEqual(finished.slice(0,3).map(call=>call[1]),["decorated","decorated","decorated"]);
  assert.deepEqual(ocr,["masked"]);assert.deepEqual(drawn,["redact","mosaic"]);
  assert.equal(finished.at(-1)[1],"masked");
});

function exportFixture({choose = async () => "C:/captures/图片.png", finish = async () => {}} = {}) {
  const writes = [], notices = [], busy = [], encodes = [];
  const {createScreenshotActionController} = loadTs("screenshot/screenshot-action-controller.ts", {
    "../api": {finishScreenshot: async (...args) => { writes.push(args); await finish(); }},
    "./selection-image": {selectionToPngBase64: async () => { encodes.push(1); return "png"; }},
  }, {window: {setTimeout() { throw Error("exports must not introduce a timer"); }}});
  const controller = createScreenshotActionController({
    getSelection: () => ({x:0,y:0,w:20,h:20}), getScreens: () => [], getShapes: () => [], drawShape() {},
    translate: key => key, setOcrBusy() {}, setActionBusy: value => busy.push(value),
    showNotice: (message, kind) => notices.push({message, kind}), showLanShare() {}, chooseSavePath: choose,
  });
  return {controller, writes, notices, busy, encodes};
}

test("Save As cancellation keeps the selection available without encoding, writing or showing progress", async () => {
  const f = exportFixture({choose: async () => null});
  await f.controller.exportImage("saveAs");
  assert.deepEqual(f.writes, []); assert.deepEqual(f.encodes, []); assert.deepEqual(f.notices, []);
  assert.deepEqual(f.busy, [true, false]);
  await f.controller.exportImage("clipboard");
  assert.equal(f.writes.length, 1);
});

test("Save As uses the chosen path and all exports let the backend close without a delay", async () => {
  const f = exportFixture();
  for (const action of ["saveAs", "save", "clipboard", "open"]) await f.controller.exportImage(action);
  assert.deepEqual(f.writes.map(call => call[0]), ["save", "save", "clipboard", "open"]);
  assert.equal(f.writes[0][6], "C:/captures/图片.png");
  assert.ok(f.writes.slice(1).every(call => call[6] === undefined));
  assert.ok(f.writes.every(call => call[3] === false));
  assert.equal(f.notices.some(notice => notice.kind === "error"), false);
});

test("a pending Save As ignores duplicate actions and a stale dialog cannot export a new capture", async () => {
  const dialog = deferred(); let dialogs = 0;
  const f = exportFixture({choose: () => { dialogs++; return dialog.promise; }});
  const pending = f.controller.exportImage("saveAs");
  await f.controller.exportImage("saveAs"); await f.controller.exportImage("clipboard");
  assert.equal(dialogs, 1); assert.equal(f.writes.length, 0);
  f.controller.reset(); dialog.resolve("C:/captures/stale.png"); await pending;
  assert.equal(f.writes.length, 0); assert.equal(f.encodes.length, 0);
  await f.controller.exportImage("save"); assert.equal(f.writes.length, 1);
});

test("a write failure keeps the session usable for a retry without reporting success", async () => {
  let attempts = 0;
  const f = exportFixture({finish: async () => { if (attempts++ === 0) throw Error("disk full"); }});
  await f.controller.exportImage("save");
  assert.equal(f.notices.at(-1).message, "shot.saveFailed");
  assert.equal(f.notices.at(-1).kind, "error");
  assert.equal(f.busy.at(-1), false);
  await f.controller.exportImage("clipboard");
  assert.equal(f.writes.length, 2);
  assert.equal(f.notices.filter(notice => notice.kind === "error").length, 1);
});
