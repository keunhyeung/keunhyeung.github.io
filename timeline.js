(() => {
  'use strict';
  const timeline = document.querySelector('.timeline');
  const track = timeline?.querySelector('.track');
  if (!track) return;
  const links = [...track.querySelectorAll('a[href^="#"]')];
  const sections = links.map(link => document.getElementById(link.hash.slice(1)));
  if (links.length < 2 || sections.some(section => !section)) return;

  let active = -1;
  let frame = 0;
  let pointer = null;
  let preview = -1;
  let suppressClick = false;
  let locked = false;
  let settleTimer;
  const clamp = n => Math.max(0, Math.min(1, n));

  function setActive(index) {
    if (active === index) return;
    active = index;
    links.forEach((link, i) => {
      if (i === index) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  function offset() {
    return Math.ceil(timeline.getBoundingClientRect().height) + 16;
  }

  function measure() {
    frame = 0;
    document.documentElement.style.setProperty('--timeline-offset', `${offset()}px`);
    const line = offset() + 16;
    const tops = sections.map(section => section.getBoundingClientRect().top);
    let index = 0;
    while (index + 1 < tops.length && tops[index + 1] <= line + 1) index++;
    let position = index;
    if (index < tops.length - 1 && tops[index] <= line) {
      position += clamp((line - tops[index]) / Math.max(1, tops[index + 1] - tops[index]));
    }
    if (pointer?.scrubbing) {
      track.style.setProperty('--progress', String(preview / (links.length - 1)));
    } else {
      track.style.setProperty('--progress', String(position / (links.length - 1)));
      if (!locked) setActive(index);
    }
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(measure);
  }

  function releaseLockSoon() {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => { locked = false; schedule(); }, 200);
  }

  function navigate(index) {
    locked = true;
    setActive(index);
    if (location.hash !== links[index].hash) location.hash = links[index].hash;
    else sections[index].scrollIntoView({ block: 'start' });
    releaseLockSoon();
  }

  function nearest(clientX) {
    let best = 0;
    let distance = Infinity;
    links.forEach((link, i) => {
      const rect = link.getBoundingClientRect();
      const d = Math.abs(clientX - (rect.left + rect.width / 2));
      if (d < distance) { distance = d; best = i; }
    });
    return best;
  }

  function showPreview(index) {
    if (preview === index) return;
    preview = index;
    links.forEach((link, i) => link.classList.toggle('is-preview', i === index));
    track.style.setProperty('--progress', String(index / (links.length - 1)));
  }

  function clearPreview() {
    links.forEach(link => link.classList.remove('is-preview'));
    track.classList.remove('is-scrubbing');
    preview = -1;
  }

  track.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, scrubbing: false };
  });
  window.addEventListener('pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    const dx = Math.abs(event.clientX - pointer.x);
    const dy = Math.abs(event.clientY - pointer.y);
    if (!pointer.scrubbing && event.pointerType === 'mouse' && dx > 5 && dx > dy) {
      pointer.scrubbing = true;
      track.classList.add('is-scrubbing');
      track.setPointerCapture(event.pointerId);
    }
    if (pointer.scrubbing) {
      event.preventDefault();
      showPreview(nearest(event.clientX));
    }
  }, { passive: false });
  window.addEventListener('pointerup', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    const wasScrubbing = pointer.scrubbing;
    const index = wasScrubbing ? nearest(event.clientX) : -1;
    pointer = null;
    clearPreview();
    if (wasScrubbing) {
      suppressClick = true;
      navigate(index);
    }
    schedule();
  });
  window.addEventListener('pointercancel', () => {
    pointer = null;
    clearPreview();
    schedule();
  });
  track.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (suppressClick) { suppressClick = false; event.preventDefault(); return; }
    const link = event.target.closest('a');
    const index = link ? links.indexOf(link) : nearest(event.clientX);
    if (index < 0) return;
    event.preventDefault();
    navigate(index);
  });
  window.addEventListener('scroll', () => {
    if (locked) releaseLockSoon();
    schedule();
  }, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('load', schedule);
  window.addEventListener('hashchange', schedule);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(schedule);
    observer.observe(timeline);
    sections.forEach(section => observer.observe(section));
  }
  measure();
})();
