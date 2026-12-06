// Is JavaScript running with JIT? The calculator emulators are WebAssembly and JavaScript, which run
// 10 to 50 times slower without it, so on a phone the app times a short loop and says so when it's slow.
// On iPhone the web view has JIT unless the app runs under something that turns it off (LiveContainer's
// JIT-less mode, or Lockdown Mode); a sideloader's "Enable JIT" or LiveContainer's JIT setting brings it back.

/** How long a fixed, tight loop takes in milliseconds: tens with JIT, hundreds or thousands without. */
export function jitTime(): number {
  const t0 = performance.now();
  let x = 0;
  for (let i = 0; i < 20_000_000; i++) x = (x + i * 3) | 0;
  // Keep the result alive so the loop isn't removed.
  if (x === 0.5) console.log(x);
  return performance.now() - t0;
}

/** Slower than this (ms) means no JIT. A slow phone with JIT does the loop in well under it. */
export const JIT_SLOW_MS = 600;
