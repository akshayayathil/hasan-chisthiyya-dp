/* ============================================================================
 * Hasan Chisthiyya Academy — Sanad 2027 Common DP Maker
 * 100% Client-Side Vanilla JavaScript • Image-Only • Zero External Libraries
 * ============================================================================ */

(() => {
  'use strict';

  /* ==========================================================================
   * FRAME CUTOUT CONFIGURATION — EDIT HERE WHEN SWAPPING ./assets/frame.png
   * --------------------------------------------------------------------------
   * Replace ./assets/frame.png with your own Common DP PNG design, then update
   * canvasWidth, canvasHeight, bgColor, and cutout coordinates below.
   *
   * Supported cutout shapes: 'circle' | 'roundedRect' | 'rect'
   * ========================================================================== */
  const FRAME_CONFIG = {
    canvasWidth: 1081,           // Exact native width of assets/frame.png (1:1 lossless copy)
    canvasHeight: 1081,          // Exact native height of assets/frame.png
    frameSrc: './assets/frame.png?v=2',
    bgColor: '#000000',          // Matches outer corners of assets/frame.png

    // Official frame circular cutout (inner edge of green ring):
    //   center = (540, 540), radius = 528 (diameter = 1056px)
    cutout: {
      shape: 'circle',
      cx: 540,
      cy: 540,
      radius: 528,
      // Used if you change shape to 'rect' or 'roundedRect':
      x: 12,
      y: 12,
      width: 1056,
      height: 1056,
      borderRadius: 56
    },

    // Preserve sharp camera detail even when zoomed (safe under iOS 16.7MP canvas cap)
    maxSourceDim: 3840,

    // Zoom slider range (relative to cover-fit scale = 1.0)
    minZoom: 1,
    maxZoom: 4
  };

  const OUTPUT_FILENAME = 'sanad-2027-common-dp.png';

  /* ---------- DOM References ---------- */
  const landingView = document.getElementById('landingView');
  const editorView = document.getElementById('editorView');
  const resultView = document.getElementById('resultView');

  const brandHome = document.getElementById('brandHome');
  const previewUploadTrigger = document.getElementById('previewUploadTrigger');
  const photoInput = document.getElementById('photoInput');
  const uploadError = document.getElementById('uploadError');
  const inviteWhatsAppBtn = document.getElementById('inviteWhatsAppBtn');
  const inviteLinkResultBtn = document.getElementById('inviteLinkResultBtn');

  const editorCanvas = document.getElementById('editorCanvas');
  const editorCtx = editorCanvas.getContext('2d');
  const exportCanvas = document.getElementById('exportCanvas');
  const exportCtx = exportCanvas.getContext('2d');
  const touchTip = document.getElementById('touchTip');

  const zoomSlider = document.getElementById('zoomSlider');
  const zoomInBtn = document.getElementById('zoomInBtn');
  const zoomOutBtn = document.getElementById('zoomOutBtn');
  const zoomValue = document.getElementById('zoomValue');
  const rotateBtn = document.getElementById('rotateBtn');
  const resetBtn = document.getElementById('resetBtn');

  const generateBtn = document.getElementById('generateBtn');
  const backToHomeBtn = document.getElementById('backToHomeBtn');

  const resultImg = document.getElementById('resultImg');
  const iosFallbackBox = document.getElementById('iosFallbackBox');
  const downloadBtn = document.getElementById('downloadBtn');
  const shareBtn = document.getElementById('shareBtn');
  const editAgainBtn = document.getElementById('editAgainBtn');
  const changePhotoBtn = document.getElementById('changePhotoBtn');
  const downloadStatus = document.getElementById('downloadStatus');

  const saveModal = document.getElementById('saveModal');
  const modalImg = document.getElementById('modalImg');
  const closeModalBtn = document.getElementById('closeModalBtn');

  /* ---------- Sync Canvas Sizes to FRAME_CONFIG ---------- */
  editorCanvas.width = FRAME_CONFIG.canvasWidth;
  editorCanvas.height = FRAME_CONFIG.canvasHeight;
  exportCanvas.width = FRAME_CONFIG.canvasWidth;
  exportCanvas.height = FRAME_CONFIG.canvasHeight;

  /* ---------- App State ---------- */
  const state = {
    frameImg: null,
    frameReady: false,
    userImg: null,
    userW: 0,
    userH: 0,
    rotation: 0,
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    resultBlob: null,
    resultUrl: '',
    resultDataUrl: '',
    rafPending: false,
    hasInteracted: false
  };

  /* ---------- Pointer / Pinch Gesture Tracking ---------- */
  const activePointers = new Map();
  let lastDragX = 0;
  let lastDragY = 0;
  let pinchStartDist = 0;
  let pinchStartZoom = 1;

  /* ---------- Environment Detection ---------- */
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isInAppBrowser = /(Instagram|FBAN|FBAV|FB_IAB|WhatsApp|Line\/|Twitter|Snapchat|MicroMessenger|wv\))/i.test(ua);

  /* ---------- Helpers ---------- */
  function showView(name) {
    landingView.hidden = name !== 'landing';
    editorView.hidden = name !== 'editor';
    resultView.hidden = name !== 'result';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setUploadError(msg) {
    if (!msg) {
      uploadError.hidden = true;
      uploadError.textContent = '';
      return;
    }
    uploadError.textContent = msg;
    uploadError.hidden = false;
  }

  function getCutoutBounds() {
    const c = FRAME_CONFIG.cutout;
    if (c.shape === 'circle') {
      const size = c.radius * 2;
      return { x: c.cx - c.radius, y: c.cy - c.radius, width: size, height: size, cx: c.cx, cy: c.cy };
    }
    return { x: c.x, y: c.y, width: c.width, height: c.height, cx: c.x + c.width / 2, cy: c.y + c.height / 2 };
  }

  function getRotatedDimensions() {
    const swapped = state.rotation % 180 !== 0;
    return swapped ? { w: state.userH, h: state.userW } : { w: state.userW, h: state.userH };
  }

  function getCoverScale() {
    const b = getCutoutBounds();
    const { w, h } = getRotatedDimensions();
    if (!w || !h) return 1;
    return Math.max((b.width + 4) / w, (b.height + 4) / h);
  }

  function clampPan() {
    if (!state.userImg) return;
    const b = getCutoutBounds();
    const { w, h } = getRotatedDimensions();
    const scale = getCoverScale() * state.zoom;
    const maxOffsetX = Math.max(0, (w * scale - b.width) / 2);
    const maxOffsetY = Math.max(0, (h * scale - b.height) / 2);
    state.offsetX = Math.min(maxOffsetX, Math.max(-maxOffsetX, state.offsetX));
    state.offsetY = Math.min(maxOffsetY, Math.max(-maxOffsetY, state.offsetY));
  }

  function updateZoomUI() {
    const z = Math.min(FRAME_CONFIG.maxZoom, Math.max(FRAME_CONFIG.minZoom, state.zoom));
    state.zoom = z;
    zoomSlider.value = z.toFixed(2);
    zoomValue.textContent = z.toFixed(1) + '\u00d7';
  }

  function scheduleRender() {
    if (state.rafPending) return;
    state.rafPending = true;
    requestAnimationFrame(() => {
      state.rafPending = false;
      renderComposition(editorCtx, { isExport: false });
    });
  }

  /* ---------- Preload Frame Overlay ---------- */
  function loadFrameImage() {
    return new Promise((resolve) => {
      if (state.frameReady && state.frameImg) {
        resolve(state.frameImg);
        return;
      }
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        state.frameImg = img;
        state.frameReady = true;
        if (!editorView.hidden) scheduleRender();
        resolve(img);
      };
      img.onerror = () => resolve(null);
      img.src = FRAME_CONFIG.frameSrc;
    });
  }

  /* ---------- Safe Client-Side Photo Loader ---------- */
  function downscaleToCanvas(source, w, h) {
    const maxDim = FRAME_CONFIG.maxSourceDim;
    let tw = w;
    let th = h;
    if (tw > maxDim || th > maxDim) {
      const ratio = Math.min(maxDim / tw, maxDim / th);
      tw = Math.round(tw * ratio);
      th = Math.round(th * ratio);
    }
    const off = document.createElement('canvas');
    off.width = tw;
    off.height = th;
    const octx = off.getContext('2d');
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(source, 0, 0, tw, th);
    return { canvas: off, width: tw, height: th };
  }

  function loadImageViaElement(file) {
    return new Promise((resolve, reject) => {
      const objUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(objUrl);
        resolve(downscaleToCanvas(img, img.naturalWidth || img.width, img.naturalHeight || img.height));
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        reject(new Error('Unsupported image format. Please choose a JPG, PNG, or WebP photo.'));
      };
      img.src = objUrl;
    });
  }

  async function loadUserFile(file) {
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
        const normalized = downscaleToCanvas(bitmap, bitmap.width, bitmap.height);
        if (typeof bitmap.close === 'function') bitmap.close();
        return normalized;
      } catch (_) {}
    }
    return loadImageViaElement(file);
  }

  /* ---------- Cutout Clipping Helper ---------- */
  function traceCutoutPath(ctx) {
    const c = FRAME_CONFIG.cutout;
    ctx.beginPath();
    if (c.shape === 'circle') {
      ctx.arc(c.cx, c.cy, c.radius + 1, 0, Math.PI * 2);
    } else if (c.shape === 'roundedRect') {
      const r = Math.min(c.borderRadius || 24, c.width / 2, c.height / 2);
      const x = c.x, y = c.y, w = c.width, h = c.height;
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    } else {
      ctx.rect(c.x, c.y, c.width, c.height);
    }
  }

  /* ---------- Core Canvas Renderer ---------- */
  function renderComposition(ctx, { isExport = false } = {}) {
    const cw = FRAME_CONFIG.canvasWidth;
    const ch = FRAME_CONFIG.canvasHeight;
    const b = getCutoutBounds();

    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = FRAME_CONFIG.bgColor;
    ctx.fillRect(0, 0, cw, ch);

    if (state.userImg) {
      ctx.save();
      traceCutoutPath(ctx);
      ctx.clip();

      ctx.fillStyle = '#083a2c';
      ctx.fillRect(b.x - 4, b.y - 4, b.width + 8, b.height + 8);

      const scale = getCoverScale() * state.zoom;
      ctx.translate(b.cx + state.offsetX, b.cy + state.offsetY);
      ctx.rotate((state.rotation * Math.PI) / 180);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = isExport ? 'high' : 'medium';

      const dw = state.userW * scale;
      const dh = state.userH * scale;
      ctx.drawImage(state.userImg, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    }

    if (state.frameReady && state.frameImg) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = isExport ? 'high' : 'medium';
      ctx.drawImage(state.frameImg, 0, 0, cw, ch);
    }
  }

  /* ---------- Handle File Selection ---------- */
  async function handleFileSelected(file) {
    setUploadError('');
    if (!file) return;
    if (!file.type.startsWith('image/') && !/\.(jpe?g|png|webp|heic|heif|gif)$/i.test(file.name)) {
      setUploadError('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }

    try {
      await loadFrameImage();
      const loaded = await loadUserFile(file);
      state.userImg = loaded.canvas;
      state.userW = loaded.width;
      state.userH = loaded.height;
      state.rotation = 0;
      state.zoom = 1;
      state.offsetX = 0;
      state.offsetY = 0;
      state.hasInteracted = false;

      touchTip.classList.remove('hidden');
      updateZoomUI();
      clampPan();
      showView('editor');
      scheduleRender();
    } catch (err) {
      setUploadError(err && err.message ? err.message : 'Could not open that image. Please try another photo.');
    } finally {
      photoInput.value = '';
    }
  }

  /* ---------- Pointer & Pinch Gestures ---------- */
  function canvasScaleRatio() {
    const rect = editorCanvas.getBoundingClientRect();
    return rect.width > 0 ? FRAME_CONFIG.canvasWidth / rect.width : 1;
  }

  function pointerDistance(p1, p2) {
    return Math.hypot(p2.x - p1.x, p2.y - p1.y);
  }

  function hideTipOnce() {
    if (!state.hasInteracted) {
      state.hasInteracted = true;
      touchTip.classList.add('hidden');
    }
  }

  editorCanvas.addEventListener('pointerdown', (e) => {
    if (!state.userImg) return;
    e.preventDefault();
    hideTipOnce();
    try { editorCanvas.setPointerCapture(e.pointerId); } catch (_) {}
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1) {
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      editorCanvas.classList.add('dragging');
    } else if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      pinchStartDist = pointerDistance(pts[0], pts[1]);
      pinchStartZoom = state.zoom;
    }
  });

  editorCanvas.addEventListener('pointermove', (e) => {
    if (!activePointers.has(e.pointerId) || !state.userImg) return;
    e.preventDefault();
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1) {
      const ratio = canvasScaleRatio();
      state.offsetX += (e.clientX - lastDragX) * ratio;
      state.offsetY += (e.clientY - lastDragY) * ratio;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      clampPan();
      scheduleRender();
    } else if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = pointerDistance(pts[0], pts[1]);
      if (pinchStartDist > 0) {
        state.zoom = pinchStartZoom * (dist / pinchStartDist);
        updateZoomUI();
        clampPan();
        scheduleRender();
      }
    }
  });

  function endPointer(e) {
    activePointers.delete(e.pointerId);
    if (activePointers.size === 1) {
      const remaining = Array.from(activePointers.values())[0];
      lastDragX = remaining.x;
      lastDragY = remaining.y;
    }
    if (activePointers.size === 0) {
      editorCanvas.classList.remove('dragging');
      pinchStartDist = 0;
    }
  }

  editorCanvas.addEventListener('pointerup', endPointer);
  editorCanvas.addEventListener('pointercancel', endPointer);
  editorCanvas.addEventListener('pointerleave', (e) => {
    if (activePointers.has(e.pointerId) && e.buttons === 0) endPointer(e);
  });

  editorCanvas.addEventListener('wheel', (e) => {
    if (!state.userImg) return;
    e.preventDefault();
    hideTipOnce();
    state.zoom += e.deltaY < 0 ? 0.12 : -0.12;
    updateZoomUI();
    clampPan();
    scheduleRender();
  }, { passive: false });

  /* ---------- Controls ---------- */
  zoomSlider.addEventListener('input', () => {
    hideTipOnce();
    state.zoom = parseFloat(zoomSlider.value) || 1;
    updateZoomUI();
    clampPan();
    scheduleRender();
  });

  zoomInBtn.addEventListener('click', () => {
    state.zoom += 0.2;
    updateZoomUI();
    clampPan();
    scheduleRender();
  });

  zoomOutBtn.addEventListener('click', () => {
    state.zoom -= 0.2;
    updateZoomUI();
    clampPan();
    scheduleRender();
  });

  rotateBtn.addEventListener('click', () => {
    state.rotation = (state.rotation + 90) % 360;
    clampPan();
    scheduleRender();
  });

  resetBtn.addEventListener('click', () => {
    state.zoom = 1;
    state.offsetX = 0;
    state.offsetY = 0;
    updateZoomUI();
    clampPan();
    scheduleRender();
  });

  /* ---------- Campaign Invite Share (WhatsApp link) ---------- */
  function shareCampaignLink() {
    const url = window.location.href;
    const text = 'ഹസൻ ചിശ്തിയ്യ അക്കാദമി 4-ാം വാർഷികവും സനദ് ദാന സമ്മേളനവും (Silver Jubilee Celebration — 2027 Jan 02, 03). ഞാനും പങ്കുചേരുന്നു! നിങ്ങളുടെ Common DP ഇവിടെ നിർമ്മിക്കൂ: ' + url;

    if (navigator.share) {
      navigator.share({
        title: 'Sanad 2027 Common DP • Hasan Chisthiyya Academy',
        text
      }).catch(() => {});
      return;
    }
    const waUrl = 'https://wa.me/?text=' + encodeURIComponent(text);
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  }

  /* ---------- Generate Final HD DP ---------- */
  function revokeResultUrl() {
    if (state.resultUrl && state.resultUrl.startsWith('blob:')) {
      URL.revokeObjectURL(state.resultUrl);
    }
    state.resultUrl = '';
  }

  async function generateFinalImage() {
    if (!state.userImg) return;
    generateBtn.disabled = true;
    const origHTML = generateBtn.innerHTML;
    generateBtn.textContent = 'Generating HD DP...';

    try {
      await loadFrameImage();
      renderComposition(exportCtx, { isExport: true });

      const dataUrl = exportCanvas.toDataURL('image/png');
      state.resultDataUrl = dataUrl;

      const blob = await new Promise((resolve) => {
        if (exportCanvas.toBlob) {
          exportCanvas.toBlob((b) => resolve(b), 'image/png');
        } else {
          resolve(null);
        }
      });

      revokeResultUrl();
      state.resultBlob = blob;

      if (blob) {
        state.resultUrl = URL.createObjectURL(blob);
        resultImg.src = state.resultUrl;
      } else {
        resultImg.src = dataUrl;
      }

      iosFallbackBox.hidden = !(isIOS || isInAppBrowser);
      downloadStatus.hidden = true;

      let canFileShare = false;
      if (blob && navigator.canShare) {
        try {
          const testFile = new File([blob], OUTPUT_FILENAME, { type: 'image/png' });
          canFileShare = navigator.canShare({ files: [testFile] });
        } catch (_) {
          canFileShare = false;
        }
      }
      shareBtn.hidden = !canFileShare;

      showView('result');
    } finally {
      generateBtn.disabled = false;
      generateBtn.innerHTML = origHTML;
    }
  }

  /* ---------- Download & iOS / In-App Fallback ---------- */
  function showStatus(text) {
    downloadStatus.textContent = text;
    downloadStatus.hidden = false;
  }

  function openSaveModal() {
    modalImg.src = state.resultDataUrl || resultImg.src;
    saveModal.hidden = false;
  }

  function downloadResult() {
    const href = state.resultUrl || state.resultDataUrl;
    if (!href) return;

    if (isInAppBrowser) {
      openSaveModal();
      showStatus('Long-press the image to save to your gallery.');
      return;
    }

    try {
      const a = document.createElement('a');
      a.href = href;
      a.download = OUTPUT_FILENAME;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      if (isIOS) {
        iosFallbackBox.hidden = false;
        showStatus('Saved! If nothing downloaded, press & hold the image above to Save to Photos.');
      } else {
        showStatus('HD DP downloaded successfully!');
      }
    } catch (_) {
      openSaveModal();
    }
  }

  async function shareResult() {
    if (!state.resultBlob || !navigator.share) return;
    try {
      const file = new File([state.resultBlob], OUTPUT_FILENAME, { type: 'image/png' });
      await navigator.share({
        title: 'Sanad 2027 Common DP • Hasan Chisthiyya Academy',
        text: 'ഞാനും പങ്കുചേരുന്നു! 4th Anniversary & Sanad Conferment • Silver Jubilee Celebration (2027 Jan 02, 03).',
        files: [file]
      });
    } catch (err) {
      if (err && err.name !== 'AbortError') openSaveModal();
    }
  }

  /* ---------- Event Wiring ---------- */
  photoInput.addEventListener('change', () => {
    const file = photoInput.files && photoInput.files[0];
    handleFileSelected(file);
  });

  previewUploadTrigger.addEventListener('click', () => photoInput.click());
  previewUploadTrigger.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      photoInput.click();
    }
  });

  inviteWhatsAppBtn.addEventListener('click', shareCampaignLink);
  inviteLinkResultBtn.addEventListener('click', shareCampaignLink);
  generateBtn.addEventListener('click', generateFinalImage);
  downloadBtn.addEventListener('click', downloadResult);
  shareBtn.addEventListener('click', shareResult);

  editAgainBtn.addEventListener('click', () => {
    showView('editor');
    scheduleRender();
  });

  changePhotoBtn.addEventListener('click', () => photoInput.click());
  backToHomeBtn.addEventListener('click', () => showView('landing'));

  brandHome.addEventListener('click', (e) => {
    e.preventDefault();
    showView('landing');
  });

  closeModalBtn.addEventListener('click', () => { saveModal.hidden = true; });
  saveModal.addEventListener('click', (e) => {
    if (e.target === saveModal) saveModal.hidden = true;
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !saveModal.hidden) saveModal.hidden = true;
  });

  // Preload official DP frame right away
  loadFrameImage();
})();
