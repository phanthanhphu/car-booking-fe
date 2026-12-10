const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const vm = require('node:vm');
function load(name) {
  const src=fs.readFileSync(path.join(__dirname,'../..',name),'utf8');
  const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},reportDiagnostics:true});
  assert.deepEqual(js.diagnostics,[]);
  const exports={};
  vm.runInNewContext(js.outputText,{exports,require:mod=>{assert.equal(mod,'@mui/material/styles');return {createTheme:(...args)=>args.at(-1)};}});
  return exports;
}
const base=load('theme.js').default;
const desktop=load('layout/DesktopTheme.js').desktopTheme(base);
for(const theme of [base,desktop]){
  assert.equal(theme.components.MuiOutlinedInput.styleOverrides.root.borderRadius,'2px');
  assert.equal(theme.components.MuiOutlinedInput.styleOverrides.notchedOutline.borderRadius,'inherit');
  assert.equal(theme.shape.borderRadius,4);
  assert.notEqual(theme.components.MuiButton.styleOverrides.root.borderRadius,'2px');
}
console.log('PASS: base and desktop outlined inputs use 2px corners; global shape and button radius unchanged (theme configuration test).');
