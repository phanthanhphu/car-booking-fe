import { useCallback, useEffect, useRef, useState } from 'react';
import { authStorage } from '../routes/globalApi';
import { createRefreshQueue, retainEqual } from './stableRefresh';
import { DATA_EVENT, relevant, resourceEvents } from './realtime.js';

// Initial skeleton only. Keep last successful data through polling and network
// failures; discard it when the endpoint/filter or authenticated session changes.
export function useStableLoad(key, loader, { initial = null, pollMs = 15000, enabled = true, pause = false, tick = false } = {}) {
  const token = authStorage.getToken();
  const scope = JSON.stringify([token, key]);
  const [snapshot, setSnapshot] = useState(null);
  const [issue, setIssue] = useState(null);
  const [requestScope, setRequestScope] = useState(null);
  const controller = useRef(null);
  const [,setClock] = useState(0);
  const pending = useRef(false);
  const loaderRef = useRef(loader); loaderRef.current = loader;
  const pauseRef = useRef(pause);
  pauseRef.current = pause;
  const refresh = useCallback(() => controller.current?.refresh(false) || Promise.resolve(), []);
  const setError = useCallback(message => setIssue({ scope, message }), [scope]);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    const queue = createRefreshQueue(async background => {
      if (!live || authStorage.getToken() !== token) return;
      if (background && pauseRef.current) { pending.current=true; return; }
      if (!background) setRequestScope(scope);
      try {
        const data = await loaderRef.current();
        if (!live || authStorage.getToken() !== token) return;
        setSnapshot(old => old?.scope === scope && retainEqual(old.data, data) === old.data ? old : { scope, data });
        setIssue(old => old?.scope === scope && old.message === '' ? old : { scope, message: '' });
      } catch (e) {
        if (live && authStorage.getToken() === token) {
          // Do not display previously authorized data after explicit access denial.
          if ([401, 403].includes(e.status)) setSnapshot(old => old?.scope === scope ? null : old);
          setIssue(old => old?.scope === scope && old.message === e.message ? old : { scope, message: e.message || 'Unable to refresh data.' });
        }
      } finally { if (live) { if (!background) setRequestScope(null); if (background && tick) setClock(n=>n+1); } }
    });
    controller.current = queue;
    queue.refresh();
    const timer = pollMs > 0 ? window.setInterval(() => {
      if (!document.hidden && !pauseRef.current) queue.refresh(true,true);
    }, pollMs) : null;
    const onEdit = event => { if (!relevant(event,resourceEvents(key))) return; if (pauseRef.current) pending.current=true; else void queue.refresh(true,true); };
    window.addEventListener(DATA_EVENT, onEdit);
    return () => { window.removeEventListener(DATA_EVENT, onEdit); live = false; queue.dispose(); if (timer !== null) window.clearInterval(timer); if (controller.current === queue) controller.current = null; };
  }, [scope, token, enabled, pollMs, tick]);
  useEffect(()=>{if(!pause&&pending.current){pending.current=false;void controller.current?.refresh(true,true);}},[pause]);
  const loaded = enabled && snapshot?.scope === scope;
  const error = issue?.scope === scope ? issue.message : '';
  return { data: loaded ? snapshot.data : initial, loaded, loading: enabled && !loaded && !error, refreshing: requestScope === scope, error, setError, refresh };
}
