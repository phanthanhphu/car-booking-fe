const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const ts=require('typescript');const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../CarAssignmentsPage.jsx'),'utf8');
const sf=ts.createSourceFile('CarAssignmentsPage.jsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.JSX);assert.deepEqual(sf.parseDiagnostics,[]);
let fn;function visit(n){if(ts.isFunctionDeclaration(n)&&n.name?.text==='ResourceState')fn=n.getText(sf);ts.forEachChild(n,visit);}visit(sf);assert.ok(fn);
const ctx={React:{createElement:(type,props,...children)=>({type,props,children})},uiText:x=>x};for(const n of ['Chip','LinkRounded','LockOutlined','ScheduleRounded','CheckCircleOutlineRounded'])ctx[n]=n;
vm.runInNewContext(ts.transpileModule(fn,{compilerOptions:{jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022}}).outputText,ctx);
for(const [reason,icon,color] of [['Awaiting End Trip','LockOutlined','#B42318'],['Schedule conflict','LockOutlined','#B42318'],['Busy now — future reservation only','ScheduleRounded','#925509'],['','CheckCircleOutlineRounded','#0D805D'],['Invalid resource schedule','LockOutlined','#B42318'],['Not enough seats','LockOutlined','#B42318']]){
 const chip=ctx.ResourceState({reason});assert.equal(chip.props.label,reason||'Available');assert.equal(chip.props.icon.type,icon);assert.equal(chip.props.sx.color,color);
}
assert.match(source,/disabled=\{blockedDriver\(d\)\}/);assert.match(source,/disabled=\{blockedVehicle\(v\)\|\|Boolean\(capacityError\(total,v.seats\)\)\}/);assert.match(source,/Boolean\(selectedDriver && blockedDriver\(selectedDriver\)\)/);assert.match(source,/futureResourceWarning&&<Alert severity="warning">/);assert.match(source,/c\.fits&&c\.awaitingEnd/);
console.log('PASS: status chip icons/colors, dropdown disabling, submit guard, future reservation warning and join warning.');
