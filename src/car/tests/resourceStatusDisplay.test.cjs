const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const vm = require('node:vm');
const file = path.join(__dirname, '../CarResourcesPage.jsx');
const source = fs.readFileSync(file, 'utf8');
const vi = JSON.parse(fs.readFileSync(path.join(__dirname, '../../i18n/vi.json'), 'utf8'));
const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JSX);
assert.deepEqual(sf.parseDiagnostics, []);
const declarations = sf.statements.filter(n => (ts.isVariableStatement(n) && n.declarationList.declarations.some(d => ['resourceStatuses','resourceStatusColors'].includes(d.name.getText(sf)))) || (ts.isFunctionDeclaration(n) && n.name?.text === 'ResourceStatusChip'));
assert.equal(declarations.length, 3);
let lang = 'vi';
const ctx = {React:{createElement:(type,props,...children)=>({type,props,children})},Chip:'Chip',CheckCircleOutlineOutlined:'CheckCircleOutlineOutlined',uiText:key=>lang==='vi'?(vi[key]||key):key};
vm.runInNewContext(ts.transpileModule(declarations.map(n=>n.getText(sf)).join('\n'), {compilerOptions:{jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022}}).outputText,ctx);
for (const [status,label,bg,color] of [['Available now','Sẵn sàng','#EAF8F1','#198754'],['On trip','Đang chạy','#E5EEF3','#2E5B7A'],['Reserved','Đã có lịch','#FFF4DE','#9A5B08'],['Inactive','Ngừng hoạt động','#F1F4F7','#62738A']]) {
 for (const language of ['vi','en']) {
  lang=language;
  const chip=ctx.ResourceStatusChip({status});
  assert.equal(chip.props.label,language==='vi'?label:status);
  assert.equal(chip.props.sx.bgcolor,bg);
  assert.equal(chip.props.sx.color,color);
  assert.equal(chip.props.sx.fontWeight,500);
  assert.equal(Boolean(chip.props.icon),status==='Available now');
 }
}
assert.equal((source.match(/<ResourceStatusChip status=\{r.resourceStatus\}\/>/g)||[]).length,2);
assert.match(source,/resourceStatuses\.map\(s=><MenuItem key=\{s\} value=\{s\}>\{uiText\(s\)\}/);
assert.match(source,/r\.resourceStatus===stateFilter/);
assert.match(source,/options: resourceStatuses/);
console.log('PASS: 4 statuses in 2 languages, soft colors, shared grid/table chip and language-independent filter values.');
