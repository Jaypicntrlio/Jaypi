// =============================================================
// 3D VOLUMETRIC POINT-CLOUD PORTRAIT — HALF-BODY FRAMING (WebGL)
// Inspired by Oleg Vishnevsky's volumetric LiDAR scan portrait.
// Samples the full half-body (cap, head, shoulders, and jacket torso)
// from me.jpg at 1:1 proportions (~38,000 micro-particles), isolates
// the silhouette from background wall/chairs with feathery LiDAR edge
// dissolve, extrudes 3D volumetric relief, and runs cursor swirl physics.
// =============================================================

(function initPointCloudPortrait() {
  var frame = document.getElementById('portrait');
  if (!frame) return;

  var canvas = frame.querySelector('.portrait-ascii');
  var photo = frame.querySelector('.portrait-photo');
  if (!canvas || !photo) return;

  var gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: false
  }) || canvas.getContext('experimental-webgl');

  if (!gl) {
    frame.classList.add('is-revealed');
    return;
  }

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  var VS_SRC = [
    'attribute vec3 aPos;',
    'attribute vec3 aColor;',
    'attribute float aSize;',
    'attribute float aAlpha;',
    'uniform float uAspect;',
    'uniform float uDpr;',
    'uniform float uScale;',
    'uniform vec2 uRot;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main() {',
    '  float cy = cos(uRot.y), sy = sin(uRot.y);',
    '  float cx = cos(uRot.x), sx = sin(uRot.x);',
    '  vec3 p = aPos;',
    '  vec3 py = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);',
    '  vec3 pxy = vec3(py.x, py.y * cx - py.z * sx, py.y * sx + py.z * cx);',
    '  float camDist = 2.5;',
    '  float zDist = max(0.5, camDist - pxy.z);',
    '  float persp = camDist / zDist;',
    '  vec2 proj = pxy.xy * persp;',
    '  proj.x /= uAspect;',
    '  gl_Position = vec4(proj, pxy.z * 0.25, 1.0);',
    '  gl_PointSize = aSize * uDpr * uScale * persp;',
    '  vColor = aColor;',
    '  vAlpha = aAlpha;',
    '}'
  ].join('\n');

  var FS_SRC = [
    'precision mediump float;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main() {',
    '  vec2 d = gl_PointCoord - vec2(0.5);',
    '  float r2 = dot(d, d);',
    '  if (r2 > 0.25) discard;',
    '  float soft = 1.0 - smoothstep(0.03, 0.25, r2);',
    '  gl_FragColor = vec4(vColor, vAlpha * soft);',
    '}'
  ].join('\n');

  function compileShader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      gl.deleteShader(s);
      return null;
    }
    return s;
  }

  var vs = compileShader(gl.VERTEX_SHADER, VS_SRC);
  var fs = compileShader(gl.FRAGMENT_SHADER, FS_SRC);
  if (!vs || !fs) {
    frame.classList.add('is-revealed');
    return;
  }

  var prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    frame.classList.add('is-revealed');
    return;
  }

  gl.useProgram(prog);

  var locPos = gl.getAttribLocation(prog, 'aPos');
  var locColor = gl.getAttribLocation(prog, 'aColor');
  var locSize = gl.getAttribLocation(prog, 'aSize');
  var locAlpha = gl.getAttribLocation(prog, 'aAlpha');

  var uAspect = gl.getUniformLocation(prog, 'uAspect');
  var uDpr = gl.getUniformLocation(prog, 'uDpr');
  var uScale = gl.getUniformLocation(prog, 'uScale');
  var uRot = gl.getUniformLocation(prog, 'uRot');

  var posBuf = gl.createBuffer();
  var colBuf = gl.createBuffer();
  var sizeBuf = gl.createBuffer();
  var alphaBuf = gl.createBuffer();

  // Ultra-fine grid for crisp glasses, eyes, hair curls & shirt detail
  var GRID = 330;
  var count = 0;
  var homeX, homeY, homeZ;
  var posArray, velX, velY, velZ;
  var colArray, sizeArray, alphaArray, phaseArray;

  function hash2(x, y) {
    var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  function ellDist(x, y, cx, cy, rx, ry, angle) {
    var dx = x - cx;
    var dy = y - cy;
    if (angle) {
      var c = Math.cos(angle), s = Math.sin(angle);
      var nx = dx * c + dy * s;
      var ny = -dx * s + dy * c;
      dx = nx;
      dy = ny;
    }
    return Math.sqrt((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry));
  }

  // Evaluates silhouette mask & 3D relief directly in full-image normalized coords (fx, fy in 0..1)
  // Fitted to the 3:4 portrait (hair, glasses, face, neck, dark t-shirt & arms)
  function subjectMaskInSource(fx, fy, r, g, b, lum) {
    // Hair: fx=0.41..0.70, fy=0.30..0.41
    // Face + glasses: fx=0.40..0.69, fy=0.36..0.60
    // Neck: fx=0.47..0.64, fy=0.58..0.68
    // Shoulders & chest (t-shirt): fx=0.31..0.85, fy=0.58..0.90
    // Extended foreground right arm & left arm: fx=0.18..0.86, fy=0.72..0.99
    var dHair      = ellDist(fx, fy, 0.555, 0.355, 0.155, 0.068, -0.05);
    var dFace      = ellDist(fx, fy, 0.545, 0.480, 0.148, 0.125, -0.04);
    var dNeck      = ellDist(fx, fy, 0.555, 0.620, 0.110, 0.065, 0.0);
    var dShoulders = ellDist(fx, fy, 0.575, 0.740, 0.285, 0.175, 0.08);
    var dTorso     = ellDist(fx, fy, 0.525, 0.920, 0.355, 0.220, -0.06);

    var d = Math.min(dHair, dFace, dNeck, dShoulders, dTorso);

    var warmth = r - b;
    var maxC = Math.max(r, g, b);
    var minC = Math.min(r, g, b);
    var sat = maxC > 0 ? (maxC - minC) / maxC : 0;

    // Exclude the white plastic chair + blue water jug behind left side of head,
    // and the wooden railing / floor planks outside the arms & shoulders
    if (d > 0.72) {
      // White chair / blue jug behind left of head/shoulder
      if (fx < 0.44 && fy < 0.62 && (lum > 0.50 || b > r)) {
        d += 0.42;
      }
      // Bright warm wood floor on left/right of torso
      if ((fx < 0.28 || fx > 0.86) && fy > 0.55 && lum > 0.42) {
        d += 0.35;
      }
      // Dark wooden railing on the right behind head/shoulder
      if (fx > 0.70 && fy < 0.65 && lum < 0.24) {
        d += 0.35;
      }
    }

    if (d > 1.06) return null;

    var mask = d <= 0.80 ? 1.0 : Math.max(0, 1.0 - (d - 0.80) / 0.26);

    var faceDome  = Math.max(0, 1.0 - dFace * dFace) * 0.25;
    var hairDome  = Math.max(0, 1.0 - dHair * dHair) * 0.18;
    var chestDome = Math.max(0, 1.0 - Math.min(dShoulders, dTorso) * 0.85) * 0.18;
    var zBase = Math.max(faceDome, hairDome, chestDome) - 0.10;

    // Subtle nose & glasses bridge 3D forward relief
    var dNose = ellDist(fx, fy, 0.530, 0.475, 0.065, 0.050, 0);
    if (dNose < 1.0) zBase += (1.0 - dNose * dNose) * 0.065;

    return {
      mask: mask,
      zBase: zBase,
      isCap: dHair < 1.02 && fy < 0.405,
      isFace: dFace < 0.98 && fy >= 0.37 && fy <= 0.60,
      isJacket: fy > 0.61
    };
  }

  function buildParticlesFromImage(img) {
    var imgW = img.naturalWidth || GRID;
    var imgH = img.naturalHeight || GRID;

    // Exact 1:1 square crop matching CSS `object-fit: cover; object-position: center 96%`
    // (for 3:4 photo, boxS = imgW = 0.75*imgH, boxY = 0.96 * 0.25 * imgH = 0.24 * imgH)
    var boxS = imgW;
    var boxX = 0;
    var boxY = imgH * 0.24;

    // Draw the full source image onto a temporary canvas so we can sample exact (fx, fy)
    var srcW = Math.min(420, imgW);
    var srcH = Math.round(srcW * (imgH / imgW));
    var off = document.createElement('canvas');
    off.width = srcW;
    off.height = srcH;
    var ctx = off.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, srcW, srcH);

    var pixels;
    try {
      pixels = ctx.getImageData(0, 0, srcW, srcH).data;
    } catch (e) {
      return false;
    }

    var lumBuf = new Float32Array(srcW * srcH);
    for (var i = 0; i < srcW * srcH; i++) {
      var p4 = i * 4;
      lumBuf[i] = (0.299 * pixels[p4] + 0.587 * pixels[p4 + 1] + 0.114 * pixels[p4 + 2]) / 255;
    }

    // Calibrate exposure specifically on the FACE oval so skin tones stay luminous & natural
    var faceSamples = [];
    for (var sr = Math.floor(srcH * 0.38); sr < Math.floor(srcH * 0.57); sr += 2) {
      for (var sc = Math.floor(srcW * 0.42); sc < Math.floor(srcW * 0.66); sc += 2) {
        faceSamples.push(lumBuf[sr * srcW + sc]);
      }
    }
    faceSamples.sort(function (a, b) { return a - b; });
    var loLum = faceSamples.length ? faceSamples[Math.floor(faceSamples.length * 0.03)] * 0.65 : 0.10;
    var hiLum = faceSamples.length ? faceSamples[Math.floor(faceSamples.length * 0.96)] * 1.06 : 0.68;
    var lumSpan = Math.max(0.18, hiLum - loLum);

    var tempPos = [];
    var tempCol = [];
    var tempSize = [];
    var tempAlpha = [];
    var tempPhase = [];

    for (var row = 0; row < GRID; row++) {
      var v = row / (GRID - 1);
      var pyImg = boxY + v * boxS;
      var fy = pyImg / imgH;
      if (fy < 0.01 || fy > 0.992) continue;

      var syIdx = Math.min(srcH - 3, Math.max(2, Math.round(fy * (srcH - 1))));

      for (var col = 0; col < GRID; col++) {
        var u = col / (GRID - 1);
        var pxImg = boxX + u * boxS;
        var fx = pxImg / imgW;
        if (fx < 0.01 || fx > 0.99) continue;

        var sxIdx = Math.min(srcW - 3, Math.max(2, Math.round(fx * (srcW - 1))));
        var idx = syIdx * srcW + sxIdx;
        var p = idx * 4;
        var r = pixels[p] / 255;
        var g = pixels[p + 1] / 255;
        var b = pixels[p + 2] / 255;
        var lum = lumBuf[idx];

        var info = subjectMaskInSource(fx, fy, r, g, b, lum);
        if (!info) continue;

        var rnd1 = hash2(col, row);
        var rnd2 = hash2(row + 37, col + 91);
        var rnd3 = hash2(col * 3, row * 7);

        // Feathery outer LiDAR mist + subtle bottom vignette dissolve at waist
        var bottomFade = fy > 0.93 ? Math.max(0.15, 1.0 - (fy - 0.93) / 0.075) : 1.0;
        var effMask = info.mask * bottomFade;
        if (effMask < 0.99 && rnd1 > Math.pow(effMask, 1.25)) continue;

        // 5x5 unsharp detail filter + Sobel edge detection for eyes, glasses, hair & shirt folds
        var blur = (
          lumBuf[idx - srcW * 2] +
          lumBuf[idx - srcW - 1] + lumBuf[idx - srcW] + lumBuf[idx - srcW + 1] +
          lumBuf[idx - 2] + lumBuf[idx - 1] + lumBuf[idx] + lumBuf[idx + 1] + lumBuf[idx + 2] +
          lumBuf[idx + srcW - 1] + lumBuf[idx + srcW] + lumBuf[idx + srcW + 1] +
          lumBuf[idx + srcW * 2]
        ) / 13;

        var gx = lumBuf[idx + 1] - lumBuf[idx - 1];
        var gy = lumBuf[idx + srcW] - lumBuf[idx - srcW];
        var grad = Math.min(1, Math.sqrt(gx * gx + gy * gy) * 4.8);

        var normLum = Math.max(0, Math.min(1, (lum - loLum) / lumSpan));
        var detail = (lum - blur) / lumSpan;

        var lifted = Math.pow(normLum, 0.74);
        var tone = Math.max(0, Math.min(1, lifted + detail * 1.95 + grad * 0.16));

        // Keep dark t-shirt collar, folds, and chest print clearly readable
        if (info.isJacket) {
          tone = Math.max(0.11, tone * 0.86 + Math.max(0, detail * 1.35) + grad * 0.18);
        }

        // Bring out hair curls & crown outline against the dark background
        if (info.isCap) {
          var hairRim = 0.20 + Math.max(0, (0.39 - fy) * 0.9);
          tone = Math.max(tone * 0.95, hairRim + detail * 1.85 + grad * 0.24);
        }
        tone = Math.max(0.05, Math.min(1, tone));

        // Map (u, v) 1:1 to WebGL clip volume (-1..+1) so it aligns pixel-for-pixel with .portrait-photo
        var edgeScatter = Math.pow(1.0 - effMask, 1.35) * 0.10;
        var jitter = 0.0036 + edgeScatter;
        var x = (u - 0.5) * 2.0 + (rnd2 - 0.5) * jitter * 2.0;
        var y = (0.5 - v) * 2.0 + (rnd3 - 0.5) * jitter * 2.0;

        var z = info.zBase + tone * 0.10 + (rnd1 - 0.5) * (0.022 + edgeScatter * 1.4);

        // Volumetric LiDAR Palette (slate shadows -> champagne-ivory midtones -> luminous highlights)
        var cr, cg, cb;
        if (tone < 0.35) {
          var t1 = tone / 0.35;
          cr = 0.14 + t1 * 0.38;
          cg = 0.20 + t1 * 0.40;
          cb = 0.26 + t1 * 0.36;
        } else {
          var t2 = (tone - 0.35) / 0.65;
          cr = 0.52 + t2 * 0.46;
          cg = 0.60 + t2 * 0.36;
          cb = 0.62 + t2 * 0.30;
        }
        cr = cr * 0.80 + r * 0.20;
        cg = cg * 0.80 + g * 0.20;
        cb = cb * 0.80 + b * 0.20;
        if (rnd3 > 0.86 && tone > 0.4) {
          cr = Math.min(1, cr * 1.10);
          cb *= 0.78;
        }

        var ptSize = 0.95 + tone * 1.05 + (rnd1 > 0.97 ? 0.55 : 0.0);
        var alpha = (0.32 + tone * 0.66) * Math.min(1, effMask * 1.25);

        tempPos.push(x, y, z);
        tempCol.push(cr, cg, cb);
        tempSize.push(ptSize);
        tempAlpha.push(alpha);
        tempPhase.push(rnd1 * Math.PI * 2);
      }
    }

    count = tempSize.length;
    homeX = new Float32Array(count);
    homeY = new Float32Array(count);
    homeZ = new Float32Array(count);
    posArray = new Float32Array(count * 3);
    velX = new Float32Array(count);
    velY = new Float32Array(count);
    velZ = new Float32Array(count);

    for (var k = 0; k < count; k++) {
      var k3 = k * 3;
      homeX[k] = tempPos[k3];
      homeY[k] = tempPos[k3 + 1];
      homeZ[k] = tempPos[k3 + 2];
      posArray[k3]     = homeX[k] + (Math.random() - 0.5) * 0.10;
      posArray[k3 + 1] = homeY[k] + (Math.random() - 0.5) * 0.10;
      posArray[k3 + 2] = homeZ[k] + (Math.random() - 0.5) * 0.15;
    }

    colArray = new Float32Array(tempCol);
    sizeArray = new Float32Array(tempSize);
    alphaArray = new Float32Array(tempAlpha);
    phaseArray = new Float32Array(tempPhase);

    gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
    gl.bufferData(gl.ARRAY_BUFFER, colArray, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, sizeBuf);
    gl.bufferData(gl.ARRAY_BUFFER, sizeArray, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, alphaBuf);
    gl.bufferData(gl.ARRAY_BUFFER, alphaArray, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, posArray, gl.DYNAMIC_DRAW);

    return true;
  }

  var dpr = 1;
  var aspect = 1;
  var sizeScale = 1;

  function resize() {
    var w = frame.clientWidth;
    var h = frame.clientHeight;
    if (w <= 0 || h <= 0) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    aspect = w / h;
    sizeScale = Math.max(0.80, Math.min(1.30, w / 410));
  }

  var pointerActive = false;
  var ptrX = 0, ptrY = 0;
  var prevPtrX = 0, prevPtrY = 0;
  var ptrVX = 0, ptrVY = 0;
  var targetRotX = 0, targetRotY = 0;
  var curRotX = 0, curRotY = 0;
  var revealed = false;
  var onScreen = true;
  var rafId = null;
  var startTime = performance.now();

  frame.addEventListener('pointermove', function (e) {
    if (revealed) return;
    var rect = frame.getBoundingClientRect();
    var nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    var ny = 1 - ((e.clientY - rect.top) / rect.height) * 2;
    if (pointerActive) {
      ptrVX = nx - prevPtrX;
      ptrVY = ny - prevPtrY;
    }
    prevPtrX = nx;
    prevPtrY = ny;
    ptrX = nx * aspect;
    ptrY = ny;
    pointerActive = true;

    targetRotY = nx * 0.24;
    targetRotX = -ny * 0.15;
  });

  frame.addEventListener('pointerleave', function () {
    pointerActive = false;
    targetRotX = 0;
    targetRotY = 0;
  });

  function shockwave(strength) {
    if (!count) return;
    for (var i = 0; i < count; i++) {
      var dx = homeX[i];
      var dy = homeY[i];
      var dist = Math.sqrt(dx * dx + dy * dy) + 0.06;
      velX[i] += (dx / dist) * strength * (0.5 + Math.random() * 0.7);
      velY[i] += (dy / dist) * strength * (0.5 + Math.random() * 0.7);
      velZ[i] += (Math.random() - 0.3) * strength * 1.4;
    }
  }

  function toggleReveal() {
    revealed = !revealed;
    frame.classList.toggle('is-revealed', revealed);
    frame.setAttribute('aria-pressed', revealed ? 'true' : 'false');
    if (!revealed) shockwave(0.05);
    updateLoop();
  }

  frame.addEventListener('click', toggleReveal);
  frame.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleReveal();
    }
  });

  function renderFrame(now) {
    if (!count) return;
    var t = (now - startTime) * 0.001;
    var motionOk = !reduceMotion.matches;

    var goalRotY = pointerActive ? targetRotY : (motionOk ? Math.sin(t * 0.75) * 0.11 : 0);
    var goalRotX = pointerActive ? targetRotX : (motionOk ? Math.cos(t * 0.55) * 0.05 : 0);
    curRotY += (goalRotY - curRotY) * 0.08;
    curRotX += (goalRotX - curRotX) * 0.08;

    ptrVX *= 0.85;
    ptrVY *= 0.85;

    if (motionOk) {
      var radius = 0.28;
      var radiusSq = radius * radius;
      var spring = 0.072;
      var damping = 0.83;

      for (var i = 0; i < count; i++) {
        var i3 = i * 3;
        var px = posArray[i3];
        var py = posArray[i3 + 1];
        var pz = posArray[i3 + 2];

        var ph = phaseArray[i];
        var hx = homeX[i] + Math.sin(t * 1.35 + ph) * 0.0025;
        var hy = homeY[i] + Math.cos(t * 1.15 + ph) * 0.0025;
        var hz = homeZ[i] + Math.sin(t * 1.65 + ph) * 0.0038;

        var vx = velX[i] + (hx - px) * spring;
        var vy = velY[i] + (hy - py) * spring;
        var vz = velZ[i] + (hz - pz) * spring;

        if (pointerActive) {
          var dx = px - ptrX;
          var dy = py - ptrY;
          var d2 = dx * dx + dy * dy;
          if (d2 < radiusSq && d2 > 0.00001) {
            var d = Math.sqrt(d2);
            var falloff = 1.0 - d / radius;
            var force = falloff * falloff * 0.026;
            var nx = dx / d;
            var ny = dy / d;
            vx += nx * force - ny * force * 0.55 + ptrVX * falloff * 0.18;
            vy += ny * force + nx * force * 0.55 + ptrVY * falloff * 0.18;
            vz += (falloff * 0.022) * (ph > 3.14 ? 1 : -0.7);
          }
        }

        vx *= damping;
        vy *= damping;
        vz *= damping;

        velX[i] = vx;
        velY[i] = vy;
        velZ[i] = vz;

        posArray[i3]     = px + vx;
        posArray[i3 + 1] = py + vy;
        posArray[i3 + 2] = pz + vz;
      }
    } else {
      for (var j = 0; j < count; j++) {
        var j3 = j * 3;
        posArray[j3] = homeX[j];
        posArray[j3 + 1] = homeY[j];
        posArray[j3 + 2] = homeZ[j];
      }
    }

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(prog);
    gl.uniform1f(uAspect, aspect);
    gl.uniform1f(uDpr, dpr);
    gl.uniform1f(uScale, sizeScale);
    gl.uniform2f(uRot, curRotX, curRotY);

    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, posArray);
    gl.enableVertexAttribArray(locPos);
    gl.vertexAttribPointer(locPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
    gl.enableVertexAttribArray(locColor);
    gl.vertexAttribPointer(locColor, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, sizeBuf);
    gl.enableVertexAttribArray(locSize);
    gl.vertexAttribPointer(locSize, 1, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, alphaBuf);
    gl.enableVertexAttribArray(locAlpha);
    gl.vertexAttribPointer(locAlpha, 1, gl.FLOAT, false, 0, 0);

    gl.drawArrays(gl.POINTS, 0, count);
  }

  function loop(now) {
    if (document.hidden || !onScreen || revealed) {
      rafId = null;
      return;
    }
    renderFrame(now);
    if (!reduceMotion.matches) {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = null;
    }
  }

  function updateLoop() {
    if (!count) return;
    if (!document.hidden && onScreen && !revealed) {
      if (reduceMotion.matches) {
        renderFrame(performance.now());
      } else if (!rafId) {
        rafId = requestAnimationFrame(loop);
      }
    }
  }

  var img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = function () {
    resize();
    if (buildParticlesFromImage(img)) {
      updateLoop();
    } else {
      frame.classList.add('is-revealed');
    }
  };
  img.onerror = function () {
    frame.classList.add('is-revealed');
  };
  img.src = photo.getAttribute('src');

  if (window.ResizeObserver) {
    new ResizeObserver(function () {
      resize();
      if (count) renderFrame(performance.now());
    }).observe(frame);
  }
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', updateLoop);
  reduceMotion.addEventListener('change', updateLoop);

  if (window.IntersectionObserver) {
    new IntersectionObserver(function (entries) {
      onScreen = entries[0].isIntersecting;
      updateLoop();
    }).observe(frame);
  }
})();
