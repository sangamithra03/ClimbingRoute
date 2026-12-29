(() => {
  'use strict';

  const STORAGE_KEY = 'climbing_route_save_v1';

  // DOM References
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const hud = document.getElementById('hud');
  const hudLevel = document.getElementById('hudLevel');
  const hudScore = document.getElementById('hudScore');
  const hudTime = document.getElementById('hudTime');
  const hudHeight = document.getElementById('hudHeight');
  const hudStaminaText = document.getElementById('hudStaminaText');
  const staminaFill = document.getElementById('staminaFill');
  const heightFill = document.getElementById('heightFill');
  const toastEl = document.getElementById('toast');

  const screenTitle = document.getElementById('screenTitle');
  const screenLevels = document.getElementById('screenLevels');
  const screenHelp = document.getElementById('screenHelp');
  const screenAbout = document.getElementById('screenAbout');
  const screenPause = document.getElementById('screenPause');
  const screenWin = document.getElementById('screenWin');
  const screenLose = document.getElementById('screenLose');

  const levelGrid = document.getElementById('levelGrid');
  const totalStarsEl = document.getElementById('totalStars');
  const unlockedCountEl = document.getElementById('unlockedCount');

  const iconSoundOn = document.getElementById('iconSoundOn');
  const iconSoundOff = document.getElementById('iconSoundOff');

  // Persistent progress
  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        return {
          unlocked: Math.max(1, Math.min(LEVELS.length, Number(data.unlocked) || 1)),
          stars: data.stars || {},
          bestScores: data.bestScores || {}
        };
      }
    } catch (_) {}
    return { unlocked: 1, stars: {}, bestScores: {} };
  }

  function persistSave() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch (_) {}
  }

  const save = loadSave();

  // Viewport / layout state
  let viewW = 1280;
  let viewH = 720;
  let wallLeft = 0;
  let wallWidth = 520;
  let dpr = 1;

  // Game state
  let mode = 'title'; // 'title' | 'playing' | 'paused' | 'win' | 'lose'
  let currentLevelIndex = 0;
  let level = LEVELS[0];
  let holds = [];
  let obstacles = [];
  let particles = [];
  let clouds = [];
  let wallFacets = [];

  let cameraY = 0;
  let targetCameraY = 0;
  let worldTime = 0;
  let elapsed = 0;
  let stamina = 100;
  let score = 0;
  let hitsTaken = 0;
  let visitedHolds = new Set();
  let lastHoldTime = 0;
  let combo = 0;
  let shakeTime = 0;
  let shakeMag = 0;
  let toastTimer = 0;
  let lowStaminaBeepTimer = 0;
  let invulnTimer = 0;
  let restParticleTimer = 0;

  // Climber state
  const climber = {
    holdIndex: 0,
    x: 0,
    y: 0,
    startX: 0,
    startY: 0,
    targetX: 0,
    targetY: 0,
    moveT: 1,
    moveDuration: 0.24,
    facing: 1,
    bob: 0,
    falling: false,
    fallVy: 0
  };

  let hoveredHoldIndex = -1;
  let selectedHoldIndex = -1;

  // Utilities
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? '0' : ''}${r}`;
  }

  function showToast(msg, duration = 1.6) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    toastTimer = duration;
  }

  function hideAllScreens() {
    [screenTitle, screenLevels, screenHelp, screenAbout, screenPause, screenWin, screenLose].forEach(el => {
      el.classList.add('hidden');
    });
  }

  function updateMuteIcons() {
    const muted = SoundFX.isMuted();
    iconSoundOn.classList.toggle('hidden', muted);
    iconSoundOff.classList.toggle('hidden', !muted);
  }

  function updateTitleStats() {
    let total = 0;
    for (let i = 1; i <= LEVELS.length; i++) {
      total += Number(save.stars[i] || 0);
    }
    totalStarsEl.textContent = String(total);
    unlockedCountEl.textContent = String(save.unlocked);
  }

  function buildLevelGrid() {
    levelGrid.innerHTML = '';
    LEVELS.forEach((lvl, idx) => {
      const locked = lvl.id > save.unlocked;
      const stars = Number(save.stars[lvl.id] || 0);
      const best = Number(save.bestScores[lvl.id] || 0);
      const completed = stars > 0;
      const statusLabel = locked ? 'LOCKED' : completed ? 'CLEARED' : 'UNLOCKED';
      const statusColor = locked ? '#94a3b8' : completed ? '#86efac' : '#7dd3fc';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `level-card${locked ? ' locked' : ''}`;
      btn.disabled = locked;
      const starStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      btn.innerHTML = `
        <div class="level-swatch" style="background:${lvl.theme.swatch}"></div>
        <div class="lvl-num" style="color:${statusColor}">ROUTE ${lvl.id} · ${statusLabel}</div>
        <div class="lvl-name">${lvl.name}</div>
        <div class="lvl-diff">${lvl.difficulty}</div>
        <div class="lvl-stars">${starStr}</div>
        <div class="lvl-best">${best > 0 ? `Best: ${best}` : locked ? 'Complete previous route' : 'Ready to climb'}</div>
      `;
      if (!locked) {
        btn.addEventListener('click', () => {
          SoundFX.click();
          startLevel(idx);
        });
      }
      levelGrid.appendChild(btn);
    });
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    canvas.style.width = `${viewW}px`;
    canvas.style.height = `${viewH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Wall fits comfortably on desktop and fills most of mobile width
    wallWidth = Math.min(540, Math.max(300, viewW * 0.88));
    wallLeft = (viewW - wallWidth) / 2;

    // Recompute hold screen-space X relative to wall
    holds.forEach(h => {
      h.wx = wallLeft + h.nx * wallWidth;
    });
    if (holds[climber.holdIndex]) {
      if (climber.moveT >= 1 && !climber.falling) {
        climber.x = holds[climber.holdIndex].wx;
        climber.targetX = climber.x;
      }
    }
    buildWallFacets();
  }

  function buildWallFacets() {
    wallFacets = [];
    const h = level.wallHeight;
    const rows = Math.ceil(h / 150);
    for (let r = 0; r < rows; r++) {
      const y0 = r * 150;
      const y1 = y0 + 150;
      const shade = (r % 2 === 0) ? 0.08 : -0.07;
      wallFacets.push({
        pts: [
          [0, y0],
          [0.52 + ((r * 37) % 18) / 100 - 0.09, y0 + 25],
          [0.45 + ((r * 53) % 20) / 100 - 0.1, y1],
          [0, y1]
        ],
        shade
      });
      wallFacets.push({
        pts: [
          [0.52 + ((r * 37) % 18) / 100 - 0.09, y0 + 25],
          [1, y0],
          [1, y1],
          [0.45 + ((r * 53) % 20) / 100 - 0.1, y1]
        ],
        shade: -shade
      });
    }
  }

  function initClouds() {
    clouds = [];
    for (let i = 0; i < 6; i++) {
      clouds.push({
        x: Math.random() * 1400,
        y: 60 + Math.random() * 340,
        scale: 0.65 + Math.random() * 0.7,
        speed: 8 + Math.random() * 14
      });
    }
  }

  function setupLevel(index) {
    currentLevelIndex = clamp(index, 0, LEVELS.length - 1);
    level = LEVELS[currentLevelIndex];

    holds = level.holds.map((h, i) => ({
      index: i,
      nx: h.x,
      wx: wallLeft + h.x * wallWidth,
      wy: h.y, // distance up from bottom
      type: h.type,
      color: h.color || (h.type === 'rest' ? '#22c55e' : h.type === 'summit' ? '#facc15' : '#38bdf8'),
      radius: h.type === 'rest' ? 28 : h.type === 'summit' ? 26 : h.type === 'start' ? 24 : h.type === 'jug' ? 21 : h.type === 'sloper' ? 19 : 16
    }));

    obstacles = level.obstacles.map(o => ({ ...o, x: 0, y: 0 }));
    particles = [];
    visitedHolds = new Set([0]);
    elapsed = 0;
    stamina = 100;
    score = 0;
    hitsTaken = 0;
    combo = 0;
    lastHoldTime = 0;
    shakeTime = 0;
    invulnTimer = 0;
    lowStaminaBeepTimer = 0;
    hoveredHoldIndex = -1;
    selectedHoldIndex = -1;

    climber.holdIndex = 0;
    climber.x = holds[0].wx;
    climber.y = holds[0].wy;
    climber.startX = climber.x;
    climber.startY = climber.y;
    climber.targetX = climber.x;
    climber.targetY = climber.y;
    climber.moveT = 1;
    climber.falling = false;
    climber.fallVy = 0;

    cameraY = 0;
    targetCameraY = 0;
    buildWallFacets();
    initClouds();
    autoSelectNextHold();
    updateHUD();
  }

  function startLevel(index) {
    setupLevel(index);
    mode = 'playing';
    hideAllScreens();
    hud.classList.remove('hidden');
    SoundFX.startMusic();
    showToast(`Route ${level.id}: ${level.name}`, 2.0);
  }

  function worldToScreenY(wy) {
    // wy = 0 is near the bottom of the screen when cameraY = 0
    return viewH - 72 - (wy - cameraY);
  }

  function screenToWorldY(sy) {
    return (viewH - 72 - sy) + cameraY;
  }

  function getReachRadius() {
    // Slight scaling so mobile narrower walls still feel generous
    const scale = clamp(wallWidth / 500, 0.84, 1.05);
    return level.reach * scale;
  }

  function isHoldReachable(idx) {
    if (idx === climber.holdIndex || !holds[idx]) return false;
    const from = holds[climber.holdIndex];
    const to = holds[idx];
    const dx = to.wx - from.wx;
    const dy = to.wy - from.wy;
    return Math.hypot(dx, dy) <= getReachRadius();
  }

  function spawnParticles(wx, wy, count, color, speed = 90, gravity = 180, size = 4) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      particles.push({
        x: wx,
        y: wy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd + 40,
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9,
        color,
        size: size * (0.7 + Math.random() * 0.7),
        gravity
      });
    }
  }

  function grabHold(idx) {
    if (mode !== 'playing' || climber.falling || climber.moveT < 0.85) return;
    if (!isHoldReachable(idx)) {
      SoundFX.outOfReach();
      showToast('Out of reach!', 0.9);
      return;
    }

    const prevHold = holds[climber.holdIndex];
    const nextHold = holds[idx];

    climber.startX = climber.x;
    climber.startY = climber.y;
    climber.targetX = nextHold.wx;
    climber.targetY = nextHold.wy;
    climber.moveT = 0;
    climber.holdIndex = idx;
    climber.facing = nextHold.wx >= prevHold.wx ? 1 : -1;

    // Stamina cost for the leap
    const dist = Math.hypot(nextHold.wx - prevHold.wx, nextHold.wy - prevHold.wy);
    let moveCost = 4 + (dist / getReachRadius()) * 5.5;
    if (nextHold.type === 'crimp') moveCost += 2.5;
    if (nextHold.type === 'sloper') moveCost += 3.5;
    if (nextHold.type === 'rest') moveCost = 0;

    if (nextHold.type !== 'rest' && stamina < moveCost) {
      SoundFX.outOfReach();
      showToast('Too tired! Rest on a green ledge.', 1.2);
      return;
    }

    stamina = clamp(stamina - moveCost, 0, 100);

    // Chalk puff
    spawnParticles(nextHold.wx, nextHold.wy, 10, '#f8fafc', 70, 90, 3.8);
    SoundFX.grab(nextHold.type);

    // Score for climbing new holds
    if (!visitedHolds.has(idx)) {
      visitedHolds.add(idx);
      const gain = Math.max(0, nextHold.wy - prevHold.wy);
      if (elapsed - lastHoldTime < 2.2 && gain > 40) {
        combo += 1;
      } else {
        combo = 1;
      }
      lastHoldTime = elapsed;

      let pts = nextHold.type === 'summit' ? 500 : nextHold.type === 'rest' ? 120 : 100;
      pts += Math.round(gain * 0.6) + (combo > 1 ? combo * 25 : 0);
      score += pts;

      if (combo >= 3 && nextHold.type !== 'summit') {
        showToast(`${combo}x Smooth Flow! +${combo * 25}`, 1.1);
      }
    }

    if (nextHold.type === 'rest') {
      spawnParticles(nextHold.wx, nextHold.wy, 12, '#86efac', 65, -40, 3.5);
      showToast('Resting ledge — Stamina refilling!', 1.4);
    }

    if (nextHold.type === 'summit') {
      completeLevel();
    } else {
      autoSelectNextHold();
    }
  }

  function completeLevel() {
    mode = 'win';
    SoundFX.win();
    const staminaBonus = Math.round(stamina * 4);
    const timeBonus = Math.max(0, Math.round((level.parTime - elapsed) * 18));
    const cleanBonus = hitsTaken === 0 ? 250 : 0;
    score += staminaBonus + timeBonus + cleanBonus;

    // Star calculation (1 = clear, 2 = solid score/time, 3 = fast & clean)
    let stars = 1;
    if (elapsed <= level.parTime * 1.25 || stamina >= 30) stars = 2;
    if (elapsed <= level.parTime && hitsTaken === 0) stars = 3;

    // Update save
    if (level.id + 1 > save.unlocked && level.id < LEVELS.length) {
      save.unlocked = level.id + 1;
    }
    save.stars[level.id] = Math.max(save.stars[level.id] || 0, stars);
    save.bestScores[level.id] = Math.max(save.bestScores[level.id] || 0, score);
    persistSave();

    // Confetti!
    const topHold = holds[holds.length - 1];
    const colors = ['#facc15', '#ff6b35', '#38bdf8', '#22c55e', '#ec4899', '#a855f7'];
    for (let i = 0; i < 42; i++) {
      spawnParticles(topHold.wx, topHold.wy, 1, colors[i % colors.length], 220, 260, 6);
    }

    // Show win modal
    document.getElementById('winTitle').textContent = `${level.name} Cleared!`;
    document.getElementById('winStars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    document.getElementById('winScore').textContent = String(score);
    document.getElementById('winTime').textContent = formatTime(elapsed);
    document.getElementById('winStamina').textContent = `${Math.round(stamina)}%`;
    document.getElementById('winBest').textContent = String(save.bestScores[level.id]);

    const btnNext = document.getElementById('btnNextLevel');
    if (currentLevelIndex < LEVELS.length - 1) {
      btnNext.textContent = 'NEXT ROUTE';
      btnNext.classList.remove('hidden');
    } else {
      btnNext.textContent = 'ALL ROUTES CLEARED — REPLAY 1';
      btnNext.classList.remove('hidden');
    }

    setTimeout(() => {
      if (mode === 'win') {
        hud.classList.add('hidden');
        screenWin.classList.remove('hidden');
      }
    }, 550);
  }

  function triggerFail(reason) {
    if (mode !== 'playing') return;
    mode = 'lose';
    climber.falling = true;
    climber.fallVy = 80;
    SoundFX.fail();
    spawnParticles(climber.x, climber.y, 18, '#fca5a5', 140, 240, 4.5);

    const maxY = holds[holds.length - 1].wy;
    const pct = clamp(Math.round((climber.y / maxY) * 100), 0, 100);
    document.getElementById('loseReason').textContent = reason;
    document.getElementById('loseHeight').textContent = `${pct}%`;
    document.getElementById('loseScore').textContent = String(score);

    setTimeout(() => {
      if (mode === 'lose') {
        hud.classList.add('hidden');
        screenLose.classList.remove('hidden');
      }
    }, 650);
  }

  function updateHUD() {
    hudLevel.textContent = `${level.id}/${LEVELS.length}`;
    hudScore.textContent = String(score);
    if (level.id === 1) {
      hudTime.textContent = formatTime(elapsed);
      hudTime.style.color = '';
    } else {
      const limit = level.parTime * 2;
      const remaining = Math.max(0, limit - elapsed);
      hudTime.textContent = formatTime(remaining);
      hudTime.style.color = remaining <= 15 ? '#fca5a5' : '';
    }

    const maxY = holds[holds.length - 1] ? holds[holds.length - 1].wy : 1;
    const hPct = clamp(Math.round((climber.y / maxY) * 100), 0, 100);
    hudHeight.textContent = `${hPct}%`;
    heightFill.style.width = `${hPct}%`;

    const sPct = Math.round(stamina);
    hudStaminaText.textContent = `${sPct}%`;
    staminaFill.style.width = `${sPct}%`;
    if (sPct > 55) {
      staminaFill.style.background = 'linear-gradient(90deg, #22c55e, #86efac)';
    } else if (sPct > 28) {
      staminaFill.style.background = 'linear-gradient(90deg, #f59e0b, #fde047)';
    } else {
      staminaFill.style.background = 'linear-gradient(90deg, #ef4444, #fca5a5)';
    }
  }

  // Main Update Loop
  function update(dt) {
    worldTime += dt;

    // Clouds drift on all screens
    clouds.forEach(c => {
      c.x += c.speed * dt;
      if (c.x > viewW + 140) c.x = -140;
    });

    // Toast timeout
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) toastEl.classList.add('hidden');
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy -= p.gravity * dt;
    }

    // Screen shake decay
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
    if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);

    // Update obstacles
    obstacles.forEach(o => {
      if (o.kind === 'swing') {
        const ax = wallLeft + o.anchorX * wallWidth;
        const ay = o.anchorY;
        const angle = Math.sin(worldTime * o.speed + o.phase) * o.maxAngle;
        o.ax = ax;
        o.ay = ay;
        o.x = ax + Math.sin(angle) * o.length;
        o.y = ay - Math.cos(angle) * o.length;
      } else if (o.kind === 'slideX') {
        const t = (Math.sin(worldTime * o.speed + o.phase) + 1) * 0.5;
        const minX = wallLeft + o.minX * wallWidth;
        const maxX = wallLeft + o.maxX * wallWidth;
        o.x = minX + (maxX - minX) * t;
        o.y = o.y || 0;
        if (o.baseY === undefined) o.baseY = o.y;
        o.y = o.baseY;
      }
    });

    if (climber.falling) {
      climber.fallVy -= 980 * dt;
      climber.y += climber.fallVy * dt;
      if (climber.y < -80) climber.y = -80;
    }

    if (mode !== 'playing') return;

    elapsed += dt;
    climber.bob += dt * 3.2;

    // Countdown timer check for Levels 2-6 (Level 1 has no time pressure)
    if (level.id > 1 && elapsed >= level.parTime * 2) {
      triggerFail('Time ran out! Try climbing more efficiently using rest ledges.');
      return;
    }

    // Move animation
    if (climber.moveT < 1) {
      climber.moveT = Math.min(1, climber.moveT + dt / climber.moveDuration);
      const t = climber.moveT;
      const ease = 1 - Math.pow(1 - t, 3);
      climber.x = climber.startX + (climber.targetX - climber.startX) * ease;
      const arc = Math.sin(t * Math.PI) * 18;
      climber.y = climber.startY + (climber.targetY - climber.startY) * ease + arc;
    }

    // Stamina drain / rest refill
    const currentHold = holds[climber.holdIndex];
    if (currentHold.type === 'rest') {
      stamina = Math.min(100, stamina + 32 * dt);
      restParticleTimer -= dt;
      if (restParticleTimer <= 0 && stamina < 99) {
        restParticleTimer = 0.25;
        spawnParticles(climber.x, climber.y + 18, 2, '#86efac', 30, -35, 3);
      }
    } else if (currentHold.type !== 'start' && currentHold.type !== 'summit') {
      let mult = 1.0;
      if (currentHold.type === 'crimp') mult = 1.45;
      if (currentHold.type === 'sloper') mult = 1.7;
      stamina = Math.max(0, stamina - level.staminaDrain * mult * dt);
    }

    if (stamina <= 25 && stamina > 0) {
      lowStaminaBeepTimer -= dt;
      if (lowStaminaBeepTimer <= 0) {
        lowStaminaBeepTimer = 0.65;
        SoundFX.lowStamina();
      }
    }

    if (stamina <= 0) {
      triggerFail('Your grip gave out! Use glowing green resting ledges to recharge.');
      return;
    }

    // Obstacle collision (only when not on start/rest/summit and not invulnerable)
    if (invulnTimer <= 0 && currentHold.type !== 'start' && currentHold.type !== 'rest' && currentHold.type !== 'summit') {
      for (const o of obstacles) {
        const dist = Math.hypot(climber.x - o.x, (climber.y - 12) - o.y);
        if (dist < o.radius + 17) {
          hitsTaken += 1;
          invulnTimer = 1.4;
          stamina = Math.max(0, stamina - 22);
          shakeTime = 0.3;
          shakeMag = 8;
          SoundFX.hit();
          spawnParticles(climber.x, climber.y, 16, '#ef4444', 150, 120, 4.5);
          showToast('Hit by hazard! -22% stamina', 1.2);
          if (stamina <= 0) {
            triggerFail('A moving obstacle knocked you off the route!');
            return;
          }
          break;
        }
      }
    }

    // Smooth camera follow
    const maxCam = Math.max(0, level.wallHeight - viewH + 140);
    targetCameraY = clamp(climber.y - viewH * 0.38, 0, maxCam);
    cameraY += (targetCameraY - cameraY) * Math.min(1, dt * 6);

    updateHUD();
  }

  // Rendering
  function drawBackground() {
    const t = level.theme;
    const sky = ctx.createLinearGradient(0, 0, 0, viewH);
    sky.addColorStop(0, t.skyTop);
    sky.addColorStop(1, t.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, viewW, viewH);

    // Glowing cartoon sun with soft rotating rays
    const sunX = viewW * 0.82;
    const sunY = viewH * 0.16;
    const sunGrad = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 140);
    sunGrad.addColorStop(0, 'rgba(255,253,230,0.92)');
    sunGrad.addColorStop(0.35, 'rgba(255,244,180,0.42)');
    sunGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 140, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();

    // Subtle rotating sun rays
    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.rotate(worldTime * 0.08);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(42, -6);
      ctx.lineTo(86, -12);
      ctx.lineTo(86, 12);
      ctx.lineTo(42, 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Fluffy drifting clouds (cartoon pill-bottom style)
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    clouds.forEach(c => {
      const cy = c.y - cameraY * 0.08;
      ctx.save();
      ctx.translate(c.x, cy);
      ctx.scale(c.scale, c.scale);
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.arc(24, -10, 28, 0, Math.PI * 2);
      ctx.arc(52, -2, 24, 0, Math.PI * 2);
      ctx.arc(70, 6, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Distant parallax mountain range
    const farBaseY = viewH - 40 + cameraY * 0.06;
    ctx.fillStyle = 'rgba(30, 41, 59, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, viewH);
    ctx.lineTo(0, farBaseY - 120);
    ctx.lineTo(viewW * 0.18, farBaseY - 260);
    ctx.lineTo(viewW * 0.36, farBaseY - 150);
    ctx.lineTo(viewW * 0.56, farBaseY - 300);
    ctx.lineTo(viewW * 0.78, farBaseY - 170);
    ctx.lineTo(viewW * 0.92, farBaseY - 245);
    ctx.lineTo(viewW, farBaseY - 140);
    ctx.lineTo(viewW, viewH);
    ctx.closePath();
    ctx.fill();

    // Mid-ground cartoon mountains with snow caps
    const midBaseY = viewH - 10 + cameraY * 0.12;
    const peaks = [
      { x: 0.10, h: 210, w: 0.24, c: '#475569' },
      { x: 0.88, h: 235, w: 0.26, c: '#334155' },
      { x: 0.26, h: 155, w: 0.20, c: '#64748b' },
      { x: 0.74, h: 165, w: 0.22, c: '#475569' }
    ];
    peaks.forEach(p => {
      const px = viewW * p.x;
      const pw = viewW * p.w;
      const py = midBaseY - p.h;
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.moveTo(px - pw, viewH);
      ctx.lineTo(px, py);
      ctx.lineTo(px + pw, viewH);
      ctx.closePath();
      ctx.fill();

      // Snow cap
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - pw * 0.24, py + p.h * 0.24);
      ctx.lineTo(px - pw * 0.08, py + p.h * 0.19);
      ctx.lineTo(px + pw * 0.04, py + p.h * 0.27);
      ctx.lineTo(px + pw * 0.24, py + p.h * 0.22);
      ctx.closePath();
      ctx.fill();
    });

    // Small decorative cartoon birds gliding high in the sky
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const bx = ((worldTime * (22 + i * 6) + i * 260) % (viewW + 120)) - 60;
      const by = 95 + i * 38 + Math.sin(worldTime * 2 + i) * 6;
      const wing = Math.sin(worldTime * 6 + i * 2) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 10, by + wing);
      ctx.quadraticCurveTo(bx - 5, by - 6, bx, by);
      ctx.quadraticCurveTo(bx + 5, by - 6, bx + 10, by + wing);
      ctx.stroke();
    }
  }

  function drawWall() {
    const t = level.theme;
    const topY = worldToScreenY(level.wallHeight);
    const botY = worldToScreenY(-120);

    // Wall drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(wallLeft - 16, topY, wallWidth + 32, botY - topY);

    // Main wall body
    ctx.fillStyle = t.wallBase;
    ctx.fillRect(wallLeft, topY, wallWidth, botY - topY);

    // Geometric cartoon rock facets
    wallFacets.forEach(f => {
      ctx.fillStyle = f.shade > 0 ? `rgba(255,255,255,${f.shade + 0.02})` : `rgba(0,0,0,${-f.shade + 0.02})`;
      ctx.beginPath();
      f.pts.forEach((pt, idx) => {
        const px = wallLeft + pt[0] * wallWidth;
        const py = worldToScreenY(pt[1]);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
    });

    // Edge beams (dark cartoon outline feel)
    ctx.fillStyle = t.wallDark;
    ctx.fillRect(wallLeft - 10, topY, 10, botY - topY);
    ctx.fillRect(wallLeft + wallWidth, topY, 10, botY - topY);

    // Subtle rock ridge accent lines
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    for (let y = 160; y < level.wallHeight; y += 220) {
      const sy = worldToScreenY(y);
      ctx.beginPath();
      ctx.moveTo(wallLeft + 18, sy);
      ctx.lineTo(wallLeft + 74, sy - 10);
      ctx.moveTo(wallLeft + wallWidth - 82, sy + 20);
      ctx.lineTo(wallLeft + wallWidth - 20, sy + 12);
      ctx.stroke();
    }

    // Lush ground meadow strip & decorative pine trees flanking the crash pad
    const groundY = worldToScreenY(0);
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(0, groundY + 6, viewW, 95);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(0, groundY + 6, viewW, 12);

    // Small cartoon pine trees beside the wall
    const treeOffsets = [wallLeft - 68, wallLeft + wallWidth + 68];
    treeOffsets.forEach(tx => {
      if (tx < -40 || tx > viewW + 40) return;
      ctx.fillStyle = '#78350f';
      ctx.fillRect(tx - 6, groundY - 12, 12, 22);
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.moveTo(tx, groundY - 68);
      ctx.lineTo(tx - 26, groundY - 10);
      ctx.lineTo(tx + 26, groundY - 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.moveTo(tx, groundY - 82);
      ctx.lineTo(tx - 20, groundY - 34);
      ctx.lineTo(tx + 20, groundY - 34);
      ctx.closePath();
      ctx.fill();
    });

    // Ground crash pad
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(wallLeft - 26, groundY, wallWidth + 52, 90);
    ctx.fillStyle = '#334155';
    ctx.fillRect(wallLeft - 26, groundY, wallWidth + 52, 8);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(wallLeft + 20, groundY + 12, wallWidth - 40, 4);

    // Summit banner & fluttering flag
    const bannerY = worldToScreenY(level.wallHeight - 60);
    ctx.fillStyle = level.id === LEVELS.length ? 'rgba(250, 204, 21, 0.52)' : 'rgba(250, 204, 21, 0.35)';
    ctx.fillRect(wallLeft, bannerY, wallWidth, 7);

    // Final Summit golden crown emblem on Level 6
    if (level.id === LEVELS.length) {
      const cx = wallLeft + wallWidth / 2;
      const cy = topY - 10;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(cx - 34, cy);
      ctx.lineTo(cx - 38, cy - 28);
      ctx.lineTo(cx - 16, cy - 14);
      ctx.lineTo(cx, cy - 36);
      ctx.lineTo(cx + 16, cy - 14);
      ctx.lineTo(cx + 38, cy - 28);
      ctx.lineTo(cx + 34, cy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Top-right decorative summit flag
    const flagX = wallLeft + wallWidth - 36;
    const flagTopY = topY - 48;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(flagX, topY + 2);
    ctx.lineTo(flagX, flagTopY);
    ctx.stroke();

    const wave = Math.sin(worldTime * 5) * 4;
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.moveTo(flagX, flagTopY);
    ctx.lineTo(flagX + 38, flagTopY + 10 + wave);
    ctx.lineTo(flagX, flagTopY + 22);
    ctx.closePath();
    ctx.fill();
  }

  function drawReachCircle() {
    if (mode !== 'playing' || climber.falling) return;
    const from = holds[climber.holdIndex];
    const sx = from.wx;
    const sy = worldToScreenY(from.wy);
    const r = getReachRadius();

    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Preview line to hovered/selected hold (white if reachable, red dashed + X if out of reach)
    const previewIdx = hoveredHoldIndex >= 0 ? hoveredHoldIndex : selectedHoldIndex;
    if (previewIdx >= 0 && previewIdx !== climber.holdIndex) {
      const to = holds[previewIdx];
      const tx = to.wx;
      const ty = worldToScreenY(to.wy);
      if (isHoldReachable(previewIdx)) {
        ctx.strokeStyle = 'rgba(255,255,255,0.72)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(239,68,68,0.85)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);

        // Red X warning badge on unreachable hold
        ctx.beginPath();
        ctx.arc(tx, ty, to.radius + 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(tx - 6, ty - 6);
        ctx.lineTo(tx + 6, ty + 6);
        ctx.moveTo(tx + 6, ty - 6);
        ctx.lineTo(tx - 6, ty + 6);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawHolds() {
    const pulse = 0.5 + 0.5 * Math.sin(worldTime * 5);

    holds.forEach((h, i) => {
      const sx = h.wx;
      const sy = worldToScreenY(h.wy);
      if (sy < -80 || sy > viewH + 80) return;

      // Subtle decorative foothold chips below main climbing holds
      if (h.type !== 'start' && h.type !== 'summit') {
        const footDir = (i % 2 === 0) ? -1 : 1;
        const fx = sx + footDir * 24;
        const fy = sy + 36;
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.ellipse(fx + 1, fy + 2, 7, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = h.color;
        ctx.beginPath();
        ctx.ellipse(fx, fy, 7, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.ellipse(fx - 1.5, fy - 1.2, 3, 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const reachable = mode === 'playing' && isHoldReachable(i);
      const isHovered = i === hoveredHoldIndex || i === selectedHoldIndex;

      // Reachable outer glow ring
      if (reachable) {
        ctx.save();
        ctx.strokeStyle = `rgba(255,255,255,${0.38 + pulse * 0.45})`;
        ctx.lineWidth = isHovered ? 4 : 2.5;
        ctx.beginPath();
        ctx.arc(sx, sy, h.radius + (isHovered ? 11 : 6) + pulse * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.30)';
      ctx.beginPath();
      if (h.type === 'rest') {
        ctx.roundRect(sx - 36, sy - 9, 72, 23, 8);
      } else if (h.type === 'crimp') {
        ctx.roundRect(sx - h.radius - 1, sy - h.radius * 0.55 + 3, (h.radius + 1) * 2, h.radius * 1.15, 6);
      } else {
        ctx.arc(sx + 2, sy + 4, h.radius, 0, Math.PI * 2);
      }
      ctx.fill();

      // Hold body by type (distinct silhouettes)
      ctx.fillStyle = h.color;
      if (h.type === 'rest') {
        ctx.beginPath();
        ctx.roundRect(sx - 36, sy - 11, 72, 21, 8);
        ctx.fill();
        ctx.strokeStyle = '#dcfce7';
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.fillStyle = '#052e16';
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('REST', sx, sy + 3);
      } else if (h.type === 'summit') {
        ctx.beginPath();
        ctx.arc(sx, sy, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = '#713f12';
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★', sx, sy + 5);
      } else if (h.type === 'crimp') {
        ctx.beginPath();
        ctx.roundRect(sx - h.radius - 2, sy - h.radius * 0.62, (h.radius + 2) * 2, h.radius * 1.24, 5);
        ctx.fill();
        // Flat top grip edge highlight
        ctx.fillStyle = 'rgba(255,255,255,0.48)';
        ctx.fillRect(sx - h.radius + 2, sy - h.radius * 0.52, (h.radius - 2) * 2, 3.5);
        ctx.strokeStyle = 'rgba(15,23,42,0.42)';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (h.type === 'sloper') {
        // Rounded dome hold
        ctx.beginPath();
        ctx.arc(sx, sy + 3, h.radius, Math.PI, 0, false);
        ctx.quadraticCurveTo(sx + h.radius, sy + 12, sx, sy + 11);
        ctx.quadraticCurveTo(sx - h.radius, sy + 12, sx - h.radius, sy + 3);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Glossy dome arc
        ctx.strokeStyle = 'rgba(255,255,255,0.42)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx, sy + 3, h.radius * 0.62, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      } else if (h.type === 'start') {
        ctx.beginPath();
        ctx.arc(sx, sy, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
        // Up arrow icon
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(sx - 6, sy + 3);
        ctx.lineTo(sx, sy - 4);
        ctx.lineTo(sx + 6, sy + 3);
        ctx.stroke();
      } else {
        // Jug hold
        ctx.beginPath();
        ctx.arc(sx, sy, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        // Inner grip pocket curve
        ctx.strokeStyle = 'rgba(15,23,42,0.28)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx, sy + 1, h.radius * 0.55, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      }

      // Chalk/bolt highlight dot
      if (h.type !== 'rest' && h.type !== 'summit' && h.type !== 'start') {
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(sx - h.radius * 0.3, sy - h.radius * 0.25, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle dim if out of reach while playing
      if (mode === 'playing' && !reachable && i !== climber.holdIndex && h.type !== 'summit' && h.type !== 'rest') {
        ctx.fillStyle = 'rgba(15,23,42,0.22)';
        ctx.beginPath();
        ctx.arc(sx, sy, h.radius + 1, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  function drawObstacles() {
    obstacles.forEach(o => {
      const sx = o.x;
      const sy = worldToScreenY(o.y);
      if (o.kind === 'swing') {
        const ax = o.ax;
        const ay = worldToScreenY(o.ay);
        // Rope
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(sx, sy);
        ctx.stroke();
        // Anchor bolt
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(ax, ay, 7, 0, Math.PI * 2);
        ctx.fill();
      } else if (o.kind === 'slideX') {
        // Track rail
        ctx.strokeStyle = 'rgba(15,23,42,0.28)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(wallLeft + o.minX * wallWidth, sy);
        ctx.lineTo(wallLeft + o.maxX * wallWidth, sy);
        ctx.stroke();
      }

      // Hazard body
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(sx, sy, o.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef2f2';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(sx, sy, o.radius * 0.35, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawClimber() {
    if (invulnTimer > 0 && Math.floor(worldTime * 14) % 2 === 0) return;

    const sx = climber.x;
    const sy = worldToScreenY(climber.y);
    const breath = Math.sin(climber.bob) * 2;
    const hold = holds[climber.holdIndex];
    const isMoving = climber.moveT < 1 && !climber.falling;
    const isResting = hold.type === 'rest';
    const isLow = mode === 'playing' && stamina < 30;
    const reachOffset = isMoving ? Math.sin(climber.moveT * Math.PI) * 14 : 0;

    const handY = sy - 10 - reachOffset;
    const bodyY = sy + 20 + breath - reachOffset * 0.3;
    const hipY = bodyY + 18;
    const tilt = isMoving ? climber.facing * 0.14 : (climber.falling ? 0.35 * climber.facing : 0);

    ctx.save();
    // Safety rope going down to bottom crash pad
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx, hipY);
    ctx.lineTo(wallLeft + wallWidth * 0.5, worldToScreenY(0));
    ctx.stroke();

    // Soft character shadow on the rock wall
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    ctx.ellipse(sx + 6, bodyY + 8, 18, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(sx, bodyY);
    ctx.rotate(tilt);
    ctx.translate(-sx, -bodyY);

    // Chalk bag at the lower back
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.roundRect(sx - 6, hipY - 8, 12, 11, 4);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(sx - 5, hipY - 9, 10, 3);

    // Arms reaching up toward hold
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    // Left arm
    ctx.moveTo(sx - 8, bodyY - 2);
    ctx.lineTo(sx - 13, isResting ? handY + 9 : handY);
    // Right arm
    ctx.moveTo(sx + 8, bodyY - 2);
    ctx.lineTo(sx + 11, isResting ? handY + 8 : handY - (isMoving ? 4 : 0));
    ctx.stroke();

    // Tiny chalked hands
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(sx - 13, isResting ? handY + 9 : handY, 3.8, 0, Math.PI * 2);
    ctx.arc(sx + 11, isResting ? handY + 8 : handY - (isMoving ? 4 : 0), 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Legs (dynamic bend when leaping)
    const kneeLift = isMoving ? 8 : 0;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(sx - 6, hipY);
    ctx.lineTo(sx - 14, hipY + 22 - kneeLift);
    ctx.moveTo(sx + 6, hipY);
    ctx.lineTo(sx + 14, hipY + 20 - kneeLift * 0.5);
    ctx.stroke();

    // Bright climbing shoes
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(sx - 15, hipY + 23 - kneeLift, 6, 3.5, -0.2, 0, Math.PI * 2);
    ctx.ellipse(sx + 15, hipY + 21 - kneeLift * 0.5, 6, 3.5, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Torso (vibrant sports jersey with stripe)
    ctx.fillStyle = '#ff6b35';
    ctx.beginPath();
    ctx.roundRect(sx - 12, bodyY - 7, 24, 27, 9);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(sx - 11, bodyY + 4, 22, 4);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(sx - 12, bodyY - 7, 24, 27, 9);
    ctx.stroke();

    // Climbing harness belt
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(sx - 11, hipY - 5, 22, 5);

    // Head
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(sx, bodyY - 17, 11.5, 0, Math.PI * 2);
    ctx.fill();

    // Eyes & expression
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(sx - 4, bodyY - 16, 1.8, 0, Math.PI * 2);
    ctx.arc(sx + 4, bodyY - 16, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (isLow) {
      ctx.arc(sx, bodyY - 10, 3, Math.PI, 0); // worried mouth
    } else {
      ctx.arc(sx, bodyY - 13, 3.2, 0.15 * Math.PI, 0.85 * Math.PI); // determined smile
    }
    ctx.stroke();

    // Headband + fluttering tail
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(sx - 11.5, bodyY - 22.5, 23, 5.5);
    ctx.beginPath();
    ctx.moveTo(sx - 11 * climber.facing, bodyY - 20);
    ctx.lineTo(sx - 24 * climber.facing, bodyY - 17 + Math.sin(worldTime * 8) * 3.5);
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = '#0ea5e9';
    ctx.stroke();

    ctx.restore();

    // Diegetic stamina ring when low
    if (mode === 'playing' && stamina < 38 && !isResting) {
      ctx.save();
      ctx.strokeStyle = stamina < 20 ? '#ef4444' : '#facc15';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(sx, bodyY, 36, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * (stamina / 100)));
      ctx.stroke();
      ctx.restore();
    }

    // Green pulsing recovery aura when resting on a REST ledge
    if (mode === 'playing' && isResting && stamina < 100) {
      const auraPulse = 0.5 + 0.5 * Math.sin(worldTime * 8);
      ctx.save();
      ctx.strokeStyle = `rgba(134, 239, 172, ${0.45 + auraPulse * 0.45})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, bodyY, 34 + auraPulse * 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(34, 197, 94, ${0.12 + auraPulse * 0.1})`;
      ctx.fill();
      ctx.restore();
    }
  }

  function drawParticles() {
    particles.forEach(p => {
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, worldToScreenY(p.y), p.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function render() {
    ctx.save();
    if (shakeTime > 0) {
      const dx = (Math.random() - 0.5) * shakeMag * 2;
      const dy = (Math.random() - 0.5) * shakeMag * 2;
      ctx.translate(dx, dy);
    }
    drawBackground();
    drawWall();
    drawReachCircle();
    drawHolds();
    drawObstacles();
    drawClimber();
    drawParticles();
    ctx.restore();
  }

  // Input handling (Mouse / Touch / Keyboard)
  function findHoldAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const wy = screenToWorldY(sy);

    let best = -1;
    let bestDist = 42; // generous touch target
    for (let i = 0; i < holds.length; i++) {
      const h = holds[i];
      const d = Math.hypot(sx - h.wx, wy - h.wy);
      if (d < Math.max(h.radius + 18, bestDist)) {
        bestDist = d;
        best = i;
      }
    }
    return best;
  }

  canvas.addEventListener('pointermove', e => {
    if (mode !== 'playing') return;
    hoveredHoldIndex = findHoldAt(e.clientX, e.clientY);
    canvas.style.cursor = (hoveredHoldIndex >= 0 && isHoldReachable(hoveredHoldIndex)) ? 'pointer' : 'default';
  });

  canvas.addEventListener('pointerdown', e => {
    if (mode !== 'playing') return;
    const idx = findHoldAt(e.clientX, e.clientY);
    if (idx >= 0) grabHold(idx);
  });

  function autoSelectNextHold() {
    const from = holds[climber.holdIndex];
    if (!from) return;
    let best = -1;
    let bestScore = -Infinity;
    for (let i = 0; i < holds.length; i++) {
      if (!isHoldReachable(i)) continue;
      const to = holds[i];
      const dy = to.wy - from.wy;
      const dist = Math.hypot(to.wx - from.wx, dy);
      const scoreVal = dy * 2 - dist * 0.4;
      if (dy > 0 && scoreVal > bestScore) {
        bestScore = scoreVal;
        best = i;
      }
    }
    selectedHoldIndex = best;
  }

  function selectDirectionalHold(dx, dy) {
    const from = holds[climber.holdIndex];
    let best = -1;
    let bestScore = -Infinity;
    for (let i = 0; i < holds.length; i++) {
      if (!isHoldReachable(i)) continue;
      const to = holds[i];
      const vx = to.wx - from.wx;
      const vy = to.wy - from.wy;
      const len = Math.hypot(vx, vy) || 1;
      const dot = (vx * dx + vy * dy) / len;
      if (dot > 0.25 && dot > bestScore) {
        bestScore = dot;
        best = i;
      }
    }
    if (best >= 0) selectedHoldIndex = best;
  }

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (mode === 'playing') pauseGame();
      else if (mode === 'paused') resumeGame();
      return;
    }
    if (mode !== 'playing') return;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); selectDirectionalHold(0, 1); }
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); selectDirectionalHold(0, -1); }
    else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); selectDirectionalHold(-1, 0); }
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); selectDirectionalHold(1, 0); }
    else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (selectedHoldIndex >= 0) grabHold(selectedHoldIndex);
    } else if (e.key === 'r' || e.key === 'R') {
      startLevel(currentLevelIndex);
    }
  });

  function pauseGame() {
    mode = 'paused';
    document.getElementById('pauseRouteName').textContent = `Route ${level.id}: ${level.name}`;
    screenPause.classList.remove('hidden');
  }

  function resumeGame() {
    mode = 'playing';
    screenPause.classList.add('hidden');
  }

  function goToTitle() {
    mode = 'title';
    hideAllScreens();
    hud.classList.add('hidden');
    updateTitleStats();
    screenTitle.classList.remove('hidden');
  }

  function goToLevelSelect() {
    mode = 'title';
    hideAllScreens();
    hud.classList.add('hidden');
    buildLevelGrid();
    screenLevels.classList.remove('hidden');
  }

  // Wire all buttons
  document.getElementById('btnPlay').addEventListener('click', () => {
    SoundFX.click();
    startLevel(Math.min(save.unlocked - 1, LEVELS.length - 1));
  });
  document.getElementById('btnSelectLevels').addEventListener('click', () => { SoundFX.click(); goToLevelSelect(); });
  document.getElementById('btnHowTo').addEventListener('click', () => {
    SoundFX.click();
    hideAllScreens();
    screenHelp.classList.remove('hidden');
  });
  document.getElementById('btnAbout').addEventListener('click', () => {
    SoundFX.click();
    hideAllScreens();
    screenAbout.classList.remove('hidden');
  });
  document.getElementById('btnAboutBack').addEventListener('click', () => { SoundFX.click(); goToTitle(); });
  document.getElementById('btnAboutPlay').addEventListener('click', () => { SoundFX.click(); startLevel(0); });
  document.getElementById('btnLevelsBack').addEventListener('click', () => { SoundFX.click(); goToTitle(); });
  document.getElementById('btnHelpBack').addEventListener('click', () => { SoundFX.click(); goToTitle(); });
  document.getElementById('btnHelpPlay').addEventListener('click', () => { SoundFX.click(); startLevel(0); });

  document.getElementById('btnPause').addEventListener('click', () => { SoundFX.click(); pauseGame(); });
  document.getElementById('btnResume').addEventListener('click', () => { SoundFX.click(); resumeGame(); });
  document.getElementById('btnRestartPause').addEventListener('click', () => { SoundFX.click(); startLevel(currentLevelIndex); });
  document.getElementById('btnPauseLevels').addEventListener('click', () => { SoundFX.click(); goToLevelSelect(); });
  document.getElementById('btnPauseTitle').addEventListener('click', () => { SoundFX.click(); goToTitle(); });

  document.getElementById('btnNextLevel').addEventListener('click', () => {
    SoundFX.click();
    const next = currentLevelIndex < LEVELS.length - 1 ? currentLevelIndex + 1 : 0;
    startLevel(next);
  });
  document.getElementById('btnReplayWin').addEventListener('click', () => { SoundFX.click(); startLevel(currentLevelIndex); });
  document.getElementById('btnWinLevels').addEventListener('click', () => { SoundFX.click(); goToLevelSelect(); });

  document.getElementById('btnRetry').addEventListener('click', () => { SoundFX.click(); startLevel(currentLevelIndex); });
  document.getElementById('btnLoseLevels').addEventListener('click', () => { SoundFX.click(); goToLevelSelect(); });
  document.getElementById('btnLoseTitle').addEventListener('click', () => { SoundFX.click(); goToTitle(); });

  document.getElementById('btnMute').addEventListener('click', () => {
    SoundFX.toggleMute();
    updateMuteIcons();
  });

  window.addEventListener('resize', resize);

  // Main animation loop
  let lastTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Boot
  updateMuteIcons();
  updateTitleStats();
  setupLevel(0);
  resize();
  requestAnimationFrame(loop);
})();
