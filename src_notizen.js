
/* =====================================================================
   nx61: NOTIZEN – handschriftliche Notizbücher (wie GoodNotes / Samsung Notes)
   Notizbücher sind Einträge in „drive“ (kind:'notebook') → erscheinen in Dateien,
   lassen sich teilen, als PDF exportieren, in Chats senden und an Hausaufgaben hängen.
   ===================================================================== */
SX.notizen = '<rect x="12" y="6" width="42" height="52" rx="9" fill="#FFB224"/><rect x="12" y="6" width="12" height="52" rx="6" class="sx-ink"/>'+[16,26,36,46].map(y=>'<rect x="8" y="'+y+'" width="10" height="4" rx="2" fill="#FFB224"/>').join('')+'<path d="M48 22 30 40l-3 9 9-3 18-18z" fill="#3E63DD"/><path d="M27 49l3-9 6 6z" class="sx-ink"/>';
APPS.push({id:'notizen', name:'Notizen', d:'Handschriftliche Notizbücher'});
SB_GROUPS[1][1].push('notizen');
APP_TINT.notizen = '#E5A000';
KINDS.notebook = {n:'Notizbuch', ic:'menu_book' in MS ? 'menu_book' : 'description', col:'#E5A000'};
UD_PAGE.notizen = 'TakingNotes';

const NB_SIZES = { a4:{n:'A4 hoch', w:794, h:1123}, a4q:{n:'A4 quer', w:1123, h:794}, a5:{n:'A5 hoch', w:559, h:794}, wb:{n:'Whiteboard', w:1600, h:1000} };
const NB_TPL = [['leer','Blanko'],['liniert','Liniert'],['kariert','Kariert'],['punkte','Gepunktet'],['cornell','Cornell'],['schmal','Liniert eng'],['noten','Notenlinien'],['check','Checkliste'],['wochen','Wochenplan'],['millimeter','Millimeter']];
const NB_PAPER = [['#FFFFFF','Weiß'],['#FBF7EE','Creme'],['#F2F3F5','Grau'],['#1F2126','Dunkel']];
const NB_COVERS = [
  {id:'c1', bg:'#1C2024', fg:'#fff'}, {id:'c2', bg:'#3E63DD', fg:'#fff'}, {id:'c3', bg:'#12A594', fg:'#fff'}, {id:'c4', bg:'#FF5A4E', fg:'#fff'},
  {id:'c5', bg:'#FFB224', fg:'#1C2024'}, {id:'c6', bg:'#8E4EC6', fg:'#fff'}, {id:'c7', bg:'#E9E4D8', fg:'#1C2024'}, {id:'c8', bg:'#0EA5E9', fg:'#fff'},
  {id:'p1', bg:'#3E63DD', fg:'#fff', pat:'dots'}, {id:'p2', bg:'#12A594', fg:'#fff', pat:'stripes'}, {id:'p3', bg:'#FFB224', fg:'#1C2024', pat:'grid'}, {id:'p4', bg:'#1C2024', fg:'#fff', pat:'circles'},
  {id:'p5', bg:'#FF5A4E', fg:'#fff', pat:'waves'}, {id:'p6', bg:'#8E4EC6', fg:'#fff', pat:'blocks'}, {id:'p7', bg:'#F4F4F2', fg:'#1C2024', pat:'blocks2'}, {id:'p8', bg:'#30A46C', fg:'#fff', pat:'dots'}
];
const NB_COLORS = ['#1C2024','#3E63DD','#E54666','#12A594','#FFB224','#8E4EC6','#0EA5E9','#FFFFFF'];
const NB_HL = ['#FFE14D','#7CF0A9','#8BD3FF','#FF9EC4','#FFB774'];
const NB_PENS = [['fountain','Füller'],['ball','Kugelschreiber'],['brush','Pinsel'],['pencil','Bleistift']];
const NB_SHAPES = [['rect','Rechteck'],['ellipse','Ellipse'],['line','Linie'],['arrow','Pfeil'],['triangle','Dreieck']];

function nbCoverArt(cv, title, big){ const c = NB_COVERS.find(x=>x.id===cv) || NB_COVERS[1]; let pat = '';
  if(c.pat==='dots') pat = '<pattern id="pd'+c.id+'" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2" fill="#fff" opacity=".22"/></pattern><rect width="120" height="160" fill="url(#pd'+c.id+')"/>';
  if(c.pat==='stripes') pat = '<pattern id="ps'+c.id+'" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="14" fill="#fff" opacity=".14"/></pattern><rect width="120" height="160" fill="url(#ps'+c.id+')"/>';
  if(c.pat==='grid') pat = '<pattern id="pg'+c.id+'" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M12 0H0V12" fill="none" stroke="#1C2024" stroke-opacity=".12"/></pattern><rect width="120" height="160" fill="url(#pg'+c.id+')"/>';
  if(c.pat==='circles') pat = '<circle cx="100" cy="30" r="40" fill="#FFB224"/><circle cx="30" cy="140" r="34" fill="#FF5A4E"/><circle cx="70" cy="150" r="16" fill="#3E63DD"/>';
  if(c.pat==='waves') pat = [0,1,2,3,4,5].map(i=>'<path d="M-10 '+(30+i*24)+' q15 -10 30 0 t30 0 t30 0 t30 0 t30 0" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="5"/>').join('');
  if(c.pat==='blocks') pat = '<rect x="64" y="-10" width="70" height="70" rx="20" fill="#FFB224"/><rect x="-14" y="110" width="70" height="70" rx="35" fill="#12A594"/>';
  if(c.pat==='blocks2') pat = '<rect x="70" y="0" width="50" height="50" fill="#3E63DD"/><circle cx="95" cy="75" r="25" fill="#FF5A4E"/><rect x="0" y="120" width="60" height="40" rx="20" fill="#FFB224"/>';
  return '<svg class="nb-cv" viewBox="0 0 120 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="120" height="160" fill="'+c.bg+'"/>'+pat+'<rect x="0" y="0" width="8" height="160" fill="#000" opacity=".12"/>'+
    '<rect x="20" y="58" width="80" height="34" rx="8" fill="#fff" opacity=".95"/><text x="60" y="'+(title.length>14?72:79)+'" text-anchor="middle" font-family="Plus Jakarta Sans" font-weight="700" font-size="'+(title.length>14?8:10)+'" fill="#1C2024">'+esc(title.slice(0,18))+'</text>'+(title.length>14?'<text x="60" y="84" text-anchor="middle" font-family="Plus Jakarta Sans" font-weight="700" font-size="8" fill="#1C2024">'+esc(title.slice(18,36))+'</text>':'')+'</svg>'; }

/* ---------- Bibliothek ---------- */
const notebooks = () => drive().filter(x=>x.kind==='notebook' && !x.trashed && (isTeacher() || isMine(x) || (x.shared||[]).includes(S.session?.id)));
function vNotizen(){ const t = isTeacher(); const f = S.ui.nbF || 'alle';
  const all = notebooks().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)); const list = all.filter(x=>f==='alle' || (f==='ich'?isMine(x):!isMine(x)));
  const nav = [['alle','Alle Notizbücher', all.length],['ich','Von mir', all.filter(isMine).length],['geteilt', t?'Geteilt':'Von meiner Lehrkraft', all.filter(x=>!isMine(x)).length]];
  const left = '<aside class="gc-l"><div class="gc-lh"><h1>Notizen</h1></div><div class="gcal-cr"><button class="gcal-new" data-a="nbNewOpen">'+mi('add')+'Neu</button></div>'+
    '<div class="gc-ls">'+nav.map(([k,l,n])=>'<button class="gc-i'+(f===k?' on':'')+'" data-a="nbF" data-f="'+k+'">'+mi(k==='alle'?'menu_book' in MS?'menu_book':'description':k==='ich'?'person':'group')+'<span class="gc-t"><span class="gc-n"><b>'+l+'</b></span></span><span class="gc-c">'+n+'</span></button>').join('')+
    '<div class="gc-sec">Importieren</div><button class="gc-i" data-a="nbImportPick">'+mi('upload' in MS?'upload':'add')+'<span class="gc-t"><span class="gc-n"><b>PDF importieren</b></span></span></button></div>'+
    '<input type="file" id="nb-pdf-in" accept="application/pdf" hidden></aside>';
  const cards = list.map(x=>'<div class="nbl-it" tabindex="0" data-a="nbOpen" data-id="'+esc(x.id)+'"><div class="nbl-cv">'+nbCoverArt(x.cover, x.name||'Notizbuch')+'</div><b>'+esc(x.name||'Notizbuch')+'</b><small>'+((x.pages||[]).length)+' Seite'+((x.pages||[]).length===1?'':'n')+' · '+ago(x.updatedAt||Date.now())+(isMine(x)?'':' · geteilt')+'</small></div>').join('');
  const newCard = '<button class="nbl-it nbl-new" data-a="nbNewOpen"><div class="nbl-cv"><span>'+mi('add')+'</span></div><b>Neues Notizbuch</b><small>Umschlag und Papier wählen</small></button>';
  return '<div class="chat gc gnb">'+left+'<section class="gc-m"><div class="gc-h"><div class="gc-ht"><b>'+nav.find(n=>n[0]===f)[1]+'</b><small>'+list.length+' Notizbücher</small></div></div><div class="gx-b nbl"><div class="nbl-g">'+(t||true?newCard:'')+cards+'</div>'+(list.length?'':'<div class="gc-empty">'+ill('empty')+'<b>Noch keine Notizbücher</b><span>Leg ein Notizbuch an oder importiere ein PDF, um darauf zu schreiben.</span></div>')+'</div></section></div>'; }
A.nbF = el => { S.ui.nbF = el.dataset.f; render(); };
{ const _v = view; view = function(){ return S.route==='notizen' ? vNotizen() : _v(); }; }

/* Neues Notizbuch */
M.nbNew = d => ({ title:'Neues Notizbuch', body:
  '<div class="fld"><label>Titel</label><input class="inp" data-k="name" value="'+esc(d.name)+'" placeholder="z. B. Mathe Klasse 5"></div>'+
  '<div class="fld"><label>Umschlag</label><div class="nbn-cv">'+NB_COVERS.map(c=>'<button type="button" class="nbn-c'+(d.cover===c.id?' on':'')+'" data-a="nbNewSet" data-k="cover" data-v="'+c.id+'">'+nbCoverArt(c.id, d.name||'Titel')+'</button>').join('')+'</div></div>'+
  '<div class="fld"><label>Papier</label><div class="nbn-tp">'+NB_TPL.map(([k,l])=>'<button type="button" class="nbn-t'+(d.tpl===k?' on':'')+'" data-a="nbNewSet" data-k="tpl" data-v="'+k+'"><canvas class="nbn-pv" data-tpl="'+k+'" data-paper="'+esc(d.paper)+'" width="90" height="120"></canvas><span>'+l+'</span></button>').join('')+'</div></div>'+
  '<div class="nbn-row"><div class="fld"><label>Papierfarbe</label><div class="nbn-pc">'+NB_PAPER.map(([c,l])=>'<button type="button" class="nbn-p'+(d.paper===c?' on':'')+'" style="--p:'+c+'" data-a="nbNewSet" data-k="paper" data-v="'+c+'" title="'+l+'"></button>').join('')+'</div></div>'+
  '<div class="fld"><label>Format</label><select class="inp" data-k="size">'+Object.entries(NB_SIZES).map(([k,s])=>'<option value="'+k+'"'+(d.size===k?' selected':'')+'>'+s.n+'</option>').join('')+'</select></div></div>',
  foot:'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="nbNewOk">Erstellen</button>', wide:true });
A.nbNewOk = async () => { const d = S.m.d; const s = NB_SIZES[d.size]||NB_SIZES.a4; const nb = {kind:'notebook', name:(d.name||'').trim()||'Neues Notizbuch', cover:d.cover, paper:d.paper, size:d.size, pages:[{id:uid(), tpl:d.tpl, paper:d.paper, w:s.w, h:s.h, items:[]}]};
  const id = await dSave(nb); if(id){ closeM(); nbOpenId(id); } };
A.nbNewOpen = () => openM('nbNew', {name:'', cover:'c2', tpl:'liniert', paper:'#FFFFFF', size:'a4'});
A.nbNewSet = el => { S.m.d[el.dataset.k] = el.dataset.v; rerenderM(); };
{ const _rM = renderM; renderM = function(){ const r = _rM.apply(this, arguments); setTimeout(nbPreviews, 0); return r; }; }
function nbPreviews(){ document.querySelectorAll('canvas.nbn-pv').forEach(c=>{ const ctx = c.getContext('2d'); ctx.save(); ctx.scale(90/794, 120/1123); nbPaint(ctx, {tpl:c.dataset.tpl, paper:c.dataset.paper||'#fff', w:794, h:1123}); ctx.restore(); }); }

/* PDF importieren */
A.nbImportPick = () => { const i = document.getElementById('nb-pdf-in'); if(i){ i.value=''; i.click(); } };
document.addEventListener('change', e => { if(e.target.id==='nb-pdf-in' && e.target.files?.[0]) nbImportPdf(e.target.files[0]); });
function nbLoad(src){ return new Promise((res, rej)=>{ if(document.querySelector('script[data-src="'+src+'"]')){ const t = setInterval(()=>{ if(src.includes('pdf.min')?window.pdfjsLib:src.includes('jspdf')?window.jspdf:window.PF){ clearInterval(t); res(); } }, 50); return; } const s = document.createElement('script'); s.src = src; s.dataset.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
async function nbImportPdf(file, name){ toast('PDF wird importiert …');
  try{ await nbLoad('lib/pdf.min.js'); pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
    const pdf = await pdfjsLib.getDocument({data: await file.arrayBuffer()}).promise; const pages = [];
    for(let i=1;i<=Math.min(pdf.numPages, 60);i++){ const pg = await pdf.getPage(i); const v0 = pg.getViewport({scale:1}); const w = 794, sc = w / v0.width, h = Math.round(v0.height*sc);
      const v = pg.getViewport({scale:sc*2}); const c = document.createElement('canvas'); c.width = v.width; c.height = v.height; await pg.render({canvasContext:c.getContext('2d'), viewport:v}).promise;
      const blob = await new Promise(r=>c.toBlob(r,'image/jpeg',.86)); const up = await KD.uploadFile(new File([blob], 'seite-'+i+'.jpg', {type:'image/jpeg'}));
      pages.push({id:uid(), tpl:'leer', paper:'#FFFFFF', w, h, bg:up.path, items:[]}); }
    const id = await dSave({kind:'notebook', name:(name||file.name).replace(/\.pdf$/i,''), cover:'c7', paper:'#FFFFFF', size:'a4', pages});
    if(id){ toast('PDF importiert – du kannst jetzt darauf schreiben'); nbOpenId(id); } }
  catch(e){ console.error(e); toast('PDF konnte nicht importiert werden.'); } }
A.nbFromFile = async el => { const x = dItem(el.dataset.id) || legacyFiles().find(l=>l.id===el.dataset.id); S.ui.dvMenu = null; render(); if(!x?.path) return;
  try{ const url = await KD.fileUrl(x.path); const b = await (await fetch(url)).blob(); await nbImportPdf(new File([b], x.name, {type:'application/pdf'}), x.name); }catch(e){ toast('PDF konnte nicht geladen werden.'); } };

/* ---------- Editor ---------- */
const NB = { doc:null, tool:'pen', pen:{type:'fountain', c:'#1C2024', w:3}, pencil:{c:'#1C2024', w:2}, hl:{c:'#FFE14D', w:18}, er:{mode:'stroke', w:16}, shape:{k:'rect', c:'#1C2024', w:3}, text:{c:'#1C2024', fs:20}, zoom:1, undo:[], redo:[], sel:null, cur:0, pop:null, finger:true };
try{ const p = JSON.parse(localStorage.getItem('kl-nbtools')||'null'); if(p) Object.assign(NB, {pen:p.pen||NB.pen, pencil:p.pencil||NB.pencil, hl:p.hl||NB.hl, er:p.er||NB.er, shape:p.shape||NB.shape, text:p.text||NB.text, finger:p.finger!==false}); }catch(e){}
const nbKeep = () => { try{ localStorage.setItem('kl-nbtools', JSON.stringify({pen:NB.pen, pencil:NB.pencil, hl:NB.hl, er:NB.er, shape:NB.shape, text:NB.text, finger:NB.finger})); }catch(e){} };
const nbCanEdit = () => NB.doc && (isMine(NB.doc) || isTeacher());
A.nbOpen = el => nbOpenId(el.dataset.id);
function nbOpenId(id){ const x = dItem(id); if(!x) return; NB.doc = JSON.parse(JSON.stringify(x)); NB.doc.pages ||= []; if(!NB.doc.pages.length) NB.doc.pages.push({id:uid(), tpl:'liniert', paper:'#FFFFFF', w:794, h:1123, items:[]});
  NB.undo = []; NB.redo = []; NB.sel = null; NB.cur = 0; NB.pop = null; NB.tool = nbCanEdit() ? (NB.tool||'pen') : 'hand';
  if(S.route!=='notizen') location.hash = 'notizen'; nbMount(); }
function nbClose(){ nbFlush(true); document.getElementById('nb-root')?.remove(); document.body.classList.remove('nb-open'); NB.doc = null; render(); }
A.nbClose = nbClose;

const TOOLS = [['pen','Stift','M3 21l3.5-1 11-11-2.5-2.5-11 11zM14.5 5.5l2.5-2.5 4 4-2.5 2.5'],['pencil','Bleistift','M4 20l1-4L16 5l3 3L8 19zM14 7l3 3'],['hl','Textmarker','M5 19h6M7 15l8-8 3 3-8 8H7zM15 7l2-2 3 3-2 2'],['er','Radierer','M4 18l7-7 6 6-4 4H8zM11 11l5-5 5 5-4 4M9 21h12'],['lasso','Lasso','M12 4c4.4 0 8 2.2 8 5s-3.6 5-8 5-8-2.2-8-5 3.6-5 8-5zM7 13c-1 2 0 4 2 5M9 18l-1 3'],['shape','Formen','M4 4h7v7H4zM17.5 7.5m-3.5 0a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M4 20l4-6 4 6z'],['text','Textfeld','M5 6V4h14v2M12 4v16M9 20h6'],['note','Haftnotiz','M5 4h14v10l-5 6H5zM14 20v-6h5'],['tape','Klebeband','M3 9l13-5 5 11-13 5zM8 7.5l3 7M12 6l3 7'],['laser','Laserpointer','M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M12 3v4M12 17v4M3 12h4M17 12h4'],['img','Bild','M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 8.5m-1.5 0a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0'],['hand','Verschieben','M8 13V6a1.5 1.5 0 0 1 3 0v5M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v7c0 4-2.5 7-6 7-2.5 0-4-1.5-5.5-4L4 13a1.5 1.5 0 0 1 2.5-1.5L8 13']];
const nbIc = d => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
function nbToolState(){ const t = NB.tool; return t==='pen'?NB.pen : t==='pencil'?NB.pencil : t==='hl'?NB.hl : t==='shape'?NB.shape : t==='text'||t==='note'?NB.text : t==='er'?NB.er : null; }
function nbTopHtml(){ const ed = nbCanEdit(), st = nbToolState(), t = NB.tool;
  const colors = (t==='hl'?NB_HL:NB_COLORS);
  const opts = !ed ? '' : (st && 'c' in st ? '<span class="nb-sep"></span>'+colors.map(c=>'<button class="nb-col'+(st.c===c?' on':'')+'" style="--c:'+c+'" data-a="nbColor" data-c="'+c+'" aria-label="Farbe '+c+'"></button>').join('')+'<label class="nb-col nb-cpick" title="Eigene Farbe"><input type="color" id="nb-cin" value="'+(st.c||'#000000')+'"></label>' : '')+
    (st && 'w' in st ? '<span class="nb-sep"></span>'+(t==='hl'?[10,18,28]:t==='er'?[8,16,32]:[1.5,3,6]).map(w=>'<button class="nb-w'+(st.w===w?' on':'')+'" data-a="nbWidth" data-w="'+w+'" aria-label="Stärke '+w+'"><i style="width:'+Math.min(18,4+w*(t==='hl'?.5:t==='er'?.45:2))+'px;height:'+Math.min(18,4+w*(t==='hl'?.5:t==='er'?.45:2))+'px"></i></button>').join('') : '')+
    (t==='pen' ? '<span class="nb-sep"></span><select class="nb-sel" data-a="nbPenType">'+NB_PENS.filter(p=>p[0]!=='pencil').map(([k,l])=>'<option value="'+k+'"'+(NB.pen.type===k?' selected':'')+'>'+l+'</option>').join('')+'</select>' : '')+
    (t==='shape' ? '<span class="nb-sep"></span><select class="nb-sel" data-a="nbShapeK">'+NB_SHAPES.map(([k,l])=>'<option value="'+k+'"'+(NB.shape.k===k?' selected':'')+'>'+l+'</option>').join('')+'</select>' : '')+
    (t==='er' ? '<span class="nb-sep"></span><select class="nb-sel" data-a="nbErMode"><option value="stroke"'+(NB.er.mode==='stroke'?' selected':'')+'>Ganze Striche</option><option value="hl"'+(NB.er.mode==='hl'?' selected':'')+'>Nur Textmarker</option></select><button class="nb-tb sm" data-a="nbClearPage" title="Seite leeren">'+mi('delete','sm')+'</button>' : '')+
    (t==='text'||t==='note' ? '<span class="nb-sep"></span><select class="nb-sel" data-a="nbFs">'+[14,18,20,24,32,44].map(s=>'<option value="'+s+'"'+(NB.text.fs===s?' selected':'')+'>'+s+' pt</option>').join('')+'</select>' : '');
  return '<header class="nb-top"><button class="nb-tb" data-a="nbClose" aria-label="Zurück zur Bibliothek">'+mi('arrow_back')+'</button>'+
    '<input class="nb-title" id="nb-title" value="'+esc(NB.doc.name||'')+'"'+(ed?'':' readonly')+' aria-label="Titel">'+
    (ed?'<button class="nb-tb" data-a="nbUndo" title="Rückgängig (Strg+Z)"'+(NB.undo.length?'':' disabled')+'>'+mi('undo','sm')+'</button><button class="nb-tb" data-a="nbRedo" title="Wiederholen (Strg+Y)"'+(NB.redo.length?'':' disabled')+'>'+mi('redo','sm')+'</button>':'')+
    '<span class="nb-sp"></span>'+
    '<div class="nb-tools">'+TOOLS.filter(x=>ed || x[0]==='hand' || x[0]==='laser').map(([k,l,d])=>'<button class="nb-tool'+(NB.tool===k?' on':'')+'" data-a="nbTool" data-t="'+k+'" title="'+l+'" aria-label="'+l+'">'+nbIc(d)+'</button>').join('')+'</div>'+
    '<span class="nb-sp"></span>'+
    '<div class="nb-zoom"><button class="nb-tb sm" data-a="nbZoom" data-z="-1" aria-label="Verkleinern">'+mi('remove','sm')+'</button><button class="nb-zv" data-a="nbZoom" data-z="0">'+Math.round(NB.zoom*100)+' %</button><button class="nb-tb sm" data-a="nbZoom" data-z="1" aria-label="Vergrößern">'+mi('add','sm')+'</button></div>'+
    '<button class="nb-tb" data-a="nbPages" title="Seitenübersicht">'+nbIc('M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z')+'</button>'+
    '<button class="nb-tb" data-a="nbMore" title="Mehr">'+mi('more_vert' in MS?'more_vert':'menu')+'</button>'+
  '</header><div class="nb-sub">'+opts+'</div>'; }
function nbMount(){ document.getElementById('nb-root')?.remove(); const r = document.createElement('div'); r.id = 'nb-root'; r.className = 'nb'; document.body.appendChild(r); document.body.classList.add('nb-open'); nbRender(true); }
function nbRender(full){ const r = document.getElementById('nb-root'); if(!r || !NB.doc) return; const sc = r.querySelector('#nb-scroll'); const keep = sc ? sc.scrollTop : 0;
  if(full || !sc){ r.innerHTML = '<div class="nb-head">'+nbTopHtml()+'</div><div class="nb-body'+(NB.side?' side':'')+'"><aside class="nb-thumbs" id="nb-thumbs"></aside><div class="nb-scroll" id="nb-scroll"><div class="nb-pages" id="nb-pages"></div></div></div><div id="nb-pop"></div><input type="file" id="nb-img-in" accept="image/*" hidden>';
    nbBuildPages(); r.querySelector('#nb-scroll').scrollTop = keep; }
  else r.querySelector('.nb-head').innerHTML = nbTopHtml();
  nbThumbs(); nbPopRender(); }
function nbBuildPages(){ const host = document.getElementById('nb-pages'); if(!host) return; const ed = nbCanEdit();
  host.innerHTML = NB.doc.pages.map((p,i)=>'<div class="nb-pg" data-i="'+i+'" style="width:'+Math.round(p.w*NB.zoom)+'px;height:'+Math.round(p.h*NB.zoom)+'px"><canvas class="nb-c"></canvas><canvas class="nb-o"></canvas><div class="nb-dom"></div><span class="nb-pn">'+(i+1)+' / '+NB.doc.pages.length+'</span></div>').join('')+(ed?'<button class="nb-add" data-a="nbAddPage">'+mi('add')+'Seite hinzufügen</button>':'');
  host.querySelectorAll('.nb-pg').forEach(el=>{ nbSizeCanvas(el); nbDraw(+el.dataset.i); nbBind(el); });
  const sc = document.getElementById('nb-scroll'); sc.onscroll = () => { const pgs = [...host.querySelectorAll('.nb-pg')]; const mid = sc.scrollTop + sc.clientHeight/3; let ci = 0; pgs.forEach((p,i)=>{ if(p.offsetTop <= mid) ci = i; }); if(ci!==NB.cur){ NB.cur = ci; nbThumbs(); } }; }
function nbSizeCanvas(el){ const p = NB.doc.pages[+el.dataset.i], dpr = Math.min(2, window.devicePixelRatio||1); el.querySelectorAll('canvas').forEach(c=>{ c.width = Math.round(p.w*NB.zoom*dpr); c.height = Math.round(p.h*NB.zoom*dpr); c.style.width = Math.round(p.w*NB.zoom)+'px'; c.style.height = Math.round(p.h*NB.zoom)+'px'; }); }

/* Papier zeichnen */
function nbPaint(ctx, p){ const W = p.w, H = p.h, dark = (p.paper||'#fff')==='#1F2126'; const ln = dark ? 'rgba(255,255,255,.14)' : 'rgba(62,99,221,.22)', dot = dark ? 'rgba(255,255,255,.28)' : 'rgba(28,32,36,.28)';
  ctx.fillStyle = p.paper || '#FFFFFF'; ctx.fillRect(0,0,W,H); ctx.lineWidth = 1;
  const hl = (y,c) => { ctx.strokeStyle = c||ln; ctx.beginPath(); ctx.moveTo(0,y+.5); ctx.lineTo(W,y+.5); ctx.stroke(); };
  const vl = (x,c) => { ctx.strokeStyle = c||ln; ctx.beginPath(); ctx.moveTo(x+.5,0); ctx.lineTo(x+.5,H); ctx.stroke(); };
  switch(p.tpl){
    case 'liniert': for(let y=120;y<H-40;y+=32) hl(y); vl(84,'rgba(229,70,102,.35)'); break;
    case 'schmal': for(let y=100;y<H-30;y+=24) hl(y); vl(72,'rgba(229,70,102,.35)'); break;
    case 'kariert': for(let y=0;y<H;y+=19) hl(y); for(let x=0;x<W;x+=19) vl(x); break;
    case 'millimeter': for(let y=0;y<H;y+=4) hl(y, y%38===0?ln:(dark?'rgba(255,255,255,.05)':'rgba(62,99,221,.08)')); for(let x=0;x<W;x+=4) vl(x, x%38===0?ln:(dark?'rgba(255,255,255,.05)':'rgba(62,99,221,.08)')); break;
    case 'punkte': ctx.fillStyle = dot; for(let y=24;y<H;y+=24) for(let x=24;x<W;x+=24){ ctx.beginPath(); ctx.arc(x,y,1.3,0,Math.PI*2); ctx.fill(); } break;
    case 'cornell': for(let y=150;y<H*0.78;y+=32) hl(y); vl(Math.round(W*0.3),'rgba(28,32,36,.25)'); hl(Math.round(H*0.8),'rgba(28,32,36,.25)'); hl(110,'rgba(28,32,36,.25)'); ctx.fillStyle = dark?'rgba(255,255,255,.4)':'rgba(28,32,36,.35)'; ctx.font = '600 12px Plus Jakarta Sans'; ctx.fillText('STICHWORTE', 20, 132); ctx.fillText('NOTIZEN', Math.round(W*0.3)+16, 132); ctx.fillText('ZUSAMMENFASSUNG', 20, Math.round(H*0.8)+22); break;
    case 'noten': for(let y=120;y<H-80;y+=96) for(let k=0;k<5;k++) hl(y+k*10,'rgba(28,32,36,.35)'); break;
    case 'check': for(let y=110;y<H-50;y+=40){ hl(y+28); ctx.strokeStyle = dark?'rgba(255,255,255,.3)':'rgba(28,32,36,.3)'; ctx.strokeRect(40,y+8,16,16); } break;
    case 'wochen': { const d = ['Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag / Sonntag']; const h = (H-120)/3; ctx.font = '700 13px Plus Jakarta Sans'; ctx.fillStyle = dark?'rgba(255,255,255,.55)':'rgba(28,32,36,.5)'; d.forEach((t,i)=>{ const x = 40+(i%2)*((W-80)/2), y = 80+Math.floor(i/2)*h; ctx.strokeStyle = 'rgba(28,32,36,.15)'; ctx.strokeRect(x+.5, y+.5, (W-80)/2-12, h-12); ctx.fillText(t, x+12, y+24); }); break; }
  } }
const NB_IMG = {};
function nbImg(path, cb){ if(NB_IMG[path]) return NB_IMG[path].ok ? NB_IMG[path].img : null; const o = NB_IMG[path] = {img:new Image(), ok:false}; o.img.crossOrigin = 'anonymous'; o.img.onload = () => { o.ok = true; cb && cb(); }; KD.fileUrl(path).then(u=>{ o.img.src = u; }).catch(()=>{}); return null; }
function nbStrokeOutline(it){ const pts = []; for(let i=0;i<it.p.length;i+=3) pts.push([it.p[i], it.p[i+1], (it.p[i+2]??50)/100]);
  const base = {size:it.w*(it.k==='brush'?3:it.k==='hl'?1:2), thinning:it.k==='fountain'?.65:it.k==='brush'?.8:it.k==='pencil'?.25:0, smoothing:.6, streamline:.45, simulatePressure:!it.real, last:true};
  if(it.k==='hl') return pts.map(p=>[p[0],p[1]]);
  return window.PF ? PF.getStroke(pts, base) : pts.map(p=>[p[0],p[1]]); }
function nbDrawItem(ctx, it, i, pi){
  if(it.t==='s'){ ctx.save(); if(it.k==='hl'){ ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = .55; ctx.strokeStyle = it.c; ctx.lineWidth = it.w; ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.beginPath(); const p = it.p; ctx.moveTo(p[0],p[1]); for(let k=3;k<p.length;k+=3) ctx.lineTo(p[k],p[k+1]); ctx.stroke(); ctx.restore(); return; }
    if(it.k==='pencil') ctx.globalAlpha = .82; const o = nbStrokeOutline(it); ctx.fillStyle = it.c; ctx.beginPath(); if(o.length){ ctx.moveTo(o[0][0],o[0][1]); for(let k=1;k<o.length;k++) ctx.lineTo(o[k][0],o[k][1]); ctx.closePath(); } ctx.fill(); ctx.restore(); return; }
  if(it.t==='sh'){ ctx.save(); ctx.strokeStyle = it.c; ctx.lineWidth = it.w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; const {x1,y1,x2,y2} = it; ctx.beginPath();
    if(it.k==='rect'){ ctx.roundRect(Math.min(x1,x2), Math.min(y1,y2), Math.abs(x2-x1), Math.abs(y2-y1), 2); }
    else if(it.k==='ellipse'){ ctx.ellipse((x1+x2)/2,(y1+y2)/2,Math.abs(x2-x1)/2,Math.abs(y2-y1)/2,0,0,Math.PI*2); }
    else if(it.k==='triangle'){ ctx.moveTo((x1+x2)/2, Math.min(y1,y2)); ctx.lineTo(Math.max(x1,x2), Math.max(y1,y2)); ctx.lineTo(Math.min(x1,x2), Math.max(y1,y2)); ctx.closePath(); }
    else { ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); if(it.k==='arrow'){ const a = Math.atan2(y2-y1,x2-x1), L = 12+it.w*2; ctx.moveTo(x2,y2); ctx.lineTo(x2-L*Math.cos(a-.45), y2-L*Math.sin(a-.45)); ctx.moveTo(x2,y2); ctx.lineTo(x2-L*Math.cos(a+.45), y2-L*Math.sin(a+.45)); } }
    ctx.stroke(); ctx.restore(); return; }
  if(it.t==='text' || it.t==='note'){ ctx.save(); if(it.t==='note'){ ctx.fillStyle = it.bg||'#FFE08A'; ctx.shadowColor = 'rgba(0,0,0,.12)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3; ctx.fillRect(it.x, it.y, it.w, it.h); ctx.shadowColor = 'transparent'; }
    if(NB.editing && NB.editing.pi===pi && NB.editing.i===i){ ctx.restore(); return; }
    ctx.fillStyle = it.c||'#1C2024'; ctx.font = '500 '+(it.fs||20)+'px Plus Jakarta Sans'; ctx.textBaseline = 'top'; const pad = it.t==='note'?12:0, maxW = it.w - pad*2, lh = (it.fs||20)*1.35; let y = it.y+pad;
    String(it.text||'').split('\n').forEach(par=>{ let line = ''; par.split(' ').forEach(w=>{ const tst = line ? line+' '+w : w; if(ctx.measureText(tst).width > maxW && line){ ctx.fillText(line, it.x+pad, y); y += lh; line = w; } else line = tst; }); ctx.fillText(line, it.x+pad, y); y += lh; });
    ctx.restore(); return; }
  if(it.t==='img'){ const im = nbImg(it.path, ()=>nbDraw(pi)); if(im) ctx.drawImage(im, it.x, it.y, it.w, it.h); else { ctx.save(); ctx.fillStyle = 'rgba(28,32,36,.06)'; ctx.fillRect(it.x,it.y,it.w,it.h); ctx.restore(); } return; }
  if(it.t==='tape'){ ctx.save(); if(it.open){ ctx.strokeStyle = 'rgba(229,160,0,.5)'; ctx.setLineDash([6,4]); ctx.strokeRect(it.x,it.y,it.w,it.h); } else { ctx.fillStyle = it.c||'#FFB224'; ctx.globalAlpha = .96; ctx.fillRect(it.x,it.y,it.w,it.h); ctx.globalAlpha = .18; ctx.fillStyle = '#fff'; for(let x=it.x; x<it.x+it.w; x+=14) ctx.fillRect(x, it.y, 6, it.h); } ctx.restore(); }
}
function nbDraw(pi){ const el = document.querySelector('.nb-pg[data-i="'+pi+'"]'); if(!el) return; const c = el.querySelector('.nb-c'), ctx = c.getContext('2d'), p = NB.doc.pages[pi]; const s = c.width / p.w;
  ctx.setTransform(s,0,0,s,0,0); ctx.clearRect(0,0,p.w,p.h); nbPaint(ctx, p);
  if(p.bg){ const im = nbImg(p.bg, ()=>nbDraw(pi)); if(im) ctx.drawImage(im, 0, 0, p.w, p.h); }
  (p.items||[]).forEach((it,i)=>{ if(it.t!=='tape') nbDrawItem(ctx, it, i, pi); }); (p.items||[]).forEach((it,i)=>{ if(it.t==='tape') nbDrawItem(ctx, it, i, pi); });
  nbOverlay(pi); }
function nbOverlay(pi, extra){ const el = document.querySelector('.nb-pg[data-i="'+pi+'"]'); if(!el) return; const o = el.querySelector('.nb-o'), ctx = o.getContext('2d'), p = NB.doc.pages[pi], s = o.width/p.w; ctx.setTransform(s,0,0,s,0,0); ctx.clearRect(0,0,p.w,p.h);
  if(NB.sel && NB.sel.pi===pi){ const b = NB.sel.box; ctx.save(); ctx.strokeStyle = '#3E63DD'; ctx.lineWidth = 1.5/NB.zoom; ctx.setLineDash([6/NB.zoom,4/NB.zoom]); ctx.strokeRect(b.x-6, b.y-6, b.w+12, b.h+12); ctx.restore(); }
  extra && extra(ctx); }

/* Treffer & Geometrie */
function nbBox(it){ if(it.t==='s'){ let x1=1e9,y1=1e9,x2=-1e9,y2=-1e9; for(let k=0;k<it.p.length;k+=3){ const x=it.p[k], y=it.p[k+1]; if(x<x1)x1=x; if(y<y1)y1=y; if(x>x2)x2=x; if(y>y2)y2=y; } const m = it.w; return {x:x1-m, y:y1-m, w:x2-x1+2*m, h:y2-y1+2*m}; }
  if(it.t==='sh') return {x:Math.min(it.x1,it.x2), y:Math.min(it.y1,it.y2), w:Math.abs(it.x2-it.x1)||1, h:Math.abs(it.y2-it.y1)||1};
  if(it.t==='text'){ const lines = String(it.text||'').split('\n').length; return {x:it.x, y:it.y, w:it.w, h:Math.max(it.h||0, lines*(it.fs||20)*1.35)}; }
  return {x:it.x, y:it.y, w:it.w, h:it.h}; }
const inBox = (x,y,b,m=0) => x>=b.x-m && x<=b.x+b.w+m && y>=b.y-m && y<=b.y+b.h+m;
function inPoly(x,y,poly){ let ins = false; for(let i=0,j=poly.length-1;i<poly.length;j=i++){ const xi=poly[i][0], yi=poly[i][1], xj=poly[j][0], yj=poly[j][1]; if(((yi>y)!==(yj>y)) && (x < (xj-xi)*(y-yi)/(yj-yi)+xi)) ins = !ins; } return ins; }
function nbHit(it, x, y, r){ if(it.t==='s'){ for(let k=0;k<it.p.length;k+=3){ const dx = it.p[k]-x, dy = it.p[k+1]-y; if(dx*dx+dy*dy <= (r+it.w)*(r+it.w)) return true; } return false; } return inBox(x,y,nbBox(it),r); }
function nbMove(it, dx, dy){ if(it.t==='s'){ for(let k=0;k<it.p.length;k+=3){ it.p[k]+=dx; it.p[k+1]+=dy; } } else if(it.t==='sh'){ it.x1+=dx; it.x2+=dx; it.y1+=dy; it.y2+=dy; } else { it.x+=dx; it.y+=dy; } }
function nbUnion(items){ let b = null; items.forEach(it=>{ const q = nbBox(it); if(!b) b = {...q}; else { const x2 = Math.max(b.x+b.w,q.x+q.w), y2 = Math.max(b.y+b.h,q.y+q.h); b.x = Math.min(b.x,q.x); b.y = Math.min(b.y,q.y); b.w = x2-b.x; b.h = y2-b.y; } }); return b; }

/* Verlauf & Speichern */
function nbSnap(pi){ NB.undo.push({pi, items:JSON.stringify(NB.doc.pages[pi].items||[])}); if(NB.undo.length>80) NB.undo.shift(); NB.redo = []; }
function nbChanged(pi){ nbDraw(pi); nbThumbDraw(pi); nbDirty(); const h = document.querySelector('#nb-root .nb-head'); if(h) h.innerHTML = nbTopHtml(); }
let nbTimer = null; function nbDirty(){ clearTimeout(nbTimer); nbTimer = setTimeout(()=>nbFlush(), 1200); NB.dirty = true; }
async function nbFlush(sync){ clearTimeout(nbTimer); if(!NB.doc || !NB.dirty || !nbCanEdit()) return; NB.dirty = false; const t = document.getElementById('nb-title'); if(t) NB.doc.name = t.value.trim()||NB.doc.name; const body = JSON.parse(JSON.stringify(NB.doc)); await dSave(body); }
A.nbUndo = () => { const u = NB.undo.pop(); if(!u) return; NB.redo.push({pi:u.pi, items:JSON.stringify(NB.doc.pages[u.pi].items||[])}); NB.doc.pages[u.pi].items = JSON.parse(u.items); NB.sel = null; nbChanged(u.pi); };
A.nbRedo = () => { const u = NB.redo.pop(); if(!u) return; NB.undo.push({pi:u.pi, items:JSON.stringify(NB.doc.pages[u.pi].items||[])}); NB.doc.pages[u.pi].items = JSON.parse(u.items); NB.sel = null; nbChanged(u.pi); };

/* Werkzeuge */
A.nbTool = el => { const t = el.dataset.t; nbCommitText(); NB.sel = null; if(t==='img'){ document.getElementById('nb-img-in')?.click(); return; } NB.tool = t; NB.pop = null; nbRender(); document.querySelectorAll('.nb-pg').forEach(p=>{ nbOverlay(+p.dataset.i); p.classList.toggle('hand', t==='hand'); }); };
A.nbColor = el => { const st = nbToolState(); if(NB.sel){ nbSnap(NB.sel.pi); NB.sel.idx.forEach(i=>{ const it = NB.doc.pages[NB.sel.pi].items[i]; if('c' in it) it.c = el.dataset.c; }); nbChanged(NB.sel.pi); } if(st){ st.c = el.dataset.c; nbKeep(); } nbRender(); };
A.nbWidth = el => { const st = nbToolState(); if(st){ st.w = +el.dataset.w; nbKeep(); nbRender(); } };
document.addEventListener('change', e => { const a = e.target.dataset?.a; if(!a || !NB.doc) return;
  if(a==='nbPenType'){ NB.pen.type = e.target.value; nbKeep(); } if(a==='nbShapeK'){ NB.shape.k = e.target.value; nbKeep(); } if(a==='nbErMode'){ NB.er.mode = e.target.value; nbKeep(); } if(a==='nbFs'){ NB.text.fs = +e.target.value; nbKeep(); }
  if(a==='nbTplPage'){ const p = NB.doc.pages[NB.cur]; nbSnap(NB.cur); p.tpl = e.target.value; nbChanged(NB.cur); }
  if(a==='nbPaperPage'){ const p = NB.doc.pages[NB.cur]; p.paper = e.target.value; nbChanged(NB.cur); } });
document.addEventListener('input', e => { if(e.target.id==='nb-cin' && NB.doc){ const st = nbToolState(); if(st){ st.c = e.target.value; nbKeep(); } } if(e.target.id==='nb-title' && NB.doc){ NB.doc.name = e.target.value; nbDirty(); } });
document.addEventListener('change', e => { if(e.target.id==='nb-img-in' && e.target.files?.[0] && NB.doc) nbAddImage(e.target.files[0]); });
async function nbAddImage(f){ toast('Bild wird eingefügt …'); try{ const up = await KD.uploadFile(f); const im = await new Promise(r=>{ const i = new Image(); i.onload = () => r(i); i.src = URL.createObjectURL(f); }); const p = NB.doc.pages[NB.cur]; const w = Math.min(p.w*0.6, im.naturalWidth), h = w*im.naturalHeight/im.naturalWidth;
  nbSnap(NB.cur); (p.items ||= []).push({t:'img', path:up.path, x:(p.w-w)/2, y:120, w, h}); NB.tool = 'lasso'; NB.sel = {pi:NB.cur, idx:[p.items.length-1], box:nbBox(p.items[p.items.length-1])}; nbChanged(NB.cur); nbRender(); nbPopRender(); }catch(e){ toast('Bild konnte nicht eingefügt werden.'); } }
A.nbClearPage = () => ask('Seite leeren?', 'Alle Striche und Elemente auf dieser Seite werden entfernt.', () => { nbSnap(NB.cur); NB.doc.pages[NB.cur].items = []; nbChanged(NB.cur); }, 'Leeren');
A.nbZoom = el => { const z = +el.dataset.z; NB.zoom = z===0 ? 1 : Math.max(.5, Math.min(2.5, Math.round((NB.zoom + z*.15)*100)/100)); nbRender(true); };
A.nbPages = () => { NB.side = !NB.side; document.querySelector('#nb-root .nb-body')?.classList.toggle('side', NB.side); nbThumbs(); };

/* Zeiger */
function nbPt(el, e){ const r = el.getBoundingClientRect(), p = NB.doc.pages[+el.dataset.i]; return [ (e.clientX-r.left)/r.width*p.w, (e.clientY-r.top)/r.height*p.h ]; }
function nbBind(el){ const pi = +el.dataset.i; let cur = null, pid = null;
  el.addEventListener('pointerdown', e => { if(e.button>0 || !NB.doc) return; if(e.target.closest('.nb-ta')) return; const t = NB.tool, ed = nbCanEdit();
    if(t==='hand' || (e.pointerType==='touch' && !NB.finger)) return;
    if(!ed && t!=='laser') return;
    NB.cur = pi; const [x,y] = nbPt(el, e); pid = e.pointerId; el.setPointerCapture(pid); e.preventDefault(); nbCommitText(); NB.pop = null; nbPopRender();
    const p = NB.doc.pages[pi]; p.items ||= [];
    const tapeHit = p.items.findIndex(it=>it.t==='tape' && inBox(x,y,it)); if(tapeHit>=0 && t!=='er' && t!=='lasso'){ p.items[tapeHit].open = !p.items[tapeHit].open; nbChanged(pi); cur = null; return; }
    if(t==='pen' || t==='pencil' || t==='hl'){ const st = t==='pen'?NB.pen:t==='pencil'?NB.pencil:NB.hl; cur = {t:'s', k:t==='pen'?NB.pen.type:t==='pencil'?'pencil':'hl', c:st.c, w:st.w, real:e.pointerType==='pen', p:[+x.toFixed(1),+y.toFixed(1),Math.round((e.pressure||.5)*100)]}; return; }
    if(t==='er'){ nbSnap(pi); cur = {er:true, removed:0}; cur.removed += nbErase(pi,x,y); return; }
    if(t==='lasso'){ if(NB.sel && NB.sel.pi===pi && inBox(x,y,NB.sel.box,8)){ nbSnap(pi); cur = {move:true, x, y}; return; } NB.sel = null; cur = {lasso:[[x,y]]}; return; }
    if(t==='shape'){ cur = {t:'sh', k:NB.shape.k, c:NB.shape.c, w:NB.shape.w, x1:x, y1:y, x2:x, y2:y}; return; }
    if(t==='tape'){ cur = {t:'tape', x, y, w:0, h:0, c:'#FFB224', open:false, sx:x, sy:y}; return; }
    if(t==='laser'){ cur = {laser:[[x,y,performance.now()]]}; nbLaser(pi, cur); return; }
    if(t==='text' || t==='note'){ const hit = p.items.findIndex(it=>(it.t==='text'||it.t==='note') && inBox(x,y,nbBox(it))); if(hit>=0) nbEditText(pi, hit); else { nbSnap(pi); const it = t==='note' ? {t:'note', x:x-10, y:y-10, w:200, h:180, bg:'#FFE08A', c:'#1C2024', fs:Math.min(NB.text.fs,20), text:''} : {t:'text', x, y, w:Math.min(420, p.w-x-24), c:NB.text.c, fs:NB.text.fs, text:''}; p.items.push(it); nbEditText(pi, p.items.length-1); } cur = null; return; }
  });
  el.addEventListener('pointermove', e => { if(!cur || e.pointerId!==pid) return; const [x,y] = nbPt(el, e);
    if(cur.t==='s'){ const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; evs.forEach(ev=>{ const [qx,qy] = nbPt(el, ev); cur.p.push(+qx.toFixed(1), +qy.toFixed(1), Math.round((ev.pressure||.5)*100)); }); nbOverlay(pi, ctx=>nbDrawItem(ctx, cur)); return; }
    if(cur.er){ cur.removed += nbErase(pi,x,y); nbOverlay(pi, ctx=>{ ctx.strokeStyle = 'rgba(28,32,36,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x,y,NB.er.w,0,Math.PI*2); ctx.stroke(); }); return; }
    if(cur.lasso){ cur.lasso.push([x,y]); nbOverlay(pi, ctx=>{ ctx.save(); ctx.strokeStyle = '#3E63DD'; ctx.fillStyle = 'rgba(62,99,221,.06)'; ctx.lineWidth = 1.5; ctx.setLineDash([6,5]); ctx.beginPath(); cur.lasso.forEach((q,k)=>k?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1])); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }); return; }
    if(cur.move){ const dx = x-cur.x, dy = y-cur.y; cur.x = x; cur.y = y; NB.sel.idx.forEach(i=>nbMove(NB.doc.pages[pi].items[i], dx, dy)); NB.sel.box.x += dx; NB.sel.box.y += dy; nbDraw(pi); return; }
    if(cur.t==='sh'){ cur.x2 = x; cur.y2 = y; if(e.shiftKey && (cur.k==='rect'||cur.k==='ellipse')){ const d = Math.max(Math.abs(x-cur.x1),Math.abs(y-cur.y1)); cur.x2 = cur.x1+Math.sign(x-cur.x1)*d; cur.y2 = cur.y1+Math.sign(y-cur.y1)*d; } nbOverlay(pi, ctx=>nbDrawItem(ctx, cur)); return; }
    if(cur.t==='tape'){ cur.x = Math.min(cur.sx,x); cur.y = Math.min(cur.sy,y); cur.w = Math.abs(x-cur.sx); cur.h = Math.abs(y-cur.sy); nbOverlay(pi, ctx=>nbDrawItem(ctx, cur)); return; }
    if(cur.laser){ cur.laser.push([x,y,performance.now()]); return; }
  });
  const up = e => { if(!cur || e.pointerId!==pid) return; const p = NB.doc.pages[pi]; const c = cur; cur = null;
    if(c.t==='s'){ if(c.p.length>=6 || c.k!=='hl'){ if(c.p.length<6) c.p.push(c.p[0]+.5, c.p[1]+.5, c.p[2]); nbSnap(pi); delete c.real; p.items.push(c); nbChanged(pi); } else nbOverlay(pi); return; }
    if(c.er){ if(!c.removed) NB.undo.pop(); nbOverlay(pi); if(c.removed) nbChanged(pi); return; }
    if(c.lasso){ const idx = []; p.items.forEach((it,i)=>{ if(it.t==='s'){ let n=0, inn=0; for(let k=0;k<it.p.length;k+=3){ n++; if(inPoly(it.p[k],it.p[k+1],c.lasso)) inn++; } if(inn/n>0.5) idx.push(i); } else { const b = nbBox(it); if(inPoly(b.x+b.w/2, b.y+b.h/2, c.lasso)) idx.push(i); } });
      NB.sel = idx.length ? {pi, idx, box:nbUnion(idx.map(i=>p.items[i]))} : null; nbOverlay(pi); nbPopRender(); return; }
    if(c.move){ nbChanged(pi); nbPopRender(); return; }
    if(c.t==='sh'){ if(Math.hypot(c.x2-c.x1, c.y2-c.y1) > 4){ nbSnap(pi); p.items.push(c); nbChanged(pi); } else nbOverlay(pi); return; }
    if(c.t==='tape'){ if(c.w>8 && c.h>6){ nbSnap(pi); delete c.sx; delete c.sy; p.items.push(c); nbChanged(pi); } else nbOverlay(pi); return; }
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('dblclick', e => { if(!nbCanEdit()) return; const [x,y] = nbPt(el, e); const p = NB.doc.pages[pi]; const hit = (p.items||[]).findIndex(it=>(it.t==='text'||it.t==='note') && inBox(x,y,nbBox(it))); if(hit>=0) nbEditText(pi, hit); }); }
function nbErase(pi, x, y){ const p = NB.doc.pages[pi], r = NB.er.w; const before = p.items.length; p.items = p.items.filter(it=>!( (NB.er.mode!=='hl' || (it.t==='s' && it.k==='hl')) && it.t!=='tape' && nbHit(it,x,y,r) && (it.t==='s' || it.t==='sh') )); const n = before - p.items.length; if(n) nbDraw(pi); return n; }
function nbLaser(pi, cur){ const step = () => { const now = performance.now(); cur.laser = cur.laser.filter(q=>now-q[2] < 700); nbOverlay(pi, ctx=>{ ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; for(let k=1;k<cur.laser.length;k++){ const a = cur.laser[k-1], b = cur.laser[k]; const al = 1-(now-b[2])/700; ctx.strokeStyle = 'rgba(229,70,102,'+al+')'; ctx.lineWidth = 6; ctx.shadowColor = 'rgba(229,70,102,.8)'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.stroke(); } ctx.restore(); }); if(cur.laser.length) requestAnimationFrame(step); else nbOverlay(pi); }; requestAnimationFrame(step); }

/* Text bearbeiten */
function nbEditText(pi, i){ nbCommitText(); const el = document.querySelector('.nb-pg[data-i="'+pi+'"]'), it = NB.doc.pages[pi].items[i]; if(!el || !it) return; NB.editing = {pi, i}; nbDraw(pi);
  const ta = document.createElement('textarea'); ta.className = 'nb-ta'+(it.t==='note'?' note':''); ta.value = it.text||''; const z = NB.zoom, pad = it.t==='note'?12:0;
  Object.assign(ta.style, {left:(it.x*z)+'px', top:(it.y*z)+'px', width:(it.w*z)+'px', minHeight:((it.h||(it.fs||20)*1.6)*z)+'px', fontSize:((it.fs||20)*z)+'px', color:it.c||'#1C2024', padding:(pad*z)+'px', background:it.t==='note'?(it.bg||'#FFE08A'):'transparent'});
  ta.addEventListener('input', ()=>{ ta.style.height = 'auto'; ta.style.height = ta.scrollHeight+'px'; });
  ta.addEventListener('keydown', ev=>{ if(ev.key==='Escape'){ ev.preventDefault(); nbCommitText(); } ev.stopPropagation(); });
  el.querySelector('.nb-dom').appendChild(ta); setTimeout(()=>{ ta.focus(); ta.style.height = ta.scrollHeight+'px'; }, 0); }
function nbCommitText(){ const ed = NB.editing; if(!ed) return; NB.editing = null; const ta = document.querySelector('#nb-root .nb-ta'); const p = NB.doc?.pages[ed.pi]; const it = p?.items[ed.i];
  if(it && ta){ it.text = ta.value; if(it.t==='text' && !it.text.trim()) p.items.splice(ed.i,1); } ta?.remove(); if(p) nbChanged(ed.pi); }

/* Auswahl-Menü (Lasso) & Mehr-Menü */
function nbPopRender(){ const host = document.getElementById('nb-pop'); if(!host) return; let h = '';
  if(NB.sel && NB.tool==='lasso'){ const el = document.querySelector('.nb-pg[data-i="'+NB.sel.pi+'"]'); if(el){ const r = el.getBoundingClientRect(), b = NB.sel.box, z = NB.zoom; const x = r.left + (b.x+b.w/2)*z, y = r.top + (b.y-6)*z - 52;
    h = '<div class="nb-sm" style="left:'+Math.max(12,Math.min(innerWidth-360,x-170))+'px;top:'+Math.max(70,y)+'px">'+NB_COLORS.slice(0,6).map(c=>'<button class="nb-col sm" style="--c:'+c+'" data-a="nbColor" data-c="'+c+'"></button>').join('')+'<span class="nb-sep"></span><button data-a="nbSelDup">Duplizieren</button><button data-a="nbSelCut">Ausschneiden</button><button class="bad" data-a="nbSelDel">Löschen</button></div>'; } }
  if(NB.pop==='more'){ const ed = nbCanEdit(); const p = NB.doc.pages[NB.cur];
    h += '<div class="nb-menu" style="right:12px;top:58px">'+
      '<button data-a="nbExport">'+mi('download','sm')+'Als PDF herunterladen</button>'+
      '<button data-a="nbToDrive">'+mi('folder','sm')+'Als PDF in Dateien speichern</button>'+
      '<button data-a="nbToChat">'+mi('chat','sm')+'In Chat senden</button>'+
      (isTeacher()?'<button data-a="nbToHw">'+mi('assignment','sm')+'An Hausaufgabe anhängen</button>':'')+
      (ed?'<button data-a="nbShare">'+mi('person_add','sm')+'Freigeben</button>':'')+
      (ed?'<hr><div class="nb-mh">Diese Seite</div><label class="nb-ml">Papier<select data-a="nbTplPage">'+NB_TPL.map(([k,l])=>'<option value="'+k+'"'+(p.tpl===k?' selected':'')+'>'+l+'</option>').join('')+'</select></label><label class="nb-ml">Farbe<select data-a="nbPaperPage">'+NB_PAPER.map(([c,l])=>'<option value="'+c+'"'+(p.paper===c?' selected':'')+'>'+l+'</option>').join('')+'</select></label>'+
        '<button data-a="nbCover">'+mi('palette','sm')+'Umschlag ändern</button><label class="nb-ml"><span>Mit Finger zeichnen</span><input type="checkbox" data-a="nbFinger"'+(NB.finger?' checked':'')+'></label>':'')+
    '</div>'; }
  if(NB.pop==='chat'){ const cs = chatList(); h += '<div class="nb-menu" style="right:12px;top:58px"><div class="nb-mh">An Chat senden</div>'+(cs.length?cs.map(c=>'<button data-a="nbSendChat" data-c="'+esc(c.id)+'">'+chatAva(c)+esc(c.name)+'</button>').join(''):'<div class="nb-mh">Noch keine Chats</div>')+'</div>'; }
  if(NB.pop==='cover'){ h += '<div class="nb-menu wide" style="right:12px;top:58px"><div class="nb-mh">Umschlag</div><div class="nbn-cv sm">'+NB_COVERS.map(c=>'<button class="nbn-c'+(NB.doc.cover===c.id?' on':'')+'" data-a="nbSetCover" data-v="'+c.id+'">'+nbCoverArt(c.id, NB.doc.name||'')+'</button>').join('')+'</div></div>'; }
  host.innerHTML = h; }
A.nbMore = () => { NB.pop = NB.pop ? null : 'more'; nbPopRender(); };
A.nbCover = () => { NB.pop = 'cover'; nbPopRender(); };
A.nbSetCover = el => { NB.doc.cover = el.dataset.v; nbDirty(); nbPopRender(); };
document.addEventListener('change', e => { if(e.target.dataset?.a==='nbFinger'){ NB.finger = e.target.checked; nbKeep(); } });
A.nbSelDel = () => { const s = NB.sel; if(!s) return; nbSnap(s.pi); const set = new Set(s.idx); NB.doc.pages[s.pi].items = NB.doc.pages[s.pi].items.filter((_,i)=>!set.has(i)); NB.sel = null; nbChanged(s.pi); nbPopRender(); };
A.nbSelDup = () => { const s = NB.sel; if(!s) return; nbSnap(s.pi); const items = NB.doc.pages[s.pi].items; const n0 = items.length; s.idx.forEach(i=>{ const c = JSON.parse(JSON.stringify(items[i])); nbMove(c, 24, 24); items.push(c); }); NB.sel = {pi:s.pi, idx:s.idx.map((_,k)=>n0+k), box:nbUnion(items.slice(n0))}; nbChanged(s.pi); nbPopRender(); };
A.nbSelCut = () => { const s = NB.sel; if(!s) return; NB.clip = s.idx.map(i=>JSON.parse(JSON.stringify(NB.doc.pages[s.pi].items[i]))); A.nbSelDel(); toast('Ausgeschnitten – mit Strg+V einfügen'); };
document.addEventListener('keydown', e => { if(!NB.doc || !document.getElementById('nb-root')) return; if(e.target.closest?.('input,textarea,select')) return; const k = e.key.toLowerCase(), m = e.ctrlKey||e.metaKey;
  if(m && k==='z'){ e.preventDefault(); e.shiftKey ? A.nbRedo() : A.nbUndo(); } else if(m && k==='y'){ e.preventDefault(); A.nbRedo(); }
  else if(m && k==='c' && NB.sel){ NB.clip = NB.sel.idx.map(i=>JSON.parse(JSON.stringify(NB.doc.pages[NB.sel.pi].items[i]))); toast('Kopiert'); }
  else if(m && k==='v' && NB.clip){ e.preventDefault(); const pi = NB.cur, items = NB.doc.pages[pi].items; nbSnap(pi); const n0 = items.length; NB.clip.forEach(c=>{ const q = JSON.parse(JSON.stringify(c)); nbMove(q, 20, 20); items.push(q); }); NB.tool = 'lasso'; NB.sel = {pi, idx:NB.clip.map((_,k)=>n0+k), box:nbUnion(items.slice(n0))}; nbChanged(pi); nbRender(); }
  else if((k==='delete'||k==='backspace') && NB.sel){ e.preventDefault(); A.nbSelDel(); }
  else if(k==='escape'){ if(NB.sel){ NB.sel = null; nbOverlay(NB.cur); nbPopRender(); } else if(NB.pop){ NB.pop = null; nbPopRender(); } }
  else if(!m){ const map = {p:'pen', b:'pencil', h:'hl', e:'er', l:'lasso', s:'shape', t:'text', n:'note', k:'tape', x:'laser', ' ':'hand'}; if(map[k] && nbCanEdit()){ e.preventDefault(); A.nbTool({dataset:{t:map[k]}}); } } });
document.addEventListener('wheel', e => { if(!document.getElementById('nb-root') || !(e.ctrlKey||e.metaKey) || !e.target.closest('#nb-scroll')) return; e.preventDefault(); A.nbZoom({dataset:{z:e.deltaY<0?1:-1}}); }, {passive:false});
document.addEventListener('pointerdown', e => { if(NB.pop && document.getElementById('nb-root') && !e.target.closest('.nb-menu,[data-a=nbMore]')){ NB.pop = null; nbPopRender(); } }, true);

/* Seitenleiste mit Seiten */
function nbThumbs(){ const host = document.getElementById('nb-thumbs'); if(!host || !NB.doc) return; const ed = nbCanEdit();
  host.innerHTML = NB.doc.pages.map((p,i)=>'<div class="nb-th'+(i===NB.cur?' on':'')+'" data-a="nbGo" data-i="'+i+'"><canvas width="'+Math.round(132*p.w/Math.max(p.w,p.h)*1.4)+'" height="'+Math.round(132*p.h/Math.max(p.w,p.h)*1.4)+'" data-ti="'+i+'"></canvas><span>'+(i+1)+'</span>'+(ed?'<div class="nb-tha"><button data-a="nbPgUp" data-i="'+i+'" title="Nach oben">↑</button><button data-a="nbPgDown" data-i="'+i+'" title="Nach unten">↓</button><button data-a="nbPgDup" data-i="'+i+'" title="Duplizieren">⧉</button><button data-a="nbPgDel" data-i="'+i+'" title="Löschen">✕</button></div>':'')+'</div>').join('')+(ed?'<button class="nb-thadd" data-a="nbAddPage">'+mi('add','sm')+'Seite</button>':'');
  NB.doc.pages.forEach((_,i)=>nbThumbDraw(i)); }
function nbThumbDraw(i){ const c = document.querySelector('#nb-thumbs canvas[data-ti="'+i+'"]'); const src = document.querySelector('.nb-pg[data-i="'+i+'"] .nb-c'); if(!c) return; const ctx = c.getContext('2d'); ctx.clearRect(0,0,c.width,c.height); if(src) ctx.drawImage(src, 0, 0, c.width, c.height); }
A.nbGo = (el, ev) => { if(ev?.target.closest('.nb-tha')) return; const i = +el.dataset.i; NB.cur = i; document.querySelector('.nb-pg[data-i="'+i+'"]')?.scrollIntoView({behavior:'smooth', block:'start'}); nbThumbs(); };
A.nbAddPage = () => { const ref = NB.doc.pages[NB.cur] || NB.doc.pages[NB.doc.pages.length-1]; const p = {id:uid(), tpl:ref.bg?'liniert':ref.tpl, paper:ref.paper, w:ref.w, h:ref.h, items:[]}; NB.doc.pages.splice(NB.cur+1, 0, p); NB.cur++; nbDirty(); nbRender(true); setTimeout(()=>document.querySelector('.nb-pg[data-i="'+NB.cur+'"]')?.scrollIntoView({block:'start'}), 30); };
A.nbPgUp = el => { const i = +el.dataset.i; if(i<1) return; const ps = NB.doc.pages; [ps[i-1], ps[i]] = [ps[i], ps[i-1]]; NB.cur = i-1; nbDirty(); nbRender(true); };
A.nbPgDown = el => { const i = +el.dataset.i, ps = NB.doc.pages; if(i>=ps.length-1) return; [ps[i+1], ps[i]] = [ps[i], ps[i+1]]; NB.cur = i+1; nbDirty(); nbRender(true); };
A.nbPgDup = el => { const i = +el.dataset.i; const c = JSON.parse(JSON.stringify(NB.doc.pages[i])); c.id = uid(); NB.doc.pages.splice(i+1, 0, c); NB.cur = i+1; nbDirty(); nbRender(true); };
A.nbPgDel = el => { const i = +el.dataset.i; if(NB.doc.pages.length<2) return toast('Ein Notizbuch braucht mindestens eine Seite.'); ask('Seite löschen?', 'Seite '+(i+1)+' wird mit allen Notizen gelöscht.', () => { NB.doc.pages.splice(i,1); NB.cur = Math.max(0, i-1); NB.undo = []; NB.redo = []; nbDirty(); nbRender(true); }, 'Löschen'); };

/* Export & Verbindungen zu anderen Apps */
async function nbPdfBlob(){ await nbLoad('lib/jspdf.umd.min.js'); const { jsPDF } = window.jspdf; let doc = null;
  for(const p of NB.doc.pages){ const c = document.createElement('canvas'); c.width = p.w*2; c.height = p.h*2; const ctx = c.getContext('2d'); ctx.scale(2,2); nbPaint(ctx, p);
    if(p.bg){ const im = await new Promise(r=>{ const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); KD.fileUrl(p.bg).then(u=>i.src = u).catch(()=>r(null)); }); if(im) ctx.drawImage(im,0,0,p.w,p.h); }
    for(const it of (p.items||[])){ if(it.t==='img'){ const im = await new Promise(r=>{ const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); KD.fileUrl(it.path).then(u=>i.src = u).catch(()=>r(null)); }); if(im) ctx.drawImage(im, it.x, it.y, it.w, it.h); } else if(!(it.t==='tape')) nbDrawItem(ctx, it, -1, -1); }
    const o = p.w>p.h ? 'l' : 'p'; if(!doc) doc = new jsPDF({orientation:o, unit:'px', format:[p.w, p.h], hotfixes:['px_scaling']}); else doc.addPage([p.w, p.h], o);
    doc.addImage(c.toDataURL('image/jpeg', .9), 'JPEG', 0, 0, p.w, p.h); }
  return doc.output('blob'); }
const nbFileName = () => (NB.doc.name||'Notizbuch').replace(/[^\wäöüÄÖÜß .-]+/g,'_')+'.pdf';
A.nbExport = async () => { NB.pop = null; nbPopRender(); toast('PDF wird erstellt …'); try{ const b = await nbPdfBlob(); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nbFileName(); a.click(); }catch(e){ console.error(e); toast('PDF konnte nicht erstellt werden.'); } };
async function nbUploadPdf(){ const b = await nbPdfBlob(); const f = new File([b], nbFileName(), {type:'application/pdf'}); const up = await KD.uploadFile(f); return {...up, size:b.size}; }
A.nbToDrive = async () => { NB.pop = null; nbPopRender(); toast('PDF wird in Dateien gespeichert …'); try{ const up = await nbUploadPdf(); if(await dSave({kind:'file', name:up.name, path:up.path, mime:'application/pdf', size:up.size, parent:null})) toast('In „Meine Ablage“ gespeichert'); }catch(e){ toast('Speichern fehlgeschlagen.'); } };
A.nbToChat = () => { NB.pop = 'chat'; nbPopRender(); };
A.nbSendChat = async el => { const c = el.dataset.c; NB.pop = null; nbPopRender(); toast('Wird gesendet …'); try{ const up = await nbUploadPdf(); if(await save('msgs', uid(), {chat:c, from:myId(), text:'', files:[{path:up.path, name:up.name, type:'application/pdf'}], at:Date.now()})) toast('„'+up.name+'“ wurde gesendet'); }catch(e){ toast('Senden fehlgeschlagen.'); } };
A.nbToHw = async () => { NB.pop = null; nbPopRender(); toast('PDF wird vorbereitet …'); try{ const up = await nbUploadPdf(); await nbFlush(); nbClose(); A.newHw({dataset:{}}); if(S.m?.d){ S.m.d.files = [{path:up.path, name:up.name, type:'application/pdf'}]; rerenderM(); } }catch(e){ toast('Fehlgeschlagen.'); } };
A.nbShare = () => { NB.pop = null; nbPopRender(); const x = NB.doc; nbFlush().then(()=>{ openM('dvShare', {id:x.id, name:x.name, shared:[...(x.shared||[])]}); }); };
document.body.addEventListener('click', e => { const m = document.getElementById('modal'); if(m && m.innerHTML && document.body.classList.contains('nb-open')) m.style.zIndex = 2000; }, true);

/* Dateien: Notizbücher öffnen, PDFs in Notizen bearbeiten */
{ const _o = A.dvOpen; A.dvOpen = el => { const x = dItem(el.dataset.id); if(x?.kind==='notebook'){ S.ui.dvMenu = null; nbOpenId(x.id); return; } return _o(el); }; }
{ const _dm2 = dvMenuHtml; dvMenuHtml = function(){ const h = _dm2(); const x = dItem(S.ui.dvMenu?.id) || legacyFiles().find(l=>l.id===S.ui.dvMenu?.id); if(!x || S.ui.dvMenu?.chat) return h;
    if(x.path && kindOf(x)==='pdf') return h.replace(/(<button class="mn-i [^"]*" data-a="dvOpen"[^>]*>[\s\S]*?<\/button>)/, '$1<button class="mn-i " data-a="nbFromFile" data-id="'+esc(x.id)+'">'+mi('edit','sm')+'<span>In Notizen bearbeiten</span></button>'); return h; }; }
window.addEventListener('hashchange', () => { if(document.getElementById('nb-root') && location.hash!=='#notizen'){ nbFlush(); document.getElementById('nb-root')?.remove(); document.body.classList.remove('nb-open'); NB.doc = null; } });
window.addEventListener('beforeunload', () => { if(NB.dirty) nbFlush(); });
