import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../layout/DashboardLayout.jsx',import.meta.url),'utf8');
const permanent=source.match(/<Drawer\s+variant="permanent"[\s\S]*?>\{drawer\}<\/Drawer>/)?.[0];
const temporary=source.match(/<Drawer\s+variant="temporary"[\s\S]*?>\{drawer\}<\/Drawer>/)?.[0];
for (const drawer of [permanent,temporary]) {
  assert.ok(drawer);
  assert.match(drawer,/['"]& \.MuiDrawer-paper['"]:\s*\{[^}]*borderRadius: '0px'/);
  assert.doesNotMatch(drawer,/border(?:Top|Bottom)(?:Left|Right)Radius/);
}
assert.match(source,/<AppBar[\s\S]*?borderRadius: '0px'[\s\S]*?<Toolbar/);
console.log('PASS: square outer sidebar and app bar; both drawer variants');
