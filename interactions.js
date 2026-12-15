const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motionButton = document.querySelector('.motion-toggle');
const motionCaption = motionButton.querySelector('.motion-caption');
const loops = document.querySelectorAll('video[data-loop]');
const heroTools = document.querySelector('.hero-tools');
const lattice = document.querySelector('.lattice');
const visual = document.querySelector('.hero-visual');
const hero = visual.parentElement;
let gradient;
let userPaused = false;

try {
  userPaused = localStorage.getItem('portfolio-motion') === 'paused';
} catch {
  // The setting can still be changed for the current page.
}

function motionEnabled() {
  return !userPaused && !reducedMotion.matches;
}

function applyMotion() {
  const running = motionEnabled();
  root.dataset.motion = running ? 'active' : 'paused';
  motionButton.hidden = reducedMotion.matches;
  motionCaption.textContent = running ? 'Pause motion' : 'Play motion';
  if (!running) for (const video of loops) video.pause();
  gradient?.setMotion(running);
}

motionButton.addEventListener('click', () => {
  userPaused = !userPaused;
  try {
    localStorage.setItem('portfolio-motion', userPaused ? 'paused' : 'active');
  } catch {
    // The setting can still be changed for the current page.
  }
  applyMotion();
});
reducedMotion.addEventListener('change', applyMotion);
applyMotion();

function useFallback() {
  gradient = undefined;
  heroTools.hidden = true;
  delete visual.dataset.render;
}

heroTools.hidden = false;
lattice.hidden = false;
visual.dataset.render = 'loading';
// The React Bits Atmosphere demo uses the component defaults.
import('./assets/gradient-ascii.js?v=20261203d').then(({ mountGradientASCII }) => {
  gradient = mountGradientASCII(visual, document.querySelector('#gradient-ascii'), {
    onReady() {
      visual.dataset.render = 'webgl';
      lattice.hidden = true;
    },
    onFallback: useFallback
  });
  if (gradient) applyMotion();
  else useFallback();
}).catch(useFallback);

const menu = document.querySelector('.site-menu');
const menuButton = menu.querySelector('summary');
const rail = menu.querySelector('.menu-panel');
const navLinks = [...rail.querySelectorAll('a[href^="#"]')];

rail.addEventListener('pointermove', event => {
  if (event.pointerType === 'touch' || !motionEnabled()) return;
  for (const link of navLinks) {
    const rect = link.getBoundingClientRect();
    const distance = Math.abs(event.clientY - rect.top - rect.height / 2);
    link.style.setProperty('--line-nudge', `${Math.max(0, 5 - distance * .1)}px`);
  }
});
rail.addEventListener('pointerleave', () => {
  for (const link of navLinks) link.style.removeProperty('--line-nudge');
});

function revealProject(hash) {
  const target = document.getElementById(hash.slice(1));
  if (target?.classList.contains('project')) target.querySelector('details').open = true;
  return target;
}

for (const link of navLinks) {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = revealProject(link.hash);
    if (!target) return;
    event.preventDefault();
    menu.open = false;
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    const focusTarget = target.querySelector('summary, h1, h2');
    if (focusTarget) {
      if (focusTarget.matches('h1, h2')) focusTarget.tabIndex = -1;
      focusTarget.focus({ preventScroll: true });
    }
    target.scrollIntoView();
    queueNavigation();
  });
}
document.addEventListener('click', event => {
  if (menu.open && !menu.contains(event.target)) menu.open = false;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.open) {
    menu.open = false;
    menuButton.focus();
  }
});
addEventListener('hashchange', () => {
  menu.open = false;
  revealProject(location.hash);
});
revealProject(location.hash);

const sections = ['welcome', 'projects', 'about', 'contact'].map(id => document.getElementById(id));
const header = document.querySelector('.masthead');
let scrollFrame = 0;
function updateNavigation() {
  scrollFrame = 0;
  const maxScroll = document.documentElement.scrollHeight - innerHeight;
  const progress = maxScroll > 0 ? Math.min(1, Math.max(0, scrollY / maxScroll)) : 0;
  const headerHeight = header.offsetHeight;
  const heroBounds = hero.getBoundingClientRect();
  const heroTravel = Math.max(0, headerHeight - heroBounds.top);
  const leaving = Math.min(1, heroTravel / Math.max(1, heroBounds.height));
  const collapse = Math.max(0, (leaving - .48) / .52);
  hero.style.setProperty('--horizon-rise', `${Math.min(heroTravel * .16, 104)}px`);
  root.style.setProperty('--horizon-collapse', collapse);
  root.style.setProperty('--page-scrolled', Number(progress > 0));
  root.style.setProperty('--read-progress', `${progress * 100}%`);
  const guide = headerHeight + Math.min(innerHeight * .25, 190);
  const section = progress > .99 ? sections.at(-1) : sections.findLast(item => item.getBoundingClientRect().top <= guide) ?? sections[0];
  const project = section.id === 'projects' && document.getElementById(location.hash.slice(1));
  const activeProject = project?.classList?.contains('project') && project.querySelector('details').open
    ? project.id : '';
  for (const link of navLinks) {
    const current = link.hash === `#${activeProject || section.id}`;
    if (current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

function queueNavigation() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(updateNavigation);
}

addEventListener('scroll', queueNavigation, { passive: true });
addEventListener('resize', queueNavigation, { passive: true });
addEventListener('hashchange', queueNavigation);
for (const panel of document.querySelectorAll('.project-info')) {
  panel.addEventListener('toggle', () => {
    queueNavigation();
    const video = panel.querySelector('video');
    if (!panel.open) video?.pause();
    else if (video?.matches('[data-loop]') && motionEnabled()) video.play().catch(() => {});
  });
}
new ResizeObserver(queueNavigation).observe(document.querySelector('main'));
queueNavigation();

const form = document.querySelector('.composer');
const submit = form.querySelector('button[type="submit"]');
const submitText = document.querySelector('#submit-label');
const submitIcon = submit.querySelector('use');
const status = document.querySelector('#contact-status');
const category = document.querySelector('#category');
const categoryField = document.querySelector('#category-field');

function setChannel() {
  const issue = form.elements.channel.value === 'issue';
  categoryField.hidden = !issue;
  category.disabled = !issue;
  submitText.textContent = issue ? 'Open GitHub draft' : 'Open email draft';
  submitIcon.setAttribute('href', issue ? '#icon-external' : '#icon-send');
  status.textContent = issue
    ? 'GitHub opens your draft for review. Published issues are public.'
    : 'Review and send your draft in your email app.';
}

for (const radio of form.elements.channel) radio.addEventListener('change', setChannel);
setChannel();
form.hidden = false;

form.addEventListener('submit', event => {
  event.preventDefault();
  const subject = form.elements.subject.value.trim();
  const message = form.elements.message.value.trim();
  if (!subject || !message) {
    status.textContent = 'Enter a subject and message to open your draft.';
    form.elements[subject ? 'message' : 'subject'].focus();
    return;
  }
  if (form.elements.channel.value === 'email') {
    const query = `subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message.replace(/\r?\n/g, '\r\n'))}`;
    const link = document.createElement('a');
    link.href = `mailto:${form.dataset.email}?${query}`;
    link.click();
    status.textContent = 'Send the draft from your email app.';
    return;
  }
  const link = document.createElement('a');
  const draft = new URL(form.dataset.issues);
  draft.searchParams.set('title', category.value ? `${category.value}: ${subject}` : subject);
  draft.searchParams.set('body', message);
  link.href = draft.href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.click();
  status.textContent = 'Review and submit the draft in GitHub. GitHub may ask you to sign in.';
});
