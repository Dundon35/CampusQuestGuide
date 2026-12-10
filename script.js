(() => {
  'use strict';

  const SPRITE_ROOT = 'assets/sprites/';
  const STORAGE_KEY = 'campusQuestCharacterV1';
  const HEADS = {
    male: [
      { name: 'Male 1', file: 'head 2.webp' },
      { name: 'Male 2', file: 'head 3.webp' },
      { name: 'Male 3', file: 'head 4.webp' },
      { name: 'Male 4', file: 'head 5.webp' }
    ],
    female: [
      { name: 'Female 1', file: 'head 6.webp' },
      { name: 'Female 2', file: 'head 7.webp' },
      { name: 'Female 3', file: 'head 8.webp' },
      { name: 'Female 4', file: 'head 9.webp' }
    ]
  };
  const UNIFORMS = [
    { id: 'ma', name: 'MA', male: ['t1.webp','t2.webp','t3.webp','t4.webp','t5.webp'], female: ['gt1.webp','gt2.webp','gt3.webp','gt4.webp','gt5.webp'] },
    { id: 'ba', name: 'BA / ACCT', male: ['bs1.webp','bs2.webp','bs3.webp','bs4.webp','bs5.webp'], female: ['gbs1.webp','gbs2.webp','gbs3.webp','gbs4.webp','gbs5.webp'] },
    { id: 'it', name: 'IT / ENG', male: ['it1.webp','it2.webp','it3.webp','it4.webp','it5.webp'], female: ['git1.webp','git2.webp','git3.webp','git4.webp','git5.webp'] },
    { id: 'tourism', name: 'Tourism', male: ['tm1.webp','tm2.webp','tm3.webp','tm4.webp','tm5.webp'], female: ['gtm1.webp','gtm2.webp','gtm3.webp','gtm4.webp','gtm5.webp'] },
    { id: 'hm', name: 'HM', male: ['hm1.webp','hm2.webp','hm3.webp','hm4.webp','hm5.webp'], female: ['ghm1.webp','ghm2.webp','ghm3.webp','ghm4.webp','ghm5.webp'] },
    { id: 'shs', name: 'SHS', male: ['sr1.webp','sr2.webp','sr3.webp','sr4.webp','sr5.webp'], female: ['gsr1.webp','gsr2.webp','gsr3.webp','gsr4.webp','gsr5.webp'] }
  ];

  const defaults = { name: 'Player', gender: 'male', head: 0, uniform: 0, customHead: null };
  let character = loadCharacter();
  const imageCache = new Map();

  function loadCharacter() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!saved || !['male', 'female'].includes(saved.gender)) return { ...defaults };
      return {
        name: String(saved.name || defaults.name).slice(0, 16),
        gender: saved.gender,
        head: clamp(Number(saved.head) || 0, 0, 3),
        uniform: clamp(Number(saved.uniform) || 0, 0, UNIFORMS.length - 1),
        customHead: typeof saved.customHead === 'string' && saved.customHead.startsWith('data:image/png') ? saved.customHead : null
      };
    } catch { return { ...defaults }; }
  }

  function saveCharacter() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(character)); } catch { /* Storage may be disabled. */ }
  }

  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function wrap(value, length) { return (value % length + length) % length; }
  function asset(path) { return `${SPRITE_ROOT}${path.includes('/') ? '' : ''}${path}`; }
  function characterAsset(path, gender = character.gender) {
    return asset(gender === 'female' && !path.includes('/') ? `female/${path}` : path);
  }
  function loadImage(src) {
    if (imageCache.has(src)) return imageCache.get(src);
    const promise = new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = src;
    });
    imageCache.set(src, promise);
    return promise;
  }

  const requiredImages = new Set(['floor.webp', 'profhead1.webp', 'prof1.webp','prof2.webp','prof3.webp','prof4.webp','prof5.webp']);
  Object.values(HEADS).flat().forEach(head => requiredImages.add(head.file));
  UNIFORMS.forEach(uniform => {
    uniform.male.forEach(file => requiredImages.add(file));
    uniform.female.forEach(file => requiredImages.add(`female/${file}`));
  });
  requiredImages.forEach(path => loadImage(asset(path)).catch(() => null));

  const header = document.getElementById('siteHeader');
  const menuToggle = document.getElementById('menuToggle');
  const navLinks = document.getElementById('navLinks');
  const sectionLinks = [...navLinks.querySelectorAll('a[href^="#"]')];
  const sections = sectionLinks.map(link => document.querySelector(link.getAttribute('href'))).filter(Boolean);

  function closeMenu() {
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Open navigation');
    navLinks.classList.remove('open');
    document.body.classList.remove('menu-open');
  }
  menuToggle.addEventListener('click', () => {
    const open = menuToggle.getAttribute('aria-expanded') !== 'true';
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    navLinks.classList.toggle('open', open);
    document.body.classList.toggle('menu-open', open);
  });
  sectionLinks.forEach(link => link.addEventListener('click', closeMenu));
  window.addEventListener('scroll', () => header.classList.toggle('scrolled', window.scrollY > 24), { passive: true });

  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => { if (entry.isIntersecting) entry.target.classList.add('visible'); });
  }, { threshold: .14 });
  document.querySelectorAll('.reveal').forEach(element => revealObserver.observe(element));

  // Highlight the nav link of the section crossing a line ~1/3 down the viewport; none while in the hero.
  let navTicking = false;
  function updateActiveNav() {
    navTicking = false;
    const line = window.innerHeight * 0.33;
    let currentId = null;
    for (const section of sections) {
      const r = section.getBoundingClientRect();
      if (r.top <= line && r.bottom > line) { currentId = section.id; break; }
    }
    sectionLinks.forEach(link => link.classList.toggle('active', link.getAttribute('href') === `#${currentId}`));
  }
  const requestNavUpdate = () => { if (!navTicking) { navTicking = true; requestAnimationFrame(updateActiveNav); } };
  window.addEventListener('scroll', requestNavUpdate, { passive: true });
  window.addEventListener('resize', requestNavUpdate);
  updateActiveNav();

  const characterName = document.getElementById('characterName');
  const genderOptions = document.getElementById('genderOptions');
  const headLabel = document.getElementById('headLabel');
  const headCount = document.getElementById('headCount');
  const uniformLabel = document.getElementById('uniformLabel');
  const uniformCount = document.getElementById('uniformCount');

  function syncCustomizer() {
    characterName.value = character.name;
    [...genderOptions.querySelectorAll('button')].forEach(button => button.setAttribute('aria-pressed', String(button.dataset.value === character.gender)));
    headLabel.textContent = character.customHead ? 'Custom sculpt' : HEADS[character.gender][character.head].name;
    headCount.textContent = `${character.head + 1} / ${HEADS[character.gender].length}`;
    uniformLabel.textContent = UNIFORMS[character.uniform].name;
    uniformCount.textContent = `${character.uniform + 1} / ${UNIFORMS.length}`;
    saveCharacter();
  }
  function updateCharacter(changes) {
    // picking a different base or head style replaces any hand-sculpted head; uniform changes keep it
    if (!('customHead' in changes) && ('gender' in changes || 'head' in changes)) changes = { ...changes, customHead: null };
    Object.assign(character, changes);
    syncCustomizer();
  }
  genderOptions.addEventListener('click', event => {
    const button = event.target.closest('button[data-value]');
    if (button) updateCharacter({ gender: button.dataset.value, head: 0 });
  });
  // Head Sculpt: open the pixel editor on the current head and keep the result on the character
  document.getElementById('sculptHead').addEventListener('click', async () => {
    if (!window.CampusHeadEditor) return;
    const styleFile = HEADS[character.gender][character.head].file;
    try {
      const original = await loadImage((window.CAMPUS_HEAD_DATA && window.CAMPUS_HEAD_DATA[styleFile]) || asset(styleFile));
      const source = character.customHead ? await loadImage(character.customHead) : original;
      window.CampusHeadEditor.open({ source, original, onApply: dataUrl => updateCharacter({ customHead: dataUrl }) });
    } catch { /* sprite failed to load; nothing to edit */ }
  });
  characterName.addEventListener('input', () => {
    character.name = characterName.value.trimStart().slice(0, 16) || defaults.name;
    saveCharacter();
  });
  characterName.addEventListener('blur', () => { character.name = characterName.value.trim() || defaults.name; syncCustomizer(); });
  document.getElementById('headPrev').addEventListener('click', () => updateCharacter({ head: wrap(character.head - 1, 4) }));
  document.getElementById('headNext').addEventListener('click', () => updateCharacter({ head: wrap(character.head + 1, 4) }));
  document.getElementById('uniformPrev').addEventListener('click', () => updateCharacter({ uniform: wrap(character.uniform - 1, UNIFORMS.length) }));
  document.getElementById('uniformNext').addEventListener('click', () => updateCharacter({ uniform: wrap(character.uniform + 1, UNIFORMS.length) }));
  document.getElementById('randomizeCharacter').addEventListener('click', () => {
    const gender = Math.random() > .5 ? 'female' : 'male';
    updateCharacter({ gender, head: Math.floor(Math.random() * 4), uniform: Math.floor(Math.random() * UNIFORMS.length) });
  });
  document.getElementById('resetCharacter').addEventListener('click', () => { character = { ...defaults }; syncCustomizer(); });
  document.getElementById('tryCharacter').addEventListener('click', () => {
    document.getElementById('demo').scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => gameWrap.focus({ preventScroll: true }), 600);
  });
  syncCustomizer();

  const previewCanvas = document.getElementById('previewCanvas');
  const previewCtx = previewCanvas.getContext('2d');
  const gameCanvas = document.getElementById('gameCanvas');
  const gameCtx = gameCanvas.getContext('2d');
  const gameWrap = document.getElementById('gameWrap');
  const runButton = document.getElementById('runButton');
  let shiftRun = false;
  let touchRun = false;
  const talkButton = document.getElementById('talkButton');
  const demoStatus = document.getElementById('demoStatus');
  const liftFeatureCanvas = document.getElementById('liftFeatureCanvas');
  const liftFeatureCtx = liftFeatureCanvas.getContext('2d');
  liftFeatureCtx.imageSmoothingEnabled = false;
  previewCtx.imageSmoothingEnabled = false;
  gameCtx.imageSmoothingEnabled = false;

  const previewActor = { x: 220, y: 255, dx: 1, dy: 0, speed: 35, facing: 'right', frame: 0, changeAt: 0 };
  const roomBounds = { left: 54, top: 72, right: 426, bottom: 427 };
  const demoBounds = { left: 56, top: 70, right: 704, bottom: 388 };
  const playerStart = { x: 208, y: 225, facing: 'right', frame: 0, moving: false };
  const player = { ...playerStart };
  const npc = { x: 545, y: 230, facing: 'left', frame: 0, moving: false };
  const playerSize = 86;
  const liftHeight = 24;
  let lifted = false;
  let elevation = 0;
  let grab = null;
  let talking = false;
  let talkAge = 0;   // seconds since the professor chat started (drives the speech bubbles)
  const keys = new Set();
  const touchDirections = new Set();
  let floorPatternPreview = null;
  let floorPatternGame = null;
  let floorPatternLift = null;
  let lastTime = performance.now();

  function bodyFilesForCurrent() { return UNIFORMS[character.uniform][character.gender]; }
  function drawPixelRoom(ctx, width, height, bounds, pattern, title) {
    // Floor across the whole canvas, like the in-game rooms.
    ctx.fillStyle = '#dccfd3';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = pattern || '#dceaf2';
    ctx.fillRect(0, 0, width, height);

    // Blue wall band along the top with panel seams, windows and a baseboard.
    const wallH = bounds.top + 8;
    ctx.fillStyle = '#1762c8';
    ctx.fillRect(0, 0, width, wallH);
    ctx.fillStyle = '#246ce0';
    for (let x = 0; x < width; x += 56) ctx.fillRect(x, 0, 3, wallH);
    ctx.fillStyle = '#2f86f5';
    ctx.fillRect(0, 0, width, 4);
    const winW = 66, winH = Math.max(16, Math.min(30, wallH - 34));
    [0.2, 0.62].forEach(p => {
      const wx = Math.round(width * p), wy = 12;
      ctx.fillStyle = '#04162f';
      ctx.fillRect(wx - 3, wy - 3, winW + 6, winH + 6);
      ctx.fillStyle = '#31599e';
      ctx.fillRect(wx, wy, winW, winH);
      ctx.fillStyle = '#7eb2ff';
      for (let i = 0; i < 3; i++) ctx.fillRect(wx + 4 + i * 21, wy + 4, 14, winH - 8);
      ctx.fillStyle = 'rgba(255,255,255,.45)';
      for (let i = 0; i < 3; i++) ctx.fillRect(wx + 7 + i * 21, wy + 4, 3, winH - 8);
    });
    ctx.fillStyle = '#102b5d';
    ctx.fillRect(0, wallH - 8, width, 8);
    ctx.fillStyle = '#7eb2ff';
    ctx.fillRect(0, wallH, width, 3);
    ctx.fillStyle = 'rgba(4,22,47,.22)';
    ctx.fillRect(0, wallH + 3, width, 10);

    if (title) {
      ctx.save();
      ctx.font = '700 11px Silkscreen, "Courier New", monospace';
      ctx.textBaseline = 'middle';
      const tw = Math.ceil(ctx.measureText(title).width) + 16;
      const tx = width - tw - 12, ty = wallH + 14;
      ctx.fillStyle = 'rgba(7,22,50,.92)';
      ctx.fillRect(tx, ty, tw, 22);
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx + 1, ty + 1, tw - 2, 20);
      ctx.fillStyle = '#ffe58a';
      ctx.fillText(title, tx + 8, ty + 12);
      ctx.restore();
    }
  }

  async function drawCharacter(ctx, actor, size = 78, config = character, lift = 0, npcMode = false) {
    const frameIndex = actor.moving === false ? 0 : Math.floor(actor.frame) % 5;
    const headFile = npcMode ? 'profhead1.webp' : HEADS[config.gender][config.head].file;
    const headSrc = !npcMode && config.customHead ? config.customHead : asset(headFile);
    const bodyFile = npcMode ? `prof${frameIndex + 1}.webp` : UNIFORMS[config.uniform][config.gender][frameIndex];
    const [head, body] = await Promise.all([
      loadImage(headSrc),
      loadImage(npcMode ? asset(bodyFile) : characterAsset(bodyFile, config.gender))
    ]);
    const x = Math.round(actor.x - size / 2);
    const y = Math.round(actor.y - size + 11 - lift);
    ctx.save();
    if (!actor.noShadow) {
      ctx.fillStyle = `rgba(4,20,47,${lift ? .16 : .28})`;
      ctx.beginPath();
      ctx.ellipse(Math.round(actor.x), Math.round(actor.y + 6), size * (lift ? .16 : .24), size * .075, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (actor.facing === 'left') {
      ctx.translate(x + size, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(head, 0, y, size, size);
      ctx.drawImage(body, 0, y, size, size);
    } else {
      ctx.drawImage(head, x, y, size, size);
      ctx.drawImage(body, x, y, size, size);
    }
    ctx.restore();
  }

  function drawPlayerName(ctx, actor, size, lift = 0) {
    const name = character.name || defaults.name;
    const y = Math.round(actor.y - size + 5 - lift);
    ctx.save();
    ctx.font = '700 18px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const textWidth = Math.min(160, Math.ceil(ctx.measureText(name).width));
    const width = textWidth + 20;
    const x = Math.round(clamp(actor.x, width / 2, ctx.canvas.width - width / 2));
    const left = x - Math.floor(width / 2);
    ctx.fillStyle = 'rgba(7,22,50,.92)';
    ctx.fillRect(left, y - 27, width, 27);
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2;
    ctx.strokeRect(left + 1, y - 26, width - 2, 25);
    ctx.fillStyle = '#ffe58a';
    ctx.fillText(name, x, y - 13, textWidth);
    ctx.restore();
  }

  function choosePreviewDirection(now) {
    if (now < previewActor.changeAt) return;
    const options = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1]];
    const [dx, dy] = options[Math.floor(Math.random() * options.length)];
    previewActor.dx = dx;
    previewActor.dy = dy;
    if (dx) previewActor.facing = dx < 0 ? 'left' : 'right';
    previewActor.changeAt = now + 1100 + Math.random() * 1700;
  }

  // Live preview: just the character, big, walking in place on a transparent canvas.
  const PREVIEW_SIZE = 440;
  const previewPose = { x: 240, y: 440, facing: 'right', frame: 0, moving: true, noShadow: true };
  async function drawPreview(dt, now) {
    previewPose.frame = (previewPose.frame + dt * 8) % 5;
    previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
    await drawCharacter(previewCtx, previewPose, PREVIEW_SIZE);
  }

  function isGameFocused() { return gameWrap.matches(':focus, :focus-within'); }
  function movementVector() {
    const active = name => keys.has(name) || touchDirections.has(name);
    return {
      x: (active('right') ? 1 : 0) - (active('left') ? 1 : 0),
      y: (active('down') ? 1 : 0) - (active('up') ? 1 : 0)
    };
  }
  function setLifted(value) {
    lifted = value;
    updateDemoStatus();
  }

  function canTalk() {
    return !lifted && elevation === 0 && Math.hypot(player.x - npc.x, player.y - npc.y) <= 92;
  }

  function updateDemoStatus() {
    const nearby = canTalk();
    if (!nearby) talking = false;
    if (talkButton.disabled === nearby) talkButton.disabled = !nearby;
    let message = 'Explore the room';
    if (lifted) message = 'Character lifted';
    else if (talking) message = 'Professor: Good Day!';
    else if (nearby) message = 'Press E or select Talk';
    if (demoStatus.textContent !== message) demoStatus.textContent = message;
  }

  function talkToProfessor() {
    if (!canTalk()) return;
    talking = true;
    talkAge = 0;
    // face each other while greeting
    player.facing = npc.x < player.x ? 'left' : 'right';
    npc.facing = player.x < npc.x ? 'left' : 'right';
    updateDemoStatus();
  }

  // Pixel speech bubble drawn above a character's head (age in seconds; negative = not shown yet).
  function drawSpeechBubble(ctx, text, x, bottom, age, shift = 0) {
    if (age < 0) return;
    const pop = Math.min(1, age / 0.18);
    const scale = pop < 1 ? 0.4 + 0.6 * (1 + 2.7 * Math.pow(pop - 1, 3) + 1.7 * Math.pow(pop - 1, 2)) : 1;
    const fade = age > 2.1 ? Math.max(0, 1 - (age - 2.1) / 0.4) : 1;
    ctx.save();
    ctx.font = '700 14px Silkscreen, "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const bw = Math.ceil(ctx.measureText(text).width) + 24, bh = 32;
    const bx = clamp(x + shift, bw / 2 + 8, ctx.canvas.width - bw / 2 - 8);
    const by = bottom - bh - 10;
    ctx.globalAlpha = fade;
    ctx.translate(bx, by + bh); ctx.scale(scale, scale); ctx.translate(-bx, -(by + bh));
    ctx.fillStyle = '#04142f';
    ctx.fillRect(bx - bw / 2 - 3, by - 3, bw + 6, bh + 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx - bw / 2, by, bw, bh);
    const tx = clamp(x, bx - bw / 2 + 14, bx + bw / 2 - 14);          // little tail pointing at the speaker
    ctx.fillStyle = '#04142f';
    ctx.fillRect(tx - 6, by + bh + 3, 12, 4); ctx.fillRect(tx - 3, by + bh + 7, 6, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(tx - 3, by + bh, 6, 7);
    ctx.fillStyle = '#0b2a6a';
    ctx.fillText(text, bx, by + bh / 2 + 1);
    ctx.restore();
  }

  function movePlayer(x, y) {
    player.x = clamp(x, demoBounds.left + 34, demoBounds.right - 34);
    player.y = clamp(y, demoBounds.top + playerSize - 11 + liftHeight, demoBounds.bottom - 12);
  }

  function canvasPoint(event) {
    const rect = gameCanvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * gameCanvas.width / rect.width,
      y: (event.clientY - rect.top) * gameCanvas.height / rect.height
    };
  }

  function hitsPlayer(point) {
    const feet = player.y - elevation;
    return Math.abs(point.x - player.x) <= 31 && point.y >= feet - 70 && point.y <= feet + 10;
  }

  function endGrab() {
    if (!grab) return;
    const { pointerId } = grab;
    grab = null;
    if (gameCanvas.hasPointerCapture(pointerId)) gameCanvas.releasePointerCapture(pointerId);
    gameCanvas.classList.remove('is-grabbing', 'can-grab');
    setLifted(false);
  }

  async function drawDemo(dt) {
    const vector = movementVector();
    const length = grab ? 0 : Math.hypot(vector.x, vector.y);
    player.moving = length > 0 || lifted;
    if (length) {
      const running = shiftRun || touchRun;
      const speed = running ? 220 : 132;
      movePlayer(player.x + vector.x / length * speed * dt, player.y + vector.y / length * speed * dt);
      if (vector.x) player.facing = vector.x < 0 ? 'left' : 'right';
    }
    player.frame = player.moving ? (player.frame + dt * (lifted ? 13 : length && (shiftRun || touchRun) ? 14 : 9)) % 5 : 0;
    elevation = lifted ? Math.min(liftHeight, elevation + dt * 170) : Math.max(0, elevation - dt * 125);
    if (talking) { talkAge += dt; if (talkAge > 2.6) talking = false; }
    updateDemoStatus();

    drawPixelRoom(gameCtx, gameCanvas.width, gameCanvas.height, demoBounds, floorPatternGame);
    if (player.y < npc.y && !elevation) {
      await drawCharacter(gameCtx, player, playerSize);
      await drawCharacter(gameCtx, npc, 82, character, 0, true);
    } else {
      await drawCharacter(gameCtx, npc, 82, character, 0, true);
      await drawCharacter(gameCtx, player, playerSize, character, elevation);
    }
    drawPlayerName(gameCtx, player, playerSize, elevation);
    if (talking) {
      // both say "Good Day!" to each other: the player first, the professor right after
      // the bubbles lean away from each other so they never overlap, with tails pointing at each speaker
      const away = player.x <= npc.x ? -1 : 1;
      drawSpeechBubble(gameCtx, 'Good Day!', player.x, player.y - elevation - playerSize + 11 - 26, talkAge, away * 48);
      drawSpeechBubble(gameCtx, 'Good Day!', npc.x, npc.y - 82 + 11 - 4, talkAge - 0.5, -away * 48);
    }
  }

  function resetDemo() {
    endGrab();
    talking = false;
    talkAge = 0;
    elevation = 0;
    Object.assign(player, playerStart);
    setLifted(false);
    keys.clear();
    touchDirections.clear();
  }
  const setTouchRun = value => event => { event.preventDefault(); if (value) gameWrap.focus({ preventScroll: true }); touchRun = value; runButton.classList.toggle('is-held', value); };
  runButton.addEventListener('pointerdown', event => { setTouchRun(true)(event); runButton.setPointerCapture?.(event.pointerId); });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) runButton.addEventListener(name, setTouchRun(false));
  talkButton.addEventListener('click', talkToProfessor);
  gameCanvas.addEventListener('pointerdown', event => {
    gameWrap.focus({ preventScroll: true });
    if (event.button !== 0 || grab) return;
    const point = canvasPoint(event);
    if (!hitsPlayer(point)) return;
    event.preventDefault();
    grab = { pointerId: event.pointerId, offsetX: player.x - point.x, offsetY: player.y - point.y };
    gameCanvas.setPointerCapture(event.pointerId);
    gameCanvas.classList.add('is-grabbing');
    setLifted(true);
  });
  gameCanvas.addEventListener('pointermove', event => {
    const point = canvasPoint(event);
    if (!grab) {
      gameCanvas.classList.toggle('can-grab', hitsPlayer(point));
      return;
    }
    if (grab.pointerId !== event.pointerId) return;
    const x = point.x + grab.offsetX;
    if (Math.abs(x - player.x) >= 1) player.facing = x < player.x ? 'left' : 'right';
    movePlayer(x, point.y + grab.offsetY);
  });
  gameCanvas.addEventListener('pointerleave', () => gameCanvas.classList.remove('can-grab'));
  for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    gameCanvas.addEventListener(eventName, event => {
      if (grab?.pointerId === event.pointerId) endGrab();
    });
  }
  window.addEventListener('keydown', event => {
    if (event.key === 'Shift') shiftRun = true;
    if (!isGameFocused()) return;
    shiftRun = event.shiftKey;
    const controls = { w: 'up', arrowup: 'up', a: 'left', arrowleft: 'left', s: 'down', arrowdown: 'down', d: 'right', arrowright: 'right' };
    const key = event.key.toLowerCase();
    if (controls[key]) { event.preventDefault(); keys.add(controls[key]); }
    if (key === 'e') { event.preventDefault(); if (!event.repeat) talkToProfessor(); }
  });
  window.addEventListener('keyup', event => {
    shiftRun = event.shiftKey;
    const controls = { w: 'up', arrowup: 'up', a: 'left', arrowleft: 'left', s: 'down', arrowdown: 'down', d: 'right', arrowright: 'right' };
    const direction = controls[event.key.toLowerCase()];
    if (direction) { if (isGameFocused()) event.preventDefault(); keys.delete(direction); }
  });
  window.addEventListener('blur', () => { shiftRun = false; touchRun = false; keys.clear(); touchDirections.clear(); endGrab(); });
  document.querySelectorAll('.dpad button').forEach(button => {
    const direction = button.dataset.dir;
    const start = event => { event.preventDefault(); gameWrap.focus({ preventScroll: true }); touchDirections.add(direction); button.setPointerCapture?.(event.pointerId); };
    const end = event => { event.preventDefault(); touchDirections.delete(direction); };
    button.addEventListener('pointerdown', start);
    button.addEventListener('pointerup', end);
    button.addEventListener('pointercancel', end);
    button.addEventListener('lostpointercapture', end);
  });

  async function preparePatterns() {
    const floor = await loadImage(asset('floor.webp'));
    floorPatternPreview = previewCtx.createPattern(floor, 'repeat');
    floorPatternGame = gameCtx.createPattern(floor, 'repeat');
    floorPatternLift = liftFeatureCtx.createPattern(floor, 'repeat');
  }
  preparePatterns().catch(() => null);

  const liftBounds = { left: 20, top: 40, right: 340, bottom: 180 };
  let liftVisible = true;
  async function drawLiftFeature(now) {
    if (!liftVisible) return;
    const progress = (now % 3600) / 3600;
    const travel = clamp((progress - .15) / .6, 0, 1);
    const height = liftHeight * Math.sin(Math.PI * travel);
    drawPixelRoom(liftFeatureCtx, 360, 190, liftBounds, floorPatternLift, '');
    await drawCharacter(liftFeatureCtx, {
      x: 104 + travel * 152, y: 158, facing: 'right', frame: (now / 100) % 5, moving: height > 0
    }, 86, character, height);
  }


  /* ---------- animated feature scenes (cards 2-5) ---------- */
  const SCENE_W = 360, SCENE_H = 190;
  const sceneDefs = ['sceneExplore', 'sceneCustomize', 'sceneMultiplayer', 'sceneProfessor', 'sceneTag'].map(id => {
    const canvas = document.getElementById(id);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return { id, canvas, ctx, visible: false, state: null };
  });
  const sceneVisibility = new IntersectionObserver(entries => {
    entries.forEach(entry => { const def = sceneDefs.find(d => d.canvas === entry.target); if (def) def.visible = entry.isIntersecting; });
  }, { root: document.getElementById('featureTrack'), threshold: 0.05 });
  sceneDefs.forEach(def => sceneVisibility.observe(def.canvas));

  const FRIEND = { name: 'Friend', gender: 'female', head: 1, uniform: 3, customHead: null };
  const PROFESSOR_ACTOR = { name: 'Professor' };
  const ease = t => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);   // 0..1 progress of t inside [a, b]

  function sceneTag(ctx, text, x, y, color = '#ffe58a') {
    ctx.save();
    ctx.font = '700 11px "Courier New", monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = Math.ceil(ctx.measureText(text).width) + 12;
    const left = Math.round(clamp(x - w / 2, 2, SCENE_W - w - 2)), top = Math.round(y - 16);
    ctx.fillStyle = 'rgba(7,22,50,.92)'; ctx.fillRect(left, top, w, 16);
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1; ctx.strokeRect(left + .5, top + .5, w - 1, 15);
    ctx.fillStyle = color; ctx.fillText(text, left + w / 2, top + 8.5);
    ctx.restore();
  }
  function pill(ctx, text, x, y, dot) {
    ctx.save();
    ctx.font = '700 9px Silkscreen, "Courier New", monospace';
    ctx.textBaseline = 'middle';
    const w = Math.ceil(ctx.measureText(text).width) + (dot ? 26 : 16);
    ctx.fillStyle = 'rgba(4,20,47,.85)'; ctx.fillRect(x, y, w, 18);
    ctx.strokeStyle = '#7eb2ff'; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, w - 1, 17);
    if (dot) { ctx.fillStyle = '#43e06b'; ctx.fillRect(x + 8, y + 6, 6, 6); }
    ctx.fillStyle = '#dce9ff'; ctx.fillText(text, x + (dot ? 20 : 8), y + 9.5);
    ctx.restore();
  }
  function sparkles(ctx, cx, cy, age, life = .45) {
    if (age < 0 || age > life) return;
    const p = age / life;
    ctx.save();
    ctx.globalAlpha = 1 - p;
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2 + .3, r = 14 + p * 40;
      const x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r * .8), s = i % 2 ? 4 : 6;
      ctx.fillStyle = i % 3 === 0 ? '#ffd23f' : '#ffffff';
      ctx.fillRect(x - s / 2, y - s / 2, s, s);
    }
    ctx.restore();
  }
  const frameAt = (t, speed = 9) => (t * speed) % 5;


  // Card 01: a single player strolling around the room
  const EXPLORE_PATH = [[70, 150], [150, 128], [250, 132], [300, 160], [210, 172], [110, 168]];
  async function drawExploreScene(def, t) {
    const { ctx } = def;
    const speed = 62, legs = EXPLORE_PATH.map((pt, i) => Math.hypot(EXPLORE_PATH[(i + 1) % EXPLORE_PATH.length][0] - pt[0], EXPLORE_PATH[(i + 1) % EXPLORE_PATH.length][1] - pt[1]));
    const total = legs.reduce((a, b) => a + b, 0);
    let d = (t * speed) % total, i = 0;
    while (d > legs[i]) { d -= legs[i]; i++; }
    const a = EXPLORE_PATH[i], b = EXPLORE_PATH[(i + 1) % EXPLORE_PATH.length], k = d / legs[i];
    const x = lerp(a[0], b[0], k), y = lerp(a[1], b[1], k);
    drawPixelRoom(ctx, SCENE_W, SCENE_H, liftBounds, floorPatternLift, '');
    await drawCharacter(ctx, { x, y, facing: b[0] < a[0] ? 'left' : 'right', frame: frameAt(t, 9), moving: true }, 92, character);
  }

  // Card 02: one character cycling through looks
  const LOOKS = [
    { gender: 'male', head: 0, uniform: 0 }, { gender: 'female', head: 1, uniform: 2 },
    { gender: 'male', head: 2, uniform: 4 }, { gender: 'female', head: 3, uniform: 1 },
    { gender: 'male', head: 3, uniform: 5 }, { gender: 'female', head: 0, uniform: 3 }
  ];
  async function drawCustomizeScene(def, t) {
    const { ctx } = def;
    const step = 1.5, idx = Math.floor(t / step) % LOOKS.length, age = t % step;
    const look = { ...LOOKS[idx], customHead: null };
    drawPixelRoom(ctx, SCENE_W, SCENE_H, liftBounds, floorPatternLift, '');
    const bob = age < .2 ? -Math.sin(age / .2 * Math.PI) * 8 : 0;
    await drawCharacter(ctx, { x: 180, y: 156, facing: 'right', frame: frameAt(t, 6), moving: true }, 100, look, -bob);
    sparkles(ctx, 180, 108, age);
    pill(ctx, `${HEADS[look.gender][look.head].name}  /  ${UNIFORMS[look.uniform].name}`, 10, 166);
  }

  // Card 03: two players meet and say hi
  async function drawMultiplayerScene(def, t) {
    const { ctx } = def;
    const L = 7, p = t % L;
    const meet = ease(seg(p, 0, 2)), part = ease(seg(p, 5.4, 7));
    const gap = lerp(250, 70, meet) + (part * 0) , sep = p > 5.4 ? lerp(70, 250, part) : gap;
    const ax = 180 - sep / 2, bx = 180 + sep / 2;
    const walking = (p < 2) || p > 5.4;
    const hop = p > 3.9 && p < 5.2 ? Math.abs(Math.sin((p - 3.9) * Math.PI * 2.2)) * 10 : 0;
    drawPixelRoom(ctx, SCENE_W, SCENE_H, liftBounds, floorPatternLift, '');
    const a = { x: ax, y: 160, facing: p > 5.4 ? 'left' : 'right', frame: frameAt(t, 9), moving: walking || hop > 0 };
    const b = { x: bx, y: 160, facing: p > 5.4 ? 'right' : 'left', frame: frameAt(t, 9), moving: walking || hop > 0 };
    await drawCharacter(ctx, a, 88, character, hop);
    await drawCharacter(ctx, b, 88, FRIEND, hop);
    if (p > 2.2 && p < 3.6) drawSpeechBubble(ctx, 'Hi!', ax, 160 - 88 - 18, p - 2.2);
    if (p > 3.4 && p < 5) drawSpeechBubble(ctx, 'Hello!', bx, 160 - 88 - 18 - hop, p - 3.4);
    pill(ctx, '2 ONLINE', 10, 10 + 36, true);
  }

  // Card 04: a player walks up to the professor and talks
  async function drawProfessorScene(def, t) {
    const { ctx } = def;
    const L = 8, p = t % L, profX = 272, endX = 178;
    const walk = ease(seg(p, 0, 2.2)), back = ease(seg(p, 7, 8));
    const px = p < 7 ? lerp(60, endX, walk) : lerp(endX, 60, back);
    const walking = p < 2.2 || p >= 7;
    drawPixelRoom(ctx, SCENE_W, SCENE_H, liftBounds, floorPatternLift, '');
    const prof = { x: profX, y: 158, facing: 'left', frame: 0, moving: false };
    const me = { x: px, y: 160, facing: p >= 7 ? 'left' : 'right', frame: frameAt(t, 9), moving: walking };
    await drawCharacter(ctx, prof, 88, character, 0, true);
    await drawCharacter(ctx, me, 88, character);
    if (p > 2.4 && p < 3.6) {                          // "Press E" prompt
      const press = p > 3.2 ? 1 : 0;
      ctx.save();
      ctx.fillStyle = '#04142f'; ctx.fillRect(profX - 38, 24, 76, 24);
      ctx.fillStyle = press ? '#ffd23f' : '#ffe58a'; ctx.fillRect(profX - 35, 27, 70, 18);
      ctx.fillStyle = '#04142f'; ctx.font = '700 11px Silkscreen, "Courier New", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('PRESS E', profX, 37);
      ctx.restore();
    }
    if (p > 3.6 && p < 5.4) drawSpeechBubble(ctx, 'Good morning!', profX, 158 - 88 - 4, p - 3.6);
    if (p > 5 && p < 6.9) drawSpeechBubble(ctx, 'Hello, Professor!', px, 160 - 88 - 4, p - 5, -10);
  }

  // Card 05: two players playing tag
  const tagInit = () => ({
    a: { x: 90, y: 150, vx: 1, vy: 0, facing: 'right', frame: 0 },
    b: { x: 260, y: 150, vx: -1, vy: 0, facing: 'left', frame: 0 },
    itIsA: true, pause: 0, immune: 1.2, popAge: 9, wander: 0, last: null
  });
  const TAG_BOUNDS = { left: 46, right: 314, top: 122, bottom: 172 };
  async function drawTagScene(def, t) {
    const { ctx } = def;
    if (!def.state) def.state = tagInit();
    const st = def.state;
    const dt = st.last === null ? 0 : Math.min(t - st.last, .05);
    st.last = t;
    const chaser = st.itIsA ? st.a : st.b, runner = st.itIsA ? st.b : st.a;
    st.popAge += dt;
    if (st.pause > 0) st.pause -= dt;
    else if (dt) {
      st.immune -= dt;
      // chaser heads for the runner
      const dx = runner.x - chaser.x, dy = runner.y - chaser.y, dist = Math.hypot(dx, dy) || 1;
      chaser.x += dx / dist * 92 * dt; chaser.y += dy / dist * 92 * dt; chaser.facing = dx < 0 ? 'left' : 'right';
      // runner flees, curving along the walls
      const fx = runner.x - chaser.x, fy = runner.y - chaser.y, fd = Math.hypot(fx, fy) || 1;
      let tx = fx / fd, ty = fy / fd;
      st.wander += dt;
      tx += Math.cos(st.wander * 2.1) * .5; ty += Math.sin(st.wander * 1.7) * .5;
      if (runner.x < TAG_BOUNDS.left + 30) tx += 1.4; if (runner.x > TAG_BOUNDS.right - 30) tx -= 1.4;
      if (runner.y < TAG_BOUNDS.top + 8) ty += 1.4; if (runner.y > TAG_BOUNDS.bottom - 8) ty -= 1.4;
      const tl = Math.hypot(tx, ty) || 1;
      runner.x += tx / tl * 116 * dt; runner.y += ty / tl * 116 * dt; runner.facing = tx < 0 ? 'left' : 'right';
      [chaser, runner].forEach(c => { c.x = clamp(c.x, TAG_BOUNDS.left, TAG_BOUNDS.right); c.y = clamp(c.y, TAG_BOUNDS.top, TAG_BOUNDS.bottom); });
      // a touch: swap who is "it" and freeze for a moment
      if (st.immune <= 0 && Math.hypot(runner.x - chaser.x, (runner.y - chaser.y) * 1.6) < 34) {
        st.itIsA = !st.itIsA; st.pause = .7; st.popAge = 0; st.immune = 2.2;
        // push the new runner away so the swap is readable
        const newRunner = st.itIsA ? st.b : st.a, newChaser = st.itIsA ? st.a : st.b;
        const away = newRunner.x >= (TAG_BOUNDS.left + TAG_BOUNDS.right) / 2 ? -1 : 1;   // new runner dashes toward the roomier side
        newChaser.x = clamp(newRunner.x - away * 70, TAG_BOUNDS.left, TAG_BOUNDS.right);
        newChaser.y = clamp(newRunner.y, TAG_BOUNDS.top, TAG_BOUNDS.bottom);
        newRunner.x = clamp(newRunner.x, TAG_BOUNDS.left + 20, TAG_BOUNDS.right - 20);
      }
    }
    const moving = st.pause <= 0;
    st.a.frame = (st.a.frame + dt * (moving ? 14 : 0)) % 5; st.b.frame = (st.b.frame + dt * (moving ? 14 : 0)) % 5;
    drawPixelRoom(ctx, SCENE_W, SCENE_H, liftBounds, floorPatternLift, '');
    const order = [{ c: st.a, cfg: character, name: character.name || 'Player', isIt: st.itIsA }, { c: st.b, cfg: FRIEND, name: 'Friend', isIt: !st.itIsA }].sort((m, n) => m.c.y - n.c.y);
    for (const m of order) {
      await drawCharacter(ctx, { x: m.c.x, y: m.c.y, facing: m.c.facing, frame: m.c.frame, moving }, 80, m.cfg);
      const top = m.c.y - 80 + 6;
      if (m.isIt) {   // red pixel arrow over the chaser, no text
        const ax = Math.round(m.c.x), ay = Math.round(top - 18 + Math.sin(t * 6) * 2);
        ctx.save();
        const px = (dx, dy, w) => ctx.fillRect(ax + dx, ay + dy, w, 3);
        ctx.fillStyle = '#04142f';   // outline
        px(-5, -3, 13); px(-5, 0, 13); px(-5, 3, 13); px(-8, 6, 19); px(-5, 9, 13); px(-2, 12, 7); px(1, 15, 1);
        ctx.fillStyle = '#ff3b3b';   // fill
        px(-3, -1, 9); px(-3, 2, 9); px(-6, 5, 15); px(-3, 8, 9); px(0, 11, 3);
        ctx.restore();
      }
    }
    if (st.popAge < .9) {
      const x = (st.a.x + st.b.x) / 2, s = 1 + Math.sin(Math.min(1, st.popAge / .2) * Math.PI) * .25;
      ctx.save(); ctx.translate(x, 52); ctx.scale(s, s); ctx.rotate(-.1);
      ctx.fillStyle = '#020b1d'; ctx.fillRect(-36, -14, 72, 28);
      ctx.fillStyle = '#ffc928'; ctx.fillRect(-33, -11, 66, 22);
      ctx.fillStyle = '#04162f'; ctx.font = '700 14px Silkscreen, "Courier New", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('TAG!', 0, 1);
      ctx.restore();
    }
  }

  const sceneDraw = { sceneExplore: drawExploreScene, sceneCustomize: drawCustomizeScene, sceneMultiplayer: drawMultiplayerScene, sceneProfessor: drawProfessorScene, sceneTag: drawTagScene };
  async function drawFeatureScenes(now) {
    const t = now / 1000;
    await Promise.all(sceneDefs.filter(d => d.visible).map(d => sceneDraw[d.id](d, t)));
  }

  /* ---------- horizontal features showcase ---------- */
  const track = document.getElementById('featureTrack');
  const featPrev = document.getElementById('featPrev');
  const featNext = document.getElementById('featNext');
  const featDots = document.getElementById('featDots');
  const featCount = document.getElementById('featCount');
  const cards = [...track.querySelectorAll('.feature-card')];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const dots = cards.map((card, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'step-dot';
    dot.setAttribute('aria-label', `Go to feature ${i + 1} of ${cards.length}`);
    dot.addEventListener('click', () => track.scrollTo({ left: Math.min(i * cardStep(), track.scrollWidth - track.clientWidth), behavior: reduceMotion.matches ? 'auto' : 'smooth' }));
    featDots.appendChild(dot);
    return dot;
  });

  function cardStep() {
    return cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : track.clientWidth;
  }
  function updateShowcase() {
    const max = track.scrollWidth - track.clientWidth;
    const left = track.scrollLeft;
    const index = clamp(Math.round(left / cardStep()), 0, cards.length - 1);
    const atEnd = left >= max - 2;
    const shown = atEnd ? cards.length : index + 1;
    featPrev.disabled = left <= 2;
    featNext.disabled = atEnd;
    featCount.textContent = `${String(shown).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
    dots.forEach((dot, i) => {
      dot.classList.toggle('is-active', i === shown - 1);
      dot.classList.toggle('is-past', i < shown - 1);
      if (i === shown - 1) dot.setAttribute('aria-current', 'true'); else dot.removeAttribute('aria-current');
    });
  }
  function scrollShowcase(direction) {
    track.scrollTo({ left: track.scrollLeft + direction * cardStep(), behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  }
  featPrev.addEventListener('click', () => scrollShowcase(-1));
  featNext.addEventListener('click', () => scrollShowcase(1));
  track.addEventListener('scroll', updateShowcase, { passive: true });
  window.addEventListener('resize', updateShowcase);

  // Mouse drag-to-scroll (touch and trackpads already scroll natively).
  let drag = null;
  track.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    drag = { x: event.clientX, left: track.scrollLeft, moved: false, id: event.pointerId };
  });
  window.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 5) return;
    if (!drag.moved) { drag.moved = true; track.classList.add('dragging'); }
    track.scrollLeft = drag.left - dx;
  });
  function endDrag() {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    track.classList.remove('dragging');
    if (moved) track.scrollTo({ left: Math.round(track.scrollLeft / cardStep()) * cardStep(), behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  }
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  track.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') { event.preventDefault(); scrollShowcase(1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); scrollShowcase(-1); }
  });
  updateShowcase();

  // Only animate the lift card while it is actually on screen.
  new IntersectionObserver(entries => { liftVisible = entries.some(entry => entry.isIntersecting); }, { root: track, threshold: 0.05 })
    .observe(liftFeatureCanvas);

  async function frame(now) {
    const dt = Math.min((now - lastTime) / 1000, .04);
    lastTime = now;
    try { await Promise.all([drawPreview(dt, now), drawDemo(dt), drawLiftFeature(now), drawFeatureScenes(now)]); } catch { /* Keep later frames running if an asset is late. */ }
    requestAnimationFrame(frame);
  }
  resetDemo();
  requestAnimationFrame(frame);
  // ---------- hero: random NPC students wandering across the background ----------
  // Students walk behind the night shade. Hover one and it stops, turns to you and lights up;
  // click it for a hop, floating hearts and a little speech bubble.
  (function heroCrowd() {
    const canvas = document.getElementById('heroCrowd');
    const fxCanvas = document.getElementById('heroFx');
    if (!canvas) return;
    const hero = canvas.parentElement;
    const ctx = canvas.getContext('2d');
    const fx = fxCanvas ? fxCanvas.getContext('2d') : null;
    const motionOff = window.matchMedia('(prefers-reduced-motion: reduce)');
    const rand = (min, max) => min + Math.random() * (max - min);
    const pick = list => list[Math.floor(Math.random() * list.length)];
    const LANES = 5;
    const SAYINGS = ['Hi there!', 'Hello!', 'Go STI!', 'Hehe!', 'Wanna play?', 'Nice day!', 'Hi, friend!', 'Yay!'];
    const HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
    const STAR = ['..X..', '.XXX.', 'XXXXX', '.XXX.', '..X..'];
    let W = 0, H = 0, running = false, onScreen = true, last = 0;
    let hoverNpc = null, pointerX = 0;
    const crowd = [];
    const particles = [];

    function resize() {
      const rect = hero.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width; H = rect.height;
      [canvas, fxCanvas].forEach(cv => {
        if (!cv) return;
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
        const c = cv.getContext('2d');
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.imageSmoothingEnabled = false;
      });
      const wanted = W < 700 ? 3 : 5;   // never more than 5 students in the frame
      while (crowd.length < wanted) crowd.push(newStudent(true, crowd.length));
      crowd.length = wanted;
      if (motionOff.matches) draw();
    }

    // Students walk on lanes spread up the grass; the skyline covers their feet at the bottom.
    function footOf(npc) {
      const band = Math.max(90, Math.min(270, H * 0.32));
      return Math.round(H - 34 - (1 - npc.depth) * band);   // depth 0 = back lane, 1 = front lane
    }
    function sizeOf(npc) {
      const base = Math.max(W < 700 ? 110 : 150, Math.min(260, W * 0.125));
      return Math.max(3, Math.round(base * (0.78 + 0.22 * npc.depth) / 32)) * 32;
    }

    function newStudent(scatter, index) {
      // each student takes a lane nobody else is using, so they are spread out vertically
      const used = new Set(crowd.filter((n, i) => n && i !== index).map(n => n.lane));
      const free = [...Array(LANES).keys()].filter(l => !used.has(l));
      const lane = pick(free.length ? free : [...Array(LANES).keys()]);
      const depth = Math.max(0, Math.min(1, lane / (LANES - 1) + rand(-0.05, 0.05)));
      const gender = Math.random() < 0.5 ? 'male' : 'female';
      const uniform = pick(UNIFORMS);
      const npc = {
        lane, depth,
        dir: Math.random() < 0.5 ? 1 : -1,
        speed: rand(34, 82),
        frame: Math.random() * 5,
        x: scatter ? rand(0, W) : 0,
        wait: scatter ? 0 : rand(0.2, 3.5),
        pause: 0,
        ready: false, head: null, bodies: [],
        hover: false, look: 0, t: Math.random() * 6,
        hop: -1, bubble: null, sparkle: 0
      };
      Promise.all([
        loadImage(asset(pick(HEADS[gender]).file)),
        ...uniform[gender].map(file => loadImage(characterAsset(file, gender)))
      ]).then(([head, ...bodies]) => { npc.head = head; npc.bodies = bodies; npc.ready = true; }).catch(() => null);
      if (!scatter) npc.x = npc.dir === 1 ? -200 : W + 200;
      return npc;
    }

    function respawn(index) {
      if (crowd[index] === hoverNpc) hoverNpc = null;
      crowd[index] = newStudent(false, index);
    }

    // ----- pixel particles (hearts and sparkles) -----
    function burst(x, y, kind, count, spread) {
      for (let i = 0; i < count; i++) {
        const heart = kind === 'heart' || (kind === 'mix' && Math.random() < 0.6);
        particles.push({
          x: x + rand(-spread, spread), y: y + rand(-spread * 0.4, spread * 0.4),
          vx: rand(-45, 45), vy: -rand(55, 130),
          life: rand(0.9, 1.5), age: 0, sway: rand(0, 6),
          heart, px: heart ? pick([3, 4]) : pick([2, 3]),
          color: heart ? pick(['#ff6b8b', '#ff9ebb', '#ff4f7a']) : pick(['#ffe58a', '#ffffff', '#ffd23f'])
        });
      }
    }
    function drawPixels(c, pattern, x, y, px) {
      for (let r = 0; r < pattern.length; r++)
        for (let q = 0; q < pattern[r].length; q++)
          if (pattern[r][q] === 'X') c.fillRect(Math.round(x + q * px), Math.round(y + r * px), px, px);
    }

    // ----- interaction -----
    function hitTest(event) {
      // ignore the text and buttons so they stay readable and clickable
      if (event.target.closest && event.target.closest('a, button, h1, p, img')) return null;
      const rect = hero.getBoundingClientRect();
      const x = event.clientX - rect.left, y = event.clientY - rect.top;
      const list = crowd.filter(n => n.ready && n.wait <= 0 && n.x > 0 && n.x < W).sort((a, b) => b.depth - a.depth);
      return list.find(n => {
        const size = sizeOf(n), foot = footOf(n);
        return Math.abs(x - n.x) < size * 0.34 && y > foot - size * 0.82 && y < foot + size * 0.1;
      }) || null;
    }
    function onMove(event) {
      pointerX = event.clientX - hero.getBoundingClientRect().left;
      hoverNpc = event.pointerType === 'touch' ? null : hitTest(event);
      hero.style.cursor = hoverNpc ? 'pointer' : '';
    }
    function onDown(event) {
      const npc = hitTest(event);
      if (!npc) return;
      const rect = hero.getBoundingClientRect();
      npc.look = event.clientX - rect.left < npc.x ? -1 : 1;
      npc.hop = 0;
      npc.pause = 1.9;
      npc.bubble = { text: pick(SAYINGS), age: 0 };
      const size = sizeOf(npc);
      burst(npc.x, footOf(npc) - size * 0.98, 'star', 8, size * 0.22);
    }
    function onLeave() { hoverNpc = null; hero.style.cursor = ''; }
    if (fx && !motionOff.matches) {
      hero.addEventListener('pointermove', onMove);
      hero.addEventListener('pointerdown', onDown);
      hero.addEventListener('pointerleave', onLeave);
    }

    // ----- update -----
    function update(dt) {
      crowd.forEach((npc, i) => {
        npc.t += dt;
        npc.hover = npc === hoverNpc;
        if (npc.hover) {
          npc.look = pointerX < npc.x ? -1 : 1;
          npc.pause = Math.max(npc.pause, 0.35);            // stand still while you hover
          npc.sparkle -= dt;
          if (npc.sparkle <= 0) {
            npc.sparkle = 0.16;
            const size = sizeOf(npc);
            burst(npc.x, footOf(npc) - size * 0.75, 'star', 1, size * 0.3);
            particles[particles.length - 1].vy *= 0.35;
          }
        }
        if (npc.hop >= 0) { npc.hop += dt / 0.62; if (npc.hop >= 1) npc.hop = -1; }
        if (npc.bubble) { npc.bubble.age += dt; if (npc.bubble.age > 2.3) npc.bubble = null; }
        if (npc.wait > 0) { npc.wait -= dt; return; }
        const size = sizeOf(npc);
        if (npc.pause > 0) { npc.pause -= dt; return; }
        npc.look = 0;
        npc.x += npc.dir * npc.speed * dt;
        npc.frame = (npc.frame + dt * npc.speed / 8) % 5;
        // sometimes a student stops for a moment, then carries on (never while half off-screen)
        if (npc.x > size && npc.x < W - size && Math.random() < dt * 0.1) npc.pause = rand(1, 3);
        // slowly drift to a new pace now and then
        if (Math.random() < dt * 0.15) npc.speed = Math.max(30, Math.min(90, npc.speed + rand(-14, 14)));
        // walked out of the frame: a new random student will come in later
        if ((npc.dir === 1 && npc.x > W + size) || (npc.dir === -1 && npc.x < -size)) respawn(i);
      });
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age += dt;
        if (p.age >= p.life) { particles.splice(i, 1); continue; }
        p.x += (p.vx + Math.sin(p.age * 6 + p.sway) * 22) * dt;
        p.y += p.vy * dt;
        p.vy *= 0.985;
      }
    }

    // ----- draw -----
    function drawNpc(c, npc, lift = 0, sx = 1, sy = 1) {
      const size = sizeOf(npc);
      const idle = npc.pause > 0 || npc.hover || npc.hop >= 0;
      const body = npc.bodies[idle ? 0 : Math.floor(npc.frame) % npc.bodies.length];
      const foot = footOf(npc);
      const facing = npc.look || npc.dir;
      c.fillStyle = `rgba(4,20,47,${Math.max(0.16, 0.34 - lift / size * 0.5)})`;
      c.beginPath();
      c.ellipse(Math.round(npc.x), foot + size * 0.08, size * 0.24 * (1 - lift / size * 0.4), size * 0.075, 0, 0, Math.PI * 2);
      c.fill();
      c.save();
      c.translate(Math.round(npc.x), Math.round(foot - lift + size * 0.14));
      c.scale(sx * (facing === -1 ? -1 : 1), sy);
      c.drawImage(npc.head, -size / 2, -size, size, size);
      c.drawImage(body, -size / 2, -size, size, size);
      c.restore();
    }

    function motionOf(npc) {
      // returns [lift, scaleX, scaleY] for the hop (squash and stretch) and the gentle hover bob
      const size = sizeOf(npc);
      if (npc.hop >= 0) {
        const t = npc.hop;
        if (t < 0.14) { const k = t / 0.14; return [0, 1 + 0.14 * k, 1 - 0.16 * k]; }              // crouch
        if (t < 0.82) { const k = (t - 0.14) / 0.68; return [Math.sin(Math.PI * k) * size * 0.34, 0.94, 1.1]; } // jump
        const k = (t - 0.82) / 0.18; return [0, 1.12 - 0.12 * k, 0.88 + 0.12 * k];                    // landing squish
      }
      if (npc.hover) return [Math.abs(Math.sin(npc.t * 7)) * size * 0.035, 1.05, 1.05];
      return [0, 1, 1];
    }

    function drawBubble(npc) {
      const b = npc.bubble;
      const size = sizeOf(npc);
      const [lift] = motionOf(npc);
      const pop = Math.min(1, b.age / 0.18);
      const scale = pop < 1 ? 0.4 + 0.6 * (1 + 2.7 * Math.pow(pop - 1, 3) + 1.7 * Math.pow(pop - 1, 2)) : 1;
      const fade = b.age > 1.9 ? Math.max(0, 1 - (b.age - 1.9) / 0.4) : 1;
      const fs = W < 700 ? 11 : 15;
      fx.save();
      fx.font = `700 ${fs}px Silkscreen, "Courier New", monospace`;
      fx.textAlign = 'center'; fx.textBaseline = 'middle';
      const tw = Math.ceil(fx.measureText(b.text).width), bw = tw + 22, bh = fs + 18;
      const bx = Math.max(bw / 2 + 6, Math.min(W - bw / 2 - 6, npc.x));
      const by = footOf(npc) - size * 0.9 - lift - bh / 2 - 6;
      fx.globalAlpha = fade;
      fx.translate(bx, by + bh / 2); fx.scale(scale, scale); fx.translate(-bx, -(by + bh / 2));
      fx.fillStyle = '#04142f';
      fx.fillRect(bx - bw / 2 - 3, by - 3, bw + 6, bh + 6);
      fx.fillStyle = '#ffffff';
      fx.fillRect(bx - bw / 2, by, bw, bh);
      fx.fillStyle = '#04142f';                                   // little tail
      const tx = Math.max(bx - bw / 2 + 12, Math.min(bx + bw / 2 - 12, npc.x));
      fx.fillRect(tx - 6, by + bh + 3, 12, 4); fx.fillRect(tx - 3, by + bh + 7, 6, 4);
      fx.fillStyle = '#ffffff';
      fx.fillRect(tx - 3, by + bh, 6, 3); fx.fillRect(tx - 3 + 0, by + bh + 3, 6, 4);
      fx.fillStyle = '#0b2a6a';
      fx.fillText(b.text, bx, by + bh / 2 + 1);
      fx.restore();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (fx) fx.clearRect(0, 0, W, H);
      const shown = crowd.filter(n => n.ready && n.wait <= 0).sort((a, b) => a.depth - b.depth);
      shown.forEach(npc => {
        const active = fx && (npc.hover || npc.hop >= 0);
        if (active) return;                                        // drawn bright, above the shade, below
        drawNpc(ctx, npc);
      });
      if (!fx) return;
      shown.forEach(npc => {
        if (!(npc.hover || npc.hop >= 0)) return;
        const size = sizeOf(npc), foot = footOf(npc);
        const [lift, sx, sy] = motionOf(npc);
        drawNpc(fx, npc, lift, sx, sy);
      });
      particles.forEach(p => {
        const a = Math.min(1, (p.life - p.age) / 0.35);
        fx.globalAlpha = Math.max(0, a);
        fx.fillStyle = '#04142f';                                  // dark pixel outline keeps them visible on grass
        drawPixels(fx, p.heart ? HEART : STAR, p.x - 1, p.y, p.px);
        fx.fillStyle = p.color;
        drawPixels(fx, p.heart ? HEART : STAR, p.x, p.y, p.px);
      });
      fx.globalAlpha = 1;
      shown.forEach(npc => { if (npc.bubble) drawBubble(npc); });
    }

    function tick(now) {
      if (!running) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      update(dt);
      draw();
      requestAnimationFrame(tick);
    }
    function sync() {
      const shouldRun = onScreen && !document.hidden && !motionOff.matches;
      if (shouldRun && !running) { running = true; last = performance.now(); requestAnimationFrame(tick); }
      if (!shouldRun) { running = false; if (motionOff.matches) draw(); }
    }

    resize();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', sync);
    motionOff.addEventListener?.('change', sync);
    new IntersectionObserver(entries => { onScreen = entries.some(e => e.isIntersecting); sync(); }).observe(hero);
    sync();
  })();
})();
