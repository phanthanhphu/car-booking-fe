import { ALL, isDataEvent } from './realtime.js';
// Authenticated app-events endpoint. Only invalidation messages are accepted.
export function connectCarEvents({url,ticket,sessionValid,onChange,Socket=globalThis.WebSocket,schedule=setTimeout,cancel=clearTimeout,repeat=setInterval,stopRepeat=clearInterval,now=Date.now}) {
  if (!Socket) return () => {};
  let stopped=false, socket=null, retry=null, heartbeat=null, delay=1000, opening=false;
  const valid=()=>!stopped&&sessionValid();
  function clearHeartbeat(){if(heartbeat!==null)stopRepeat(heartbeat);heartbeat=null;}
  function reconnect(){
    if(!valid()||retry!==null)return;
    retry=schedule(()=>{retry=null;void open();},delay);
    delay=Math.min(delay*2,30000);
  }
  async function open(){
    if(!valid()||opening||socket)return;
    opening=true;
    try{
      const result=await ticket();
      if(!valid())return;
      if(!result?.ticket)throw new Error('Missing socket ticket');
      const target=new URL(url);target.searchParams.set('ticket',result.ticket);
      const ws=new Socket(target.toString());socket=ws;
      let lastSeen=now(), opened=false;
      ws.onopen=()=>{if(!valid()||socket!==ws)return;opened=true;lastSeen=now();delay=1000;onChange(ALL);};
      ws.onmessage=event=>{
        if(!valid()||socket!==ws)return;
        if(event.data==='pong'){lastSeen=now();return;}
        try{const type=JSON.parse(event.data)?.type;if(isDataEvent(type)){lastSeen=now();onChange(type);}}catch{/* Ignore malformed events. */}
      };
      ws.onclose=()=>{if(socket===ws){socket=null;clearHeartbeat();reconnect();}};
      ws.onerror=()=>{if(socket===ws)ws.close();};
      heartbeat=repeat(()=>{
        if(!valid()||socket!==ws){ws.close();return;}
        if(now()-lastSeen>55000){ws.close();return;}
        if(opened){try{ws.send('ping');}catch{ws.close();}}
      },20000);
    }catch{reconnect();}finally{opening=false;}
  }
  void open();
  return ()=>{stopped=true;if(retry!==null)cancel(retry);clearHeartbeat();if(socket){const ws=socket;socket=null;ws.close();}};
}
