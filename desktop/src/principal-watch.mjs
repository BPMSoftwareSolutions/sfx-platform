// The principal the app last verified. A session verified for another principal is another person's: every window
// then reads again under it, so nothing one principal read stays on screen for another. The same principal verified
// again, or a session with no principal (signed out), changes nothing.
export function principalWatch() {
  let last = null;
  return now => {
    if (now == null) return false;
    const changed = last !== null && now !== last;
    last = now;
    return changed;
  };
}
