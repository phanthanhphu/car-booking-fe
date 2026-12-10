const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const read = p => fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const code = read('../components/EmptyTable.jsx').replace(/^import .*;$/gm,'').replace(/export (default )?function /g,'function ');
const ctx={React:{createElement:(type,props,...children)=>({type,props:props||{},children})},uiText:x=>x,useLanguage:()=>{}};
for(const n of ['Table','TableBody','TableCell','TableContainer','TableHead','TableRow','Typography','Skeleton'])ctx[n]=n;
vm.createContext(ctx);vm.runInContext(ts.transpileModule(code,{compilerOptions:{jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022}}).outputText,ctx);
const flat=x=>Array.isArray(x)?x.flatMap(flat):x&&typeof x==='object'?[x,...flat(x.children)]:[];
const table=ctx.EmptyTable({headers:['Route','Purpose','Action'],message:'No trips'});
const nodes=flat(table);assert.equal(nodes.filter(n=>n.type==='TableHead').length,1);assert.equal(nodes.filter(n=>n.type==='TableCell').length,3);assert.ok(nodes.some(n=>n.type===ctx.EmptyTableRow&&n.props.colSpan===3));
for(const loading of [true,false]){const row=ctx.EmptyTableRow({colSpan:3,message:'No trips',loading});const n=flat(row);assert.equal(row.type,'TableRow');assert.equal(n.find(x=>x.type==='TableCell').props.colSpan,3);assert.equal(n.find(x=>x.type==='Typography').children[0],loading?'Loading records…':'No trips');assert.equal(n.some(x=>x.type==='Skeleton'),loading);}
const booking=read('CarBookingTable.jsx');assert.match(booking,/mobile && !loading && current.length > 0/);assert.match(booking,/<TableBody>\{\(loading \|\| !current.length\) && <EmptyTableRow/);assert.match(booking,/colSpan=\{6 \+ \(showRequester \? 1 : 0\)\}/);
assert.match(read('MyCarBookingsPage.jsx'),/<DataTable rows=\{upcoming\} loading=\{loading\} searchable=\{false\}/);
assert.match(read('CarSchedulesPage.jsx'),/<TableBody>\{!occurrences\?\.rows.length&&<EmptyTableRow colSpan=\{6\}/);
for(const name of ['CarAssignmentsPage.jsx','CarDashboardPage.jsx','CarResourcesPage.jsx','PassengerList.jsx'])assert.match(read(name),/<EmptyTable headers=/);
console.log('PASS: table headers persist, empty/loading row spans columns, wired to affected screens.');
