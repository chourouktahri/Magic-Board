(() => {
  'use strict';

  const CONFIG = window.COLORING_CONFIG;
  const $ = (id) => document.getElementById(id);

  const galleryView = $('galleryView');
  const playerView = $('playerView');
  const galleryGrid = $('galleryGrid');
  const pageTitle = $('pageTitle');
  const pageSubtitle = $('pageSubtitle');
  const referenceImage = $('referenceImage');
  const paintCanvas = $('paintCanvas');
  const canvasWrap = $('canvasWrap');
  const ctx = paintCanvas.getContext('2d');

  let activePage = null;
  let activeColor = CONFIG.palette[0];
  let activeTool = 'brush';
  let brushSize = CONFIG.defaultBrush;
  let strokes = [];
  let redoStack = [];
  let currentStroke = null;
  let pointerDown = false;
  let zoom = 1;
  const MAX_STROKES = 100;

  function showToast(message) {
    const toast = $('toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 2600);
  }

  function storageKey(page) {
    return `${CONFIG.storageKey}:${page.id}`;
  }

  function renderGallery() {
    galleryGrid.innerHTML = CONFIG.pages.map((page, index) => `
      <button class="picture-card" type="button" data-page-index="${index}">
        <span class="picture-preview">
          <img src="${page.image}" alt="${page.title}" loading="lazy" referrerpolicy="no-referrer">
          <span class="preview-action">COLOR THIS ✦</span>
        </span>
        <span class="picture-meta">
          <span class="picture-number">DESIGN ${String(index + 1).padStart(2, '0')}</span>
          <strong>${page.title}</strong>
          <small>${page.subtitle}</small>
        </span>
      </button>
    `).join('');
  }

  function setMode(mode) {
    activeTool = mode;
    $('brushTool').classList.toggle('active', mode === 'brush');
    $('eraserTool').classList.toggle('active', mode === 'eraser');
    paintCanvas.style.cursor = mode === 'eraser' ? 'cell' : 'crosshair';
  }

  function renderPalette() {
    $('palette').innerHTML = CONFIG.palette.map((color, index) => `
      <button class="color-swatch${index === 0 ? ' selected' : ''}"
        type="button" data-color="${color}" style="--swatch:${color}"
        aria-label="Color ${index + 1}" title="${color}"></button>
    `).join('');
  }

  function setZoom(nextZoom) {
    zoom = Math.max(0.7, Math.min(1.8, nextZoom));
    canvasWrap.style.transform = `scale(${zoom})`;
    $('zoomValue').textContent = `${Math.round(zoom * 100)}%`;
  }

  function loadSavedStrokes(page) {
    try {
      const saved = localStorage.getItem(storageKey(page));
      strokes = saved ? JSON.parse(saved) : [];
      if (!Array.isArray(strokes)) strokes = [];
    } catch {
      strokes = [];
    }
    redoStack = [];
  }

  function persistStrokes() {
    if (!activePage) return;
    try {
      localStorage.setItem(storageKey(activePage), JSON.stringify(strokes.slice(-MAX_STROKES)));
    } catch {
      showToast('Storage is full. Your current session is still usable.');
    }
  }

  function canvasPoint(event) {
    const rect = paintCanvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height
    };
  }

  function drawOneStroke(stroke) {
    if (!stroke || !stroke.points || stroke.points.length === 0) return;
    const rect = paintCanvas.getBoundingClientRect();
    const scale = rect.width ? paintCanvas.width / rect.width : 1;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = stroke.size * scale;
    ctx.strokeStyle = stroke.color;
    ctx.globalCompositeOperation = stroke.tool === 'eraser' ? 'destination-out' : 'source-over';

    const pts = stroke.points;
    ctx.beginPath();
    ctx.moveTo(pts[0].x * paintCanvas.width, pts[0].y * paintCanvas.height);
    if (pts.length === 1) {
      ctx.lineTo(pts[0].x * paintCanvas.width + 0.2, pts[0].y * paintCanvas.height + 0.2);
    } else {
      for (let i = 1; i < pts.length; i++) {
        const previous = pts[i - 1];
        const current = pts[i];
        const midX = (previous.x + current.x) * paintCanvas.width / 2;
        const midY = (previous.y + current.y) * paintCanvas.height / 2;
        ctx.quadraticCurveTo(previous.x * paintCanvas.width, previous.y * paintCanvas.height, midX, midY);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x * paintCanvas.width, last.y * paintCanvas.height);
    }
    ctx.stroke();
    ctx.restore();
  }

  function redrawCanvas() {
    ctx.clearRect(0, 0, paintCanvas.width, paintCanvas.height);
    strokes.forEach(drawOneStroke);
  }

  function openPage(page) {
    activePage = page;
    galleryView.hidden = true;
    playerView.hidden = false;

    pageTitle.textContent = page.title;
    pageSubtitle.textContent = page.subtitle;
    referenceImage.onload = () => {
      const width = referenceImage.naturalWidth;
      const height = referenceImage.naturalHeight;
      if (!width || !height) {
        showToast('Could not load this picture. Check your internet connection.');
        return;
      }
      paintCanvas.width = width;
      paintCanvas.height = height;
      loadSavedStrokes(page);
      redrawCanvas();
      setZoom(1);
    };
    referenceImage.onerror = () => {
      showToast('The picture could not load. Check your internet connection and try again.');
    };
    referenceImage.src = page.image;
    $('artistName').textContent = CONFIG.artistLabel;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function returnToGallery() {
    pointerDown = false;
    currentStroke = null;
    playerView.hidden = true;
    galleryView.hidden = false;
    activePage = null;
    setZoom(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function startStroke(event) {
    if (!activePage || !paintCanvas.width) return;
    event.preventDefault();
    pointerDown = true;
    paintCanvas.setPointerCapture(event.pointerId);
    currentStroke = {
      color: activeColor,
      size: brushSize,
      tool: activeTool,
      points: [canvasPoint(event)]
    };
    drawOneStroke(currentStroke);
  }

  function moveStroke(event) {
    if (!pointerDown || !currentStroke) return;
    event.preventDefault();
    const point = canvasPoint(event);
    currentStroke.points.push(point);
    const rect = paintCanvas.getBoundingClientRect();
    const scale = rect.width ? paintCanvas.width / rect.width : 1;
    const pts = currentStroke.points;
    const previous = pts[pts.length - 2];

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = currentStroke.size * scale;
    ctx.strokeStyle = currentStroke.color;
    ctx.globalCompositeOperation = currentStroke.tool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.beginPath();
    ctx.moveTo(previous.x * paintCanvas.width, previous.y * paintCanvas.height);
    ctx.lineTo(point.x * paintCanvas.width, point.y * paintCanvas.height);
    ctx.stroke();
    ctx.restore();
  }

  function endStroke() {
    if (!pointerDown) return;
    pointerDown = false;
    if (currentStroke) {
      strokes.push(currentStroke);
      if (strokes.length > MAX_STROKES) strokes.shift();
      currentStroke = null;
      redoStack = [];
      persistStrokes();
    }
  }

  function undo() {
    if (!strokes.length) return;
    redoStack.push(strokes.pop());
    redrawCanvas();
    persistStrokes();
  }

  function redo() {
    if (!redoStack.length) return;
    strokes.push(redoStack.pop());
    redrawCanvas();
    persistStrokes();
  }

  function clearPage() {
    if (!activePage) return;
    const confirmed = window.confirm('Clear all your coloring on this picture?');
    if (!confirmed) return;
    strokes = [];
    redoStack = [];
    redrawCanvas();
    persistStrokes();
    showToast('Your picture is clear. Start again!');
  }

  function downloadArtwork() {
    if (!activePage) return;

    // First try a real PNG. Some image hosts intentionally block canvas export.
    try {
      const output = document.createElement('canvas');
      output.width = paintCanvas.width;
      output.height = paintCanvas.height;
      const outputContext = output.getContext('2d');
      outputContext.drawImage(referenceImage, 0, 0, output.width, output.height);
      outputContext.drawImage(paintCanvas, 0, 0);
      const link = document.createElement('a');
      link.download = `${activePage.id}-my-coloring.png`;
      link.href = output.toDataURL('image/png');
      link.click();
      showToast('Your colored PNG is ready!');
      return;
    } catch {
      // SVG fallback keeps the original remote page as an image link and
      // embeds the student's transparent paint layer.
      try {
        const width = paintCanvas.width;
        const height = paintCanvas.height;
        const overlay = paintCanvas.toDataURL('image/png');
        const safeImageUrl = activePage.image.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><image x="0" y="0" width="${width}" height="${height}" xlink:href="${safeImageUrl}"/><image x="0" y="0" width="${width}" height="${height}" xlink:href="${overlay}"/></svg>`;
        const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = `${activePage.id}-my-coloring.svg`;
        link.href = url;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        showToast('Downloaded SVG artwork. Keep internet on to load its original picture.');
      } catch {
        showToast('Use Print / Save PDF to keep the finished picture.');
      }
    }
  }

  function printArtwork() {
    if (!activePage) return;
    const overlay = paintCanvas.toDataURL('image/png');
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      showToast('Allow pop-ups to print your picture.');
      return;
    }
    const safeTitle = activePage.title.replace(/[<>&"]/g, '');
    printWindow.document.write(`<!DOCTYPE html><html><head><title>${safeTitle}</title>
      <style>
        @page{size:A4 portrait;margin:10mm}
        *{box-sizing:border-box}body{margin:0;display:grid;place-items:center;min-height:100vh}
        .page{position:relative;width:100%;max-height:277mm;display:grid;place-items:center}
        img{max-width:100%;max-height:277mm;object-fit:contain}
        .paint{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none}
        @media print{body{min-height:0}.page{break-inside:avoid}}
      </style></head><body><div class="page">
      <img src="${activePage.image}" alt="${safeTitle}">
      <img class="paint" src="${overlay}" alt="">
      </div><script>window.onload=()=>setTimeout(()=>window.print(),250);<\/script></body></html>`);
    printWindow.document.close();
  }

  galleryGrid.addEventListener('click', (event) => {
    const card = event.target.closest('[data-page-index]');
    if (!card) return;
    const page = CONFIG.pages[Number(card.dataset.pageIndex)];
    if (page) openPage(page);
  });

  $('backToGallery').addEventListener('click', returnToGallery);
  $('brushTool').addEventListener('click', () => setMode('brush'));
  $('eraserTool').addEventListener('click', () => setMode('eraser'));
  $('undoBtn').addEventListener('click', undo);
  $('redoBtn').addEventListener('click', redo);
  $('clearBtn').addEventListener('click', clearPage);
  $('downloadBtn').addEventListener('click', downloadArtwork);
  $('printBtn').addEventListener('click', printArtwork);
  $('zoomIn').addEventListener('click', () => setZoom(zoom + 0.1));
  $('zoomOut').addEventListener('click', () => setZoom(zoom - 0.1));
  $('brushSize').addEventListener('input', (event) => {
    brushSize = Number(event.target.value);
    $('brushSizeValue').textContent = `${brushSize}px`;
  });

  $('palette').addEventListener('click', (event) => {
    const swatch = event.target.closest('[data-color]');
    if (!swatch) return;
    activeColor = swatch.dataset.color;
    const colorIndicator = document.querySelector('.selected-color i');
    if (colorIndicator) colorIndicator.style.background = activeColor;
    $('palette').querySelectorAll('.color-swatch').forEach((button) => {
      button.classList.toggle('selected', button === swatch);
    });
    setMode('brush');
  });

  paintCanvas.addEventListener('pointerdown', startStroke);
  paintCanvas.addEventListener('pointermove', moveStroke);
  paintCanvas.addEventListener('pointerup', endStroke);
  paintCanvas.addEventListener('pointercancel', endStroke);
  paintCanvas.addEventListener('lostpointercapture', endStroke);

  renderGallery();
  renderPalette();
  setMode('brush');
  $('brushSize').value = brushSize;
  $('brushSizeValue').textContent = `${brushSize}px`;
})();