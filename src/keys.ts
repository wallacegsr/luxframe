/** Enter or the space bar on something that works as a button, as a tap does. */
export const onKey = (run: () => void) => (e: KeyboardEvent) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  run();
};
