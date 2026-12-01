const assert = require("node:assert/strict");
const test = require("node:test");
const loadTs = require("./helpers/load-ts.cjs");
const {initialCaptureRegion, finishCaptureContext} = loadTs("screenshot/capture-region.ts");
const {isNewerCountdown} = loadTs("ui/capture-countdown.ts", {"../api": {}});
const plain = value => JSON.parse(JSON.stringify(value));

test("last region uses virtual physical coordinates and does not restore invalid or off-screen rectangles", () => {
  const data = {min_x:-1920,min_y:-120,total_width:3840,total_height:1200,
    initial_selection:{x:-1800,y:-20,width:800,height:500}};
  assert.deepEqual(plain(initialCaptureRegion(data)),{x:120,y:100,w:800,h:500});
  assert.deepEqual(plain(finishCaptureContext(42,initialCaptureRegion(data),-1920,-120)),
    {capture_id:42,region:data.initial_selection});
  for (const region of [null,{x:0,y:0,width:0,height:5},{x:-1921,y:0,width:10,height:10},
    {x:1900,y:0,width:100,height:100},{x:NaN,y:0,width:10,height:10}])
    assert.equal(initialCaptureRegion({...data,initial_selection:region}),null);
  assert.equal(finishCaptureContext(null,{x:0,y:0,w:10,h:10},0,0),undefined);
});

test("countdown UI ignores stale queries, earlier ticks and attempts to reopen a cancelled countdown", () => {
  const current = {revision:3,remaining_seconds:2};
  assert.equal(isNewerCountdown(current,{revision:2,remaining_seconds:5}),false);
  assert.equal(isNewerCountdown(current,{revision:3,remaining_seconds:3}),false);
  assert.equal(isNewerCountdown(current,{revision:3,remaining_seconds:1}),true);
  assert.equal(isNewerCountdown(current,{revision:3,remaining_seconds:null}),true);
  assert.equal(isNewerCountdown({revision:3,remaining_seconds:null},{revision:3,remaining_seconds:1}),false);
  assert.equal(isNewerCountdown({revision:3,remaining_seconds:null},{revision:4,remaining_seconds:10}),true);
});

test("countdown cancellation uses the native scheduler and paint acknowledgement follows hiding", async () => {
  const nodes=[],frames=[],acknowledged=[]; let status,errors,queryResolve,cancelled=0;
  const query=new Promise(resolve=>{queryResolve=resolve;});
  const {bindCaptureCountdown}=loadTs("ui/capture-countdown.ts",{"../api":{
    listenCaptureCountdown:async callback=>{status=callback;return()=>{};},
    listenCaptureError:async callback=>{errors=callback;return()=>{};},getCaptureCountdown:()=>query,
    cancelCaptureCountdown:async()=>{cancelled++;status({revision:2,remaining_seconds:null});},
    captureCountdownHidden:async revision=>acknowledged.push(revision),
  }},{document:{createElement:()=>{
    const handlers={}; const node={hidden:false,append(){},setAttribute(){},remove(){},
      addEventListener:(name,callback)=>{handlers[name]=callback;},click:()=>handlers.click()};nodes.push(node);return node;
  }},requestAnimationFrame:callback=>frames.push(callback)});
  const failures=[];
  const binding=bindCaptureCountdown({root:{append(){}},translate:key=>key,toast:message=>failures.push(message)});
  await new Promise(resolve=>setImmediate(resolve));
  status({revision:1,remaining_seconds:3});assert.equal(nodes[0].hidden,false);
  nodes[2].click();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(cancelled,1);assert.equal(nodes[0].hidden,true);assert.deepEqual(acknowledged,[]);
  frames.shift()();frames.shift()();await Promise.resolve();assert.deepEqual(acknowledged,[2]);
  queryResolve({revision:1,remaining_seconds:3});const dispose=await binding;
  assert.equal(nodes[0].hidden,true);
  errors("capture.layoutChanged");assert.deepEqual(failures,["capture.layoutChanged"]);
  dispose();
});
