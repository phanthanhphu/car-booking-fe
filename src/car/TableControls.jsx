import { useEffect, useRef, useState } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Menu, MenuItem, Stack, Tooltip, Typography } from '@mui/material';
import { MoreHorizRounded, DeleteOutline, CallMergeOutlined, SwapHorizRounded, EditCalendarOutlined, UndoOutlined, PeopleAltOutlined, HistoryRounded, CancelOutlined, CloseRounded, InfoOutlined } from '@mui/icons-material';
import { t as uiText, tr, useLanguage } from '../i18n/language';

// Clamp only in tables; the dialog always displays the original full text.
export function PurposeCell({value}) {
  useLanguage();
  const text=String(value??'').trim();
  const ref=useRef(null);
  const [overflow,setOverflow]=useState(false), [open,setOpen]=useState(false);
  useEffect(()=>{
    const el=ref.current;if(!el)return;
    const measure=()=>setOverflow(el.scrollHeight>el.clientHeight+1||el.scrollWidth>el.clientWidth+1);
    measure();
    const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(measure):null;
    observer?.observe(el);window.addEventListener('resize',measure);
    return ()=>{observer?.disconnect();window.removeEventListener('resize',measure);};
  },[text]);
  return <Box sx={{minWidth:0,maxWidth:'100%',textAlign:'left'}}>
    <Typography ref={ref} component="div" sx={{fontSize:'.78rem',lineHeight:1.4,whiteSpace:'pre-line',overflowWrap:'break-word',display:'-webkit-box',WebkitBoxOrient:'vertical',WebkitLineClamp:2,overflow:'hidden'}}>{text||'—'}</Typography>
    {overflow&&<Button size="small" onClick={()=>setOpen(true)} sx={{p:0,minWidth:0,minHeight:20,fontSize:'.72rem',lineHeight:1.3,textTransform:'none',textDecoration:'underline'}}>{tr('Show more','Xem thêm')}</Button>}
    {open&&<Dialog open onClose={()=>setOpen(false)} fullWidth maxWidth="sm"><DialogTitle>{tr('Reason / Purpose','Lý do / Mục đích')}</DialogTitle><DialogContent dividers><Typography sx={{whiteSpace:'pre-wrap',overflowWrap:'break-word'}}>{text}</Typography></DialogContent><DialogActions><Button onClick={()=>setOpen(false)}>{tr('Close','Đóng')}</Button></DialogActions></Dialog>}
  </Box>;
}

// Default icons for localized actions; caller-provided icons always take precedence.
function actionIcon(item) {
  if (item.icon) return item.icon;
  const label=item.label;
  const Icon=item.kind==='delete'?DeleteOutline:
    label===tr('Merge into another assigned trip','Ghép sang chuyến khác')?CallMergeOutlined:
    label===uiText('Change car / driver')||label===tr('Change resources','Đổi xe/tài xế')?SwapHorizRounded:
    label===uiText('Adjust time')||label===uiText('Revise time')?EditCalendarOutlined:
    label===tr('Return to assignment','Chuyển về chờ phân xe')?UndoOutlined:
    label===tr('Manage passengers','Quản lý hành khách')?PeopleAltOutlined:
    label===tr('History','Lịch sử')?HistoryRounded:
    label===uiText('Cancel')||label===uiText('Cancel request')||label===tr('Cancel trip','Hủy chuyến')?CancelOutlined:
    label===uiText('Close')?CloseRounded:InfoOutlined;
  return <Icon fontSize="small"/>;
}

// Callers supply only permitted actions, with the existing guards and callbacks.
export function MoreActions({items=[]}) {
  useLanguage();
  const [anchor,setAnchor]=useState(null);
  const entries=items.filter(Boolean);
  const deleteOnly=entries.length===1&&entries[0].kind==='delete';
  const showMenu=entries.length>1;
  useEffect(()=>{if(!showMenu)setAnchor(null);},[showMenu]);
  if(!entries.length)return null;
  if(deleteOnly){
    const item=entries[0];
    return <Tooltip title={item.label}><span><IconButton size="small" color="error" aria-label={item.label} disabled={item.disabled} onClick={item.onClick}><DeleteOutline fontSize="small"/></IconButton></span></Tooltip>;
  }
  if(entries.length===1){
    const item=entries[0];
    return <Button size="small" color={item.danger?'error':'primary'} startIcon={actionIcon(item)} disabled={item.disabled} onClick={item.onClick} sx={{whiteSpace:'nowrap',flexShrink:0,px:.65,minWidth:0}}>{item.label}</Button>;
  }
  return <><Tooltip title={tr('More','Thêm')}><span><IconButton size="small" aria-label={tr('More actions','Thao tác khác')} aria-haspopup="menu" aria-expanded={Boolean(anchor)} disabled={entries.every(item=>item.disabled)} onClick={e=>setAnchor(e.currentTarget)} sx={{border:'1px solid',borderColor:'divider',borderRadius:'8px',p:.55}}><MoreHorizRounded fontSize="small"/></IconButton></span></Tooltip><Menu anchorEl={anchor} open={Boolean(anchor)} onClose={()=>setAnchor(null)} PaperProps={{sx:{minWidth:224,borderRadius:2,'& .MuiMenuItem-root':{minHeight:36,px:1.5}}}}>{entries.map(item=><MenuItem key={item.label} disabled={item.disabled} onClick={()=>{setAnchor(null);item.onClick();}} sx={{color:item.danger?'error.main':undefined,gap:1.25,fontSize:'.82rem'}}><Box component="span" sx={{display:'inline-flex',alignItems:'center',flexShrink:0,color:item.danger?'error.main':item.label===tr('Return to assignment','Chuyển về chờ phân xe')?'warning.main':'primary.main','& .MuiSvgIcon-root':{fontSize:19}}}>{actionIcon(item)}</Box>{item.label}</MenuItem>)}</Menu></>;
}
export function TableActions({children,wrap=false}) {
  return <Stack direction="row" alignItems="center" justifyContent="flex-end" gap={.55} sx={{flexWrap:wrap?'wrap':'nowrap',whiteSpace:'nowrap','& > *':{flexShrink:0},'& .MuiStack-root':{flexWrap:wrap?'wrap':'nowrap',alignItems:'center',...(wrap?{minWidth:0,maxWidth:'100%'}:{})},'& .MuiButton-root':{whiteSpace:'nowrap',flexShrink:0,fontSize:'.74rem',minHeight:32,px:1,borderRadius:'8px',textTransform:'none'},'& .MuiIconButton-root':{p:.45,flexShrink:0}}}>{children}</Stack>;
}
export function tripPurposes(members=[]) {
  return [...new Set(members.map(b=>String(b.purpose??'').trim()).filter(Boolean))].join('\n');
}
