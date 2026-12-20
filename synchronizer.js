(() => {
  'use strict';
  const plate = document.querySelector('.gear-art');
  const canvas = plate?.querySelector('canvas');
  const toggle = plate?.querySelector('.motion');
  const draw = window.drawSynchronizer;
  if (!canvas || !toggle || !draw) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const labels = [...plate.querySelectorAll('.gear-note')];
  // The closing drawing at the end of the page. Its motion is CSS; this script starts it and can hold it.
  const bridge = document.querySelector('.bridge');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let active = !reduce.matches;
  let visible = false;
  let clock = 0;
  let last = null;
  let ticket = 0;
  const cycle = 9.6;
  // How far each big gear travels toward the ring. Both come up until they all but touch it, then move
  // the last bit (seat): the ring slides into the silver gear's socket, and the blue gear's hub into the
  // ring. The blue gear itself stays further away, since any closer it would hide the ring.
  const reach = [260, 141], seat = [20, 16];
  // How much of its gear's travel each label follows. The silver gear's label stops short, sliding back
  // along the gear's rim, so that with the gears joined its arrow keeps clear of the middle label.
  const follow = [.82, 1, 1];
  const clamp = (start, end, t) => Math.max(0, Math.min(1, (t - start) / (end - start)));
  const step = (start, end, t) => {
    const a = clamp(start, end, t);
    return a * a * a * (10 + a * (6 * a - 15));
  };
  // The area under step() up to time t.
  const area = (start, end, t) => {
    const a = clamp(start, end, t);
    return (end - start) * a * a * a * a * (2.5 + a * (a - 3)) + Math.max(0, t - end);
  };
  // The ring turns at a steady speed. The silver gear runs slower and the blue one faster until they
  // are in step. slip is the time spent out of step; in one cycle the silver gear falls behind by
  // exactly 11 of the ring's 40 outer teeth and the blue gear gains 9 of its 32 inner teeth. Each starts
  // at the angle that lines its teeth up at contact.
  const speed = 0.70, lock = [1.65, 3.4, 6.5, 8.35];
  const pitch = [2 * Math.PI / 40, 2 * Math.PI / 32];
  const slipAt = t => t - area(lock[0], lock[1], t) + area(lock[2], lock[3], t);
  const slipPerCycle = slipAt(cycle);
  const lag = 11 * pitch[0] / slipPerCycle, lead = 9 * pitch[1] / slipPerCycle;
  const start = [lag * slipAt(lock[1]) % pitch[0], -lead * slipAt(lock[1]) % pitch[1]];

  function render(dt) {
    clock += dt;
    const turns = Math.floor(clock / cycle), t = clock - turns * cycle;
    const join = (a,b,c,d) => step(a,b,t) - step(c,d,t);
    // The big gears approach the stationary middle ring along the shaft, stopping short of it.
    const approach = join(1.25,3.9,6.25,8.9);
    const seated = join(3.45,4.05,5.95,6.5);
    const shifts = [reach[0]*approach + seat[0]*seated, 0, -reach[1]*approach - seat[1]*seated];
    const locked = join(...lock);
    const slip = turns*slipPerCycle + slipAt(t), turn = speed*clock;
    const angle = [turn - lag*slip + start[0], turn, turn + lead*slip + start[1]];
    ctx.clearRect(0,0,1100,760);
    draw(ctx,angle,shifts,locked);
    labels.forEach((g,i) => {
      const x=shifts[i]*follow[i];
      g.setAttribute('transform', 'translate('+x+' '+(-.2*x)+')');
    });
  }
  function resize() {
    const width = Math.min(plate.clientWidth,plate.clientHeight*1100/760);
    if (!width) return;
    const scale = Math.min(1.65, width * Math.min(3,Math.max(2,devicePixelRatio)) / 1100);
    canvas.width = Math.round(1100*scale);
    canvas.height = Math.round(760*scale);
    ctx.setTransform(canvas.width/1100,0,0,canvas.height/760,0,0);
    render(0);
    plate.classList.add('is-drawn');
  }
  function tick(now) {
    const ms = last === null ? 0 : now-last;
    if (last === null || ms >= 1000/36 - 1) {
      render(Math.min(ms,64)/1000);
      last = now;
    }
    ticket = requestAnimationFrame(tick);
  }
  function schedule() {
    cancelAnimationFrame(ticket);
    last = null;
    const label = active ? '애니메이션 일시정지' : '애니메이션 재생';
    toggle.setAttribute('aria-label',label);
    toggle.title=label;
    toggle.classList.toggle('stopped',!active);
    bridge?.classList.toggle('held',!active);
    if (active && visible && !document.hidden) ticket=requestAnimationFrame(tick);
  }
  resize();
  toggle.hidden = false;
  toggle.addEventListener('click', () => { active=!active; schedule(); });
  reduce.addEventListener('change', () => { active=!reduce.matches; schedule(); });
  document.addEventListener('visibilitychange',schedule);
  new ResizeObserver(resize).observe(plate);
  new IntersectionObserver(([entry]) => {
    visible=entry.isIntersecting;
    schedule();
  }).observe(plate);
  schedule();

  if (bridge) {
    const arrival = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        bridge.classList.add('arrived');
        arrival.disconnect();
      }
    }, { threshold: .45 });
    arrival.observe(bridge);
  }
})();
