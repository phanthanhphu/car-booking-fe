import {useEffect,useState} from 'react';
import {Autocomplete,Box,TextField,Typography} from '@mui/material';
import {tr,useLanguage} from '../i18n/language';
import {carApi} from './CarShared';
import {passengerRow,validPassengerEmail} from './passengerDetails.js';
export default function PassengerEditor({row,index,onChange,disabled}) {
  useLanguage();
  const [query,setQuery]=useState(''),[options,setOptions]=useState([]),[loading,setLoading]=useState(false),[failed,setFailed]=useState(false);
  useEffect(()=>{let active=true;setOptions([]);setLoading(false);setFailed(false);const q=query.trim();if(disabled||q.length<2)return()=>{active=false;};setLoading(true);const timer=setTimeout(()=>{carApi.get(`/employees/passenger-search?q=${encodeURIComponent(q)}`).then(list=>{if(active)setOptions(Array.isArray(list)?list:[]);}).catch(()=>{if(active)setFailed(true);}).finally(()=>{if(active)setLoading(false);});},250);return()=>{active=false;clearTimeout(timer);};},[query,disabled]);
  const changeName=name=>{if(name===row.fullName)return;onChange({...passengerRow(null),fullName:name});setQuery(name);};
  return <Box sx={{display:'grid',gridTemplateColumns:'32px minmax(180px,1.4fr) minmax(130px,.9fr) minmax(220px,1.7fr)',gap:1,alignItems:'start',minWidth:590,pt:1.5,pb:.25,'& > *':{minWidth:0}}}>
    <Typography variant="caption" sx={{whiteSpace:'nowrap',overflowWrap:'normal',textAlign:'right',pr:.5,pt:1.2,fontVariantNumeric:'tabular-nums'}}>{index+1}.</Typography>
    <Autocomplete fullWidth freeSolo size="small" disabled={disabled} options={options} filterOptions={x=>x} loading={loading} value={row.fullName||''} inputValue={row.fullName||''} getOptionLabel={x=>typeof x==='string'?x:x.fullName||''} isOptionEqualToValue={(a,b)=>Boolean(b&&typeof b==='object'&&a.email===b.email)} onInputChange={(_,value,reason)=>{if(reason==='input'||reason==='clear')changeName(value);}} onChange={(_,value)=>{if(typeof value==='string'){changeName(value);}else if(value){onChange(passengerRow(value));setQuery('');setOptions([]);}else changeName('');}} noOptionsText={failed?tr('Directory unavailable; enter details manually','Không tải được danh mục; nhập thủ công'):tr('Type a name or email','Nhập tên hoặc email')} renderOption={(props,x)=><li {...props} key={x.email}><Box sx={{minWidth:0,overflowWrap:'anywhere'}}><Typography variant="body2" fontWeight={650}>{x.fullName}</Typography><Typography variant="caption" display="block">{x.department}</Typography><Typography variant="caption" display="block">{x.email}</Typography></Box></li>} renderInput={params=><TextField {...params} required label={tr('Full name','Họ và tên')} placeholder={tr('Search or type name','Tìm hoặc nhập tên')} inputProps={{...params.inputProps,maxLength:150}}/>}/>
    <TextField size="small" fullWidth label={tr('Department','Phòng ban')} value={row.department||''} disabled={disabled} inputProps={{maxLength:250}} onChange={e=>onChange({...row,department:e.target.value})}/>
    <TextField size="small" fullWidth type="email" label={tr('Email','Email')} value={row.email||''} disabled={disabled} error={!validPassengerEmail(row.email)} helperText={!validPassengerEmail(row.email)?tr('Invalid email','Email không hợp lệ'):undefined} inputProps={{maxLength:254}} onChange={e=>onChange({...row,email:e.target.value})}/>
  </Box>;
}
