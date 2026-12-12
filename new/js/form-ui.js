/* Zenith · © 2026 Silverlight DevTech. All rights reserved. */
/* Form check, camera side: the panel in the workout view, the pose model, and the skeleton drawing.
   The maths is in js/form.js. Privacy: frames are read into memory and analysed there; nothing is recorded,
   stored or uploaded. The camera starts only when the person presses Start, and stops on Stop, Close,
   sign-out, leaving the workout, or when the app goes to the background. */

const FormUI = (() => {
  // Paths are relative to this design folder (new/index.html); the model files live once, in the app folder above.
  // Resolved against the page, not this script:
  // a dynamic import() in a classic script resolves against the script's own folder (js/).
  const appUrl = p => new URL(p, document.baseURI).href;
  const BUNDLE = appUrl('../vendor/mediapipe/vision_bundle.mjs');
  const WASM = appUrl('../vendor/mediapipe/wasm');
  const MODEL = appUrl('../models/pose_landmarker_lite.task');
  const NO_CUE = 'No cue right now.';
  const NOT_VISIBLE = "I can't see your whole body. Step back so your head and feet are in view.";
  const HINT_SIDE = 'For best results, turn so the camera sees you from the side.';
  const PRIVACY_OFF = 'Camera is off. Press Start camera to turn it on. Nothing is recorded or sent anywhere.';
  const PRIVACY_ON = 'Camera on. Nothing is recorded or sent anywhere.';

  let session = null; // the one open panel, or null

  const fcEsc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isPhone = () => window.matchMedia('(pointer: coarse)').matches;
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function buildPanel(ex) {
    const el = document.createElement('section');
    el.className = 'card stack form-panel';
    el.setAttribute('aria-labelledby', 'fc-title');
    el.innerHTML = `
      <div class="row spread">
        <div><div class="eyebrow">Form check (camera)</div><h3 id="fc-title" class="fc-title">${fcEsc(ex.name)}</h3></div>
        <button class="btn sm ghost" data-act="form-close" aria-label="Close form check">Close</button>
      </div>
      <p class="fc-privacy" id="fc-privacy">${PRIVACY_OFF}</p>
      <p class="fc-error" id="fc-error" role="alert" hidden></p>
      <div class="fc-stage" id="fc-stage">
        <video playsinline muted aria-hidden="true"></video>
        <canvas aria-hidden="true"></canvas>
        <div class="fc-empty" id="fc-empty">Camera is off</div>
      </div>
      <div class="row">
        <button class="btn" data-act="form-start" id="fc-start">Start camera</button>
        <button class="btn ghost" data-act="form-stop" id="fc-stop" disabled>Stop camera</button>
      </div>
      <p class="fc-cue" id="fc-cue" role="status" aria-live="polite"></p>
      <p class="fc-hint" id="fc-hint" hidden>${HINT_SIDE}</p>
      <p class="fc-honest">A coaching aid, not medical advice or a guarantee. It can miss things or be wrong.
        Side view works best; accuracy depends on camera angle, lighting and clothing. The cue wording and
        thresholds are starting values that have not been tested on real people yet.</p>`;
    return el;
  }

  function refs(el) {
    return {
      titleEl: el.querySelector('#fc-title'),
      privacyEl: el.querySelector('#fc-privacy'),
      errorEl: el.querySelector('#fc-error'),
      stage: el.querySelector('#fc-stage'),
      video: el.querySelector('video'),
      canvas: el.querySelector('canvas'),
      emptyEl: el.querySelector('#fc-empty'),
      startBtn: el.querySelector('#fc-start'),
      stopBtn: el.querySelector('#fc-stop'),
      cueEl: el.querySelector('#fc-cue'),
      hintEl: el.querySelector('#fc-hint')
    };
  }

  function open(exId) {
    const ex = EX[exId];
    const kind = Form.kindFor(ex);
    if (!ex || !kind) return;
    if (session) {
      // Another exercise: keep the panel (and the camera, if it is on) and reset the analysis.
      if (session.exId !== exId) {
        session.exId = exId;
        session.kind = kind;
        session.state = Form.createState(kind);
        session.lastCue = null;
        session.titleEl.textContent = ex.name;
        session.cueEl.textContent = session.running ? NO_CUE : '';
      }
    } else {
      const el = buildPanel(ex);
      session = {
        exId, kind, el, ...refs(el),
        state: Form.createState(kind),
        stream: null, landmarker: null, running: false, starting: false,
        raf: 0, lastRun: 0, minInterval: 60, lastCue: null,
        color: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#3987e5'
      };
    }
    const view = document.getElementById('view');
    view.prepend(session.el);
    session.el.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  // Called after the workout view is redrawn. The panel node is moved back in, so the camera survives a re-render.
  function afterRender(viewEl, onWorkout) {
    if (!session) return;
    if (!onWorkout) { close(); return; }
    viewEl.prepend(session.el);
    if (session.running && session.video.paused) session.video.play().catch(() => {});
  }

  async function loadLandmarker() {
    try {
      const mod = await import(BUNDLE);
      const { FilesetResolver, PoseLandmarker } = mod;
      const vision = await FilesetResolver.forVisionTasks(WASM);
      const options = delegate => ({
        baseOptions: { modelAssetPath: MODEL, delegate },
        runningMode: 'VIDEO',
        numPoses: 1
      });
      try {
        return await PoseLandmarker.createFromOptions(vision, options('GPU'));
      } catch (gpuErr) {
        return await PoseLandmarker.createFromOptions(vision, options('CPU')); // no GPU: fall back to CPU
      }
    } catch (err) {
      err.stage = 'model';
      throw err;
    }
  }

  function errorText(err) {
    if (err.code === 'INSECURE') return 'The camera needs a secure page (https or localhost). Open Zenith from its web address or from start.bat.';
    if (err.stage === 'model') return 'The pose model could not load. Open Zenith from its web address or from start.bat, not from a file on disk.';
    switch (err.name) {
      case 'NotAllowedError':
      case 'SecurityError':
        return 'Camera access was blocked. Allow the camera for this site in your browser settings, then press Start camera again.';
      case 'NotFoundError':
      case 'OverconstrainedError':
        return 'No camera was found on this device.';
      case 'NotReadableError':
        return 'The camera is being used by another app. Close that app and try again.';
      default:
        return 'The camera could not start. ' + (err.message || '');
    }
  }

  function setError(msg) {
    if (!session) return;
    session.errorEl.textContent = msg;
    session.errorEl.hidden = !msg;
  }

  function setRunningUi(running, starting) {
    session.startBtn.disabled = running || starting;
    session.stopBtn.disabled = !running;
    session.privacyEl.textContent = running ? PRIVACY_ON : PRIVACY_OFF;
    session.emptyEl.hidden = running;
    session.stage.classList.toggle('mirror', running && session.facing === 'user');
  }

  function waitForVideo(video) {
    if (video.readyState >= 1) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('The camera did not start in time.')), 8000);
      video.addEventListener('loadedmetadata', () => { clearTimeout(timer); resolve(); }, { once: true });
    });
  }

  async function start() {
    if (!session || session.running || session.starting) return;
    const s = session;
    s.starting = true;
    setError('');
    setRunningUi(false, true);
    s.cueEl.textContent = 'Loading the pose model...';
    try {
      if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        const e = new Error('insecure'); e.code = 'INSECURE'; throw e;
      }
      s.landmarker = await loadLandmarker();
      if (session !== s) { s.landmarker.close(); s.landmarker = null; return; } // closed while loading

      s.facing = isPhone() ? 'environment' : 'user';
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: s.facing, width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });
      if (session !== s || document.hidden) { stream.getTracks().forEach(t => t.stop()); return; }
      s.stream = stream;
      s.video.srcObject = stream;
      s.video.play().catch(() => {});
      await waitForVideo(s.video);
      s.stage.style.aspectRatio = `${s.video.videoWidth} / ${s.video.videoHeight}`;
      s.minInterval = isPhone() ? 1000 / 12 : 1000 / 20; // throttle on phones to save battery
      s.running = true;
      s.starting = false;
      setRunningUi(true, false);
      s.cueEl.textContent = NO_CUE;
      s.lastCue = NO_CUE;
      s.stopBtn.focus();
      s.raf = requestAnimationFrame(tick);
    } catch (err) {
      stopCamera();
      if (session === s) {
        setError(errorText(err));
        s.cueEl.textContent = '';
      }
    } finally {
      if (session === s) s.starting = false;
    }
  }

  // Release the camera and the model. Safe to call at any time.
  function stopCamera(message) {
    if (!session) return;
    const s = session;
    s.running = false;
    s.starting = false;
    cancelAnimationFrame(s.raf);
    if (s.stream) s.stream.getTracks().forEach(t => t.stop());
    s.stream = null;
    if (s.video) { s.video.pause(); s.video.srcObject = null; }
    if (s.landmarker) { try { s.landmarker.close(); } catch (e) { /* already closed */ } s.landmarker = null; }
    s.state = Form.createState(s.kind);
    s.lastCue = null;
    if (s.canvas) s.canvas.getContext('2d').clearRect(0, 0, s.canvas.width, s.canvas.height);
    setRunningUi(false, false);
    s.cueEl.textContent = '';
    s.hintEl.hidden = true;
    if (message) setError(message);
    if (s.startBtn.disabled && document.activeElement === s.stopBtn) s.startBtn.focus();
  }

  function stop() {
    stopCamera('');
    if (session) session.startBtn.focus();
  }

  function close() {
    if (!session) return;
    stopCamera('');
    session.el.remove();
    session = null;
  }

  function tick() {
    if (!session || !session.running) return;
    const s = session;
    s.raf = requestAnimationFrame(tick);
    const now = performance.now();
    if (s.video.readyState < 2 || now - s.lastRun < s.minInterval) return;
    s.lastRun = now;
    let res;
    try {
      res = s.landmarker.detectForVideo(s.video, now);
    } catch (err) {
      stopCamera('Pose detection stopped: ' + (err.message || err));
      return;
    }
    const lm = res.landmarks && res.landmarks[0];
    const aspect = s.video.videoWidth / s.video.videoHeight || 1;
    const out = Form.step(s.state, lm, now, aspect);
    drawSkeleton(lm);
    showOutcome(out);
  }

  // Drawn in the same coordinates as the analysis; the CSS mirror (preview only) applies to the whole stage.
  function drawSkeleton(lm) {
    const s = session;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(s.stage.clientWidth * dpr), h = Math.round(s.stage.clientHeight * dpr);
    if (s.canvas.width !== w || s.canvas.height !== h) { s.canvas.width = w; s.canvas.height = h; }
    const ctx = s.canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    if (!lm) return;
    const seen = i => lm[i] && (lm[i].visibility ?? 0) >= Form.config.visibilityMin;
    const X = i => lm[i].x * w, Y = i => lm[i].y * h;
    ctx.strokeStyle = s.color;
    ctx.fillStyle = s.color;
    ctx.lineWidth = Math.max(2, w / 180);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [a, b] of Form.SKELETON) {
      if (!seen(a) || !seen(b)) continue;
      ctx.moveTo(X(a), Y(a));
      ctx.lineTo(X(b), Y(b));
    }
    ctx.stroke();
    for (let i = 11; i < 33; i++) {
      if (!seen(i)) continue;
      ctx.beginPath();
      ctx.arc(X(i), Y(i), Math.max(3, w / 120), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Text goes into the aria-live region only when it changes, so screen readers are not flooded.
  function showOutcome(out) {
    const s = session;
    let text;
    if (out.status === 'not-visible') text = NOT_VISIBLE;
    else if (out.cue) text = out.cue.text;
    else text = NO_CUE;
    if (text !== s.lastCue) {
      s.cueEl.textContent = text;
      s.lastCue = text;
    }
    s.hintEl.hidden = !out.facing;
  }

  // Leaving the app in the background stops the camera; it does not restart by itself.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && session && (session.running || session.starting)) {
      stopCamera('Camera stopped because Zenith went to the background. Press Start camera to turn it on again.');
    }
  });

  return { open, start, stop, close, afterRender, isOpen: () => !!session };
})();
