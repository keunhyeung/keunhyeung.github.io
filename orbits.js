/* Fine orbital lines for the hero. All geometry is in CSS pixels. */
(function () {
  "use strict";
  const hero = document.querySelector(".hero");
  if (!hero) return;

  const canvas = document.createElement("canvas");
  canvas.className = "hero-orbits";
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, {
    position: "absolute", inset: "0", width: "100%", height: "100%",
    pointerEvents: "none"
  });
  hero.prepend(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) { canvas.remove(); return; }

  const motion = hero.querySelector(".motion");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const stars = document.createElement("canvas");
  const starCtx = stars.getContext("2d");
  let width = 0, height = 0, ratio = 1, frame = 0, last = 0;
  let elapsed = 0, visible = true, dirty = true;
  let pointerX = 0, pointerY = 0, shiftX = 0, shiftY = 0;
  const tau = Math.PI * 2;

  // A repeatable field stays in place when the scene is resized.
  function randomGenerator(seed) {
    return function () {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function paintStars() {
    const random = randomGenerator(74183);
    starCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const count = Math.min(1200, Math.round(width * height / 850));
    for (let i = 0; i < count; i++) {
      const x = random() * width, y = random() * height;
      const quiet = x < width * .56 && y > height * .22 && y < height * .79;
      const alpha = (.09 + random() ** 3 * .6) * (quiet ? .37 : 1);
      const radius = .28 + random() ** 4 * .68;
      starCtx.fillStyle = "rgba(207,216,229," + alpha + ")";
      starCtx.beginPath();
      starCtx.arc(x, y, radius, 0, tau);
      starCtx.fill();
    }
  }

  function resize() {
    const rect = hero.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    ratio = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = stars.width = Math.round(width * ratio);
    canvas.height = stars.height = Math.round(height * ratio);
    paintStars();
    dirty = true;
    schedule();
  }

  // Tilted ellipses use a shear so their sweep adapts to wide and narrow heroes.
  function orbitPoint(t, band, phase) {
    const mobile = width <= 740;
    const cx = mobile ? .53 : .75;
    const cy = mobile ? .704 : .52;
    const rx = (mobile ? .82 : 1.02) + band * .014;
    const ry = (mobile ? .187 : .258) + band * .011;
    const x = cx + rx * Math.cos(t);
    const slope = mobile ? .19 : .10 + band * .055;
    const y = cy + ry * Math.sin(t) - (x - cx) * slope
      + (mobile ? 0 : .035 * Math.cos(t * 3 + band * .24 + phase * .4));
    return [
      x * width + shiftX * (2 + band * .19),
      y * height + shiftY * (2 + band * .19) + Math.sin(phase + band * .35) * height * .008
    ];
  }

  function drawOrbit(band, phase) {
    const steps = 180;
    const gradient = ctx.createLinearGradient(0, 0, width, height * .2);
    gradient.addColorStop(0, "rgba(174,188,204,.10)");
    gradient.addColorStop(.35, "rgba(174,188,204,.12)");
    gradient.addColorStop(.64, "rgba(196,206,219,.37)");
    gradient.addColorStop(.84, "rgba(220,228,237,.57)");
    gradient.addColorStop(1, "rgba(175,189,207,.24)");
    ctx.strokeStyle = gradient;
    ctx.lineWidth = band === 0 ? .85 : .55;
    ctx.globalAlpha = band % 3 === 0 ? .90 : .58;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const p = orbitPoint(tau * i / steps, band, phase);
      if (i === 0) ctx.moveTo(p[0], p[1]);
      else ctx.lineTo(p[0], p[1]);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawParticle(t, band, phase, warm) {
    const p = orbitPoint(t, band, phase);
    if (p[0] < 0 || p[0] > width || p[1] < 0 || p[1] > height) return;
    ctx.fillStyle = warm ? "rgba(255,139,67,.84)" : "rgba(226,235,246,.78)";
    ctx.beginPath();
    ctx.arc(p[0], p[1], warm ? 2.25 : 1.7, 0, tau);
    ctx.fill();
  }

  function draw() {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(stars, 0, 0, width, height);
    const phase = elapsed * .00014;
    for (let band = 0; band < 9; band++) drawOrbit(band, phase);
    for (let i = 0; i < 26; i++) {
      const t = (i * 2.39996 + phase * (.18 + (i % 3) * .035)) % tau;
      drawParticle(t, (i * 5) % 9, phase, i % 3 === 0);
    }
    dirty = false;
  }

  function isPaused() {
    return reduced.matches || (motion && motion.classList.contains("stopped"));
  }

  function tick(now) {
    frame = 0;
    if (!visible || document.hidden) { last = 0; return; }
    if (isPaused()) {
      last = 0;
      shiftX = shiftY = 0;
      if (dirty) draw();
      return;
    }
    if (!last) last = now;
    // Limit drawing to roughly 30 fps; retain elapsed time between frames.
    if (now - last >= 33) {
      elapsed += Math.min(now - last, 100);
      last = now;
      shiftX += (pointerX - shiftX) * .08;
      shiftY += (pointerY - shiftY) * .08;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }

  function schedule() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }

  hero.addEventListener("pointermove", function (event) {
    if (isPaused() || event.pointerType === "touch") return;
    const rect = hero.getBoundingClientRect();
    pointerX = ((event.clientX - rect.left) / rect.width - .5) * 2;
    pointerY = ((event.clientY - rect.top) / rect.height - .5) * 2;
  }, { passive: true });
  hero.addEventListener("pointerleave", function () {
    pointerX = pointerY = 0;
  }, { passive: true });

  function refreshMotion() {
    dirty = true;
    last = 0;
    schedule();
  }
  if (motion) new MutationObserver(refreshMotion).observe(motion, {
    attributes: true, attributeFilter: ["class"]
  });
  reduced.addEventListener("change", refreshMotion);
  document.addEventListener("visibilitychange", function () {
    last = 0;
    if (document.hidden && frame) { cancelAnimationFrame(frame); frame = 0; }
    else schedule();
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      last = 0;
      if (!visible && frame) { cancelAnimationFrame(frame); frame = 0; }
      else schedule();
    }).observe(hero);
  }
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(hero);
  else window.addEventListener("resize", resize, { passive: true });
  resize();
})();
