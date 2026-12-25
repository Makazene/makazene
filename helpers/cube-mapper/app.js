const sourceCanvas = document.querySelector("#sourceCanvas");
const faceCanvasA = document.querySelector("#faceCanvasA");
const faceCanvasB = document.querySelector("#faceCanvasB");
const faceCanvasC = document.querySelector("#faceCanvasC");
const fileInput = document.querySelector("#fileInput");
const dropzone = document.querySelector("#dropzone");
const dropzonePreview = document.querySelector("#dropzonePreview");
const resolutionRange = document.querySelector("#resolutionRange");
const resolutionValue = document.querySelector("#resolutionValue");
const alphaGammaRange = document.querySelector("#alphaGammaRange");
const betaGammaRange = document.querySelector("#betaGammaRange");
const segmentAlpha = document.querySelector("#segmentAlpha");
const segmentBeta = document.querySelector("#segmentBeta");
const segmentGamma = document.querySelector("#segmentGamma");
const deltaRange = document.querySelector("#deltaRange");
const alphaValue = document.querySelector("#alphaValue");
const betaValue = document.querySelector("#betaValue");
const gammaValue = document.querySelector("#gammaValue");
const deltaValue = document.querySelector("#deltaValue");
const downloadZipButton = document.querySelector("#downloadZipButton");
const downloadAllButton = document.querySelector("#downloadAllButton");

const previewCanvases = [sourceCanvas, faceCanvasA, faceCanvasB, faceCanvasC];
const state = {
  sourceImage: null,
  outputSize: Number(resolutionRange.value),
  parameters: {
    alpha: Number(alphaGammaRange.value),
    beta: Number(betaGammaRange.value) - Number(alphaGammaRange.value),
    gamma: 1 - Number(betaGammaRange.value),
    delta: Number(deltaRange.value),
  },
};

function getContext(canvas) {
  return canvas.getContext("2d", { willReadFrequently: true });
}

function fitCanvas(canvas, size) {
  canvas.width = size;
  canvas.height = size;
}

function paintPlaceholder(canvas, label) {
  const ctx = getContext(canvas);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, "#f9f2e7");
  gradient.addColorStop(1, "#ead7c3");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "rgba(98, 87, 76, 0.16)";
  ctx.lineWidth = Math.max(1, canvas.width / 120);
  ctx.strokeRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "rgba(82, 66, 54, 0.8)";
  ctx.font = `700 ${Math.round(canvas.width * 0.075)}px "Space Grotesk", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, canvas.width / 2, canvas.height / 2);
}

function paintInitialState() {
  paintPlaceholder(sourceCanvas, "Cube");
  paintPlaceholder(faceCanvasA, "Face A");
  paintPlaceholder(faceCanvasB, "Face B");
  paintPlaceholder(faceCanvasC, "Face C");
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function formatParameter(value) {
  return value.toFixed(3);
}

function syncParameterUI() {
  const firstStop = state.parameters.alpha;
  const secondStop = state.parameters.alpha + state.parameters.beta;

  alphaGammaRange.value = firstStop.toFixed(3);
  betaGammaRange.value = secondStop.toFixed(3);

  segmentAlpha.style.left = "0%";
  segmentAlpha.style.width = `${firstStop * 100}%`;
  segmentBeta.style.left = `${firstStop * 100}%`;
  segmentBeta.style.width = `${state.parameters.beta * 100}%`;
  segmentGamma.style.left = `${secondStop * 100}%`;
  segmentGamma.style.width = `${state.parameters.gamma * 100}%`;

  deltaRange.value = state.parameters.delta.toFixed(3);

  alphaValue.textContent = formatParameter(state.parameters.alpha);
  betaValue.textContent = formatParameter(state.parameters.beta);
  gammaValue.textContent = formatParameter(state.parameters.gamma);
  deltaValue.textContent = formatParameter(state.parameters.delta);
}

function rerenderIfReady() {
  if (state.sourceImage) {
    transformImage(state.sourceImage);
  }
}

function updateTripleSlider(handle, rawValue) {
  const epsilon = 0.001;
  let firstStop = state.parameters.alpha;
  let secondStop = state.parameters.alpha + state.parameters.beta;

  if (handle === "alpha") {
    firstStop = clamp(rawValue, 0, secondStop - epsilon);
  } else {
    secondStop = clamp(rawValue, firstStop + epsilon, 1);
  }

  state.parameters.alpha = firstStop;
  state.parameters.beta = secondStop - firstStop;
  state.parameters.gamma = 1 - secondStop;
  state.parameters.delta = Math.min(state.parameters.delta, Math.max(0, state.parameters.beta));
  syncParameterUI();
  rerenderIfReady();
}

function updateDelta(rawValue) {
  state.parameters.delta = clamp(rawValue, 0, Math.max(0, state.parameters.beta));
  syncParameterUI();
  rerenderIfReady();
}

function normalize(vec) {
  const length = Math.hypot(vec.x, vec.y, vec.z);
  return {
    x: vec.x / length,
    y: vec.y / length,
    z: vec.z / length,
  };
}

function dot(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function subtract(a, b) {
  return {
    x: a.x - b.x,
    y: a.y - b.y,
    z: a.z - b.z,
  };
}

function add(a, b) {
  return {
    x: a.x + b.x,
    y: a.y + b.y,
    z: a.z + b.z,
  };
}

function scale(vec, amount) {
  return {
    x: vec.x * amount,
    y: vec.y * amount,
    z: vec.z * amount,
  };
}

function createSquareSourceCanvas(image) {
  const size = Math.min(image.naturalWidth || image.width, image.naturalHeight || image.height);
  const offsetX = Math.floor(((image.naturalWidth || image.width) - size) / 2);
  const offsetY = Math.floor(((image.naturalHeight || image.height) - size) / 2);
  const offscreen = document.createElement("canvas");
  offscreen.width = size;
  offscreen.height = size;
  const ctx = getContext(offscreen);
  ctx.drawImage(image, offsetX, offsetY, size, size, 0, 0, size, size);
  return offscreen;
}

function renderSourcePreview(squareCanvas) {
  dropzonePreview.src = squareCanvas.toDataURL("image/png");
  dropzone.classList.add("has-image");
}

function drawParallelogramImage(ctx, image, topLeft, topRight, bottomLeft) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(topLeft.x, topLeft.y);
  ctx.lineTo(topRight.x, topRight.y);
  ctx.lineTo(topRight.x + bottomLeft.x - topLeft.x, topRight.y + bottomLeft.y - topLeft.y);
  ctx.lineTo(bottomLeft.x, bottomLeft.y);
  ctx.closePath();
  ctx.clip();
  ctx.setTransform(
    (topRight.x - topLeft.x) / image.width,
    (topRight.y - topLeft.y) / image.width,
    (bottomLeft.x - topLeft.x) / image.height,
    (bottomLeft.y - topLeft.y) / image.height,
    topLeft.x,
    topLeft.y,
  );
  ctx.drawImage(image, 0, 0);
  ctx.restore();
}

function createRotatedCanvas(sourceCanvas) {
  const rotated = document.createElement("canvas");
  rotated.width = sourceCanvas.height;
  rotated.height = sourceCanvas.width;
  const rotatedCtx = getContext(rotated);
  rotatedCtx.translate(rotated.width / 2, rotated.height / 2);
  rotatedCtx.rotate(-Math.PI / 2);
  rotatedCtx.drawImage(
    sourceCanvas,
    -sourceCanvas.width / 2,
    -sourceCanvas.height / 2,
  );
  return rotated;
}

function shadeFace(ctx, topLeft, topRight, bottomLeft, fillStyle) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(topLeft.x, topLeft.y);
  ctx.lineTo(topRight.x, topRight.y);
  ctx.lineTo(topRight.x + bottomLeft.x - topLeft.x, topRight.y + bottomLeft.y - topLeft.y);
  ctx.lineTo(bottomLeft.x, bottomLeft.y);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.restore();
}

function renderIsometricPreview(size) {
  fitCanvas(sourceCanvas, size);
  const ctx = getContext(sourceCanvas);
  ctx.clearRect(0, 0, size, size);
  const rotatedLeftCanvas = createRotatedCanvas(faceCanvasB);

  const background = ctx.createLinearGradient(0, 0, size, size);
  background.addColorStop(0, "#fbf5ec");
  background.addColorStop(1, "#eadbc8");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, size, size);

  const joint = { x: size * 0.52, y: size * 0.28 };
  const rightVector = { x: size * 0.27, y: size * 0.16 };
  const leftVector = { x: -size * 0.27, y: size * 0.16 };
  const downVector = { x: 0, y: size * 0.36 };

  const leftTopLeft = joint;
  const leftTopRight = { x: joint.x, y: joint.y + downVector.y };
  const leftBottomLeft = { x: joint.x + leftVector.x, y: joint.y + leftVector.y };

  const rightTopLeft = joint;
  const rightTopRight = { x: joint.x + rightVector.x, y: joint.y + rightVector.y };
  const rightBottomLeft = { x: joint.x, y: joint.y + downVector.y };

  const floorTopLeft = { x: joint.x, y: joint.y + downVector.y };
  const floorTopRight = {
    x: floorTopLeft.x + rightVector.x,
    y: floorTopLeft.y + rightVector.y,
  };
  const floorBottomLeft = {
    x: floorTopLeft.x + leftVector.x,
    y: floorTopLeft.y + leftVector.y,
  };

  drawParallelogramImage(ctx, rotatedLeftCanvas, leftTopLeft, leftTopRight, leftBottomLeft);
  drawParallelogramImage(ctx, faceCanvasA, rightTopLeft, rightTopRight, rightBottomLeft);
  drawParallelogramImage(ctx, faceCanvasC, floorTopLeft, floorTopRight, floorBottomLeft);

  shadeFace(ctx, leftTopLeft, leftTopRight, leftBottomLeft, "rgba(40, 25, 12, 0.08)");
  shadeFace(ctx, rightTopLeft, rightTopRight, rightBottomLeft, "rgba(255, 255, 255, 0.05)");
  shadeFace(ctx, floorTopLeft, floorTopRight, floorBottomLeft, "rgba(120, 72, 39, 0.06)");

  ctx.save();
  ctx.strokeStyle = "rgba(73, 50, 31, 0.26)";
  ctx.lineWidth = Math.max(1.25, size / 280);
  ctx.beginPath();
  ctx.moveTo(joint.x + leftVector.x, joint.y + leftVector.y);
  ctx.lineTo(joint.x, joint.y);
  ctx.lineTo(joint.x + rightVector.x, joint.y + rightVector.y);
  ctx.lineTo(joint.x + rightVector.x, joint.y + rightVector.y + downVector.y);
  ctx.lineTo(joint.x, joint.y + downVector.y);
  ctx.lineTo(joint.x + leftVector.x, joint.y + leftVector.y + downVector.y);
  ctx.closePath();
  ctx.moveTo(joint.x, joint.y);
  ctx.lineTo(joint.x, joint.y + downVector.y);
  ctx.moveTo(joint.x + leftVector.x, joint.y + leftVector.y);
  ctx.lineTo(joint.x + leftVector.x, joint.y + leftVector.y + downVector.y);
  ctx.moveTo(joint.x + rightVector.x, joint.y + rightVector.y);
  ctx.lineTo(joint.x + rightVector.x, joint.y + rightVector.y + downVector.y);
  ctx.stroke();
  ctx.restore();
}

function renderFaces(squareCanvas, outputSize) {
  const sourceCtx = getContext(squareCanvas);
  const sourceData = sourceCtx.getImageData(0, 0, squareCanvas.width, squareCanvas.height);
  const { beta, gamma, delta } = state.parameters;
  const faceDefinitions = [
    {
      canvas: faceCanvasA,
      mapToSource: (x, y) => ({
        sourceX: 0.5 + x / 2,
        sourceY:
          1 - delta - (1 - delta - gamma) * x + y * (delta + x * (beta - delta)),
      }),
    },
    {
      canvas: faceCanvasB,
      mapToSource: (x, y) => ({
        sourceX: x / 2,
        sourceY:
          gamma + beta * y + x * (1 - delta - gamma + y * (delta - beta)),
      }),
    },
    {
      canvas: faceCanvasC,
      mapToSource: (x, y) => ({
        sourceX: x / 2 + y / 2,
        sourceY:
          (1 - x) * gamma +
          y * (1 - delta + (gamma - 1 + delta) * x - (1 - x) * gamma),
      }),
    },
  ];

  for (const face of faceDefinitions) {
    fitCanvas(face.canvas, outputSize);
    const targetCtx = getContext(face.canvas);
    const imageData = targetCtx.createImageData(outputSize, outputSize);
    const targetPixels = imageData.data;

    for (let y = 0; y < outputSize; y += 1) {
      const canvasY = y;
      const normalizedY = 1 - (canvasY / (outputSize - 1 || 1));
      for (let x = 0; x < outputSize; x += 1) {
        const normalizedX = x / (outputSize - 1 || 1);
        const warped = face.mapToSource(normalizedX, normalizedY);
        const sampleX = clamp(
          Math.round(warped.sourceX * (squareCanvas.width - 1)),
          0,
          squareCanvas.width - 1,
        );
        const sampleY = clamp(
          Math.round((1 - warped.sourceY) * (squareCanvas.height - 1)),
          0,
          squareCanvas.height - 1,
        );

        const sourceIndex = (sampleY * squareCanvas.width + sampleX) * 4;
        const targetIndex = (canvasY * outputSize + x) * 4;

        targetPixels[targetIndex] = sourceData.data[sourceIndex];
        targetPixels[targetIndex + 1] = sourceData.data[sourceIndex + 1];
        targetPixels[targetIndex + 2] = sourceData.data[sourceIndex + 2];
        targetPixels[targetIndex + 3] = sourceData.data[sourceIndex + 3];
      }
    }

    targetCtx.putImageData(imageData, 0, 0);
  }
}

function transformImage(image) {
  const squareCanvas = createSquareSourceCanvas(image);
  renderSourcePreview(squareCanvas);
  renderFaces(squareCanvas, state.outputSize);
  renderIsometricPreview(Math.min(squareCanvas.width, 1024));
  state.sourceImage = image;
  downloadZipButton.disabled = false;
  downloadAllButton.disabled = false;
}

async function loadImage(file) {
  const bitmapUrl = URL.createObjectURL(file);
  const image = new Image();
  image.decoding = "async";

  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = reject;
    image.src = bitmapUrl;
  });

  transformImage(image);
  URL.revokeObjectURL(bitmapUrl);
}

function handleFile(file) {
  if (!file || !file.type.startsWith("image/")) {
    return;
  }

  loadImage(file).catch((error) => {
    console.error("Unable to process the image.", error);
    window.showErrorModal?.("This image could not be read. Please choose a PNG, JPEG or WebP image.");
  });
}

function triggerDownload(url, filename) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
}

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("Canvas export failed."));
      }
    }, "image/png");
  });
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.length; index += 1) {
    crc = crcTable[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeUint16(view, offset, value) {
  view.setUint16(offset, value, true);
}

function writeUint32(view, offset, value) {
  view.setUint32(offset, value >>> 0, true);
}

function createZip(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const content = new Uint8Array(file.data);
    const crc = crc32(content);

    const localHeader = new ArrayBuffer(30 + nameBytes.length);
    const localView = new DataView(localHeader);
    writeUint32(localView, 0, 0x04034b50);
    writeUint16(localView, 4, 20);
    writeUint16(localView, 6, 0);
    writeUint16(localView, 8, 0);
    writeUint16(localView, 10, 0);
    writeUint16(localView, 12, 0);
    writeUint32(localView, 14, crc);
    writeUint32(localView, 18, content.length);
    writeUint32(localView, 22, content.length);
    writeUint16(localView, 26, nameBytes.length);
    writeUint16(localView, 28, 0);
    new Uint8Array(localHeader, 30).set(nameBytes);
    localParts.push(new Uint8Array(localHeader), content);

    const centralHeader = new ArrayBuffer(46 + nameBytes.length);
    const centralView = new DataView(centralHeader);
    writeUint32(centralView, 0, 0x02014b50);
    writeUint16(centralView, 4, 20);
    writeUint16(centralView, 6, 20);
    writeUint16(centralView, 8, 0);
    writeUint16(centralView, 10, 0);
    writeUint16(centralView, 12, 0);
    writeUint16(centralView, 14, 0);
    writeUint32(centralView, 16, crc);
    writeUint32(centralView, 20, content.length);
    writeUint32(centralView, 24, content.length);
    writeUint16(centralView, 28, nameBytes.length);
    writeUint16(centralView, 30, 0);
    writeUint16(centralView, 32, 0);
    writeUint16(centralView, 34, 0);
    writeUint16(centralView, 36, 0);
    writeUint32(centralView, 38, 0);
    writeUint32(centralView, 42, offset);
    new Uint8Array(centralHeader, 46).set(nameBytes);
    centralParts.push(new Uint8Array(centralHeader));

    offset += localHeader.byteLength + content.length;
  }

  const centralDirectorySize = centralParts.reduce((sum, part) => sum + part.byteLength, 0);
  const endRecord = new ArrayBuffer(22);
  const endView = new DataView(endRecord);
  writeUint32(endView, 0, 0x06054b50);
  writeUint16(endView, 4, 0);
  writeUint16(endView, 6, 0);
  writeUint16(endView, 8, files.length);
  writeUint16(endView, 10, files.length);
  writeUint32(endView, 12, centralDirectorySize);
  writeUint32(endView, 16, offset);
  writeUint16(endView, 20, 0);

  return new Blob([...localParts, ...centralParts, new Uint8Array(endRecord)], {
    type: "application/zip",
  });
}

async function downloadAllPNGs() {
  const canvases = [
    [faceCanvasA, "cube-face-a.png"],
    [faceCanvasB, "cube-face-b.png"],
    [faceCanvasC, "cube-face-c.png"],
  ];

  for (const [canvas, filename] of canvases) {
    const blob = await canvasToBlob(canvas);
    const url = URL.createObjectURL(blob);
    triggerDownload(url, filename);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}

async function downloadZip() {
  const files = [];
  const canvases = [
    [faceCanvasA, "cube-face-a.png"],
    [faceCanvasB, "cube-face-b.png"],
    [faceCanvasC, "cube-face-c.png"],
  ];

  for (const [canvas, filename] of canvases) {
    const blob = await canvasToBlob(canvas);
    files.push({
      name: filename,
      data: await blob.arrayBuffer(),
    });
  }

  const zipBlob = createZip(files);
  const url = URL.createObjectURL(zipBlob);
  triggerDownload(url, "cube-face-images.zip");
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

dropzone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropzone.classList.add("dragover");
});

dropzone.addEventListener("dragleave", () => {
  dropzone.classList.remove("dragover");
});

dropzone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropzone.classList.remove("dragover");
  handleFile(event.dataTransfer?.files?.[0]);
});

fileInput.addEventListener("change", (event) => {
  handleFile(event.target.files?.[0]);
});

resolutionRange.addEventListener("input", () => {
  state.outputSize = Number(resolutionRange.value);
  resolutionValue.textContent = `${state.outputSize} px`;

  rerenderIfReady();
});

alphaGammaRange.addEventListener("input", () => {
  updateTripleSlider("alpha", Number(alphaGammaRange.value));
});

betaGammaRange.addEventListener("input", () => {
  updateTripleSlider("beta", Number(betaGammaRange.value));
});

deltaRange.addEventListener("input", () => {
  updateDelta(Number(deltaRange.value));
});

downloadAllButton.addEventListener("click", () => {
  downloadAllPNGs().catch((error) => {
    console.error("Unable to download the PNG files.", error);
    window.showErrorModal?.("Unable to download the PNG files.");
  });
});

downloadZipButton.addEventListener("click", () => {
  downloadZip().catch((error) => {
    console.error("Unable to build the ZIP file.", error);
    window.showErrorModal?.("Unable to build the ZIP file.");
  });
});

previewCanvases.forEach((canvas) => fitCanvas(canvas, 512));
syncParameterUI();
paintInitialState();
