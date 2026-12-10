// Component-tree test: transpile the actual candidate render expression, with lightweight UI stubs.
// Run with NODE_PATH=$(npm root -g) node frontend/src/car/tests/sharedTripCardLayout.test.cjs
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../CarAssignmentsPage.jsx'),'utf8');
const sf=ts.createSourceFile('CarAssignmentsPage.jsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.JSX);
assert.deepEqual(sf.parseDiagnostics,[]);
let expression;
function visit(n){if(ts.isCallExpression(n)&&n.expression.getText(sf)==='candidates.map'&&n.getText(sf).includes('After joining'))expression=n.getText(sf);ts.forEachChild(n,visit);}
visit(sf);assert.ok(expression,'Selected details must be part of candidates.map');
const js=ts.transpileModule('result = '+expression,{compilerOptions:{jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022}}).outputText;
const trip=(key,total,seats,pickupAt,returnAt)=>({trip:{key,total,anchor:{id:key,vehicleId:key,driverId:key,assignedVehiclePlate:key,pickupLocation:'A',destination:'B'},members:[],window:{pickupAt,returnAt}},vehicle:{id:key,name:key,seats},fits:true,total:total+2});
const a=trip('Ford',2,15,'2026-12-03T10:30','2026-12-03T11:30'),b=trip('Innova',5,7,'2026-12-03T10:00','2026-12-03T11:00');
const flatten=x=>Array.isArray(x)?x.flatMap(flatten):x&&typeof x==='object'?[x,...flatten(x.children)]:[];
const nodes=(x,type)=>flatten(x).filter(n=>n.type===type);
const content=x=>Array.isArray(x)?x.map(content).join(' '):x&&typeof x==='object'?content(x.children):typeof x==='string'?x:'';
let calls=[];
function render(selected,overrides={}){
 const scope={React:{createElement:(type,props,...children)=>({type,props:props||{},children}),Fragment:'Fragment'},candidates:[a,b],selectedCandidate:selected,target:selected?.trip,targetVehicle:selected?.vehicle,drivers:[],members:[{id:'u',passengers:2,requesterName:'User'}],total:2,busy:false,joinReviewKey:'review',joinTimeChanged:selected===b,recurringConfirmed:false,combinedWindow:{},futureReservationJoin:false,joinActive:[],resourceAwaitingEnd:()=>false,conflicts:()=>false,capacityError:(n,s)=>n>s?'capacity':null,joinRequiresTimeReview:(_,t)=>t===b.trip,dateText:x=>x,compactSchedule:(a,b)=>`${a} → ${b}`,tr:(en,vi)=>en,uiText:x=>x,patch:(...args)=>calls.push(args),movingTrip:false,closeAction:()=>calls.push(['close']),switchTripMode:x=>calls.push(['mode',x]),resourceLockMessage:'locked',lockedJoin:true,joinDeparture:'',joinReturn:'',...overrides};
 for(const type of ['Box','ButtonBase','Stack','RadioButtonChecked','RadioButtonUnchecked','VehiclePhoto','Typography','Chip','RouteLine','LinearProgress','Divider','TextField','CompanyDateField','Alert','Capacity','ScheduleRounded','LockOutlined','Button','CheckCircleOutlineRounded'])scope[type]=type;
 vm.runInNewContext(js,scope);return scope.result;
}
function verify(cards,index,total,seats){
 assert.equal(nodes(cards,'Capacity').length,1);
 for(let i=0;i<cards.length;i++){assert.equal(nodes(cards[i],'Capacity').length,i===index?1:0);assert.equal(nodes(cards[i],'ButtonBase')[0].props['aria-pressed'],i===index);assert.equal(nodes(nodes(cards[i],'ButtonBase')[0],'Button').length,0);assert.equal(nodes(nodes(cards[i],'ButtonBase')[0],'Capacity').length,0);}
 const cap=nodes(cards[index],'Capacity')[0];assert.equal(cap.props.total,total);assert.equal(cap.props.vehicle.seats,seats);
}
let cards=render(a);verify(cards,0,4,15);assert.match(content(cards[0]),/Same pickup and arrival times/);assert.doesNotMatch(content(cards[1]),/Same pickup and arrival times/);
calls=[];nodes(cards[1],'ButtonBase')[0].props.onClick();assert.deepEqual(calls,[['targetBookingId','Innova']]);
cards=render(b);verify(cards,1,7,7);assert.match(content(cards[1]),/Fixed schedule after joining/);assert.doesNotMatch(content(cards[0]),/Fixed schedule after joining/);
calls=[];nodes(cards[1],'Button').find(n=>content(n)==='Agree to this trip time').props.onClick();assert.deepEqual(calls,[['joinReviewedKey','review']]);
cards=render(b,{recurringConfirmed:true});assert.match(content(cards[1]),/Time accepted/);const undo=nodes(cards[1],'Alert').find(n=>n.props.action).props.action;calls=[];undo.props.onClick();assert.deepEqual(calls,[['joinReviewedKey','']]);
assert.equal(nodes(render(null),'Capacity').length,0);
assert.equal(nodes(render(b,{busy:true})[1],'ButtonBase')[0].props.disabled,true);
assert.ok(nodes(render(b,{combinedWindow:null})[1],'Button').find(n=>content(n)==='Agree to this trip time').props.disabled);
assert.match(content(render(a,{resourceAwaitingEnd:()=>true})[0]),/locked/);
assert.match(content(render(b,{conflicts:()=>true})[1]),/Car or driver is busy/);
assert.equal(nodes(render(a,{joinReviewKey:''})[0],'CompanyDateField').length,2);
console.log('PASS: selected Ford, switch to Innova, capacity ownership, same/different schedule, accept/undo, no selection, busy, invalid schedule, resource lock, conflict, nested button prevention.');
