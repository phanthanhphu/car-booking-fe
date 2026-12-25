const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const source=read('TableControls.jsx').replace(/^import .*;$/gm,'').replace(/export /g,'');
const flat=x=>Array.isArray(x)?x.flatMap(flat):x&&typeof x==='object'?[x,...flat(x.children)]:[];
let vals=[],index=0,effects=[];
const ctx={React:{createElement:(type,props,...children)=>({type,props:props||{},children}),Fragment:'Fragment'},Box:'Box',Button:'Button',Dialog:'Dialog',DialogActions:'DialogActions',DialogContent:'DialogContent',DialogTitle:'DialogTitle',IconButton:'IconButton',Tooltip:'Tooltip',DeleteOutline:'DeleteOutline',Menu:'Menu',MenuItem:'MenuItem',Stack:'Stack',Typography:'Typography',MoreHorizRounded:'MoreHorizRounded',ExpandMoreRounded:'ExpandMoreRounded',tr:(en,vi)=>en,useLanguage:()=>{},useState:init=>{const i=index++;if(!(i in vals))vals[i]=init;return [vals[i],v=>vals[i]=v]},useRef:()=>({current:null}),useEffect:fn=>effects.push(fn)};
for(const icon of ['CallMergeOutlined','SwapHorizRounded','EditCalendarOutlined','UndoOutlined','PeopleAltOutlined','HistoryRounded','CancelOutlined','CloseRounded','InfoOutlined'])ctx[icon]=icon;
ctx.uiText=x=>x;
vm.createContext(ctx);vm.runInContext(ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022}}).outputText,ctx);
const render=(name,args)=>{index=0;effects=[];return ctx[name](args)};
assert.equal(ctx.tripPurposes([{purpose:'A'},{purpose:'A'},{purpose:'B'},{purpose:' '}]),'A\nB');
let called=0;const items=[false,{label:'Delete',kind:'delete',danger:true,onClick:()=>called++},{label:'History',disabled:true,onClick:()=>{}}];
assert.equal(render('MoreActions',{items:[false]}),null);
vals=[];let nodes=flat(render('MoreActions',{items}));assert.equal(nodes.filter(n=>n.type==='MenuItem').length,2);assert.equal(nodes.find(n=>n.type==='Menu').props.open,false);
nodes.find(n=>n.type==='IconButton').props.onClick({currentTarget:{}});nodes=flat(render('MoreActions',{items}));assert.equal(nodes.find(n=>n.type==='Menu').props.open,true);nodes.find(n=>n.type==='MenuItem').props.onClick();assert.equal(called,1);assert.equal(vals[0],null);assert.equal(nodes.filter(n=>n.type==='MenuItem')[1].props.disabled,true);
// A sole permitted delete uses the same callback directly, not a menu.
vals=[];nodes=flat(render('MoreActions',{items:[false,items[1],null]}));
assert.equal(nodes.filter(n=>n.type==='IconButton').length,1);
assert.equal(nodes.find(n=>n.type==='IconButton').props['aria-label'],'Delete');
assert.equal(nodes.find(n=>n.type==='IconButton').props.color,'error');
assert.ok(nodes.some(n=>n.type==='DeleteOutline'));
assert.ok(!nodes.some(n=>n.type==='Menu'||n.type==='Button'));
nodes.find(n=>n.type==='IconButton').props.onClick();assert.equal(called,2);
vals=[];nodes=flat(render('MoreActions',{items:[{...items[1],label:'Xóa yêu cầu',disabled:true}]}));
assert.equal(nodes.find(n=>n.type==='IconButton').props.disabled,true);
assert.equal(nodes.find(n=>n.type==='Tooltip').props.title,'Xóa yêu cầu');
// Every sole visible action is direct; cancellation is not a delete.
let cancelled=0;
vals=[];nodes=flat(render('MoreActions',{items:[false,{label:'Cancel request',danger:true,onClick:()=>cancelled++},null]}));
let direct=nodes.find(n=>n.type==='Button');assert.equal(direct.children[0],'Cancel request');assert.equal(direct.props.color,'error');assert.ok(!nodes.some(n=>n.type==='Menu'||n.type==='DeleteOutline'));direct.props.onClick();assert.equal(cancelled,1);
// Ordinary actions preserve label, optional icon, disabled state and callback.
vals=[];nodes=flat(render('MoreActions',{items:[{label:'Lịch sử',icon:'history-icon',disabled:true,onClick:()=>{}}]}));
direct=nodes.find(n=>n.type==='Button');assert.equal(direct.children[0],'Lịch sử');assert.equal(direct.props.color,'primary');assert.equal(direct.props.startIcon,'history-icon');assert.equal(direct.props.disabled,true);assert.ok(!nodes.some(n=>n.type==='Menu'));
vals=[{}];nodes=flat(render('MoreActions',{items:[{label:'History',onClick:()=>called++}]}));effects.forEach(fn=>fn());assert.equal(vals[0],null);nodes.find(n=>n.type==='Button').props.onClick();assert.equal(called,3);
// An open menu is reset if permissions/state leave only Delete.
vals=[{}];nodes=flat(render('MoreActions',{items:[items[1]]}));effects.forEach(fn=>fn());assert.equal(vals[0],null);
nodes=flat(render('MoreActions',{items}));assert.equal(nodes.find(n=>n.type==='Menu').props.open,false);
for(const [label,icon] of [['Merge into another assigned trip','CallMergeOutlined'],['Change car / driver','SwapHorizRounded'],['Adjust time','EditCalendarOutlined'],['Return to assignment','UndoOutlined']]){vals=[];const ns=flat(render('MoreActions',{items:[{label,onClick:()=>{}},{label:'History',onClick:()=>{}}]}));assert.ok(ns.some(n=>n.type===icon));}
vals=[true,false];nodes=flat(render('PurposeCell',{value:'Long reason\nwith detail'}));assert.equal(nodes.find(n=>n.type==='Typography').props.sx.WebkitLineClamp,2);nodes.find(n=>n.type==='Button').props.onClick();nodes=flat(render('PurposeCell',{value:'Long reason\nwith detail'}));assert.ok(nodes.some(n=>n.type==='Dialog'));assert.ok(nodes.some(n=>n.type==='Typography'&&n.children[0]==='Long reason\nwith detail'&&n.props.sx.whiteSpace==='pre-wrap'));
assert.equal(ctx.TableActions({children:'actions'}).props.sx.flexWrap,'nowrap');
for(const name of ['CarBookingTable.jsx','MyCarBookingsPage.jsx','CarAssignmentsPage.jsx','CarSchedulesPage.jsx','CarDashboardPage.jsx'])assert.match(read(name),/<PurposeCell value=/);
assert.match(read('CarAssignmentsPage.jsx'),/canDeleteRequest\(b,user\)&&\{label:uiText\('Delete request'\)/);assert.match(read('ManagerApprovalsPage.jsx'),/canDeleteRequest\(b,user\)&&\{label:uiText\('Delete request'\)/);
for(const name of ['ManagerApprovalsPage.jsx','CarAssignmentsPage.jsx','CarSchedulesPage.jsx']){const content=read(name);for(const m of content.matchAll(/label:(?:uiText\('Delete request'\)|tr\('Delete','Xóa'\)),([^}]+)}/g))assert.match(m[1],/kind:'delete'/);}
console.log('PASS: direct delete icon, disabled and localized delete, direct cancel/history and multi-action menu preserved, no-wrap actions, permitted menu items, menu closes on action, purpose two-line clamp and full-text dialog, grouped purposes');
