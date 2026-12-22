/**
 * MediaPipe's WASM runtime emits informational TensorFlow Lite XNNPACK messages
 * (`INFO: Created TensorFlow Lite XNNPACK delegate for CPU.`) to stderr, which
 * Emscripten routes to `console.error`. In Next.js dev mode, this triggers the
 * Console Error overlay even though nothing failed. This helper downgrades those
 * benign INFO lines to `console.info` during synchronous WASM inference calls,
 * falling back safely if `console.error` is non-writable.
 */
export function runWithTfliteInfoFilter<T>(fn: () => T): T {
  if (typeof console === "undefined" || typeof console.error !== "function") {
    return fn();
  }
  const originalError = console.error;
  let patched = false;
  try {
    console.error = (...args: unknown[]) => {
      const first = args[0];
      if (
        typeof first === "string" &&
        first.includes("INFO: Created TensorFlow Lite XNNPACK delegate")
      ) {
        console.info(...args);
        return;
      }
      originalError.apply(console, args);
    };
    patched = true;
  } catch {
    // Ignore if console.error is read-only in this environment
  }
  try {
    return fn();
  } finally {
    if (patched) {
      try {
        console.error = originalError;
      } catch {
        // Ignore restore failure
      }
    }
  }
}
