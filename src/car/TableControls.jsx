import { useEffect, useRef, useState } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Menu, MenuItem, Stack, Typography } from '@mui/material';
import { MoreHorizRounded, ExpandMoreRounded } from '@mui/icons-material';
import { tr, useLanguage } from '../i18n/language';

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
    <Typography ref={ref} component="div" sx={{fontSize:'.78rem',lineHeight:1.4,whiteSpace:'pre-line',overflowWrap:'anywhere',display:'-webkit-box',WebkitBoxOrient:'vertical',WebkitLineClamp:2,overflow:'hidden'}}>{text||'—'}</Typography>
    {overflow&&<Button size="small" onClick={()=>setOpen(true)} sx={{p:0,minWidth:0,minHeight:20,fontSize:'.72rem',lineHeight:1.3,textTransform:'none',textDecoration:'underline'}}>{tr('Show more','Xem thêm')}</Button>}
    {open&&<Dialog open onClose={()=>setOpen(false)} fullWidth maxWidth="sm"><DialogTitle>{tr('Reason / Purpose','Lý do / Mục đích')}</DialogTitle><DialogContent dividers><Typography sx={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{text}</Typography></DialogContent><DialogActions><Button onClick={()=>setOpen(false)}>{tr('Close','Đóng')}</Button></DialogActions></Dialog>}
  </Box>;
}

// Callers supply only permitted actions, with the existing guards and callbacks.
export function MoreActions({items=[]}) {
  useLanguage();
  const [anchor,setAnchor]=useState(null);
  const entries=items.filter(Boolean);
  if(!entries.length)return null;
  return <><Button size="small" variant="outlined" startIcon={<MoreHorizRounded/>} endIcon={<ExpandMoreRounded/>} aria-haspopup="menu" aria-expanded={Boolean(anchor)} onClick={e=>setAnchor(e.currentTarget)} sx={{whiteSpace:'nowrap',flexShrink:0,px:.6,minWidth:0}}>{tr('More','Thêm')}</Button><Menu anchorEl={anchor} open={Boolean(anchor)} onClose={()=>setAnchor(null)}>{entries.map(item=><MenuItem key={item.label} disabled={item.disabled} onClick={()=>{setAnchor(null);item.onClick();}} sx={{color:item.danger?'error.main':undefined,gap:1,fontSize:'.82rem'}}>{item.icon}{item.label}</MenuItem>)}</Menu></>;
}
export function TableActions({children}) {
  return <Stack direction="row" alignItems="center" justifyContent="flex-end" gap={.4} sx={{flexWrap:'nowrap',whiteSpace:'nowrap','& > *':{flexShrink:0},'& .MuiStack-root':{flexWrap:'nowrap',alignItems:'center'},'& .MuiButton-root':{whiteSpace:'nowrap',flexShrink:0,fontSize:'.72rem',minHeight:28,px:.65},'& .MuiIconButton-root':{p:.45,flexShrink:0}}}>{children}</Stack>;
}
export function tripPurposes(members=[]) {
  return [...new Set(members.map(b=>String(b.purpose??'').trim()).filter(Boolean))].join('\n');
}
