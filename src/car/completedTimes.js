import {toLocalInput} from '../utils/date.js';
import {timelineErrors} from './tripTimeline.js';

// Keep original keys until the server validates the route and maps replacements.
export function correctionTimes(data,changes,now){
  const fields=['arrivalAt','departureAt'];
  let changed=false;
  const missing=[];
  const moments=(data?.moments||[]).map((original,i)=>{
    const moment={key:original.key};
    for(const field of fields){
      const value=changes[field+i];
      const baseline=toLocalInput(original[field],true);
      const next=value?.length===16?value+':00':value;
      if(value===undefined||next===baseline){
        moment[field]=original[field]??null;
      }else{
        changed=true;
        moment[field]=next||null;
        if(!next&&baseline)missing.push({key:original.key,field,code:'missing'});
      }
    }
    return moment;
  });
  const errors=changed?[...missing,...timelineErrors(moments,now)]:[];
  return {changed,moments,errors};
}
