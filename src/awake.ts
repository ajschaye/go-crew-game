let lock: WakeLockSentinel | undefined;
let latest = 0;
let wanted = false;
// The browser lets go of the screen when the game is put away. Ask again when it comes back.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && wanted) void keepAwake(true);
});

/** Tilting does not count as touching, so without this the screen would dim in the middle of a drive. */
export async function keepAwake(value: boolean): Promise<void> {
  const current=++latest;
  wanted = value;
  if (!value) {
    void lock?.release();
    lock = undefined;
    return;
  }
  if(lock&&!lock.released)return;
  try {
    const got = await navigator.wakeLock?.request('screen');
    if (current===latest) lock = got;
    else void got?.release();
  } catch {
    // Low power mode can refuse. The game still works.
  }
}
