/** Whether there is a timer that somebody waits for. Every page asks that, so it is a file of its own, and as small as that. */
export function waiting(): boolean {
  try {
    return /"ends":\d/.test(localStorage.getItem('kitchen:timers') ?? '');
  } catch {
    return false;
  }
}
