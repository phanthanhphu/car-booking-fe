export function createPhotoCache({getPhoto, now = Date.now, ttl = 60000, maxEntries = 160}) {
  let scope = null;
  const cache = new Map();
  function reset(nextScope) {
    if (scope === nextScope) return;
    scope = nextScope;
    cache.clear();
  }
  function entry(path) {
    if (!cache.has(path)) cache.set(path,{value:null,loaded:false,checkedAt:0,version:null,desiredVersion:null,inflight:null,listeners:new Set()});
    return cache.get(path);
  }
  function prune() {
    for (const [path,e] of cache) {
      if (cache.size <= maxEntries) break;
      if (!e.listeners.size && !e.inflight) cache.delete(path);
    }
  }
  function read(nextScope,path) { return scope === nextScope ? cache.get(path)?.value ?? null : null; }
  function publish(e,value) {
    if (!e.loaded || e.value !== value) {e.value=value;e.loaded=true;e.listeners.forEach(fn=>fn(value));}
  }
  function load(nextScope,path,version) {
    reset(nextScope);
    const e=entry(path);
    e.desiredVersion=version;
    if(e.inflight) return e.inflight;
    if(e.loaded && e.version===version && now()-e.checkedAt<ttl) return Promise.resolve(e.value);
    const current=()=>scope===nextScope && cache.get(path)===e;
    e.inflight=Promise.resolve().then(()=>getPhoto(path)).then(r=>{
      if(current()){e.version=version;e.checkedAt=now();publish(e,r?.base64||null);}
    }).catch(error=>{
      if(current()){
        e.version=version;e.checkedAt=now();
        // A transient error must not replace an existing photo with a placeholder.
        if([401,403,404].includes(error?.status))publish(e,null);
        else if(!e.loaded)publish(e,null);
      }
    }).finally(()=>{e.inflight=null;if(current()&&e.desiredVersion!==version&&e.listeners.size)load(nextScope,path,e.desiredVersion);prune();});
    return e.inflight;
  }
  function subscribe(nextScope,path,version,listener) {
    reset(nextScope);
    const e=entry(path);e.listeners.add(listener);
    listener(e.value);
    load(nextScope,path,version);
    return ()=>{e.listeners.delete(listener);prune();};
  }
  function tick(nextScope) {
    if(scope!==nextScope){reset(nextScope);return;}
    for(const [path,e] of cache) if(e.listeners.size)load(nextScope,path,e.desiredVersion);
  }
  return {read,load,subscribe,tick,reset};
}
