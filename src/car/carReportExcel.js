// Excel export for CarReportsPage. No external dependencies; all user data is
// written as typed values or inline strings, never as spreadsheet formulas.
const groups = [
  ['Request & route','Yêu cầu và hành trình',[
    ['requesterName','Requester','Người đặt xe',26],
    ['status','Status','Trạng thái',27,'status'],
    ['pickupLocation','Pickup location','Điểm đón',30],
    ['destination','Destination','Điểm đến',30],
    ['pickupAt','Pickup time','Giờ đón',21,'date'],
    ['returnAt','Arrival time','Giờ đến',21,'date'],
    ['passengers','Passengers','Số hành khách',14,'number'],
    ['purpose','Purpose','Mục đích',42],
    ['roundTrip','Round trip','Khứ hồi',14,'bool'],
    ['requesterEmail','Requester email','Email người đặt',34],
  ]],
  ['Approval','Phê duyệt',[
    ['managerEmail','Manager email','Email cấp trên',34],
    ['managerApprovalExempt','Approval exempt','Miễn phê duyệt',18,'bool'],
    ['approvedAt','Approved at','Thời điểm duyệt',21,'date'],
    ['approvedById','Approved by (ID)','Người duyệt (ID)',29],
    ['managerNote','Manager note','Ghi chú cấp trên',42],
  ]],
  ['Dispatch & return','Điều phối và chiều về',[
    ['pendingReason','Pending reason','Lý do chờ bố trí',42],
    ['closedReason','Closed reason','Lý do đóng yêu cầu',42],
    ['proposedPickupAt','Proposed pickup','Giờ đón đề xuất',21,'date'],
    ['proposedReturnAt','Proposed arrival','Giờ đến đề xuất',21,'date'],
    ['waitingSince','Waiting since','Chờ từ',21,'date'],
    ['preferredReturnAt','Preferred return','Giờ về mong muốn',21,'date'],
    ['selfReturnAt','Self-arranged return at','Thời điểm tự về',21,'date'],
  ]],
  ['Trip execution','Thực hiện chuyến',[
    ['startedAt','Started at','Giờ khởi hành ghi nhận',21,'date'],
    ['startedAutomatically','Auto started','Tự động khởi hành',19,'bool'],
    ['completedAt','Completed at','Giờ kết thúc ghi nhận',21,'date'],
    ['completedAutomatically','Auto ended','Tự động kết thúc',19,'bool'],
    ['completionRecordedAt','Completion recorded at','Thời điểm ghi nhận',23,'date'],
    ['completedById','Completed by (ID)','Người kết thúc (ID)',29],
    ['completionNote','Completion note','Ghi chú hoàn thành',42],
    ['driverConfirmedCompletion','Driver confirmed','Tài xế xác nhận',19,'bool'],
  ]],
];
export const reportColumns = [['#','No.','STT',8,'number'],...groups.flatMap(g=>g[2])];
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
const statusStyle = (status,fallback)=>({PENDING_APPROVAL:14,PENDING_ASSIGNMENT:14,APPROVED:15,ASSIGNED:16,IN_PROGRESS:15,COMPLETED:16,REJECTED:17,UNABLE_TO_ASSIGN:17,CANCELLED:18}[status]??fallback);
const font=(color,size=11,bold=false)=>`<font>${bold?'<b/>':''}<sz val="${size}"/><color rgb="FF${color}"/><name val="Calibri"/><family val="2"/></font>`;
const fill=color=>`<fill><patternFill patternType="solid"><fgColor rgb="FF${color}"/><bgColor indexed="64"/></patternFill></fill>`;
const xf=(fontId,fillId,borderId=0,align='left',numFmtId=0)=>`<xf numFmtId="${numFmtId}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"${numFmtId?' applyNumberFormat="1"':''}><alignment horizontal="${align}" vertical="center" wrapText="1"/></xf>`;
const styles=()=>decl+`<styleSheet xmlns="${ns}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy hh:mm"/></numFmts><fonts count="10">${[font('20384C'),font('FFFFFF',19,true),font('DCEAF4',11,true),font('2E5B7A',11,true),font('FFFFFF',11,true),font('9A5B08',11,true),font('2E5B7A',11,true),font('0D805D',11,true),font('BC3447',11,true),font('62738A',11,true)].join('')}</fonts><fills count="13"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${['173B55','2E5B7A','E7EFF4','FFFFFF','F3F7FA','356580','FFF7E7','E7EFF4','EAF8F2','FFF0F1','F1F5F7'].map(fill).join('')}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFDCE5EC"/></left><right style="thin"><color rgb="FFDCE5EC"/></right><top style="thin"><color rgb="FFDCE5EC"/></top><bottom style="thin"><color rgb="FFDCE5EC"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="19">${[
 xf(0,0),xf(1,2),xf(2,2),xf(3,4),xf(4,3,1,'center'),xf(4,7,1,'center'),xf(0,5,1),xf(0,6,1),xf(0,5,1,'center'),xf(0,6,1,'center'),xf(0,5,1,'center',164),xf(0,6,1,'center',164),xf(0,5,1,'center',1),xf(0,6,1,'center',1),xf(5,8,1,'center'),xf(6,9,1,'center'),xf(7,10,1,'center'),xf(8,11,1,'center'),xf(9,12,1,'center')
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
export function buildCarReportExcel(rows,{language='en',statusLabel='ALL',search='',formatDateTime,branding='YOUNGONE  |  CAR BOOKING SYSTEM',now=new Date()}={}){
  if(typeof formatDateTime!=='function')throw new Error('Date formatter is required.');
  if(rows.length>1048570)throw new Error('Excel row limit exceeded. Please narrow the report filter.');
  const vi=language==='vi',t=(en,vn)=>vi?vn:en,last=col(reportColumns.length),end=6+rows.length;
  const merges=['A1:H1','A2:H2','A3:B3','C3:E3','F3:I3',`J3:${last}3`];
  const data=[row(1,[...mergedCells(1,1,8,t('CAR BOOKING REPORT','BÁO CÁO ĐẶT XE'),1),...mergedCells(1,9,reportColumns.length,null,1)],34),row(2,[...mergedCells(2,1,8,branding,2),...mergedCells(2,9,reportColumns.length,null,2)],22),row(3,[...mergedCells(3,1,2,`${t('Matching legs','Số lượt phù hợp')}: ${rows.length}`,3),...mergedCells(3,3,5,`${t('Booking status','Trạng thái đặt xe')}: ${statusLabel}`,3),...mergedCells(3,6,9,`${t('Exported at','Xuất lúc')}: ${formatDateTime(now)}`,3),...mergedCells(3,10,reportColumns.length,`${t('Search','Tìm kiếm')}: ${search.trim() || t('All','Tất cả')} | ${t('Time zone: Vietnam (UTC+7) | One row per leg','Múi giờ: Việt Nam (UTC+7) | Mỗi dòng một lượt xe')}`,3)],25),row(4,[],9)];
  const groupCells=[cell(5,1,null,4)];let pos=2;
  for(const [en,vn,cols] of groups){groupCells.push(...mergedCells(5,pos,pos+cols.length-1,t(en,vn),4));merges.push(`${col(pos)}5:${col(pos+cols.length-1)}5`);pos+=cols.length;}
  data.push(row(5,groupCells,23),row(6,reportColumns.map((c,i)=>cell(6,i+1,t(c[1],c[2]),5)),32));
  rows.forEach((record,i)=>{
    const r=i+7,band=i%2;let lines=1;
    const cells=reportColumns.map(([key,en,vn,width,kind],j)=>{
      let value=key==='#'?i+1:record[key],style=6+band,type='text';
      if(kind==='date'){value=dateSerial(value,formatDateTime);style=10+band;type='number';}
      else if(kind==='number'){style=12+band;type='number';}
      else if(kind==='bool'){style=8+band;type='bool';}
      else if(kind==='status'){style=statusStyle(value,8+band);}
      if(typeof value==='string')lines=Math.max(lines,...value.slice(0,32767).split(/\r?\n/).map(s=>Math.max(1,Math.ceil(s.length/Math.max(4,width-3)))));
      return cell(r,j+1,value,style,type);
    });
    data.push(row(r,cells,Math.min(409,Math.max(26,lines*15+8))));
  });
  const cols=reportColumns.map((c,i)=>`<col min="${i+1}" max="${i+1}" width="${c[3]}" customWidth="1"/>`).join('');
  const sheet=decl+`<worksheet xmlns="${ns}"><dimension ref="A1:${last}${end}"/><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane xSplit="2" ySplit="6" topLeftCell="C7" activePane="bottomRight" state="frozen"/><selection pane="topRight" activeCell="C1" sqref="C1"/><selection pane="bottomLeft" activeCell="A7" sqref="A7"/><selection pane="bottomRight" activeCell="C7" sqref="C7"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${cols}</cols><sheetData>${data.join('')}</sheetData><autoFilter ref="A6:${last}${end}"/><mergeCells count="${merges.length}">${merges.map(ref=>`<mergeCell ref="${ref}"/>`).join('')}</mergeCells><pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/></worksheet>`;
  return zipStore({
    '[Content_Types].xml':decl+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels':decl+`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml':decl+`<workbook xmlns="${ns}" xmlns:r="${rel}"><bookViews><workbookView/></bookViews><sheets><sheet name="${t('Car Booking Report','Báo cáo đặt xe')}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels':decl+`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml':styles(), 'xl/worksheets/sheet1.xml':sheet,
  });
}
export function downloadCarReportExcel(rows,options){
  const blob=buildCarReportExcel(rows,options),url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download='car_booking_report.xlsx';
  try{document.body.appendChild(a);a.click();}finally{a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
}
