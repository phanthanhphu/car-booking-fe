const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.join(__dirname,'../..');const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const css=read('index.css'),desktop=read('layout/DesktopWorkspace.css'),schedule=read('car/CarSchedulesPage.jsx');
assert.match(css,/\.MuiTableCell-root \{ overflow-wrap: break-word; word-break: normal; \}/);
assert.doesNotMatch(desktop,/\.MuiTableCell-root \{[^}]*overflow-wrap:\s*anywhere/);
assert.match(css,/\.MuiTableCell-root\.table-control-column \{[^}]*white-space: nowrap/);
assert.match(css,/\.MuiTableCell-root \.MuiFormControlLabel-root \{[^}]*width: max-content;[^}]*flex-wrap: nowrap;[^}]*white-space: nowrap/);
assert.match(css,/\.MuiFormControlLabel-root \.MuiSwitch-root \{ flex: 0 0 auto; \}/);
assert.match(css,/\.MuiFormControlLabel-root \.MuiFormControlLabel-label \{[^}]*min-width: max-content;[^}]*white-space: nowrap;[^}]*overflow-wrap: normal/);
assert.match(schedule,/<TableCell className="table-control-column"><FormControlLabel control=\{<Switch size="small" checked=\{r.emailNotificationEnabled\}/);
assert.match(schedule,/<TableCell className="table-control-column">\{r.deletedAt\?<Chip[^>]*\/>:<FormControlLabel control=\{<Switch size="small" checked=\{r.active\}/);
assert.match(schedule,/<TableContainer><Table size="small">/);
assert.match(schedule,/<\/TableBody><\/Table><\/TableContainer><\/DialogContent>/);
assert.match(schedule,/kind:'delete'/);assert.match(schedule,/label:tr\('History','Lịch sử'\)/);
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
let tables=0, controls=0;for(const file of walk(root).filter(f=>f.endsWith('.jsx'))){const ast=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.JSX);assert.equal(ast.parseDiagnostics.length,0,file);function visit(n){if(ts.isJsxElement(n)&&n.openingElement.tagName.getText(ast)==='Table'){tables++;const cells=n.getText(ast);controls+=(cells.match(/<Switch\b/g)||[]).length;assert.match(cells,/table-row-number/,file);}ts.forEachChild(n,visit);}visit(ast);}
assert.ok(tables>=15);assert.ok(controls>=4);
console.log(`PASS: ${tables} table definitions, ${controls} in-table switches, bilingual switch labels, intrinsic controls, no arbitrary word breaks on shared cells, scrollable generated trips, preserved action menu.`);
