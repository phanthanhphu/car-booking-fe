const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),vm=require('node:vm');
(async()=>{
const utils=await import('../carTripUtils.js'),date=await import('../../utils/date.js');
const src=fs.readFileSync(path.join(__dirname,'../JoinScheduleDialog.jsx'),'utf8');
const sf=ts.createSourceFile('JoinScheduleDialog.jsx',src,ts.ScriptTarget.Latest,true,ts.ScriptKind.JSX);assert.equal(sf.parseDiagnostics.length,0);
const code=ts.transpileModule(src.replace(/^import .*;$/gm,'').replace('export function','function')+'\nresult=JoinScheduleDialog;', {compilerOptions:{jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022}}).outputText;
const tomorrow=date.toLocalInput(Date.now()+3*86400000).slice(0,10),t=(h)=>`${tomorrow}T${h}:00:00`;
const target={id:'t',requesterId:'r1',status:'ASSIGNED',vehicleId:'v',driverId:'d',pickupLocation:'A',destination:'B',pickupAt:t('10'),returnAt:t('11'),passengers:1,passengerDetails:[{employeeId:'a',fullName:'A'}]};
const incoming={...target,id:'i',requesterId:'r2',status:'APPROVED',vehicleId:null,driverId:null,pickupAt:t('14'),returnAt:t('15'),passengerDetails:[{employeeId:'b',fullName:'B'}]};
const v={id:'v',active:true,seats:4},drivers=[{id:'d',active:true}];
const flatten=x=>Array.isArray(x)?x.flatMap(flatten):x&&typeof x==='object'?[x,...flatten(x.children)]:[];
const label=x=>Array.isArray(x)?x.map(label).join(''):x&&typeof x==='object'?label(x.children):typeof x==='string'?x:'';
function render({choice='target',accepted=false,start=t('16'),end=t('17'),source=incoming,dest=target,extra=[]}={}){
let idx=0,called=[];const state=[choice,start,end,accepted];const scope={...utils,...date,tr:en=>en,useLanguage:()=>{},dateText:x=>x,useState:()=>[state[idx++],()=>{}],React:{createElement:(type,props,...children)=>({type,props:props||{},children})}};
for(const c of ['Alert','Button','Dialog','DialogActions','DialogContent','DialogTitle','FormControlLabel','Checkbox','Radio','RadioGroup','Stack','Typography','Box','CompanyDateField'])scope[c]=c;
vm.runInNewContext(code,scope);const candidate={trip:utils.groupTrips([dest])[0],vehicle:v,total:2};const result=scope.result({members:[source],candidate,active:[dest,...extra],drivers,busy:false,onClose:()=>{},onConfirm:x=>called.push(x),onSeparate:(...x)=>called.push(x),onReviewPassengers:()=>{}});const nodes=flatten(result);return {nodes,called,confirm:nodes.find(n=>n.type==='Button'&&label(n)==='Confirm time'),separate:nodes.find(n=>n.type==='Button'&&label(n)==='Create separate trip')};}
let r=render();assert.equal(r.confirm.props.disabled,true);assert.equal(r.nodes.filter(n=>n.type==='FormControlLabel'&&n.props.value).length,3);
r=render({accepted:true});assert.equal(r.confirm.props.disabled,false);r.confirm.props.onClick();assert.equal(r.called[0].pickupAt,target.pickupAt);assert.equal(r.called[0].changed,false);
r=render({choice:'incoming',accepted:true});assert.equal(r.confirm.props.disabled,false);r.confirm.props.onClick();assert.equal(r.called[0].pickupAt,incoming.pickupAt);assert.equal(r.called[0].changed,true);
r=render({choice:'custom',accepted:true});assert.equal(r.nodes.filter(n=>n.type==='CompanyDateField').length,2);assert.equal(r.confirm.props.disabled,false);r.confirm.props.onClick();assert.equal(r.called[0].pickupAt,t('16'));
r=render({choice:'custom',accepted:true,end:t('15')});assert.equal(r.confirm.props.disabled,true);
r=render({choice:'incoming',source:{...incoming,passengerDetails:target.passengerDetails},accepted:true});assert.equal(r.confirm.props.disabled,true);assert.equal(r.separate.props.disabled,false);assert.ok(r.nodes.some(n=>n.type==='Alert'&&n.props.severity==='error'));
r=render({choice:'incoming',accepted:true,dest:{...target,recurringScheduleId:'s',allowSharedTrip:true}});assert.equal(r.confirm.props.disabled,true);
const approved={...target,dispatchApprovalPending:false,dispatchDraft:false,dispatchEverApproved:true,dispatchReviewedAt:t('08'),dispatchReviewedById:'manager'};
r=render({accepted:true,dest:approved});assert.equal(r.confirm.props.disabled,false);assert.ok(r.nodes.some(n=>n.type==='Alert'&&n.props.severity==='success'&&label(n).includes('without another dispatch approval')));
r=render({accepted:true,dest:{...approved,dispatchDraft:true}});assert.ok(!r.nodes.some(n=>n.type==='Alert'&&n.props.severity==='success'));
r=render({accepted:true,dest:approved,choice:'incoming'});assert.ok(!r.nodes.some(n=>n.type==='Alert'&&n.props.severity==='success'));
const trip=utils.groupTrips([approved])[0],reuse=(source=incoming, dest=trip, start=target.pickupAt,end=target.returnAt,keys)=>utils.canReuseJoinApproval([source],dest,start,end,keys);
assert.equal(reuse(),true);assert.equal(reuse({...incoming,destination:'C'}),false);assert.equal(reuse({...incoming,specialRequest:true}),false);assert.equal(reuse({...incoming,operationalDispatchRequest:true}),false);
for(const patch of [{dispatchEverApproved:false},{dispatchReviewedById:null},{dispatchReviewedAt:null},{dispatchDraft:true},{dispatchApprovalPending:true},{status:'IN_PROGRESS'},{startedAt:t('10')}])assert.equal(reuse(incoming,utils.groupTrips([{...approved,...patch}])[0]),false);
assert.equal(reuse(incoming,trip,incoming.pickupAt,incoming.returnAt),false);
console.log('PASS: three schedule choices, explicit acceptance, duplicate block, separate trip, fixed recurring window and invalid time.');
})().catch(e=>{console.error(e);process.exitCode=1;});
