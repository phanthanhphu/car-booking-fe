import { t as uiText, useLanguage } from '../i18n/language';
import { useEffect, useRef, useState } from 'react';
import { Alert } from '@mui/material';
import { useAuth } from '../context/AuthContext';
import { canReviewBooking } from './approvalPermissions.js';
import CarBookingTable from './CarBookingTable';
import { carApi } from './CarShared';
import { useStableLoad } from './useStableLoad';
const statuses = ['COMPLETED','UNABLE_TO_ASSIGN','CANCELLED','REJECTED'];
const EMPTY = {rows:[],count:0};
export default function CarHistoryTable({order="activity",vehicles,drivers,refreshToken,monitor=false,approvalOnly=false,actions}) {
  useLanguage();
  const { user } = useAuth();

  const [search,setSearch]=useState(''), [status,setStatus]=useState(approvalOnly?'PENDING_APPROVAL':'ALL'), [page,setPage]=useState(0), [size,setSize]=useState(10);
  const [query,setQuery]=useState('');
  useEffect(()=>{const timer=setTimeout(()=>setQuery(search.trim()),300);return()=>clearTimeout(timer);},[search]);
  const previousOrder=useRef(order);
  const currentPage=previousOrder.current===order?page:0;
  useEffect(()=>{if(previousOrder.current!==order){previousOrder.current=order;setPage(0);}},[order]);
  const params=new URLSearchParams({order,q:query,status:approvalOnly?'PENDING_APPROVAL':status,page:String(currentPage),size:String(size)});
  const path=`/car-bookings/admin/${monitor?'requests':'history'}?${params}`;
  const {data:result,loaded,loading,error,refresh} = useStableLoad(path, async()=>{
    const data=await carApi.get(path);
    return {rows:data.rows,count:data.totalElements};
  }, {initial:EMPTY,pause:search.trim()!==query});
  const lastToken=useRef(refreshToken);
  useEffect(()=>{if(lastToken.current!==refreshToken){lastToken.current=refreshToken;refresh();}},[refreshToken,refresh]);
  useEffect(()=>{if(loaded){const last=Math.max(0,Math.ceil(result.count/size)-1);if(page>last)setPage(last);}},[loaded,result.count,size,page]);
  const canApproveAny = result.rows.some((b) => canReviewBooking(b, user)) || (!loaded && (user?.role === 'ADMIN' || user?.requestApprover === true));
  const actionWidth = approvalOnly ? (canApproveAny ? 320 : 152) : (monitor ? 320 : 116);
  return <>{error&&<Alert severity="error" sx={{mb:1}}>{uiText(error)}</Alert>}<CarBookingTable internalDispatch countLegs={!approvalOnly} rows={result.rows} vehicles={vehicles} drivers={drivers} showRequester handleDeepLink={false} loading={loading} emptyTitle={approvalOnly?uiText("No requests"):monitor?uiText("No legs"):uiText("No closed legs")} actions={actions} actionWidth={actionWidth} showManager={monitor} remote={{search,setSearch,status,setStatus:approvalOnly?()=>{}:setStatus,page:currentPage,setPage,size,setSize,count:result.count,statuses:approvalOnly?['PENDING_APPROVAL']:monitor?['PENDING_APPROVAL','APPROVED','PENDING_ASSIGNMENT','DISPATCH_DRAFT','PENDING_DISPATCH_APPROVAL','ASSIGNED','IN_PROGRESS',...statuses]:statuses, fixedStatus:approvalOnly}}/></>;
}
