const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motionButton = document.querySelector('.motion-toggle');
const heroTools = document.querySelector('.hero-tools');
const lattice = document.querySelector('.lattice');
const visual = document.querySelector('.hero-visual');
const fallback = document.querySelector('#ascii-fallback');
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
  motionButton.setAttribute('aria-pressed', String(running));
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

function drawFallback() {
  const context = fallback.getContext('2d');
  if (!context) return;
  const { clientWidth: width, clientHeight: height } = visual;
  if (!width || !height) return;
  const dpr = Math.min(devicePixelRatio, 2);
  fallback.width = Math.round(width * dpr);
  fallback.height = Math.round(height * dpr);
  context.scale(dpr, dpr);
  context.font = '10px IBM Plex Mono, monospace';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = Math.min(width, height) * .278;
  const glyphs = '.+-:=x012#';
  for (let y = 6; y < height; y += 12) {
    for (let x = 4; x < width; x += 8) {
      const dx = x - centerX;
      const dy = y - centerY;
      const noise = Math.sin(x * 13.72 + y * 75.21) * 43758.55;
      const seed = noise - Math.floor(noise);
      const angle = Math.atan2(dy, dx);
      const band = Math.hypot(dx, dy) - radius + Math.sin(angle * 9) * 3;
      if (band < -5) continue;
      const strength = Math.exp(-Math.abs(band) / (20 + 20 * (1 + Math.cos(angle - 1.65))));
      if (strength < .065 || seed > strength + .28) continue;
      const blue = strength > .62 ? '150,191,255' : '76,130,245';
      context.fillStyle = `rgba(${blue},${Math.min(1, strength * 1.15)})`;
      context.fillText(glyphs[Math.floor(seed * glyphs.length)], x, y);
    }
  }
}

drawFallback();
const fallbackObserver = new ResizeObserver(drawFallback);
fallbackObserver.observe(visual);

function useFallback() {
  gradient = undefined;
  lattice.hidden = true;
  heroTools.hidden = true;
  delete visual.dataset.render;
  fallbackObserver.observe(visual);
  drawFallback();
}

heroTools.hidden = false;
lattice.hidden = false;
import('./assets/gradient-ascii.js?v=20261203').then(({ mountGradientASCII }) => {
  gradient = mountGradientASCII(visual, document.querySelector('#gradient-ascii'), {
    colors: ['#284792', '#376bde', '#6fa4ff', '#d2e7ff'],
    shape: 'eclipse',
    scale: 1.21,
    cellSize: 13,
    density: .87,
    characters: '.:+-x0128#',
    glyphOpacity: 1,
    gradientOpacity: .48,
    glow: .23,
    flicker: .13,
    speed: .51,
    softness: .6,
    flow: .44,
    grain: .04,
    intro: false,
    dpr: 1.35,
    fontFamily: 'monospace',
    onReady() {
      visual.dataset.render = 'webgl';
      lattice.hidden = true;
      fallbackObserver.unobserve(visual);
    },
    onFallback: useFallback
  });
  if (gradient) applyMotion();
  else useFallback();
}).catch(useFallback);

const rail = document.querySelector('.line-sidebar');
const branch = document.querySelector('.branch-toggle');
const projectLinks = document.querySelector('#project-links');
const mobileBranch = document.querySelector('.mobile-branch');
const mobileLinks = projectLinks.cloneNode(true);
mobileLinks.removeAttribute('id');
mobileBranch.append(mobileLinks);
mobileBranch.hidden = false;
const navLinks = [...document.querySelectorAll('.top-nav a, .line-sidebar a')];

branch.hidden = false;
branch.addEventListener('click', () => {
  projectLinks.hidden = !projectLinks.hidden;
  branch.setAttribute('aria-expanded', String(!projectLinks.hidden));
});
rail.addEventListener('pointermove', event => {
  if (event.pointerType === 'touch' || !motionEnabled()) return;
  for (const link of rail.querySelectorAll('a')) {
    if (link.offsetHeight === 0) continue;
    const rect = link.getBoundingClientRect();
    const distance = Math.abs(event.clientY - rect.top - rect.height / 2);
    link.style.setProperty('--line-nudge', `${Math.max(0, 5 - distance * .1)}px`);
  }
});
rail.addEventListener('pointerleave', () => {
  for (const link of rail.querySelectorAll('a')) link.style.removeProperty('--line-nudge');
});

function revealProject(hash) {
  const target = document.getElementById(hash.slice(1));
  if (target?.classList.contains('project')) target.querySelector('details').open = true;
}

for (const link of projectLinks.querySelectorAll('a')) {
  link.addEventListener('click', () => revealProject(link.hash));
}
for (const link of mobileLinks.querySelectorAll('a')) {
  link.addEventListener('click', () => {
    revealProject(link.hash);
    mobileBranch.open = false;
    document.getElementById(link.hash.slice(1)).querySelector('summary').focus({ preventScroll: true });
  });
}
document.addEventListener('click', event => {
  if (mobileBranch.open && !mobileBranch.contains(event.target)) mobileBranch.open = false;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && mobileBranch.open) {
    mobileBranch.open = false;
    mobileBranch.querySelector('summary').focus();
  }
});
addEventListener('hashchange', () => revealProject(location.hash));
revealProject(location.hash);

const sections = ['welcome', 'projects', 'about', 'contact'].map(id => document.getElementById(id));
const header = document.querySelector('.masthead');
let scrollFrame = 0;
function updateNavigation() {
  scrollFrame = 0;
  const maxScroll = document.documentElement.scrollHeight - innerHeight;
  const progress = maxScroll > 0 ? Math.min(1, Math.max(0, scrollY / maxScroll)) : 0;
  root.style.setProperty('--read-progress', `${progress * 100}%`);
  const guide = header.offsetHeight + Math.min(innerHeight * .25, 190);
  const section = progress > .99 ? sections.at(-1) : sections.findLast(item => item.getBoundingClientRect().top <= guide) ?? sections[0];
  const project = section.id === 'projects' && document.getElementById(location.hash.slice(1));
  const activeProject = project?.classList?.contains('project') && project.querySelector('details').open
    ? project.id : '';
  for (const link of navLinks) {
    const current = link.hash === `#${section.id}`
      ? (!activeProject || !rail.contains(link)) : Boolean(activeProject && link.hash === `#${activeProject}`);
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
  panel.addEventListener('toggle', queueNavigation);
}
new ResizeObserver(queueNavigation).observe(document.querySelector('main'));
queueNavigation();

const form = document.querySelector('.composer');
const submit = form.querySelector('button[type="submit"]');
const submitText = document.querySelector('#submit-label');
const submitIcon = submit.querySelector('use');
const hint = submit.querySelector('.gesture-hint');
const status = document.querySelector('#contact-status');
const category = document.querySelector('#category');
const categoryField = document.querySelector('#category-field');
const issueLink = document.querySelector('.contact-direct[href*="/issues/new"]');
const mailLink = document.querySelector('.contact-direct[href^="mailto:"]');

function setChannel() {
  const issue = form.elements.channel.value === 'issue';
  categoryField.hidden = !issue;
  category.disabled = !issue;
  submit.dataset.channel = issue ? 'issue' : 'email';
  submitText.textContent = issue ? 'Open GitHub draft' : 'Open email draft';
  submitIcon.setAttribute('href', issue ? '#icon-external' : '#icon-send');
  hint.textContent = issue ? 'Slide or click' : 'Pull or click';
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
    const draft = new URL(mailLink.href);
    const query = `subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message.replace(/\r?\n/g, '\r\n'))}`;
    const link = document.createElement('a');
    link.href = `${draft.href}?${query}`;
    link.click();
    status.textContent = 'Send the draft from your email app.';
    return;
  }
  const link = document.createElement('a');
  const draft = new URL(issueLink.href);
  draft.searchParams.set('title', category.value ? `${category.value}: ${subject}` : subject);
  draft.searchParams.set('body', message);
  link.href = draft.href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.click();
  status.textContent = 'Review and submit the draft in GitHub. GitHub may ask you to sign in.';
});

let gesture;
let suppressClick = false;
function moveGesture(event) {
  if (!gesture || event.pointerId !== gesture.id) return;
  const offset = (event.clientX - gesture.start) * gesture.direction;
  gesture.distance = Math.max(0, offset);
  gesture.moved ||= Math.abs(event.clientX - gesture.start) > 8;
  const travel = gesture.direction === 1 ? Math.min(gesture.distance, submit.clientWidth - 44) : Math.min(gesture.distance * .52, 22);
  submit.style.setProperty('--gesture-offset', `${travel * gesture.direction}px`);
  submit.toggleAttribute('data-dragging', gesture.moved);
}

function finishGesture(event) {
  if (!gesture || event.pointerId !== gesture.id) return;
  const completed = event.type === 'pointerup' && gesture.distance >= gesture.threshold;
  suppressClick = gesture.moved;
  gesture = undefined;
  submit.removeAttribute('data-dragging');
  submit.style.removeProperty('--gesture-offset');
  if (completed) form.requestSubmit(submit);
}

submit.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || !motionEnabled()) return;
  suppressClick = false;
  const direction = submit.dataset.channel === 'issue' ? 1 : -1;
  gesture = {
    id: event.pointerId, start: event.clientX, direction, distance: 0, moved: false,
    threshold: direction === 1 ? Math.min(125, submit.clientWidth * .4) : 33
  };
  submit.setPointerCapture(event.pointerId);
});
submit.addEventListener('pointermove', moveGesture);
submit.addEventListener('pointerup', event => {
  moveGesture(event);
  finishGesture(event);
});
submit.addEventListener('pointercancel', finishGesture);
submit.addEventListener('lostpointercapture', finishGesture);
submit.addEventListener('click', event => {
  if (event.detail > 0 && suppressClick) event.preventDefault();
  suppressClick = false;
});
