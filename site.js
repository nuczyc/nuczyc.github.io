const $ = (selector, root = document) => root.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];

// Poses are all from the same silver-eared husky sprite set.
const mascot = $('#husky');
const poses = {
  sit: 'Sitting husky with silver ears and blue eyes',
  wave: 'Winking husky waving one paw',
  play: 'Husky in a play bow',
  nap: 'Sleeping husky with silver ears'
};
function poseHusky(name) {
  const puppy = $('img', mascot);
  mascot.dataset.pose = name;
  puppy.src = 'assets/husky/' + name + '.webp';
  puppy.alt = poses[name];
}
mascot.addEventListener('click', () => {
  const names = Object.keys(poses);
  poseHusky(names[(names.indexOf(mascot.dataset.pose)+1) % names.length]);
});

const theme = $('#theme');
function toggleTheme(night) {
  document.documentElement.dataset.theme = night ? 'night' : 'day';
  theme.setAttribute('aria-pressed', night);
  poseHusky(night ? 'nap' : 'sit');
  try { localStorage.theme = document.documentElement.dataset.theme; } catch {}
}
toggleTheme(document.documentElement.dataset.theme === 'night');
theme.onclick = () => toggleTheme(theme.getAttribute('aria-pressed') !== 'true');

const menu = $('#menu');
const nav = $('nav');
function toggleMenu(open) {
  nav.classList.toggle('open',open);
  menu.setAttribute('aria-expanded',open);
}
menu.onclick = () => toggleMenu(!nav.classList.contains('open'));
document.addEventListener('click',e => {
  if(!menu.contains(e.target)) toggleMenu(false);
});
document.addEventListener('keydown',e => {
  if(e.key === 'Escape' && nav.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});
const sections = all('main section');
const tabs = all('nav a');
function setSection() {
  if (location.hash==='#compare') return;
  const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
  const linked = sections.find(s => '#'+s.id === location.hash);
  const lastVisible = linked && linked.getBoundingClientRect().top >= 0 ? linked : sections.at(-1);
  const active = end ? lastVisible : sections.filter(s => s.getBoundingClientRect().top < 165).at(-1);
  tabs.forEach(a => {
    if (a.hash === '#'+active?.id) a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll',setSection,{passive:true});
const viewer = $('#viewer');
const content = $('.dialog-content');
function openViewer(title,html) {
  $('#viewer-title').textContent = title;
  content.innerHTML = html;
  clearTimeout(photoTimer);
  viewer.showModal();
  viewer.scrollTop = 0;
}
$('.close').onclick = () => viewer.close();
viewer.onclick = event => {
  if(event.target === viewer) viewer.close();
};
const carousel = $('.polaroid');
const photo = $('#photo');
const photoList = all('#photo img');
const photoKeys = all('.photo-tabs button[aria-pressed]');
const playButton = $('#rotate-photos');
const compare = $('#compare');
const header = $('header');
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const slideInterval = 3000;
let currentPhoto = 0;
let autoplay = !motionPreference.matches;
let hovering = false;
let photoTimer;
function setPhoto(root, index) {
  const images = root.querySelectorAll('#photo img');
  images.forEach((img,i) => {
    img.setAttribute('aria-hidden',String(i!==index));
    img.hidden = false;
  });
  root.querySelectorAll('.photo-tabs button[aria-pressed]').forEach((key,i)=>{
    key.setAttribute('aria-pressed',String(i===index));
  });
  $('#photo',root).setAttribute('aria-label','View full portrait '+(index+1)+' of '+images.length+' · '+images[index].alt);
}
function schedulePhoto() {
  clearTimeout(photoTimer);
  if (!autoplay || document.hidden || !compare.hidden || viewer.open || hovering ||
      carousel.querySelector('#photo:focus-visible, .photo-tabs button[aria-pressed]:focus-visible')) return;
  photoTimer = setTimeout(()=>selectPhoto(currentPhoto+1), slideInterval);
}
function togglePlayback(enabled) {
  autoplay = enabled;
  playButton.dataset.paused = String(!enabled);
  playButton.title = enabled ? 'Pause slideshow' : 'Play slideshow';
  playButton.setAttribute('aria-label',playButton.title);
  schedulePhoto();
}
function selectPhoto(index, manual=false) {
  currentPhoto = (index+photoList.length)%photoList.length;
  setPhoto(carousel,currentPhoto);
  if (manual) {
    try { history.replaceState(null, '', '#photo-' + (currentPhoto+1)); } catch {}
  }
  schedulePhoto();
}
photoKeys.forEach((button,i) => button.onclick = () => selectPhoto(i,true));
playButton.onclick = () => togglePlayback(!autoplay);
motionPreference.addEventListener('change',e => togglePlayback(!e.matches));
photo.addEventListener('pointerenter',e=>{
  if (e.pointerType==='mouse') {hovering=true; schedulePhoto();}
});
photo.addEventListener('pointerleave',()=>{hovering=false; schedulePhoto();});
carousel.addEventListener('focusin',schedulePhoto);
carousel.addEventListener('focusout',()=>queueMicrotask(schedulePhoto));
carousel.addEventListener('keydown',e=>{
  if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
  e.preventDefault();
  selectPhoto(currentPhoto+(e.key==='ArrowRight'?1:-1),true);
  if (photoKeys.includes(e.target)) photoKeys[currentPhoto].focus({preventScroll:true});
});
let touchStart = null;
let swiped = false;
photo.addEventListener('pointerdown',e=>{
  swiped=false;
  if (e.pointerType!=='touch' || !e.isPrimary) return;
  clearTimeout(photoTimer);
  touchStart={x:e.clientX,y:e.clientY};
  photo.setPointerCapture(e.pointerId);
});
photo.addEventListener('pointerup',e=>{
  if (!touchStart || !e.isPrimary) return;
  const dx=e.clientX-touchStart.x, dy=e.clientY-touchStart.y;
  touchStart=null;
  if (Math.abs(dx)>32 && Math.abs(dx)>Math.abs(dy)*1.4) {
    swiped = true;
    selectPhoto(currentPhoto+(dx<0?1:-1),true);
  } else schedulePhoto();
});
photo.addEventListener('pointercancel',()=>{touchStart=null; schedulePhoto();});
photo.onclick = e => {
  if (swiped && e.detail) {swiped=false;return;}
  openViewer('Yuchen Zhang · '+(currentPhoto+1)+' / '+photoList.length,photoList[currentPhoto].outerHTML);
};
viewer.addEventListener('close',schedulePhoto);
document.addEventListener('visibilitychange',schedulePhoto);
window.addEventListener('pagehide',()=>clearTimeout(photoTimer));
window.addEventListener('pageshow',schedulePhoto);

// Comparison previews are static. Only the visible homepage runs the slideshow.
function renderComparisons() {
  if ($('iframe',compare)) return;
  const style = $('link[rel="stylesheet"]') || $('style');
  const topBar = header.cloneNode(true);
  topBar.hidden = false;
  $('nav',topBar).classList.remove('open');
  all('.scene').forEach((scene,i) => {
    const hero = $('#about').cloneNode(true);
    setPhoto(hero,i);
    hero.querySelectorAll('#photo img').forEach((img,j)=>{ if (j!==i) img.removeAttribute('src'); });
    $('#rotate-photos',hero).dataset.paused='true';
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden','true');
    frame.tabIndex = -1;
    frame.setAttribute('inert','');
    frame.title = photoList[i].alt;
    frame.width = '1170';
    frame.height = '720';
    frame.onload = () => {
      const doc = frame.contentDocument;
      if (!doc?.querySelector('#about')) return;
      const size = () => {
        const height = doc.querySelector('#about').getBoundingClientRect().bottom;
        const scale = scene.clientWidth / 1170;
        frame.style.transform = 'scale('+scale+')';
        frame.height = Math.ceil(height);
        scene.style.height = Math.ceil(height*scale)+'px';
      };
      const observer = new ResizeObserver(size);
      observer.observe(scene);
      frame.contentWindow.addEventListener('pagehide',()=>observer.disconnect(),{once:true});
      size();
      doc.fonts.ready.then(size);
    };
    frame.srcdoc = '<!doctype html><html lang="en" data-theme="'+document.documentElement.dataset.theme+'"><head><meta charset="utf-8">'+style.outerHTML+'<style>html{overflow:hidden}header{position:relative}</style></head><body>'+topBar.outerHTML+hero.outerHTML+'</body></html>';
    scene.append(frame);
  });
}
function viewRoute() {
  const comparing = location.hash === '#compare';
  const wasComparing = !compare.hidden;
  const index = photoList.findIndex((img,i)=>location.hash==='#photo-'+(i+1));
  if (index !== -1) selectPhoto(index);
  if (comparing) {
    if (viewer.open) viewer.close();
    renderComparisons();
  } else if (wasComparing) {
    all('.scene').forEach(scene=>scene.replaceChildren());
  }
  compare.hidden = !comparing;
  [header,$('main'),$('footer')].forEach(el=>el.hidden = comparing);
  if (comparing || wasComparing || index !== -1) {
    window.scrollTo({top:0,behavior:'instant'});
    if (comparing) $('.comparisons a',compare).focus({preventScroll:true});
    else if (wasComparing) photoKeys[currentPhoto].focus({preventScroll:true});
  }
  schedulePhoto();
}
window.addEventListener('hashchange',viewRoute);
window.addEventListener('keydown',e=>{
  if (e.key==='Escape' && !compare.hidden) location.hash = 'photo-'+(currentPhoto+1);
});
setPhoto(carousel,currentPhoto);
togglePlayback(autoplay);
viewRoute();

function bibtex(p) {
  const fields = {
    title:'{'+p.title+'}',
    author:p.authors.split(', ').join(' and '),
    ...p.bib,
    url:p.url
  };
  return '@inproceedings{zhang'+p.bib.year+p.id+',\n'+Object.entries(fields)
    .map(([key,value])=>'  '+key+' = {'+value+'}').join(',\n')+'\n}';
}
function cite(p) {
  const text = bibtex(p);
  openViewer('BibTeX · '+p.short, '<pre></pre><button class="pixel" aria-live="polite">Copy BibTeX</button>');
  $('pre',content).textContent = text;
  const copy = $('button',content);
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = 'Copied!';
    } catch {
      const range = document.createRange();
      range.selectNodeContents($('pre',content));
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      copy.textContent = 'Selected · press Ctrl/Cmd+C';
    }
  };
}
const icons = {
  Paper:'M5 2h9l5 5v15H5z M14 2v6h5 M9 12h6 M9 16h6',
  Cite:'M3 6h7v7l-4 5H3l3-5H3z M14 6h7v7l-4 5h-3l3-5h-3z',
  PDF:'M12 2v13 M7 10l5 5 5-5 M4 16v5h16v-5'
};
function icon(key) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" d="'+icons[key]+'"/></svg>';
}
function buildPaper(p) {
  const article = document.createElement('article');
  const figure = 'assets/papers/' + p.id + '.webp';
  const pdf = 'assets/pdf/' + p.id + '.pdf';
  article.id = p.id;
  article.dataset.type = String(p.year);
  const authors = p.authors.split(', ').map((name,i) => {
    const label = name + (i<p.equal ? '*' : '');
    return name==='Yuchen Zhang' ? '<strong>'+label+'</strong>' : label;
  });
  const links = {Paper:p.url, PDF:pdf};
  const resources = Object.entries(links).filter(([,url]) => url).map(([name,url]) => '<a href="'+url+'" target="_blank" rel="noopener">'+icon(name)+name+'</a>').join('');
  article.innerHTML = `
    <div class="preview">
      <img loading="lazy" src="${figure}" alt="${p.figureLabel}">
    </div>
    <div>
      <span class="venue">${p.venue} ${p.year}</span>${p.badge ? '<span class="venue highlight">'+p.badge+'</span>' : ''}
      <h3><a href="${p.url}">${p.title}</a></h3>
      <div class="authors"></div>
      <div class="resources">${resources}<button class="cite" aria-label="Cite ${p.short}">${icon('Cite')}Cite</button></div>
    </div>`;
  $('.authors',article).innerHTML = authors.join(', ');
  $('.cite',article).onclick = () => cite(p);
  $('#papers').append(article);
}
papers.forEach(buildPaper);
const filters = all('#filters button');
function filter(type) {
  filters.forEach(b => b.setAttribute('aria-pressed', b.dataset.type===type));
  all('article').forEach(a => a.hidden = type!=='All' && a.dataset.type!==type);
}
filters.forEach(button => button.onclick = () => filter(button.dataset.type));
all('.news-list a[href^="#"]').forEach(a => a.onclick = () => filter('All'));
function revealPaper() {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches('article')) {
    if(target.hidden) filter('All');
    target.scrollIntoView();
  }
}
window.addEventListener('hashchange',revealPaper);
window.addEventListener('hashchange',setSection);
window.addEventListener('load',revealPaper);
setSection();
