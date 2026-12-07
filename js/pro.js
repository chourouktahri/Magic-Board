/* Magic Board Pro - JavaScript */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const canvas = $('drawingCanvas');

  if (!canvas) return;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const frame = $('canvasFrame');
  const hint = $('canvasHint');
  const toastBox = $('toast');

  const state = {
    tool: 'brush',
    shape: null,
    color: '#23c9ff',
    size: 12,
    opacity: 1,
    blur: 0,
    smoothing: 50,
    style: 'solid',
    drawing: false,
    start: null,
    last: null,
    snapshot: null,
    zoom: 1,
    history: [],
    redo: [],
    maxHistory: 35,
    bg: '#ffffff',
    layers: [{ name: 'Layer 1', visible: true }],
    activeLayer: 0,
    grid: false,
    projectName: 'Untitled Artwork',
    pointerId: null
  };

  // ==============================
  // TOAST NOTIFICATIONS
  // ==============================

  function toast(message) {
    if (!toastBox) return;

    toastBox.textContent = message;
    toastBox.classList.add('show');

    clearTimeout(toast.timer);

    toast.timer = setTimeout(() => {
      toastBox.classList.remove('show');
    }, 2200);
  }

  // ==============================
  // UNDO / REDO HISTORY
  // ==============================

  function saveHistory() {
    try {
      state.history.push(
        ctx.getImageData(0, 0, canvas.width, canvas.height)
      );

      if (state.history.length > state.maxHistory) {
        state.history.shift();
      }

      state.redo.length = 0;

    } catch (e) {
      console.warn('History unavailable:', e);
    }

    updateHistoryButtons();
  }

  function updateHistoryButtons() {
    const undo = $('undoBtn');
    const redo = $('redoBtn');

    if (undo) undo.disabled = state.history.length === 0;
    if (redo) redo.disabled = state.redo.length === 0;
  }

  function restoreImage(data) {
    if (!data) return;

    ctx.putImageData(data, 0, 0);
    updateHint();
  }

  function undo() {
    if (!state.history.length) {
      return toast('Nothing to undo');
    }

    state.redo.push(
      ctx.getImageData(0, 0, canvas.width, canvas.height)
    );

    restoreImage(state.history.pop());
    updateHistoryButtons();
  }

  function redo() {
    if (!state.redo.length) {
      return toast('Nothing to redo');
    }

    state.history.push(
      ctx.getImageData(0, 0, canvas.width, canvas.height)
    );

    restoreImage(state.redo.pop());
    updateHistoryButtons();
  }

  // ==============================
  // CANVAS HINT
  // ==============================

  function updateHint() {
    if (!hint) return;

    const pixels = ctx.getImageData(
      0,
      0,
      canvas.width,
      canvas.height
    ).data;

    let found = false;

    for (let i = 3; i < pixels.length; i += 160) {
      if (pixels[i] > 0) {
        found = true;
        break;
      }
    }

    hint.style.display = found ? 'none' : 'flex';
  }

  // ==============================
  // POINTER POSITION
  // ==============================

  function pointFromEvent(event) {
    const rect = canvas.getBoundingClientRect();

    return {
      x: (event.clientX - rect.left) *
        (canvas.width / rect.width),

      y: (event.clientY - rect.top) *
        (canvas.height / rect.height)
    };
  }

  // ==============================
  // BRUSH SETTINGS
  // ==============================

  function applyBrush() {
    ctx.lineWidth = state.size;

    ctx.lineCap =
      state.tool === 'marker' ? 'square' : 'round';

    ctx.lineJoin = 'round';

    ctx.strokeStyle =
      state.tool === 'eraser' ? state.bg : state.color;

    ctx.fillStyle = state.color;
    ctx.globalAlpha = state.opacity;

    ctx.shadowBlur = state.blur;
    ctx.shadowColor = state.color;

    ctx.setLineDash(
      state.style === 'dash'
        ? [state.size * 2, state.size]
        : state.style === 'dot'
          ? [1, state.size * 1.7]
          : []
    );

    if (state.tool === 'pencil') {
      ctx.globalAlpha *= 0.65;
    }

    if (state.tool === 'marker') {
      ctx.globalAlpha *= 0.55;
    }

    if (state.tool === 'neon') {
      ctx.shadowBlur = Math.max(12, state.size * 1.8);
      ctx.globalAlpha = Math.max(0.65, state.opacity);
    }

    if (state.tool === 'calligraphy') {
      ctx.lineWidth = state.size * 1.35;
    }
  }

  // ==============================
  // FREEHAND DRAWING
  // ==============================

  function drawFreehand(from, to) {
    applyBrush();

    if (state.tool === 'spray') {
      const radius = Math.max(8, state.size * 2);
      const count = Math.max(12, Math.round(state.size * 1.8));

      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const distance = Math.random() * radius;

        ctx.globalAlpha =
          state.opacity * (0.12 + Math.random() * 0.25);

        ctx.fillStyle = state.color;

        ctx.beginPath();

        ctx.arc(
          to.x + Math.cos(angle) * distance,
          to.y + Math.sin(angle) * distance,
          Math.random() * 1.8 + 0.4,
          0,
          Math.PI * 2
        );

        ctx.fill();
      }

    } else {
      ctx.beginPath();

      ctx.moveTo(from.x, from.y);

      const mid = {
        x: (from.x + to.x) / 2,
        y: (from.y + to.y) / 2
      };

      ctx.quadraticCurveTo(
        from.x,
        from.y,
        mid.x,
        mid.y
      );

      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    ctx.setLineDash([]);
  }

  // ==============================
  // SHAPES
  // ==============================

  function polygonPath(points) {
    ctx.beginPath();

    points.forEach((p, i) => {
      if (i) {
        ctx.lineTo(p.x, p.y);
      } else {
        ctx.moveTo(p.x, p.y);
      }
    });

    ctx.closePath();
  }

  function regularPolygon(
    cx,
    cy,
    rx,
    ry,
    sides,
    rotation = -Math.PI / 2
  ) {
    const pts = [];

    for (let i = 0; i < sides; i++) {
      const a = rotation + i * Math.PI * 2 / sides;

      pts.push({
        x: cx + Math.cos(a) * rx,
        y: cy + Math.sin(a) * ry
      });
    }

    return pts;
  }

  function shapePath(shape, a, b) {
    const left = Math.min(a.x, b.x);
    const top = Math.min(a.y, b.y);

    const w = Math.abs(b.x - a.x);
    const h = Math.abs(b.y - a.y);

    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;

    ctx.beginPath();

    switch (shape) {

      case 'line':
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        break;

      case 'arrow': {
        const ang = Math.atan2(
          b.y - a.y,
          b.x - a.x
        );

        const head = Math.max(14, state.size * 2.5);

        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);

        ctx.moveTo(b.x, b.y);

        ctx.lineTo(
          b.x - head * Math.cos(ang - 0.48),
          b.y - head * Math.sin(ang - 0.48)
        );

        ctx.moveTo(b.x, b.y);

        ctx.lineTo(
          b.x - head * Math.cos(ang + 0.48),
          b.y - head * Math.sin(ang + 0.48)
        );

        break;
      }

      case 'rectangle':
        ctx.rect(left, top, w, h);
        break;

      case 'rounded':
        ctx.roundRect(
          left,
          top,
          w,
          h,
          Math.min(22, Math.min(w, h) * 0.18)
        );
        break;

      case 'square': {
        const s = Math.min(w, h);

        ctx.rect(
          a.x,
          a.y,
          Math.sign(b.x - a.x || 1) * s,
          Math.sign(b.y - a.y || 1) * s
        );

        break;
      }

      case 'circle': {
        const r = Math.min(w, h) / 2;

        ctx.ellipse(
          cx,
          cy,
          r,
          r,
          0,
          0,
          Math.PI * 2
        );

        break;
      }

      case 'ellipse':
        ctx.ellipse(
          cx,
          cy,
          w / 2,
          h / 2,
          0,
          0,
          Math.PI * 2
        );
        break;

      case 'triangle':
        polygonPath([
          { x: cx, y: top },
          { x: left + w, y: top + h },
          { x: left, y: top + h }
        ]);
        break;

      case 'rightTriangle':
        polygonPath([
          { x: left, y: top },
          { x: left, y: top + h },
          { x: left + w, y: top + h }
        ]);
        break;

      case 'diamond':
        polygonPath([
          { x: cx, y: top },
          { x: left + w, y: cy },
          { x: cx, y: top + h },
          { x: left, y: cy }
        ]);
        break;

      case 'pentagon':
        polygonPath(
          regularPolygon(cx, cy, w / 2, h / 2, 5)
        );
        break;

      case 'hexagon':
        polygonPath(
          regularPolygon(cx, cy, w / 2, h / 2, 6, 0)
        );
        break;

      case 'star': {
        const pts = [];

        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? 0.42 : 1;
          const ang = -Math.PI / 2 + i * Math.PI / 5;

          pts.push({
            x: cx + Math.cos(ang) * w / 2 * r,
            y: cy + Math.sin(ang) * h / 2 * r
          });
        }

        polygonPath(pts);
        break;
      }

      case 'heart': {
        const s = Math.min(w, h);

        ctx.moveTo(cx, cy + s * 0.38);

        ctx.bezierCurveTo(
          cx - s * 0.65,
          cy - s * 0.05,
          cx - s * 0.55,
          cy - s * 0.65,
          cx,
          cy - s * 0.28
        );

        ctx.bezierCurveTo(
          cx + s * 0.55,
          cy - s * 0.65,
          cx + s * 0.65,
          cy - s * 0.05,
          cx,
          cy + s * 0.38
        );

        break;
      }

      case 'polygon':
        polygonPath(
          regularPolygon(cx, cy, w / 2, h / 2, 8)
        );
        break;

      default:
        ctx.rect(left, top, w, h);
    }
  }

  function drawShape(shape, a, b) {
    ctx.save();

    ctx.globalAlpha = state.opacity;
    ctx.strokeStyle = state.color;
    ctx.lineWidth = state.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.shadowBlur = state.blur;
    ctx.shadowColor = state.color;

    ctx.setLineDash(
      state.style === 'dash'
        ? [state.size * 2, state.size]
        : state.style === 'dot'
          ? [1, state.size * 1.7]
          : []
    );

    shapePath(shape, a, b);
    ctx.stroke();

    ctx.restore();
  }

  // ==============================
  // MOUSE / POINTER EVENTS
  // ==============================

  function pointerDown(event) {
    if (event.button !== 0) return;

    event.preventDefault();

    const p = pointFromEvent(event);

    // Fill tool
    if (state.tool === 'fill') {
      saveHistory();

      ctx.save();
      ctx.globalAlpha = state.opacity;
      ctx.fillStyle = state.color;

      ctx.fillRect(
        0,
        0,
        canvas.width,
        canvas.height
      );

      ctx.restore();

      updateHint();
      return;
    }

    // Eyedropper tool
    if (state.tool === 'eyedropper') {
      const pixel = ctx.getImageData(
        Math.round(p.x),
        Math.round(p.y),
        1,
        1
      ).data;

      if (pixel[3]) {
        setColor(
          '#' +
          [pixel[0], pixel[1], pixel[2]]
            .map(v => v.toString(16).padStart(2, '0'))
            .join('')
        );
      }

      return;
    }

    // Text tool
    if (state.tool === 'text') {
      const value = prompt('Enter your text:');

      if (value) {
        saveHistory();

        ctx.save();

        ctx.fillStyle = state.color;
        ctx.globalAlpha = state.opacity;

        ctx.font =
          `${Math.max(16, state.size * 3)}px Inter, sans-serif`;

        ctx.fillText(value, p.x, p.y);

        ctx.restore();

        updateHint();
      }

      return;
    }

    // Gradient tool
    if (state.tool === 'gradient') {
      saveHistory();

      const g = ctx.createLinearGradient(
        p.x - 180,
        p.y - 120,
        p.x + 180,
        p.y + 120
      );

      g.addColorStop(0, state.color);
      g.addColorStop(1, 'rgba(255,255,255,0)');

      ctx.fillStyle = g;

      ctx.fillRect(
        0,
        0,
        canvas.width,
        canvas.height
      );

      updateHint();
      return;
    }

    saveHistory();

    state.drawing = true;
    state.start = p;
    state.last = p;

    state.snapshot = ctx.getImageData(
      0,
      0,
      canvas.width,
      canvas.height
    );

    canvas.setPointerCapture?.(event.pointerId);
    state.pointerId = event.pointerId;

    if (!state.shape && state.tool !== 'move') {
      drawFreehand(p, p);
    }
  }

  function pointerMove(event) {
    if (!state.drawing) return;

    if (
      state.pointerId !== null &&
      event.pointerId !== state.pointerId
    ) {
      return;
    }

    const p = pointFromEvent(event);

    if (state.shape) {
      restoreImage(state.snapshot);

      drawShape(
        state.shape,
        state.start,
        p
      );

    } else if (state.tool === 'move') {
      restoreImage(state.snapshot);

      const dx = p.x - state.start.x;
      const dy = p.y - state.start.y;

      ctx.drawImage(canvas, 0, 0);
      ctx.globalAlpha = 1;

      if (Math.abs(dx) + Math.abs(dy) > 20) {
        toast('Use zoom controls to reposition the canvas');
      }

    } else {
      drawFreehand(state.last, p);
    }

    state.last = p;

    updateHint();
  }

  function pointerUp(event) {
    if (!state.drawing) return;

    state.drawing = false;
    state.pointerId = null;

    if (state.shape && state.start) {
      drawShape(
        state.shape,
        state.start,
        pointFromEvent(event)
      );
    }

    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    ctx.setLineDash([]);

    state.snapshot = null;
    state.start = null;
    state.last = null;

    updateHint();
    updateHistoryButtons();
  }

  canvas.addEventListener('pointerdown', pointerDown);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerup', pointerUp);
  canvas.addEventListener('pointercancel', pointerUp);

  // ==============================
  // TOOLS
  // ==============================

  function setTool(tool) {
    state.tool = tool;
    state.shape = null;

    document.querySelectorAll('[data-tool]').forEach(b => {
      b.classList.toggle(
        'active',
        b.dataset.tool === tool
      );
    });

    document.querySelectorAll('.shape-option').forEach(b => {
      b.classList.remove('selected');
    });

    const labels = {
      brush: 'Brush',
      pencil: 'Pencil',
      marker: 'Marker',
      neon: 'Neon Pen',
      spray: 'Spray',
      calligraphy: 'Calligraphy',
      eraser: 'Eraser',
      fill: 'Fill',
      text: 'Text',
      eyedropper: 'Color Picker',
      move: 'Move',
      gradient: 'Gradient'
    };

    if ($('activeToolLabel')) {
      $('activeToolLabel').textContent =
        (labels[tool] || tool) + ' selected';
    }

    canvas.style.cursor =
      tool === 'text'
        ? 'text'
        : tool === 'move'
          ? 'grab'
          : 'crosshair';
  }

  document.querySelectorAll('[data-tool]').forEach(button => {
    button.addEventListener('click', () => {
      setTool(button.dataset.tool);
    });
  });

  // ==============================
  // SHAPES MENU
  // ==============================

  const shapesToggle = $('shapesToggle');
  const shapeMenu = $('shapeMenu');

  if (shapesToggle && shapeMenu) {

    shapesToggle.addEventListener('click', () => {
      shapeMenu.classList.toggle('open');
      shapesToggle.classList.toggle('active');
    });

    shapeMenu.querySelectorAll('[data-shape]').forEach(button => {

      button.addEventListener('click', () => {

        state.shape = button.dataset.shape;
        state.tool = 'shape';

        document.querySelectorAll('[data-tool]').forEach(b => {
          b.classList.remove('active');
        });

        shapeMenu.querySelectorAll('.shape-option').forEach(b => {
          b.classList.toggle('selected', b === button);
        });

        if ($('activeToolLabel')) {
          $('activeToolLabel').textContent =
            button.textContent.trim() + ' selected';
        }

        canvas.style.cursor = 'crosshair';
      });

    });
  }

  // ==============================
  // COLORS
  // ==============================

  function setColor(color) {
    if (!/^#[0-9a-f]{6}$/i.test(color)) return;

    state.color = color;

    if ($('colorPicker')) {
      $('colorPicker').value = color;
    }

    if ($('hexColor')) {
      $('hexColor').value = color.toUpperCase();
    }

    if ($('currentColor')) {
      $('currentColor').style.background = color;
    }
  }

  $('colorPicker')?.addEventListener('input', e => {
    setColor(e.target.value);
  });

  $('hexColor')?.addEventListener('change', e => {
    setColor(e.target.value.trim());
  });

  document.querySelectorAll('[data-color]').forEach(b => {
    b.addEventListener('click', () => {
      setColor(b.dataset.color);
    });
  });

  $('addColorBtn')?.addEventListener('click', () => {

    const c = $('hexColor')?.value.trim();

    if (!/^#[0-9a-f]{6}$/i.test(c || '')) {
      return toast('Enter a valid HEX color');
    }

    const swatches = $('swatches');

    const b = document.createElement('button');

    b.style.setProperty('--swatch', c);
    b.dataset.color = c;
    b.title = c;

    b.addEventListener('click', () => setColor(c));

    swatches?.appendChild(b);

    setColor(c);
  });

  // ==============================
  // SLIDERS
  // ==============================

  function bindRange(
    id,
    key,
    labelId,
    suffix,
    scale = 1
  ) {
    const el = $(id);

    if (!el) return;

    el.addEventListener('input', () => {

      state[key] = Number(el.value) / scale;

      if ($(labelId)) {
        $(labelId).textContent =
          key === 'opacity'
            ? `${el.value}%`
            : `${el.value}${suffix}`;
      }

    });
  }

  bindRange('sizeRange', 'size', 'sizeValue', ' px');
  bindRange('opacityRange', 'opacity', 'opacityValue', '%', 100);
  bindRange('blurRange', 'blur', 'blurValue', ' px');
  bindRange('smoothRange', 'smoothing', 'smoothValue', '%', 1);

  // Line styles
  document.querySelectorAll('[data-style]').forEach(b => {

    b.addEventListener('click', () => {

      state.style = b.dataset.style;

      document.querySelectorAll('[data-style]').forEach(x => {
        x.classList.toggle('selected', x === b);
      });

    });

  });

  // ==============================
  // CANVAS BACKGROUND
  // ==============================

  document.querySelectorAll('[data-bg]').forEach(b => {

    b.addEventListener('click', () => {

      state.bg = b.dataset.bg;

      canvas.style.background =
        state.bg === 'transparent'
          ? 'transparent'
          : state.bg;

      document.querySelectorAll('[data-bg]').forEach(x => {
        x.classList.toggle('selected', x === b);
      });

    });

  });

  // ==============================
  // TOP BAR BUTTONS
  // ==============================

  // Theme
  $('themeBtn')?.addEventListener('click', () => {

    document.body.classList.toggle('light-mode');

    const light =
      document.body.classList.contains('light-mode');

    $('themeBtn').title =
      light
        ? 'Switch to dark theme'
        : 'Switch to light theme';

    toast(
      light
        ? 'Light theme enabled'
        : 'Dark theme enabled'
    );

  });

  // Language
  $('languageBtn')?.addEventListener('click', () => {
    toast('Language options will be available in a future update');
  });

  // Menu
  $('menuBtn')?.addEventListener('click', () => {
    toast('Menu');
  });

  // Home
  $('homeBtn')?.addEventListener('click', () => {

    if (
      confirm(
        'Return to the home page? Unsaved work may be lost.'
      )
    ) {
      location.href = '../index.html';
    }

  });

  // Games
  $('gamesBtn')?.addEventListener('click', () => {
    location.href = '../Games/games.html';
  });

  // ==============================
  // NEW PROJECT
  // ==============================

  $('newBtn')?.addEventListener('click', () => {

    if (
      !confirm(
        'Create a new artwork? Current canvas will be cleared.'
      )
    ) {
      return;
    }

    saveHistory();

    ctx.clearRect(
      0,
      0,
      canvas.width,
      canvas.height
    );

    state.projectName = 'Untitled Artwork';

    if ($('projectName')) {
      $('projectName').textContent = state.projectName;
    }

    updateHint();

    toast('New artwork created');
  });

  // ==============================
  // SAVE PROJECT
  // ==============================

  $('saveBtn')?.addEventListener('click', saveProject);

  $('saveProjectBottom')?.addEventListener('click', saveProject);

  function saveProject() {

    const data = {
      name: state.projectName,
      width: canvas.width,
      height: canvas.height,
      bg: state.bg,
      image: canvas.toDataURL('image/png')
    };

    const blob = new Blob(
      [JSON.stringify(data)],
      { type: 'application/json' }
    );

    downloadBlob(
      blob,
      `${safeName(state.projectName)}.mbp`
    );

    toast('Project saved');
  }

  function safeName(name) {
    return (name || 'artwork').replace(
      /[^a-z0-9-_]/gi,
      '_'
    );
  }

  function downloadBlob(blob, name) {

    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');

    a.href = url;
    a.download = name;

    a.click();

    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  // ==============================
  // IMPORT IMAGE
  // ==============================

  $('importBtn')?.addEventListener('click', () => {
    $('imageInput')?.click();
  });

  $('imageInput')?.addEventListener('change', e => {

    const file = e.target.files?.[0];

    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {

      const img = new Image();

      img.onload = () => {

        saveHistory();

        const scale = Math.min(
          canvas.width / img.width,
          canvas.height / img.height
        );

        const w = img.width * scale;
        const h = img.height * scale;

        ctx.drawImage(
          img,
          (canvas.width - w) / 2,
          (canvas.height - h) / 2,
          w,
          h
        );

        updateHint();

        toast('Image imported');
      };

      img.src = reader.result;
    };

    reader.readAsDataURL(file);

    e.target.value = '';
  });

  // ==============================
  // SHARE
  // ==============================

  $('shareBtn')?.addEventListener('click', async () => {

    try {

      const blob = await new Promise(resolve => {
        canvas.toBlob(resolve, 'image/png');
      });

      const file = new File(
        [blob],
        'magic-board.png',
        { type: 'image/png' }
      );

      if (navigator.canShare?.({ files: [file] })) {

        await navigator.share({
          title: 'Magic Board artwork',
          files: [file]
        });

      } else {

        downloadBlob(blob, 'magic-board.png');

        toast('Artwork downloaded to share');
      }

    } catch (err) {
      toast('Sharing cancelled');
    }

  });

  // ==============================
  // RENAME PROJECT
  // ==============================

  $('renameBtn')?.addEventListener('click', () => {

    const name = prompt(
      'Artwork name:',
      state.projectName
    );

    if (name?.trim()) {

      state.projectName = name.trim();

      $('projectName').textContent = state.projectName;
    }

  });

  // ==============================
  // GRID
  // ==============================

  $('gridBtn')?.addEventListener('click', () => {

    state.grid = !state.grid;

    $('canvasGrid')?.classList.toggle(
      'visible',
      state.grid
    );

  });

  // ==============================
  // FULLSCREEN
  // ==============================

  $('fullscreenBtn')?.addEventListener('click', async () => {

    try {

      if (!document.fullscreenElement) {
        await frame.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }

    } catch (e) {
      toast('Fullscreen is not available');
    }

  });

  // ==============================
  // ZOOM
  // ==============================

  function setZoom(value) {

    state.zoom = Math.max(
      0.25,
      Math.min(2.5, value)
    );

    if ($('zoomValue')) {
      $('zoomValue').textContent =
        Math.round(state.zoom * 100) + '%';
    }

    canvas.style.transform =
      `scale(${state.zoom})`;

    canvas.style.transformOrigin =
      'center center';
  }

  $('zoomIn')?.addEventListener('click', () => {
    setZoom(state.zoom + 0.1);
  });

  $('zoomOut')?.addEventListener('click', () => {
    setZoom(state.zoom - 0.1);
  });

  $('zoomInBottom')?.addEventListener('click', () => {
    setZoom(state.zoom + 0.1);
  });

  $('zoomOutBottom')?.addEventListener('click', () => {
    setZoom(state.zoom - 0.1);
  });

  $('fitBtn')?.addEventListener('click', () => {
    setZoom(1);
  });

  // ==============================
  // UNDO / REDO BUTTONS
  // ==============================

  $('undoBtn')?.addEventListener('click', undo);
  $('redoBtn')?.addEventListener('click', redo);

  // ==============================
  // CLEAR CANVAS
  // ==============================

  $('clearBtn')?.addEventListener('click', () => {

    if (confirm('Clear the entire canvas?')) {

      saveHistory();

      ctx.clearRect(
        0,
        0,
        canvas.width,
        canvas.height
      );

      updateHint();

      toast('Canvas cleared');
    }

  });

  // ==============================
  // EXPORT PNG
  // ==============================

  $('exportBtn')?.addEventListener('click', exportPNG);

  $('exportPngBtn')?.addEventListener('click', exportPNG);

  function exportPNG() {

    canvas.toBlob(blob => {

      if (blob) {

        downloadBlob(
          blob,
          `${safeName(state.projectName)}.png`
        );

        toast('PNG exported');
      }

    }, 'image/png');

  }

  // ==============================
  // LAYERS
  // ==============================

  $('addLayerBtn')?.addEventListener('click', () => {

    state.layers.push({
      name: `Layer ${state.layers.length + 1}`,
      visible: true
    });

    renderLayers();

    toast('Layer added');
  });

  $('layersFocusBtn')?.addEventListener('click', () => {

    $('layersPanel')?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest'
    });

    toast('Layers panel');
  });

  function renderLayers() {

    const list = $('layerList');

    if (!list) return;

    list.innerHTML = '';

    state.layers.forEach((layer, index) => {

      const row = document.createElement('div');

      row.className =
        'layer-row' +
        (index === state.activeLayer ? ' active' : '');

      row.innerHTML = `
        <button
          class="layer-eye"
          type="button"
          aria-label="Toggle visibility"
        >
          ${layer.visible ? '◉' : '○'}
        </button>

        <span class="layer-thumb"></span>

        <span class="layer-name"></span>

        <button
          class="layer-more"
          type="button"
          aria-label="Layer options"
        >
          •••
        </button>
      `;

      row.querySelector('.layer-name').textContent =
        layer.name;

      row.addEventListener('click', () => {

        state.activeLayer = index;

        renderLayers();
      });

      row.querySelector('.layer-eye').addEventListener('click', e => {

        e.stopPropagation();

        layer.visible = !layer.visible;

        e.currentTarget.textContent =
          layer.visible ? '◉' : '○';
      });

      row.querySelector('.layer-more').addEventListener('click', e => {

        e.stopPropagation();

        const action = prompt(
          'Layer action: rename or delete',
          'rename'
        );

        if (action === 'rename') {

          const n = prompt(
            'New layer name:',
            layer.name
          );

          if (n?.trim()) {
            layer.name = n.trim();
          }

        } else if (
          action === 'delete' &&
          state.layers.length > 1
        ) {

          state.layers.splice(index, 1);

          state.activeLayer = Math.max(
            0,
            state.activeLayer - 1
          );
        }

        renderLayers();
      });

      list.appendChild(row);

    });

  }

  // ==============================
  // INITIALIZATION
  // ==============================

  ctx.clearRect(
    0,
    0,
    canvas.width,
    canvas.height
  );

  canvas.style.background = state.bg;

  setColor(state.color);

  setZoom(1);

  updateHint();

  updateHistoryButtons();

  if ($('canvasSize')) {
    $('canvasSize').textContent =
      `${canvas.width} × ${canvas.height} px`;
  }

  setTool('brush');

})();