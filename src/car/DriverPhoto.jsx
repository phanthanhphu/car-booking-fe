import { memo, useEffect, useState } from 'react';
import { Avatar, Tooltip } from '@mui/material';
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
  useEffect(()=>{
    if(!scope||!path||draft!==undefined)return;
    return watchPhoto(scope,path,version,base64=>setResult(old=>old?.scope===scope&&old.path===path&&old.base64===base64?old:{scope,path,base64}));
  },[scope,path,version,draft]);
  const name=String(driver?.fullName||'').trim();
  const initials=name.split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase()||'?';
  const saved=result?.scope===scope&&result.path===path?result.base64:null;
  const src=photoDataUrl(draft===undefined?saved:draft)||undefined;
  return <Tooltip title={uiText("Driver photo")}><Avatar src={src} alt={name||uiText("Driver photo")} sx={{width:size,height:size,flexShrink:0,bgcolor:'#426E8A',fontSize:Math.round(size*.4)}}>{initials}</Avatar></Tooltip>;
}
export default memo(DriverPhoto);
