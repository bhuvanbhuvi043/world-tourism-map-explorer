// OpenLayers is bundled locally so the overview also works from a file or without a tile service.
function createExplorerMap({ choose, manual, setExpanded }) {
  const el = id => document.getElementById(id);
  const world = 40075016.68557849;
  const half = world / 2;
  const extent = [-half, -half, half, half];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = el('canvas');
  const lettering = el('lettering');
  const markerRoot = el('markers');
  const coordinates = new Map(places.map(p => [p, Geo.fromLonLat([p.lng, p.lat])]));
  const view = new Geo.View({
    center: Geo.fromLonLat([10, 18]), zoom: 2, minZoom: 0, maxZoom: 18,
    extent, constrainOnlyCenter: true, enableRotation: false
  });
  const overview = file => new Geo.ImageStatic({
    imageExtent: extent, projection: 'EPSG:3857', url: 'assets/' + file + '.webp'
  });
  const sheets = {map: overview('world'), dark: overview('night')};
  const atlas = new Geo.ImageLayer({ source: sheets.map });
  const street = new Geo.VectorTileLayer({
    visible: false, declutter: true, minZoom: 4.65, renderMode: 'hybrid',
    renderBuffer: 75, style: streetStyle
  });
  const satellite = new Geo.TileLayer({ visible: false });
  const map = new Geo.Map({
    target: 'map', view, layers: [atlas, street, satellite], controls: [],
    interactions: Geo.interactions({ altShiftDragRotate: false, pinchRotate: false })
  });
  let mode = 'map';
  let items = [], selected = null, groups = [], layoutKey = '', highlight = null;
  let fitOnResize = true, lastSize = '', failed = null, loading = false, desired = null;
  let tileSession = 0;
  let loadingHint, deadline;
  function clearLoading() {
    clearTimeout(loadingHint);
    clearTimeout(deadline);
    el('loading').hidden = true;
  }
  function watchLoading() {
    if (failed || (!loading && mode !== 'satellite' && view.getZoom() <= 4.65)) return;
    clearLoading();
    loadingHint = setTimeout(() => el('loading').hidden = false, 480);
    deadline = setTimeout(() => {
      if (mode === 'satellite') fail('satellite');
      else if (view.getZoom() > 4.65) fail('map');
      else clearLoading();
    }, 12000);
  }
  map.on('loadstart', watchLoading);
  map.on('loadend', () => { if (!loading) clearLoading(); });
  const palette = {
    map: {ground:'#f5f3eb', park:'#cce7c4', forest:'#bfdfbb', water:'#a8dbef', urban:'#edeae5', building:'#e0dcd5',
      road:'#ffffff', main:'#ffcb83', major:'#ffad7b', border:'#a699b0', text:'#475863', city:'#293e50', halo:'#ffffff', sand:'#f9ebc4'},
    dark: {ground:'#223745', park:'#234b45', forest:'#234641', water:'#0d2336', urban:'#2a404e', building:'#374e5e',
      road:'#53697a', main:'#a68b61', major:'#d8906a', border:'#8b8497', text:'#cedee8', city:'#f6fafb', halo:'#1b303f', sand:'#4c493c'}
  };
  const styleCache = new Map();
  // OpenMapTiles data is styled here with canvas primitives. No hosted styles, glyphs or API keys.
  function streetStyle(feature, resolution) {
    const p = feature.getProperties(), layer = p.layer, type = p.class;
    const c = palette[mode] || palette.map;
    const z = Math.round(Math.log2(world / resolution / 256));
    function shape(color, order, width = 0) {
      const key = [color, order, width].join('/');
      if (!styleCache.has(key)) {
        styleCache.set(key, new Geo.Style({
          zIndex: order,
          fill: width ? undefined : new Geo.Fill({color}),
          stroke: width ? new Geo.Stroke({color, width, lineJoin: 'round', lineCap: 'round'}) : undefined
        }));
      }
      return styleCache.get(key);
    }
    if (layer === 'landcover' || layer === 'landuse') {
      if (['wood','forest','scrub'].includes(type)) return shape(c.forest, 2);
      if (['grass','park','cemetery','farmland','garden','meadow','recreation_ground'].includes(type)) return shape(c.park, 2);
      if (['sand','beach'].includes(type)) return shape(c.sand, 2);
      if (['residential','industrial','commercial','retail'].includes(type)) return shape(c.urban, 1);
    }
    if (layer === 'park') return shape(c.park, 1);
    if (layer === 'water') return shape(c.water, 3);
    if (layer === 'waterway') return shape(c.water, 4, type === 'river' ? 2 : 1);
    if (layer === 'boundary' && !Number(p.maritime) && Number(p.admin_level) <= 4)
      return shape(c.border, 5, Number(p.admin_level) === 2 ? 1.35 : .65);
    if (layer === 'building' && z >= 15) return shape(c.building, 6);
    if (layer === 'transportation') {
      const rank = ({motorway:4,trunk:4,primary:3,secondary:2,tertiary:2,minor:1,service:1,path:0})[type];
      if (rank === undefined || z < [15,12,10,8,5][rank]) return;
      const width = Math.min(14, Math.max(.8, (rank + .8) * 2 ** ((z - 14) / 2)));
      return shape(rank < 3 ? c.road : rank === 3 ? c.main : c.major, 7 + rank, width);
    }
    const road = layer === 'transportation_name', place = layer === 'place', poi = layer === 'poi';
    const water = layer === 'water_name';
    if (!(place || road || water || poi)) return;
    const name = p['name:en'] || p.name_en || p.name;
    if (!name || name.length > 52 || (road && z < 13) || (poi && (z < 15 || p.rank > 7))) return;
    if (place && (type === 'continent' || (type === 'country' && z > 8)
      || (z < 8 && !['country','city','state'].includes(type)) || (type === 'village' && z < 11))) return;
    const big = place && ['country','city'].includes(type);
    const along = road || (water && feature.getType().includes('Line'));
    return new Geo.Style({ zIndex: big ? 20 : place ? 18 : poi ? 14 : 12, text: new Geo.Text({
      text: type === 'country' ? name.toUpperCase() : name, placement: along ? 'line' : 'point',
      font: `${big ? 700 : 550} ${big ? 14 : place ? 12 : 11}px "DM Sans", sans-serif`,
      padding: [3,5,3,5], overflow: !along, maxAngle: .42,
      fill: new Geo.Fill({color: big ? c.city : c.text}),
      stroke: new Geo.Stroke({color:c.halo, width:3})
    })});
  }

  function syncCredits() {
    const sat = mode === 'satellite';
    const detailed = !sat && view.getZoom() > 4.65 && street.getVisible();
    el('earthCredit').hidden = sat || detailed;
    el('streetCredit').hidden = !detailed;
    el('satCredit').hidden = !sat;
  }
  function fail(layer) {
    if (failed === layer || (layer === 'satellite') !== (mode === 'satellite')) return;
    clearLoading();
    failed = layer;
    const note = el('mapNotice');
    note.querySelector('span').textContent = (layer === 'satellite' ? 'Satellite imagery' : 'Street detail') + ' unavailable. Showing the world map.';
    note.hidden = false;
    if (layer === 'satellite') {
      satellite.setSource(null);
      switchLayer('map', false);
    }
    else {
      street.setVisible(false);
      street.setSource(null);
      view.cancelAnimations();
      view.setMaxZoom(4.6);
      syncCredits();
    }
  }
  // Resolve the current versioned vector tile URL only when someone zooms in.
  async function ensureDetail() {
    if (mode === 'satellite' || street.getSource() || loading || failed === 'map') return;
    loading = true;
    watchLoading();
    const run = ++tileSession;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const response = await fetch('https://tiles.openfreemap.org/planet', {signal: controller.signal});
      if (!response.ok) throw new Error('Tile index unavailable');
      const index = await response.json();
      if (run !== tileSession) return;
      const url = index.tiles[0];
      if (!url.startsWith('https://tiles.openfreemap.org/')) throw new Error('Invalid map source');
      const source = new Geo.VectorTileSource({
        format: new Geo.MVT({layers:['landcover','landuse','water','waterway','park','boundary','building','transportation','transportation_name','place','poi','water_name']}),
        url, wrapX: false, tileSize: 512, maxZoom: index.maxzoom, transition: 120
      });
      source.on('tileloaderror', () => {
        if (source === street.getSource() && view.getZoom() > 4.65) fail('map');
      });
      street.setSource(source);
      street.setVisible(mode !== 'satellite');
      syncCredits();
    } catch {
      if (run === tileSession) fail('map');
    } finally {
      clearTimeout(timeout);
      if (run === tileSession) {
        loading = false;
        if (view.getZoom() <= 4.65 && mode !== 'satellite') clearLoading();
      }
    }
  }
  function switchLayer(next, clearError = true) {
    clearLoading();
    if (clearError) {
      failed = null;
      el('mapNotice').hidden = true;
      if (view.getMaxZoom() !== 18) view.setMaxZoom(18);
    }
    mode = next;
    const sat = mode === 'satellite';
    canvas.classList.toggle('dark', mode === 'dark');
    for (const b of el('layers').children) b.setAttribute('aria-pressed', String(b.dataset.layer === mode));
    atlas.setSource(sheets[mode] || sheets.map);
    if (sat && !satellite.getSource()) {
      const source = new Geo.XYZ({
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        maxZoom: 18, wrapX: false, transition: 170
      });
      source.on('tileloaderror', () => {
        if (source === satellite.getSource() && mode === 'satellite') {
          fail('satellite');
        }
      });
      satellite.setSource(source);
    }
    satellite.setVisible(sat);
    street.setVisible(!sat && Boolean(street.getSource()));
    if (!sat) {
      street.setBackground(palette[mode].ground);
      street.changed();
      if (view.getZoom() > 4.65) ensureDetail();
    }
    syncCredits();
    map.render();
  }
  el('layers').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) switchLayer(b.dataset.layer);
  });
  el('retry').onclick = () => {
    switchLayer(failed === 'satellite' ? 'satellite' : mode);
    if (desired && mode !== 'satellite') go(desired.center, desired.zoom);
  };
  view.on('change:resolution', () => {
    if (view.getZoom() > 4.65) ensureDetail();
    syncCredits();
  });
  switchLayer('map');

  function go(center, zoom, animate = true) {
    desired = {center, zoom};
    if (zoom > 4.65) ensureDetail();
    view.cancelAnimations();
    const duration = animate && !reduceMotion.matches ? 540 : 0;
    zoom = Math.max(view.getMinZoom(), Math.min(view.getMaxZoom(), zoom));
    if (duration) view.animate({center, zoom, duration});
    else { view.setCenter(center); view.setZoom(zoom); }
  }
  function worldZoom() {
    const [w,h] = map.getSize();
    const allowance = h < 290 ? 98 : w < 630 ? 160 : 187;
    return Math.max(-.4, Math.log2(Math.min(w * .97, (h - allowance)*2.23) / 256));
  }
  function bounds(list, isGroup = false, animate = true) {
    const [w,h] = map.getSize();
    const [x1,y1,x2,y2] = Geo.boundingExtent(list.map(d => coordinates.get(d)));
    const available = Math.max(1, w - (w < 600 ? 85 : 145));
    const resolution = Math.max((x2 - x1) / available, (y2 - y1) / Math.max(80,h - (h < 450 ? 135 : 195)));
    let zoom = Math.min(14, Math.log2(world / 256 / resolution));
    if (isGroup) zoom = Math.max(zoom, view.getZoom() + 1.3);
    go([(x1+x2)/2,(y1+y2)/2], zoom, animate);
  }
  function focus(p, animate = true) {
    const tags = p.category;
    let zoom = tags.includes('Heritage') ? 15 : tags.includes('City') ? 12 : tags.includes('Island') ? 9 : 11;
    if ([0,14,20,23,39,47,55,62,63,65,70,126].includes(p.id)) zoom = 16;
    if ([30,36,71,94,96,121,123,127,133].includes(p.id)) zoom = 7.7;
    if (p.id === 30) zoom = 6.7;
    const [x,y] = coordinates.get(p);
    go([x,y + (canvas.clientHeight < 440 ? 24 : 36) * world / 256 / 2 ** zoom], zoom, animate);
  }
  function fit(animate = true) {
    fitOnResize = true;
    if (selected) focus(selected,animate);
    else if (items.length === 1) focus(items[0],animate);
    else if (items.length && items.length !== places.length) bounds(items,false,animate);
    else go(Geo.fromLonLat([9,canvas.clientHeight < 290 ? 0 : 16]),worldZoom(),animate);
  }
  function resize() {
    const size = map.getSize();
    if (!size || !size[0] || !size[1] || lastSize === size.join()) return;
    lastSize = size.join();
    layoutKey = '';
    view.setMinZoom(worldZoom());
    if (fitOnResize) fit(false);
  }
  function zoomBy(delta) {
    manual();
    fitOnResize = false;
    go(view.getCenter(),view.getZoom()+delta);
  }
  el('plus').onclick = () => zoomBy(1);
  el('minus').onclick = () => zoomBy(-1);
  el('fit').onclick = () => { manual(); fit(); };
  el('expand').onclick = () => setExpanded(!el('app').classList.contains('expanded'));
  for (const event of ['wheel','pointerdown','keydown']) el('map').addEventListener(event, () => {
    manual();
    fitOnResize = false;
  }, { passive:true });
  map.on('change:size', resize);

  // Group in screen space. Recompute only on zoom, keeping pins stable when panning.
  function groupPlaces(scale, radius) {
    const result = items.map(place => ({center:coordinates.get(place), list:[place]}));
    while (result.length > 1) {
      let closest = (radius * scale) ** 2, a, b;
      for (let i=0; i<result.length; i++) {
        const left = result[i];
        if (left.list[0] === selected) continue;
        for (let j=i+1; j<result.length; j++) {
          const right = result[j];
          if (right.list[0] === selected) continue;
          const dx = left.center[0] - right.center[0], dy = left.center[1] - right.center[1];
          const dist = dx*dx + dy*dy;
          if (dist < closest) { closest = dist; a = i; b = j; }
        }
      }
      if (a === undefined) break;
      const l = result[a], r = result[b], n = l.list.length, m = r.list.length;
      l.center = l.center.map((c, i) => (c*n + r.center[i]*m)/(n+m));
      l.list.push(...r.list);
      result.splice(b,1);
    }
    // Selected markers get priority if nearby places would occupy the same pixels.
    if (!selected) return result;
    const [sx,sy] = coordinates.get(selected);
    return result.filter(g => g.list[0] === selected || Math.hypot(g.center[0]-sx, g.center[1]-sy) > radius*scale*.8);
  }
  const pinShape = '<svg aria-hidden="true" viewBox="0 0 32 40"><path d="M16 38S2 25 2 16a14 14 0 1 1 28 0c0 9-14 22-14 22Z" fill="#fa7049" stroke="white" stroke-width="2.5" stroke-linejoin="round"/><circle cx="16" cy="16" r="5" fill="white"/></svg>';
  function marker(g, compact) {
    const p = g.list[0], n = g.list.length, group = n > 1;
    const size = (compact ? 32 : 48) + (n >= 9 ? 9 : n >= 4 ? 4 : 0);
    const b = document.createElement('button');
    b.className = 'pin' + (group ? ' group' : '') + (p === selected ? ' selected' : '');
    b.style.setProperty('--size', size+'px');
    const title = group ? n + ' destinations' : p.name;
    b.setAttribute('aria-label',group ? 'Zoom to '+title+' near '+p.name : p.name+', '+p.country);
    const picture = `<img src="images/${p.id}.jpg" alt=""><b>${n}</b>`;
    const caption = group ? g.list.slice(0,2).map(d => d.name).join(', ')+(n>2?'…':'') : p.country;
    b.innerHTML = `<span class="symbol">${group ? picture : pinShape}</span><span class="tip">${title}<small>${caption}</small></span>`;
    b.onclick = () => {
      manual();
      if (group) {
        fitOnResize = false;
        bounds(g.list,true);
      } else choose(p);
    };
    b.onmouseenter = () => document.getElementById('card-'+p.id)?.classList.add('highlight');
    b.onmouseleave = () => document.getElementById('card-'+p.id)?.classList.remove('highlight');
    b.classList.toggle('highlight', g.list.includes(highlight));
    g.button = b;
    g.size = group ? size : (compact ? 28 : 34);
    return b;
  }

  const continents = [
    ['NORTH AMERICA',-104,54],['SOUTH AMERICA',-59,-7],['EUROPE',23,56],
    ['AFRICA',17,6],['ASIA',90,54],['OCEANIA',137,-25],['GREENLAND',-41,72],['ANTARCTICA',4,-76],
    ['North Pacific',-153,24],['South Pacific',-127,-33],['North Atlantic',-40,32],
    ['South Atlantic',-20,-31],['Indian Ocean',78,-25],['Arctic Ocean',80,80]
  ].map(([text,x,y],i)=>[text,Geo.fromLonLat([x,y]),0,i>=8?'sea':'region']);
  const countries = labels.map(([name,x,y,min,z])=>[z < 10 ? name.toUpperCase() : name,Geo.fromLonLat([x,y]),min,z < 10 ? 'country' : 'city']);
  const pen = lettering.getContext('2d');
  function drawNames(w,h,z,occupied) {
    const ratio = Math.min(2,devicePixelRatio);
    if (lettering.width !== Math.round(w*ratio) || lettering.height !== Math.round(h*ratio)) {
      lettering.width = Math.round(w*ratio); lettering.height = Math.round(h*ratio);
    }
    pen.setTransform(ratio,0,0,ratio,0,0);
    pen.clearRect(0,0,w,h);
    if (z > 4.65 && (mode === 'satellite' || street.getVisible())) return;
    const dark = mode !== 'map', small = w < 650;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    for (const [text,point,min,type] of z < 2.75 ? continents : countries) {
      if (z < min) continue;
      const [x,y] = map.getPixelFromCoordinate(point);
      if (x < -25 || y < (small ? 52 : 76) || x > w+25 || y > h-12) continue;
      const region = type === 'region', sea = type === 'sea', city = type === 'city';
      if (small && sea && z<1.25) continue;
      const size = region ? (small ? 10 : 13) : sea ? 13 : city ? 11 : 12;
      pen.font = `${sea ? 'italic 500' : region ? '750' : '650'} ${size}px "DM Sans", sans-serif`;
      pen.letterSpacing = region ? (small?'1px':'2.2px') : city ? '0px' : '1px';
      const length = pen.measureText(text).width/2;
      let offset = [0];
      if (region) offset.push(-17,17,-32,32);
      const dy = offset.find(d => occupied.every(([px,py,rx,ry]) =>
        Math.abs(px-x)>rx+length+3 || Math.abs(py-y-d)>ry+8 ));
      if (dy === undefined) continue;
      occupied.push([x,y+dy,length+8,9]);
      pen.lineWidth = sea ? 2 : 3;
      pen.lineJoin = 'round';
      pen.strokeStyle = dark ? '#162839a6' : (sea ? '#bde6f2aa' : '#ffffffa0');
      pen.fillStyle = dark ? '#e2f1f7' : sea ? '#447fa2' : region ? '#596e72' : '#526771';
      pen.strokeText(text,x,y+dy);
      pen.fillText(text,x,y+dy);
    }
  }
  map.on('postrender', () => {
    const [w,h] = map.getSize();
    if (!w || !h || !map.getPixelFromCoordinate([0,0])) return;
    const compact = w < 620;
    const zoom = view.getZoom();
    const step = Math.round(zoom*4)/4;
    const key = step+'-'+compact;
    if (!layoutKey || (layoutKey !== key && !view.getAnimating())) {
      groups = groupPlaces(world / 256 / 2 ** step, compact ? 44 : 62);
      markerRoot.replaceChildren(...groups.map(g => marker(g,compact)));
      layoutKey = key;
    }
    const occupied = [[w/2,h-38,w/2,40]];
    for (const g of groups) {
      const [x,y] = map.getPixelFromCoordinate(g.center);
      const b = g.button;
      b.hidden = x < -6 || x > w+6 || y < -6 || y > h+40;
      if (b.hidden) continue;
      b.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
      b.classList.toggle('below', y < 146);
      b.lastElementChild.style.transform = `translateX(${Math.max(0,105-x)-Math.max(0,x-w+105)}px)`;
      occupied.push([x, y-(g.list.length===1?g.size/2:0), g.size/2+1,g.size/2+2]);
    }
    drawNames(w,h,zoom,occupied);
    el('minus').disabled = zoom <= view.getMinZoom()+.01;
    el('plus').disabled = zoom >= view.getMaxZoom()-.01;
  });
  document.fonts.ready.then(() => map.render());
  return {
    update(list, selection, animate = true) {
      items = list;
      selected = selection;
      layoutKey = '';
      highlight = null;
      map.updateSize();
      fit(animate);
      map.render();
    },
    highlight(p) {
      highlight = p;
      for (const g of groups) g.button.classList.toggle('highlight',g.list.includes(p));
    },
    resize() { map.updateSize(); resize(); map.render(); }
  };
}
