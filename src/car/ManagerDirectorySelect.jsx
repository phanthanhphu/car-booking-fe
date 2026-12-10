import {useEffect,useState} from 'react';
import {Autocomplete,Box,Button,CircularProgress,TextField,Typography} from '@mui/material';
import {EmailOutlined} from '@mui/icons-material';
import {tr,t as uiText,useLanguage} from '../i18n/language';
import {carApi} from './CarShared';
import {APPROVER_NOT_FOUND,APPROVER_NOT_FOUND_VI,findApprovedManager,filterApprovedManagers} from './managerDirectory.js';

export default function ManagerDirectorySelect({email,onSelect,onValidationChange,disabled,readOnly,error,helperText,reload}){
  useLanguage();
  const [query,setQuery]=useState(email||''),[retry,setRetry]=useState(0);
  const [directory,setDirectory]=useState(null);
  const current=directory?.reload===reload&&directory?.retry===retry?directory:null;
  const ready=current?.status==='ready';
  const loading=!readOnly&&(!current||current.status==='loading');
  const failure=current?.status==='error';
  const options=ready?current.rows:[];
  const selected=readOnly?(email?{email}:null):findApprovedManager(options,email);
  const matches=filterApprovedManagers(options,query);
  const unknown=!readOnly&&ready&&!selected&&Boolean(query.trim())&&!matches.length;
  const message=tr(APPROVER_NOT_FOUND,APPROVER_NOT_FOUND_VI);
  useEffect(()=>{
    let live=true;
    if(readOnly)return ()=>{live=false;};
    setDirectory({reload,retry,status:'loading',rows:[]});
    carApi.get('/employees/manager-search?q=').then(list=>{
      if(!Array.isArray(list))throw new Error('Invalid approver directory response.');
      if(live)setDirectory({reload,retry,status:'ready',rows:list});
    }).catch(()=>{if(live)setDirectory({reload,retry,status:'error',rows:[]});});
    return ()=>{live=false;};
  },[reload,retry,readOnly]);
  useEffect(()=>{
    onValidationChange?.({reload,email:!readOnly&&ready&&selected?selected.email:''});
  },[reload,readOnly,ready,selected?.email,onValidationChange]);
  const failureMessage=tr('Unable to load the approver list. Please try again.','Không thể tải danh sách phê duyệt. Vui lòng thử lại.');
  const emptyMessage=tr('No authorized approvers are available. Please contact Admin for assistance.','Hiện chưa có người phê duyệt khả dụng. Vui lòng liên hệ Admin để được hỗ trợ.');
  return <Autocomplete size="small" sx={{flex:'1 1 300px',minWidth:0}} disabled={disabled||readOnly}
    openOnFocus clearOnBlur={false} options={readOnly&&selected?[selected]:options}
    filterOptions={rows=>selected&&query===selected.email?rows:filterApprovedManagers(rows,query)}
    value={selected} inputValue={query} loading={loading}
    isOptionEqualToValue={(a,b)=>a.email===b.email} getOptionLabel={x=>x.email||''}
    onInputChange={(_,v,reason)=>{if(reason==='input'||reason==='clear'){setQuery(v);onSelect('');}}}
    onChange={(_,v)=>{setQuery(v?.email||'');onSelect(v?.email||'');}}
    loadingText={uiText('Loading…')} openText={uiText('Open')} closeText={uiText('Close')} clearText={uiText('Clear')}
    noOptionsText={failure?failureMessage:query.trim()?message:emptyMessage}
    ListboxProps={{style:{maxHeight:300}}}
    renderOption={(props,x)=><li {...props} key={x.email}><Box sx={{minWidth:0}}><Typography variant="body2" fontWeight={650}>{x.fullName||x.email}</Typography><Typography variant="caption" display="block" sx={{overflowWrap:'anywhere'}}>{x.email}</Typography><Typography variant="caption" color="text.secondary">{[x.department,x.company].filter(Boolean).join(' · ')}</Typography></Box></li>}
    renderInput={params=><TextField {...params} required label={uiText('Manager email')} placeholder={tr('Select or search name / email','Chọn hoặc tìm tên / email')}
      error={!readOnly&&Boolean(error||failure||unknown)}
      helperText={readOnly?undefined:failure?<>{failureMessage} <Button size="small" onClick={()=>setRetry(x=>x+1)}>{uiText('Retry')}</Button></>:unknown?message:helperText||(!selected&&query.trim()&&ready?tr('Select an authorized approver from the list.','Chọn người có quyền phê duyệt trong danh sách.'):selected?.fullName?[selected.fullName,selected.department].filter(Boolean).join(' · '):ready&&!options.length?emptyMessage:undefined)}
      InputProps={{...params.InputProps,startAdornment:<><EmailOutlined fontSize="small" color="action" sx={{mr:.75}}/>{params.InputProps.startAdornment}</>,endAdornment:<>{loading&&<CircularProgress size={15}/>} {params.InputProps.endAdornment}</>}}/>}/>;
}
