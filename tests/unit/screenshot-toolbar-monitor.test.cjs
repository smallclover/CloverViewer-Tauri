const assert=require("node:assert/strict");
const test=require("node:test");
const loadTs=require("./helpers/load-ts.cjs");

test("ordinary screenshot toolbar stays on the selection monitor",()=>{
  const monitor={x:640,y:300,w:960,h:600};
  let selection={x:650,y:700,w:271,h:180};
  const element=(w=260,h=44)=>({style:{},offsetWidth:w,offsetHeight:h,addEventListener(){},
    getBoundingClientRect(){const left=20+(parseFloat(this.style.left)||0),top=30+(parseFloat(this.style.top)||0);return {left,top,width:w,height:h,right:left+w,bottom:top+h};},
  });
  const root=element(1600,900),toolbar=element();
  root.getBoundingClientRect=()=>({left:20,top:30,width:1600,height:900});
  const {createEditorUiController}=loadTs("screenshot/editor-ui-controller.ts",{}, {
    window:{addEventListener(){}},ResizeObserver:class{observe(){}},
  });
  const ui=createEditorUiController({root,toolbarUi:{toolbar},
    helpPanel:{element:element(280,100),sync(){}},getSelection:()=>selection,getAnchor:()=>({x:10,y:10}),toCssBox:value=>value,
    rootBox:()=>({x:0,y:0,w:1600,h:900}),monitorBox:()=>monitor,getCopyColorHotkey:()=>"Alt+C",getMagnifierActive:()=>true,
  });
  ui.sync();
  assert.equal(toolbar.style.display,"flex");assert.equal(toolbar.style.maxWidth,"944px");
  const inside=()=>{const x=parseFloat(toolbar.style.left),y=parseFloat(toolbar.style.top);
    return x>=monitor.x&&y>=monitor.y&&x+260<=monitor.x+monitor.w&&y+44<=monitor.y+monitor.h;};
  assert(inside(),"toolbar fits the selection monitor");
  selection={x:monitor.x+monitor.w-4,y:monitor.y+monitor.h-4,w:4,h:4};ui.sync();
  assert(inside(),"a tiny selection in the bottom-right corner keeps every button reachable");
  selection=null;ui.sync();assert.equal(toolbar.style.display,"none");
});
