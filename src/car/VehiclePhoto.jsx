import { t as uiText, useLanguage } from '../i18n/language';
import { memo, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { authStorage } from '../routes/globalApi';
import { createPhotoCache } from './vehiclePhotoCache';
import { Box, Tooltip } from '@mui/material';
import { DirectionsCarOutlined, AirportShuttleOutlined } from '@mui/icons-material';
import { carApi } from './CarShared';
import innovaPlaceholder from './assets/innova-placeholder.jpg';
import viosPlaceholder from './assets/vios-placeholder.jpg';
import fortunerPlaceholder from './assets/fortuner-placeholder.jpg';
import transitPlaceholder from './assets/transit-placeholder.jpg';
import solatiPlaceholder from './assets/solati-placeholder.jpg';
import carnivalPlaceholder from './assets/carnival-placeholder.jpg';
import xpanderPlaceholder from './assets/xpander-placeholder.jpg';
import sprinterPlaceholder from './assets/sprinter-placeholder.jpg';
import yarisPlaceholder from './assets/yaris-placeholder.jpg';
import sedanIllustration from './assets/sedan-illustration.svg';
import suvIllustration from './assets/suv-illustration.svg';
import vanIllustration from './assets/van-illustration.svg';
import mpvIllustration from './assets/mpv-illustration.svg';
import { defaultVehicleImageKey } from './vehiclePhotoDefaults';

const images={innova:innovaPlaceholder,vios:viosPlaceholder,fortuner:fortunerPlaceholder,transit:transitPlaceholder,solati:solatiPlaceholder,carnival:carnivalPlaceholder,xpander:xpanderPlaceholder,sprinter:sprinterPlaceholder,yaris:yarisPlaceholder,sedan:sedanIllustration,suv:suvIllustration,van:vanIllustration,mpv:mpvIllustration};
const modelLabels={innova:'Toyota Innova',vios:'Toyota Vios',fortuner:'Toyota Fortuner',transit:'Ford Transit',solati:'Hyundai Solati',carnival:'Kia Carnival',xpander:'Mitsubishi Xpander',sprinter:'Mercedes-Benz Sprinter',yaris:'Toyota Yaris'};

export const photoDataUrl = (base64) => base64 ? `data:image/jpeg;base64,${base64}` : null;

// Compact asset; no public image service and no uploaded URL is accepted.
// draft undefined = use saved photo, empty string = restore illustration.
const photoCache=createPhotoCache({getPhoto:path=>carApi.get(path)});
let subscribers=0, timer=null;
export function watchPhoto(scope,path,version,listener){
  const unsubscribe=photoCache.subscribe(scope,path,version,listener);
  subscribers++;
  if(timer===null)timer=window.setInterval(()=>{if(!document.hidden)photoCache.tick(authStorage.getToken());},60000);
  return ()=>{unsubscribe();if(--subscribers===0){window.clearInterval(timer);timer=null;}};
}
function VehiclePhoto({ vehicle, booking, draft, width=84, height=48 }) {
  useLanguage();

  const id=booking?.vehicleId || vehicle?.id;
  const path=booking ? (id&&booking.id?`/car-bookings/${encodeURIComponent(booking.id)}/vehicle-photo`:null) : (id?`/car-resources/vehicles/${encodeURIComponent(id)}/photo`:null);
  const {user}=useAuth();
  const scope=user?authStorage.getToken():null;
  const version=vehicle?.version??booking?.updatedAt??null;
  const [result,setResult]=useState(null);
  const [broken,setBroken]=useState(null);
  useEffect(()=>{
    if(!scope||!path||draft!==undefined)return;
    return watchPhoto(scope,path,version,base64=>setResult(old=>old?.scope===scope&&old.path===path&&old.base64===base64?old:{scope,path,base64}));
  },[scope,path,version,draft]);
  const name=vehicle?.name||booking?.assignedVehicleName||'';
  const custom=photoDataUrl(draft===undefined?(result?.scope===scope&&result.path===path?result.base64:photoCache.read(scope,path)):draft);
  const imageKey=defaultVehicleImageKey(name,vehicle?.type||booking?.assignedVehicleType,vehicle?.seats||booking?.assignedVehicleSeats);
  const sample=images[imageKey]||null;
  const src=custom&&broken!==custom?custom:sample&&broken!==sample?sample:null;
  const label=src&&src===custom?uiText('Car photo'):src?`${modelLabels[imageKey]||uiText('Car type')} — ${uiText(imageKey==='innova'?'reference photo':'illustrative placeholder')}, ${uiText('actual car may differ')}`:uiText('Car illustration');
  const Icon=Number(vehicle?.seats)>8||/transit|bus|van/i.test(name)?AirportShuttleOutlined:DirectionsCarOutlined;
  return <Tooltip title={label}><Box sx={{width,height,flexShrink:0,display:'grid',placeItems:'center',borderRadius:'4px',bgcolor:'#f4f7fa',overflow:'hidden'}}>{src?<Box component="img" src={src} alt={label} onError={()=>setBroken(src)} sx={{display:'block',width:'100%',height:'100%',objectFit:'contain'}}/>:<Icon sx={{fontSize:Math.min(height*.65,36),color:'#426E8A'}} aria-label={label}/>}</Box></Tooltip>;
}

export default memo(VehiclePhoto);

// Driver portraits have their own size budget; do not apply the landscape car limit.
export function prepareVehiclePhoto(file){
  return preparePhoto(file,960,640);
}
export function prepareDriverPhoto(file){
  return preparePhoto(file,640,800);
}
async function preparePhoto(file,maxWidth,maxHeight){
  if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Choose a JPG, PNG or WebP image.');
  if(file.size>5*1024*1024)throw new Error('Image must be 5 MB or smaller.');
  const bitmap=await createImageBitmap(file);
  try{
    if(bitmap.width*bitmap.height>25_000_000)throw new Error('Image resolution is too large.');
    const scale=Math.min(1,maxWidth/bitmap.width,maxHeight/bitmap.height);
    const canvas=document.createElement('canvas');
    // Prefer a modest dimension reduction to extreme JPEG compression.
    for(const factor of [1,.85,.7,.55,.4]){
      canvas.width=Math.max(1,Math.round(bitmap.width*scale*factor));
      canvas.height=Math.max(1,Math.round(bitmap.height*scale*factor));
      const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Image processing is unavailable.');
      ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      for(const quality of [.95,.90,.85,.80]){
        const url=canvas.toDataURL('image/jpeg',quality);
        const prefix='data:image/jpeg;base64,';
        if(url.startsWith(prefix)&&url.length-prefix.length<=360000)return url.slice(prefix.length);
      }
    }
    throw new Error('Image could not be compressed. Try a smaller image.');
  }finally{bitmap.close();}
}
