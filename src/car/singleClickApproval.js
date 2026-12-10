// One in-flight approval per screen; never replay a persisted decision from stale UI.
export function createApprovalGuard(){
  let active=false;
  const completed=new Set();
  return {
    blocked(key){return active||completed.has(key);},
    async run(key,submit,onStart,onError,onCompleted){
      if(active||completed.has(key))return;
      active=true;
      try {
        onStart();
        try {await submit();} catch(e){onError(e);return;}
        completed.add(key);
        // Refresh failure is not a failed approval and must not trigger another write.
        await onCompleted();
      } finally {active=false;}
    }
  };
}
