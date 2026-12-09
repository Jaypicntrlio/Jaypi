// =============================================================
// INTERACTIVE 3D MECHANICAL KEYBOARD DECK (Three.js)
// Inspired by Portfolio ZXC — tailored to Jaypi's dark & gold theme.
// Features:
//   - Custom sculpted 65% mechanical keyboard (5 rows, exact 13.0U grid)
//   - 3 transparent glass artisan keycaps housing live animated 3D dioramas:
//       1! Dev Workstation  2@ Brass Clockwork  3# Video Edit Suite
//   - Highlighted navigation keycaps (ABOUT, PROJECTS, SKILLS, RESUME,
//     EDUCATION, EXPERIENCE, CONTACT, CHAT WITH AI)
//   - Smooth macro camera presets (< Prev / Next > + click-to-zoom)
//   - Mouse parallax, drag tilt, physical key-press spring physics & WebAudio thock
//   - Pauses rendering off-screen or when tab is hidden
// =============================================================

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

(function initKeyboardDeck() {
  const stage = document.getElementById('kbStage');
  const canvasWrap = document.getElementById('kbCanvasWrap');
  const viewNumEl = document.getElementById('kbViewNum');
  const viewNameEl = document.getElementById('kbViewName');
  const prevBtn = document.getElementById('kbPrev');
  const nextBtn = document.getElementById('kbNext');
  const resetBtn = document.getElementById('kbReset');
  const soundBtn = document.getElementById('kbSound');
  const pillsWrap = document.getElementById('kbPills');
  const toastEl = document.getElementById('kbActionToast');

  if (!stage || !canvasWrap) return;

  const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let started = false;

  // Lazy-boot when the stage scrolls near the viewport
  if ('IntersectionObserver' in window) {
    const bootObserver = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !started) {
        started = true;
        bootObserver.disconnect();
        boot();
      }
    }, { rootMargin: '320px 0px' });
    bootObserver.observe(stage);
  } else {
    started = true;
    boot();
  }

  function boot() {
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
    } catch (err) {
      canvasWrap.innerHTML = '<p class="kb-fallback">Interactive 3D view requires WebGL. Use the navigation bar above to explore sections.</p>';
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    canvasWrap.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 100);

    // --- Subtle WebAudio mechanical key "thock" synthesizer ---
    let soundEnabled = true;
    let audioCtx = null;

    function playThock(pitchScale = 1) {
      if (!soundEnabled) return;
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        if (!audioCtx) audioCtx = new Ctx();
        if (audioCtx.state === 'suspended') audioCtx.resume();

        const now = audioCtx.currentTime;
        // Low body thock
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(165 * pitchScale, now);
        osc.frequency.exponentialRampToValueAtTime(52 * pitchScale, now + 0.055);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        osc.connect(gain).connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.07);

        // Crisp top tactile click
        const clickOsc = audioCtx.createOscillator();
        const clickGain = audioCtx.createGain();
        clickOsc.type = 'sine';
        clickOsc.frequency.setValueAtTime(1100 * pitchScale, now);
        clickOsc.frequency.exponentialRampToValueAtTime(260, now + 0.016);
        clickGain.gain.setValueAtTime(0.045, now);
        clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
        clickOsc.connect(clickGain).connect(audioCtx.destination);
        clickOsc.start(now);
        clickOsc.stop(now + 0.02);
      } catch (_) { /* ignore audio restrictions */ }
    }

    if (soundBtn) {
      soundBtn.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        soundBtn.setAttribute('aria-pressed', soundEnabled ? 'true' : 'false');
        soundBtn.textContent = soundEnabled ? 'SFX: ON' : 'SFX: OFF';
        if (soundEnabled) playThock(1.1);
      });
    }

    // --- Lighting (warm studio setup like Portfolio ZXC) ---
    const ambientLight = new THREE.AmbientLight(0xd8dce8, 0.72);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xfff1d0, 0x141720, 0.65);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff0d4, 2.2);
    keyLight.position.set(6, 13, 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 30;
    keyLight.shadow.camera.left = -9;
    keyLight.shadow.camera.right = 9;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -7;
    keyLight.shadow.bias = -0.0008;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc9a227, 0.95);
    rimLight.position.set(-8, 6, -7);
    scene.add(rimLight);

    const underglowLight = new THREE.PointLight(0xd99b26, 1.3, 9);
    underglowLight.position.set(-2.5, 0.8, -0.8);
    scene.add(underglowLight);

    // --- Root group (tilts slightly with pointer parallax) ---
    const world = new THREE.Group();
    scene.add(world);

    // --- Desk Mat with Blueprint Clock Schematics (Portfolio ZXC tribute) ---
    function createDeskMatTexture() {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 640;
      const g = c.getContext('2d');

      g.fillStyle = '#0e0f12';
      g.fillRect(0, 0, c.width, c.height);

      // Subtle engineering grid
      g.strokeStyle = 'rgba(255,255,255,0.035)';
      g.lineWidth = 1;
      for (let x = 0; x <= c.width; x += 32) {
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x, c.height); g.stroke();
      }
      for (let y = 0; y <= c.height; y += 32) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(c.width, y); g.stroke();
      }

      // Outer border frame
      g.strokeStyle = 'rgba(201, 162, 39, 0.34)';
      g.lineWidth = 2;
      g.strokeRect(22, 22, c.width - 44, c.height - 44);

      // Technical blueprint clock dials along bottom edge
      function drawClockDial(cx, cy, r) {
        g.save();
        g.translate(cx, cy);
        g.strokeStyle = 'rgba(201, 162, 39, 0.22)';
        g.lineWidth = 1.5;
        g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.arc(0, 0, r * 0.82, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.arc(0, 0, r * 0.28, 0, Math.PI * 2); g.stroke();

        const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
        g.fillStyle = 'rgba(201, 162, 39, 0.28)';
        g.font = '600 13px "JetBrains Mono", monospace';
        g.textAlign = 'center';
        g.textBaseline = 'middle';

        for (let i = 0; i < 60; i++) {
          const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
          const inner = i % 5 === 0 ? r * 0.85 : r * 0.92;
          g.beginPath();
          g.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
          g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          g.stroke();
        }
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
          g.fillText(numerals[i], Math.cos(a) * (r * 0.68), Math.sin(a) * (r * 0.68));
        }
        g.restore();
      }

      drawClockDial(430, 560, 105);
      drawClockDial(655, 565, 112);

      // Top caption & bottom watermark
      g.fillStyle = 'rgba(201, 162, 39, 0.65)';
      g.font = '500 15px "JetBrains Mono", monospace';
      g.textAlign = 'center';
      g.fillText('J.P. LAURIO  ·  INTERACTIVE HARDWARE DECK', c.width / 2, 68);

      g.fillStyle = 'rgba(201, 162, 39, 0.28)';
      g.font = '700 54px Inter, sans-serif';
      g.textAlign = 'right';
      g.fillText('PORTFOLIO', c.width - 52, c.height - 48);

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 4;
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    const matGeo = new THREE.PlaneGeometry(18.5, 11.5);
    const matMesh = new THREE.Mesh(
      matGeo,
      new THREE.MeshStandardMaterial({
        map: createDeskMatTexture(),
        roughness: 0.92,
        metalness: 0.05
      })
    );
    matMesh.rotation.x = -Math.PI / 2;
    matMesh.position.y = -0.36;
    matMesh.receiveShadow = true;
    world.add(matMesh);

    // --- Keyboard Aluminum Case & Brass Accent ---
    const BOARD_W = 13.8;
    const BOARD_D = 6.2;
    const caseGroup = new THREE.Group();
    world.add(caseGroup);

    const caseMat = new THREE.MeshStandardMaterial({
      color: 0x17191e,
      roughness: 0.42,
      metalness: 0.68
    });
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0xc9a227,
      roughness: 0.32,
      metalness: 0.82,
      emissive: 0x3b2a04,
      emissiveIntensity: 0.35
    });

    // Main outer chassis (extended top bezel for OLED + rotary knob)
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W, 0.56, BOARD_D), caseMat);
    chassis.position.set(0, -0.08, -0.14);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    caseGroup.add(chassis);

    // Warm brass switch plate visible between keycaps
    const switchPlate = new THREE.Mesh(new THREE.BoxGeometry(13.15, 0.08, 4.95), plateMat);
    switchPlate.position.set(0, 0.21, 0.28);
    switchPlate.receiveShadow = true;
    caseGroup.add(switchPlate);

    // Top-right angled OLED module (Portfolio ZXC detail)
    function createOledTexture() {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = '#090b0f';
      g.fillRect(0, 0, c.width, c.height);
      g.strokeStyle = '#c9a227';
      g.lineWidth = 3;
      g.strokeRect(4, 4, c.width - 8, c.height - 8);

      g.fillStyle = '#c9a227';
      g.font = '600 22px "JetBrains Mono", monospace';
      g.fillText('JAYPI // MK-01', 24, 44);

      g.fillStyle = '#9ca3af';
      g.font = '400 18px "JetBrains Mono", monospace';
      g.fillText('BSIT · CLICK KEYS TO NAVIGATE', 24, 82);

      // Signal bars
      const bars = [26, 46, 34, 58, 42, 64, 30];
      bars.forEach((h, idx) => {
        g.fillStyle = idx === 5 ? '#4ade80' : '#c9a227';
        g.fillRect(390 + idx * 14, 92 - h, 9, h);
      });

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    const oledGroup = new THREE.Group();
    oledGroup.position.set(3.35, 0.52, -2.74);
    oledGroup.rotation.x = -0.48;
    const oledFrame = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.68, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.35, metalness: 0.8 })
    );
    oledGroup.add(oledFrame);
    const oledScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(3.02, 0.54),
      new THREE.MeshBasicMaterial({ map: createOledTexture() })
    );
    oledScreen.position.z = 0.075;
    oledGroup.add(oledScreen);
    caseGroup.add(oledGroup);

    // Machined brass rotary encoder knob (top-right corner — cycles views on click!)
    const knobMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.34, 0.34, 32),
      new THREE.MeshStandardMaterial({ color: 0xd4ad32, roughness: 0.25, metalness: 0.88 })
    );
    knobMesh.position.set(5.85, 0.39, -2.72);
    knobMesh.castShadow = true;
    caseGroup.add(knobMesh);

    // --- Sculpted Keycap Geometry Generator (tapered OEM profile) ---
    const geoCache = new Map();
    function getKeycapGeometry(wU, h = 0.44) {
      const key = wU.toFixed(2) + '_' + h.toFixed(2);
      if (geoCache.has(key)) return geoCache.get(key);

      const bw = wU * 0.92;
      const bd = 0.92;
      const tw = bw - 0.16;
      const td = bd - 0.16;

      // Tapered box using BufferGeometry modification
      const geo = new THREE.BoxGeometry(bw, h, bd, 4, 2, 4);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);
        const t = (y + h / 2) / h; // 0 at bottom, 1 at top
        const sx = THREE.MathUtils.lerp(1, tw / bw, Math.pow(t, 0.85));
        const sz = THREE.MathUtils.lerp(1, td / bd, Math.pow(t, 0.85));
        x *= sx;
        z *= sz;
        // Subtle cylindrical finger dish on top surface
        if (t > 0.95) {
          const nx = x / (tw / 2);
          y -= (1 - Math.min(1, nx * nx)) * 0.028;
          z -= 0.02; // slight backward slant
        }
        pos.setXYZ(i, x, y, z);
      }
      geo.computeVertexNormals();
      geoCache.set(key, geo);
      return geo;
    }

    function createKeyLabelTexture(label, sublabel, palette, aspect = 1) {
      const c = document.createElement('canvas');
      c.height = 192;
      c.width = Math.round(192 * Math.max(1, aspect));
      const g = c.getContext('2d');
      g.clearRect(0, 0, c.width, c.height);

      g.fillStyle = palette.fg;
      const isCentered = label.length > 3 || aspect > 1.35;
      g.font = (label.length > 4 ? '700 30px ' : '700 42px ') + 'Inter, system-ui, sans-serif';
      g.textAlign = isCentered ? 'center' : 'left';
      g.textBaseline = 'middle';

      if (isCentered) {
        g.fillText(label, c.width / 2, sublabel ? 80 : 98);
      } else {
        g.fillText(label, 28, 72);
      }

      if (sublabel) {
        g.fillStyle = palette.sub || palette.fg;
        g.font = '500 20px "JetBrains Mono", monospace';
        g.textAlign = isCentered ? 'center' : 'left';
        g.fillText(sublabel, isCentered ? c.width / 2 : 28, isCentered ? 132 : 140);
      }

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 4;
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    // --- Color Palettes (matches Portfolio ZXC + Jaypi dark/gold) ---
    const PALETTES = {
      dark:   { bg: 0x262930, fg: '#d4d7de', sub: '#8b909a', rough: 0.55 },
      mod:    { bg: 0x1c1e24, fg: '#9ca0aa', sub: '#c9a227', rough: 0.6 },
      cream:  { bg: 0xd8c394, fg: '#16171b', sub: '#6b5310', rough: 0.44 },
      gold:   { bg: 0xc9a227, fg: '#111215', sub: '#2c2204', rough: 0.38 },
      esc:    { bg: 0xd65a38, fg: '#ffffff', sub: '#ffe2d6', rough: 0.42 }
    };

    // --- 5-Row Layout (every row sums to exact 13.00U) ---
    const ROWS = [
      [
        { label: 'ESC', sub: 'VIEW', u: 1.0, style: 'esc', action: { type: 'preset', index: 0 }, code: 'Escape' },
        { label: '1!', sub: 'DEV', u: 1.5, artisan: 'dev', action: { type: 'preset', index: 1 }, code: 'Digit1' },
        { label: '2@', sub: 'GEAR', u: 1.5, artisan: 'clock', action: { type: 'preset', index: 2 }, code: 'Digit2' },
        { label: '3#', sub: 'EDIT', u: 1.5, artisan: 'edit', action: { type: 'preset', index: 3 }, code: 'Digit3' },
        { label: 'PY', sub: '04', u: 1.0, style: 'dark', action: { type: 'scroll', target: '#skills', msg: 'Python · Main Language' } },
        { label: 'PHP', sub: '05', u: 1.0, style: 'dark', action: { type: 'scroll', target: '#skills', msg: 'PHP · Web Backend' } },
        { label: 'JS', sub: '06', u: 1.0, style: 'dark', action: { type: 'scroll', target: '#skills', msg: 'JavaScript & WebGL' } },
        { label: 'C++', sub: '07', u: 1.0, style: 'dark', action: { type: 'scroll', target: '#skills', msg: 'C++ · Fundamentals' } },
        { label: 'SQL', sub: '08', u: 1.0, style: 'dark', action: { type: 'scroll', target: '#skills', msg: 'MySQL · Databases' } },
        { label: 'GIT', sub: '09', u: 1.0, style: 'dark', action: { type: 'link', url: 'https://github.com/Jaypicntrlio', msg: 'Opening GitHub…' } },
        { label: 'RESET', sub: '↺', u: 1.5, style: 'mod', action: { type: 'preset', index: 0 }, code: 'Backspace' }
      ],
      [
        { label: 'TAB', sub: '⇥', u: 1.5, style: 'mod', action: { type: 'nextPreset' } },
        { label: 'Q', u: 1.0, style: 'dark', code: 'KeyQ' },
        { label: 'W', u: 1.0, style: 'dark', code: 'KeyW' },
        { label: 'PROJECTS', sub: 'JUMP →', u: 2.25, style: 'cream', action: { type: 'scroll', target: '#projects', msg: 'Jumping to Projects' }, code: 'KeyP' },
        { label: 'T', u: 1.0, style: 'dark', code: 'KeyT' },
        { label: 'Y', u: 1.0, style: 'dark', code: 'KeyY' },
        { label: 'SKILLS', sub: 'STACK →', u: 2.0, style: 'cream', action: { type: 'scroll', target: '#skills', msg: 'Jumping to Skills' }, code: 'KeyS' },
        { label: 'O', u: 1.0, style: 'dark', code: 'KeyO' },
        { label: 'I', u: 1.0, style: 'dark', code: 'KeyI' },
        { label: 'GH', sub: '↗', u: 1.25, style: 'mod', action: { type: 'link', url: 'https://github.com/Jaypicntrlio', msg: 'Opening GitHub…' } }
      ],
      [
        { label: 'CAPS', sub: 'NAV', u: 1.75, style: 'mod', action: { type: 'preset', index: 4 } },
        { label: 'A', u: 1.0, style: 'dark', code: 'KeyA' },
        { label: 'ABOUT ME', sub: '01 / BIO', u: 2.25, style: 'gold', action: { type: 'scroll', target: '#about', msg: 'Jumping to About' } },
        { label: 'G', u: 1.0, style: 'dark', code: 'KeyG' },
        { label: 'H', u: 1.0, style: 'dark', code: 'KeyH' },
        { label: 'RESUME', sub: 'PDF ↗', u: 2.0, style: 'cream', action: { type: 'page', url: 'resume.html', msg: 'Opening Printable Resume…' }, code: 'KeyR' },
        { label: 'L', u: 1.0, style: 'dark', code: 'KeyL' },
        { label: ';', u: 1.0, style: 'dark' },
        { label: 'CONTACT', sub: 'HIRE ↵', u: 2.0, style: 'gold', action: { type: 'scroll', target: '#contact', msg: 'Jumping to Contact' }, code: 'Enter' }
      ],
      [
        { label: 'SHIFT', sub: '⇧', u: 2.0, style: 'mod' },
        { label: 'Z', u: 1.0, style: 'dark', code: 'KeyZ' },
        { label: 'EDUCATION', sub: 'BSIT →', u: 2.25, style: 'cream', action: { type: 'scroll', target: '#education', msg: 'Jumping to Education' } },
        { label: 'B', u: 1.0, style: 'dark', code: 'KeyB' },
        { label: 'EXPERIENCE', sub: 'EDIT →', u: 2.25, style: 'cream', action: { type: 'scroll', target: '#experience', msg: 'Jumping to Experience' } },
        { label: 'M', u: 1.0, style: 'dark', code: 'KeyM' },
        { label: 'EMAIL ME', sub: 'COPY ✉', u: 2.5, style: 'mod', action: { type: 'copyEmail', msg: 'Email copied to clipboard!' } },
        { label: '▲', u: 1.0, style: 'mod', action: { type: 'preset', index: 0 }, code: 'ArrowUp' }
      ],
      [
        { label: 'BSU', u: 1.25, style: 'mod' },
        { label: 'JP', u: 1.25, style: 'gold', action: { type: 'preset', index: 0 } },
        { label: 'ALT', u: 1.25, style: 'mod' },
        { label: 'ASK AI ASSISTANT', sub: 'GEMINI · CLICK TO CHAT', u: 5.25, style: 'dark', action: { type: 'chat', msg: 'Opening AI Assistant…' }, code: 'Space' },
        { label: 'SFX', u: 1.0, style: 'mod', action: { type: 'toggleSound' } },
        { label: '◀', u: 1.0, style: 'mod', action: { type: 'prevPreset' }, code: 'ArrowLeft' },
        { label: '▼', u: 1.0, style: 'mod', action: { type: 'preset', index: 4 }, code: 'ArrowDown' },
        { label: '▶', u: 1.0, style: 'mod', action: { type: 'nextPreset' }, code: 'ArrowRight' }
      ]
    ];

    // --- Miniature 3D Diorama Builders (inside transparent artisan keys!) ---
    const animatedParts = { gears: [], playhead: null, screenGlow: null };

    function buildDevDiorama(group) {
      // Warm miniature wood desk
      const desk = new THREE.Mesh(
        new THREE.BoxGeometry(1.05, 0.06, 0.56),
        new THREE.MeshStandardMaterial({ color: 0x8b5e34, roughness: 0.6 })
      );
      desk.position.set(0, 0.05, -0.02);
      group.add(desk);

      // Dual glowing monitors
      const monMat = new THREE.MeshStandardMaterial({
        color: 0x111827,
        emissive: 0xc9a227,
        emissiveIntensity: 0.75,
        roughness: 0.25
      });
      const mon1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.03), monMat);
      mon1.position.set(-0.22, 0.24, -0.16);
      mon1.rotation.y = 0.18;
      group.add(mon1);

      const mon2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.26, 0.03),
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.65,
          roughness: 0.25
        })
      );
      mon2.position.set(0.22, 0.24, -0.16);
      mon2.rotation.y = -0.18;
      group.add(mon2);
      animatedParts.screenGlow = mon1.material;

      // Tiny mechanical keyboard on the mini desk
      const miniKb = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.025, 0.14),
        new THREE.MeshStandardMaterial({ color: 0xe5d3a8, roughness: 0.5 })
      );
      miniKb.position.set(0, 0.095, 0.08);
      group.add(miniKb);

      // Warm amber desk lamp
      const lampShade = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.12, 12),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.9 })
      );
      lampShade.position.set(-0.42, 0.34, 0.08);
      group.add(lampShade);

      const miniLight = new THREE.PointLight(0xffb74d, 0.55, 2.2);
      miniLight.position.set(0, 0.35, 0.05);
      group.add(miniLight);
    }

    function buildClockworkDiorama(group) {
      // Brass watch baseplate (direct nod to Portfolio ZXC key 2@)
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.48, 0.5, 0.06, 28),
        new THREE.MeshStandardMaterial({ color: 0x7c5c16, roughness: 0.38, metalness: 0.85 })
      );
      base.position.y = 0.04;
      group.add(base);

      function makeGear(radius, teeth, color, y, speed) {
        const gear = new THREE.Group();
        gear.position.y = y;
        const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.9 });
        const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.035, 10, 28), mat);
        ring.rotation.x = Math.PI / 2;
        gear.add(ring);

        const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.26, radius * 0.26, 0.05, 16), mat);
        gear.add(hub);

        for (let i = 0; i < 4; i++) {
          const spoke = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.9, 0.025, 0.03), mat);
          spoke.rotation.y = (i * Math.PI) / 4;
          gear.add(spoke);
        }
        for (let i = 0; i < teeth; i++) {
          const a = (i / teeth) * Math.PI * 2;
          const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 0.06), mat);
          tooth.position.set(Math.cos(a) * (radius + 0.03), 0, Math.sin(a) * (radius + 0.03));
          tooth.rotation.y = -a;
          gear.add(tooth);
        }
        animatedParts.gears.push({ mesh: gear, speed });
        return gear;
      }

      const g1 = makeGear(0.24, 12, 0xeab308, 0.14, 0.9);
      g1.position.set(-0.12, 0.14, -0.05);
      group.add(g1);

      const g2 = makeGear(0.16, 9, 0xfbbf24, 0.21, -1.35);
      g2.position.set(0.18, 0.21, 0.08);
      group.add(g2);

      const g3 = makeGear(0.12, 8, 0xe2e8f0, 0.27, 1.8);
      g3.position.set(-0.08, 0.27, 0.16);
      group.add(g3);
    }

    function buildEditDiorama(group) {
      // Video editing NLE timeline board (nod to Jaypi's CapCut editing)
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(1.08, 0.05, 0.62),
        new THREE.MeshStandardMaterial({ color: 0x141720, roughness: 0.5 })
      );
      board.position.y = 0.04;
      group.add(board);

      // Colored timeline clip blocks across 3 tracks
      const clips = [
        { x: -0.3, z: -0.14, w: 0.34, c: 0xc9a227 },
        { x: 0.16, z: -0.14, w: 0.42, c: 0x38bdf8 },
        { x: -0.18, z: 0.02, w: 0.52, c: 0x4ade80 },
        { x: 0.28, z: 0.02, w: 0.24, c: 0xf97316 },
        { x: -0.05, z: 0.18, w: 0.72, c: 0xa78bfa }
      ];
      clips.forEach((cl) => {
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(cl.w, 0.055, 0.1),
          new THREE.MeshStandardMaterial({
            color: cl.c,
            emissive: cl.c,
            emissiveIntensity: 0.45,
            roughness: 0.3
          })
        );
        m.position.set(cl.x, 0.1, cl.z);
        group.add(m);
      });

      // Sweeping glowing playhead needle
      const playhead = new THREE.Mesh(
        new THREE.BoxGeometry(0.025, 0.24, 0.56),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd54f, emissiveIntensity: 1.0 })
      );
      playhead.position.set(0, 0.16, 0.02);
      group.add(playhead);
      animatedParts.playhead = playhead;
    }

    // --- Assemble All Keycaps ---
    const interactiveMeshes = [];
    const keyObjects = [];
    const keyByCode = new Map();
    const artisanCenters = {};

    const startZ = -1.72;
    const rowSpacing = 1.0;

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.26,
      roughness: 0.08,
      metalness: 0.0,
      transmission: 0.72,
      ior: 1.45,
      depthWrite: false
    });

    ROWS.forEach((row, rIdx) => {
      let cursorU = -6.5; // 13.0U centered at x = 0
      const z = startZ + rIdx * rowSpacing;

      row.forEach((def) => {
        const cx = cursorU + def.u / 2;
        cursorU += def.u;

        const keyGroup = new THREE.Group();
        keyGroup.position.set(cx, 0.25, z);
        world.add(keyGroup);

        let hitMesh;
        if (def.artisan) {
          // Base housing rim
          const rim = new THREE.Mesh(
            new THREE.BoxGeometry(def.u * 0.92, 0.08, 0.92),
            new THREE.MeshStandardMaterial({ color: 0x2a2315, roughness: 0.4, metalness: 0.7 })
          );
          rim.position.y = 0.02;
          keyGroup.add(rim);

          const diorama = new THREE.Group();
          diorama.position.y = 0.04;
          if (def.artisan === 'dev') buildDevDiorama(diorama);
          if (def.artisan === 'clock') buildClockworkDiorama(diorama);
          if (def.artisan === 'edit') buildEditDiorama(diorama);
          keyGroup.add(diorama);

          // Clear sculpted artisan dome over the miniature scene
          const dome = new THREE.Mesh(getKeycapGeometry(def.u, 0.52), glassMat);
          dome.position.y = 0.26;
          keyGroup.add(dome);
          hitMesh = dome;

          artisanCenters[def.artisan] = new THREE.Vector3(cx, 0.45, z);
        } else {
          const pal = PALETTES[def.style || 'dark'];
          const capMat = new THREE.MeshStandardMaterial({
            color: pal.bg,
            roughness: pal.rough,
            metalness: 0.12
          });
          const cap = new THREE.Mesh(getKeycapGeometry(def.u, 0.44), capMat);
          cap.position.y = 0.22;
          cap.castShadow = true;
          cap.receiveShadow = true;
          keyGroup.add(cap);

          // Legend plane sitting flush on top dish (aspect-matched so wide keys stay crisp)
          const topW = def.u * 0.92 - 0.2;
          const topH = 0.7;
          const labelPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(topW, topH),
            new THREE.MeshBasicMaterial({
              map: createKeyLabelTexture(def.label, def.sub || '', pal, topW / topH),
              transparent: true,
              depthWrite: false
            })
          );
          labelPlane.rotation.x = -Math.PI / 2;
          labelPlane.position.set(0, 0.446, -0.01);
          keyGroup.add(labelPlane);

          hitMesh = cap;
        }

        const keyRecord = {
          def,
          group: keyGroup,
          mesh: hitMesh,
          baseY: 0.25,
          press: 0,
          targetPress: 0,
          hovered: false
        };
        hitMesh.userData.keyRecord = keyRecord;
        interactiveMeshes.push(hitMesh);
        keyObjects.push(keyRecord);
        if (def.code) keyByCode.set(def.code, keyRecord);
      });
    });

    // Also make the brass rotary knob clickable (cycles camera preset)
    const knobRecord = {
      def: { label: 'KNOB', action: { type: 'nextPreset', msg: 'Cycling camera view' } },
      group: knobMesh,
      mesh: knobMesh,
      baseY: 0.38,
      press: 0,
      targetPress: 0,
      isKnob: true
    };
    knobMesh.userData.keyRecord = knobRecord;
    interactiveMeshes.push(knobMesh);

    // --- Macro Camera Presets (Portfolio ZXC Guided Tour) ---
    const devPos = artisanCenters.dev || new THREE.Vector3(-4.75, 0.45, -1.72);
    const clkPos = artisanCenters.clock || new THREE.Vector3(-3.25, 0.45, -1.72);
    const edtPos = artisanCenters.edit || new THREE.Vector3(-1.75, 0.45, -1.72);

    const PRESETS = [
      {
        name: 'Studio Overview',
        pos: new THREE.Vector3(0, 11.4, 8.7),
        look: new THREE.Vector3(0, 0.1, 0.0)
      },
      {
        name: 'Key 1! · Mini Dev Workstation',
        pos: new THREE.Vector3(devPos.x + 0.35, 2.55, devPos.z + 2.35),
        look: devPos.clone()
      },
      {
        name: 'Key 2@ · Brass Clockwork Diorama',
        pos: new THREE.Vector3(clkPos.x - 0.25, 2.4, clkPos.z + 2.2),
        look: clkPos.clone()
      },
      {
        name: 'Key 3# · Video Editing Suite',
        pos: new THREE.Vector3(edtPos.x + 0.3, 2.45, edtPos.z + 2.25),
        look: edtPos.clone()
      },
      {
        name: 'Navigation Keys Close-Up',
        pos: new THREE.Vector3(-0.6, 5.2, 4.9),
        look: new THREE.Vector3(-0.4, 0.3, 0.45)
      }
    ];

    let currentPreset = 0;
    const camPos = PRESETS[0].pos.clone();
    const camLook = PRESETS[0].look.clone();
    const targetCamPos = PRESETS[0].pos.clone();
    const targetCamLook = PRESETS[0].look.clone();

    function syncPresetUI() {
      if (viewNumEl) viewNumEl.textContent = `0${currentPreset + 1} / 0${PRESETS.length}`;
      if (viewNameEl) viewNameEl.textContent = PRESETS[currentPreset].name;
      if (pillsWrap) {
        pillsWrap.querySelectorAll('.kb-pill').forEach((btn, idx) => {
          const active = idx === currentPreset;
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
      }
    }

    function setPreset(index) {
      currentPreset = (index + PRESETS.length) % PRESETS.length;
      targetCamPos.copy(PRESETS[currentPreset].pos);
      targetCamLook.copy(PRESETS[currentPreset].look);
      dragOffset.set(0, 0);
      syncPresetUI();
    }

    if (prevBtn) prevBtn.addEventListener('click', () => { playThock(0.95); setPreset(currentPreset - 1); });
    if (nextBtn) nextBtn.addEventListener('click', () => { playThock(1.08); setPreset(currentPreset + 1); });
    if (resetBtn) resetBtn.addEventListener('click', () => { playThock(1.0); setPreset(0); });
    if (pillsWrap) {
      pillsWrap.addEventListener('click', (e) => {
        const btn = e.target.closest('.kb-pill');
        if (!btn) return;
        const idx = Number(btn.dataset.preset);
        if (!Number.isNaN(idx)) {
          playThock(1.05);
          setPreset(idx);
        }
      });
    }
    syncPresetUI();

    // --- Toast Feedback inside 3D Stage ---
    let toastTimer = null;
    function showActionToast(msg) {
      if (!toastEl || !msg) return;
      toastEl.textContent = msg;
      toastEl.classList.add('is-visible');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 1900);
    }

    // --- Execute Keycap Action ---
    function triggerKey(record) {
      if (!record) return;
      record.press = 1;
      playThock(record.isKnob ? 1.25 : 0.92 + Math.random() * 0.16);

      if (record.isKnob) {
        knobMesh.rotation.y += Math.PI / 3;
      }

      const act = record.def.action;
      if (!act) return;

      if (act.msg) showActionToast(act.msg);

      if (act.type === 'preset') {
        setPreset(act.index);
      } else if (act.type === 'nextPreset') {
        setPreset(currentPreset + 1);
      } else if (act.type === 'prevPreset') {
        setPreset(currentPreset - 1);
      } else if (act.type === 'toggleSound' && soundBtn) {
        soundBtn.click();
      } else if (act.type === 'scroll') {
        const el = document.querySelector(act.target);
        if (el) {
          setTimeout(() => {
            el.scrollIntoView({ behavior: reduceMotionQuery.matches ? 'auto' : 'smooth' });
          }, 160);
        }
      } else if (act.type === 'page') {
        setTimeout(() => { window.location.href = act.url; }, 220);
      } else if (act.type === 'link') {
        window.open(act.url, '_blank', 'noopener,noreferrer');
      } else if (act.type === 'chat') {
        const chatBtn = document.getElementById('chatOpen');
        const chatPanel = document.getElementById('chatPanel');
        if (chatBtn && chatPanel && chatPanel.hidden) chatBtn.click();
        else if (chatBtn) chatBtn.focus();
      } else if (act.type === 'copyEmail') {
        const copyBtn = document.getElementById('copyEmail');
        if (copyBtn) copyBtn.click();
      }
    }

    // --- Pointer Raycasting, Hover Glow & Drag Orbit ---
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(0, 0);
    const parallax = new THREE.Vector2(0, 0);
    const dragOffset = new THREE.Vector2(0, 0);

    let hoveredRecord = null;
    let isDragging = false;
    let dragMoved = false;
    let downX = 0;
    let downY = 0;

    function updatePointerFromEvent(e) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      parallax.x = pointer.x;
      parallax.y = pointer.y;
    }

    renderer.domElement.addEventListener('pointerdown', (e) => {
      isDragging = true;
      dragMoved = false;
      downX = e.clientX;
      downY = e.clientY;
      updatePointerFromEvent(e);
    });

    window.addEventListener('pointerup', () => {
      isDragging = false;
    });

    renderer.domElement.addEventListener('pointermove', (e) => {
      updatePointerFromEvent(e);

      if (isDragging) {
        const dx = e.clientX - downX;
        const dy = e.clientY - downY;
        if (Math.hypot(dx, dy) > 6) dragMoved = true;
        dragOffset.x = THREE.MathUtils.clamp(dragOffset.x - e.movementX * 0.012, -2.4, 2.4);
        dragOffset.y = THREE.MathUtils.clamp(dragOffset.y + e.movementY * 0.012, -1.2, 2.2);
      }

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      const nextHover = hits.length ? hits[0].object.userData.keyRecord : null;

      if (hoveredRecord !== nextHover) {
        if (hoveredRecord) hoveredRecord.hovered = false;
        hoveredRecord = nextHover;
        if (hoveredRecord) hoveredRecord.hovered = true;
        renderer.domElement.style.cursor = hoveredRecord
          ? (hoveredRecord.def.action ? 'pointer' : 'grab')
          : (isDragging ? 'grabbing' : 'grab');
      }
    });

    renderer.domElement.addEventListener('pointerleave', () => {
      parallax.set(0, 0);
      if (hoveredRecord) {
        hoveredRecord.hovered = false;
        hoveredRecord = null;
      }
    });

    renderer.domElement.addEventListener('click', (e) => {
      if (dragMoved) return;
      updatePointerFromEvent(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length) {
        triggerKey(hits[0].object.userData.keyRecord);
      }
    });

    // Physical keyboard support when stage is visible & user isn't typing in a form/chat
    window.addEventListener('keydown', (e) => {
      if (!isVisible) return;
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.metaKey || e.ctrlKey || e.altKey) return;
      // Only intercept Space/Arrows if focus is inside the 3D deck
      if ((e.code === 'Space' || e.code.startsWith('Arrow')) && !stage.contains(document.activeElement)) return;

      const rec = keyByCode.get(e.code);
      if (rec) {
        if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
        triggerKey(rec);
      }
    });

    // --- Theme Sync (Dark vs Warm-Paper Light Theme) ---
    function syncTheme() {
      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      ambientLight.intensity = isLight ? 1.15 : 0.72;
      keyLight.intensity = isLight ? 2.4 : 2.2;
      matMesh.material.color.setHex(isLight ? 0xe8e2d5 : 0xffffff);
    }
    syncTheme();
    new MutationObserver(syncTheme).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme']
    });

    // --- Responsive Sizing ---
    function resize() {
      const w = canvasWrap.clientWidth;
      const h = canvasWrap.clientHeight;
      if (w <= 0 || h <= 0) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Widen FOV slightly on narrow portrait phone screens so the full 13U board fits
      camera.fov = w < 560 ? 48 : w < 820 ? 41 : 36;
      camera.updateProjectionMatrix();
    }
    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvasWrap);
    window.addEventListener('resize', resize);

    // --- Visibility-Gated Render Loop ---
    let isVisible = true;
    let rafId = null;
    const clock = new THREE.Clock();

    function animate() {
      if (!isVisible || document.hidden) {
        rafId = null;
        return;
      }
      rafId = requestAnimationFrame(animate);

      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const motionOk = !reduceMotionQuery.matches;

      // Smooth damped camera transition + drag orbit
      const damp = motionOk ? (1 - Math.exp(-5.5 * dt)) : 1;
      const desiredPos = targetCamPos.clone();
      desiredPos.x += dragOffset.x;
      desiredPos.y += dragOffset.y;

      camPos.lerp(desiredPos, damp);
      camLook.lerp(targetCamLook, damp);
      camera.position.copy(camPos);
      camera.lookAt(camLook);

      // Gentle mouse parallax tilt on the board
      const targetRotY = motionOk ? parallax.x * 0.055 : 0;
      const targetRotX = motionOk ? -parallax.y * 0.035 : 0;
      world.rotation.y = THREE.MathUtils.lerp(world.rotation.y, targetRotY, damp);
      world.rotation.x = THREE.MathUtils.lerp(world.rotation.x, targetRotX, damp);

      // Animate keycap depress springs & hover lift
      for (let i = 0; i < keyObjects.length; i++) {
        const k = keyObjects[i];
        k.press = THREE.MathUtils.lerp(k.press, 0, 1 - Math.exp(-16 * dt));
        const hoverOffset = k.hovered ? 0.025 : 0;
        const pressOffset = -k.press * 0.13;
        k.group.position.y = k.baseY + hoverOffset + pressOffset;

        if (k.hovered && k.def.action) {
          underglowLight.position.x = THREE.MathUtils.lerp(underglowLight.position.x, k.group.position.x, 0.25);
          underglowLight.position.z = THREE.MathUtils.lerp(underglowLight.position.z, k.group.position.z, 0.25);
        }
      }

      // Animate miniature dioramas inside the 3 transparent artisan keycaps
      if (motionOk) {
        for (let i = 0; i < animatedParts.gears.length; i++) {
          const g = animatedParts.gears[i];
          g.mesh.rotation.y += g.speed * dt;
        }
        if (animatedParts.playhead) {
          animatedParts.playhead.position.x = Math.sin(elapsed * 1.6) * 0.42;
        }
        if (animatedParts.screenGlow) {
          animatedParts.screenGlow.emissiveIntensity = 0.65 + Math.sin(elapsed * 2.4) * 0.2;
        }
      }

      renderer.render(scene, camera);
    }

    function updateLoopState() {
      if (isVisible && !document.hidden && !rafId) {
        clock.getDelta();
        rafId = requestAnimationFrame(animate);
      }
    }

    document.addEventListener('visibilitychange', updateLoopState);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        isVisible = entries[0].isIntersecting;
        updateLoopState();
      }, { threshold: 0.05 }).observe(stage);
    }
    updateLoopState();
  }
})();
