// Exercises the actual page action and successful-save handler with stub UI/state.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
const vm=require('node:vm');
(async()=>{
 const {canEditCarRequest}=await import('../approvalPermissions.js');
 const source=fs.readFileSync(path.join(__dirname,'../CarAssignmentsPage.jsx'),'utf8');
 const sf=ts.createSourceFile('CarAssignmentsPage.jsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.JSX);
 assert.deepEqual(sf.parseDiagnostics,[]);
 const fns={};let places=0;
 function visit(n){if(ts.isFunctionDeclaration(n)&&['editRequestAction','requestEdited'].includes(n.name?.text))fns[n.name.text]=n.getText(sf);if(ts.isCallExpression(n)&&n.expression.getText(sf)==='editRequestAction')places++;ts.forEachChild(n,visit);}
 visit(sf);assert.equal(places,2);assert.match(source,/inline&&members\.some\(m=>m\.id===b\.id\)&&editRequestAction\(b\)/);assert.match(source,/onSubmitted=\{requestEdited\}/);assert.match(source,/onClose=\{\(\)=>setEditing\(null\)\}/);
 const js=ts.transpileModule(Object.values(fns).join('\n'),{compilerOptions:{jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022}}).outputText;
 const calls=[];let finish;const scope={React:{createElement:(type,props,...children)=>({type,props:props||{},children})},Tooltip:'Tooltip',IconButton:'IconButton',EditOutlined:'EditOutlined',uiText:x=>x,canEditCarRequest,user:{id:'admin',role:'ADMIN'},busy:false,editing:null,setSuccess:x=>calls.push(['success',x]),setEditing:x=>calls.push(['edit',x]),setSelected:x=>calls.push(['selected',x]),closeAction:()=>calls.push(['reset']),setHistoryRevision:fn=>calls.push(['history',fn(1)]),setBusy:x=>calls.push(['busy',x]),refresh:()=>{calls.push(['refresh']);return new Promise(resolve=>{finish=resolve;});}};
 vm.runInNewContext(js,scope);
 const b={id:'r',status:'APPROVED',requesterId:'owner',approvedById:'manager'};
 const button=()=>scope.editRequestAction(b)?.children[0].children[0];
 assert.equal(button().props.disabled,false);button().props.onClick();assert.equal(calls[1][1],b);
 scope.user={id:'fleet',role:'CAR_MANAGER'};assert.ok(button());
 scope.user={id:'owner',role:'USER'};assert.equal(button(),undefined);
 scope.user={id:'manager',role:'ROOM_MANAGER',requestApprover:true};assert.ok(button());scope.user={...scope.user,requestApprover:false};assert.equal(button(),undefined);
 scope.user={id:'other',role:'ROOM_MANAGER'};assert.equal(button(),undefined);
 scope.user={id:'fleet',role:'CAR_MANAGER'};assert.equal(scope.editRequestAction({...b,recurringScheduleId:'s'}),null);assert.equal(scope.editRequestAction({...b,parentRequestId:'p'}),null);assert.equal(scope.editRequestAction({...b,status:'IN_PROGRESS'}),null);
 scope.busy=true;assert.equal(button().props.disabled,true);scope.busy=false;scope.editing=b;assert.equal(button().props.disabled,true);
 calls.length=0;scope.requestEdited();assert.equal(calls[0][0],'edit');assert.equal(calls[0][1],null);assert.equal(calls[1][0],'selected');assert.equal(calls[1][1].length,0);assert.equal(calls[2][0],'reset');assert.equal(calls[4][0],'history');assert.equal(calls[5][1],true);assert.equal(calls[6][0],'refresh');finish();await Promise.resolve();assert.equal(calls.at(-1)[1],false);
 console.log('PASS: two entry points, role checks, return/recurring exclusion, busy guard, correct request, cancel wiring, reset selection and dispatch draft on save, history refresh.');
})().catch(e=>{console.error(e);process.exitCode=1;});
