const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),vm=require('node:vm');
(async()=>{
 const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
 const source=read('CarAssignmentsPage.jsx'),list=read('PassengerList.jsx');
 const sf=ts.createSourceFile('CarAssignmentsPage.jsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.JSX);
 assert.equal(sf.parseDiagnostics.length,0);assert.equal(ts.createSourceFile('PassengerList.jsx',list,ts.ScriptTarget.Latest,true,ts.ScriptKind.JSX).parseDiagnostics.length,0);
 assert.match(list,/onRemove\(b,j\)/);assert.match(source,/<PassengerList bookings=\{\[details\]\} user=\{user\} onRemove=\{openPassengerRemoval\}/);assert.match(source,/<PassengerList bookings=\{t.members\} user=\{user\} onRemove=\{openPassengerRemoval\}/);
 const fns=[];function visit(n){if(ts.isFunctionDeclaration(n)&&['openPassengerRemoval','confirmPassengerRemoval'].includes(n.name?.text))fns.push(n.getText(sf));ts.forEachChild(n,visit)}visit(sf);assert.equal(fns.length,2);
 const {canRemovePassenger,removalPayload}=await import('../passengerRemoval.js');const calls=[];
 const scope={canRemovePassenger,removalPayload,canManageCars:u=>['ADMIN','CAR_MANAGER'].includes(u.role),user:{role:'ADMIN'},busy:false,submitLock:{current:false},passengerRemoval:null,removalReason:'',setPassengerRemoval:v=>scope.passengerRemoval=v,setRemovalReason:v=>scope.removalReason=v,setRemovalError:v=>scope.error=v,setBusy:v=>scope.busy=v,setSuccess:()=>{},setDetails:()=>{},setHistoryRevision:()=>{},refresh:async()=>{},tr:a=>a,carApi:{patch:async(p,d)=>{calls.push([p,d]);return {id:'a'};}}};
 vm.runInNewContext(fns.join('\n'),scope);const b={id:'a',version:2,status:'ASSIGNED',passengers:2,passengerDetails:[{fullName:'First'},{fullName:'Second'}]};
 scope.openPassengerRemoval(b,0);await scope.confirmPassengerRemoval();assert.equal(calls.length,0);scope.removalReason='No longer travelling';await scope.confirmPassengerRemoval();assert.deepEqual(calls[0],['/car-bookings/a/remove-passenger',{passengerIndex:0,version:2,reason:'No longer travelling'}]);assert.equal(scope.passengerRemoval,null);
 scope.user.role='USER';scope.openPassengerRemoval(b,1);assert.equal(scope.passengerRemoval,null);
 scope.user.role='CAR_MANAGER';scope.openPassengerRemoval(b,1);scope.setPassengerRemoval(null);await scope.confirmPassengerRemoval();assert.equal(calls.length,1);
 scope.openPassengerRemoval(b,1);scope.removalReason='changed';scope.carApi.patch=async()=>{throw Error('STALE_BOOKING')};await scope.confirmPassengerRemoval();assert.equal(scope.error,'STALE_BOOKING');assert.equal(scope.passengerRemoval.index,1);assert.equal(scope.busy,false);
 console.log('PASS: JSX parse, both dispatch entry points, no submit until confirmed, first passenger, read-only role, stale error.');
})().catch(e=>{console.error(e);process.exitCode=1});
