import { key } from './dom';

/** A button for something that cannot be taken back. As long as there is something to lose, it says so first, and only does it when it is touched again. */
export function twice(text: string, sure: string, loses: () => boolean, act: () => void): HTMLButtonElement {
  let back = 0;
  let asked = false;
  const calm = () => {
    clearTimeout(back);
    asked = false;
    it.textContent = text;
  };
  const it = key(text, () => {
    if (!asked && loses()) {
      asked = true;
      it.textContent = sure;
      back = window.setTimeout(calm, 5000);
      return;
    }
    calm();
    act();
  }, true);
  it.addEventListener('blur', calm);
  return it;
}
