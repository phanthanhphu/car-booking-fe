import {useEffect,useRef} from 'react';
import {DATA_EVENT,relevant} from './realtime.js';
import {createRefreshQueue} from './stableRefresh';
export function useRealtimeRefresh(loader,{pause=false,types,pollMs=30000,enabled=true}={}){
  const latest=useRef(loader), paused=useRef(pause), filter=useRef(types), pending=useRef(false), queue=useRef(null);
  latest.current=loader;paused.current=pause;filter.current=types;
  useEffect(()=>{
    if(!enabled)return;
    const q=createRefreshQueue(()=>{if(paused.current){pending.current=true;return;}return Promise.resolve(latest.current()).catch(()=>{});});queue.current=q;
    const run=()=>{if(paused.current)pending.current=true;else void q.refresh(true,true);};
    const event=e=>{if(relevant(e,filter.current))run();};
    window.addEventListener(DATA_EVENT,event);
    const timer=pollMs>0?window.setInterval(()=>{if(!document.hidden)run();},pollMs):null;
    return()=>{window.removeEventListener(DATA_EVENT,event);if(timer!==null)window.clearInterval(timer);q.dispose();queue.current=null;};
  },[enabled,pollMs]);
  useEffect(()=>{if(!pause&&pending.current&&queue.current){pending.current=false;void queue.current.refresh(true,true);}},[pause,enabled]);
}
