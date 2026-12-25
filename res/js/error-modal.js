/* Shared modal error warning. Replaces alert(): window.showErrorModal(message[, title]). */
(function () {
  'use strict';
  var overlay = null, body = null, okButton = null, previousFocus = null;

  function injectStyles() {
    if (document.getElementById('makazene-error-modal-styles')) return;
    var style = document.createElement('style');
    style.id = 'makazene-error-modal-styles';
    style.textContent =
      '#makazene-error-modal{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(20,16,14,.55);font-family:system-ui,-apple-system,"Segoe UI",sans-serif}' +
      '#makazene-error-modal[hidden]{display:none}' +
      '#makazene-error-modal .mz-dialog{box-sizing:border-box;width:min(100%,26rem);max-height:calc(100dvh - 32px);overflow:auto;background:#fff;color:#1a1a1a;border-radius:12px;border-top:6px solid #b3261e;box-shadow:0 12px 40px rgba(0,0,0,.35);padding:20px 22px 18px}' +
      '#makazene-error-modal h2{margin:0 0 10px;font-size:1.15rem;line-height:1.3;color:#8c1d18}' +
      '#makazene-error-modal p{margin:0 0 10px;font-size:1rem;line-height:1.45;white-space:pre-line;overflow-wrap:anywhere}' +
      '#makazene-error-modal .mz-actions{display:flex;justify-content:flex-end;margin-top:14px}' +
      '#makazene-error-modal button{font:600 15px system-ui,sans-serif;padding:9px 22px;border-radius:6px;border:1px solid #1a1a1a;background:#1a1a1a;color:#fff;cursor:pointer}' +
      '#makazene-error-modal button:focus-visible{outline:none}';
    document.head.appendChild(style);
  }

  function build() {
    injectStyles();
    overlay = document.createElement('div');
    overlay.id = 'makazene-error-modal';
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="mz-dialog" role="alertdialog" aria-modal="true" aria-labelledby="mz-error-title" aria-describedby="mz-error-body">' +
      '<h2 id="mz-error-title"></h2><div id="mz-error-body"></div>' +
      '<div class="mz-actions"><button type="button">OK</button></div></div>';
    document.body.appendChild(overlay);
    body = overlay.querySelector('#mz-error-body');
    okButton = overlay.querySelector('button');
    okButton.addEventListener('click', close);
    overlay.addEventListener('click', function (event) { if (event.target === overlay) close(); });
    // Keep keyboard focus inside the dialog, and stop page shortcuts firing underneath it.
    overlay.addEventListener('keydown', function (event) {
      event.stopPropagation();
      if (event.key === 'Escape') { event.preventDefault(); close(); }
      else if (event.key === 'Tab') { event.preventDefault(); okButton.focus(); }
    });
  }

  function close() {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    body.textContent = '';
    if (previousFocus && document.contains(previousFocus)) { try { previousFocus.focus(); } catch (e) {} }
    previousFocus = null;
  }

  function show(message, title) {
    if (!overlay) build();
    var text = message instanceof Error ? message.message : String(message == null ? 'Something went wrong.' : message);
    var paragraph = document.createElement('p');
    paragraph.textContent = text;
    if (overlay.hidden) {
      previousFocus = document.activeElement;
      body.textContent = '';
      overlay.querySelector('#mz-error-title').textContent = title || 'Something went wrong';
      overlay.hidden = false;
    }
    body.appendChild(paragraph);   // further errors while open are added below the first
    okButton.focus();
  }

  window.showErrorModal = function (message, title) {
    if (document.body) show(message, title);
    else document.addEventListener('DOMContentLoaded', function () { show(message, title); });
  };
})();
