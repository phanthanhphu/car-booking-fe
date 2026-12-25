// Revalidate a saved JWT with the server; never trust a locally cached user/role.
// A server restart or network failure is not evidence that a session is invalid.
export function createSessionRestorer({ readToken, loadUser, onVerified, onEmpty, onInvalid,
  schedule = setTimeout, unschedule = clearTimeout, retryMs = 3000 }) {
  let timer = null;
  let generation = 0;
  function cancel() {
    generation += 1;
    if (timer !== null) unschedule(timer);
    timer = null;
  }
  async function refresh() {
    cancel();
    const attempt = generation;
    const token = readToken();
    const current = () => attempt === generation && readToken() === token;
    if (!token) { onEmpty(); return null; }
    try {
      const user = await loadUser();
      if (!current()) return null;
      return onVerified(user);
    } catch (error) {
      if (!current()) return null;
      if ([401, 403].includes(error?.status)) {
        onInvalid();
      } else {
        // Keep the token, and retry without redirecting to sign-in.
        timer = schedule(() => {
          timer = null;
          if (current()) void refresh();
        }, retryMs);
      }
      return null;
    }
  }
  return { refresh, cancel };
}
