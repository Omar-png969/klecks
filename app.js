{
'use strict';
/* =====================================================================
   Klecks – Nachhilfe-Plattform (App-Oberfläche)
   Daten: Supabase über data.js (collection/doc), Rechte serverseitig (RLS)
   ===================================================================== */
const KD = window.KlecksData;
const COLS = ['chats','msgs','settings','groups','students','entries','homework','hwstatus','courses','progress','exams','termine','notifs','notifread'];
const FACH = {
  Mathe:{c:'#2f6fed',cov:'#0d5468',g:'÷'},
  Biologie:{c:'#16a36a',cov:'#1f5a3a',g:'Bio'},
  Sonstiges:{c:'#6b7280',cov:'#374151',g:'+'}
};
const FAECHER = ['Mathe','Deutsch','Englisch','Biologie'];
const realF = f => FAECHER.includes(f);
const COLORS = ['#2f6fed','#e8553e','#8b5cf6','#16a36a','#e84a8a','#f29e1f','#0ea5b7','#6b7280'];
const WD = ['So','Mo','Di','Mi','Do','Fr','Sa'];
const WDL = ['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];
const MON = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];

const S = {
  db:KD.db, isEditor:false, d:Object.fromEntries(COLS.map(c=>[c,[]])), ready:false, slow:false,
  session:null, route:'start',
  ui:{fach:'Alle', klasse:'alle', hwTab:'offen', stud:'alle', mappe:'alle', course:null, calMonth:null, calDay:null, startTab:'anstehend', q:'', exTab:'anstehend'},
  m:null, p:null
};

/* ---------- Helfer ---------- */
const weekKey = (d=new Date()) => { const t = new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())); const day = t.getUTCDay()||7; t.setUTCDate(t.getUTCDate()+4-day); const y = new Date(Date.UTC(t.getUTCFullYear(),0,1)); return t.getUTCFullYear()+'-W'+Math.ceil(((t-y)/864e5+1)/7); };
const HUES = ['#0ea5b7','#e84a8a','#f29e1f','#4f46e5','#65a30d','#b45309','#7c3aed','#dc2626'];
const hashF = f => { let h = 0; for(const ch of String(f)) h = (h*31 + ch.charCodeAt(0))|0; return Math.abs(h); };
const fx = f => FACH[f] || (f && f!=='Sonstiges' ? {c:HUES[hashF(f)%HUES.length], cov:HUES[hashF(f)%HUES.length], g:String(f).slice(0,2)} : FACH.Sonstiges);
const fc = f => fx(f).c;
const fg = f => fx(f).g;
const fcov = f => fx(f).cov;
function syncFaecher(){ const extra = (byId('settings','main')?.faecher||[]).filter(f=>f && !FAECHER.slice(0,4).includes(f)); FAECHER.splice(4, FAECHER.length, ...extra); }
const initials = n => String(n||'?').trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase();
const by = (k,dir=1) => (a,b) => (a[k]>b[k]?1:a[k]<b[k]?-1:0)*dir;
const sortStr = (a,b) => String(a.name||'').localeCompare(String(b.name||''),'de');
const short = (s,n=60) => { s = String(s||'').replace(/\s+/g,' ').trim(); return s.length>n ? s.slice(0,n-1)+'…' : s; };
const normUser = u => String(u||'').trim().toLowerCase().replace(/\s+/g,'.');
const strip = o => { const c = {...o}; delete c.id; return c; };
const WORDS = ['Sonne','Tiger','Wolke','Stern','Apfel','Delfin','Rakete','Mond','Blume','Pirat','Drache','Komet','Panda','Insel','Falke','Kiwi'];
const genPw = () => WORDS[Math.floor(Math.random()*WORDS.length)]+'-'+WORDS[Math.floor(Math.random()*WORDS.length)]+'-'+(10+Math.floor(Math.random()*90));
const pref = (k,v) => { try{ if(v===undefined) return localStorage.getItem('kl-'+k); if(v===null) localStorage.removeItem('kl-'+k); else localStorage.setItem('kl-'+k, v); }catch(e){ return null; } };
const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t==='dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
{ const t = pref('theme'); if(t==='dark'||t==='light') document.documentElement.dataset.theme = t; }

/* ---------- Linien-Symbole ---------- */
const I = {
  home:'<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', out:'<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
  bell:'<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>', check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x:'<path d="M6 6l12 12M18 6L6 18"/>', back:'<path d="M15 5l-7 7 7 7"/>', next:'<path d="M9 5l7 7-7 7"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon:'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>', gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  msg:'<path d="M4 5h16v11H9l-5 4z"/>', clip:'<path d="M20 11l-8 8a5 5 0 0 1-7-7l8-8a3.5 3.5 0 0 1 5 5l-8 8a2 2 0 0 1-3-3l7-7"/>',
  lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', task:'<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>', users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5a5 5 0 0 1 5.5 5"/>',
  exam:'<path d="M5 3h10l4 4v14H5z"/><path d="M9 12h6M9 16h6M9 8h3"/>', flame:'<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 1.5 1 2.5 2 3 3 0-3 0-4 0-6z"/>',
  bolt:'<path d="M13 3L5 13h6l-1 8 8-10h-6z"/>', send:'<path d="M4 12l16-8-6 16-3-7z"/>', book:'<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z"/><path d="M20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z"/>',
    dateien:'<defs>'+g('gd1','#fcd34d','#f59e0b')+g('gd2','#fdba74','#f97316')+'</defs><path d="M5 13a3 3 0 0 1 3-3h11l4 4h17a3 3 0 0 1 3 3v3H5z" fill="url(#gd1)"/><path d="M5 19h38v17a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z" fill="url(#gd2)"/><rect x="5" y="19" width="38" height="4" fill="#fff" opacity=".25"/>',
    fortschritt:'<defs>'+g('gf','#d9f99d','#84cc16')+'</defs><path d="M8 8v32h32" stroke="#4d7c0f" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 32l8-10 6 6 11-15" stroke="url(#gf)" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="38" cy="13" r="3.5" fill="#65a30d"/>',
    schueler:'<defs>'+g('gu','#93c5fd','#4f46e5')+'</defs><path d="M24 5l16 6v11c0 10-7 17-16 21C15 39 8 32 8 22V11z" fill="url(#gu)"/><circle cx="24" cy="19" r="5" fill="#fff"/><path d="M15 32c1.5-5 5-7 9-7s7.5 2 9 7" fill="#fff"/>'+hi,
    karteikarten:'<defs>'+g('gv1','#f9a8d4','#db2777')+g('gv2','#c4b5fd','#7c3aed')+'</defs><rect x="12" y="7" width="28" height="20" rx="4" fill="url(#gv2)" transform="rotate(8 26 17)"/><rect x="7" y="16" width="30" height="22" rx="4" fill="url(#gv1)"/><text x="22" y="32" text-anchor="middle" font-family="Plus Jakarta Sans,Arial" font-weight="800" font-size="12" fill="#fff">Aa</text>',
    einstellungen:'<defs>'+g('ge','#d1d5db','#6b7280')+'</defs><circle cx="24" cy="24" r="16" fill="url(#ge)"/><circle cx="24" cy="24" r="6" fill="#fff"/>'
  };
  const n = ++appIcon.n; const body = (s[k]||s.start).replace(/id="(\w+)"/g,'id="$1_'+n+'"').replace(/url\(#(\w+)\)/g,'url(#$1_'+n+')');
  return '<svg class="ai" viewBox="0 0 48 48" aria-hidden="true">'+body+'</svg>';
}
const logo = (sz=34) => '<svg viewBox="0 0 120 120" width="'+sz+'" height="'+sz+'" aria-hidden="true"><rect x="6" y="6" width="108" height="108" rx="30" fill="#8b5cf6"/><path d="M60 26c10 0 14 9 22 12s14 10 10 20 2 18-8 24-16 2-24 6-18-2-22-10-12-12-8-22 6-14 14-20 6-10 16-10z" fill="#ffd84d"/><circle cx="51" cy="58" r="5.5" fill="#22203a"/><circle cx="70" cy="58" r="5.5" fill="#22203a"/><path d="M50 72q10 9 20 0" fill="none" stroke="#22203a" stroke-width="6" stroke-linecap="round"/></svg>';

const APPS = [
  {id:'kursmappe', name:'Kursmappe', d:'Stunden, Inhalte, Material'},
  {id:'aufgaben', name:'Aufgaben', d:'Hausaufgaben & Abgaben'},
  {id:'kurse', name:'Kurse', d:'Lernen mit Arbeitsblättern'},
  {id:'kalender', name:'Kalender', d:'Termine & Fristen'},
  {id:'klausuren', name:'Klausuren', d:'Klausuren & Noten'},
  {id:'nachrichten', name:'Nachrichten', d:'Mitteilungen'},
const groupOf = s => s?.groupId ? byId('groups', s.groupId) : null;
const me = () => S.session?.role==='student' ? byId('students', S.session.id) : null;
const isTeacher = () => S.session?.role==='teacher';
function grouped(){ const out = groups().map(g=>({g, list:students().filter(s=>s.groupId===g.id)})); const rest = students().filter(s=>!s.groupId || !byId('groups',s.groupId)); if(rest.length) out.push({g:null, list:rest}); return out; }
const hwFor = sid => data('homework').filter(h=>(h.studentIds||[]).includes(sid));
const stOf = (hid,sid) => byId('hwstatus', hid+'__'+sid);
const isDone = (hid,sid) => !!stOf(hid,sid)?.done;
const entriesFor = sid => data('entries').filter(e=>(e.studentIds||[]).includes(sid));
const examsFor = sid => data('exams').filter(e=>e.studentId===sid);
const termineFor = sid => data('termine').filter(x=>(x.studentIds||[]).includes(sid));
const coursesFor = s => data('courses').filter(c => !c.draft && (c.studentIds?.length ? c.studentIds.includes(s.id) : (!c.klasse || c.klasse==='alle' || c.klasse===s.klasse || (c.klassen||[]).includes(s.klasse))));
const prog = sid => byId('progress', sid) || {xp:0, stars:{}, weekXp:0, days:[]};
const level = xp => ({lv:Math.floor((xp||0)/100)+1, pct:((xp||0)%100)});
const lessonKey = (c,l) => c.id+'__'+l.id;
const courseStars = (c,p) => (c.lessons||[]).reduce((a,l)=>a+(p.stars?.[lessonKey(c,l)]||0),0);
const streak = p => { const set = new Set(p.days||[]); let d = today(), n = 0; if(!set.has(d)) d = addDays(d,-1); while(set.has(d)){ n++; d = addDays(d,-1); } return n; };
function hwStats(sid){ const hw = hwFor(sid); const done = hw.filter(h=>isDone(h.id,sid)).length; return {total:hw.length, done, open:hw.length-done}; }
function lastActive(sid){ const p = prog(sid); let t = p.lastActive || 0; data('hwstatus').forEach(x=>{ if(x.studentId===sid && x.at>t) t = x.at; }); return t; }
const names = ids => (ids||[]).map(id=>byId('students',id)?.name).filter(Boolean).join(', ') || '–';
const set = () => byId('settings','main') || {};
const entryFaecher = e => ((e.faecher && e.faecher.length) ? e.faecher : [e.fach]).filter(realF);
const hwIdsOf = e => e.hwIds || (e.hwId ? [e.hwId] : []);
function matchF(ids){ const f = S.ui.stud; if(f==='alle') return true; if(f.startsWith('g:')){ const g = f.slice(2); return (ids||[]).some(id=>byId('students',id)?.groupId===g); } return (ids||[]).includes(f); }
const myCourses = () => isTeacher() ? data('courses').slice() : coursesFor(me());

function reminders(){
  const out = [];
  if(!isTeacher()){
    const sid = S.session.id;
    data('exams').forEach(e=>{ const n = diffDays(e.date); const s = byId('students',e.studentId); if(s && n>=0 && n<=7) out.push({kind:n<=2?'bad':'warn', text:s.name+': '+examName(e)+' '+rel(e.date), link:'klausuren'}); });
    data('homework').forEach(h=>{ if(h.due===today()){ const open = h.studentIds.filter(id=>byId('students',id) && !isDone(h.id,id)).length; if(open) out.push({kind:'warn', text:'Heute fällig: '+open+' Hausaufgabe(n) offen', link:'aufgaben'}); } });
    data('termine').forEach(x=>{ const n = diffDays(x.date); if(n>=0 && n<=1) out.push({kind:'info', text:'Nachhilfe '+rel(x.date)+(x.time?' '+x.time:'')+' – '+names(x.studentIds), link:'kalender'}); });
  }
  return out;
}


/* ---------- Mitgelieferte Kurse ---------- */
const BUILTIN = window.KLECKS_KURSE || [];
function mergeBuiltin(){
  S.d.courses = S.d.courses.filter(c=>!c.local);
  if(!S.isEditor) return;
  const have = new Set(S.d.courses.map(c=>c.id)); const gone = new Set(set().removedKurse||[]);
  BUILTIN.forEach(b=>{ if(!have.has(b.id) && !gone.has(b.id)) S.d.courses.push({...b, local:true}); });
}
async function migrateChats(){
  const legacy = (data('msgs')||[]).filter(m=>/^[gs]:/.test(m.chat||'')); if(!legacy.length) return;
  for(const key of [...new Set(legacy.map(m=>m.chat))]){
    const [t, ref] = key.split(':'); const id = 'legacy-'+ref; const g = t==='g' ? byId('groups', ref) : null;
    const members = t==='g' ? students().filter(s=>s.groupId===ref).map(s=>s.id) : [ref];
    if(!byId('chats', id)) { try{ await S.db.collection('chats').doc(id).set({name:g?.name||'', members, group:t==='g', color:g?.color||'#8b5cf6', createdAt:Date.now()}); }catch(e){ continue; } }
    for(const m of legacy.filter(x=>x.chat===key)){ try{ await S.db.collection('msgs').doc(m.id).set({...strip(m), chat:'c:'+id}); }catch(e){} }
  }
}
async function syncGroups(){
  for(const g of groups()){ const ids = students().filter(s=>s.groupId===g.id).map(s=>s.id).sort();
    if(JSON.stringify((g.memberIds||[]).slice().sort())!==JSON.stringify(ids)){ try{ await S.db.collection('groups').doc(g.id).set({...strip(g), memberIds:ids}); }catch(e){} } }
}
async function seedCourses(){
  if(!isTeacher() || seedCourses.done) return; seedCourses.done = true;
  const gone = new Set(set().removedKurse||[]);
  for(const b of BUILTIN){
    if(gone.has(b.id)) continue;
    const cur = S.d.courses.find(c=>c.id===b.id && !c.local);
    if(cur && (cur.edited || (cur.ver||0) >= b.ver)) continue;
    try{ await S.db.collection('courses').doc(b.id).set(strip(b)); }catch(e){ break; }
}
function lessonUnlocked(c,i,p){ if(isTeacher() || i===0 || c.free) return true; const prev = c.lessons[i-1]; return !!(p.stars?.[lessonKey(c,prev)]); }
function vCourse(){
  const c = byId('courses',S.ui.course); if(!c){ S.ui.course = null; return vKurse(); }
  const t = isTeacher(); const p = t ? {stars:{},best:{}} : prog(S.session.id);
  const ls = c.lessons||[];
  return '<div class="row" style="margin:12px 0 18px"><button class="btn ghost sm" data-a="closeCourse">'+ic('back')+'Alle Kurse</button><span class="sp"></span>'+(t?'<button class="btn ghost sm" data-a="courseProgress" data-id="'+esc(c.id)+'">'+ic('users')+'Fortschritt</button><button class="btn ghost sm" data-a="editCourse" data-id="'+esc(c.id)+'">'+ic('edit')+'Bearbeiten</button>':'')+'</div>'+
    '<div class="cdet"><div>'+cover(c,true)+'</div><div class="stack"><div><span class="chip f" style="background:'+fc(c.fach)+'">'+esc(c.fach)+'</span> <span class="chip">'+kl(c.klasse)+'</span><h1 style="margin-top:10px">'+esc(c.title)+'</h1>'+(c.desc?'<p class="muted" style="margin-top:8px;max-width:62ch">'+esc(c.desc)+'</p>':'')+'</div>'+
    '<div class="sheets">'+(ls.length?ls.map((l,i)=>{ const st = p.stars?.[lessonKey(c,l)]||0; const lock = !lessonUnlocked(c,i,p); const best = p.best?.[lessonKey(c,l)];
      const isTest = l.test || /test|bist du fit/i.test(l.title);
      return '<button class="sheet '+(isTest?'test ':'')+(lock?'lock':'')+'" data-a="'+(lock?'locked':'play')+'" data-i="'+i+'"><span class="num">'+(isTest?'T':i+1)+'</span><span><b>'+esc(l.title)+'</b><span class="sub">'+(isTest?'Test · ':'Arbeitsblatt · ')+(l.questions||[]).length+' Aufgaben · '+lessonMax(l)+' Punkte'+(best!=null?' · beste: '+best+'%':'')+'</span></span><span>'+(lock?ic('lock'):stars(st))+'</span></button>'; }).join(''):empty('Noch keine Blätter','Füge im Bearbeiten-Modus Arbeitsblätter hinzu.'))+'</div></div></div>';
}

/* =====================================================================
   KALENDER
   ===================================================================== */
function events(){
  const t = isTeacher(); const sid = t ? null : S.session.id; const ev = [];
A.pStart = () => { S.p.phase = 'q'; renderP(); };
A.pSel = el => { if(S.p.phase!=='q') return; S.p.ans.sel = Number(el.dataset.i); renderP(); };
A.pTf = el => { if(S.p.phase!=='q') return; (S.p.ans.tf ||= {})[el.dataset.i] = el.dataset.v==='1'; renderP(); };
A.pSort = el => { if(S.p.phase!=='q') return; (S.p.ans.so ||= {})[el.dataset.i] = Number(el.dataset.v); renderP(); };
A.pOrd = el => { if(S.p.phase!=='q') return; const o = (S.p.ans.ord ||= []); const i = Number(el.dataset.i); const pos = o.indexOf(i); if(pos>=0) o.splice(pos,1); else o.push(i); renderP(); };
A.pTap = el => { if(S.p.phase!=='q') return; const n = Number(el.dataset.n); const t = (S.p.ans.tap ||= []); const i = t.indexOf(n); if(i>=0) t.splice(i,1); else t.push(n); renderP(); };
A.pOrdReset = () => { S.p.ans.ord = []; renderP(); };
A.pCheck = () => { if(canCheck()) checkAnswer(); };
A.pCont = () => pCont();
A.pRetry = () => startLesson(S.p.c.id, S.p.li);
A.pNext = () => startLesson(S.p.c.id, S.p.li+1);
A.pClose = () => { S.p = null; renderP(); render(); };
A.courseProgress = el => openM('courseProgress', {id:el.dataset.id});
const blankQ = () => ({type:'mc', q:'', options:['','','',''], answer:0, hint:''});
A.newCourse = () => openM('course', {title:'', desc:'', fach:'Mathe', klasse:'5', studentIds:[], lessons:[], draft:false, edit:null});
A.editCourse = el => { const c = byId('courses', el.dataset.id); openM('course', {...JSON.parse(JSON.stringify(c)), studentIds:[...(c.studentIds||[])], edit:null}); };
A.addL = () => { S.m.d.lessons.push({id:uid(), title:'', intro:'', questions:[blankQ()]}); S.m.d.edit = S.m.d.lessons.length-1; renderM(); };
A.editL = el => { S.m.d.edit = Number(el.dataset.i); renderM(); };
A.rmL = el => { S.m.d.lessons.splice(Number(el.dataset.i),1); rerenderM(); };
A.mvL = el => { const i = Number(el.dataset.i), j = i+Number(el.dataset.n); const L = S.m.d.lessons; if(j<0||j>=L.length) return; [L[i],L[j]] = [L[j],L[i]]; rerenderM(); };
A.addQ = () => { S.m.d.lessons[S.m.d.edit].questions.push(blankQ()); rerenderM(); const qs = document.querySelectorAll('.qed'); qs[qs.length-1]?.scrollIntoView({behavior:'smooth'}); };
A.rmQ = el => { S.m.d.lessons[S.m.d.edit].questions.splice(Number(el.dataset.i),1); rerenderM(); };
A.lessonDone = () => { S.m.d.edit = null; renderM(); };
A.saveCourse = async () => { const d = S.m.d; if(!d.title.trim()) return toast('Bitte einen Titel eingeben.');
  const lessons = d.lessons.map(l=>({...l, title:(l.title||'').trim()||'Arbeitsblatt', intro:(l.intro||'').trim(), test:!!l.test, questions:l.questions.map(q=>{
    const t = q.type||'mc';
    if(t==='mc') return {type:'mc', q:String(q.q||'').trim(), options:(q.options||[]).map(o=>String(o||'').trim()), answer:Number(q.answer||0), hint:(q.hint||'').trim()};
    if(t==='input') return {type:'input', q:String(q.q||'').trim(), answer:String(q.answer||'').trim(), hint:(q.hint||'').trim(), ...(q.cs?{cs:true}:{})};
    if(t==='gap') return {type:'gap', q:String(q.q||'').trim(), text:String(q.text||''), hint:(q.hint||'').trim(), ...(q.cs===false?{cs:false}:{})};
    if(t==='tf') return {type:'tf', q:String(q.q||'').trim(), items:q.tfText!=null?parseTf(q.tfText):(q.items||[]), hint:(q.hint||'').trim()};
    return q; }).filter(q=>q.q||q.text||q.items)}));
  const bad = lessons.flatMap(l=>l.questions).find(q=>q.type==='mc' ? !(q.options[q.answer]||'').trim() : q.type==='input' ? !q.answer : q.type==='gap' ? !gapParts(q.text).some(x=>x.ans) : q.type==='tf' ? !(q.items||[]).length : false);
  if(bad) return toast('Bei „'+short(bad.q||bad.text,30)+'“ fehlt die Lösung.');
  const id = d.id || uid(); const isNew = !d.id;
  if(!await save('courses', id, {title:d.title.trim(), desc:(d.desc||'').trim(), fach:d.fach, klasse:d.klasse, studentIds:d.studentIds||[], lessons, draft:!!d.draft, order:d.order||null, ver:d.ver||null, builtin:!!d.builtin, edited:!!d.builtin, createdAt:d.createdAt||Date.now()})) return;
  if(isNew && !d.draft){ const targets = students().filter(s=>d.studentIds?.length ? d.studentIds.includes(s.id) : (d.klasse==='alle'||d.klasse===s.klasse)).map(s=>s.id); await notifyMany(targets, 'Neuer Kurs: '+d.title.trim(), 'kurse', 'course'); }
  closeM(); toast('Kurs gespeichert'); };
A.delCourse = () => { const d = S.m.d; ask('Kurs löschen?', '„'+d.title+'“ wird mit allen Arbeitsblättern gelöscht.', async()=>{ if(await del('courses', d.id)){ if(BUILTIN.some(b=>b.id===d.id)) await save('settings','main',{...strip(set()), removedKurse:[...new Set([...(set().removedKurse||[]), d.id])]}); S.ui.course = null; render(); toast('Gelöscht'); } }); };

document.addEventListener('click', ev => {
  const same = ev.target.closest('a[href^="#"]');
  if(same && same.getAttribute('href')===location.hash && !same.dataset.a){ S.ui.course = null; S.ui.q=''; render(); window.scrollTo(0,0); return; }
  if(S.ui.q && !ev.target.closest('.search')){ S.ui.q = ''; if(!ev.target.closest('[data-a]')) { render(); return; } }
  const el = ev.target.closest('[data-a]'); if(!el) return;
  const a = el.dataset.a; if(a==='upload' || a==='studFilter' || a==='chatUpload') return;
  if(!A[a]) return;
  if(el.tagName==='BUTTON' || (el.tagName==='A' && el.getAttribute('href')==='#')) ev.preventDefault();
  if(a==='closeM' && el.tagName==='A'){ closeM(); return; }
  if(a==='clearQ'){ S.ui.q=''; return; }
  A[a](el, ev);
});

boot();
}
