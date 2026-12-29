import test from 'node:test';
import assert from 'node:assert/strict';
import {filterReport,optionsFor,allowanceTrips,resetFilters} from '../reportData.js';
import {buildAllowanceExcel} from '../allowanceExcel.js';
import {buildDriverSummaryData,buildDriverSummaryExcel} from '../driverSummaryReport.js';
import {formatVndInput,parseVndInput} from '../allowanceZones.js';

const a={id:'1',tripId:'trip',pickupAt:'2026-12-16T17:00:00Z',startedAt:'2026-12-17T00:05:00',completedAt:'2026-12-17T06:35:00',status:'COMPLETED',driverId:'d',assignedDriverName:'Đỗ Tân',assignedVehiclePlate:'83A-01234',vehicleId:'v',passengerDetails:[{fullName:'An'}],purpose:'=1+2'};
const b={...a,id:'2',pickupAt:'2026-12-17T23:59:59',passengerDetails:[{fullName:'Bình'}]};
const c={...a,id:'3',tripId:'trip2',pickupAt:'2026-12-18T00:00:00',driverId:'x',vehicleId:'y',status:'ASSIGNED',completedAt:null};
const rows=[a,b,c];
test('Inclusive pickup dates in Vietnam, open bounds and missing dates',()=>{
 assert.deepEqual(filterReport([...rows,{}],{from:'2026-12-17',to:'2026-12-17'}),[a,b]);
 assert.deepEqual(filterReport(rows,{to:'2026-12-17'}),[a,b]);
 assert.deepEqual(filterReport(rows,{from:'2026-12-18'}),[c]);
 assert.deepEqual(filterReport(rows,{from:'2026-12-18',to:'2026-12-17'}),[]);
 assert.deepEqual(filterReport(rows,resetFilters),rows);
});
test('Vehicle, driver, search and status intersect',()=>{
 const vehicle=optionsFor([a],'vehicle')[0][0],driver=optionsFor([a],'driver')[0][0];
 assert.deepEqual(filterReport(rows,{vehicle,driver,search:'do tan',status:'COMPLETED'}),[a,b]);
 assert.deepEqual(filterReport(rows,{vehicle,status:'ASSIGNED'}),[]);
 assert.deepEqual(filterReport(rows,{search:'01234'}),rows);
});
test('Consolidate by trip, exclude deleted and open legs, keep separate return IDs',()=>{
 const trips=allowanceTrips([...rows,{...a,id:'4',tripId:'deleted',adminDeletedAt:'2026-12-19'}]);
 assert.equal(trips.length,1);
 assert.equal(trips[0].people,'An\nBình');
 assert.equal(allowanceTrips([a,{...b,tripId:'return',parentRequestId:'1'}]).length,2);
 assert.equal(allowanceTrips([{...a,passengerDetails:[],requesterName:'X',startedAt:null}])[0].start,null);
});
test('Template has no external links or injected formulas',async()=>{
 const bytes=await buildAllowanceExcel(allowanceTrips(rows)).arrayBuffer();
 const xml=new TextDecoder().decode(bytes);
 assert.match(xml,/1. Lịch xe/);
 assert.match(xml,/C2:Y3/);
 assert.match(xml,/>=1\+2<\/t>/);
 assert.ok(!xml.includes('externalLink'));
 assert.ok(!xml.includes('VLOOKUP'));
 assert.throws(()=>buildAllowanceExcel([]));
});
test('Passenger list uses the manifest, retaining distinct passengers with the same name',()=>{
 const trip=allowanceTrips([{...a,requesterName:'Not travelling',passengerDetails:[
   {fullName:'An',employeeId:'01'},{fullName:'An',employeeId:'02'}]},
   {...b,passengerDetails:[{fullName:'An',employeeId:'01'},{fullName:'Bình'}]}])[0];
 assert.equal(trip.people,'An\nAn\nBình');
 assert.equal(allowanceTrips([{...a,passengerDetails:null,requesterName:'Not travelling'}])[0].people,'');
});
for (const language of ['vi','en']) test('Single header and correct first row: '+language,async()=>{
 const opts={language,from:'2026-12-01',to:'2026-12-31'};
 const xml=new TextDecoder().decode(await buildAllowanceExcel(allowanceTrips([a]),opts).arrayBuffer());
 const vi=['KIỂM TRA','KHÁCH/HÀNG HOÁ','BÁO CÁO CÔNG TÁC PHÍ','Người lập bảng','1. Lịch xe','TỪ 01/12/2026'];
 const en=['CHECK','Items','LICENSE PLATE','Business allowance','Unit amount/ block','BOT, others','TRAVEL ALLOWANCE REPORT','Prepared by','1. Trip log','FROM 01/12/2026'];
 for(const label of language==='en'?en:vi)assert.ok(xml.includes(label));
 for(const label of language==='en'?vi:en)assert.ok(!xml.includes(label));
 assert.match(xml,/min="3" max="3" width="16"/);
 assert.ok(xml.includes('SUBTOTAL(9,Q3:Q3)'));
 assert.ok(xml.includes('topLeftCell="C3"'));
 assert.ok(xml.includes('ISNUMBER(E3)'));
});
test('Resolves highest zone, province, ASCII driver name and expenses into Excel columns',async()=>{
 const locs=[{id:'loc1',name:'Văn Phòng Sóc Trăng',address:'BSL',province:'Sóc Trăng',zone:0},{id:'loc2',name:'HCM',address:'Quận 1',province:'HCM',zone:3}];
 const withRoute={...a,pickupLocationId:'loc1',destinationId:'loc2',pickupLocation:'Văn Phòng Sóc Trăng',destination:'HCM',
  expenses:{washingFee:50000,accommodationFee:300000,parkingFee:20000,botFee:70000,fuelFee:500000,fuelLiters:22.5}};
 const trips=allowanceTrips([withRoute],locs);
 assert.equal(trips[0].driverPlain,'Do Tan');
 assert.equal(trips[0].province,'HCM');
 assert.equal(trips[0].zone,3);
 assert.equal(trips[0].expenses.botFee,70000);
 const xml=new TextDecoder().decode(await buildAllowanceExcel(trips).arrayBuffer());
 assert.ok(xml.includes('<c r="D3"'));
 assert.ok(xml.includes('>Do Tan</t>'));
 assert.ok(xml.includes('<c r="N3"') && xml.includes('<v>3</v>'));
 assert.ok(xml.includes('<c r="R3"') && xml.includes('<v>50000</v>'));
 assert.ok(xml.includes('<c r="U3"') && xml.includes('<v>70000</v>'));
 assert.ok(xml.includes('<c r="W3"') && xml.includes('<v>22.5</v>'));
 assert.ok(xml.includes('<c r="X3"') && xml.includes('>HCM</t>'));
});
test('Applies effective-dated DATA policies per trip date (zone and unit rates)',async()=>{
 const policies=[
  {id:'p2026',name:'2026',effectiveFrom:'2026-01-01',effectiveTo:null,blockHours:6,zone1Rate:60000,zone2Rate:65000,zone3Rate:80000,
   provinces:[{province:'Sóc Trăng',zone:0},{province:'Bến Tre',zone:2}]},
  {id:'p2023',name:'2023',effectiveFrom:'2023-08-01',effectiveTo:'2025-12-31',blockHours:6,zone1Rate:45000,zone2Rate:50000,zone3Rate:60000,
   provinces:[{province:'Sóc Trăng',zone:0},{province:'Bến Tre',zone:1}]}
 ];
 const locs=[{id:'st',name:'BSL',province:'Sóc Trăng'},{id:'bt',name:'Bến Tre',province:'Bến Tre'}];
 const oldTrip={...a,id:'old',tripId:'t-old',startedAt:'2025-11-10T07:00:00',completedAt:'2025-11-10T15:00:00',pickupLocationId:'st',destinationId:'bt'};
 const newTrip={...a,id:'new',tripId:'t-new',startedAt:'2026-12-10T07:00:00',completedAt:'2026-12-10T15:00:00',pickupLocationId:'st',destinationId:'bt'};
 const trips=allowanceTrips([oldTrip,newTrip],locs,policies);
 assert.equal(trips[0].zone,1);
 assert.equal(trips[0].zone1Rate,45000);
 assert.equal(trips[1].zone,2);
 assert.equal(trips[1].zone2Rate,65000);
 const xml=new TextDecoder().decode(await buildAllowanceExcel(trips).arrayBuffer());
 assert.ok(xml.includes('IF(N3=1,45000,IF(N3=2,50000,IF(N3=3,60000,"")))'));
 assert.ok(xml.includes('IF(N4=1,60000,IF(N4=2,65000,IF(N4=3,80000,"")))'));
});
test('Supports custom dynamic zones beyond Zone 3 (e.g. Zone 4)',async()=>{
 const policies=[{
  id:'p4',name:'2027',effectiveFrom:'2027-01-01',effectiveTo:null,blockHours:6,
  zoneRates:[{zone:1,rate:60000},{zone:2,rate:65000},{zone:3,rate:80000},{zone:4,rate:110000}],
  provinces:[{province:'Sóc Trăng',zone:0},{province:'Đà Nẵng',zone:4}]
 }];
 const locs=[{id:'st',name:'BSL',province:'Sóc Trăng'},{id:'dn',name:'Đà Nẵng',province:'Đà Nẵng'}];
 const trip4={...a,id:'z4',tripId:'t-z4',startedAt:'2027-02-10T07:00:00',completedAt:'2027-02-10T15:00:00',pickupLocationId:'st',destinationId:'dn'};
 const trips=allowanceTrips([trip4],locs,policies);
 assert.equal(trips[0].zone,4);
 const xml=new TextDecoder().decode(await buildAllowanceExcel(trips).arrayBuffer());
 assert.ok(xml.includes('IF(N3=1,60000,IF(N3=2,65000,IF(N3=3,80000,IF(N3=4,110000,""))))'));
});
test('Does not apply policy rates to trips before effectiveFrom or after effectiveTo (e.g. 27/08/2025 -> 01/01/2026)',async()=>{
 const policies=[{
  id:'p-bound',name:'Bounded 27/08->01/01',effectiveFrom:'2025-08-27',effectiveTo:'2026-01-01',blockHours:6,
  zoneRates:[{zone:1,rate:60000},{zone:2,rate:65000},{zone:3,rate:80000}],
  provinces:[{province:'Sóc Trăng',zone:0},{province:'HCM',zone:3}]
 }];
 const locs=[{id:'st',name:'BSL',province:'Sóc Trăng'},{id:'hcm',name:'HCM',province:'HCM'}];
 const mk=(id,day)=>({...a,id,tripId:'t-'+id,startedAt:day+'T07:00:00',completedAt:day+'T15:00:00',pickupLocationId:'st',destinationId:'hcm'});
 const trips=allowanceTrips([mk('before','2025-08-26'),mk('start','2025-08-27'),mk('end','2026-01-01'),mk('after','2026-01-02')],locs,policies);
 assert.equal(trips[0].hasPolicy,false);
 assert.deepEqual(trips[0].zoneRates,[]);
 assert.equal(trips[1].hasPolicy,true);
 assert.equal(trips[1].zone3Rate,80000);
 assert.equal(trips[2].hasPolicy,true);
 assert.equal(trips[2].zone3Rate,80000);
 assert.equal(trips[3].hasPolicy,false);
 assert.deepEqual(trips[3].zoneRates,[]);
});
test('Formats and parses VND currency inputs cleanly',()=>{
 assert.equal(formatVndInput(100000),'100.000');
 assert.equal(formatVndInput('450000'),'450.000');
 assert.equal(formatVndInput('0'),'0');
 assert.equal(formatVndInput(''),'');
 assert.equal(parseVndInput('1.250.000 VNĐ'),'1250000');
 assert.equal(parseVndInput('00050.000'),'50000');
 assert.equal(parseVndInput(''),'');
});
test('Builds Driver x Province trip & day summary and linked 2-sheet Excel',async()=>{
 const locs=[{id:'st',name:'BSL',province:'Sóc Trăng'},{id:'hcm',name:'HCM',province:'HCM'},{id:'ct',name:'Cần Thơ',province:'Cần Thơ'}];
 const t1={...a,id:'s1',tripId:'ts1',assignedDriverName:'Đỗ Tân',startedAt:'2026-12-10T07:00:00',completedAt:'2026-12-11T15:00:00',pickupLocationId:'st',destinationId:'hcm'};
 const t2={...a,id:'s2',tripId:'ts2',assignedDriverName:'Đỗ Tân',startedAt:'2026-12-12T08:00:00',completedAt:'2026-12-12T12:00:00',pickupLocationId:'st',destinationId:'ct'};
 const trips=allowanceTrips([t1,t2],locs,[]);
 const summary=buildDriverSummaryData(trips);
 assert.equal(summary.drivers.length,1);
 assert.equal(summary.drivers[0].totalTrips,2);
 assert.equal(summary.drivers[0].tripsByProvince['HCM'],1);
 assert.equal(summary.drivers[0].tripsByProvince['Cần Thơ'],1);
 assert.equal(summary.drivers[0].daysByProvince['HCM'],2);
 assert.equal(summary.drivers[0].daysByProvince['Cần Thơ'],1);
 assert.equal(summary.grandDays,3);
 const multiXml=new TextDecoder().decode(await buildAllowanceExcel(trips).arrayBuffer());
 assert.ok(multiXml.includes('1. Lịch xe'));
 assert.ok(multiXml.includes('2. Tổng hợp tài xế'));
 assert.ok(multiXml.includes("COUNTIFS('1. Lịch xe'!$G$3:$G$4"));
 assert.ok(multiXml.includes("SUMIFS('1. Lịch xe'!$M$3:$M$4"));
 const standaloneXml=new TextDecoder().decode(await buildDriverSummaryExcel(trips,{language:'en'}).arrayBuffer());
 assert.ok(standaloneXml.includes('Driver Summary'));
 assert.ok(standaloneXml.includes('NUMBER OF BUSINESS TRIPS'));
});
