/**
 * Gets the browser's loudspeakers ready before anybody wants to hear something. Starting them takes up to a
 * second, and the page stands still for all of it if a sound is the first thing that asks. Asking which ones
 * there are starts them as well, but on the side. Nobody gets asked for permission, and nothing is kept.
 */
export function loudspeakers(): void {
  // Only pages that nobody can tamper with on the way may ask.
  void navigator.mediaDevices?.enumerateDevices().catch(() => undefined);
}
