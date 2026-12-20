(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const icon = name => `<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none">${iconPaths[name]}</svg>`;
  document.querySelectorAll('[data-icon]').forEach(node => node.outerHTML = icon(node.dataset.icon));
  const app = el('app'), search = el('search'), region = el('region'), category = el('category');
  const list = el('destList'), sort = el('sort'), tour = el('tourBtn');
  const key = 'world-tourism-saved-v1';
  let saved = new Set();
  try {
    const stored = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(stored)) saved = new Set(places.filter(p => stored.includes(p.slug)).map(p => p.slug));
  } catch { /* Browsers in private mode may disable local storage. */ }
  let selected = null, results = [], savedOnly = false, playing = false, touring = false;
  let tick, messageTimer, typing;
  let keyboardMode = false;
  const canHover = matchMedia('(hover: hover)');
  document.addEventListener('keydown', () => keyboardMode = true, true);
  document.addEventListener('pointerdown', () => keyboardMode = false, true);
  const categories = {Heritage:'landmark',Adventure:'mountain',Beach:'waves',Island:'tree-palm',City:'building-2',Nature:'trees',
    Wildlife:'paw-print',Romance:'heart',Honeymoon:'heart',Family:'users',Culture:'landmark',Spiritual:'flower-2',
    Wellness:'sprout',Luxury:'gem',Cruise:'ship',India:'map-pin'};
  const shortcuts = [['','All places'],['Beach','Beaches'],['Nature','Nature'],['Heritage','Heritage'],['City','Cities'],['Adventure','Adventure'],['Wildlife','Wildlife']];
  const tags = (p,limit) => `<span class="tags">${p.category.filter(c=>c!=='India').slice(0,limit)
    .map(c=>`<span class="${c}">${icon(categories[c])}${c}</span>`).join('')}</span>`;
  const locationLine = p => `<span class="location">${icon('map-pin')}${p.city===p.name || p.city===p.country ? p.country : p.city+', '+p.country}</span>`;
  const normalize = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const aliases = {'United States':'usa us america', 'United Kingdom':'uk britain england', 'United Arab Emirates':'uae', 'Czech Republic':'czechia', 'Turkey':'turkiye'};
  const searchText = new Map(places.map(p=>[p,normalize([p.name,p.country,aliases[p.country],p.city,p.region,p.wiki,
    p.category.join(' '),p.experiences.join(' '),p.bestTime,p.short].join(' '))]));
  const addOptions = (field,values) => [...new Set(values)].sort().forEach(c=>field.add(new Option(c,c)));
  addOptions(region,places.map(p=>p.region));
  addOptions(category,places.flatMap(p=>p.category));
  el('quickFilters').innerHTML = shortcuts.map(([c,label])=>`<button data-cat="${c}" aria-pressed="false">${icon(categories[c]||'layout-grid')}${label}</button>`).join('');
  const map = createExplorerMap({choose:p=>openPlace(p), manual:pauseTour, setExpanded});
  function notify(message) {
    const toast=el('toast');
    toast.textContent=message;
    toast.hidden=false;
    clearTimeout(messageTimer);
    messageTimer=setTimeout(()=>toast.hidden=true,2600);
  }
  function syncHeart(b,p) {
    const on = saved.has(p.slug);
    b.setAttribute('aria-pressed',String(on));
    b.title = (on ? 'Remove from saved' : 'Save destination');
    b.setAttribute('aria-label',(on ? 'Remove ' : 'Save ') + p.name + (on ? ' from saved' : ''));
  }
  function updateCount() {
    el('savedCount').textContent=saved.size;
    el('savedCount').hidden=!saved.size;
  }
  function toggleSaved(p) {
    if (saved.has(p.slug)) saved.delete(p.slug);
    else saved.add(p.slug);
    try { localStorage.setItem(key,JSON.stringify([...saved])); }
    catch { notify('Saved places will last until this page closes.'); }
    updateCount();
    if (savedOnly && !saved.has(p.slug)) { refresh(); return; }
    const b=el('card-'+p.id)?.querySelector('.heart');
    if (b) syncHeart(b,p);
    if (selected===p) syncHeart(el('saveDetail'),p);
  }
  function setExpanded(expand) {
    if (expand && touring) pauseTour();
    app.classList.toggle('expanded',expand);
    const b=el('expand'), label=expand?'Show destinations':'Expand map';
    b.title=label;
    b.setAttribute('aria-label',label);
    b.innerHTML=icon(expand?'minimize':'maximize');
    map.resize();
  }
  function card(p) {
    const row=document.createElement('article');
    row.className='card';
    row.id='card-'+p.id;
    row.innerHTML=`<button class="view" aria-label="Explore ${p.name}, ${p.country}">
      <img class="thumb" src="images/${p.id}.jpg" loading="lazy" decoding="async" alt="">
      <span class="summary"><strong>${p.name}</strong>${locationLine(p)}${tags(p,2)}</span>
    </button><button class="heart bare">${icon('heart')}</button>`;
    const button=row.querySelector('.view'), heart=row.querySelector('.heart');
    button.onclick=()=>openPlace(p);
    heart.onclick=()=>toggleSaved(p);
    syncHeart(heart,p);
    row.onpointerenter=e=>{ if (canHover.matches && e.pointerType==='mouse') map.highlight(p); };
    row.onpointerleave=()=>map.highlight(null);
    button.onfocus=()=>{ if (keyboardMode) map.highlight(p); };
    button.onblur=()=>map.highlight(null);
    return row;
  }
  function updateFilters() {
    region.parentElement.classList.toggle('active',Boolean(region.value));
    category.parentElement.classList.toggle('active',Boolean(category.value));
    for (const b of el('quickFilters').children)
      b.setAttribute('aria-pressed',String(b.dataset.cat===category.value));
    el('clearSearch').hidden=!search.value;
    el('explore').setAttribute('aria-pressed',String(!savedOnly));
    el('saved').setAttribute('aria-pressed',String(savedOnly));
    el('sortLabel').textContent=sort.selectedOptions[0].text;
  }
  function refresh(animate=true) {
    clearTimeout(typing);
    typing=null;
    stopTour();
    showList();
    updateFilters();
    const query=normalize(search.value);
    const countries = {us:'united states', usa:'united states', uk:'united kingdom', uae:'united arab emirates'};
    const words=(Object.hasOwn(countries,query) ? countries[query] : query).split(' ').filter(Boolean);
    results=places.filter(p=>(!savedOnly||saved.has(p.slug)) && (!region.value||region.value===p.region)
      && (!category.value||p.category.includes(category.value)) && words.every(s=>searchText.get(p).includes(s)));
    if (sort.value!=='featured')
      results.sort((a,b)=>a[sort.value].localeCompare(b[sort.value])||a.name.localeCompare(b.name));
    else if (words.length) {
      const phrase=words.join(' ');
      const score=p=>normalize(p.name).startsWith(phrase)?0:normalize(p.name+' '+p.city+' '+p.country).includes(phrase)?1:2;
      results.sort((a,b)=>score(a)-score(b));
    }
    const n=results.length;
    el('counter').textContent=`${n} ${savedOnly?'saved ':''}${n===1?'destination':'destinations'}`;
    tour.disabled=n<2;
    tour.title=n<2?'Choose at least two places for a tour':'';
    el('sortBy').hidden=n<2;
    list.scrollTop=0;
    if (n) list.replaceChildren(...results.map(card));
    else {
      const emptySaved=savedOnly&&!saved.size;
      list.innerHTML=`<div class="empty">${icon(emptySaved?'heart':'search-x')}
        <h2>${emptySaved?'No saved places yet':'No places found'}</h2>
        <p>${emptySaved?'Tap the heart on a destination to keep it here.':'Try another place or clear the filters to see more destinations.'}</p>
        <button class="outline">${emptySaved?'Explore destinations':'Clear filters'}</button></div>`;
      list.querySelector('button').onclick=()=>reset(emptySaved?false:savedOnly);
    }
    map.update(results,null,animate);
  }
  function reset(onlySaved) {
    savedOnly=onlySaved;
    search.value=region.value=category.value='';
    sort.value='featured';
    setExpanded(false);
    refresh();
  }
  el('explore').onclick=()=>reset(false);
  el('saved').onclick=()=>reset(true);
  el('clearSearch').onclick=()=>{ search.value=''; refresh(); search.focus(); };
  search.oninput=()=>{
    clearTimeout(typing);
    el('clearSearch').hidden=!search.value;
    typing=setTimeout(()=>refresh(false),115);
  };
  search.onkeydown=e=>{
    if(e.key==='Enter'){
      e.preventDefault();
      refresh(false);
      if (results.length) openPlace(results[0]);
    }
  };
  region.onchange=category.onchange=sort.onchange=()=>refresh();
  el('quickFilters').onclick=e=>{
    const b=e.target.closest('button');
    if(!b) return;
    category.value=b.dataset.cat;
    if (!category.value) search.value=region.value='';
    if (app.classList.contains('expanded')) setExpanded(false);
    refresh();
  };

  function setURL(p) {
    const next=p?'#place='+p.slug:'';
    if(location.hash===next) return;
    try { history.replaceState(null,'',location.href.split('#')[0]+next); }
    catch { /* Locked-down local file viewers may not allow history updates. */ }
  }
  function panel(open) {
    app.classList.toggle('viewing',open);
    el('filters').hidden=el('results').hidden=open;
    el('details').hidden=!open;
  }
  function showList() {
    if (!selected) return;
    selected=null;
    panel(false);
    setURL(null);
  }
  function openPlace(p, duringTour=false, animate=true) {
    clearTimeout(typing);
    if (!duringTour) stopTour();
    if (app.classList.contains('expanded')) setExpanded(false);
    selected=p;
    panel(true);
    setURL(p);
    syncHeart(el('saveDetail'),p);
    const [lat,lng]=[p.lat,p.lng];
    const coords=lat+','+lng;
    const maps='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(coords);
    const street='https://www.google.com/maps/@?api=1&map_action=pano&viewpoint='+encodeURIComponent(coords);
    const wiki='https://en.wikipedia.org/wiki/'+encodeURIComponent(p.wiki);
    const main=el('place');
    main.innerHTML=`
      <div class="photo"><img src="images/${p.id}.jpg" alt="${p.name}">
        <a href="credits.html#photo-${p.id}" target="_blank" rel="noopener">${p.credit} · ${p.license}</a>
      </div>
      <div aria-live="polite"><h2>${p.name}</h2>${locationLine(p)}</div>
      ${tags(p)}
      <p>${p.short}</p>
      <div class="dates">${icon('calendar-days')}<b>Best time to visit</b>${p.bestTime}</div>
      <h3>Highlights</h3>
      <ul>${p.experiences.map(x=>`<li>${icon('circle-check')}${x}</li>`).join('')}</ul>
      <div class="actions">
        <a id="googleMaps" class="primary" href="${maps}" target="_blank" rel="noopener">Google Maps ${icon('arrow-up-right')}</a>
        <a id="street" class="outline" href="${street}" target="_blank" rel="noopener">Street View ${icon('arrow-up-right')}</a>
      </div>
      <small class="fine">Street View coverage varies by location.</small>
      <a class="wiki" href="${wiki}" target="_blank" rel="noopener">${icon('book-open')}Read on Wikipedia ${icon('arrow-up-right')}</a>`;
    main.scrollTop=0;
    if (!duringTour && keyboardMode) el('back').focus({preventScroll:true});
    map.update(results,p,animate);
    el('step').textContent=(results.indexOf(p)+1)+' of '+results.length;
  }
  function back() {
    if (!selected) return;
    const old=selected;
    stopTour();
    showList();
    map.update(results,null);
    if (keyboardMode) el('card-'+old.id)?.querySelector('.view').focus({preventScroll:true});
  }
  el('back').onclick=back;
  el('saveDetail').onclick=()=>toggleSaved(selected);
  el('share').onclick=async()=>{
    const url='https://bhuvanbhuvi043.github.io/world-tourism-map-explorer/#place='+selected.slug;
    try { await navigator.clipboard.writeText(url); notify('Destination link copied'); }
    catch { window.prompt('Copy this destination link',url); }
  };
  function updateTour() {
    tour.innerHTML=icon(touring?'square':'play')+(touring?'Stop tour':'Auto tour');
    el('tourBar').hidden=!touring;
    el('pause').innerHTML=icon(playing?'pause':'play');
    el('pause').setAttribute('aria-label',playing?'Pause tour':'Resume tour');
    for (const id of ['previous','next','pause']) el(id).disabled=results.length<2;
  }
  function schedule() {
    clearTimeout(tick);
    if (playing && results.length>1) tick=setTimeout(()=>advance(1),7500);
  }
  function advance(step) {
    if (!results.length) return stopTour();
    const i=results.indexOf(selected);
    openPlace(results[(i+step+results.length)%results.length],true);
    schedule();
  }
  function pauseTour() {
    if (!playing) return;
    playing=false;
    clearTimeout(tick);
    updateTour();
  }
  function stopTour() {
    if (!touring) return;
    touring=playing=false;
    clearTimeout(tick);
    updateTour();
  }
  tour.onclick=()=>{
    if (touring) { stopTour(); return; }
    if (typing) refresh(false);
    if (results.length<2) return;
    if (app.classList.contains('expanded')) setExpanded(false);
    touring=true;
    playing=results.length>1;
    updateTour();
    openPlace(selected||results[0],true);
    schedule();
  };
  el('pause').onclick=()=>{ playing=!playing; updateTour(); schedule(); };
  el('previous').onclick=()=>advance(-1);
  el('next').onclick=()=>advance(1);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) pauseTour(); });
  el('aboutBtn').onclick=()=>{ pauseTour(); el('about').showModal(); };
  el('close').onclick=()=>el('about').close();
  el('about').addEventListener('click',e=>{
    if(e.target===el('about') && !el('about').matches(':hover')) el('about').close();
  });
  document.addEventListener('keydown',e=>{
    if (e.key!=='Escape'||el('about').open) return;
    if (app.classList.contains('expanded')) setExpanded(false);
    else if(selected) back();
  });
  function readURL() {
    const slug=location.hash.split('#place=')[1];
    const place=places.find(p=>p.slug===slug);
    if(place){
      if (!results.includes(place)) reset(false);
      openPlace(place,false,false);
    } else if (selected) back();
  }
  updateCount();
  refresh(false);
  readURL();
  addEventListener('hashchange',readURL);
})();
