const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const root=path.resolve(__dirname,'../..');
const translations=JSON.parse(fs.readFileSync(path.join(root,'i18n/vi.json'),'utf8'));
const source=fs.readFileSync(path.join(root,'i18n/language.js'),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
const accessExports={};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root,'constants/access.js'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:accessExports});
const exportsObj={};vm.runInNewContext(js,{exports:exportsObj,require:id=>id==='react'?{useSyncExternalStore:()=>{}}:id==='./vi.json'?translations:id==='../constants/access.js'?accessExports:(()=>{throw Error(id)})()});
const {t,setLanguage,roleLabel}=exportsObj;
assert.equal(roleLabel('CAR_MANAGER'),'Car Dispatch Manager');setLanguage('vi');assert.equal(roleLabel('CAR_MANAGER'),'Trưởng bộ phận điều phối');setLanguage('en');
for(const [old,expected] of [['Vehicle Management','Car Management'],['Available vehicles now','Available cars now'],['Vehicle / Driver','Car / Driver'],['Vehicle','Car'],['Vehicles','Cars'],['Add Vehicle','Add Car']]){assert.equal(t(old),expected);assert.equal(t(expected),expected);assert.ok(translations[expected]);setLanguage('vi');assert.equal(t(old),translations[old]);assert.equal(t(expected),translations[old]);setLanguage('en');}
const oldCapacity='Not enough seats. This trip requires 9 seats, but the selected vehicle has only 7 seats. Please select a larger vehicle.';const newCapacity=oldCapacity.replaceAll('vehicle','car');assert.equal(t(oldCapacity),newCapacity);assert.equal(t(newCapacity),newCapacity);setLanguage('vi');assert.match(t(oldCapacity),/Chuyến cần 9 ghế, xe đã chọn chỉ có 7 ghế/);assert.equal(t(newCapacity),t(oldCapacity));setLanguage('en');
for(const text of ['/car-resources/vehicles','vehicleId','assignedVehicleName','Vehicle Logistics Co.','{vehicle}'])assert.equal(t(text),text);
console.log('Car terminology and legacy translation compatibility: PASS');
