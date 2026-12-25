const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.join(__dirname, '../..');
const read = name => fs.readFileSync(path.join(root,name),'utf8');
const walk = (dir) => fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
let tables=0;
for (const file of walk(root).filter(p=>/\.jsx$/.test(p))) {
  const src=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.JSX);
  assert.equal(src.parseDiagnostics.length,0,`JSX syntax: ${file}`);
  function visit(node) {
    if(ts.isJsxElement(node)&&node.openingElement.tagName.getText(src)==='Table'){
      tables++;
      const head=node.children.find(child=>ts.isJsxElement(child)&&child.openingElement.tagName.getText(src)==='TableHead');
      assert.ok(head,`Missing header: ${file}`);
      assert.match(head.getText(src),/table-row-number/,`Missing No. column: ${file}`);
    }
    ts.forEachChild(node,visit);
  }
  visit(src);
}
assert.ok(tables>=14);
const numberingCases = {
 'car/CarBookingTable.jsx': 'actualPage * size + index + 1',
 'components/DataTable.jsx': 'effectivePage * rowsPerPage + index + 1',
 'car/CarAssignmentsPage.jsx': 'tripPage.page * pageSize + index + 1',
 'car/CarDashboardPage.jsx': 'runningPage.page * tripSize + index + 1',
 'car/CarEmailPage.jsx': 'outboxView.page * outboxSize + index + 1',
};
for(const [file,expr] of Object.entries(numberingCases)) assert.ok(read(file).includes(expr),file);
assert.equal(JSON.parse(read('i18n/vi.json'))['No.'],'STT');
const booking=read('car/CarBookingTable.jsx');
assert.match(booking,/approvalHistory \? 124 : approvalView \? 284 : 300/);
assert.match(booking,/<TableCell>\{uiText\("Route"\)\}/);
assert.match(booking,/width: actionsWidth/);
assert.match(booking,/colSpan=\{7 \+ \(showRequester \? 1 : 0\)\}/);
assert.match(read('car/CarAssignmentsPage.jsx'),/colSpan=\{8\} sx=/);
assert.match(read('components/EmptyTable.jsx'),/headers\.filter\(label => !\["No\.", "STT", uiText\("No\."\)\]/);
console.log(`PASS: ${tables} table definitions audited, localized No./STT, paginated numbering, empty/expanded spans and compact booking action widths.`);
