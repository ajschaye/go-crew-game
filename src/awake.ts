let lock: WakeLockSentinel | undefined;
let wanted = false;

/** Tilting does not count as touching, so without this the screen would dim in the middle of a drive. */
export async function keepAwake(value: boolean): Promise<void> {
  wanted = value;
  if (!value) {
    void lock?.release();
    lock = undefined;
    return;
  }
  try {
    const got = await navigator.wakeLock?.request('screen');
    if (wanted) lock = got;
    else void got?.release();
  } catch {
    // Low power mode can refuse. The game still works.
  }
}
