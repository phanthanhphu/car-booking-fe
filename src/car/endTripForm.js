// Backend LocalDateTime values are Vietnam wall-clock times (UTC+07:00).
const offsetMs=7*60*60*1000;
const wallTime=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/;
const instant=value=>typeof value==='string'&&wallTime.test(value)?Date.parse(value+'+07:00'):Date.parse(value);
const localInput=ms=>new Date(ms+offsetMs).toISOString().slice(0,19);
export const completionBounds=(members,now=Date.now())=>{
  const starts=members.filter(m=>m.startedAt).map(m=>instant(m.startedAt)).filter(Number.isFinite);
  return {min:starts.length?localInput(Math.ceil(Math.max(...starts)/1000)*1000):undefined,max:localInput(Math.floor(now/1000)*1000)};
};
export function completionError(members,time,now=Date.now()){
  if(!members.length||members.some(m=>m.status!=='IN_PROGRESS'))return 'Only trips in progress can be completed.';
  const actual=time?instant(time):now;
  if(time&&(!wallTime.test(time)||!Number.isFinite(actual)||localInput(actual).slice(0,time.length===16?16:19)!==time.slice(0,19)))return 'Enter a valid completion date and time.';
  if(actual>now||members.some(m=>m.startedAt&&(!Number.isFinite(instant(m.startedAt))||actual<instant(m.startedAt))))return 'Actual completion must be between the trip start and now.';
  return '';
}
export const completionPayload=(time,note)=>({driverConfirmed:true,completedAt:time?(time.length===16?time+':00':time):null,note:note.trim()});
