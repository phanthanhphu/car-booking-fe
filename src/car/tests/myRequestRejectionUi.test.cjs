const assert=require('node:assert/strict');
const fs=require('node:fs');const ts=require('typescript');const vm=require('node:vm');const path=require('node:path');
(async()=>{
 const {sameRequestVersion,canCancelMyRequest,canEditMyRequest}=await import('../myRequestState.js');
 const source=fs.readFileSync(path.join(__dirname,'../MyCarBookingsPage.jsx'),'utf8');
 const ast=ts.createSourceFile('page.jsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.JSX);assert.deepEqual(ast.parseDiagnostics,[]);
 const functions={};function visit(n){if(ts.isVariableDeclaration(n)&&['checkAction','openEdit','openAction'].includes(n.name.getText(ast)))functions[n.name.getText(ast)]=n.initializer.getText(ast);ts.forEachChild(n,visit);}visit(ast);
 const user={id:'u',role:'USER'}, pending={id:'r',requesterId:'u',status:'PENDING_APPROVAL',version:1},rejected={...pending,status:'REJECTED',version:2};
 let latest=pending, edits=[],targets=[],errors=[],reads=0,refreshes=0;
 const scope={user,readOnly:false,submitLock:{current:false},setBusy:()=>{},setError:x=>errors.push(x),setActionError:()=>{},setEditing:x=>edits.push(x),setViewId:()=>{},setTarget:x=>targets.push(x),uiText:x=>x,encodeURIComponent,sameRequestVersion,canEditMyRequest,cancelAllowed:b=>canCancelMyRequest(b,user),hasProposal:()=>false,refresh:async()=>{refreshes++;},carApi:{get:async()=>{reads++;return latest;}}};
 vm.runInNewContext(Object.entries(functions).map(([key,val])=>`var ${key}=${val};`).join('\n'),scope);
 await scope.openAction(pending,'cancel');assert.equal(targets.length,1);assert.equal(reads,1);
 await scope.openEdit(pending);assert.equal(edits.length,1);
 latest=rejected;await scope.openAction(pending,'cancel');await scope.openEdit(pending);assert.equal(targets.length,1);assert.equal(edits.length,1);assert.equal(refreshes,2);assert.match(errors.at(-1),/Request changed/);
 await scope.openAction(rejected,'cancel');await scope.openEdit(rejected);assert.equal(reads,4);assert.equal(targets.length,1);assert.equal(edits.length,1);
 latest={...pending,status:'APPROVED',version:2};await scope.openAction(pending,'cancel');assert.equal(targets.length,1);assert.equal(refreshes,3);await scope.openAction(latest,'cancel');assert.equal(targets.length,1);
 assert.equal(scope.submitLock.current,false);assert.match(source,/!readOnly&&cancelAllowed\(row\)/);assert.match(source,/canEditMyRequest\(row,user\)/);assert.match(source,/e\.status===409.*await refresh\(\)/);
 console.log('PASS: actual Edit/Cancel handlers refuse a rejected request and refresh stale rows; current pending requests still open normally.');
})().catch(e=>{console.error(e);process.exitCode=1;});
