/*
 * Loads the vendored Three.js r128 once and resolves with the THREE namespace.
 * Pinned to r128 for visual parity (see section 5.3 of the brief): later releases change colour
 * management and light units, which alters the look. Never load Three.js from a CDN at runtime.
 */

let promise = null;

/** True when the browser can create a WebGL context. Cheap enough to call before loading. */
export function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

/**
 * Resolves with the THREE namespace. Rejects when the file cannot load, so callers can fall back
 * to their no-WebGL path; the next call retries.
 */
export default function loadThree() {
  if (!promise) {
    promise = import('../../deps/three/three-r128.module.min.js').catch((err) => {
      promise = null;
      throw err;
    });
  }
  return promise;
}
