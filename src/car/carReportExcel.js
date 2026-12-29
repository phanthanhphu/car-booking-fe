// Excel export for CarReportsPage. No external dependencies; all user data is
// written as typed values or inline strings, never as spreadsheet formulas.
const groups = [
  ['Request & route','Yêu cầu và hành trình',[
    ['requesterName','Requester','Người đặt xe',22],
    ['status','Status','Trạng thái',21,'status'],
    ['pickupLocation','Pickup location','Điểm đón',20],
    ['destination','Destination','Điểm đến',20],
    ['tripRoute','Itinerary','Lộ trình thực tế',28],
    ['roundTrip','Round trip','Khứ hồi',12,'yesno'],
    ['passengers','Passengers','Số hành khách',14,'number'],
    ['purpose','Purpose','Mục đích',26],
    ['pickupAt','Planned pickup','Giờ đón dự kiến',20,'date'],
    ['returnAt','Planned arrival','Giờ đến dự kiến',20,'date'],
  ]],
  ['Dispatch & execution','Điều phối và thực hiện',[
    ['assignedVehicleName','Vehicle','Tên xe',20],
    ['assignedVehiclePlate','License plate','Biển số xe',16],
    ['assignedDriverName','Driver','Tài xế',22],
    ['actualStart','Actual start','Giờ khởi hành thực tế',20,'date'],
    ['actualEnd','Actual end','Giờ kết thúc thực tế',20,'date'],
  ]],
  ['Approval & notes','Phê duyệt và ghi chú',[
    ['managerEmail','Manager email','Email cấp trên',26],
    ['approvedAt','Approved at','Thời điểm duyệt',20,'date'],
    ['notes','Notes / Reason','Ghi chú / Lý do',32],
  ]],
];
export const reportColumns = [['#','No.','STT',9,'number'],...groups.flatMap(g=>g[2])];
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pkg='http://schemas.openxmlformats.org/package/2006/relationships';
const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
// Strip XML 1.0 forbidden controls; preserve Unicode and literal spreadsheet text.
const xml = value => String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g,'\uFFFD').slice(0,32767).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const col = n => {let s='';while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26);}return s;};
const cell=(r,c,value,style,type='text')=>{
  const a=`r="${col(c)}${r}" s="${style}"`;
  if(value===null||value===undefined||value==='')return `<c ${a}/>`;
  if(type==='number'&&typeof value==='number'&&Number.isFinite(value))return `<c ${a} t="n"><v>${value}</v></c>`;
  if(type==='bool'&&typeof value==='boolean')return `<c ${a} t="b"><v>${+value}</v></c>`;
  return `<c ${a} t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
};
const mergedCells=(r,start,end,value,style)=>Array.from({length:end-start+1},(_,i)=>cell(r,start+i,i===0?value:null,style));
const row=(n,cells,height)=>`<row r="${n}" ht="${height}" customHeight="1">${cells.join('')}</row>`;
const dateSerial=(value,formatDateTime)=>{
  if(!value)return null;
  const formatted=formatDateTime(value);
  const m=/^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})$/.exec(formatted);
  if(!m)return String(value);
  const [,d,mo,y,h,mi]=m;
  const utc=Date.UTC(+y,+mo-1,+d,+h,+mi);
  return Number.isFinite(utc)?(utc-Date.UTC(1899,11,30))/86400000:String(value);
};
// Both exports use the same compact title, header and white detail styles.
export function detailHeight(lines) {
  return Math.min(409,Math.max(21,lines*14+5));
}
export function lineCount(value,width) {
  return String(value).slice(0,32767).split(/\r?\n/).reduce((n,line)=>
    n+Math.max(1,Math.ceil(line.length/Math.max(4,width*0.9))),0);
}
const font=(color,size=11,bold=false)=>`<font>${bold?'<b/>':''}<sz val="${size}"/><color rgb="FF${color}"/><name val="Calibri"/><family val="2"/></font>`;
const fill=color=>`<fill><patternFill patternType="solid"><fgColor rgb="FF${color}"/><bgColor indexed="64"/></patternFill></fill>`;
const xf=(fontId,fillId,borderId=0,align='left',numFmtId=0)=>`<xf numFmtId="${numFmtId}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"${numFmtId?' applyNumberFormat="1"':''}><alignment horizontal="${align}" vertical="center" wrapText="1"/></xf>`;
export const styles=()=>decl+`<styleSheet xmlns="${ns}"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy hh:mm"/><numFmt numFmtId="165" formatCode="#,##0.000"/></numFmts><fonts count="5">${[font('24394B',10),font('233F56',14,true),font('566979',10,true),font('24394B',10,true),font('FFFFFF',10,true)].join('')}</fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${['FFFFFF','233F56'].map(fill).join('')}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFDCE5EC"/></left><right style="thin"><color rgb="FFDCE5EC"/></right><top style="thin"><color rgb="FFDCE5EC"/></top><bottom style="thin"><color rgb="FFDCE5EC"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="14">${[
 xf(0,0),xf(1,2),xf(2,2,0,'right'),xf(3,2,1),xf(4,3,1,'center'),xf(0,2),
 xf(0,2,1),xf(0,2,1,'center'),xf(0,2,1,'center',164),xf(0,2,1,'center',1),
 xf(0,2,1,'right',3),xf(0,2,1,'right',165),xf(3,2,1,'right',3),xf(3,2,1,'right',165)
].join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
const enc=new TextEncoder();
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
const crc32=bytes=>{let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;};
// ZIP store method (standard OOXML package). Avoid ZIP64/unsupported sizes.
function zipStore(files){
  const local=[],central=[];let offset=0,centralSize=0;
  for(const [path,content] of Object.entries(files)){
    const name=enc.encode(path),data=enc.encode(content),crc=crc32(data);
    if(data.length>0xffffffff||offset+30+name.length+data.length>0xffffffff)throw new Error('Excel report is too large. Please narrow the report filter.');
    const h=new Uint8Array(30+name.length),v=new DataView(h.buffer);
    v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(12,0x21,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,name.length,true);h.set(name,30);
    const ch=new Uint8Array(46+name.length),cv=new DataView(ch.buffer);
    cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x800,true);cv.setUint16(14,0x21,true);cv.setUint32(16,crc,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,name.length,true);cv.setUint32(42,offset,true);ch.set(name,46);
    local.push(h,data);central.push(ch);offset+=h.length+data.length;centralSize+=ch.length;
  }
  if(offset+centralSize+22>0xffffffff)throw new Error('Excel report is too large. Please narrow the report filter.');
  const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,central.length,true);e.setUint16(10,central.length,true);e.setUint32(12,centralSize,true);e.setUint32(16,offset,true);
  return new Blob([...local,...central,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
export function buildCarReportExcel(rows,{language='en',statusLabel='ALL',search='',scope='',period='',formatStatus=value=>value,formatDateTime,branding='YOUNGONE  |  CAR BOOKING SYSTEM',now=new Date()}={}){
  if(typeof formatDateTime!=='function')throw new Error('Date formatter is required.');
  if(rows.length>1048574)throw new Error('Excel row limit exceeded. Please narrow the report filter.');
  const vi=language==='vi',t=(en,vn)=>vi?vn:en,last=col(reportColumns.length),end=2+rows.length;
  const merges=['A1:F1','G1:K1','L1:P1',`Q1:${last}1`];
  const summary=[period,t('Matching legs: ','Số lượt xe: ')+rows.length].filter(Boolean).join('   |   ');
  const criteria=[statusLabel,scope,search.trim() && t('Search: ','Tìm kiếm: ')+search.trim()].filter(Boolean).join('   |   ');
  const data=[row(1,[
    ...mergedCells(1,1,6,t('TRIP STATISTICS REPORT','BÁO CÁO THỐNG KÊ CHUYẾN ĐI'),1),
    ...mergedCells(1,7,11,summary,2),
    ...mergedCells(1,12,16,branding+'   |   '+t('Exported at: ','Xuất lúc: ')+formatDateTime(now)+' (UTC+7)',5),
    ...mergedCells(1,17,reportColumns.length,criteria,5)
  ],32),row(2,reportColumns.map((c,i)=>cell(2,i+1,t(c[1],c[2]),4)),34)];
  rows.forEach((record,i)=>{
    const r=i+3;let lines=1;
    const cells=reportColumns.map(([key,en,vn,width,kind],j)=>{
      let value=key==='#'?i+1:record[key],style=6,type='text';
      if(key==='tripRoute'){
        const stops=Array.isArray(record.tripRoute)&&record.tripRoute.length
          ? record.tripRoute.map(s=>s.name)
          : [record.pickupLocation,...(Array.isArray(record.waypoints)?record.waypoints.map(s=>s.name):[]),record.destination];
        value=stops.map(s=>String(s??'').split(/\s+—\s+/)[0].trim()).filter(Boolean).join(' → ');
      } else if(key==='actualStart'){
        value=record.timelineActualPickupAt||record.startedAt;
      } else if(key==='actualEnd'){
        value=record.timelineActualDropoffAt||record.completedAt;
      } else if(key==='notes'){
        const parts=[record.managerNote,record.dispatchReviewNote,record.assignmentNote,record.completionNote,record.pendingReason,record.closedReason]
          .map(x=>String(x??'').trim()).filter(Boolean);
        value=[...new Set(parts)].join(' | ');
      }
      if(key==='status'&&record.dispatchDraft===true&&['APPROVED','ASSIGNED'].includes(value))value='DISPATCH_DRAFT';
      else if(key==='status'&&record.dispatchApprovalPending===true&&value==='ASSIGNED')value='PENDING_DISPATCH_APPROVAL';
      if(kind==='date'){value=dateSerial(value,formatDateTime);style=8;type='number';}
      else if(kind==='number'){style=9;type='number';}
      else if(kind==='yesno'){value=value===true?t('Yes','Có'):value===false?t('No','Không'):'';style=7;}
      else if(kind==='bool'){style=7;type='bool';}
      else if(kind==='status'){style=7;if(value)value=formatStatus(value);}
      if(typeof value==='string')lines=Math.max(lines,lineCount(value,width));
      return cell(r,j+1,value,style,type);
    });
    data.push(row(r,cells,detailHeight(lines)));
  });
  const cols=reportColumns.map((c,i)=>`<col min="${i+1}" max="${i+1}" width="${c[3]}" customWidth="1"/>`).join('');
  const sheet=decl+`<worksheet xmlns="${ns}"><dimension ref="A1:${last}${end}"/><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane xSplit="2" ySplit="2" topLeftCell="C3" activePane="bottomRight" state="frozen"/><selection pane="topRight" activeCell="C1" sqref="C1"/><selection pane="bottomLeft" activeCell="A3" sqref="A3"/><selection pane="bottomRight" activeCell="C3" sqref="C3"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${cols}</cols><sheetData>${data.join('')}</sheetData><autoFilter ref="A2:${last}${end}"/><mergeCells count="${merges.length}">${merges.map(ref=>`<mergeCell ref="${ref}"/>`).join('')}</mergeCells><pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/></worksheet>`;
  return singleSheetWorkbook(sheet,styles(),t('Trip statistics','Thống kê chuyến đi'));
}

export { cell, col, row, dateSerial, ns, decl };
export function singleSheetWorkbook(sheet,styleXml,title){
  return multiSheetWorkbook([{name:title,xml:sheet}],styleXml);
}
export function multiSheetWorkbook(sheets,styleXml){
  const list=sheets.filter(Boolean);
  const overrides=list.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('');
  const sheetNodes=list.map((s,i)=>`<sheet name="${xml(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('');
  const sheetRels=list.map((_,i)=>`<Relationship Id="rId${i+1}" Type="${rel}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('');
  const files={
    '[Content_Types].xml':decl+`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${overrides}</Types>`,
    '_rels/.rels':decl+`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml':decl+`<workbook xmlns="${ns}" xmlns:r="${rel}"><bookViews><workbookView/></bookViews><sheets>${sheetNodes}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels':decl+`<Relationships xmlns="${pkg}">${sheetRels}<Relationship Id="rId${list.length+1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml':styleXml
  };
  list.forEach((s,i)=>{files[`xl/worksheets/sheet${i+1}.xml`]=s.xml;});
  return zipStore(files);
}
export function exportTimestamp(now = new Date()){
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(now);
  const get=t=>parts.find(p=>p.type===t)?.value||'00';
  return `${get('year')}${get('month')}${get('day')}_${get('hour')}${get('minute')}`;
}
export function reportFileName(language = 'en', now = new Date()){
  const stamp=exportTimestamp(now);
  return language === 'vi'
    ? `BSL_Bao_Cao_Thong_Ke_Chuyen_Di_${stamp}.xlsx`
    : `BSL_Trip_Statistics_Report_${stamp}.xlsx`;
}
export function allowanceFileName(language = 'vi', now = new Date()){
  const stamp=exportTimestamp(now);
  return language === 'en'
    ? `BSL_Travel_Allowance_Report_${stamp}.xlsx`
    : `BSL_Bao_Cao_Cong_Tac_Phi_${stamp}.xlsx`;
}
export function driverSummaryFileName(language = 'vi', now = new Date()){
  const stamp=exportTimestamp(now);
  return language === 'en'
    ? `BSL_Driver_Summary_Report_${stamp}.xlsx`
    : `BSL_Tong_Hop_Chuyen_Di_Theo_Tai_Xe_${stamp}.xlsx`;
}
export function downloadCarReportExcel(rows,options){
  saveExcel(buildCarReportExcel(rows,options), reportFileName(options?.language));
}
export function saveExcel(blob,name){
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download=name;
  try{document.body.appendChild(a);a.click();}finally{a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
}
