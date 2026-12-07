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
