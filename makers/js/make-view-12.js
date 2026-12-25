/* "Instructions how to make" for the Neverending Zine (maker 12): Menu → Instructions how to make, or press I.
   Shows the seven-step picture (instruction-images/instructions-12.png) in a dialog; I or Esc closes it again. */
(function () {
  'use strict';
  const style = document.createElement('style');
  style.textContent = `
    #make-steps { border: 2px solid #1c1a17; background: #f6f1e4; box-shadow: 6px 6px 0 #1c1a17; padding: 14px 14px 12px; max-width: min(96vw, 46rem); max-height: 96dvh; overflow: auto; color: #1c1a17; }
    #make-steps::backdrop { background: rgba(28, 26, 23, .55); }
    #make-steps img { display: block; width: min(100%, 34rem); height: auto; margin: 0 auto; }
    #make-steps .mk-close { display: block; margin: 12px auto 0; font: inherit; font-family: 'Courier New', monospace; padding: 6px 18px; border: 2px solid #1c1a17; background: #f6f1e4; color: #1c1a17; cursor: pointer; }
    #make-steps .mk-close:hover { background: #b3261e; color: #fff; border-color: #b3261e; }
    #make-button kbd { margin-left: .6em; }`;
  document.head.append(style);

  let dialog = null;
  function open() {
    if (dialog) return;
    const previous = document.activeElement;
    dialog = document.createElement('dialog');
    dialog.id = 'make-steps';
    dialog.setAttribute('aria-label', 'How to make the zine');
    dialog.innerHTML = '<img src="instruction-images/instructions-12.png" alt="Seven steps: 1 fold the sheet into 4×4 squares; 2 cut out the central four squares; 3 glue the top right and bottom left corners; 4 fold the upper and lower rows inwards; 5 glue the top left and bottom right corners; 6 fold the left and right columns inwards; 7 fold out horizontally and vertically, cycling through the four images."><button type="button" class="mk-close">Close</button>';
    document.body.append(dialog);
    dialog.showModal();
    dialog.querySelector('.mk-close').onclick = () => dialog.close();
    dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => {
      dialog.remove(); dialog = null;
      (previous && document.contains(previous) ? previous : document.getElementById('menu-toggle'))?.focus({ preventScroll: true });
    });
  }
  window.openMake = open;

  document.addEventListener('keydown', event => {
    if (event.key.toLowerCase() !== 'i' || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    if (dialog) { if (!event.repeat) { event.preventDefault(); dialog.close(); } return; }
    if (event.repeat || event.target.isContentEditable || event.target.closest?.('input, textarea, select') ||
        document.querySelector('dialog[open], #instructions-modal:not([hidden]), #working-modal:not([hidden]), #makazene-error-modal:not([hidden]), .clr-picker.clr-open')) return;
    event.preventDefault();
    const panel = document.getElementById('menu-panel');
    if (panel && !panel.hidden) { panel.hidden = true; document.getElementById('menu-toggle')?.setAttribute('aria-expanded', 'false'); }
    open();
  });
  document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('make-button');
    if (!button) return;
    const hint = document.createElement('kbd');
    hint.setAttribute('aria-hidden', 'true'); hint.textContent = 'I';
    button.setAttribute('aria-keyshortcuts', 'i'); button.append(hint);
  });
})();
