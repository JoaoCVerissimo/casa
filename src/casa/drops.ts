/** Files can be dropped anywhere on a page, not only on the box that says so. They can be pasted as well. */

type Take = (files: File[]) => void;
/** Each of them says who would take some files right now, if anybody would. */
const askers: (() => Take | undefined)[] = [];
const taker = () => askers.map((ask) => ask()).find((take) => take);

const files = (data: DataTransfer | null): File[] => [...(data?.files ?? [])];
const carries = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
let depth = 0;
const over = (on: boolean) => {
  if (!on) depth = 0;
  document.documentElement.classList.toggle('dropping', on && !!taker());
};

/** From now on, whoever `ask` names gets what somebody lets go of over the page. */
export function catching(ask: () => Take | undefined): void {
  askers.push(ask);
  if (askers.length > 1) return;
  addEventListener('dragenter', (e) => {
    if (!carries(e)) return;
    depth++;
    over(true);
  });
  addEventListener('dragleave', (e) => {
    if (carries(e) && --depth <= 0) over(false);
  });
  addEventListener('dragover', (e) => {
    // Without this the browser would leave the house and open the file.
    if (carries(e)) e.preventDefault();
  });
  addEventListener('drop', (e) => {
    if (!carries(e)) return;
    e.preventDefault();
    over(false);
    taker()?.(files(e.dataTransfer));
  });
  addEventListener('paste', (e) => {
    const got = files(e.clipboardData);
    const take = taker();
    if (!got.length || !take) return;
    e.preventDefault();
    take(got);
  });
}
