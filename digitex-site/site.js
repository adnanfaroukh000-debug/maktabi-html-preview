const menu = document.querySelector('#menu');
const nav = document.querySelector('#nav');
function closeMenu() {
  nav.classList.remove('open');
  menu.setAttribute('aria-expanded', 'false');
}
menu.addEventListener('click', () => {
  menu.setAttribute('aria-expanded', String(nav.classList.toggle('open')));
});
nav.addEventListener('click', closeMenu);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    closeMenu();
    menu.focus();
  }
});
const language = document.querySelector('.lang');
language.addEventListener('click', () => {
  language.hash = location.hash;
});
const player = document.querySelector('dialog');
const video = player.querySelector('video');
document.querySelector('[data-video]').addEventListener('click', event => {
  if (!player.showModal) return;
  event.preventDefault();
  video.src = event.currentTarget.href;
  player.showModal();
  video.play().catch(() => {});
});
player.querySelector('button').addEventListener('click', () => player.close());
player.addEventListener('click', event => { if (event.target === player) player.close(); });
player.addEventListener('close', () => { video.pause(); video.removeAttribute('src'); video.load(); });
if ('IntersectionObserver' in window) {
  const sections = document.querySelectorAll('main section[id]');
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries.filter(item => item.isIntersecting)) {
      nav.querySelectorAll('a').forEach(link => {
        if (link.hash === '#' + entry.target.id) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
  }, {rootMargin:'-10% 0px -55% 0px'});
  sections.forEach(section => observer.observe(section));
  const reveal = new IntersectionObserver(entries => {
    entries.filter(entry => entry.isIntersecting).forEach(entry => {
      entry.target.classList.add('enter');
      reveal.unobserve(entry.target);
    });
  });
  document.querySelectorAll('.case,.service,.reasons article').forEach(el => reveal.observe(el));
}

function animateStarfield(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const random = (min, max) => min + Math.random() * (max - min);
  let width, height, stars, frame, lastTime;

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const count = Math.min(155, Math.max(42, Math.round(width * height / 6700)));
    stars = Array.from({length: count}, () => {
      const angle = random(.22, .62) * (Math.random() < .5 ? -1 : 1);
      const cycle = random(3.6, 7);
      return {
        x: random(0, width), y: random(0, height),
        dx: Math.cos(angle) * (Math.random() < .5 ? -1 : 1), dy: Math.sin(angle),
        radius: random(.65, 1.6), speed: random(175, 365),
        phase: random(0, cycle), cycle, flight: random(.65, 1),
        color: Math.random() < .35 ? '70,240,234' : '223,249,248'
      };
    });
    draw(0);
  }

  function draw(dt) {
    ctx.clearRect(0, 0, width, height);
    for (const s of stars) {
      s.phase = (s.phase + dt) % s.cycle;
      const burst = !motion.matches && s.phase < s.flight
        ? Math.sin(Math.PI * s.phase / s.flight) ** 2 : 0;
      const distance = (4 + s.speed * burst) * dt;
      s.x += s.dx * distance;
      s.y += s.dy * distance;
      const margin = 72;
      if (s.x > width + margin) s.x = -margin;
      if (s.x < -margin) s.x = width + margin;
      if (s.y > height + margin) s.y = -margin;
      if (s.y < -margin) s.y = height + margin;
      if (burst > .015) {
        const length = .19 * s.speed * burst;
        const endX = s.x - s.dx * length, endY = s.y - s.dy * length;
        const tail = ctx.createLinearGradient(endX, endY, s.x, s.y);
        tail.addColorStop(0, 'rgba(0,225,221,0)');
        tail.addColorStop(1, 'rgba(' + s.color + ',' + (.75 * burst) + ')');
        ctx.strokeStyle = tail;
        ctx.lineWidth = s.radius;
        ctx.beginPath();
        ctx.moveTo(endX, endY);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(' + s.color + ',' + (.36 + .56 * burst) + ')';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, 2 * Math.PI);
      ctx.fill();
    }
  }

  function tick(time) {
    if (time - lastTime >= 32) {
      draw(Math.min((time - lastTime) / 1000, .08));
      lastTime = time;
    }
    frame = requestAnimationFrame(tick);
  }
  function resume() {
    cancelAnimationFrame(frame);
    lastTime = performance.now();
    draw(0);
    if (!document.hidden && !motion.matches) frame = requestAnimationFrame(tick);
  }
  resize();
  resume();
  window.addEventListener('resize', resize);
  motion.addEventListener('change', resume);
  document.addEventListener('visibilitychange', resume);
}
animateStarfield(document.querySelector('.night-sky'));
