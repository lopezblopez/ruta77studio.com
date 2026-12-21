
const header = document.querySelector('header');
const menu = document.querySelector('.menu-toggle');
function closeMenu() {
  header?.classList.remove('open');
  menu?.setAttribute('aria-expanded','false');
}
menu?.addEventListener('click', () => {
  const open = header.classList.toggle('open');
  menu.setAttribute('aria-expanded',String(open));
});
header?.querySelectorAll('nav a').forEach(a => a.addEventListener('click',closeMenu));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && header?.classList.contains('open')) {closeMenu(); menu.focus();}
});
document.addEventListener('click', e => {if (header && !header.contains(e.target)) closeMenu();});
document.querySelectorAll('[data-language]').forEach(a => {
  a.addEventListener('click', () => {
    const next = new URL(a.getAttribute('href'),location.origin);
    next.hash = location.hash;
    a.href = next.href;
  });
});

const dialog = document.getElementById('lightbox');
const large = document.getElementById('large-photo');
const caption = document.getElementById('photo-caption');
const count = document.getElementById('photo-count');
const galleryButtons = [...document.querySelectorAll('[data-gallery]')];
const items = galleryButtons.map(el => ({src:el.querySelector('img').src,alt:el.querySelector('img').alt,caption:el.dataset.caption,grade:el.querySelector('img').dataset.photoGrade}));
let current = 0, opener;
function show(index) {
  current = (index + items.length) % items.length;
  large.src = items[current].src;
  large.alt = items[current].alt;
  large.dataset.photoGrade = items[current].grade;
  caption.textContent = items[current].caption;
  count.textContent = (current+1)+' / '+items.length;
}
function openPhoto(button,index) {
  opener=button; show(index); dialog.showModal(); document.body.classList.add('gallery-open');
}
galleryButtons.forEach((button,index) => button.addEventListener('click', () => openPhoto(button,index)));
document.querySelectorAll('[data-photo-index]').forEach(button => {
  button.addEventListener('click', () => openPhoto(button,Number(button.dataset.photoIndex)));
});
document.getElementById('close-lightbox')?.addEventListener('click', () => dialog.close());
document.getElementById('next-photo')?.addEventListener('click', () => show(current+1));
document.getElementById('prev-photo')?.addEventListener('click', () => show(current-1));
dialog?.addEventListener('close', () => {document.body.classList.remove('gallery-open');opener?.focus();});
dialog?.addEventListener('click', e => {if (e.target===dialog) dialog.close();});
document.addEventListener('keydown', e => {
  if (!dialog?.open) return;
  if (e.key==='ArrowRight') {e.preventDefault();show(current+1);}
  if (e.key==='ArrowLeft') {e.preventDefault();show(current-1);}
});
count?.setAttribute('aria-live','polite');

document.querySelectorAll('[data-year]').forEach(el=>el.textContent=String(new Date().getFullYear()));
const copy=document.getElementById('copy-request');
copy.addEventListener('click',async()=>{
 const message=document.getElementById('request');
 try {await navigator.clipboard.writeText(message.textContent);copy.textContent=copy.dataset.done}
 catch {window.getSelection()?.selectAllChildren(message);copy.textContent=copy.dataset.fail}
});
