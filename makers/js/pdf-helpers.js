/* Drawing and export helpers shared by the generatePDF() function of every maker page.
   Classic script: everything here is a global, called from each page's own layout code. */

// Page sizes and margins come from the template CSS custom properties (--pdf-width etc.).
function pdfCssNumber(name) {
  return parseInt(getComputedStyle(document.documentElement).getPropertyValue(name).trim());
}

// Colour of an element's background as [r, g, b] numbers (0-255).
function backgroundRgb(element) {
  return getComputedStyle(element).backgroundColor.match(/\d+/g).map(Number);
}

// New PDF document with the print settings every zine needs (duplex mode, no scaling).
async function createPdfDocument(duplex) {
  const pdf_doc = await PDFLib.PDFDocument.create();
  const printSettings = pdf_doc.catalog.getOrCreateViewerPreferences();
  printSettings.setDuplex(duplex);
  printSettings.setPrintScaling(PDFLib.PrintScaling.None);
  return pdf_doc;
}

// Add a sheet whose size is given by the template's --pdf-width / --pdf-height.
// Pass swap = true for the rotated (landscape <-> portrait) reverse side.
function addPdfSheet(pdf_doc, swap = false) {
  const size = [pdfCssNumber('--pdf-width'), pdfCssNumber('--pdf-height')];
  return pdf_doc.addPage(swap ? size.reverse() : size);
}

// Save the document and hand it to the browser as a download.
async function downloadPdf(pdf_doc, filename) {
  const pdf_bytes = await pdf_doc.save();
  const blob = new Blob([pdf_bytes], { type: 'application/pdf' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

// Cut/fold marks: red in the margins around the sheet, grey for glue-flap outlines.
function drawCutLine(pdf_page, start, end) {
  pdf_page.drawLine({ start, end, thickness: 1, color: PDFLib.rgb(1, 0, 0) });
}
function drawGuideLine(pdf_page, start, end) {
  pdf_page.drawLine({ start, end, thickness: 1, color: PDFLib.rgb(0.5, 0.5, 0.5) });
}

// Glue flaps: trapezoids hanging off one edge of a face (x, y = corner, w = edge length).
function drawFlapOutline(pdf_page, p0, p1, p2, p3) {
  drawGuideLine(pdf_page, p1, p2); // right diagonal
  drawGuideLine(pdf_page, p2, p3); // top
  drawGuideLine(pdf_page, p3, p0); // left diagonal
}
function flapN(pdf_page, x, y, w, depth, inset) {
  drawFlapOutline(pdf_page,
    { x: x,                y: y },
    { x: x + w,            y: y },
    { x: x + w - inset,    y: y + depth },
    { x: x + inset,        y: y + depth });
}
function flapS(pdf_page, x, y, w, depth, inset) {
  drawFlapOutline(pdf_page,
    { x: x,                y: y },
    { x: x + w,            y: y },
    { x: x + w - inset,    y: y - depth },
    { x: x + inset,        y: y - depth });
}
function flapE(pdf_page, x, y, w, depth, inset) {
  drawFlapOutline(pdf_page,
    { x: x,                y: y },
    { x: x,                y: y + w },
    { x: x + depth,        y: y + w - inset },
    { x: x + depth,        y: y + inset });
}
function flapW(pdf_page, x, y, w, depth, inset) {
  drawFlapOutline(pdf_page,
    { x: x,                y: y },
    { x: x,                y: y + w },
    { x: x - depth,        y: y + w - inset },
    { x: x - depth,        y: y + inset });
}

// Place a panel's image in a box. `rotated` is true for panels printed upside down.
async function placeImageInPDF(pdf_doc, pdf_page, page_elt, rotated, boxX, boxY, boxW, boxH) {
  return MakazeneEditor.placeCroppedImage(pdf_doc, pdf_page, page_elt, rotated ? 180 : 0, boxX, boxY, boxW, boxH);
}
// Same, with the rotation given in quarter turns (0-3).
async function placeImageTurnedInPDF(pdf_doc, pdf_page, page_elt, quarterTurns, boxX, boxY, boxW, boxH) {
  return MakazeneEditor.placeCroppedImage(pdf_doc, pdf_page, page_elt, 90 * quarterTurns, boxX, boxY, boxW, boxH);
}

// Light-grey label centred in a box, rotated by quarter turns (carousel part letters).
async function placeTextInPDF(pdf_doc, pdf_page, str, size, rotation, x, y, w, h) {
  const font = await pdf_doc.embedFont(PDFLib.StandardFonts.Helvetica);

  const cx = x + w / 2;
  const cy = y + h / 2;

  const textWidth = font.widthOfTextAtSize(str, size);
  const textHeight = size;

  pdf_page.pushOperators(PDFLib.pushGraphicsState());

  pdf_page.pushOperators(
    PDFLib.translate(cx, cy),
    PDFLib.rotateDegrees(90 * rotation)
  );

  pdf_page.drawText(str, {
    x: -textWidth / 2,
    y: -textHeight / 2,
    size: size,
    font,
    color: PDFLib.rgb(0.8, 0.8, 0.8)
  });

  pdf_page.pushOperators(PDFLib.popGraphicsState());
}
