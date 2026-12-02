// Reuse the existing authenticated app-events endpoint. Events contain no booking data;
// pages reload through their original permission-checked REST endpoints.
export function connectCarEvents({url,ticket,sessionValid,onChange,Socket=globalThis.WebSocket,schedule=setTimeout,cancel=clearTimeout}) {
  if (!Socket) return () => {};
  let stopped=false, socket=null, retry=null, delay=1000;
  const valid=()=>!stopped&&sessionValid();
  function reconnect(){
    if(!valid()||retry!==null)return;
    retry=schedule(()=>{retry=null;void open();},delay);
    delay=Math.min(delay*2,30000);
  }
  async function open(){
    if(!valid())return;
    try{
      const result=await ticket();
      if(!valid())return;
      if(!result?.ticket)throw new Error('Missing socket ticket');
      const target=new URL(url);target.searchParams.set('ticket',result.ticket);
      const ws=new Socket(target.toString());socket=ws;
      ws.onopen=()=>{if(!valid()||socket!==ws)return;delay=1000;onChange();};
      ws.onmessage=event=>{
        if(!valid()||socket!==ws)return;
        try{if(['CAR_REQUEST_EDITED','CAR_ASSIGNMENT_WITHDRAWN','CAR_APPROVAL_CHANGED'].includes(JSON.parse(event.data)?.type))onChange();}catch{/* Ignore malformed events. */}
      };
      ws.onclose=()=>{if(socket===ws){socket=null;reconnect();}};
      ws.onerror=()=>{if(socket===ws)ws.close();};
    }catch{reconnect();}
  }
  void open();
  return ()=>{stopped=true;if(retry!==null)cancel(retry);if(socket){const ws=socket;socket=null;ws.close();}};
}
