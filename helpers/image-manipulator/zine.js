// Global variables
let image_present = false;
let panning = false;
let active_pointer_id = null;

let panning_start = {};
let panning_origin = {};

let aspect_ratio = { w: 1, h: 1}
let image_fit_mode = "cover";

let image_scale = 1.0

let rotation_angle = 0;
let flip_vertically = false;
let flip_horizontally = false;

let translate = { x:0, y:0};

let grid_horizontal = 1;
let grid_vertical = 1;

let export_mime_type = "image/png";
let export_extension = "png";

let background_colour = "#ffffff";

function resetGlobalVariables() {
    image_scale = 1.0
    rotation_angle = 0;
    flip_vertically = false;
    flip_horizontally = false;
    translate = { x:0, y:0};
    image_fit_mode = "cover";
}

function getPreferredExportFormat(file) {
    const fallback = { mime_type: "image/png", extension: "png" };
    if (!file) return fallback;

    const extension = file.name.includes(".")
        ? file.name.split(".").pop().toLowerCase()
        : "";

    if (file.type === "image/jpeg" || extension === "jpg" || extension === "jpeg") {
        return { mime_type: "image/jpeg", extension: "jpg" };
    }
    if (file.type === "image/webp" || extension === "webp") {
        return { mime_type: "image/webp", extension: "webp" };
    }
    if (file.type === "image/png" || extension === "png") {
        return { mime_type: "image/png", extension: "png" };
    }

    return fallback;
}

function drawGrid() {
    const grid = document.getElementById('grid');
    const w = grid.clientWidth;
    const h = grid.clientHeight;

    // get top left of dropbox
    const image_panel_rect = document.getElementById('image-panel').getBoundingClientRect();
    const dropzone_rect = document.getElementById('dropzone').getBoundingClientRect();

    const left = dropzone_rect.left - image_panel_rect.left;
    const right = left + dropzone_rect.width;
    const top = dropzone_rect.top - image_panel_rect.top;
    const bottom = top + dropzone_rect.height;

    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", "100%");
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.setAttribute("preserveAspectRatio", "none");

    const g = document.createElementNS(svgNS, "g");
    g.setAttribute("stroke", "#ff0000");
    g.setAttribute("stroke-width", "2");
    g.setAttribute("stroke-dasharray", "6 4");
    g.setAttribute("fill", "none");

    const delta_x = (right-left)/grid_horizontal;
    let x = left;
    for (let i = 0; i <= grid_horizontal; i++) {
        const line = document.createElementNS(svgNS, "line");
        line.setAttribute("x1", x);
        line.setAttribute("y1", top-10);
        line.setAttribute("x2", x);
        line.setAttribute("y2", bottom+10);
        g.appendChild(line);

        x += delta_x;
    }
    const delta_y = (bottom-top)/grid_vertical;
    let y = top;
    for (let i = 0; i <= grid_vertical; i++) {
        const line = document.createElementNS(svgNS, "line");
        line.setAttribute("x1", left-10);
        line.setAttribute("y1", y);
        line.setAttribute("x2", right+10);
        line.setAttribute("y2", y);
        g.appendChild(line);

        y += delta_y;
    }

    svg.appendChild(g);
    grid.innerHTML = "";
    grid.appendChild(svg);
}

function applyImageTransform() {
    const preview = document.getElementById("preview");
    const image_scale_x = image_scale * (flip_horizontally?(-1):1);
    const image_scale_y = image_scale * (flip_vertically?(-1):1);
    preview.style.transform = 
        `translate(${translate.x}px, ${translate.y}px) `+
        `rotate(${rotation_angle}deg) `+ 
        `scale(${image_scale_x}, ${image_scale_y})`
    ;
}

function getOrientedImageSize(naturalWidth, naturalHeight) {
    const normalized_rotation = ((rotation_angle % 360) + 360) % 360;
    const is_quarter_turn = normalized_rotation === 90 || normalized_rotation === 270;

    return is_quarter_turn
        ? { width: naturalHeight, height: naturalWidth }
        : { width: naturalWidth, height: naturalHeight };
}

function getRenderedImageSize(frameWidth, frameHeight, naturalWidth, naturalHeight) {
    if (!naturalWidth || !naturalHeight) {
        return { width: frameWidth, height: frameHeight };
    }

    const oriented_size = getOrientedImageSize(naturalWidth, naturalHeight);
    const width_scale = frameWidth / oriented_size.width;
    const height_scale = frameHeight / oriented_size.height;
    const scale = image_fit_mode === "contain"
        ? Math.min(width_scale, height_scale)
        : Math.max(width_scale, height_scale);

    return {
        width: naturalWidth * scale,
        height: naturalHeight * scale
    };
}

function setImageFitMode(mode) {
    image_fit_mode = mode;
    image_scale = 1.0;
    translate = { x: 0, y: 0 };
    applyImageAspectRatio();
}

function updateDropzoneCursor() {
    const dropzone = document.getElementById("dropzone");

    if (!image_present) {
        dropzone.style.cursor = "pointer";
        return;
    }

    dropzone.style.cursor = panning ? "grabbing" : "grab";
}

function applyBackgroundColour() {
    const dropzone = document.getElementById("dropzone");
    const preview = document.getElementById("preview");
    const label = document.getElementById("dropzone-label");
    if (dropzone) {
        dropzone.style.backgroundColor = background_colour;
    }
    if (preview) {
        preview.style.backgroundColor = "transparent";
    }
    if (label) {
        const { r, g, b } = hexToRgb(background_colour);
        const luminance = getRelativeLuminance(r, g, b);
        const use_light_text = luminance < 0.42;

        label.style.color = use_light_text ? "#f8f2ea" : "#62574c";
        label.style.textShadow = use_light_text
            ? "0 1px 2px rgba(0, 0, 0, 0.32)"
            : "0 1px 0 rgba(255, 255, 255, 0.45)";
    }
}

function hexToRgb(hex) {
    const normalized = (hex || "#ffffff").replace("#", "");
    const expanded = normalized.length === 3
        ? normalized.split("").map((char) => char + char).join("")
        : normalized.padEnd(6, "f").slice(0, 6);

    return {
        r: parseInt(expanded.slice(0, 2), 16),
        g: parseInt(expanded.slice(2, 4), 16),
        b: parseInt(expanded.slice(4, 6), 16)
    };
}

function getRelativeLuminance(r, g, b) {
    const channel = (value) => {
        const normalized = value / 255;
        return normalized <= 0.03928
            ? normalized / 12.92
            : ((normalized + 0.055) / 1.055) ** 2.4;
    };

    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function initialiseColourPicker() {
    const input = document.getElementById("coloris-field");
    if (!input) return;

    if (typeof Coloris === "function") {
        Coloris({
            el: "#coloris-field",
            alpha: false,
            closeButton: true,
            clearButton: false,
            themeMode: "light"
        });
    }

    const sync_colour = () => {
        background_colour = input.value || "#ffffff";
        applyBackgroundColour();
    };

    input.value = background_colour;
    input.addEventListener("input", sync_colour);
    input.addEventListener("change", sync_colour);
    applyBackgroundColour();
}

function getColourPickerLauncher() {
    const input = document.getElementById("coloris-field");
    if (!input || !input.parentElement) return null;

    return input.parentElement.querySelector("button");
}

function positionPickerAnchor(anchor) {
    const trigger = document.getElementById("set-background-colour");
    if (!anchor || !trigger) return;

    const rect = trigger.getBoundingClientRect();
    anchor.style.left = `${Math.round(rect.left)}px`;
    anchor.style.top = `${Math.round(rect.top + rect.height)}px`;
    anchor.style.width = "1px";
    anchor.style.height = "1px";
}

function getNativeColourPickerInput() {
    let input = document.getElementById("native-colour-field");
    if (input) return input;

    input = document.createElement("input");
    input.id = "native-colour-field";
    input.type = "color";
    input.value = background_colour;
    input.style.position = "fixed";
    input.style.left = "0";
    input.style.top = "0";
    input.style.width = "1px";
    input.style.height = "1px";
    input.style.opacity = "0";
    input.style.pointerEvents = "none";

    const sync_colour = () => {
        background_colour = input.value || "#ffffff";
        const coloris_input = document.getElementById("coloris-field");
        if (coloris_input) {
            coloris_input.value = background_colour;
        }
        applyBackgroundColour();
    };

    input.addEventListener("input", sync_colour);
    input.addEventListener("change", sync_colour);
    document.body.appendChild(input);

    return input;
}

function openNativeColourPicker() {
    const input = getNativeColourPickerInput();
    input.value = background_colour;
    positionPickerAnchor(input);

    if (typeof input.showPicker === "function") {
        input.showPicker();
        return;
    }

    input.click();
}

function canvasToBlob(canvas, mime_type) {
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
            if (!blob) {
                reject(new Error("Unable to create export image."));
                return;
            }
            resolve(blob);
        }, mime_type);
    });
}

function triggerDownload(blob, file_name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = file_name;
    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderVisibleImageCanvas() {
    const dropzone = document.getElementById("dropzone");
    const preview = document.getElementById("preview");
    const dropzone_width = dropzone.clientWidth;
    const dropzone_height = dropzone.clientHeight;
    const base_width = parseFloat(preview.style.width) || preview.clientWidth;
    const base_height = parseFloat(preview.style.height) || preview.clientHeight;
    const base_left = parseFloat(preview.style.left) || 0;
    const base_top = parseFloat(preview.style.top) || 0;
    const natural_width = preview.naturalWidth || base_width;
    const natural_height = preview.naturalHeight || base_height;
    const source_scale = Math.max(
        1,
        natural_width / Math.max(base_width, 1),
        natural_height / Math.max(base_height, 1)
    );

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(dropzone_width * source_scale));
    canvas.height = Math.max(1, Math.round(dropzone_height * source_scale));

    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = background_colour;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const center_x = (base_left + base_width / 2 + translate.x) * source_scale;
    const center_y = (base_top + base_height / 2 + translate.y) * source_scale;
    const scale_x = image_scale * (flip_horizontally ? -1 : 1);
    const scale_y = image_scale * (flip_vertically ? -1 : 1);

    ctx.translate(center_x, center_y);
    ctx.rotate(rotation_angle * Math.PI / 180);
    ctx.scale(scale_x, scale_y);
    ctx.drawImage(
        preview,
        -natural_width / 2,
        -natural_height / 2,
        natural_width,
        natural_height
    );

    return canvas;
}

async function downloadVisibleGridSplit() {
    if (!image_present) return;

    const rendered_canvas = renderVisibleImageCanvas();
    const tile_width = rendered_canvas.width / grid_horizontal;
    const tile_height = rendered_canvas.height / grid_vertical;

    for (let y = 0; y < grid_vertical; y++) {
        for (let x = 0; x < grid_horizontal; x++) {
            const source_x = Math.round(x * tile_width);
            const source_y = Math.round(y * tile_height);
            const next_source_x = Math.round((x + 1) * tile_width);
            const next_source_y = Math.round((y + 1) * tile_height);
            const output_width = Math.max(1, next_source_x - source_x);
            const output_height = Math.max(1, next_source_y - source_y);

            const tile_canvas = document.createElement("canvas");
            tile_canvas.width = output_width;
            tile_canvas.height = output_height;

            const tile_ctx = tile_canvas.getContext("2d");
            tile_ctx.drawImage(
                rendered_canvas,
                source_x,
                source_y,
                output_width,
                output_height,
                0,
                0,
                output_width,
                output_height
            );

            const blob = await canvasToBlob(tile_canvas, export_mime_type);
            const file_name =
                `output-${String(x).padStart(2, "0")}-${String(y).padStart(2, "0")}.${export_extension}`;

            triggerDownload(blob, file_name);
        }
    }
}

function applyImageAspectRatio() {
    const container = document.getElementById('dropzone-panel'); 
    const dropzone = document.getElementById('dropzone'); 
    const img = document.getElementById('preview');

    const w = container.clientWidth;
    const h = container.clientHeight;

    // compute dropzone size based on aspect ratio
    const scale = Math.min(w / aspect_ratio.w, h / aspect_ratio.h);
    const fittedWidth = aspect_ratio.w * scale;
    const fittedHeight = aspect_ratio.h * scale;

    // set dropzone (the frame)
    dropzone.style.width = `${fittedWidth}px`;
    dropzone.style.height = `${fittedHeight}px`;

    const rendered_size = getRenderedImageSize(
        fittedWidth,
        fittedHeight,
        img.naturalWidth,
        img.naturalHeight
    );

    img.style.width = `${rendered_size.width}px`;
    img.style.height = `${rendered_size.height}px`;
    img.style.left = `${(fittedWidth - rendered_size.width) / 2}px`;
    img.style.top = `${(fittedHeight - rendered_size.height) / 2}px`;

    applyImageTransform();
    drawGrid();
}

function rotateVector(v, deg) {
    const rad = deg * Math.PI / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    return {
        x: v.x * cos - v.y * sin,
        y: v.x * sin + v.y * cos
    };
}

function appendFlipH() {
    // Step 1: go into image-aligned coordinates
    let v = rotateVector(translate, -rotation_angle);

    // Step 2: flip horizontally (mirror X)
    v.x = -v.x;

    // Step 3: go back to screen coordinates
    translate = rotateVector(v, rotation_angle);

    // Step 4: toggle state
    flip_horizontally = !flip_horizontally;

    // clean noise
    if (Math.abs(translate.x) < 1e-10) translate.x = 0;
    if (Math.abs(translate.y) < 1e-10) translate.y = 0;

    applyImageTransform();
}

function appendFlipV() {
    // Step 1: go into image-aligned coordinates
    let v = rotateVector(translate, -rotation_angle);

    // Step 2: flip vertically (mirror Y)
    v.y = -v.y;

    // Step 3: go back to screen coordinates
    translate = rotateVector(v, rotation_angle);

    // Step 4: toggle state
    flip_vertically = !flip_vertically;

    // clean noise
    if (Math.abs(translate.x) < 1e-10) translate.x = 0;
    if (Math.abs(translate.y) < 1e-10) translate.y = 0;

    applyImageTransform();
}

function appendTranslation(t) {
    translate = { x: translate.x + t.x, y: translate.y + t.y }
    applyImageTransform();
}

function appendRotation(delta) {
    // effective rotation direction changes under a single flip
    if (flip_horizontally !== flip_vertically) {
        delta = -delta;
    }

    translate = rotateVector(translate, delta);

    rotation_angle = (rotation_angle + delta) % 360;
    if (rotation_angle < 0) rotation_angle += 360;

    // clean up tiny floating-point noise
    if (Math.abs(translate.x) < 1e-10) translate.x = 0;
    if (Math.abs(translate.y) < 1e-10) translate.y = 0;

    applyImageAspectRatio();
}

function loadImageFile(file) {
    const preview = document.getElementById("preview");
    if (!file || !file.type.startsWith("image/")) {
        window.showErrorModal("Please choose an image file (PNG, JPEG or WebP).");
        return;
    }

    ({ mime_type: export_mime_type, extension: export_extension } = getPreferredExportFormat(file));

    const reader = new FileReader();
    reader.onload = () => {
        preview.onload = () => {
            const label = document.getElementById("dropzone-label");
            if (label) label.style.display = "none";

            image_present = true;
            resetGlobalVariables();
            applyImageAspectRatio();
            applyImageTransform();
            applyBackgroundColour();
            updateDropzoneCursor();
        };
        preview.src = reader.result;
    };
    reader.readAsDataURL(file);
}

function setAspectRatio(w, h) {
    if (!(w > 0 && h > 0 && w <= 10000 && h <= 10000)) return false;
    aspect_ratio = { w, h };
    applyImageAspectRatio();
    return true;
}

function syncRatioInputs() {
    const w = document.getElementById("ratio-w"), h = document.getElementById("ratio-h");
    if (w && document.activeElement !== w) w.value = aspect_ratio.w;
    if (h && document.activeElement !== h) h.value = aspect_ratio.h;
}

document.addEventListener("DOMContentLoaded", () => {
    const dropzone = document.getElementById("dropzone");
    const preview = document.getElementById("preview");

    initialiseColourPicker();

    // Prevent default drag behaviors
    ["dragenter", "dragover", "dragleave", "drop"].forEach(eventName => {
        dropzone.addEventListener(eventName, e => e.preventDefault());
    });

    function endPan() {
        panning = false;
        active_pointer_id = null;
        updateDropzoneCursor();
    }

    // Pointer down on image remembers it's a pan
    dropzone.addEventListener("pointerdown", (e) => {
        if (!image_present) return;
        if (e.button !== 0) return;

        panning_start = { x: e.clientX, y: e.clientY };
        panning_origin = { x: translate.x, y: translate.y };
        active_pointer_id = e.pointerId;
        panning = true;
        dropzone.setPointerCapture(e.pointerId);
        updateDropzoneCursor();
        e.preventDefault();
    });

    dropzone.addEventListener("pointermove", (e) => {
        if (!panning || e.pointerId !== active_pointer_id) return;

        translate = {
            x: panning_origin.x + (e.clientX - panning_start.x),
            y: panning_origin.y + (e.clientY - panning_start.y)
        };
        applyImageTransform();
    });

    dropzone.addEventListener("pointerup", (e) => {
        if (!panning || e.pointerId !== active_pointer_id) return;

        if (dropzone.hasPointerCapture(e.pointerId)) {
            dropzone.releasePointerCapture(e.pointerId);
        }
        endPan();
    });

    dropzone.addEventListener("pointercancel", (e) => {
        if (!panning || e.pointerId !== active_pointer_id) return;

        endPan();
    });

    dropzone.addEventListener("lostpointercapture", () => {
        if (!panning) return;
        endPan();
    });

    // Highlight on drag
    dropzone.addEventListener("dragover", () => {
        if (panning) return;

        dropzone.classList.add("dragover");
    });

    dropzone.addEventListener("dragleave", () => {
        if (panning) return;
        dropzone.classList.remove("dragover");
    });

    // Handle drop
    dropzone.addEventListener("drop", (e) => {
        if (panning) return;

        dropzone.classList.remove("dragover");

        loadImageFile(e.dataTransfer.files[0]);
    });

    // Click the canvas (while it is empty) to choose an image; double-click it to choose another one later.
    // A click that ends a pan does not count, because the canvas only reacts while there is no image.
    const file_input = document.getElementById("file-input");
    const choose_image = () => file_input.click();
    dropzone.addEventListener("click", () => { if (!image_present) choose_image(); });
    dropzone.addEventListener("dblclick", () => { if (image_present) choose_image(); });
    dropzone.addEventListener("keydown", (e) => {
        if ((e.key === "Enter" || e.key === " ") && e.target === dropzone) {
            e.preventDefault();
            choose_image();
        }
    });
    document.getElementById("choose-image").addEventListener("click", choose_image);
    file_input.addEventListener("change", () => {
        loadImageFile(file_input.files[0]);
        file_input.value = "";                  // so that choosing the same file again still fires
    });

    // switch to contain
    document.getElementById("contain").addEventListener("mousedown", (e) => {
        if (!image_present) return;

        setImageFitMode("contain");
    });

    // switch back to cover
    document.getElementById("cover").addEventListener("mousedown", (e) => {
        if (!image_present) return;

        setImageFitMode("cover");
    });

    // reset size of image panel when resizing
    window.addEventListener("resize", () => {
        // xxx if (!image_present) return;

        applyImageAspectRatio();
    })

    document.getElementById("bigger").addEventListener("click", () => {
        if (!image_present) return;

        image_scale *= 1.1;
        applyImageTransform();
    });

    document.getElementById("smaller").addEventListener("click", () => {
        if (!image_present) return;

        image_scale /= 1.1;
        applyImageTransform();
    });

    // aspect ratio buttons
    document.querySelectorAll(".set-aspect-ratio").forEach((elt) => {
        elt.addEventListener("mousedown", () => {
            setAspectRatio(parseFloat(elt.dataset.w), parseFloat(elt.dataset.h));
            syncRatioInputs();
        });
    });

    // any other ratio: type the width and the height (e.g. 10 and 7 for a spread of two 5x7 pages)
    const ratio_w = document.getElementById("ratio-w"), ratio_h = document.getElementById("ratio-h");
    const apply_custom_ratio = () => {
        const w = parseFloat(ratio_w.value), h = parseFloat(ratio_h.value);
        const ok = setAspectRatio(w, h);
        ratio_w.setAttribute("aria-invalid", String(!ok));
        ratio_h.setAttribute("aria-invalid", String(!ok));
    };
    ratio_w.addEventListener("input", apply_custom_ratio);
    ratio_h.addEventListener("input", apply_custom_ratio);
    syncRatioInputs();

    // split into sub-images: presets, or type / step the number of columns and rows
    const grid_cols = document.getElementById("grid-cols"), grid_rows = document.getElementById("grid-rows");
    const sync_grid_inputs = () => {
        if (document.activeElement !== grid_cols) grid_cols.value = grid_horizontal;
        if (document.activeElement !== grid_rows) grid_rows.value = grid_vertical;
    };
    document.querySelectorAll(".set-grid-size").forEach((elt) => {
        elt.addEventListener("mousedown", () => {
            grid_horizontal = parseFloat(elt.dataset.w);
            grid_vertical = parseFloat(elt.dataset.h);
            sync_grid_inputs();
            drawGrid();
        });
    });
    const apply_grid_input = () => {
        const c = parseInt(grid_cols.value, 10), r = parseInt(grid_rows.value, 10);
        if (c >= 1 && c <= 50) grid_horizontal = c;
        if (r >= 1 && r <= 50) grid_vertical = r;
        grid_cols.setAttribute("aria-invalid", String(!(c >= 1 && c <= 50)));
        grid_rows.setAttribute("aria-invalid", String(!(r >= 1 && r <= 50)));
        drawGrid();
    };
    grid_cols.addEventListener("input", apply_grid_input);
    grid_rows.addEventListener("input", apply_grid_input);
    sync_grid_inputs();

    // image orientation buttons
    document.getElementById("rotate90").addEventListener("click", () => {
        if (!image_present) return;
        appendRotation(90);
    });
    document.getElementById("rotate180").addEventListener("click", () => {
        if (!image_present) return;
        appendRotation(180);
    });
    document.getElementById("rotate270").addEventListener("click", () => {
        if (!image_present) return;
        appendRotation(270);
    });
    document.getElementById("flipV").addEventListener("click", () => {
        if (!image_present) return;
        appendFlipV();
    });
    document.getElementById("flipH").addEventListener("click", () => {
        if (!image_present) return;
        appendFlipH();
    });
    document.getElementById("set-background-colour").addEventListener("click", () => {
        openColourPicker();
    })
    document.getElementById("download-grid-split").addEventListener("click", async () => {
        if (!image_present) return;

        try {
            await downloadVisibleGridSplit();
        } catch (error) {
            console.error(error);
            window.showErrorModal("Unable to download the split images.");
        }
    });
    
    // initialise image panel aspect ratio (also draws grid)
    applyImageAspectRatio();
});


// Handle global colour 
function openColourPicker() {
    const input = document.getElementById('coloris-field');
    input.value = background_colour;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    positionPickerAnchor(input);

    const launcher = getColourPickerLauncher();
    if (launcher) {
        launcher.click();
    } else {
        input.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }

    window.requestAnimationFrame(() => {
        const picker = document.getElementById("clr-picker");
        if (!picker || !picker.classList.contains("clr-open")) {
            openNativeColourPicker();
        }
    });
}
