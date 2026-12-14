import {tokyoToday, validateStay, buildEnquiry, mailDraft} from './enquiry-utils.js';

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

const form = document.getElementById('stay-enquiry');
if (form) {
  const strings=JSON.parse(document.getElementById('enquiry-translations').textContent);
  form.querySelector('fieldset').disabled=false;
  const arrival=form.elements.arrival, departure=form.elements.departure;
  arrival.min=tokyoToday(); departure.min=tokyoToday();
  const result=document.getElementById('enquiry-result');
  const error=document.getElementById('form-error');
  const text=document.getElementById('enquiry-text');
  const draft=document.getElementById('send-email');
  const status=document.getElementById('copy-status');
  const hidePrepared=()=>{result.hidden=true;status.textContent='';error.hidden=true;};
  form.addEventListener('input',hidePrepared);
  arrival.addEventListener('change',()=>{
    if (!arrival.value) {departure.min=tokyoToday();return;}
    const next=new Date(arrival.value+'T00:00:00Z');
    next.setUTCDate(next.getUTCDate()+1);
    departure.min=next.toISOString().slice(0,10);
  });
    const labels=JSON.parse(document.getElementById('plan-labels').textContent);
  const estimate=document.getElementById('estimate');
  const yen=n=>'¥'+Math.round(n).toLocaleString('en-US');
  function quote(){
    const f=form.elements;
    const nights=(departure.valueAsNumber-arrival.valueAsNumber)/86400000;
    const people=Number(f.adults.value)+Number(f.children.value);
    if(!(nights>0 && people>=1 && people<=8 && Number.isInteger(people)))return '';
    const day=arrival.valueAsDate.getUTCDay();
    if(nights===1 && [0,5,6].includes(day))return labels[25];
    if(nights>4)return labels[24];
    for(let i=0;i<nights;i++){
      const d=new Date(arrival.valueAsNumber+i*86400000);
      const md=(d.getUTCMonth()+1)*100+d.getUTCDate();
      if(md>=1224 || md<=103 || (md>=429 && md<=505) || (md>=813 && md<=816))return labels[24];
    }
    const weekday=day>=1 && day+nights<=5;
    let rate=0;
    if(weekday) rate=people===2?24800*nights:({3:83500,4:99800}[nights]||34800*nights);
    if(day===5 && nights===2)rate=70800;
    if(day===0 && nights===2)rate=54600;
    if(!rate)return labels[24];
    const total=rate+Math.max(0,people-5)*5500*nights+Number(f.late.value)*4000;
    return labels[22]+' · '+yen(total)+' · '+yen(total/nights)+' '+labels[28]+' · '+yen(total/people/nights)+' '+labels[23]+(f.coupon.value.trim()?' · '+labels[26]:'');
  }
  const refresh=()=>{estimate.textContent=quote();};
  form.addEventListener('input',refresh);
  form.addEventListener('change',()=>{hidePrepared();refresh();});
  refresh();
    const locale=form.dataset.locale;
  const [heading,legend,busy,offline,prev,nextMonth,pick,until]=({
    es:['Calendario de noches','○ Consultar · × No disponible','Hay noches no disponibles. Elige otras fechas.','Calendario sin conexión. Consulta por mensaje.','Anterior','Siguiente','Elige la entrada','Elige la salida. Puedes salir el día de otra entrada.'],
    en:['Stay calendar','○ Enquire · × Unavailable','Some nights are unavailable. Please change dates.','Calendar offline. Please enquire.','Previous','Next','Select arrival','Select departure. Check-out on another arrival day is possible.'],
    ja:['宿泊カレンダー','○ 要問合せ · × 宿泊不可','宿泊できない日が含まれています。日程を変更してください。','カレンダーを表示できません。お問い合わせください。','前月','翌月','チェックイン日を選択','チェックアウト日を選択（次の予約の到着日も選択可）']
  })[locale];
  let blocks=[],month=0,loaded=false;
  const overlaps=(a,b)=>blocks.some(([start,end])=>a<end && b>start);
  const conflict=()=>arrival.value && departure.value>arrival.value && overlaps(arrival.value,departure.value);
  const calendar=document.createElement('div');
  calendar.style.cssText='background:#faf8f0;color:#17231e;padding:16px;border-radius:12px;margin:20px auto;max-width:480px;width:100%;box-sizing:border-box';
  calendar.setAttribute('aria-label',heading);
  calendar.setAttribute('role','group');
  arrival.closest('.form-row').before(calendar);
  const iso=d=>d.toISOString().slice(0,10);
  function draw(){
    const today=tokyoToday(),base=new Date(today+'T00:00:00Z');
    const date=n=>new Date(Date.UTC(base.getUTCFullYear(),base.getUTCMonth()+month,n));
    const fmt=(day,opts)=>day.toLocaleDateString(locale,{timeZone:'UTC',...opts});
    const selecting=arrival.value && !departure.value;
    calendar.replaceChildren();
    function el(parent,tag,caption,css=''){
      const item=document.createElement(tag);
      if(tag==='button')item.type='button';
      item.style.cssText=css;item.textContent=caption;parent.append(item);return item;
    }
    el(calendar,'b',heading);
    const btn='border:0;padding:4px;min-width:0;width:100%;min-height:36px;font:inherit;font-size:14px;border-radius:5px;text-align:center;display:block;cursor:pointer;background:#e1e9df;color:#183a2e;';
    const bar=el(calendar,'div','','display:grid;grid-template-columns:40px 1fr 40px;align-items:center;text-align:center;margin:12px 0');
    const back=el(bar,'button','‹',btn);back.ariaLabel=prev;back.disabled=!month;
    back.onclick=()=>{month--;draw()};
    el(bar,'strong',fmt(date(1),{year:'numeric',month:'long'})).setAttribute('aria-live','polite');
    const forward=el(bar,'button','›',btn);forward.ariaLabel=nextMonth;forward.disabled=month>=11;
    forward.onclick=()=>{month++;draw()};
    const grid=el(calendar,'div','','display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;text-align:center;font-size:12px');
    for(let i=0;i<7;i++)el(grid,'span',fmt(new Date(Date.UTC(2026,0,4+i)),{weekday:'narrow'}));
    for(let i=0;i<date(1).getUTCDay();i++)el(grid,'span','');
    for(let n=1;date(n).getUTCMonth()===date(1).getUTCMonth();n++){
      const day=iso(date(n)),past=day<today,blocked=overlaps(day,iso(date(n+1)));
      const end=selecting && day>arrival.value;
      const disabled=past || (end?overlaps(arrival.value,day):blocked);
      const active=day===arrival.value || day===departure.value;
      const color=active?'background:#214739;color:white;':past?'background:none;color:#999;':blocked?'background:#f2dfd8;color:#902e19;':arrival.value<day && day<departure.value?'background:#bdd4bf;':'';
      const b=el(grid,'button',n+(past?'':blocked?' ×':' ○'),btn+color+(disabled?'cursor:default;':''));
      b.disabled=!!disabled;b.ariaLabel=day+' '+(end?until:pick);
      b.onclick=()=>{
        if(end)departure.value=day;
        else {arrival.value=day;departure.value='';}
        (end?departure:arrival).dispatchEvent(new Event('change',{bubbles:true}));
      };
    }
    el(calendar,'div',legend,'margin-top:12px;font-size:14px');
    el(calendar,'div',selecting?until:pick,'font-size:13px');
  }
  function updateDates(){
    if(loaded)draw();
    departure.setCustomValidity(conflict()?busy:'');
    if(conflict()){hidePrepared();estimate.textContent=busy;}
  }
  form.addEventListener('change',updateDates);
  form.addEventListener('input',updateDates);
  async function syncCalendar(){
    try{
      const response=await fetch('/availability.json',{cache:'no-store'});
      if(!response.ok)throw Error();
      const data=await response.json();
      if(!Array.isArray(data.blocked)||!data.blocked.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(d=>/^\d{4}-\d{2}-\d{2}$/.test(d))&&pair[0]<pair[1]))throw Error();
      blocks=data.blocked;loaded=true;refresh();updateDates();
    }catch{loaded=false;calendar.textContent=offline;}
  }
  syncCalendar();
  window.addEventListener('pageshow',e=>{if(e.persisted)syncCalendar();});
  form.addEventListener('submit', e => {
    e.preventDefault();
    if(!form.reportValidity()) return;
    const values=Object.fromEntries(new FormData(form));
    const problem=validateStay(values);
    if(problem) {result.hidden=true;error.textContent=strings[problem];error.hidden=false;error.scrollIntoView({block:'nearest'});return;}
    error.hidden=true;
    if(quote()===labels[25]){error.textContent=labels[25];error.hidden=false;return;}
    values.message=[values.message,labels[20]+" "+form.elements.late.selectedOptions[0].text,values.coupon.trim()?labels[21]+" "+values.coupon.trim():"",quote()].filter(Boolean).join("\n");
    text.value=buildEnquiry(values,strings.formLabels,strings.subject);
    draft.href=mailDraft(form.dataset.email,strings.subject,text.value);
    status.textContent='';
    document.getElementById('send-status').textContent=strings.notSent;
    result.hidden=false;
    document.getElementById('result-title').focus();
    result.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'nearest'});
  });
  document.getElementById('copy-enquiry').addEventListener('click',async()=>{
    try {await navigator.clipboard.writeText(text.value);status.textContent=strings.copied;}
    catch {text.focus();text.select();status.textContent=strings.copyFail;}
  });
}
document.querySelectorAll('[data-year]').forEach(el=>el.textContent=String(new Date().getFullYear()));
