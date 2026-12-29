import form from './allowanceTemplate.js';
import { formatDateTime, formatDate } from '../utils/date.js';
import { policyZoneRates } from './allowanceZones.js';
import { cell, col, row, styles, detailHeight, lineCount, dateSerial, ns, decl, multiSheetWorkbook } from './carReportExcel.js';
import { buildDriverSummaryData, buildDriverSummarySheetXml } from './driverSummaryReport.js';

const {body,footer}=form;
const asExcel=v=>v ? dateSerial(v,formatDateTime) : null;
// Only internally generated formulas are written as formulas. All user strings are inline text.
const formula=(r,i,expr,style=body)=>`<c r="${col(i)}${r}" s="${style[i-1]}"><f>${expr}</f></c>`;
function tripRow(t,r){
  const ex=t.expenses||{};
  const num=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
  const values=[
    r-2,null,t.checkMark||null,t.driverPlain||null,asExcel(t.start),asExcel(t.end),t.driver,t.plate,t.route,t.people,t.detail,t.remarks,
    null,Number.isInteger(t.zone)?t.zone:null,null,null,null,
    num(ex.washingFee),num(ex.accommodationFee),num(ex.parkingFee),num(ex.botFee),num(ex.fuelFee),num(ex.fuelLiters),
    t.province||null,null
  ];
  const valid=`AND(ISNUMBER(E${r}),ISNUMBER(F${r}),F${r}&gt;=E${r})`;
  const bh=Number(t.blockHours)>0?Number(t.blockHours):6;
  const rates=policyZoneRates(t);
  const unitFormula=rates.reduceRight((acc,{zone,rate})=>`IF(N${r}=${zone},${rate},${acc})`,'""');
  // Template ignores fractional hours before rounding up to blockHours blocks.
  const calc={
    13:`IF(${valid},INT(ROUND((F${r}-E${r})*1440,0)/1440)+1,"")`,
    15:`IF(${valid},IF(N${r}="-",0,ROUNDUP(INT(ROUND((F${r}-E${r})*1440,0)/60)/${bh},0)),"")`,
    16:unitFormula,
    17:`IF(COUNT(O${r}:P${r})=2,O${r}*P${r},"")`,
    25:`IF(COUNT(Q${r}:V${r}),SUM(Q${r}:V${r}),"")`
  };
  let lines=1;
  const numericCols=new Set([1,5,6,14,18,19,20,21,22,23]);
  const cells=body.map((style,k)=>{
    const v=values[k], i=k+1;
    if(calc[i])return formula(r,i,calc[i]);
    if(typeof v==='string') lines=Math.max(lines,lineCount(v,form.widths[k]));
    return cell(r,i,v,style,numericCols.has(i)?'number':'text');
  });
  return row(r,cells,detailHeight(lines));
}
export function buildAllowanceExcel(trips,{from,to,language='vi',policies=[],fleetDrivers=[]}={}){
  if(!trips.length || trips.length>1048567)throw new RangeError('Invalid trip count');
  const english=language==='en';
  const period=[from && (english?'FROM ':'TỪ ')+formatDate(from),
    to && (english?'TO ':'ĐẾN ')+formatDate(to)].filter(Boolean).join(' ');
  const title=(english?'TRAVEL ALLOWANCE REPORT':'BÁO CÁO CÔNG TÁC PHÍ');
  const summary=[period,trips.length+(english?(trips.length===1?' trip':' trips'):' chuyến xe')].filter(Boolean).join('   |   ');
  const headings=form.headers[english?1:0];
  const total=trips.length+3,last=total-1;
  const rows=[row(1,body.map((_,i)=>cell(1,i+1,i===2?title:i===8?summary:null,i<8?1:2)),32),
    row(2,headings.map((v,i)=>cell(2,i+1,v,4)),34),
    ...trips.map((t,i)=>tripRow(t,i+3))];
  rows.push(row(total,footer.map((style,k)=>{
    const i=k+1,range=col(i)+'3:'+col(i)+last;
    if((i>=17 && i<=23)||i===25)return formula(total,i,`IF(SUBTOTAL(2,${range}),SUBTOTAL(9,${range}),"")`,footer);
    return cell(total,i,i===5?(english?'Prepared by':'Người lập bảng'):i===16?(english?'TOTAL':'TỔNG CỘNG'):'',style);
  }),23));
  const cols=form.widths.map((width,k)=>`<col min="${k+1}" max="${k+1}" width="${width}" customWidth="1" hidden="${k===1?1:0}"/>`).join('');
  const sheet=decl+`<worksheet xmlns="${ns}"><dimension ref="A1:Y${total+5}"/>
  <sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="2" topLeftCell="C3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
  <cols>${cols}</cols><sheetData>${rows.join('')}</sheetData><autoFilter ref="C2:Y${last}"/>
  <mergeCells count="4"><mergeCell ref="C1:H1"/><mergeCell ref="I1:M1"/><mergeCell ref="E${total}:G${total}"/><mergeCell ref="E${total+5}:G${total+5}"/></mergeCells>
  <pageSetup orientation="landscape" paperSize="8"/></worksheet>`;
  const sheet1Name=english?'1. Trip log':'1. Lịch xe';
  const sheet2Name=english?'2. Driver Summary':'2. Tổng hợp tài xế';
  const summaryData=buildDriverSummaryData(trips,policies,{fleetDrivers,from,to});
  const summaryXml=buildDriverSummarySheetXml(summaryData,{from,to,language,linkedSheetName:sheet1Name,tripEndRow:last});
  return multiSheetWorkbook([{name:sheet1Name,xml:sheet},{name:sheet2Name,xml:summaryXml}],styles());
}
