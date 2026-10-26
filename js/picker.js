// Picker: choosing from a list of offers with the keyboard. The page shows the offers (buttons inside
// the list element) and decides what picking one means; this adds the keys. The down and up arrows move
// through the offers, Enter picks the one highlighted, and Escape puts the list away. The mouse needs
// nothing from here: a page's offers can have their own click handlers.
//
//   wirePicker({ inputEl, listEl, onPick, onClose });
//
// `onPick(option)` is called with the highlighted button (by default it clicks it, so the page's own
// click handler runs); `onClose()` is called on Escape, for the page to put the list away. The offers
// may be redrawn at any time. The highlighted one carries the class "picker-active" (styled in
// css/theme.css) and aria-selected="true".
//
// First written for picking a merchant (the code there is where this came from); see
// how-we-work/design.md: anything you pick from a list works from the keyboard.

function wirePicker({ inputEl, listEl, onPick = (option) => option.click(), onClose = () => {} }) {
  let current = null;

  const options = () => [...listEl.querySelectorAll('button')];

  function highlight(option) {
    current = option;
    options().forEach(el => {
      const on = el === option;
      el.classList.toggle('picker-active', on);
      el.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  // Typing changes what is offered, so the highlight starts over.
  inputEl.addEventListener('input', () => highlight(null));

  inputEl.addEventListener('keydown', (ev) => {
    const all = options();
    // If the offers were redrawn, the old highlight is gone.
    const at = current && all.includes(current) ? all.indexOf(current) : -1;

    if (ev.key === 'ArrowDown' && all.length) {
      ev.preventDefault();
      highlight(all[Math.min(at + 1, all.length - 1)]);
    } else if (ev.key === 'ArrowUp' && all.length) {
      ev.preventDefault();
      highlight(all[Math.max(at - 1, 0)]);
    } else if (ev.key === 'Enter' && at >= 0) {
      ev.preventDefault();
      const chosen = all[at];
      highlight(null);
      onPick(chosen);
    } else if (ev.key === 'Escape' && all.length) {
      ev.preventDefault();
      highlight(null);
      onClose();
    }
  });
}
