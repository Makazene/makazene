/* Behaviour shared by every zine maker page: page menu, background colours, instructions
   dialog, drop zones and the colour picker. Load at the END of <body>, after the panels
   exist. Each page keeps only its own layout-specific generatePDF(). */

// --------------------------------------------
// COLOUR PICKER (Coloris)
// --------------------------------------------

Coloris({
  el: '#coloris-field',
  parent: null,
  theme: 'large',
  closeButton: true,
  closeLabel: 'Choose',
  clearButton: true,
  label: 'Cancel',
  wrap: false,
  formatToggle: false,
  margin: 0,
  swatchesOnly: false,
  alpha: false,
  focusInput: true,
  selectInput: true,
  autoClose: true,
  inline: false,
  defaultColor: '#ffffff',
});

// The panel being recoloured, or null when the global background is being set.
var coloris_target = null;
var coloris_saved_colour = null;
var old_coloris_listener = null;

function openGlobalBackground() {
  // Colour starts out white
  document.getElementById('coloris-field').value = '#ffffff';

  coloris_target = null;
  document.getElementById('coloris-field').click();

  addListenerToColoris();
}

function addListenerToColoris() {
  const closeButton = () => document.getElementById('clr-close');

  // Remove old listener
  if (old_coloris_listener)
    closeButton()?.removeEventListener('click', old_coloris_listener);

  old_coloris_listener = () => {
    const colour = document.getElementById('clr-color-value').value;
    if (coloris_target == null) {
      // Global background update: image panels and (in fold-in-pages) the glue panels
      document.querySelectorAll('.dropzone, .not-a-dropzone').forEach(page => {
        page.style.backgroundColor = colour;
      });
    } else {
      coloris_target.style.backgroundColor = colour;
    }
    MakazeneEditor.checkpoint();
  };

  closeButton()?.addEventListener('click', old_coloris_listener);
}

// --------------------------------------------
// INSTRUCTIONS
// --------------------------------------------

function openInstructions() {
  document.getElementById('instructions-modal').hidden = false;
}
function closeInstructions() {
  document.getElementById('instructions-modal').hidden = true;
}

// --------------------------------------------
// PAGE MENU (opened by clicking a panel)
// --------------------------------------------

function pagemenu_containcover() {
  const menu = document.getElementById('page-menu');
  const dz = document.getElementById(menu._pageid);
  const img = dz.querySelector("img");

  // If there is an image, switch contain/cover
  if (img) {
    img.style.objectFit = img.style.objectFit === "contain" ? "cover" : "contain";
    MakazeneEditor.refreshCrop(dz);
    MakazeneEditor.checkpoint();
  }
  menu.hidden = true;
}

function pagemenu_removeimage() {
  const menu = document.getElementById('page-menu');
  const dz = document.getElementById(menu._pageid);
  const img = dz.querySelector("img");

  // If there is an image, remove it
  if (img) {
    MakazeneEditor.releasePreview(dz);
    img.remove();

    dz._imgBytes = null;
    dz._imgType = null;
    MakazeneEditor.checkpoint();
  }
  menu.hidden = true;
}

function pagemenu_setbackground() {
  const menu = document.getElementById('page-menu');
  const dz = document.getElementById(menu._pageid);

  // Set target of setbackground and save colour
  coloris_target = dz;
  coloris_saved_colour = getComputedStyle(dz).backgroundColor;

  // Set up initial colour of coloris
  document.getElementById('coloris-field').value = coloris_saved_colour;

  // Open coloris colour picker
  document.getElementById('coloris-field').click();

  addListenerToColoris();
  menu.hidden = true;
}

// --------------------------------------------
// LISTENERS
// --------------------------------------------

// Hold 'h' to hide the page information overlays
document.addEventListener('keydown', (e) => {
  if (e.key === 'h' || e.key === 'H') {
    document.querySelectorAll('.overlay-info').forEach(elt => {
      elt.style.display = 'none';
    });
  }
});
document.addEventListener('keyup', (e) => {
  if (e.key === 'h' || e.key === 'H') {
    document.querySelectorAll('.overlay-info').forEach(elt => {
      elt.style.display = '';
    });
  }
});

// Any key closes the page menu; Escape also closes the instructions
document.addEventListener('keydown', (e) => {
  if (!document.getElementById('instructions-modal').hidden && e.key === 'Escape')
    closeInstructions();
  if (!document.getElementById('page-menu').hidden) document.getElementById('page-menu').hidden = true;
});

// Clicking anywhere else closes the page menu
document.addEventListener('click', () => {
  const menu = document.getElementById('page-menu');
  if (!menu.hidden) menu.hidden = true;
});

// Drop zones: click opens the page menu, dropping a file loads the image
for (const dropzone of document.getElementsByClassName("dropzone")) {
  dropzone._imgBytes = null;
  dropzone._imgType = null;

  dropzone.addEventListener('click', (e) => {
    e.stopPropagation();
    const dz = e.currentTarget;

    const menu = document.getElementById('page-menu');
    // If the menu is already showing, remove it
    if (!menu.hidden) {
      menu.hidden = true;
      return;
    }

    // Disable/enable menu items depending on whether there is an image
    const itemClass = dz.querySelector("img") ? 'page-menu-item' : 'page-menu-item-disabled';
    menu.children[0].className = itemClass;
    menu.children[1].className = itemClass;
    menu._pageid = dz.id;

    // Move menu to location and show
    MakazeneEditor.showPageMenu(menu, e.clientX, e.clientY);
  });

  dropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    e.currentTarget.classList.add("dragover");
  });

  dropzone.addEventListener("dragleave", (e) => {
    e.currentTarget.classList.remove("dragover");
  });

  dropzone.addEventListener("drop", async (e) => {
    e.preventDefault();

    const dz = e.currentTarget;
    dz.classList.remove("dragover");

    const file = e.dataTransfer.files[0];
    if (file) await MakazeneEditor.loadImage(dz, file);
  });
}

// --------------------------------------------
// HELP: the ? key and the ? button at the right of the top bar
// --------------------------------------------

(function () {
  const helpCommand = document.querySelector('.instructions');          // "Help" in the menu
  const openHelp = () => helpCommand.click();

  // Shortcut hint in the menu, like the other commands
  const hint = document.createElement('kbd');
  hint.setAttribute('aria-hidden', 'true');
  hint.textContent = '?';
  helpCommand.setAttribute('aria-keyshortcuts', '?');
  helpCommand.append(hint);

  // Round ? button at the right end of the bar
  const circle = document.createElement('button');
  circle.type = 'button';
  circle.id = 'help-circle';
  circle.title = 'Help (?)';
  circle.setAttribute('aria-label', 'Help');
  circle.setAttribute('aria-keyshortcuts', '?');
  circle.innerHTML = '<span aria-hidden="true">?</span>';
  circle.addEventListener('click', openHelp);
  document.getElementById('maker-menu').append(circle);

  // ? opens the help, and closes it again
  document.addEventListener('keydown', (e) => {
    if (e.key !== '?' || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (!document.getElementById('instructions-modal').hidden) {
      e.preventDefault();
      closeInstructions();
      return;
    }
    if (e.target.isContentEditable || e.target.closest?.('input, textarea, select') ||
        document.querySelector('dialog[open], #working-modal:not([hidden]), #makazene-error-modal:not([hidden]), .clr-picker.clr-open')) return;
    e.preventDefault();
    const panel = document.getElementById('menu-panel');
    if (panel && !panel.hidden) {
      panel.hidden = true;
      document.getElementById('menu-toggle')?.setAttribute('aria-expanded', 'false');
    }
    openHelp();
  });
})();

// --------------------------------------------
// EXPORT: the ways of getting the zine out (PDF, shareable file, video) sit together in the menu under their own heading, and
// the PDF, the one most people come for, also has a button in the bar.
// --------------------------------------------

(function () {
  const panel = document.getElementById('menu-panel');
  const pdf = panel && panel.querySelector('.to-pdf');
  if (!pdf) return;
  const group = document.createElement('div');
  group.id = 'export-tools';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Export');
  const heading = document.createElement('div');
  heading.className = 'menu-heading';
  heading.setAttribute('aria-hidden', 'true');
  heading.textContent = 'Export';
  pdf.before(group);
  group.append(heading, pdf, ...['export-viewer-button', 'export-video-button'].map(id => document.getElementById(id)).filter(Boolean));

  const bar = document.createElement('button');
  bar.type = 'button';
  bar.id = 'bar-pdf';
  bar.title = 'Generate pdf (' + (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘E' : 'Ctrl+E') + ')';
  bar.innerHTML = '<span class="long">Generate pdf</span><span class="short">PDF</span>';
  bar.addEventListener('click', () => pdf.click());
  const help = document.getElementById('help-circle');
  if (help) help.before(bar); else document.getElementById('maker-menu').append(bar);
})();
