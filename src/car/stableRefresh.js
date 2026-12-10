// API responses are JSON. Preserve the existing React value for unchanged data.
export function retainEqual(previous, next) {
  return previous === next || JSON.stringify(previous) === JSON.stringify(next) ? previous : next;
}

// One request at a time per mounted resource. Background ticks skip an active
// request; explicit refreshes queue a single trailing read (important after writes).
export function createRefreshQueue(task) {
  let active = null, queued = null, disposed = false;
  function run(background = false) {
    if (disposed) return Promise.resolve();
    const promise = Promise.resolve().then(() => disposed ? undefined : task(background));
    active = promise;
    const finish = () => {
      active = null;
      const waiting = queued;
      queued = null;
      if (waiting) run(waiting.background).then(waiting.resolve, waiting.reject);
    };
    promise.then(finish, finish);
    return promise;
  }
  return {
    refresh(background = false, trailing = !background) {
      if (disposed) return Promise.resolve();
      if (!active) return run(background);
      if (!trailing) return active;
      if (!queued) {
        let resolve, reject;
        const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
        queued = { promise, resolve, reject, background };
      }
      if (!background) queued.background = false;
      return queued.promise;
    },
    dispose() { disposed = true; if (queued) { queued.resolve(); queued = null; } }
  };
}
