import assert from 'node:assert/strict';
import {buildCarReportExcel} from '../carReportExcel.js';

const statuses=['COMPLETED','IN_PROGRESS','ASSIGNED','PENDING_APPROVAL','APPROVED','REJECTED','UNABLE_TO_ASSIGN','CANCELLED','PENDING_ASSIGNMENT','DISPATCH_DRAFT','PENDING_DISPATCH_APPROVAL'];
for (const language of ['vi','en']) {
 const rows=statuses.map(status=>({status,passengers:2,roundTrip:true,pickupAt:'18/12/2026 08:00'}));
 const book=buildCarReportExcel(rows,{language,formatDateTime:String});
 const xml=new TextDecoder().decode(await book.arrayBuffer());
 const formats=[...xml.split('<cellXfs ')[1].split('</cellXfs>')[0].matchAll(/<xf [^>]*fillId="(\d+)"/g)].map(m=>Number(m[1]));
 const fills=[...xml.matchAll(/<fill>(.*?)<\/fill>/g)].map(m=>m[1]);
 const cells=[...xml.matchAll(/<c r="[A-Z]+(\d+)" s="(\d+)"/g)];
 assert.equal(cells.filter(m=>+m[1]>=3).length,19*rows.length);
 for(const [,row,id] of cells){
   const color=row==='2'?'233F56':'FFFFFF';
   assert.ok(fills[formats[id]].includes('FF'+color));
 }
 assert.ok(xml.includes('topLeftCell="C3"'));
}
