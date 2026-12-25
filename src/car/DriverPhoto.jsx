import { memo, useEffect, useState } from 'react';
import { Avatar, Tooltip, Box, Button, Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material';
import { useAuth } from '../context/AuthContext';
import { authStorage } from '../routes/globalApi';
import { t as uiText, useLanguage } from '../i18n/language';
import { photoDataUrl, watchPhoto } from './VehiclePhoto';

// Same authenticated, version-aware photo cache as vehicles. No public URLs.
// undefined: saved photo; empty string: default initials; base64: local preview.
function DriverPhoto({ driver, draft, size=54 }) {
  useLanguage();
  const {user}=useAuth();
  const scope=user?authStorage.getToken():null;
  const path=driver?.id?`/car-resources/drivers/${encodeURIComponent(driver.id)}/photo`:null;
  const version=driver?.version??null;
  const [result,setResult]=useState(null);
  const [preview,setPreview]=useState(false);
  const [broken,setBroken]=useState(null);
  useEffect(()=>{
    if(!scope||!path||draft!==undefined)return;
    return watchPhoto(scope,path,version,base64=>setResult(old=>old?.scope===scope&&old.path===path&&old.base64===base64?old:{scope,path,base64}));
  },[scope,path,version,draft]);
  const name=String(driver?.fullName||'').trim();
  const initials=name.split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase()||'?';
  const saved=result?.scope===scope&&result.path===path?result.base64:null;
  const src=photoDataUrl(draft===undefined?saved:draft)||undefined;
  useEffect(()=>{setPreview(false);},[src]);
  const usable=Boolean(src&&broken!==src);
  const avatar=<Avatar src={usable?src:undefined} alt={name||uiText("Driver photo")} imgProps={{onError:()=>setBroken(src)}} sx={{width:size,height:size,flexShrink:0,bgcolor:'#426E8A',fontSize:Math.round(size*.4),'& .MuiAvatar-img':{objectFit:'cover',objectPosition:'center',imageRendering:'auto'}}}>{initials}</Avatar>;
  return <>
    <Tooltip title={uiText("Driver photo")}>
      {usable?<Box component="button" type="button" aria-label={uiText("Driver photo")+' — '+name} onClick={()=>setPreview(true)} sx={{display:'inline-flex',flexShrink:0,p:0,border:0,borderRadius:'50%',bgcolor:'transparent',cursor:'zoom-in','&:focus-visible':{outline:'2px solid #426E8A',outlineOffset:2}}}>{avatar}</Box>:<Box sx={{flexShrink:0}}>{avatar}</Box>}
    </Tooltip>
    {preview&&usable&&<Dialog open onClose={()=>setPreview(false)} maxWidth="sm" fullWidth>
      <DialogTitle>{name||uiText("Driver photo")}</DialogTitle>
      <DialogContent dividers sx={{display:'flex',justifyContent:'center'}}><Box component="img" src={src} alt={name||uiText("Driver photo")} sx={{display:'block',maxWidth:'100%',maxHeight:'70vh',width:'auto',height:'auto',objectFit:'contain'}}/></DialogContent>
      <DialogActions><Button onClick={()=>setPreview(false)}>{uiText('Close')}</Button></DialogActions>
    </Dialog>}
  </>;
}
export default memo(DriverPhoto);
