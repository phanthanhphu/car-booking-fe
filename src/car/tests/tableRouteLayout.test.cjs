const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const file = name => fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const source = file('RouteDisplay.jsx').replace(/^import .*;$/gm,'').replace(/export default function /g,'function ').replace(/export function /g,'function ');
const split = file('locationDisplay.js').replace(/export /g,'');
const ctx={React:{createElement:(type,props,...children)=>({type,props:props||{},children})},Box:'Box',Typography:'Typography',Stack:'Stack',MyLocationOutlined:'MyLocationOutlined',LocationOnOutlined:'LocationOnOutlined',ArrowForwardOutlined:'ArrowForwardOutlined',ArrowDownward:'ArrowDownward'};
vm.createContext(ctx);
vm.runInContext(ts.transpileModule(split+'\n'+source+'\nresult=TableRoute({pickup:"Office A — Long pickup address",destination:"Office B — Long destination address"});meta=TableRouteMeta({leg:"One way",purpose:"Business"});',{compilerOptions:{jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022}}).outputText,ctx);
const flatten = x=>Array.isArray(x)?x.flatMap(flatten):x&&typeof x==='object'?[x,...flatten(x.children)]:[];
const nodes=flatten(ctx.result);assert.equal(ctx.result.props.sx.gridTemplateColumns,'minmax(0,1fr) 16px minmax(0,1fr)');
for(const address of ['Long pickup address','Long destination address']){const n=nodes.find(n=>n.type==='Typography'&&n.children.includes(address));assert.ok(n);assert.equal(n.props.sx.fontWeight,400);assert.equal(n.props.sx.WebkitLineClamp,2);assert.ok(nodes.some(n=>n.props.title?.includes(address)));}
assert.equal(ctx.meta.children[0],'One way · Business');
assert.match(file('MyCarBookingsPage.jsx'),/tableMinWidth=\{1640\} fixedLayout/);
for(const name of ['MyCarBookingsPage.jsx','CarBookingTable.jsx','CarAssignmentsPage.jsx','CarSchedulesPage.jsx','CarDashboardPage.jsx'])assert.match(file(name),/<TableRoute pickup=/);
console.log('PASS: table route horizontal, address weight and line cap, complete tooltip, single-line metadata, adoption across tables');
