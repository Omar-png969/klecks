(function(){
'use strict';
/* =====================================================================
   teachIO – Lernplattform (App-Oberfläche)
   Daten: Supabase über data.js (collection/doc), Rechte serverseitig (RLS)
   ===================================================================== */
const KD = window.KlecksData;
const COLS = ['chats','msgs','settings','groups','students','entries','homework','hwstatus','courses','progress','exams','termine','notifs','notifread'];
const FACH = {
  Mathe:{c:'#0b57d0',cov:'#092797',g:'÷'},
  Deutsch:{c:'#a3172d',cov:'#7d1022',g:'Aa'},
  Englisch:{c:'#6a2a9c',cov:'#4b1d72',g:'En'},
  Biologie:{c:'#00694f',cov:'#004d3a',g:'Bio'},
  Sonstiges:{c:'#5b6185',cov:'#454b6b',g:'+'}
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
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);
const pad = n => String(n).padStart(2,'0');
const ymd = d => d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today = () => ymd(new Date());
const parse = s => { const [y,m,d] = String(s).split('-').map(Number); return new Date(y,(m||1)-1,d||1); };
const addDays = (s,n) => { const d = parse(s); d.setDate(d.getDate()+n); return ymd(d); };
const diffDays = s => Math.round((parse(s) - parse(today()))/864e5);
const fmt = s => { if(!s) return ''; const d = parse(s); return WD[d.getDay()]+', '+d.getDate()+'.'+(d.getMonth()+1)+'.'; };
const fmtLong = s => { const d = parse(s); return WDL[d.getDay()]+', '+d.getDate()+'. '+MON[d.getMonth()]; };
const rel = s => { const n = diffDays(s); if(n===0) return 'heute'; if(n===1) return 'morgen'; if(n===-1) return 'gestern'; if(n>1 && n<7) return 'in '+n+' Tagen'; if(n<0) return 'vor '+(-n)+' Tagen'; return fmt(s); };
const ago = t => { const m = Math.round((Date.now()-t)/6e4); if(m<1) return 'gerade eben'; if(m<60) return 'vor '+m+' Min.'; const h = Math.round(m/60); if(h<24) return 'vor '+h+' Std.'; const d = Math.round(h/24); return d===1?'gestern':'vor '+d+' Tagen'; };
const weekKey = (d=new Date()) => { const t = new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())); const day = t.getUTCDay()||7; t.setUTCDate(t.getUTCDate()+4-day); const y = new Date(Date.UTC(t.getUTCFullYear(),0,1)); return t.getUTCFullYear()+'-W'+Math.ceil(((t-y)/864e5+1)/7); };
const HUES = ['#00698f','#8a1f5c','#8a4d00','#3b3f9e','#3f6b16','#6a2a9c','#a3172d','#454b6b'];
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
  play:'<path d="M7 4l13 8-13 8z"/>', refresh:'<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>'
};
const ic = (n,cls='i') => '<svg class="'+cls+'" viewBox="0 0 24 24" aria-hidden="true">'+(I[n]||'')+'</svg>';
const star = on => '<svg viewBox="0 0 24 24" class="'+(on?'st-on':'st-off')+'" aria-hidden="true"><path stroke-width="1.4" stroke-linejoin="round" d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2 6.4 20.2l1.1-6.3L2.9 9.5l6.3-.9z"/></svg>';
const stars = (n,max=3) => '<span class="stars" aria-label="'+n+' von '+max+' Sternen">'+Array.from({length:max},(_,i)=>star(i<n)).join('')+'</span>';
const kl = k => (!k||k==='alle') ? 'alle Klassen' : 'Klasse '+esc(k);
const examName = e => !realF(e.fach) ? short(String(e.themen||'Klausur').split('\n')[0],34) : e.fach+'-Klausur';
const fchip = f => !realF(f) ? '' : fchip0(f);
const fchip0 = f => '<span class="chip f" style="background:'+fc(f)+'">'+esc(f)+'</span>';
const AV_BG = ['#D3E3FD','#C4EED0','#FFE7A6','#FAD2CF','#E9D7FD','#C2E7FF','#FDE2C6','#DDE3EA'];
const AV_SHIRT = ['#1A73E8','#1E8E3E','#E37400','#D93025','#9334E6','#12A4C4','#3C4043','#B06000'];
const AV_SKIN = ['#F6D3B5','#E9B994','#C98E66','#8D5A3B'];
const AV_HAIR = ['#2B1B12','#5A3825','#8C5A2B','#D9A441','#1F1F1F','#7A3B1E'];
const avHash = s => { let h = 7; for(const ch of String(s?.id||s?.name||'x')) h = (h*31 + ch.charCodeAt(0))>>>0; return h; };
const avSvg = s => { const h = avHash(s), bg = AV_BG[h%8], sh = AV_SHIRT[(h>>>3)%8], sk = AV_SKIN[(h>>>6)%4], hr = AV_HAIR[(h>>>8)%6], st = (h>>>11)%4;
  const hair = [
    '<path d="M12.6 17.2c-.4-5.6 3.2-9.6 7.4-9.6s7.9 3.6 7.4 9.6c-1.2-2.6-3.6-4.2-7.4-4.2s-6.2 1.6-7.4 4.2z" fill="'+hr+'"/>',
    '<path d="M11.8 19c-.9-6.6 3-11.4 8.2-11.4s9.1 4.8 8.2 11.4l-.2 6c-.8-1-1.4-4.4-1.6-7.6-1.6-2-4-3-6.4-3s-4.8 1-6.4 3c-.2 3.2-.8 6.6-1.6 7.6z" fill="'+hr+'"/>',
    '<path d="M12.4 16.4c0-5 3.4-8.6 7.6-8.6 3 0 5.2 1.4 6.4 3.4 1.2.4 1.8 1.6 1.4 3.6-.2 1-.4 1.6-.6 2-1-2.4-3.8-3.6-7.6-3.2-3.2.4-5.6 1.4-7.2 2.8z" fill="'+hr+'"/>',
    '<circle cx="20" cy="11.4" r="5" fill="'+hr+'"/><path d="M12.6 17.6c-.2-5 3.2-8.4 7.4-8.4s7.6 3.4 7.4 8.4c-1.4-2.2-3.8-3.4-7.4-3.4s-6 1.2-7.4 3.4z" fill="'+hr+'"/>'][st];
  return '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="'+bg+'"/><path d="M6.5 36.5c1.6-6.2 7-9.6 13.5-9.6s11.9 3.4 13.5 9.6A19.9 19.9 0 0 1 20 40a19.9 19.9 0 0 1-13.5-3.5z" fill="'+sh+'"/><path d="M17.2 24.6h5.6v3.6a2.8 2.8 0 0 1-5.6 0z" fill="'+sk+'" opacity=".9"/><ellipse cx="20" cy="18.4" rx="7.2" ry="7.8" fill="'+sk+'"/>'+hair+'</svg>'; };
const AV_CACHE = new Map(), AV_PASTEL = ['#C7D4FF','#FFCFC8','#E2CCF7','#BDEBDF','#FFE3A3','#FBC6D4','#BDE6FA','#C6EBCF'];
const avSeed = s => { const id = s?.id, tn = (typeof set==='function' ? set().teacherName : '');
  if(id==='teacher' || (!id && s?.name && (s.name===tn || s.name==='Lehrkraft'))) return (set().avatarSeed || 'teacher');
  if(id){ const p = (S.d?.progress||[]).find(x=>x.id===id); if(p?.avatarSeed) return p.avatarSeed; }
  return String(id||s?.name||'x'); };
const avNew = s => { const seed = avSeed(s); if(AV_CACHE.has(seed)) return AV_CACHE.get(seed); let v = ''; try{ v = window.NX_AV ? window.NX_AV(seed, AV_PASTEL[avHash({id:seed})%8]).replace(/<metadata[\s\S]*?<\/metadata>/,'').replace(/viewboxMask/g,'vm'+avHash({id:seed})) : ''; }catch(e){} if(v) AV_CACHE.set(seed, v); return v || avSvg(s); };
const ava = (s,cls='') => '<span class="ava av2 av3 '+cls+'" title="'+esc(s?.name||'')+'">'+avNew(s)+'</span>';

/* ---------- 3D-App-Symbole ---------- */
/* App-Symbole: Microsoft Fluent UI System Icons (Color), MIT-Lizenz – github.com/microsoft/fluentui-system-icons */
const FLUENT = {"start": ["0 0 48 48", "<path fill=\"url(#ic_fluent_home_48_color__a)\" d=\"M18.07 27h12v16h-12z\"/><path fill=\"url(#ic_fluent_home_48_color__b)\" d=\"M26.46 7.86a3.8 3.8 0 0 0-4.79 0L8.5 18.6a4 4 0 0 0-1.43 3.03V39.1A3.86 3.86 0 0 0 10.89 43h8.18V30.5a2.5 2.5 0 0 1 2.5-2.5h5a2.5 2.5 0 0 1 2.5 2.5V43h8.17a3.86 3.86 0 0 0 3.83-3.89V21.63c0-1.18-.53-2.3-1.43-3.03z\"/><path fill=\"url(#ic_fluent_home_48_color__c)\" fill-rule=\"evenodd\" d=\"m24.07 9.33-16 13.21c-.86.7-2.14.59-2.85-.26-.72-.84-.6-2.1.26-2.8l16.8-13.85a2.8 2.8 0 0 1 3.52-.03l16.8 13.6c.88.68 1.02 1.93.32 2.78s-1.98.99-2.85.3z\" clip-rule=\"evenodd\"/><defs><linearGradient id=\"ic_fluent_home_48_color__a\" x1=\"24.07\" x2=\"13.48\" y1=\"27\" y2=\"44.65\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#944600\"/><stop offset=\"1\" stop-color=\"#cd8e02\"/></linearGradient><linearGradient id=\"ic_fluent_home_48_color__b\" x1=\"10.31\" x2=\"45.17\" y1=\"5.24\" y2=\"32\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#ffd394\"/><stop offset=\"1\" stop-color=\"#ffb357\"/></linearGradient><linearGradient id=\"ic_fluent_home_48_color__c\" x1=\"17.82\" x2=\"25.31\" y1=\".72\" y2=\"22.45\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#ff921f\"/><stop offset=\"1\" stop-color=\"#eb4824\"/></linearGradient></defs>"], "kursmappe": ["0 0 32 32", "<path fill=\"url(#ic_fluent_notebook_32_color__a)\" d=\"M26 8h2.25c.41 0 .75.34.75.75v2.5c0 .41-.34.75-.75.75H26zm2.25 6H26v4h2.25c.41 0 .75-.34.75-.75v-2.5a.75.75 0 0 0-.75-.75M26 20h2.25c.41 0 .75.34.75.75v2.5c0 .41-.34.75-.75.75H26z\"/><path fill=\"url(#ic_fluent_notebook_32_color__b)\" d=\"M7.25 2A3.25 3.25 0 0 0 4 5.25v21.5C4 28.55 5.46 30 7.25 30h16.5c1.8 0 3.25-1.46 3.25-3.25V5.25C27 3.45 25.54 2 23.75 2z\"/><path fill=\"url(#ic_fluent_notebook_32_color__c)\" fill-opacity=\".5\" d=\"M7.25 2A3.25 3.25 0 0 0 4 5.25v21.5C4 28.55 5.46 30 7.25 30h16.5c1.8 0 3.25-1.46 3.25-3.25V5.25C27 3.45 25.54 2 23.75 2z\"/><path fill=\"url(#ic_fluent_notebook_32_color__d)\" d=\"M10 7h11a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H10a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1\"/><defs><linearGradient id=\"ic_fluent_notebook_32_color__a\" x1=\"26\" x2=\"40.09\" y1=\"-1.45\" y2=\"26.11\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#d373fc\"/><stop offset=\"1\" stop-color=\"#2052cb\"/></linearGradient><linearGradient id=\"ic_fluent_notebook_32_color__b\" x1=\"1.13\" x2=\"-.31\" y1=\"2\" y2=\"33.35\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#e587f2\"/><stop offset=\"1\" stop-color=\"#816cde\"/></linearGradient><linearGradient id=\"ic_fluent_notebook_32_color__d\" x1=\"11.44\" x2=\"20.88\" y1=\"7\" y2=\"15.28\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#fdd3ff\"/><stop offset=\"1\" stop-color=\"#f3d8ff\"/></linearGradient><radialGradient id=\"ic_fluent_notebook_32_color__c\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(74.05 7.1 9.76)scale(32.2644 154.4)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".5\" stop-color=\"#dd3ce2\" stop-opacity=\"0\"/><stop offset=\"1\" stop-color=\"#dd3ce2\"/></radialGradient></defs>"], "aufgaben": ["0 0 24 24", "<path fill=\"url(#ic_fluent_clipboard_task_24_color__a)\" d=\"M4 6.25C4 5.01 5 4 6.25 4h11.5C18.99 4 20 5 20 6.25v13.5c0 1.24-1 2.25-2.25 2.25H6.25C5.01 22 4 21 4 19.75z\"/><path fill=\"url(#ic_fluent_clipboard_task_24_color__b)\" fill-opacity=\".7\" d=\"M4 6.25C4 5.01 5 4 6.25 4h11.5C18.99 4 20 5 20 6.25v13.5c0 1.24-1 2.25-2.25 2.25H6.25C5.01 22 4 21 4 19.75z\"/><path fill=\"url(#ic_fluent_clipboard_task_24_color__c)\" fill-opacity=\".4\" d=\"M4 6.25C4 5.01 5 4 6.25 4h11.5C18.99 4 20 5 20 6.25v13.5c0 1.24-1 2.25-2.25 2.25H6.25C5.01 22 4 21 4 19.75z\"/><path fill=\"url(#ic_fluent_clipboard_task_24_color__d)\" d=\"M8 4.25C8 5.49 9 6.5 10.25 6.5h3.5a2.25 2.25 0 0 0 0-4.5h-3.5C9.01 2 8 3 8 4.25\"/><path fill=\"url(#ic_fluent_clipboard_task_24_color__e)\" fill-opacity=\".9\" d=\"M17.03 11.03a.75.75 0 1 0-1.06-1.06L11 14.94l-1.97-1.97a.75.75 0 0 0-1.06 1.06l2.5 2.5c.3.3.77.3 1.06 0z\"/><defs><linearGradient id=\"ic_fluent_clipboard_task_24_color__a\" x1=\"4\" x2=\"18.15\" y1=\"5.8\" y2=\"23.48\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#36dff1\"/><stop offset=\"1\" stop-color=\"#0094f0\"/></linearGradient><linearGradient id=\"ic_fluent_clipboard_task_24_color__d\" x1=\"12\" x2=\"12\" y1=\"2\" y2=\"6.5\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#ffe06b\"/><stop offset=\"1\" stop-color=\"#fab500\"/></linearGradient><linearGradient id=\"ic_fluent_clipboard_task_24_color__e\" x1=\"18\" x2=\"10.27\" y1=\"18.5\" y2=\"7.73\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#9deaff\"/><stop offset=\"1\" stop-color=\"#fff\"/></linearGradient><radialGradient id=\"ic_fluent_clipboard_task_24_color__b\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(0 6.16892 -6.75 0 12 3)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#0a1852\"/><stop offset=\".9\" stop-color=\"#0a1852\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"ic_fluent_clipboard_task_24_color__c\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(0 2.79325 -4.95298 0 12 4.62)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#0a1852\"/><stop offset=\"1\" stop-color=\"#0a1852\" stop-opacity=\"0\"/></radialGradient></defs>"], "kurse": ["0 0 32 32", "<path fill=\"url(#ic_fluent_book_open_lightbulb_32_color__a)\" d=\"M2 6.25C2 5.01 3 4 4.25 4h8c1.52 0 2.88.72 3.75 1.83L17 16l-1 10.17A4.7 4.7 0 0 1 12.25 28h-8C3.01 28 2 27 2 25.75z\"/><path fill=\"url(#ic_fluent_book_open_lightbulb_32_color__b)\" d=\"M27.75 4C28.99 4 30 5 30 6.25V24h-5v4h-5.25A4.7 4.7 0 0 1 16 26.17L15 16l1-10.17A4.7 4.7 0 0 1 19.75 4z\"/><path fill=\"url(#ic_fluent_book_open_lightbulb_32_color__c)\" d=\"M4 5a1 1 0 0 1 1-1h9.5c.83 0 1.5.67 1.5 1.5l.5 8.5-.5 8.5a3.5 3.5 0 0 1-3.5 3.5H5a1 1 0 0 1-1-1z\"/><path fill=\"url(#ic_fluent_book_open_lightbulb_32_color__d)\" d=\"M28 5a1 1 0 0 0-1-1h-9.5c-.83 0-1.5.67-1.5 1.5v17a3.5 3.5 0 0 0 3.5 3.5H27a1 1 0 0 0 1-1z\"/><path fill=\"url(#ic_fluent_book_open_lightbulb_32_color__e)\" d=\"M28 5a1 1 0 0 0-1-1h-9.5c-.83 0-1.5.67-1.5 1.5v17a3.5 3.5 0 0 0 3.5 3.5H27a1 1 0 0 0 1-1z\"/><path fill=\"url(#ic_fluent_book_open_lightbulb_32_color__f)\" d=\"M27.82 29.4a2 2 0 0 1-1.96 1.6h-.72a2 2 0 0 1-1.96-1.6l-.18-.9 2.5-1 2.5 1z\"/><path fill=\"url(#ic_fluent_book_open_lightbulb_32_color__g)\" d=\"M27.82 29.4a2 2 0 0 1-1.96 1.6h-.72a2 2 0 0 1-1.96-1.6l-.18-.9 2.5-1 2.5 1z\"/><path fill=\"url(#ic_fluent_book_open_lightbulb_32_color__h)\" d=\"M25.5 16a5.5 5.5 0 0 1 2.97 10.12l-.17.88-2.8.5-2.8-.5-.18-.88A5.5 5.5 0 0 1 25.5 16\"/><path fill=\"url(#ic_fluent_book_open_lightbulb_32_color__i)\" d=\"M28 28.5h-5l-.3-1.5h5.6z\"/><defs><linearGradient id=\"ic_fluent_book_open_lightbulb_32_color__a\" x1=\"7.18\" x2=\"11.84\" y1=\"8.49\" y2=\"34.01\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#20ac9d\"/><stop offset=\"1\" stop-color=\"#2052cb\"/></linearGradient><linearGradient id=\"ic_fluent_book_open_lightbulb_32_color__b\" x1=\"24.82\" x2=\"20.16\" y1=\"8.49\" y2=\"34.01\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#20ac9d\"/><stop offset=\"1\" stop-color=\"#2052cb\"/></linearGradient><linearGradient id=\"ic_fluent_book_open_lightbulb_32_color__c\" x1=\"2.29\" x2=\"38.98\" y1=\"3.15\" y2=\"18.99\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#b6efff\"/><stop offset=\".85\" stop-color=\"#58aafe\"/></linearGradient><linearGradient id=\"ic_fluent_book_open_lightbulb_32_color__d\" x1=\"27.25\" x2=\"-.78\" y1=\"5.38\" y2=\"10.88\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".12\" stop-color=\"#9deaff\"/><stop offset=\".62\" stop-color=\"#4894fe\"/></linearGradient><linearGradient id=\"ic_fluent_book_open_lightbulb_32_color__g\" x1=\"25.5\" x2=\"25.5\" y1=\"27.5\" y2=\"31\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#d34719\"/><stop offset=\"1\" stop-color=\"#d34719\" stop-opacity=\"0\"/></linearGradient><linearGradient id=\"ic_fluent_book_open_lightbulb_32_color__i\" x1=\"25.06\" x2=\"26.64\" y1=\"27.6\" y2=\"29.96\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#ffc7a3\"/><stop offset=\"1\" stop-color=\"#ff9c70\"/></linearGradient><radialGradient id=\"ic_fluent_book_open_lightbulb_32_color__e\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(228.7 19.18 6.98)scale(18.1787 18.0574)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".25\" stop-color=\"#2063c3\"/><stop offset=\".71\" stop-color=\"#8ad6ff\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"ic_fluent_book_open_lightbulb_32_color__f\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(77.33 .83 22.26)scale(14.0876 17.3076)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#ffe06b\"/><stop offset=\".38\" stop-color=\"#ffa43d\"/><stop offset=\"1\" stop-color=\"#e67505\"/></radialGradient><radialGradient id=\"ic_fluent_book_open_lightbulb_32_color__h\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(73.1 -.8 23.4)scale(12.4386 19.8617)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#ffe06b\"/><stop offset=\".38\" stop-color=\"#ffa43d\"/><stop offset=\"1\" stop-color=\"#e67505\"/></radialGradient></defs>"], "kalender": ["0 0 48 48", "<path fill=\"url(#ic_fluent_calendar_48_color__a)\" d=\"M42 35.75C42 39.2 39.2 42 35.75 42h-23.5A6.25 6.25 0 0 1 6 35.75V16l18-1 18 1z\"/><path fill=\"url(#ic_fluent_calendar_48_color__b)\" d=\"M42 35.75C42 39.2 39.2 42 35.75 42h-23.5A6.25 6.25 0 0 1 6 35.75V16l18-1 18 1z\"/><g filter=\"url(#ic_fluent_calendar_48_color__c)\"><path fill=\"url(#ic_fluent_calendar_48_color__d)\" d=\"M15.5 26a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5m11-2.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0m6 2.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M18 31.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0m6 2.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5\"/></g><path fill=\"url(#ic_fluent_calendar_48_color__e)\" d=\"M12.25 6A6.25 6.25 0 0 0 6 12.25V16h36v-3.75C42 8.8 39.2 6 35.75 6z\"/><defs><linearGradient id=\"ic_fluent_calendar_48_color__a\" x1=\"30.5\" x2=\"20.97\" y1=\"45.32\" y2=\"16.1\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#b3e0ff\"/><stop offset=\"1\" stop-color=\"#b3e0ff\"/></linearGradient><linearGradient id=\"ic_fluent_calendar_48_color__b\" x1=\"27.86\" x2=\"32.56\" y1=\"26.05\" y2=\"48.23\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#dcf8ff\" stop-opacity=\"0\"/><stop offset=\"1\" stop-color=\"#ff6ce8\" stop-opacity=\".7\"/></linearGradient><linearGradient id=\"ic_fluent_calendar_48_color__d\" x1=\"22\" x2=\"26.04\" y1=\"19.5\" y2=\"45.49\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#0078d4\"/><stop offset=\"1\" stop-color=\"#0067bf\"/></linearGradient><linearGradient id=\"ic_fluent_calendar_48_color__e\" x1=\"6\" x2=\"36.74\" y1=\"6\" y2=\"-3.93\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#0094f0\"/><stop offset=\"1\" stop-color=\"#2764e7\"/></linearGradient><filter id=\"ic_fluent_calendar_48_color__c\" width=\"24.67\" height=\"15.67\" x=\"11.67\" y=\"20.33\" color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"/><feColorMatrix in=\"SourceAlpha\" result=\"hardAlpha\" values=\"0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0\"/><feOffset dy=\".67\"/><feGaussianBlur stdDeviation=\".67\"/><feColorMatrix values=\"0 0 0 0 0.1242 0 0 0 0 0.323337 0 0 0 0 0.7958 0 0 0 0.32 0\"/><feBlend in2=\"BackgroundImageFix\" result=\"effect1_dropShadow_378174_9807\"/><feBlend in=\"SourceGraphic\" in2=\"effect1_dropShadow_378174_9807\" result=\"shape\"/></filter></defs>"], "klausuren": ["0 0 32 32", "<path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__a)\" d=\"M8.5 4A3.5 3.5 0 0 0 5 7.5v19A3.5 3.5 0 0 0 8.5 30h8.97a3 3 0 0 1 .63-.9l8.5-8.5q.2-.2.4-.34V7.5A3.5 3.5 0 0 0 23.5 4z\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__b)\" fill-opacity=\".9\" d=\"M10 13a1 1 0 0 1 1-1h10a1 1 0 1 1 0 2H11a1 1 0 0 1-1-1\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__c)\" fill-opacity=\".9\" d=\"M10 18a1 1 0 0 1 1-1h5a1 1 0 1 1 0 2h-5a1 1 0 0 1-1-1\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__d)\" fill-opacity=\".9\" d=\"M11 22a1 1 0 1 0 0 2h10a1 1 0 1 0 0-2z\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__e)\" fill-opacity=\".4\" d=\"M8.5 4A3.5 3.5 0 0 0 5 7.5v19A3.5 3.5 0 0 0 8.5 30h8.97a3 3 0 0 1 .63-.9l8.5-8.5q.2-.2.4-.34V7.5A3.5 3.5 0 0 0 23.5 4z\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__f)\" fill-opacity=\".4\" d=\"M8.5 4A3.5 3.5 0 0 0 5 7.5v19A3.5 3.5 0 0 0 8.5 30h8.97a3 3 0 0 1 .63-.9l8.5-8.5q.2-.2.4-.34V7.5A3.5 3.5 0 0 0 23.5 4z\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__g)\" fill-opacity=\".4\" d=\"M8.5 4A3.5 3.5 0 0 0 5 7.5v19A3.5 3.5 0 0 0 8.5 30h8.97a3 3 0 0 1 .63-.9l8.5-8.5q.2-.2.4-.34V7.5A3.5 3.5 0 0 0 23.5 4z\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__h)\" d=\"M10 5a3 3 0 0 1 3-3h6a3 3 0 1 1 0 6h-6a3 3 0 0 1-3-3\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__i)\" d=\"m20.54 29.47 7.6-7.54-4.06-4.08-7.57 7.64.3 3.7z\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__j)\" d=\"m26.94 23.14 2.2-2.21a2.88 2.88 0 1 0-4.06-4.08l-2.24 2.24z\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__k)\" d=\"M24.1 17.84a5.4 5.4 0 0 0 4.1 4.04l-1.55 1.55a5.4 5.4 0 0 1-4.1-4.04z\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__l)\" d=\"m20.54 29.47.22-.22s-1.72-.66-2.53-1.47-1.47-2.54-1.47-2.54l-.25.25q-.5.52-.69 1.2l-.79 3.06a1 1 0 0 0 1.22 1.22l3.02-.78q.73-.19 1.27-.72\"/><defs><linearGradient id=\"ic_fluent_clipboard_text_edit_32_color__a\" x1=\"5\" x2=\"25.63\" y1=\"6.6\" y2=\"31.15\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#36dff1\"/><stop offset=\"1\" stop-color=\"#0094f0\"/></linearGradient><linearGradient id=\"ic_fluent_clipboard_text_edit_32_color__b\" x1=\"17.5\" x2=\"8.62\" y1=\"24\" y2=\"13.12\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#9deaff\"/><stop offset=\"1\" stop-color=\"#fff\"/></linearGradient><linearGradient id=\"ic_fluent_clipboard_text_edit_32_color__c\" x1=\"17.5\" x2=\"8.62\" y1=\"24\" y2=\"13.12\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#9deaff\"/><stop offset=\"1\" stop-color=\"#fff\"/></linearGradient><linearGradient id=\"ic_fluent_clipboard_text_edit_32_color__d\" x1=\"17.5\" x2=\"8.62\" y1=\"24\" y2=\"13.12\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#9deaff\"/><stop offset=\"1\" stop-color=\"#fff\"/></linearGradient><linearGradient id=\"ic_fluent_clipboard_text_edit_32_color__h\" x1=\"16\" x2=\"16\" y1=\"2\" y2=\"8\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#ffe06b\"/><stop offset=\"1\" stop-color=\"#fab500\"/></linearGradient><linearGradient id=\"ic_fluent_clipboard_text_edit_32_color__i\" x1=\"19.86\" x2=\"26.04\" y1=\"19.95\" y2=\"26.15\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#ffa43d\"/><stop offset=\"1\" stop-color=\"#fb5937\"/></linearGradient><linearGradient id=\"ic_fluent_clipboard_text_edit_32_color__j\" x1=\"28.5\" x2=\"25.87\" y1=\"17.49\" y2=\"19.97\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#f97dbd\"/><stop offset=\"1\" stop-color=\"#dd3ce2\"/></linearGradient><linearGradient id=\"ic_fluent_clipboard_text_edit_32_color__k\" x1=\"25.47\" x2=\"21.49\" y1=\"21.66\" y2=\"19.9\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#ff921f\"/><stop offset=\"1\" stop-color=\"#ffe994\"/></linearGradient><linearGradient id=\"ic_fluent_clipboard_text_edit_32_color__l\" x1=\"14.17\" x2=\"18.32\" y1=\"26.85\" y2=\"30.98\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".26\" stop-color=\"#ffd394\"/><stop offset=\"1\" stop-color=\"#ff921f\"/></linearGradient><radialGradient id=\"ic_fluent_clipboard_text_edit_32_color__e\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(8.9375 0 0 7.86963 16 2.56)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#0a1852\"/><stop offset=\"1\" stop-color=\"#0a1852\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"ic_fluent_clipboard_text_edit_32_color__f\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(8.9375 0 0 8.87743 16 2.56)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#0a1852\"/><stop offset=\"1\" stop-color=\"#0a1852\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"ic_fluent_clipboard_text_edit_32_color__g\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(135.56 7.13 16.2)scale(14.4424 6.48727)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#0a1852\"/><stop offset=\"1\" stop-color=\"#0a1852\" stop-opacity=\"0\"/></radialGradient></defs>"], "nachrichten": ["0 0 24 24", "<path fill=\"url(#ic_fluent_chat_multiple_24_color__a)\" fill-rule=\"evenodd\" d=\"M22 13.5a7.5 7.5 0 1 0-4.41 6.84c1.26.29 2.61.54 3.24.65a1 1 0 0 0 1.15-1.17 68 68 0 0 0-.68-3.15q.69-1.46.7-3.17M14.52 18h-.04.04\" clip-rule=\"evenodd\"/><path fill=\"url(#ic_fluent_chat_multiple_24_color__b)\" fill-rule=\"evenodd\" d=\"M2 10.5a7.5 7.5 0 1 1 4.41 6.84c-1.26.29-2.61.54-3.24.65a1 1 0 0 1-1.15-1.17c.12-.61.38-1.92.68-3.15A7.5 7.5 0 0 1 2 10.5M9.48 15h.04-.04\" clip-rule=\"evenodd\"/><defs><radialGradient id=\"ic_fluent_chat_multiple_24_color__a\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(49.24 -5.4 17.03)scale(10.5735 10.5821)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".63\" stop-color=\"#3d35b1\"/><stop offset=\".85\" stop-color=\"#6553c9\"/><stop offset=\"1\" stop-color=\"#7660d3\"/></radialGradient><linearGradient id=\"ic_fluent_chat_multiple_24_color__b\" x1=\"2\" x2=\"17\" y1=\"3\" y2=\"18\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#0fafff\"/><stop offset=\"1\" stop-color=\"#2764e7\"/></linearGradient></defs>"], "dateien": ["0 0 24 24", "<path fill=\"url(#ic_fluent_document_folder_24_color__a)\" d=\"M8 6.25C8 5.01 9 4 10.25 4h7.5C18.99 4 20 5 20 6.25v8.5c0 1.24-1 2.25-2.25 2.25h-7.5C9.01 17 8 16 8 14.75z\"/><path fill=\"url(#ic_fluent_document_folder_24_color__b)\" d=\"M8 6.25C8 5.01 9 4 10.25 4h7.5C18.99 4 20 5 20 6.25v8.5c0 1.24-1 2.25-2.25 2.25h-7.5C9.01 17 8 16 8 14.75z\"/><path fill=\"url(#ic_fluent_document_folder_24_color__c)\" d=\"M4 4.25C4 3.01 5 2 6.25 2h9c1.24 0 2.25 1 2.25 2.25v10.5c0 1.24-1 2.25-2.25 2.25h-9C5.01 17 4 16 4 14.75z\"/><path fill=\"url(#ic_fluent_document_folder_24_color__d)\" d=\"M5.25 8C4.01 8 3 9 3 10.25v8.5C3 20.55 4.46 22 6.25 22h11.5c1.8 0 3.25-1.46 3.25-3.25v-1.5c0-1.24-1-2.25-2.25-2.25H15.9q-.31 0-.55-.24l-5.6-6.04A2.3 2.3 0 0 0 8.1 8z\"/><defs><linearGradient id=\"ic_fluent_document_folder_24_color__a\" x1=\"21.8\" x2=\"23.64\" y1=\"19.5\" y2=\"5.77\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#bb45ea\"/><stop offset=\"1\" stop-color=\"#9c6cfe\"/></linearGradient><linearGradient id=\"ic_fluent_document_folder_24_color__b\" x1=\"20\" x2=\"17\" y1=\"8.5\" y2=\"8.5\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".34\" stop-color=\"#5750e2\" stop-opacity=\"0\"/><stop offset=\"1\" stop-color=\"#5750e2\"/></linearGradient><linearGradient id=\"ic_fluent_document_folder_24_color__d\" x1=\"6.86\" x2=\"6.86\" y1=\"8\" y2=\"27.09\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".24\" stop-color=\"#ffd638\"/><stop offset=\".64\" stop-color=\"#fab500\"/><stop offset=\".99\" stop-color=\"#ca6407\"/></linearGradient><radialGradient id=\"ic_fluent_document_folder_24_color__c\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(8.775 -11.5 18.53666 14.14428 8.05 14)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".23\" stop-color=\"#2764e7\"/><stop offset=\".68\" stop-color=\"#5cd1ff\"/><stop offset=\"1\" stop-color=\"#6ce0ff\"/></radialGradient></defs>"], "fortschritt": ["0 0 48 48", "<path fill=\"url(#ic_fluent_data_trending_48_color__a)\" d=\"M38 17.12v6.38a1.5 1.5 0 0 0 3 0v-10a1.5 1.5 0 0 0-1.5-1.5h-10a1.5 1.5 0 0 0 0 3h6.38l-8.43 8.43-4.44-4.04a1.5 1.5 0 0 0-2.04.02l-8.5 8a1.5 1.5 0 1 0 2.06 2.18l7.49-7.05 4.47 4.07c.6.54 1.5.52 2.07-.05z\"/><path fill=\"url(#ic_fluent_data_trending_48_color__b)\" d=\"M7.5 6C8.33 6 9 6.67 9 7.5v28a3.5 3.5 0 0 0 3.5 3.5h28a1.5 1.5 0 0 1 0 3h-28A6.5 6.5 0 0 1 6 35.5v-28C6 6.67 6.67 6 7.5 6\"/><defs><linearGradient id=\"ic_fluent_data_trending_48_color__a\" x1=\"9.77\" x2=\"48.82\" y1=\"29\" y2=\"13.27\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#0fafff\"/><stop offset=\".45\" stop-color=\"#9c6cfe\"/><stop offset=\".96\" stop-color=\"#e656eb\"/></linearGradient><linearGradient id=\"ic_fluent_data_trending_48_color__b\" x1=\"38.63\" x2=\"7.12\" y1=\"8.25\" y2=\"55.16\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#70777d\"/><stop offset=\"1\" stop-color=\"#b9c0c7\"/></linearGradient></defs>"], "schueler": ["0 0 48 48", "<path fill=\"url(#ic_fluent_people_team_48_color__a)\" d=\"M37.22 40A6.96 6.96 0 0 0 44 33v-9.75A4.26 4.26 0 0 0 39.75 19h-5.5q-.44 0-.84.08c-1.95.4-3.41 2.11-3.41 4.17V33a6.96 6.96 0 0 0 6.98 7h.24\"/><path fill=\"url(#ic_fluent_people_team_48_color__b)\" fill-opacity=\".5\" d=\"M37.22 40A6.96 6.96 0 0 0 44 33v-9.75A4.26 4.26 0 0 0 39.75 19h-5.5q-.44 0-.84.08c-1.95.4-3.41 2.11-3.41 4.17V33a6.96 6.96 0 0 0 6.98 7h.24\"/><path fill=\"url(#ic_fluent_people_team_48_color__c)\" d=\"M11.22 40A6.96 6.96 0 0 0 18 33v-9.75A4.26 4.26 0 0 0 13.75 19h-5.5q-.44 0-.84.08C5.46 19.48 4 21.2 4 23.25V33a6.96 6.96 0 0 0 6.98 7h.24\"/><path fill=\"url(#ic_fluent_people_team_48_color__d)\" fill-opacity=\".5\" d=\"M11.22 40A6.96 6.96 0 0 0 18 33v-9.75A4.26 4.26 0 0 0 13.75 19h-5.5q-.44 0-.84.08C5.46 19.48 4 21.2 4 23.25V33a6.96 6.96 0 0 0 6.98 7h.24\"/><path fill=\"url(#ic_fluent_people_team_48_color__e)\" d=\"M19.25 19A4.25 4.25 0 0 0 15 23.25V34a9 9 0 1 0 18 0V23.25C33 20.9 31.1 19 28.75 19z\"/><path fill=\"url(#ic_fluent_people_team_48_color__f)\" d=\"M19.25 19A4.25 4.25 0 0 0 15 23.25V34a9 9 0 1 0 18 0V23.25C33 20.9 31.1 19 28.75 19z\"/><path fill=\"url(#ic_fluent_people_team_48_color__g)\" d=\"M37 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10\"/><path fill=\"url(#ic_fluent_people_team_48_color__h)\" d=\"M11 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10\"/><path fill=\"url(#ic_fluent_people_team_48_color__i)\" d=\"M18 11a6 6 0 1 1 12 0 6 6 0 0 1-12 0\"/><defs><linearGradient id=\"ic_fluent_people_team_48_color__a\" x1=\"33.33\" x2=\"45.2\" y1=\"21.79\" y2=\"34.43\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".13\" stop-color=\"#7a41dc\"/><stop offset=\"1\" stop-color=\"#5b2ab5\"/></linearGradient><linearGradient id=\"ic_fluent_people_team_48_color__c\" x1=\"7.33\" x2=\"19.2\" y1=\"21.79\" y2=\"34.43\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".13\" stop-color=\"#9c6cfe\"/><stop offset=\"1\" stop-color=\"#7a41dc\"/></linearGradient><linearGradient id=\"ic_fluent_people_team_48_color__e\" x1=\"19.28\" x2=\"32.66\" y1=\"22.19\" y2=\"38.21\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".13\" stop-color=\"#bd96ff\"/><stop offset=\"1\" stop-color=\"#9c6cfe\"/></linearGradient><linearGradient id=\"ic_fluent_people_team_48_color__f\" x1=\"24\" x2=\"44.56\" y1=\"16.14\" y2=\"44.95\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#885edb\" stop-opacity=\"0\"/><stop offset=\"1\" stop-color=\"#e362f8\"/></linearGradient><linearGradient id=\"ic_fluent_people_team_48_color__g\" x1=\"34.38\" x2=\"39.47\" y1=\"8.33\" y2=\"16.47\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".13\" stop-color=\"#7a41dc\"/><stop offset=\"1\" stop-color=\"#5b2ab5\"/></linearGradient><linearGradient id=\"ic_fluent_people_team_48_color__h\" x1=\"8.38\" x2=\"13.47\" y1=\"8.33\" y2=\"16.47\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".13\" stop-color=\"#9c6cfe\"/><stop offset=\"1\" stop-color=\"#7a41dc\"/></linearGradient><linearGradient id=\"ic_fluent_people_team_48_color__i\" x1=\"20.85\" x2=\"26.97\" y1=\"6.6\" y2=\"16.36\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".13\" stop-color=\"#bd96ff\"/><stop offset=\"1\" stop-color=\"#9c6cfe\"/></linearGradient><radialGradient id=\"ic_fluent_people_team_48_color__b\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(8.7001 -.00781 .01988 22.1392 27.8 29)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".43\" stop-color=\"#3b148a\"/><stop offset=\"1\" stop-color=\"#3b148a\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"ic_fluent_people_team_48_color__d\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(180.04 11.27 14.5)scale(11.0348 28.0801)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".43\" stop-color=\"#3b148a\"/><stop offset=\"1\" stop-color=\"#3b148a\" stop-opacity=\"0\"/></radialGradient></defs>"], "einstellungen": ["0 0 48 48", "<path fill=\"url(#ic_fluent_settings_48_color__a)\" d=\"M19.5 43.47a19.4 19.4 0 0 0 9.01 0 1.9 1.9 0 0 0 1.47-1.68l.34-3.07a2.32 2.32 0 0 1 3.25-1.87l2.81 1.23a1.9 1.9 0 0 0 2.2-.45 20 20 0 0 0 4.51-7.78 1.9 1.9 0 0 0-.7-2.13l-2.49-1.84a2.33 2.33 0 0 1 0-3.77l2.49-1.83a1.9 1.9 0 0 0 .7-2.14c-.9-2.9-2.45-5.55-4.52-7.78a1.9 1.9 0 0 0-2.2-.45l-2.8 1.24q-.44.2-.92.2a2.34 2.34 0 0 1-2.32-2.09l-.34-3.06a1.9 1.9 0 0 0-1.5-1.68q-2.21-.5-4.47-.52-2.28.04-4.5.52a1.9 1.9 0 0 0-1.5 1.68l-.34 3.06a2.35 2.35 0 0 1-3.26 1.9l-2.8-1.24a1.9 1.9 0 0 0-2.2.45 20 20 0 0 0-4.51 7.78 1.9 1.9 0 0 0 .7 2.13l2.49 1.84a2.34 2.34 0 0 1 0 3.77l-2.5 1.83a1.9 1.9 0 0 0-.7 2.14c.91 2.9 2.45 5.56 4.52 7.78a2 2 0 0 0 1.41.62q.4 0 .78-.16l2.82-1.24q.44-.2.92-.2a2.34 2.34 0 0 1 2.33 2.08l.34 3.06a1.9 1.9 0 0 0 1.47 1.67M24 30.25a6.25 6.25 0 1 1 0-12.5 6.25 6.25 0 0 1 0 12.5\"/><defs><linearGradient id=\"ic_fluent_settings_48_color__a\" x1=\"33.59\" x2=\"11.23\" y1=\"42.45\" y2=\"7.61\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#70777d\"/><stop offset=\"1\" stop-color=\"#b9c0c7\"/></linearGradient></defs>"], "karteikarten": ["0 0 24 24", "<path fill=\"url(#ic_fluent_notebook_question_mark_24_color__a)\" d=\"M18.5 15h1.75c.38 0 .7.28.74.65l.01.1v1.5c0 .38-.28.7-.65.74H18.5zh1.75zm0-4h1.75c.38 0 .7.28.74.65l.01.1v1.5c0 .38-.28.7-.65.74H18.5zh1.75zm0-4h1.75c.38 0 .7.28.74.65l.01.1v1.5c0 .38-.28.7-.65.74H18.5zh1.75z\"/><path fill=\"url(#ic_fluent_notebook_question_mark_24_color__b)\" d=\"M16.75 2C17.99 2 19 3 19 4.25v15.5c0 1.24-1 2.25-2.25 2.25H6.25C5.01 22 4 21 4 19.75V4.25C4 3.01 5 2 6.25 2z\"/><path fill=\"url(#ic_fluent_notebook_question_mark_24_color__c)\" fill-opacity=\".5\" d=\"M16.75 2C17.99 2 19 3 19 4.25v15.5c0 1.24-1 2.25-2.25 2.25H6.25C5.01 22 4 21 4 19.75V4.25C4 3.01 5 2 6.25 2z\"/><path fill=\"url(#ic_fluent_notebook_question_mark_24_color__d)\" d=\"M15.25 5c.41 0 .75.34.75.75v2.5c0 .41-.34.75-.75.75h-7.5A.75.75 0 0 1 7 8.25v-2.5c0-.41.34-.75.75-.75z\"/><path fill=\"url(#ic_fluent_notebook_question_mark_24_color__e)\" d=\"M16.75 2C17.99 2 19 3 19 4.25v15.5c0 1.24-1 2.25-2.25 2.25H6.25C5.01 22 4 21 4 19.75V4.25C4 3.01 5 2 6.25 2z\"/><path fill=\"url(#ic_fluent_notebook_question_mark_24_color__f)\" d=\"M16.75 2C17.99 2 19 3 19 4.25v15.5c0 1.24-1 2.25-2.25 2.25H6.25C5.01 22 4 21 4 19.75V4.25C4 3.01 5 2 6.25 2z\"/><path fill=\"url(#ic_fluent_notebook_question_mark_24_color__g)\" d=\"M6.5 12a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11\"/><path fill=\"url(#ic_fluent_notebook_question_mark_24_color__h)\" d=\"M6.5 19.88a.62.62 0 1 0 0 1.25.62.62 0 0 0 0-1.25m0-5.88c-1.05 0-1.86.82-1.85 1.96a.5.5 0 0 0 1-.01c0-.58.36-.95.85-.95.47 0 .85.4.85.95 0 .23-.07.4-.31.68l-.1.11-.27.3c-.48.53-.67.89-.67 1.46a.5.5 0 0 0 1 0c0-.23.08-.4.32-.7l.1-.1.27-.3c.48-.53.66-.88.66-1.45 0-1.1-.82-1.95-1.85-1.95\"/><defs><linearGradient id=\"ic_fluent_notebook_question_mark_24_color__a\" x1=\"18.5\" x2=\"27.05\" y1=\".5\" y2=\"20.79\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#d373fc\"/><stop offset=\"1\" stop-color=\"#2052cb\"/></linearGradient><linearGradient id=\"ic_fluent_notebook_question_mark_24_color__b\" x1=\"2.13\" x2=\"1.01\" y1=\"2\" y2=\"24.38\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#e587f2\"/><stop offset=\"1\" stop-color=\"#816cde\"/></linearGradient><linearGradient id=\"ic_fluent_notebook_question_mark_24_color__d\" x1=\"8.69\" x2=\"17.13\" y1=\"5\" y2=\"10.13\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#fdd3ff\"/><stop offset=\"1\" stop-color=\"#f3d8ff\"/></linearGradient><linearGradient id=\"ic_fluent_notebook_question_mark_24_color__g\" x1=\"1\" x2=\"12\" y1=\"12\" y2=\"23\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#0094f0\"/><stop offset=\"1\" stop-color=\"#2052cb\"/></linearGradient><linearGradient id=\"ic_fluent_notebook_question_mark_24_color__h\" x1=\"4.97\" x2=\"7.11\" y1=\"14.13\" y2=\"21.31\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#fdfdfd\"/><stop offset=\"1\" stop-color=\"#cceaff\"/></linearGradient><radialGradient id=\"ic_fluent_notebook_question_mark_24_color__c\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(75.38 4.95 7.41)scale(22.9007 101.326)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".5\" stop-color=\"#dd3ce2\" stop-opacity=\"0\"/><stop offset=\"1\" stop-color=\"#dd3ce2\"/></radialGradient><radialGradient id=\"ic_fluent_notebook_question_mark_24_color__e\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(24.8 -33.46 28.82)scale(12.6681 6.01358)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#dc8afd\"/><stop offset=\"1\" stop-color=\"#dc8afd\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"ic_fluent_notebook_question_mark_24_color__f\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(.52 -2068.22 925.2)scale(5.12555 4.62759)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#2052cb\"/><stop offset=\"1\" stop-color=\"#2052cb\" stop-opacity=\"0\"/></radialGradient></defs>"], "neu_stunde": ["0 0 32 32", "<path fill=\"url(#ic_fluent_notebook_32_color__a)\" d=\"M26 8h2.25c.41 0 .75.34.75.75v2.5c0 .41-.34.75-.75.75H26zm2.25 6H26v4h2.25c.41 0 .75-.34.75-.75v-2.5a.75.75 0 0 0-.75-.75M26 20h2.25c.41 0 .75.34.75.75v2.5c0 .41-.34.75-.75.75H26z\"/><path fill=\"url(#ic_fluent_notebook_32_color__b)\" d=\"M7.25 2A3.25 3.25 0 0 0 4 5.25v21.5C4 28.55 5.46 30 7.25 30h16.5c1.8 0 3.25-1.46 3.25-3.25V5.25C27 3.45 25.54 2 23.75 2z\"/><path fill=\"url(#ic_fluent_notebook_32_color__c)\" fill-opacity=\".5\" d=\"M7.25 2A3.25 3.25 0 0 0 4 5.25v21.5C4 28.55 5.46 30 7.25 30h16.5c1.8 0 3.25-1.46 3.25-3.25V5.25C27 3.45 25.54 2 23.75 2z\"/><path fill=\"url(#ic_fluent_notebook_32_color__d)\" d=\"M10 7h11a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H10a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1\"/><defs><linearGradient id=\"ic_fluent_notebook_32_color__a\" x1=\"26\" x2=\"40.09\" y1=\"-1.45\" y2=\"26.11\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#d373fc\"/><stop offset=\"1\" stop-color=\"#2052cb\"/></linearGradient><linearGradient id=\"ic_fluent_notebook_32_color__b\" x1=\"1.13\" x2=\"-.31\" y1=\"2\" y2=\"33.35\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#e587f2\"/><stop offset=\"1\" stop-color=\"#816cde\"/></linearGradient><linearGradient id=\"ic_fluent_notebook_32_color__d\" x1=\"11.44\" x2=\"20.88\" y1=\"7\" y2=\"15.28\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#fdd3ff\"/><stop offset=\"1\" stop-color=\"#f3d8ff\"/></linearGradient><radialGradient id=\"ic_fluent_notebook_32_color__c\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(74.05 7.1 9.76)scale(32.2644 154.4)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".5\" stop-color=\"#dd3ce2\" stop-opacity=\"0\"/><stop offset=\"1\" stop-color=\"#dd3ce2\"/></radialGradient></defs>"], "neu_ha": ["0 0 24 24", "<path fill=\"url(#ic_fluent_clipboard_task_24_color__a)\" d=\"M4 6.25C4 5.01 5 4 6.25 4h11.5C18.99 4 20 5 20 6.25v13.5c0 1.24-1 2.25-2.25 2.25H6.25C5.01 22 4 21 4 19.75z\"/><path fill=\"url(#ic_fluent_clipboard_task_24_color__b)\" fill-opacity=\".7\" d=\"M4 6.25C4 5.01 5 4 6.25 4h11.5C18.99 4 20 5 20 6.25v13.5c0 1.24-1 2.25-2.25 2.25H6.25C5.01 22 4 21 4 19.75z\"/><path fill=\"url(#ic_fluent_clipboard_task_24_color__c)\" fill-opacity=\".4\" d=\"M4 6.25C4 5.01 5 4 6.25 4h11.5C18.99 4 20 5 20 6.25v13.5c0 1.24-1 2.25-2.25 2.25H6.25C5.01 22 4 21 4 19.75z\"/><path fill=\"url(#ic_fluent_clipboard_task_24_color__d)\" d=\"M8 4.25C8 5.49 9 6.5 10.25 6.5h3.5a2.25 2.25 0 0 0 0-4.5h-3.5C9.01 2 8 3 8 4.25\"/><path fill=\"url(#ic_fluent_clipboard_task_24_color__e)\" fill-opacity=\".9\" d=\"M17.03 11.03a.75.75 0 1 0-1.06-1.06L11 14.94l-1.97-1.97a.75.75 0 0 0-1.06 1.06l2.5 2.5c.3.3.77.3 1.06 0z\"/><defs><linearGradient id=\"ic_fluent_clipboard_task_24_color__a\" x1=\"4\" x2=\"18.15\" y1=\"5.8\" y2=\"23.48\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#36dff1\"/><stop offset=\"1\" stop-color=\"#0094f0\"/></linearGradient><linearGradient id=\"ic_fluent_clipboard_task_24_color__d\" x1=\"12\" x2=\"12\" y1=\"2\" y2=\"6.5\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#ffe06b\"/><stop offset=\"1\" stop-color=\"#fab500\"/></linearGradient><linearGradient id=\"ic_fluent_clipboard_task_24_color__e\" x1=\"18\" x2=\"10.27\" y1=\"18.5\" y2=\"7.73\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#9deaff\"/><stop offset=\"1\" stop-color=\"#fff\"/></linearGradient><radialGradient id=\"ic_fluent_clipboard_task_24_color__b\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(0 6.16892 -6.75 0 12 3)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#0a1852\"/><stop offset=\".9\" stop-color=\"#0a1852\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"ic_fluent_clipboard_task_24_color__c\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(0 2.79325 -4.95298 0 12 4.62)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#0a1852\"/><stop offset=\"1\" stop-color=\"#0a1852\" stop-opacity=\"0\"/></radialGradient></defs>"], "neu_termin": ["0 0 24 24", "<path fill=\"url(#ic_fluent_calendar_clock_24_color__a)\" d=\"M21 7.5v10.25c0 1.8-1.46 3.25-3.25 3.25H6.25A3.25 3.25 0 0 1 3 17.75V7.5l9-1z\"/><path fill=\"url(#ic_fluent_calendar_clock_24_color__b)\" d=\"M21 7.5v10.25c0 1.8-1.46 3.25-3.25 3.25H6.25A3.25 3.25 0 0 1 3 17.75V7.5l9-1z\"/><path fill=\"url(#ic_fluent_calendar_clock_24_color__c)\" fill-opacity=\".3\" d=\"M21 7.5v10.25c0 1.8-1.46 3.25-3.25 3.25H6.25A3.25 3.25 0 0 1 3 17.75V7.5l9-1z\"/><path fill=\"url(#ic_fluent_calendar_clock_24_color__d)\" d=\"M17.75 3C19.55 3 21 4.46 21 6.25V8H3V6.25C3 4.45 4.46 3 6.25 3z\"/><path fill=\"url(#ic_fluent_calendar_clock_24_color__e)\" d=\"M17.5 12a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11\"/><path fill=\"url(#ic_fluent_calendar_clock_24_color__f)\" fill-rule=\"evenodd\" d=\"M17.5 14c.28 0 .5.22.5.5V17h2a.5.5 0 0 1 0 1h-2.5a.5.5 0 0 1-.5-.5v-3c0-.28.22-.5.5-.5\" clip-rule=\"evenodd\"/><defs><linearGradient id=\"ic_fluent_calendar_clock_24_color__a\" x1=\"9.43\" x2=\"14.14\" y1=\"6.5\" y2=\"20.93\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#b3e0ff\"/><stop offset=\"1\" stop-color=\"#8cd0ff\"/></linearGradient><linearGradient id=\"ic_fluent_calendar_clock_24_color__b\" x1=\"13.93\" x2=\"16.63\" y1=\"12.43\" y2=\"24.27\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#dcf8ff\" stop-opacity=\"0\"/><stop offset=\"1\" stop-color=\"#ff6ce8\" stop-opacity=\".7\"/></linearGradient><linearGradient id=\"ic_fluent_calendar_clock_24_color__d\" x1=\"3.72\" x2=\"5.36\" y1=\"3\" y2=\"11.54\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#0094f0\"/><stop offset=\"1\" stop-color=\"#2764e7\"/></linearGradient><linearGradient id=\"ic_fluent_calendar_clock_24_color__e\" x1=\"13.83\" x2=\"19.33\" y1=\"11.39\" y2=\"23.61\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#1ec8b0\"/><stop offset=\"1\" stop-color=\"#2764e7\"/></linearGradient><linearGradient id=\"ic_fluent_calendar_clock_24_color__f\" x1=\"17.31\" x2=\"16.4\" y1=\"14.61\" y2=\"17.88\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#fdfdfd\"/><stop offset=\"1\" stop-color=\"#d1d1ff\"/></linearGradient><radialGradient id=\"ic_fluent_calendar_clock_24_color__c\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(0 8.56818 -8.35714 0 17.79 19.02)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".54\" stop-color=\"#4a43cb\"/><stop offset=\"1\" stop-color=\"#4a43cb\" stop-opacity=\"0\"/></radialGradient></defs>"], "neu_klausur": ["0 0 32 32", "<path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__a)\" d=\"M8.5 4A3.5 3.5 0 0 0 5 7.5v19A3.5 3.5 0 0 0 8.5 30h8.97a3 3 0 0 1 .63-.9l8.5-8.5q.2-.2.4-.34V7.5A3.5 3.5 0 0 0 23.5 4z\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__b)\" fill-opacity=\".9\" d=\"M10 13a1 1 0 0 1 1-1h10a1 1 0 1 1 0 2H11a1 1 0 0 1-1-1\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__c)\" fill-opacity=\".9\" d=\"M10 18a1 1 0 0 1 1-1h5a1 1 0 1 1 0 2h-5a1 1 0 0 1-1-1\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__d)\" fill-opacity=\".9\" d=\"M11 22a1 1 0 1 0 0 2h10a1 1 0 1 0 0-2z\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__e)\" fill-opacity=\".4\" d=\"M8.5 4A3.5 3.5 0 0 0 5 7.5v19A3.5 3.5 0 0 0 8.5 30h8.97a3 3 0 0 1 .63-.9l8.5-8.5q.2-.2.4-.34V7.5A3.5 3.5 0 0 0 23.5 4z\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__f)\" fill-opacity=\".4\" d=\"M8.5 4A3.5 3.5 0 0 0 5 7.5v19A3.5 3.5 0 0 0 8.5 30h8.97a3 3 0 0 1 .63-.9l8.5-8.5q.2-.2.4-.34V7.5A3.5 3.5 0 0 0 23.5 4z\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__g)\" fill-opacity=\".4\" d=\"M8.5 4A3.5 3.5 0 0 0 5 7.5v19A3.5 3.5 0 0 0 8.5 30h8.97a3 3 0 0 1 .63-.9l8.5-8.5q.2-.2.4-.34V7.5A3.5 3.5 0 0 0 23.5 4z\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__h)\" d=\"M10 5a3 3 0 0 1 3-3h6a3 3 0 1 1 0 6h-6a3 3 0 0 1-3-3\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__i)\" d=\"m20.54 29.47 7.6-7.54-4.06-4.08-7.57 7.64.3 3.7z\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__j)\" d=\"m26.94 23.14 2.2-2.21a2.88 2.88 0 1 0-4.06-4.08l-2.24 2.24z\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__k)\" d=\"M24.1 17.84a5.4 5.4 0 0 0 4.1 4.04l-1.55 1.55a5.4 5.4 0 0 1-4.1-4.04z\"/><path fill=\"url(#ic_fluent_clipboard_text_edit_32_color__l)\" d=\"m20.54 29.47.22-.22s-1.72-.66-2.53-1.47-1.47-2.54-1.47-2.54l-.25.25q-.5.52-.69 1.2l-.79 3.06a1 1 0 0 0 1.22 1.22l3.02-.78q.73-.19 1.27-.72\"/><defs><linearGradient id=\"ic_fluent_clipboard_text_edit_32_color__a\" x1=\"5\" x2=\"25.63\" y1=\"6.6\" y2=\"31.15\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#36dff1\"/><stop offset=\"1\" stop-color=\"#0094f0\"/></linearGradient><linearGradient id=\"ic_fluent_clipboard_text_edit_32_color__b\" x1=\"17.5\" x2=\"8.62\" y1=\"24\" y2=\"13.12\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#9deaff\"/><stop offset=\"1\" stop-color=\"#fff\"/></linearGradient><linearGradient id=\"ic_fluent_clipboard_text_edit_32_color__c\" x1=\"17.5\" x2=\"8.62\" y1=\"24\" y2=\"13.12\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#9deaff\"/><stop offset=\"1\" stop-color=\"#fff\"/></linearGradient><linearGradient id=\"ic_fluent_clipboard_text_edit_32_color__d\" x1=\"17.5\" x2=\"8.62\" y1=\"24\" y2=\"13.12\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#9deaff\"/><stop offset=\"1\" stop-color=\"#fff\"/></linearGradient><linearGradient id=\"ic_fluent_clipboard_text_edit_32_color__h\" x1=\"16\" x2=\"16\" y1=\"2\" y2=\"8\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#ffe06b\"/><stop offset=\"1\" stop-color=\"#fab500\"/></linearGradient><linearGradient id=\"ic_fluent_clipboard_text_edit_32_color__i\" x1=\"19.86\" x2=\"26.04\" y1=\"19.95\" y2=\"26.15\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#ffa43d\"/><stop offset=\"1\" stop-color=\"#fb5937\"/></linearGradient><linearGradient id=\"ic_fluent_clipboard_text_edit_32_color__j\" x1=\"28.5\" x2=\"25.87\" y1=\"17.49\" y2=\"19.97\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#f97dbd\"/><stop offset=\"1\" stop-color=\"#dd3ce2\"/></linearGradient><linearGradient id=\"ic_fluent_clipboard_text_edit_32_color__k\" x1=\"25.47\" x2=\"21.49\" y1=\"21.66\" y2=\"19.9\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#ff921f\"/><stop offset=\"1\" stop-color=\"#ffe994\"/></linearGradient><linearGradient id=\"ic_fluent_clipboard_text_edit_32_color__l\" x1=\"14.17\" x2=\"18.32\" y1=\"26.85\" y2=\"30.98\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".26\" stop-color=\"#ffd394\"/><stop offset=\"1\" stop-color=\"#ff921f\"/></linearGradient><radialGradient id=\"ic_fluent_clipboard_text_edit_32_color__e\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(8.9375 0 0 7.86963 16 2.56)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#0a1852\"/><stop offset=\"1\" stop-color=\"#0a1852\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"ic_fluent_clipboard_text_edit_32_color__f\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(8.9375 0 0 8.87743 16 2.56)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#0a1852\"/><stop offset=\"1\" stop-color=\"#0a1852\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"ic_fluent_clipboard_text_edit_32_color__g\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(135.56 7.13 16.2)scale(14.4424 6.48727)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#0a1852\"/><stop offset=\"1\" stop-color=\"#0a1852\" stop-opacity=\"0\"/></radialGradient></defs>"], "neu_kurs": ["0 0 32 32", "<path fill=\"url(#ic_fluent_book_open_lightbulb_32_color__a)\" d=\"M2 6.25C2 5.01 3 4 4.25 4h8c1.52 0 2.88.72 3.75 1.83L17 16l-1 10.17A4.7 4.7 0 0 1 12.25 28h-8C3.01 28 2 27 2 25.75z\"/><path fill=\"url(#ic_fluent_book_open_lightbulb_32_color__b)\" d=\"M27.75 4C28.99 4 30 5 30 6.25V24h-5v4h-5.25A4.7 4.7 0 0 1 16 26.17L15 16l1-10.17A4.7 4.7 0 0 1 19.75 4z\"/><path fill=\"url(#ic_fluent_book_open_lightbulb_32_color__c)\" d=\"M4 5a1 1 0 0 1 1-1h9.5c.83 0 1.5.67 1.5 1.5l.5 8.5-.5 8.5a3.5 3.5 0 0 1-3.5 3.5H5a1 1 0 0 1-1-1z\"/><path fill=\"url(#ic_fluent_book_open_lightbulb_32_color__d)\" d=\"M28 5a1 1 0 0 0-1-1h-9.5c-.83 0-1.5.67-1.5 1.5v17a3.5 3.5 0 0 0 3.5 3.5H27a1 1 0 0 0 1-1z\"/><path fill=\"url(#ic_fluent_book_open_lightbulb_32_color__e)\" d=\"M28 5a1 1 0 0 0-1-1h-9.5c-.83 0-1.5.67-1.5 1.5v17a3.5 3.5 0 0 0 3.5 3.5H27a1 1 0 0 0 1-1z\"/><path fill=\"url(#ic_fluent_book_open_lightbulb_32_color__f)\" d=\"M27.82 29.4a2 2 0 0 1-1.96 1.6h-.72a2 2 0 0 1-1.96-1.6l-.18-.9 2.5-1 2.5 1z\"/><path fill=\"url(#ic_fluent_book_open_lightbulb_32_color__g)\" d=\"M27.82 29.4a2 2 0 0 1-1.96 1.6h-.72a2 2 0 0 1-1.96-1.6l-.18-.9 2.5-1 2.5 1z\"/><path fill=\"url(#ic_fluent_book_open_lightbulb_32_color__h)\" d=\"M25.5 16a5.5 5.5 0 0 1 2.97 10.12l-.17.88-2.8.5-2.8-.5-.18-.88A5.5 5.5 0 0 1 25.5 16\"/><path fill=\"url(#ic_fluent_book_open_lightbulb_32_color__i)\" d=\"M28 28.5h-5l-.3-1.5h5.6z\"/><defs><linearGradient id=\"ic_fluent_book_open_lightbulb_32_color__a\" x1=\"7.18\" x2=\"11.84\" y1=\"8.49\" y2=\"34.01\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#20ac9d\"/><stop offset=\"1\" stop-color=\"#2052cb\"/></linearGradient><linearGradient id=\"ic_fluent_book_open_lightbulb_32_color__b\" x1=\"24.82\" x2=\"20.16\" y1=\"8.49\" y2=\"34.01\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#20ac9d\"/><stop offset=\"1\" stop-color=\"#2052cb\"/></linearGradient><linearGradient id=\"ic_fluent_book_open_lightbulb_32_color__c\" x1=\"2.29\" x2=\"38.98\" y1=\"3.15\" y2=\"18.99\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#b6efff\"/><stop offset=\".85\" stop-color=\"#58aafe\"/></linearGradient><linearGradient id=\"ic_fluent_book_open_lightbulb_32_color__d\" x1=\"27.25\" x2=\"-.78\" y1=\"5.38\" y2=\"10.88\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".12\" stop-color=\"#9deaff\"/><stop offset=\".62\" stop-color=\"#4894fe\"/></linearGradient><linearGradient id=\"ic_fluent_book_open_lightbulb_32_color__g\" x1=\"25.5\" x2=\"25.5\" y1=\"27.5\" y2=\"31\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#d34719\"/><stop offset=\"1\" stop-color=\"#d34719\" stop-opacity=\"0\"/></linearGradient><linearGradient id=\"ic_fluent_book_open_lightbulb_32_color__i\" x1=\"25.06\" x2=\"26.64\" y1=\"27.6\" y2=\"29.96\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#ffc7a3\"/><stop offset=\"1\" stop-color=\"#ff9c70\"/></linearGradient><radialGradient id=\"ic_fluent_book_open_lightbulb_32_color__e\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(228.7 19.18 6.98)scale(18.1787 18.0574)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".25\" stop-color=\"#2063c3\"/><stop offset=\".71\" stop-color=\"#8ad6ff\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"ic_fluent_book_open_lightbulb_32_color__f\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(77.33 .83 22.26)scale(14.0876 17.3076)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#ffe06b\"/><stop offset=\".38\" stop-color=\"#ffa43d\"/><stop offset=\"1\" stop-color=\"#e67505\"/></radialGradient><radialGradient id=\"ic_fluent_book_open_lightbulb_32_color__h\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(73.1 -.8 23.4)scale(12.4386 19.8617)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#ffe06b\"/><stop offset=\".38\" stop-color=\"#ffa43d\"/><stop offset=\"1\" stop-color=\"#e67505\"/></radialGradient></defs>"], "neu_schueler": ["0 0 48 48", "<path fill=\"url(#ic_fluent_person_add_48_color__a)\" d=\"M10.25 28A4.25 4.25 0 0 0 6 32.25V33c0 3.76 1.94 6.57 4.92 8.38C13.85 43.16 17.79 44 22 44s8.15-.84 11.08-2.62C36.06 39.57 38 36.76 38 33v-.75C38 29.9 36.1 28 33.75 28z\"/><path fill=\"url(#ic_fluent_person_add_48_color__b)\" d=\"M10.25 28A4.25 4.25 0 0 0 6 32.25V33c0 3.76 1.94 6.57 4.92 8.38C13.85 43.16 17.79 44 22 44s8.15-.84 11.08-2.62C36.06 39.57 38 36.76 38 33v-.75C38 29.9 36.1 28 33.75 28z\"/><path fill=\"url(#ic_fluent_person_add_48_color__c)\" fill-opacity=\".5\" d=\"M10.25 28A4.25 4.25 0 0 0 6 32.25V33c0 3.76 1.94 6.57 4.92 8.38C13.85 43.16 17.79 44 22 44s8.15-.84 11.08-2.62C36.06 39.57 38 36.76 38 33v-.75C38 29.9 36.1 28 33.75 28z\"/><path fill=\"url(#ic_fluent_person_add_48_color__d)\" d=\"M22 4a10 10 0 1 0 0 20 10 10 0 0 0 0-20\"/><path fill=\"url(#ic_fluent_person_add_48_color__e)\" fill-rule=\"evenodd\" d=\"M35 46a11 11 0 1 0 0-22 11 11 0 0 0 0 22\" clip-rule=\"evenodd\"/><path fill=\"#fff\" fill-rule=\"evenodd\" d=\"M35 27a1 1 0 0 1 1 1v6h6a1 1 0 1 1 0 2h-6v6a1 1 0 1 1-2 0v-6h-6a1 1 0 1 1 0-2h6v-6a1 1 0 0 1 1-1\" clip-rule=\"evenodd\"/><defs><linearGradient id=\"ic_fluent_person_add_48_color__a\" x1=\"13.61\" x2=\"18.78\" y1=\"30.13\" y2=\"46.64\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".13\" stop-color=\"#9c6cfe\"/><stop offset=\"1\" stop-color=\"#7a41dc\"/></linearGradient><linearGradient id=\"ic_fluent_person_add_48_color__b\" x1=\"22\" x2=\"29.24\" y1=\"26.1\" y2=\"53.14\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#885edb\" stop-opacity=\"0\"/><stop offset=\"1\" stop-color=\"#e362f8\"/></linearGradient><linearGradient id=\"ic_fluent_person_add_48_color__d\" x1=\"16.76\" x2=\"26.95\" y1=\"6.66\" y2=\"22.93\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".13\" stop-color=\"#9c6cfe\"/><stop offset=\"1\" stop-color=\"#7a41dc\"/></linearGradient><linearGradient id=\"ic_fluent_person_add_48_color__e\" x1=\"24.79\" x2=\"39.97\" y1=\"28.13\" y2=\"43.9\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#52d17c\"/><stop offset=\"1\" stop-color=\"#22918b\"/></linearGradient><radialGradient id=\"ic_fluent_person_add_48_color__c\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(90 .5 35)scale(20.5)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".49\" stop-color=\"#30116e\"/><stop offset=\".91\" stop-color=\"#30116e\" stop-opacity=\"0\"/></radialGradient></defs>"], "neu_msg": ["0 0 48 48", "<path fill=\"url(#ic_fluent_chat_add_48_color__a)\" d=\"M24 4a20 20 0 1 1-9.53 37.59l-8.24 2.34a1.75 1.75 0 0 1-2.16-2.16l2.34-8.24A20 20 0 0 1 24 4m1.25 11.25a1.25 1.25 0 1 0-2.5 0v7.5h-7.5a1.25 1.25 0 1 0 0 2.5h7.5v7.5a1.25 1.25 0 1 0 2.5 0v-7.5h7.5a1.25 1.25 0 1 0 0-2.5h-7.5z\"/><path fill=\"url(#ic_fluent_chat_add_48_color__b)\" d=\"M25.25 15.25a1.25 1.25 0 1 0-2.5 0v7.5h-7.5a1.25 1.25 0 1 0 0 2.5h7.5v7.5a1.25 1.25 0 1 0 2.5 0v-7.5h7.5a1.25 1.25 0 1 0 0-2.5h-7.5z\"/><defs><linearGradient id=\"ic_fluent_chat_add_48_color__a\" x1=\"5.43\" x2=\"40.35\" y1=\"11.5\" y2=\"71.04\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#0fafff\"/><stop offset=\"1\" stop-color=\"#cc23d1\"/></linearGradient><linearGradient id=\"ic_fluent_chat_add_48_color__b\" x1=\"15.75\" x2=\"19.07\" y1=\"14.35\" y2=\"35.79\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#fdfdfd\"/><stop offset=\"1\" stop-color=\"#cceaff\"/></linearGradient></defs>"], "lernen": ["0 0 24 24", "<path fill=\"url(#ic_fluent_book_star_24_color__a)\" d=\"M5 19h15.28s-.28.5-.28 1 .28 1 .28 1H6a1 1 0 0 1-1-1z\"/><path fill=\"url(#ic_fluent_book_star_24_color__b)\" d=\"M4 4.5A2.5 2.5 0 0 1 6.5 2H18a2.5 2.5 0 0 1 2.5 2.5v14.25c0 .41-.34.75-.75.75H5.5a1 1 0 0 0 1 1h13.25a.75.75 0 0 1 0 1.5H6.5A2.5 2.5 0 0 1 4 19.5z\"/><path fill=\"url(#ic_fluent_book_star_24_color__c)\" fill-opacity=\".3\" d=\"M4 4.5A2.5 2.5 0 0 1 6.5 2H18a2.5 2.5 0 0 1 2.5 2.5v14.25c0 .41-.34.75-.75.75H5.5a1 1 0 0 0 1 1h13.25a.75.75 0 0 1 0 1.5H6.5A2.5 2.5 0 0 1 4 19.5z\"/><path fill=\"url(#ic_fluent_book_star_24_color__d)\" fill-opacity=\".3\" d=\"M4 4.5A2.5 2.5 0 0 1 6.5 2H18a2.5 2.5 0 0 1 2.5 2.5v14.25c0 .41-.34.75-.75.75H5.5a1 1 0 0 0 1 1h13.25a.75.75 0 0 1 0 1.5H6.5A2.5 2.5 0 0 1 4 19.5z\"/><path fill=\"url(#ic_fluent_book_star_24_color__e)\" fill-opacity=\".3\" d=\"M4 4.5A2.5 2.5 0 0 1 6.5 2H18a2.5 2.5 0 0 1 2.5 2.5v14.25c0 .41-.34.75-.75.75H5.5a1 1 0 0 0 1 1h13.25a.75.75 0 0 1 0 1.5H6.5A2.5 2.5 0 0 1 4 19.5z\"/><path fill=\"url(#ic_fluent_book_star_24_color__f)\" d=\"m10.54 8.6 1.1-2.22c.25-.5.97-.5 1.22 0l1.1 2.23 2.46.36c.56.08.78.76.37 1.15l-1.78 1.74.42 2.45c.1.55-.48.97-.98.71l-2.2-1.15-2.2 1.15a.68.68 0 0 1-.98-.71l.42-2.45-1.78-1.74a.68.68 0 0 1 .37-1.15z\"/><defs><radialGradient id=\"ic_fluent_book_star_24_color__c\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(4 3.5 -1.30282 1.48894 12 12.5)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#171155\"/><stop offset=\"1\" stop-color=\"#4a43cb\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"ic_fluent_book_star_24_color__d\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(4.4375 -3.75 2.09822 2.4829 14 12)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#171155\"/><stop offset=\"1\" stop-color=\"#4a43cb\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"ic_fluent_book_star_24_color__e\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(139.4 3.6 8.72)scale(4.60977 2.09909)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#171155\"/><stop offset=\"1\" stop-color=\"#4a43cb\" stop-opacity=\"0\"/></radialGradient><linearGradient id=\"ic_fluent_book_star_24_color__a\" x1=\"12.17\" x2=\"12.17\" y1=\"20.4\" y2=\"18\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#9deaff\"/><stop offset=\".72\" stop-color=\"#58aafe\"/></linearGradient><linearGradient id=\"ic_fluent_book_star_24_color__b\" x1=\"9.69\" x2=\"12.68\" y1=\"5.74\" y2=\"27.31\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#20ac9d\"/><stop offset=\"1\" stop-color=\"#2052cb\"/></linearGradient><linearGradient id=\"ic_fluent_book_star_24_color__f\" x1=\"10.89\" x2=\"13.65\" y1=\"7.65\" y2=\"17.29\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#ffe06b\"/><stop offset=\"1\" stop-color=\"#ff835c\"/></linearGradient></defs>"]};
appIcon.n = 0;
function appIcon(k){
  const f = FLUENT[k] || FLUENT.start; const n = ++appIcon.n;
  const body = f[1].replace(/id="([^"]+)"/g,'id="$1_'+n+'"').replace(/url\(#([^)]+)\)/g,'url(#$1_'+n+')').replace(/href="#([^"]+)"/g,'href="#$1_'+n+'"');
  return '<svg class="ai" viewBox="'+f[0]+'" aria-hidden="true">'+body+'</svg>';
}
const logo = (sz=34) => NX_LOGO(sz);

const APPS = [
  {id:'kursmappe', name:'Kursmappe', d:'Stunden, Inhalte, Material'},
  {id:'aufgaben', name:'Aufgaben', d:'Hausaufgaben & Abgaben'},
  {id:'kurse', name:'Kurse', d:'Lernen mit Arbeitsblättern'},
  {id:'kalender', name:'Kalender', d:'Termine & Fristen'},
  {id:'klausuren', name:'Klausuren', d:'Klausuren & Noten'},
  {id:'nachrichten', name:'Nachrichten', d:'Mitteilungen'},
  {id:'dateien', name:'Dateien', d:'Alle Arbeitsblätter'},
  {id:'fortschritt', name:'Fortschritt', d:'Sterne, Punkte, Level'},
  {id:'schueler', name:'Schüler', d:'Gruppen & Zugänge', teacher:true}
];
const appsFor = () => APPS.filter(a => !a.teacher || isTeacher());

function toast(msg){ const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(()=>t.classList.remove('show'),2600); }

/* ---------- Speichern ---------- */
const data = c => S.d[c];
const byId = (c,id) => S.d[c].find(x=>x.id===id);
async function save(c,id,body){ try{ await S.db.collection(c).doc(id).set(body); return true; }catch(e){ return fail(e); } }
async function del(c,id){ try{ await S.db.collection(c).doc(id).delete(); return true; }catch(e){ return fail(e); } }
function fail(e){ toast(e?.code==='invalid_argument' ? 'Dafür fehlt die Berechtigung.' : 'Speichern fehlgeschlagen. Bitte nochmal versuchen.'); return false; }

/* ---------- Benachrichtigungen ---------- */
async function notify(to, text, link, kind='info', extra){ if(!to) return; try{ await S.db.collection('notifs').doc(uid()).set({to, text, link:link||'start', kind, at:Date.now(), ...(extra||{})}); }catch(e){} }
async function notifyMany(ids, text, link, kind){ for(const id of ids) await notify(id, text, link, kind); }
const myKey = () => isTeacher() ? 'teacher' : S.session?.id;
const readAt = () => (byId('notifread', myKey())?.at) || 0;
const myNotifs = () => data('notifs').filter(n=>n.to===myKey()).sort(by('at',-1)).slice(0,80);
const unread = () => myNotifs().filter(n=>n.at>readAt()).length;
const unreadMsgs = () => myNotifs().filter(n=>n.kind==='msg' && n.at>readAt()).length;

/* ---------- Abfragen ---------- */
const students = () => data('students').slice().sort(sortStr);
const groups = () => data('groups').slice().sort(sortStr);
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
const coursesFor = s => { if(!s) return []; const viaHw = new Set((data('homework')||[]).filter(h=>(h.studentIds||[]).includes(s.id)).flatMap(h=>h.courseIds||[])); return data('courses').filter(c => !c.draft && ((c.studentIds||[]).includes(s.id) || viaHw.has(c.id))); };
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
    hwFor(sid).forEach(h=>{ if(!isDone(h.id,sid)){ const n = diffDays(h.due); if(n<=1) out.push({kind:n<0?'bad':'warn', text:(n<0?'Überfällig: ':'Fällig '+rel(h.due)+': ')+short(h.text,50), link:'aufgaben'}); } });
    examsFor(sid).forEach(e=>{ const n = diffDays(e.date); if(n>=0 && n<=7) out.push({kind:n<=2?'bad':'warn', text:examName(e)+' '+rel(e.date), link:'klausuren'}); });
    termineFor(sid).forEach(x=>{ const n = diffDays(x.date); if(n>=0 && n<=1) out.push({kind:'info', text:'Nachhilfe '+rel(x.date)+(x.time?' um '+x.time+' Uhr':''), link:'kalender'}); });
  } else {
    data('exams').forEach(e=>{ const n = diffDays(e.date); const s = byId('students',e.studentId); if(s && n>=0 && n<=7) out.push({kind:n<=2?'bad':'warn', text:s.name+': '+examName(e)+' '+rel(e.date), link:'klausuren'}); });
    data('homework').forEach(h=>{ if(h.due===today()){ const open = h.studentIds.filter(id=>byId('students',id) && !isDone(h.id,id)).length; if(open) out.push({kind:'warn', text:'Heute fällig: '+open+' Hausaufgabe(n) offen', link:'aufgaben'}); } });
    data('termine').forEach(x=>{ const n = diffDays(x.date); if(n>=0 && n<=1) out.push({kind:'info', text:'Nachhilfe '+rel(x.date)+(x.time?' '+x.time:'')+' – '+names(x.studentIds), link:'kalender'}); });
  }
  return out;
}


/* ---------- Mitgelieferte Kurse ---------- */
/* Kursinhalte ohne Emoji anzeigen; Bilder (pic) werden als schlichte Formen gezeichnet */
const EMO_RE = /(?:[\u2600-\u27BF\u2B00-\u2BFF\u2190-\u21FF]|\p{Extended_Pictographic})(?:\uFE0F|\u200D(?:\p{Extended_Pictographic}|[\u2600-\u27BF]))*\uFE0F?/gu;
const EMO_RUN = /(?:(?:[\u2600-\u27BF\u2B00-\u2BFF\u2190-\u21FF]|\p{Extended_Pictographic})(?:\uFE0F|\u200D(?:\p{Extended_Pictographic}|[\u2600-\u27BF]))*\uFE0F?)+/gu;
const noEmo = v => {
  if(typeof v!=='string' || !EMO_RUN.test(v)){ EMO_RUN.lastIndex = 0; return v; } EMO_RUN.lastIndex = 0;
  if(!v.replace(EMO_RUN,'').replace(/[\s.,…+=?]/g,'')) return v; // nur Symbole: ist Inhalt (z. B. Muster)
  return v.replace(EMO_RUN, m => [...m.matchAll(EMO_RE)].length>=2 ? m : '').replace(/[ \t]{2,}/g,' ').replace(/ +([.,!?:…])/g,'$1').trim();
};
function cleanCourse(c){
  const walk = (o, key) => { if(Array.isArray(o)) return o.map(x=>walk(x)); if(o && typeof o==='object'){ const r = {}; for(const k in o) r[k] = k==='pic' ? o[k] : walk(o[k], k); return r; } return (key==='intro' && typeof o==='string') ? o.split('\n').map(noEmo).join('\n') : noEmo(o); };
  return walk(c);
}
const BUILTIN = (window.KLECKS_KURSE || []).map(cleanCourse);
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
}

/* ---------- Start & Daten ---------- */
const ALIAS = {unterricht:'kursmappe', hausaufgaben:'aufgaben', lernen:'kurse', dashboard:'start'};
const fixRoute = r => { if(ALIAS[r]){ history.replaceState(null,'','#'+ALIAS[r]); return ALIAS[r]; } return r; };
async function boot(){
  window.addEventListener('hashchange', () => { S.route = fixRoute(location.hash.slice(1) || 'start'); S.ui.course = S.pendingCourse || null; S.pendingCourse = null; S.ui.q=''; render(); window.scrollTo(0,0); });
  S.route = fixRoute(location.hash.slice(1) || 'start');
  let who = null; try{ who = await KD.whoami(); }catch(e){}
  if(who) await startData(who); else { S.ready = true; render(); }
}
function startData(who){
  return new Promise(resolve => {
    S.isEditor = who.role==='teacher';
    S.ready = false; S.d = Object.fromEntries(COLS.map(c=>[c,[]]));
    const pending = new Set(COLS);
    const done = () => { if(S.ready) return; S.ready = true; clearTimeout(timer); S.session = who.role==='teacher' ? {role:'teacher'} : {role:'student', id:who.uid}; if(who.role==='teacher'){ prune(); setTimeout(seedCourses, 1500); setTimeout(syncGroups, 2500); setTimeout(migrateChats, 3500); } render(); resolve(); };
    const timer = setTimeout(()=>{ S.slow = true; done(); }, 10000);
    $('#app').innerHTML = '<div class="boot">'+logo(64)+'<p>teachIO wird geladen …</p></div>';
    COLS.forEach(c => {
      S.db.collection(c).onSnapshot(snap => { S.d[c] = snap.docs.map(d => ({...d.data(), id:d.id})); if(c==='courses') S.d[c] = S.d[c].map(cleanCourse); if(c==='courses'||c==='settings') mergeBuiltin(); pending.delete(c); if(!pending.size){ S.slow = false; done(); } schedule(); },
        () => { pending.delete(c); if(!pending.size) done(); schedule(); });
    });
  });
}
async function logout(){ S.ui.chat = null; S.chat.draft = {}; S.chat.pend = {}; S.session = null; S.ready = true; S.lastLogin = null; closeM(); S.p = null; renderP(); await KD.signOut(); S.d = Object.fromEntries(COLS.map(c=>[c,[]])); render(); }
async function prune(){ const old = data('notifs').filter(n=>n.at < Date.now()-60*864e5).slice(0,30); for(const n of old){ try{ await S.db.collection('notifs').doc(n.id).delete(); }catch(e){ break; } } }
let rq = 0;
function schedule(){ if(rq) return; rq = requestAnimationFrame(()=>{ rq = 0; if(S.ready) render(); }); }

/* ---------- Login ---------- */
function loginView(){
  const prev = ['kursmappe','aufgaben','kurse','kalender','klausuren','fortschritt'].map(k=>'<div class="app"><div class="tile">'+appIcon(k)+'</div><span>'+esc(APPS.find(a=>a.id===k).name)+'</span></div>').join('');
  return '<div class="login"><div class="login-card"><div class="login-form"><div class="login-brand">'+logo(36)+'teachIO</div>'+
    '<h1>Willkommen zurück</h1><p class="muted">Melde dich mit deinem Benutzernamen und Passwort an.</p>'+
    '<form id="loginForm" class="auth" autocomplete="on">'+
    fld('Benutzername', '<input class="inp" id="lg-user" name="username" autocomplete="username" autocapitalize="off" placeholder="z. B. amira" required>')+
    fld('Passwort', '<div class="pw"><input class="inp" id="lg-pw" name="password" type="password" autocomplete="current-password" required><button type="button" class="btn ghost sm" data-a="pwShow">Zeigen</button></div>')+
    '<div class="auth-err" id="auth-err"></div><button class="btn primary" type="submit" id="lg-btn" style="min-height:48px">Anmelden</button>'+
    '<p class="muted small">Passwort vergessen? Sag deiner Lehrkraft Bescheid.</p></form></div>'+
    '<div class="login-side"><b>Unterricht, Aufgaben und Lernen an einem Ort</b><div class="apps" style="margin:0">'+prev+'</div></div></div></div>';
}
function authErr(t){ const e = $('#auth-err'); if(e){ e.textContent = t; const f = e.closest('form'); f?.classList.remove('shake'); void f?.offsetWidth; f?.classList.add('shake'); } }
S.fails = 0; S.lockUntil = 0;
async function doLogin(){
  const u = normUser($('#lg-user').value), pw = $('#lg-pw').value, btn = $('#lg-btn');
  if(Date.now() < S.lockUntil) return authErr('Zu viele Versuche. Bitte '+Math.ceil((S.lockUntil-Date.now())/1000)+' Sekunden warten.');
  if(!u || !pw) return authErr('Bitte Benutzername und Passwort eingeben.');
  btn.disabled = true; btn.textContent = 'Prüfe …';
  const r = await KD.signIn(u, pw);
  if(r.error){ btn.disabled = false; btn.textContent = 'Anmelden'; S.fails++; if(S.fails>=5){ S.lockUntil = Date.now()+30000; S.fails = 0; } return authErr(r.error); }
  S.fails = 0;
  let role;
  try{ role = await KD.roleOf(r.user.id); }catch(e){ btn.disabled = false; btn.textContent = 'Anmelden'; return authErr('Die Verbindung ist gerade langsam. Bitte tippe nochmal auf „Anmelden“.'); }
  if(!role){ await KD.signOut(); btn.disabled = false; btn.textContent = 'Anmelden'; return authErr('Für diesen Benutzer ist noch keine Rolle eingerichtet. Bitte melde dich bei Omar.'); }
  const who = { uid: r.user.id, role };
  location.hash = 'start'; S.route = 'start';
  await startData(who);
}
document.addEventListener('submit', e => { e.preventDefault(); if(e.target.id==='loginForm') doLogin(); if(e.target.id==='msgForm') A.sendMsg(); });

/* ---------- Rahmen ---------- */
function badges(){
  const b = {};
  if(isTeacher()){
    b.klausuren = data('exams').filter(e=>byId('students',e.studentId) && diffDays(e.date)>=0 && diffDays(e.date)<=7).length;
    b.aufgaben = data('hwstatus').filter(x=>x.note && !x.feedback && byId('homework',x.hwId)).length;
  } else {
    const sid = S.session.id;
    b.aufgaben = hwFor(sid).filter(h=>!isDone(h.id,sid)).length;
    b.klausuren = examsFor(sid).filter(e=>diffDays(e.date)>=0 && diffDays(e.date)<=7).length;
  }
  b.nachrichten = unreadChats();
  return b;
}
function render(){
  syncFaecher();
  const app = $('#app');
  if(!S.ready) return;
  if(!S.session){ if($('#app .lg2,#app .lgs')) return; app.innerHTML = loginView(); $('#lg-user')?.focus(); return; }
  if(S.session.role==='student' && !me()){ logout(); return; }
  if(S.route!=='start' && !appsFor().some(a=>a.id===S.route)) S.route = 'start';
  const b = badges(); const nb = unread(), rem = reminders().length;
  const who = isTeacher() ? {name:set().teacherName||'Lehrkraft', color:'#2f6fed'} : me();
  const cur = APPS.find(a=>a.id===S.route);
  const rail = '<a href="#start" class="'+(S.route==='start'?'on':'')+'">'+appIcon('start')+'Start</a>'+appsFor().map(a=>'<a href="#'+a.id+'" class="'+(S.route===a.id?'on':'')+'">'+appIcon(a.id)+esc(a.name)+(b[a.id]?'<span class="rb">'+b[a.id]+'</span>':'')+'</a>').join('');
  const mnav = '<a href="#start" class="'+(S.route==='start'?'on':'')+'">'+appIcon('start')+'Start</a>'+appsFor().map(a=>'<a href="#'+a.id+'" class="'+(S.route===a.id?'on':'')+'">'+appIcon(a.id)+esc(a.name)+(b[a.id]?' <span class="chip bad" style="padding:0 6px">'+b[a.id]+'</span>':'')+'</a>').join('');
  const activeSearch = document.activeElement?.id==='q';
  S.chat.focus = document.activeElement?.id==='chat-in';
  app.innerHTML =
    '<div class="shell"><nav class="rail" aria-label="Apps"><a class="rail-logo" href="#start" aria-label="Start" style="padding:0;width:auto">'+logo(36)+'</a>'+rail+
      '<div class="rail-foot"><button class="btn flat icon" data-a="settings" aria-label="Einstellungen">'+ic('gear')+'</button><button class="btn flat icon" data-a="logout" aria-label="Abmelden">'+ic('out')+'</button></div></nav>'+
    '<div><header class="topbar"><div class="crumb">'+(cur?appIcon(cur.id)+esc(cur.name):logo(26)+'teachIO')+'</div>'+
      '<div class="search">'+ic('search')+'<input id="q" placeholder="In teachIO suchen" value="'+esc(S.ui.q)+'" autocomplete="off" aria-label="Suchen">'+searchResults()+'</div>'+
      '<div class="tb-right"><button class="btn flat icon" data-a="theme" aria-label="'+(isDark()?'Heller Modus':'Dunkler Modus')+'">'+ic(isDark()?'sun':'moon')+'</button>'+
      '<button class="btn flat icon ib" data-a="notifs" aria-label="Benachrichtigungen">'+ic('bell')+(nb?'<span class="dotn">'+nb+'</span>':(rem?'<span class="dotw"></span>':''))+'</button>'+
      '<button class="btn flat icon" data-a="menu" aria-label="Konto" style="padding:0">'+ava(who,'sm')+'</button></div><nav class="mobile-nav" aria-label="Apps">'+mnav+'</nav></header>'+
      '<main class="main'+(S.route==='nachrichten'?' full':'')+'">'+(S.slow?'<div class="chip warn" style="margin-bottom:12px">Verbindung langsam – Daten evtl. nicht aktuell</div>':'')+view()+'</main></div></div>';
  if(activeSearch){ const q = $('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  afterChatRender();
}
function view(){
  switch(S.route){
    case 'kursmappe': return vKursmappe();
    case 'aufgaben': return vAufgaben();
    case 'kurse': return S.ui.course ? vCourse() : vKurse();
    case 'kalender': return vKalender();
    case 'klausuren': return vKlausuren();
    case 'nachrichten': return vNachrichten();
    case 'dateien': return vDateien();
    case 'fortschritt': return vFortschritt();
    case 'schueler': return vSchueler();
    default: return vStart();
  }
}
const pageHead = (id, title, sub, actions='') => '<div class="page-h">'+appIcon(id)+'<div class="ttl"><h1>'+title+'</h1>'+(sub?'<p>'+sub+'</p>':'')+'</div><span class="sp"></span><div class="row">'+actions+'</div></div>';
const empty = (t,s,extra='') => '<div class="empty"><b>'+esc(t)+'</b>'+esc(s)+extra+'</div>';
const kpi = (v,l) => '<div class="kpi"><b>'+esc(v)+'</b><span>'+esc(l)+'</span></div>';
const gruss = () => { const h = new Date().getHours(); return h<11?'Guten Morgen':h<18?'Guten Tag':'Guten Abend'; };

/* ---------- Suche ---------- */
function searchResults(){
  const q = S.ui.q.trim().toLowerCase(); if(q.length<2) return '';
  const hits = [];
  myCourses().forEach(c=>{ if((c.title+' '+(c.desc||'')+' '+(c.lessons||[]).map(l=>l.title).join(' ')).toLowerCase().includes(q)) hits.push({ic:'kurse', t:c.title, s:'Kurs · '+c.fach, a:'openCourse', id:c.id}); });
  (isTeacher()?data('entries'):entriesFor(S.session.id)).forEach(e=>{ if((e.thema+' '+(e.inhalt||'')).toLowerCase().includes(q)) hits.push({ic:'kursmappe', t:e.thema, s:'Stunde · '+fmt(e.date), href:'kursmappe'}); });
  (isTeacher()?data('homework'):hwFor(S.session.id)).forEach(h=>{ if(h.text.toLowerCase().includes(q)) hits.push({ic:'aufgaben', t:short(h.text,60), s:'Hausaufgabe · bis '+fmt(h.due), href:'aufgaben'}); });
  if(isTeacher()) students().forEach(s=>{ if(s.name.toLowerCase().includes(q)) hits.push({ic:'schueler', t:s.name, s:'Schüler · Klasse '+s.klasse, a:'studDetail', id:s.id}); });
  const body = hits.length ? hits.slice(0,12).map(h=>h.href?'<a class="li" href="#'+h.href+'" data-a="clearQ">'+appIcon(h.ic)+'<div class="grow"><b>'+esc(h.t)+'</b><span class="tiny muted">'+esc(h.s)+'</span></div></a>':'<div class="li" style="cursor:pointer" data-a="'+h.a+'" data-id="'+esc(h.id)+'">'+appIcon(h.ic)+'<div class="grow"><b>'+esc(h.t)+'</b><span class="tiny muted">'+esc(h.s)+'</span></div></div>').join('') : '<div class="muted small" style="padding:10px">Nichts gefunden.</div>';
  return '<div class="sres">'+body+'</div>';
}

/* =====================================================================
   START (Launcher)
   ===================================================================== */
function vStart(){
  const t = isTeacher(); const b = badges();
  const who = t ? (set().teacherName||'') : me().name.split(' ')[0];
  let sub;
  if(t){ const ex = data('exams').filter(e=>byId('students',e.studentId) && diffDays(e.date)>=0 && diffDays(e.date)<=7).length; const nt = data('termine').filter(x=>diffDays(x.date)>=0).sort(by('date'))[0]; sub = (nt?'Nächste Nachhilfe: '+fmt(nt.date)+(nt.time?' um '+nt.time+' Uhr':'')+'. ':'')+(ex?ex+' Klausur'+(ex>1?'en':'')+' in den nächsten 7 Tagen.':''); }
  else { const sid = S.session.id; const o = hwFor(sid).filter(h=>!isDone(h.id,sid)).length; const ex = examsFor(sid).filter(e=>diffDays(e.date)>=0).sort(by('date'))[0]; sub = (o?'Du hast '+o+' offene Hausaufgabe'+(o>1?'n':'')+'. ':'Alle Hausaufgaben erledigt. ')+(ex?'Nächste Klausur '+rel(ex.date)+'.':''); }
  const apps = appsFor().map(a=>'<a class="app" href="#'+a.id+'"><span class="tile">'+appIcon(a.id)+'</span>'+esc(a.name)+(b[a.id]?'<span class="cnt">'+b[a.id]+'</span>':'')+'</a>').join('');
  const paper = (col, wide) => '<span class="paper'+(wide?' wide':'')+'"><span class="bar" style="background:'+col+'"></span><i style="top:24px"></i><i style="top:32px"></i><i style="top:40px;right:22px"></i>'+(wide?'':'<i style="top:48px"></i><i style="top:56px;right:26px"></i>')+'</span>';
  const create = t ? [
      ['newEntry','Stunde eintragen','Kursmappe, Material, HA','#2f6fed'],
      ['newHw','Hausaufgabe','für Gruppe oder einzeln','#16a34a'],
      ['newTermin','Nachhilfe-Termin','auch wöchentlich','#e03131',1],
      ['newExam','Klausur eintragen','mit Themen','#7c3aed'],
      ['newCourse','Kurs erstellen','Arbeitsblätter & Test','#f97316'],
      ['newStud','Schüler anlegen','mit Zugangsdaten','#4f46e5',1]
    ] : [
      ['newExam','Klausur eintragen','damit wir üben können','#7c3aed'],
      ['newMsg','Nachricht schreiben','an '+(set().teacherName||'deine Lehrkraft'),'#2563eb',1],
      ['goKurse','Weiterlernen','Kurse & Arbeitsblätter','#f97316']
    ];
  return '<section class="hello"><h1>'+gruss()+(who?', '+esc(who):'')+'</h1>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</section>'+
    '<div class="apps">'+apps+'</div>'+
    '<div class="sec-h"><h2>Neu erstellen</h2></div><div class="create">'+create.map(c=>'<button class="cr" data-a="'+c[0]+'"><span class="thumb">'+paper(c[3],c[4])+'</span><b>'+esc(c[1])+'</b><span>'+esc(c[2])+'</span></button>').join('')+'</div>'+
    '<div class="sec-h"><div class="tabs"><button class="'+(S.ui.startTab==='anstehend'?'on':'')+'" data-a="startTab" data-t="anstehend">Anstehend</button><button class="'+(S.ui.startTab==='zuletzt'?'on':'')+'" data-a="startTab" data-t="zuletzt">Zuletzt</button>'+(t?'<button class="'+(S.ui.startTab==='gruppen'?'on':'')+'" data-a="startTab" data-t="gruppen">Gruppen</button>':'<button class="'+(S.ui.startTab==='lernen'?'on':'')+'" data-a="startTab" data-t="lernen">Weiterlernen</button>')+'</div></div>'+
    '<div class="card">'+startTabBody()+'</div>';
}
function startTabBody(){
  const t = isTeacher(); const tab = S.ui.startTab;
  if(tab==='gruppen' && t) return groupOverview();
  if(tab==='lernen' && !t) return continueList();
  if(tab==='zuletzt'){
    const ents = (t?data('entries'):entriesFor(S.session.id)).slice().sort(by('date',-1)).slice(0,5);
    const news = myNotifs().slice(0,5);
    return '<div class="grid2"><div><h3 style="margin-bottom:6px">Letzte Stunden</h3>'+(ents.length?'<div class="list">'+ents.map(e=>'<a class="li" href="#kursmappe">'+dbox(e.date, fc(entryFaecher(e)[0]))+'<div class="grow"><b>'+esc(e.thema)+'</b><span class="tiny muted">'+entryFaecher(e).join(', ')+(t?' · '+esc(names(e.studentIds)):'')+'</span></div></a>').join('')+'</div>':empty('Noch keine Stunden','Hier erscheinen die letzten Einträge.'))+'</div>'+
      '<div><h3 style="margin-bottom:6px">Neuigkeiten</h3>'+(news.length?'<div class="list">'+news.map(n=>'<a class="li" href="#'+esc(n.link||'start')+'">'+ic(n.kind==='msg'?'msg':'bell')+'<div class="grow"><b style="font-weight:600">'+esc(n.text)+'</b><span class="tiny muted">'+ago(n.at)+'</span></div></a>').join('')+'</div>':empty('Noch ruhig hier','Neuigkeiten erscheinen automatisch.'))+'</div></div>';
  }
  const ev = events().filter(e=>e.kind!=='stunde' && diffDays(e.date)>=0 && diffDays(e.date)<=21 && !e.done).sort(by('date')).slice(0,8);
  const rem = reminders();
  return (rem.length?'<div class="row" style="margin-bottom:12px">'+rem.slice(0,4).map(r=>'<a href="#'+r.link+'" class="chip '+(r.kind==='bad'?'bad':r.kind==='warn'?'warn':'acc')+'" style="text-decoration:none;padding:5px 11px">'+esc(r.text)+'</a>').join('')+'</div>':'')+
    (ev.length?'<div class="list">'+ev.map(evLi).join('')+'</div>':empty('Nichts geplant in den nächsten 3 Wochen','Termine, Abgaben und Klausuren erscheinen hier.'));
}
function groupOverview(){
  const gs = grouped(); if(!gs.length) return empty('Noch keine Schüler','Lege unter „Schüler“ deine erste Gruppe an.');
  return '<div class="stack">'+gs.map(({g,list})=>'<div><div class="row" style="margin-bottom:6px"><span class="grp-dot" style="background:'+esc(g?.color||'#6b7280')+'"></span><h3>'+esc(g?g.name:'Ohne Gruppe')+'</h3><span class="tiny muted">'+list.length+' Schüler</span></div><div class="list">'+list.map(s=>{
    const h = hwStats(s.id), ex = examsFor(s.id).filter(e=>diffDays(e.date)>=0).sort(by('date'))[0], p = prog(s.id), la = lastActive(s.id);
    return '<div class="li" data-a="studDetail" data-id="'+esc(s.id)+'" style="cursor:pointer">'+ava(s,'sm')+'<div class="grow"><b>'+esc(s.name)+'</b><span class="tiny muted">Klasse '+esc(s.klasse)+' · Level '+level(p.xp).lv+(la?' · aktiv '+ago(la):'')+'</span></div><div class="row" style="gap:6px">'+(h.open?'<span class="chip warn">'+h.open+' offen</span>':'<span class="chip ok">alles erledigt</span>')+(ex?'<span class="chip '+(diffDays(ex.date)<=7?'bad':'')+'">'+ic('exam')+'Klausur '+rel(ex.date)+'</span>':'')+'</div></div>';
  }).join('')+'</div></div>').join('')+'</div>';
}
function continueList(){
  const s = me(), p = prog(s.id);
  const cs = coursesFor(s).map(c=>({c, got:courseStars(c,p), max:(c.lessons||[]).length*3})).filter(x=>x.max && x.got<x.max).sort((a,b)=>b.got-a.got).slice(0,6);
  if(!cs.length) return empty('Alles geschafft!','Neue Kurse erscheinen hier.');
  return '<div class="list">'+cs.map(x=>'<div class="li" data-a="openCourse" data-id="'+esc(x.c.id)+'" style="cursor:pointer"><span class="dbox" style="background:'+fcov(x.c.fach)+'"><b style="font-size:14px">'+esc(fg(x.c.fach))+'</b></span><div class="grow"><b>'+esc(x.c.title)+'</b><div class="bar sun" style="margin-top:6px;max-width:260px"><i style="width:'+(x.got/x.max*100)+'%"></i></div></div><span class="tiny muted nowrap">'+x.got+'/'+x.max+' Sterne</span></div>').join('')+'</div>';
}
const dbox = (date,col) => { const d = parse(date); return '<span class="dbox" style="background:'+col+'"><b>'+d.getDate()+'</b><span>'+WD[d.getDay()]+'</span></span>'; };

/* =====================================================================
   KURSMAPPE (wie „Mein Unterricht“)
   ===================================================================== */
function vKursmappe(){
  const t = isTeacher();
  let list = (t ? data('entries') : entriesFor(S.session.id)).slice();
  const mappen = [];
  if(t){ mappen.push({k:'alle', n:'Alle Stunden', c:'#18181b', g:'∑', cnt:list.length}); grouped().forEach(({g,list:ls})=>{ if(g) mappen.push({k:'g:'+g.id, n:g.name, c:g.color, g:initials(g.name), cnt:data('entries').filter(e=>(e.studentIds||[]).some(id=>ls.some(s=>s.id===id))).length}); else ls.forEach(s=>mappen.push({k:s.id, n:s.name, c:s.color, g:initials(s.name), cnt:entriesFor(s.id).length})); }); }
  else { mappen.push({k:'alle', n:'Alle Fächer', c:'#18181b', g:'∑', cnt:list.length}); FAECHER.forEach(f=>{ const n = list.filter(e=>entryFaecher(e).includes(f)).length; if(n) mappen.push({k:'f:'+f, n:f, c:fc(f), g:fg(f), cnt:n}); }); }
  const k = S.ui.mappe;
  if(k.startsWith('g:')){ const g = k.slice(2); list = list.filter(e=>(e.studentIds||[]).some(id=>byId('students',id)?.groupId===g)); }
  else if(k.startsWith('f:')) list = list.filter(e=>entryFaecher(e).includes(k.slice(2)));
  else if(k!=='alle') list = list.filter(e=>(e.studentIds||[]).includes(k));
  list.sort((a,b)=>(b.date||'').localeCompare(a.date||'') || (b.createdAt||0)-(a.createdAt||0));
  let lastM = '';
  const items = list.map(e=>{ const d = parse(e.date); const m = MON[d.getMonth()]+' '+d.getFullYear(); const head = m!==lastM ? '<div class="tl-month">'+m+'</div>' : ''; lastM = m; return head+entryCard(e); }).join('');
  return pageHead('kursmappe','Kursmappe', t?'Jede Stunde mit Inhalten, Material, Hausaufgabe und Anwesenheit – wie im Schulportal.':'Hier siehst du, was wir in jeder Stunde gemacht haben, mit allen Arbeitsblättern.', t?'<button class="btn primary" data-a="newEntry">'+ic('plus')+'Stunde eintragen</button>':'')+
    '<div class="km"><div class="km-side">'+mappen.map(x=>'<button class="'+(k===x.k?'on':'')+'" data-a="mappe" data-k="'+esc(x.k)+'"><span class="sw" style="background:'+esc(x.c)+'">'+esc(x.g)+'</span><span class="grow" style="flex:1">'+esc(x.n)+'</span><span class="tiny muted">'+x.cnt+'</span></button>').join('')+'</div>'+
    '<div class="tl">'+(items || empty('Noch keine Stunden', t?'Trag nach jeder Stunde ein, was ihr gemacht habt.':'Sobald eine Stunde eingetragen ist, siehst du sie hier.'))+'</div></div>';
}
function entryCard(e){
  const t = isTeacher(), sid = t ? null : S.session.id; const d = parse(e.date);
  const hws = hwIdsOf(e).map(id=>byId('homework',id)).filter(h=>h && (t || h.studentIds.includes(sid)));
  const lines = String(e.inhalt||'').split(/\n+/).map(l=>l.replace(/^[-•*]\s*/,'').trim()).filter(Boolean);
  const hwBox = hws.map(hw=>{ const ids = hw.studentIds.filter(id=>byId('students',id)); const dn = ids.filter(id=>isDone(hw.id,id)).length;
    return '<div class="e-sec ehw"><b>'+ic('task')+(t?(hws.length>1?esc(names(ids))+' · ':'')+'Hausaufgabe bis '+fmt(hw.due)+' · '+dn+'/'+ids.length+' erledigt':'Hausaufgabe bis '+fmt(hw.due)+(isDone(hw.id,sid)?' · erledigt':''))+'</b><span style="white-space:pre-wrap">'+esc(hw.text)+'</span></div>'; }).join('');
  const att = e.attendance || {};
  const attBox = t && Object.keys(att).length ? '<div class="e-sec eatt"><b class="tiny muted">Anwesenheit</b><div class="att-row">'+(e.studentIds||[]).map(id=>{ const s = byId('students',id); if(!s) return ''; const v = att[id]||'da'; const col = v==='da'?'var(--ok)':v==='entschuldigt'?'var(--warn)':'var(--bad)'; return '<span class="att">'+ava(s,'xs')+esc(s.name)+' <i style="background:'+col+'"></i>'+(v==='da'?'anwesend':v)+'</span>'; }).join('')+'</div></div>' : '';
  return '<article class="entry"><div class="e-date"><b>'+d.getDate()+'</b><span>'+WD[d.getDay()]+', '+MON[d.getMonth()].slice(0,3)+'</span></div><div class="e-body">'+
    '<div class="e-top">'+entryFaecher(e).map(fchip).join('')+(t?'<span class="tiny muted">'+esc(names(e.studentIds))+'</span><span class="sp"></span><button class="btn flat sm icon" data-a="editEntry" data-id="'+esc(e.id)+'" aria-label="Bearbeiten">'+ic('edit')+'</button>':'')+'</div>'+
    '<h3>'+esc(e.thema)+'</h3>'+(lines.length?'<div class="e-inhalt">'+lines.map(l=>'<div>'+esc(l)+'</div>').join('')+'</div>':'')+
    filesHtml(e.files)+hwBox+attBox+'</div></article>';
}
const ftype = f => { const n = String(f.name||'').toLowerCase(); if(/\.pdf$/.test(n)||/pdf/.test(f.type||'')) return ['PDF','#e03131']; if(/image|\.png|\.jpe?g|\.heic|\.webp/.test(n+(f.type||''))) return ['BILD','#2f6fed']; if(/\.docx?$/.test(n)) return ['DOC','#2563eb']; return ['DATEI','#6b7280']; };
const filesHtml = fs => (fs&&fs.length) ? '<div class="files">'+fs.map(f=>{ const [t,c] = ftype(f); return '<a class="file" href="#" data-a="openFile" data-p="'+esc(f.path||'')+'"><span class="ft" style="background:'+c+'">'+t+'</span><span>'+esc(f.name)+'</span></a>'; }).join('')+'</div>' : '';

/* =====================================================================
   AUFGABEN
   ===================================================================== */
function vAufgaben(){
  if(!isTeacher()){
    const sid = S.session.id; const all = hwFor(sid);
    let list = all.filter(h=>S.ui.hwTab==='offen' ? !isDone(h.id,sid) : isDone(h.id,sid));
    list.sort(S.ui.hwTab==='offen' ? by('due') : by('due',-1));
    const o = all.filter(h=>!isDone(h.id,sid)).length;
    return pageHead('aufgaben','Aufgaben','Hake ab, was du erledigt hast. Bei Fragen schreib eine Notiz.')+
      '<div class="filters"><div class="seg2"><button class="'+(S.ui.hwTab==='offen'?'on':'')+'" data-a="hwTab" data-t="offen">Offen ('+o+')</button><button class="'+(S.ui.hwTab==='erledigt'?'on':'')+'" data-a="hwTab" data-t="erledigt">Erledigt ('+(all.length-o)+')</button></div></div>'+
      (list.length?list.map(h=>hwCard(h,sid)).join(''):empty(S.ui.hwTab==='offen'?'Keine offenen Hausaufgaben':'Noch nichts erledigt', S.ui.hwTab==='offen'?'Super, du bist auf dem neuesten Stand!':'Erledigte Aufgaben landen hier.'));
  }
  let list = data('homework').filter(h=>matchF(h.studentIds));
  const isOpen = h => h.studentIds.some(id=>byId('students',id) && !isDone(h.id,id));
  list = list.filter(h => S.ui.hwTab==='offen' ? isOpen(h) : !isOpen(h)).sort(S.ui.hwTab==='offen' ? by('due') : by('due',-1));
  return pageHead('aufgaben','Aufgaben','Sieh auf einen Blick, wer fertig ist. Tippe auf einen Namen für Status oder Rückmeldung.','<button class="btn primary" data-a="newHw">'+ic('plus')+'Hausaufgabe</button>')+
    '<div class="filters"><div class="seg2"><button class="'+(S.ui.hwTab==='offen'?'on':'')+'" data-a="hwTab" data-t="offen">Laufend</button><button class="'+(S.ui.hwTab==='erledigt'?'on':'')+'" data-a="hwTab" data-t="erledigt">Abgeschlossen</button></div>'+filterSel()+'</div>'+
    (list.length?list.map(h=>{ const ids = h.studentIds.filter(id=>byId('students',id)); const dn = ids.filter(id=>isDone(h.id,id)).length; const n = diffDays(h.due);
      return '<div class="hw" style="grid-template-columns:minmax(0,1fr) auto"><div><div class="row" style="margin-bottom:6px;gap:6px">'+fchip(h.fach)+'<span class="chip '+(n<0&&dn<ids.length?'bad':n<=1?'warn':'')+'">bis '+rel(h.due)+'</span><span class="chip ok">'+dn+'/'+ids.length+' erledigt</span></div>'+
        '<div class="hw-t">'+esc(h.text)+'</div>'+filesHtml(h.files)+
        '<div class="who-row">'+ids.map(id=>{ const s = byId('students',id), st = stOf(h.id,id); return '<button class="who-st '+(st?.done?'done':'')+'" data-a="hwStudent" data-h="'+esc(h.id)+'" data-s="'+esc(id)+'">'+ava(s,'xs')+esc(s.name)+(st?.done?' ✓':'')+(st?.note?' '+ic('msg'):'')+'</button>'; }).join('')+'</div></div>'+
        '<div class="hw-r"><button class="btn flat icon" data-a="editHw" data-id="'+esc(h.id)+'" aria-label="Bearbeiten">'+ic('edit')+'</button></div></div>'; }).join('')
    :empty(S.ui.hwTab==='offen'?'Keine laufenden Hausaufgaben':'Noch keine abgeschlossenen Hausaufgaben','Neue Hausaufgaben vergibst du hier oder beim Eintragen einer Stunde.'));
}
function hwCard(h,sid){
  const st = stOf(h.id,sid); const done = !!st?.done; const n = diffDays(h.due);
  const due = done ? '<span class="chip ok">erledigt</span>' : '<span class="chip '+(n<0?'bad':n<=1?'warn':'')+'">'+(n<0?'überfällig · ':'')+'bis '+rel(h.due)+'</span>';
  return '<div class="hw '+(done?'done':'')+'"><button class="check '+(done?'on':'')+'" data-a="toggleHw" data-id="'+esc(h.id)+'" aria-label="'+(done?'Als offen markieren':'Als erledigt markieren')+'">'+ic('check')+'</button>'+
    '<div><div class="row" style="margin-bottom:6px;gap:6px">'+fchip(h.fach)+due+'</div><div class="hw-t">'+esc(h.text)+'</div>'+filesHtml(h.files)+(st?.note?'<div class="note">Deine Notiz: '+esc(st.note)+'</div>':'')+(st?.feedback?'<div class="fb"><b>Rückmeldung:</b> '+esc(st.feedback)+'</div>':'')+'</div>'+
    '<div class="hw-r"><button class="btn ghost sm" data-a="hwNote" data-id="'+esc(h.id)+'">'+ic('msg')+'Frage</button></div></div>';
}
function filterSel(){
  if(!students().length) return '';
  return '<select class="inp fsel" data-a="studFilter" aria-label="Filtern"><option value="alle">Alle Schüler</option>'+
    (groups().length?'<optgroup label="Gruppen">'+groups().map(g=>'<option value="g:'+esc(g.id)+'" '+(S.ui.stud==='g:'+g.id?'selected':'')+'>'+esc(g.name)+'</option>').join('')+'</optgroup>':'')+
    '<optgroup label="Schüler">'+students().map(s=>'<option value="'+esc(s.id)+'" '+(S.ui.stud===s.id?'selected':'')+'>'+esc(s.name)+'</option>').join('')+'</optgroup></select>';
}

/* =====================================================================
   KURSE (Deckblätter)
   ===================================================================== */
const pts = q => isGridT(q.type) ? gridBlanks(q).length : q.type==='h100tap' ? (q.ans||[]).length : q.type==='gap' ? gapParts(q.text).filter(x=>x.ans).length : q.type==='tf' ? (q.items||[]).length : q.type==='sort' ? (q.items||[]).length : q.type==='cards' ? 0 : 1;
const lessonMax = l => (l.questions||[]).reduce((a,q)=>a+pts(q),0);
function cover(c, big){
  const p = isTeacher() ? null : prog(S.session.id);
  const max = (c.lessons||[]).length*3, got = p ? courseStars(c,p) : 0;
  return '<div class="cov-art"><span class="pg b"></span><span class="pg"></span><div class="cov-face" style="--cc:'+(c.cover||fcov(c.fach))+'"><small>'+esc(c.fach)+' · '+kl(c.klasse)+'</small><h3>'+esc(c.title)+'</h3><span class="big">'+esc(fg(c.fach))+'</span><div class="cg"><span>'+(c.lessons||[]).length+' Blätter</span>'+(p?'<span>'+got+'/'+max+' ★</span>':(c.draft?'<span>Entwurf</span>':''))+'</div></div></div>';
}
function vKurse(){
  const t = isTeacher();
  let cs = myCourses();
  if(S.ui.fach!=='Alle') cs = cs.filter(c=>c.fach===S.ui.fach);
  if(S.ui.klasse!=='alle') cs = cs.filter(c=>c.klasse===S.ui.klasse || c.klasse==='alle' || (c.klassen||[]).includes(S.ui.klasse));
  cs.sort((a,b)=>(a.order||999)-(b.order||999) || (a.fach||'').localeCompare(b.fach||'') || (a.title||'').localeCompare(b.title||''));
  const p = t ? null : prog(S.session.id);
  const prep = !t ? examsFor(S.session.id).filter(e=>diffDays(e.date)>=0 && diffDays(e.date)<=14).sort(by('date'))[0] : null;
  const fs = ['Alle', ...FAECHER.filter(f=>myCourses().some(c=>c.fach===f))];
  const ks = ['alle', ...[...new Set(myCourses().map(c=>c.klasse).filter(k=>k && k!=='alle'))].sort((a,b)=>a-b)];
  return pageHead('kurse','Kurse', t?'Jeder Kurs ist ein Heft aus Arbeitsblättern: Merkkasten, Übungen vom Leichten zum Schweren und ein Test zum Schluss.':'Wähle einen Kurs und arbeite die Blätter der Reihe nach durch. Für jedes Blatt gibt es bis zu 3 Sterne.', t?'<button class="btn primary" data-a="newCourse">'+ic('plus')+'Kurs erstellen</button>':'<span class="chip acc">'+ic('bolt')+(p.xp||0)+' Punkte · Level '+level(p.xp).lv+'</span>')+
    '<div class="filters"><div class="seg2">'+fs.map(f=>'<button class="'+(S.ui.fach===f?'on':'')+'" data-a="fach" data-f="'+f+'">'+f+'</button>').join('')+'</div><div class="seg2">'+ks.map(k=>'<button class="'+(S.ui.klasse===k?'on':'')+'" data-a="klasse" data-k="'+k+'">'+(k==='alle'?'Alle Klassen':'Klasse '+k)+'</button>').join('')+'</div></div>'+
    (cs.length?'<div class="covers">'+cs.map(c=>{ const max = (c.lessons||[]).length*3, got = p?courseStars(c,p):0;
      return '<button class="cov" data-a="openCourse" data-id="'+esc(c.id)+'">'+cover(c)+'<div class="cov-meta"><b>'+esc(c.title)+'</b><span class="tiny muted">'+esc(short(c.desc||'',70))+'</span>'+(p?'<div class="bar sun"><i style="width:'+(max?got/max*100:0)+'%"></i></div>':'')+'</div></button>'; }).join('')+'</div>'
    :empty('Keine Kurse gefunden', 'Ändere den Filter oder lege einen neuen Kurs an.'));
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
  (t?data('homework'):hwFor(sid)).forEach(h=>ev.push({date:h.due, kind:'hw', color:'var(--ok)', title:'Abgabe: '+short(h.text,40), sub:t?names(h.studentIds):h.fach, done:!t && isDone(h.id,sid), link:'aufgaben'}));
  (t?data('exams').filter(e=>byId('students',e.studentId)):examsFor(sid)).forEach(e=>ev.push({date:e.date, kind:'exam', color:'#7c3aed', title:(t?byId('students',e.studentId).name+': ':'')+examName(e), sub:!realF(e.fach)?String(e.themen||'').split('\n').slice(1).join(' '):(e.themen||''), id:e.id, link:'exam'}));
  (t?data('termine'):termineFor(sid)).forEach(x=>ev.push({date:x.date, kind:'termin', color:'#e03131', title:'Nachhilfe'+(x.time?' '+x.time+' Uhr':''), sub:(t?names(x.studentIds):'')+(x.note?' · '+x.note:''), id:x.id, link:'termin'}));
  (t?data('entries'):entriesFor(sid)).forEach(e=>ev.push({date:e.date, kind:'stunde', color:'#2f6fed', title:'Stunde: '+e.thema, sub:entryFaecher(e).join(', '), link:'kursmappe'}));
  return ev;
}
const evLi = e => '<div class="li" data-a="calEv" data-k="'+e.kind+'" data-id="'+esc(e.id||'')+'" data-l="'+e.link+'" style="cursor:pointer">'+dbox(e.date,e.color)+'<div class="grow"><b>'+esc(e.title)+'</b>'+(e.sub?'<span class="tiny muted">'+esc(short(e.sub,70))+'</span>':'')+'</div>'+(e.done?'<span class="chip ok">erledigt</span>':'<span class="chip">'+rel(e.date)+'</span>')+'</div>';
function vKalender(){
  const t = isTeacher();
  const base = S.ui.calMonth ? parse(S.ui.calMonth) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const y = base.getFullYear(), m = base.getMonth();
  const ev = events(); const map = {}; ev.forEach(e=>(map[e.date] ||= []).push(e));
  const off = (new Date(y,m,1).getDay()+6)%7; const days = new Date(y,m+1,0).getDate();
  const sel = S.ui.calDay || today();
  let cells = ''; for(let i=0;i<off;i++) cells += '<div class="cd out"></div>';
  for(let d=1; d<=days; d++){ const k = y+'-'+pad(m+1)+'-'+pad(d); const es = map[k]||[];
    cells += '<button class="cd '+(k===today()?'today ':'')+(k===sel?'sel':'')+'" data-a="calDay" data-d="'+k+'"><span>'+d+'</span><span class="cdots">'+es.slice(0,3).map(e=>'<i style="background:'+e.color+'"></i>').join('')+'</span></button>'; }
  const dayEv = map[sel]||[];
  const up = ev.filter(e=>e.kind!=='stunde' && diffDays(e.date)>=0 && diffDays(e.date)<=30 && !e.done).sort(by('date'));
  return pageHead('kalender','Kalender', t?'Nachhilfe-Termine, Klausuren und Abgaben deiner Schüler.':'Deine Termine, Klausuren und Abgaben.', (t?'<button class="btn primary" data-a="newTermin">'+ic('plus')+'Termin</button>':'')+'<button class="btn ghost" data-a="newExam">'+ic('exam')+'Klausur</button>')+
    '<div class="grid2"><section class="card"><div class="card-h"><button class="btn flat icon" data-a="calNav" data-n="-1" aria-label="Vorheriger Monat">'+ic('back')+'</button><h2>'+MON[m]+' '+y+'</h2><button class="btn flat icon" data-a="calNav" data-n="1" aria-label="Nächster Monat">'+ic('next')+'</button></div>'+
      '<div class="cal">'+['Mo','Di','Mi','Do','Fr','Sa','So'].map(w=>'<div class="cw">'+w+'</div>').join('')+cells+'</div>'+
      '<div class="legend"><span><i style="background:#e03131"></i>Nachhilfe</span><span><i style="background:#7c3aed"></i>Klausur</span><span><i style="background:var(--ok)"></i>Abgabe</span><span><i style="background:#2f6fed"></i>Stunde</span></div>'+
      '<h3 style="margin:16px 0 6px">'+fmtLong(sel)+'</h3>'+(dayEv.length?'<div class="list">'+dayEv.map(evLi).join('')+'</div>':'<p class="muted small">Nichts eingetragen.</p>')+
    '</section><section class="card"><h2 style="margin-bottom:8px">Die nächsten 30 Tage</h2>'+(up.length?'<div class="list">'+up.map(evLi).join('')+'</div>':empty('Nichts geplant','Hier erscheinen Termine, Klausuren und Abgaben.'))+'</section></div>';
}

/* =====================================================================
   KLAUSUREN & NOTEN
   ===================================================================== */
function vKlausuren(){
  const t = isTeacher();
  const all = (t?data('exams').filter(e=>byId('students',e.studentId)):examsFor(S.session.id)).filter(e=>!t || matchF([e.studentId]));
  const up = all.filter(e=>diffDays(e.date)>=0).sort(by('date'));
  const past = all.filter(e=>diffDays(e.date)<0).sort(by('date',-1));
  const graded = past.filter(e=>e.note);
  const avg = graded.length ? (graded.reduce((a,e)=>a+parseFloat(e.note),0)/graded.length).toFixed(1).replace('.',',') : '–';
  const row = e => { const s = byId('students',e.studentId); const n = diffDays(e.date);
    return '<tr class="cl" data-a="examOpen" data-id="'+esc(e.id)+'"><td class="first">'+(t?'<div class="who-cell">'+ava(s,'xs')+esc(s.name)+'</div>':'<b>'+esc(e.fach)+'</b>')+'</td>'+(t?'<td data-l="Fach">'+esc(e.fach)+'</td>':'')+'<td data-l="Datum" class="nowrap">'+fmt(e.date)+'</td><td data-l="Themen">'+esc(short(e.themen,60)||'–')+'</td><td data-l="'+(n>=0?'Noch':'Note')+'" class="num">'+(n>=0?'<span class="chip '+(n<=2?'bad':n<=7?'warn':'')+'">'+rel(e.date)+'</span>':(e.note?'<b style="font-size:17px">'+esc(e.note)+'</b>':'<span class="chip">Note eintragen</span>'))+'</td></tr>'; };
  const head = '<thead><tr><th>'+(t?'Schüler':'Fach')+'</th>'+(t?'<th>Fach</th>':'')+'<th>Datum</th><th>Themen</th><th class="num"></th></tr></thead>';
  return pageHead('klausuren','Klausuren & Noten', t?'Alle Klausuren deiner Schüler, mit Themen zur Vorbereitung und den Noten danach.':'Trag deine Klausuren ein – dann üben wir gezielt. Nach der Klausur kannst du die Note eintragen.', '<button class="btn primary" data-a="newExam">'+ic('plus')+'Klausur eintragen</button>')+
    '<div class="kpis">'+kpi(up.length,'anstehend')+kpi(up.filter(e=>diffDays(e.date)<=7).length,'in 7 Tagen')+kpi(graded.length,'mit Note')+kpi(avg,'Durchschnitt')+'</div>'+
    (t?'<div class="filters">'+filterSel()+'</div>':'')+
    '<div class="stack"><section class="card"><h2 style="margin-bottom:8px">Anstehend</h2>'+(up.length?'<div class="scroll"><table class="tbl">'+head+'<tbody>'+up.map(row).join('')+'</tbody></table></div>':empty('Keine Klausur eingetragen','Neue Klausuren erscheinen hier.'))+'</section>'+
    '<section class="card"><h2 style="margin-bottom:8px">Vergangen & Noten</h2>'+(past.length?'<div class="scroll"><table class="tbl">'+head+'<tbody>'+past.map(row).join('')+'</tbody></table></div>':empty('Noch keine vergangenen Klausuren','Nach der Klausur kannst du hier die Note eintragen.'))+'</section></div>';
}

/* =====================================================================
   NACHRICHTEN
   ===================================================================== */
/* =====================================================================
   NACHRICHTEN (Chat wie WhatsApp/Teams)
   ===================================================================== */
S.chat = {draft:{}, pend:{}, sending:false, urls:{}, last:null, n:0};
function chatList(){
  const out = (data('chats')||[]).filter(c=>isTeacher() || (c.members||[]).includes(S.session.id)).map(c=>{
    const mem = (c.members||[]).map(id=>byId('students',id)).filter(Boolean);
    const direct = !c.group && (c.members||[]).length===1;
    const name = direct ? (isTeacher() ? (mem[0]?.name||'Schüler') : (set().teacherName||'Lehrkraft')) : (c.name||'Gruppe');
    const color = direct ? (isTeacher() ? (mem[0]?.color||'#6b7280') : '#2f6fed') : (c.color||'#8b5cf6');
    const sub = direct ? (isTeacher() ? 'Klasse '+(mem[0]?.klasse||'') : 'Lehrkraft') : [isTeacher()?'Du':(set().teacherName||'Lehrkraft'), ...(c.membersNames||mem.map(m=>m.name))].join(', ');
    return {id:'c:'+c.id, doc:c, name, color, sub, group:!direct};
  });
  const q = (S.ui.chatQ||'').trim().toLowerCase();
  const res = q ? out.filter(c=>c.name.toLowerCase().includes(q)) : out;
  res.forEach(c=>{ const ms = chatMsgs(c.id); c.lastMsg = ms[ms.length-1]; c.unread = chatUnread(c.id); });
  res.sort((a,b)=>(b.lastMsg?.at||b.doc.createdAt||0)-(a.lastMsg?.at||a.doc.createdAt||0));
  return res;
}
const chatMsgs = id => (data('msgs')||[]).filter(m=>m.chat===id).sort((a,b)=>(a.at||0)-(b.at||0));
const myId = () => isTeacher() ? 'teacher' : S.session.id;
const chatRead = id => (byId('notifread', myKey())?.chats||{})[id] || 0;
const chatUnread = id => chatMsgs(id).filter(m=>m.from!==myId() && (m.at||0)>chatRead(id)).length;
const unreadChats = () => chatList().reduce((a,c)=>a+c.unread,0);
async function markChatRead(id){
  const ms = chatMsgs(id); const last = ms[ms.length-1]; if(!last || (last.at||0)<=chatRead(id)) return;
  const cur = byId('notifread', myKey()) || {};
  try{ await S.db.collection('notifread').doc(myKey()).set({at:cur.at||0, chats:{...(cur.chats||{}), [id]:Math.max(Date.now(), last.at||0)}}); }catch(e){}
}
const timeOf = t => { const d = new Date(t); return pad(d.getHours())+':'+pad(d.getMinutes()); };
const dayLabel = t => { const k = ymd(new Date(t)); const n = diffDays(k); return n===0?'Heute':n===-1?'Gestern':fmtLong(k); };
const preview = m => !m ? 'Noch keine Nachrichten' : (m.text ? short(m.text,48) : (m.files?.length ? 'Anhang: '+(m.files.length>1?m.files.length+' Dateien':m.files[0].name) : ''));
const isImg = f => /^image\//.test(f.type||'') || /\.(png|jpe?g|gif|webp|heic)$/i.test(f.name||'');
function chatAva(c){ return '<span class="ava" style="background:'+esc(c.color)+'">'+(c.group?ic('users'):esc(initials(c.name)))+'</span>'; }
function vNachrichten(){
  const list = chatList(); const cur = S.ui.chat;
  const listHtml = '<div class="c-list"><div class="c-lhead"><b>Chats</b>'+(isTeacher()?'<button class="btn primary sm" data-a="newChat">'+ic('plus')+'Neuer Chat</button>':'')+'</div><div class="c-search">'+ic('search')+'<input id="chat-q" placeholder="Chat suchen" value="'+esc(S.ui.chatQ||'')+'" autocomplete="off"></div>'+
    '<div class="c-item news '+(cur==='news'?'on':'')+'" data-a="openChat" data-id="news"><span class="ava" style="background:#9ca3af">'+ic('bell')+'</span><div class="grow"><b>teachIO-Mitteilungen</b><span class="tiny muted">'+esc(preview(myNotifs()[0]?{text:myNotifs()[0].text}:null))+'</span></div>'+(unread()?'<span class="c-badge">'+unread()+'</span>':'')+'</div>'+
    (list.length ? list.map(c=>'<div class="c-item '+(cur===c.id?'on':'')+'" data-a="openChat" data-id="'+esc(c.id)+'">'+chatAva(c)+'<div class="grow"><div class="c-top"><b>'+esc(c.name)+'</b><span class="tiny muted">'+(c.lastMsg?(diffDays(ymd(new Date(c.lastMsg.at)))===0?timeOf(c.lastMsg.at):fmt(ymd(new Date(c.lastMsg.at)))):'')+'</span></div><span class="tiny muted c-prev">'+esc(c.lastMsg?((c.lastMsg.from===myId()?'Du: ':(c.group&&c.lastMsg.from!==myId()?(c.lastMsg.from==='teacher'?(set().teacherName||'Lehrkraft'):(c.lastMsg.fromName||'')).split(' ')[0]+': ':''))+preview(c.lastMsg)):c.sub)+'</span></div>'+(c.unread?'<span class="c-badge">'+c.unread+'</span>':'')+'</div>').join('') : '<p class="muted small" style="padding:16px">'+(isTeacher()?'Noch keine Chats. Tippe auf „Neuer Chat“ – für ein Kind allein oder eine eigene Gruppe.':'Noch keine Chats.')+'</p>')+'</div>';
  let conv;
  if(cur==='news'){
    const ns = myNotifs(); const ra = readAt();
    conv = '<div class="c-conv"><div class="c-head"><button class="btn flat icon c-back" data-a="closeChat" aria-label="Zurück">'+ic('back')+'</button><span class="ava" style="background:#9ca3af">'+ic('bell')+'</span><div class="grow"><b>teachIO-Mitteilungen</b><span class="tiny muted">Hausaufgaben, Stunden, Erinnerungen</span></div></div><div class="c-msgs">'+
      (ns.length?ns.slice().reverse().map(n=>'<div class="bub them sys'+(n.at>ra?' new':'')+'"><div style="white-space:pre-wrap">'+esc(n.text)+'</div><div class="b-meta">'+(n.link&&n.kind!=='msg'?'<a href="#'+esc(n.link)+'">öffnen</a> · ':'')+dayLabel(n.at)+', '+timeOf(n.at)+'</div></div>').join(''):'<div class="c-empty">Noch keine Neuigkeiten.</div>')+'</div></div>';
  } else if(cur){
    const c = list.find(x=>x.id===cur);
    if(!c){ S.ui.chat = null; return vNachrichten(); }
    const ms = chatMsgs(cur); let lastDay = '', lastFrom = '';
    const body = ms.map(m=>{ const mine = m.from===myId(); const day = dayLabel(m.at||Date.now()); let h = '';
      if(day!==lastDay){ h += '<div class="c-day"><span>'+day+'</span></div>'; lastDay = day; lastFrom = ''; }
      const who = m.from==='teacher' ? (set().teacherName||'Lehrkraft') : (m.fromName || byId('students',m.from)?.name || '');
      const showName = c.group && !mine && lastFrom!==m.from;
      const canDel = isTeacher() || mine;
      const imgs = (m.files||[]).filter(isImg), docs = (m.files||[]).filter(f=>!isImg(f));
      h += '<div class="bub '+(mine?'me':'them')+(lastFrom===m.from?' cont':'')+'">'+(showName?'<div class="b-name" style="color:'+esc(m.from==='teacher'?'#2f6fed':(byId('students',m.from)?.color||'#8b5cf6'))+'">'+esc(who)+'</div>':'')+
        (imgs.length?'<div class="b-imgs">'+imgs.map(f=>'<a href="#" data-a="openFile" data-p="'+esc(f.path)+'"><img class="lazy" data-path="'+esc(f.path)+'" alt="'+esc(f.name)+'"'+(S.chat.urls[f.path]?' src="'+esc(S.chat.urls[f.path].u)+'"':'')+'></a>').join('')+'</div>':'')+
        (docs.length?'<div class="b-files">'+docs.map(f=>{ const [t,col] = ftype(f); return '<a class="file" href="#" data-a="openFile" data-p="'+esc(f.path)+'"><span class="ft" style="background:'+col+'">'+t+'</span><span>'+esc(f.name)+'</span></a>'; }).join('')+'</div>':'')+
        (m.text?'<div class="b-text">'+linkify(esc(m.text))+'</div>':'')+(m.pollId?pollCard(m.pollId):'')+
        '<div class="b-meta">'+timeOf(m.at||Date.now())+(canDel?' <button class="b-del" data-a="delMsg" data-id="'+esc(m.id)+'" aria-label="Nachricht löschen">'+ic('trash')+'</button>':'')+'</div></div>';
      lastFrom = m.from; return h; }).join('');
    const pend = S.chat.pend[cur]||[];
    conv = '<div class="c-conv"><div class="c-head"><button class="btn flat icon c-back" data-a="closeChat" aria-label="Zurück">'+ic('back')+'</button>'+chatAva(c)+'<div class="grow"><b>'+esc(c.name)+'</b><span class="tiny muted">'+esc(c.sub)+'</span></div>'+(isTeacher()?'<button class="btn flat icon" data-a="chatInfo" aria-label="Chat bearbeiten">'+ic('gear')+'</button>':'')+'</div>'+
      '<div class="c-msgs" id="c-msgs">'+(body||'<div class="c-empty">Schreib die erste Nachricht – auch Fotos, PDFs und Arbeitsblätter gehen.</div>')+'</div>'+
      (pend.length||S.chat.sending?'<div class="c-pend">'+pend.map((f,i)=>{ const [t,col] = ftype(f); return '<span class="file"><span class="ft" style="background:'+col+'">'+t+'</span><span>'+esc(f.name)+'</span><button type="button" class="btn flat sm icon" data-a="rmPend" data-i="'+i+'" aria-label="Entfernen">'+ic('x')+'</button></span>'; }).join('')+(S.chat.sending?'<span class="muted small">Lädt hoch …</span>':'')+'</div>':'')+
      '<div class="c-comp"><label class="btn flat icon" aria-label="Datei anhängen" title="Foto, PDF oder Arbeitsblatt anhängen">'+ic('clip')+'<input type="file" data-a="chatUpload" multiple accept="image/*,application/pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt" hidden></label>'+
      '<label class="btn flat icon c-cam" aria-label="Foto aufnehmen" title="Foto aufnehmen"><svg class="i" viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg><input type="file" data-a="chatUpload" accept="image/*" capture="environment" hidden></label>'+
      (isTeacher()?'<button class="btn flat icon c-poll" data-a="chatPoll" aria-label="Abstimmung erstellen" title="Abstimmung erstellen">'+mi('ballot' in MS?'ballot':'bar_chart' in MS?'bar_chart':'poll')+'</button>':'')+'<textarea id="chat-in" rows="1" placeholder="Neue Nachricht eingeben" aria-label="Nachricht">'+esc(S.chat.draft[cur]||'')+'</textarea>'+
      '<button class="btn primary icon c-send" data-a="chatSend" aria-label="Senden" '+(S.chat.sending?'disabled':'')+'>'+ic('send')+'</button></div></div>';
  } else conv = '<div class="c-conv c-none"><div class="c-empty">'+appIcon('nachrichten')+'<b>Wähle einen Chat</b><span>'+(isTeacher()?'Schreib einem Kind allein oder der ganzen Gruppe.':'Schreib deiner Lehrkraft oder deiner Gruppe.')+'</span></div></div>';
  return '<div class="chat '+(cur?'open':'')+'">'+listHtml+conv+'</div>';
}
const linkify = t => t.replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1" target="_blank" rel="noopener">$1</a>');
function afterChatRender(){
  if(S.route!=='nachrichten') return;
  const ch = $('.chat'); if(ch){ ch.style.height = Math.max(320, window.innerHeight - ch.getBoundingClientRect().top - window.scrollY*0)+'px'; }
  const box = $('#c-msgs');
  if(box){ const n = chatMsgs(S.ui.chat).length; if(S.chat.last!==S.ui.chat || n!==S.chat.n || S.chat.stick!==false) box.scrollTop = box.scrollHeight; S.chat.last = S.ui.chat; S.chat.n = n;
    box.onscroll = () => { S.chat.stick = box.scrollHeight - box.scrollTop - box.clientHeight < 60; }; }
  const ta = $('#chat-in'); if(ta){ grow(ta); if(S.chat.focus){ ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } }
  document.querySelectorAll('img.lazy').forEach(async img=>{ const p = img.dataset.path; const c = S.chat.urls[p];
    if(c && c.t > Date.now()-50*60e3){ if(!img.src) img.src = c.u; return; }
    try{ const u = await KD.fileUrl(p); S.chat.urls[p] = {u, t:Date.now()}; img.src = u; img.onload = () => { if(S.chat.stick!==false && box) box.scrollTop = box.scrollHeight; }; }catch(e){} });
  if(S.ui.chat && S.ui.chat!=='news') markChatRead(S.ui.chat);
  if(S.ui.chat==='news' && unread()) A.notifsSeen();
}
const grow = ta => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140)+'px'; };

/* =====================================================================
   DATEIEN
   ===================================================================== */
function vDateien(){
  const t = isTeacher(); const sid = t?null:S.session.id;
  const rows = [];
  (t?data('entries'):entriesFor(sid)).forEach(e=>(e.files||[]).forEach(f=>rows.push({f, i:e.files.indexOf(f), col:'entries', id:e.id, date:e.date, src:'Stunde: '+e.thema, faecher:entryFaecher(e)})));
  (t?data('homework'):hwFor(sid)).forEach(h=>(h.files||[]).forEach(f=>rows.push({f, i:h.files.indexOf(f), col:'homework', id:h.id, date:h.createdAt?ymd(new Date(h.createdAt)):h.due, src:'Hausaufgabe', faecher:[h.fach]})));
  rows.sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const typeF = S.ui.ftype||'alle';
  const shown = rows.filter(r=>typeF==='alle' || ftype(r.f)[0]===typeF);
  return pageHead('dateien','Dateien','Alle Arbeitsblätter, Fotos und PDFs aus der Kursmappe und den Hausaufgaben.')+
    '<div class="filters"><div class="seg2">'+['alle','PDF','BILD'].map(x=>'<button class="'+(typeF===x?'on':'')+'" data-a="ftype" data-t="'+x+'">'+(x==='alle'?'Alle':x==='PDF'?'PDFs':'Bilder')+'</button>').join('')+'</div><span class="muted small">'+shown.length+' Dateien</span></div>'+
    (shown.length?'<section class="card"><div class="list">'+shown.map(r=>{ const [ty,c] = ftype(r.f); return '<a class="li" href="#" data-a="openFile" data-p="'+esc(r.f.path||'')+'"><span class="file" style="padding:0;border:0;background:none"><span class="ft" style="background:'+c+'">'+ty+'</span></span><div class="grow"><b>'+esc(r.f.name)+'</b><span class="tiny muted">'+fmt(r.date)+' · '+esc(short(r.src,60))+'</span></div>'+r.faecher.map(fchip).join(' ')+(isTeacher()?'<button class="btn flat sm icon" data-a="renameFile" data-c="'+r.col+'" data-id="'+esc(r.id)+'" data-i="'+r.i+'" aria-label="Umbenennen">'+ic('edit')+'</button>':'')+'</a>'; }).join('')+'</div></section>'
    :empty('Noch keine Dateien', t?'Hänge Arbeitsblätter an eine Stunde oder Hausaufgabe an.':'Arbeitsblätter erscheinen hier, sobald sie hochgeladen sind.'));
}

/* =====================================================================
   FORTSCHRITT
   ===================================================================== */
function vFortschritt(){
  if(isTeacher()){
    const studs = students();
    return pageHead('fortschritt','Fortschritt','Wie fleißig wird gelernt? Sterne, Punkte und Hausaufgaben pro Kind.')+
      (studs.length?'<section class="card"><div class="scroll"><table class="tbl"><thead><tr><th>Schüler</th><th>Hausaufgaben</th><th class="num">Sterne</th><th class="num">Punkte</th><th class="num">Diese Woche</th><th class="num">Serie</th><th class="num">Zuletzt aktiv</th></tr></thead><tbody>'+
      grouped().flatMap(x=>x.list).map(s=>{ const h = hwStats(s.id), p = prog(s.id), la = lastActive(s.id); const st = coursesFor(s).reduce((a,c)=>a+courseStars(c,p),0);
        return '<tr class="cl" data-a="studDetail" data-id="'+esc(s.id)+'"><td class="first"><div class="who-cell">'+ava(s,'xs')+esc(s.name)+'</div></td><td data-l="Hausaufgaben"><div class="tiny muted">'+h.done+' von '+h.total+' erledigt</div><div class="bar ok" style="max-width:150px"><i style="width:'+(h.total?h.done/h.total*100:0)+'%"></i></div></td><td class="num" data-l="Sterne">'+st+'</td><td class="num" data-l="Punkte">'+(p.xp||0)+'</td><td class="num" data-l="Woche">'+(p.weekKey===weekKey()?p.weekXp||0:0)+'</td><td class="num" data-l="Serie">'+streak(p)+' Tage</td><td class="num muted" data-l="Aktiv">'+(la?ago(la):'–')+'</td></tr>'; }).join('')+'</tbody></table></div></section>':empty('Noch keine Schüler','Lege unter „Schüler“ deine Schüler an.'));
  }
  const s = me(), p = prog(s.id), L = level(p.xp), cs = coursesFor(s);
  const tot = cs.reduce((a,c)=>a+courseStars(c,p),0), max = cs.reduce((a,c)=>a+(c.lessons||[]).length*3,0);
  const R = 44, C = 2*Math.PI*R;
  return pageHead('fortschritt','Mein Fortschritt','Jede richtige Antwort bringt Punkte. Alle 100 Punkte steigst du ein Level auf.')+
    '<div class="grid2"><section class="card" style="display:flex;gap:20px;align-items:center;flex-wrap:wrap"><svg viewBox="0 0 110 110" width="120" height="120" style="transform:rotate(-90deg)"><circle cx="55" cy="55" r="'+R+'" stroke="var(--card2)" stroke-width="12" fill="none"/><circle cx="55" cy="55" r="'+R+'" stroke="#f5b301" stroke-width="12" fill="none" stroke-linecap="round" stroke-dasharray="'+(C*L.pct/100)+' '+C+'" '+(L.pct?'':'opacity="0"')+'/></svg><div><div class="muted small" style="font-weight:700">LEVEL</div><b style="font-size:44px;line-height:1">'+L.lv+'</b><div class="muted small">'+(100-L.pct)+' Punkte bis Level '+(L.lv+1)+'</div></div></section>'+
    '<section class="kpis" style="grid-template-columns:repeat(2,minmax(0,1fr));margin:0">'+kpi(p.xp||0,'Punkte')+kpi(tot+'/'+max,'Sterne')+kpi(streak(p)+' Tage','Lernserie')+kpi(p.weekKey===weekKey()?p.weekXp||0:0,'Punkte diese Woche')+'</section></div>'+
    '<section class="card" style="margin-top:18px"><h2 style="margin-bottom:8px">Meine Kurse</h2>'+(cs.length?'<div class="list">'+cs.map(c=>{ const m = (c.lessons||[]).length*3, g = courseStars(c,p); return '<div class="li" data-a="openCourse" data-id="'+esc(c.id)+'" style="cursor:pointer"><span class="dbox" style="background:'+fcov(c.fach)+'"><b style="font-size:13px">'+esc(fg(c.fach))+'</b></span><div class="grow"><b>'+esc(c.title)+'</b><div class="bar sun" style="margin-top:6px;max-width:300px"><i style="width:'+(m?g/m*100:0)+'%"></i></div></div><span class="tiny muted">'+g+'/'+m+' ★</span></div>'; }).join('')+'</div>':empty('Noch keine Kurse','Kurse erscheinen hier.'))+'</section>';
}

/* =====================================================================
   SCHÜLER
   ===================================================================== */
function vSchueler(){
  const card = s => { const h = hwStats(s.id), p = prog(s.id); const ex = examsFor(s.id).filter(e=>diffDays(e.date)>=0).sort(by('date'))[0];
    return '<article class="stud" data-a="studDetail" data-id="'+esc(s.id)+'"><div class="stud-h">'+ava(s)+'<div><b>'+esc(s.name)+'</b><span class="tiny muted">Klasse '+esc(s.klasse)+' · '+esc(s.username||'kein Zugang')+'</span></div></div>'+
      '<div class="row" style="gap:6px">'+(s.faecher||[]).map(fchip).join('')+'</div>'+
      '<div class="mini"><div><b>'+h.open+'</b><span>offen</span></div><div><b>'+level(p.xp).lv+'</b><span>Level</span></div><div><b>'+(p.xp||0)+'</b><span>Punkte</span></div></div>'+
      (ex?'<span class="chip '+(diffDays(ex.date)<=7?'warn':'')+'">'+ic('exam')+'Klausur '+rel(ex.date)+'</span>':'<span class="tiny muted">Keine Klausur eingetragen</span>')+'</article>'; };
  const gs = grouped();
  return pageHead('schueler','Schüler & Gruppen','Teile deine Schüler in Gruppen ein, z. B. nach Familie. Jeder Schüler hat einen eigenen Zugang.','<button class="btn ghost" data-a="newGroup">'+ic('users')+'Gruppe</button><button class="btn primary" data-a="newStud">'+ic('plus')+'Schüler</button>')+
    (gs.length ? gs.map(({g,list})=>'<section class="grp"><div class="grp-h"><span class="grp-dot" style="background:'+esc(g?.color||'#6b7280')+'"></span><h2>'+esc(g?g.name:'Ohne Gruppe')+'</h2><span class="tiny muted">'+list.length+' Schüler</span><span class="sp"></span>'+(g?'<button class="btn ghost sm" data-a="newStud" data-g="'+esc(g.id)+'">'+ic('plus')+'Schüler</button><button class="btn flat sm icon" data-a="editGroup" data-id="'+esc(g.id)+'" aria-label="Gruppe bearbeiten">'+ic('edit')+'</button>':'')+'</div>'+
      (g?.note?'<p class="muted small" style="margin:-4px 0 12px">'+esc(g.note)+'</p>':'')+
      (list.length?'<div class="studs">'+list.map(card).join('')+'</div>':'<div class="empty">Noch niemand in dieser Gruppe.</div>')+'</section>').join('')
    : empty('Noch keine Schüler','Lege zuerst eine Gruppe an und dann die Schüler darin.'));
}

/* =====================================================================
   DIALOGE
   ===================================================================== */
function openM(type, d={}){ S.m = {type, d}; renderM(); }
function closeM(){ S.m = null; $('#modal').innerHTML = ''; }
function renderM(){
  const m = S.m; if(!m){ $('#modal').innerHTML=''; return; }
  const fn = M[m.type]; if(!fn) return; const r = fn(m.d);
  $('#modal').innerHTML = '<div class="ov" data-a="ovClose"><div class="dlg '+(r.wide?'wide':'')+'" role="dialog" aria-modal="true" aria-label="'+esc(String(r.title).replace(/<[^>]+>/g,'').trim())+'"><div class="dlg-h"><h2>'+r.title+'</h2><button class="btn flat icon" data-a="closeM" aria-label="Schließen">'+ic('x')+'</button></div><div class="dlg-b">'+r.body+'</div>'+(r.foot?'<div class="dlg-f">'+r.foot+'</div>':'')+'</div></div>';
  const f = $('#modal [autofocus]'); if(f && !renderM._noFocus) f.focus();
}
const rerenderM = () => { renderM._noFocus = true; renderM(); renderM._noFocus = false; };
const fld = (label, inner, hint) => '<label class="fld"><span>'+label+'</span>'+inner+(hint?'<small>'+hint+'</small>':'')+'</label>';
const inp = (k, v, attrs='') => '<input class="inp" data-k="'+k+'" value="'+esc(v??'')+'" '+attrs+'>';
const ta = (k, v, attrs='') => '<textarea class="inp" data-k="'+k+'" '+attrs+'>'+esc(v??'')+'</textarea>';
const segF = (k, cur, opts) => '<div class="seg">'+opts.map(o=>'<button type="button" class="'+(cur===o?'on':'')+'" data-a="segSet" data-k="'+k+'" data-v="'+esc(o)+'">'+(FACH[o]?'<span class="dot" style="background:'+fc(o)+'"></span>':'')+esc(o)+'</button>').join('')+'</div>'+(isTeacher()&&opts===FAECHER?'<span class="addf"><input class="inp" id="newFach-'+k+'" placeholder="+ eigenes Fach" autocomplete="off"><button type="button" class="btn ghost sm" data-a="addFach" data-k="'+k+'" data-single="1">Hinzufügen</button></span>':'');
const multiF = (k, sel, opts) => '<div class="seg">'+opts.map(o=>'<button type="button" class="'+(sel.includes(o)?'on':'')+'" data-a="multiToggle" data-k="'+k+'" data-v="'+esc(o)+'"><span class="dot" style="background:'+fc(o)+'"></span>'+esc(o)+'</button>').join('')+'</div>'+(isTeacher()&&opts===FAECHER?'<span class="addf"><input class="inp" id="newFach-'+k+'" placeholder="+ eigenes Fach" autocomplete="off"><button type="button" class="btn ghost sm" data-a="addFach" data-k="'+k+'">Hinzufügen</button></span>':'');
function studPick(k, sel){
  if(!students().length) return '<p class="muted small">Lege zuerst Schüler an.</p>';
  return '<div class="pick">'+grouped().map(({g,list})=>{ const ids = list.map(s=>s.id); const all = ids.length && ids.every(id=>sel.includes(id));
    return '<div><div class="pick-h"><span class="dot" style="background:'+esc(g?.color||'#6b7280')+'"></span>'+esc(g?g.name:'Ohne Gruppe')+(ids.length>1?'<button type="button" class="btn ghost sm" data-a="multiGroup" data-k="'+k+'" data-ids="'+esc(ids.join(','))+'">'+(all?'Keinen':'Ganze Gruppe')+'</button>':'')+'</div>'+
      '<div class="seg" style="margin-top:6px">'+list.map(s=>'<button type="button" class="'+(sel.includes(s.id)?'on':'')+'" data-a="multiToggle" data-k="'+k+'" data-v="'+esc(s.id)+'">'+ava(s,'xs')+esc(s.name)+'</button>').join('')+'</div></div>'; }).join('')+'</div>';
}
function filesEd(d){ if(!isTeacher()) return '';
  return '<div class="files">'+(d.files||[]).map((f,i)=>{ const [t,c] = ftype(f); return '<span class="file"><span class="ft" style="background:'+c+'">'+t+'</span><input class="inp fname" data-k="files.'+i+'.name" value="'+esc(f.name)+'" aria-label="Dateiname" title="Tippen zum Umbenennen">'+ic('edit','i fn-ic')+'<button type="button" class="btn flat sm icon" data-a="rmFile" data-i="'+i+'" aria-label="Entfernen">'+ic('x')+'</button></span>'; }).join('')+
    '<label class="btn ghost sm" style="cursor:pointer">'+ic('clip')+(d.uploading?'Lädt hoch …':'Datei anhängen')+'<input type="file" data-a="upload" accept="application/pdf,image/*,.doc,.docx,.txt" multiple hidden></label></div>'; }

const M = {};
M.rename = d => ({ title:'Datei umbenennen', body: fld('Neuer Name', inp('name', d.name, 'autofocus'), 'So wird die Datei überall angezeigt: in der Kursmappe, bei den Hausaufgaben und unter Dateien.'),
  foot:'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="saveRename">Speichern</button>' });
M.newChat = d => ({ title:'Neuer Chat', body: fld('Mit wem?', studPick('members', d.members), 'Ein Kind = Einzelchat. Mehrere Kinder = Gruppenchat.')+
  ((d.members.length>1)?fld('Name der Gruppe', inp('name', d.name, 'placeholder="z. B. Mathe-Gruppe Samstag" autofocus'))+fld('Farbe', '<div class="swatches">'+COLORS.map(c=>'<button type="button" class="'+(d.color===c?'on':'')+'" style="background:'+c+'" data-a="segSet" data-k="color" data-v="'+c+'" aria-label="Farbe"></button>').join('')+'</div>'):''),
  foot:'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="saveNewChat">'+(d.members.length>1?'Gruppe erstellen':'Chat starten')+'</button>' });
M.chatInfo = d => ({ title: d.group?'Gruppe bearbeiten':'Chat-Einstellungen', body:(d.group?fld('Name', inp('name', d.name))+fld('Farbe', '<div class="swatches">'+COLORS.map(c=>'<button type="button" class="'+(d.color===c?'on':'')+'" style="background:'+c+'" data-a="segSet" data-k="color" data-v="'+c+'" aria-label="Farbe"></button>').join('')+'</div>'):'')+fld('Mitglieder', studPick('members', d.members), 'Wer entfernt wird, sieht den Chat nicht mehr.'),
  foot:'<button class="btn ghost" data-a="delChat">'+ic('trash')+'Chat löschen</button><span class="sp"></span><button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="saveChatInfo">Speichern</button>' });
M.confirm = d => ({ title:esc(d.title), body:'<p>'+esc(d.text)+'</p>', foot:'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn bad" data-a="confirmYes">'+esc(d.yes||'Löschen')+'</button>' });
M.entry = d => ({ title: d.id?'Stunde bearbeiten':'Stunde eintragen', wide:true, body:
  '<div class="two">'+fld('Datum', inp('date', d.date, 'type="date"'))+fld('Fächer (mehrere möglich)', multiF('faecher', d.faecher, FAECHER))+'</div>'+
  fld('Schüler', studPick('studentIds', d.studentIds))+
  fld('Thema der Stunde', inp('thema', d.thema, 'placeholder="z. B. Diktat, Flächeninhalt und Umfang" autofocus'))+
  fld('Was haben wir gemacht?', ta('inhalt', d.inhalt, 'placeholder="Jede Zeile wird ein Punkt, z. B.:\nDiktat „Der Spielplatzbesuch“\nFlächeninhalt Rechteck geübt"'), 'Jede Zeile wird als eigener Punkt angezeigt.')+
  fld('Arbeitsblätter & Dateien', filesEd(d), 'PDF oder Foto – deine Schüler können sie öffnen.')+
  (d.studentIds.length?'<div class="box"><b>Anwesenheit</b><div class="ent-att">'+d.studentIds.map(id=>{ const s = byId('students',id); if(!s) return ''; const v = d.attendance?.[id]||'da'; return '<div class="row">'+ava(s,'xs')+'<span style="flex:1;font-weight:600">'+esc(s.name)+'</span><div class="seg2">'+[['da','anwesend'],['fehlt','fehlt'],['entschuldigt','entschuldigt']].map(([k,l])=>'<button type="button" class="'+(v===k?'on':'')+'" data-a="segSet" data-k="attendance.'+id+'" data-v="'+k+'">'+l+'</button>').join('')+'</div></div>'; }).join('')+'</div></div>':'')+
  '<div class="box"><label class="toggle"><input type="checkbox" data-k="hwOn" '+(d.hwOn?'checked':'')+' data-rerender="1"> Hausaufgabe aufgeben</label>'+
  (d.hwOn?(d.studentIds.length>1?'<label class="toggle"><input type="checkbox" data-k="hwPer" '+(d.hwPer?'checked':'')+' data-rerender="1"> Jeder bekommt eine eigene Aufgabe</label>':'')+
    (d.hwPer&&d.studentIds.length>1 ? d.studentIds.map(id=>{ const s = byId('students',id); return fld(ava(s,'xs')+' '+esc(s?.name), ta('hwTexts.'+id, (d.hwTexts||{})[id], 'placeholder="Aufgabe für '+esc(s?.name)+'"')); }).join('') : fld(d.studentIds.length>1?'Aufgabe (für alle gleich)':'Aufgabe', ta('hwText', d.hwText, 'placeholder="z. B. Buch S. 42 Nr. 3a–c"')))+
    fld('Fällig bis', inp('hwDue', d.hwDue, 'type="date"')):'')+'</div>',
  foot:(d.id?'<button class="btn ghost" data-a="delEntry">'+ic('trash')+'Löschen</button><span class="sp"></span>':'')+'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="saveEntry">Speichern</button>' });
M.hw = d => { const per = d.per && d.studentIds.length>1 && !d.id; return { title: d.id?'Hausaufgabe bearbeiten':'Neue Hausaufgabe', wide:true, body:
  fld('Fach', segF('fach', d.fach, FAECHER))+fld('Für wen?', studPick('studentIds', d.studentIds))+
  (!d.id && d.studentIds.length>1 ? '<label class="toggle"><input type="checkbox" data-k="per" '+(d.per?'checked':'')+' data-rerender="1"> Jeder bekommt eine eigene Aufgabe</label>' : '')+
  (per ? d.studentIds.map(id=>{ const s = byId('students',id); return fld(ava(s,'xs')+' '+esc(s?.name), ta('texts.'+id, (d.texts||{})[id], 'placeholder="Aufgabe für '+esc(s?.name)+'"')); }).join('') : fld(d.studentIds.length>1?'Aufgabe (für alle gleich)':'Aufgabe', ta('text', d.text, 'placeholder="Was soll erledigt werden?"')))+
  fld('Fällig bis', inp('due', d.due, 'type="date"'))+fld('Dateien', filesEd(d)),
  foot:(d.id?'<button class="btn ghost" data-a="delHw">'+ic('trash')+'Löschen</button><span class="sp"></span>':'')+'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="saveHw">Speichern</button>' }; };
M.hwStudent = d => { const h = byId('homework',d.h), s = byId('students',d.s), st = stOf(d.h,d.s)||{};
  return { title:esc(s?.name)+' · Hausaufgabe', body:'<p class="hw-t">'+esc(h?.text)+'</p>'+
  '<div class="row"><span class="chip '+(st.done?'ok':'warn')+'">'+(st.done?'Erledigt '+(st.at?ago(st.at):''):'Noch offen')+'</span><button class="btn ghost sm" data-a="teacherToggle">'+(st.done?'Als offen markieren':'Als erledigt markieren')+'</button></div>'+
  (st.note?'<div class="fb" style="background:var(--card2)"><b>Frage von '+esc(s?.name)+':</b> '+esc(st.note)+'</div>':'')+
  fld('Rückmeldung an '+esc(s?.name), ta('feedback', d.feedback, 'placeholder="z. B. Super gemacht! Bei Nr. 3 nochmal auf die Einheit achten." autofocus')),
  foot:'<button class="btn ghost" data-a="closeM">Schließen</button><button class="btn primary" data-a="saveFeedback">Rückmeldung senden</button>' }; };
M.hwNote = d => ({ title:'Frage an '+esc(set().teacherName||'deine Lehrkraft'), body: fld('Was möchtest du sagen oder fragen?', ta('note', d.note, 'placeholder="z. B. Bei Aufgabe 2 komme ich nicht weiter." autofocus')),
  foot:'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="saveNote">Senden</button>' });
M.stud = d => ({ title: d.id?'Schüler bearbeiten':'Schüler anlegen', body:
  '<div class="two">'+fld('Name', inp('name', d.name, 'placeholder="Vorname (und Nachname)" autofocus'))+fld('Klasse', '<input class="inp" data-k="klasse" list="kl-list" value="'+esc(d.klasse||'')+'" placeholder="z. B. 2"><datalist id="kl-list">'+['1','2','3','4','5','6','7','8','9','10','11','12','13','Vorschule'].map(k=>'<option value="'+k+'">').join('')+'</datalist>', 'Frei eintragen')+'</div>'+
  fld('Gruppe', '<select class="inp" data-k="groupId"><option value="">Ohne Gruppe</option>'+groups().map(g=>'<option value="'+esc(g.id)+'" '+(d.groupId===g.id?'selected':'')+'>'+esc(g.name)+'</option>').join('')+'</select>')+
  fld('Schule (optional)', inp('schule', d.schule, 'placeholder="z. B. Heinrich-von-Bibra-Schule"'))+
  fld('Fächer', multiF('faecher', d.faecher, FAECHER))+
  '<div class="two">'+fld('Eltern (optional)', inp('eltern', d.eltern, 'placeholder="z. B. Familie Jahjah"'))+fld('Kontakt (optional)', inp('kontakt', d.kontakt, 'placeholder="Telefon oder E-Mail"'))+'</div>'+fld('Geburtstag (optional)', '<input class="inp" type="date" data-k="geburtstag" value="'+esc(d.geburtstag||'')+'">')+
  '<div class="box"><b>Zugang</b><div class="two">'+fld('Benutzername', inp('username', d.username, 'autocapitalize="off" placeholder="z. B. lea"'), 'Leer = aus dem Namen')+
  fld(d.id?'Neues Passwort (leer = bleibt)':'Passwort', '<div class="row" style="flex-wrap:nowrap">'+inp('pw', d.pw, 'autocomplete="off"')+'<button type="button" class="btn ghost sm" data-a="genPw">Neu</button></div>', 'Mindestens 6 Zeichen')+'</div></div>'+
  fld('Farbe', '<div class="swatches">'+COLORS.map(c=>'<button type="button" class="'+(d.color===c?'on':'')+'" style="background:'+c+'" data-a="segSet" data-k="color" data-v="'+c+'" aria-label="Farbe"></button>').join('')+'</div>'),
  foot:(d.id?'<button class="btn ghost" data-a="delStud">'+ic('trash')+'Löschen</button><span class="sp"></span>':'')+'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="saveStud">Speichern</button>' });
M.creds = d => ({ title:'Zugangsdaten', body:'<p>Gib diese Daten <b>'+esc(d.name)+'</b> oder den Eltern. Das Passwort wird nur jetzt angezeigt.</p><div class="creds"><div><span>Benutzername</span><b>'+esc(d.username)+'</b></div><div><span>Passwort</span><b>'+esc(d.pw)+'</b></div></div>',
  foot:'<button class="btn ghost" data-a="copyCreds">Kopieren</button><button class="btn primary" data-a="closeM">Fertig</button>' });
M.group = d => ({ title: d.id?'Gruppe bearbeiten':'Neue Gruppe', body:
  fld('Name der Gruppe', inp('name', d.name, 'placeholder="z. B. Familie Schmidt" autofocus'))+fld('Notiz (optional)', inp('note', d.note, 'placeholder="z. B. samstags 16 Uhr"'))+
  fld('Farbe', '<div class="swatches">'+COLORS.map(c=>'<button type="button" class="'+(d.color===c?'on':'')+'" style="background:'+c+'" data-a="segSet" data-k="color" data-v="'+c+'" aria-label="Farbe"></button>').join('')+'</div>')+
  (students().length?fld('Wer gehört dazu?', '<div class="seg">'+students().map(s=>'<button type="button" class="'+(d.members.includes(s.id)?'on':'')+'" data-a="multiToggle" data-k="members" data-v="'+esc(s.id)+'">'+ava(s,'xs')+esc(s.name)+'</button>').join('')+'</div>'):''),
  foot:(d.id?'<button class="btn ghost" data-a="delGroup">'+ic('trash')+'Löschen</button><span class="sp"></span>':'')+'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="saveGroup">Speichern</button>' });
M.studDetail = d => { const s = byId('students',d.id); if(!s) return {title:'Schüler',body:''};
  const p = prog(s.id), h = hwStats(s.id), L = level(p.xp); const ex = examsFor(s.id).sort(by('date',-1)); const cs = coursesFor(s); const openHw = hwFor(s.id).filter(x=>!isDone(x.id,s.id)).sort(by('due'));
  return { title:ava(s,'sm')+' '+esc(s.name), wide:true, body:
    '<div class="kpis" style="margin:0">'+kpi(h.done+'/'+h.total,'Hausaufgaben erledigt')+kpi(L.lv,'Level')+kpi(p.xp||0,'Punkte')+kpi(streak(p),'Tage in Folge')+'</div>'+
    '<div class="row" style="gap:6px"><span class="chip">Klasse '+esc(s.klasse)+'</span>'+(groupOf(s)?'<span class="chip f" style="background:'+esc(groupOf(s).color)+'">'+esc(groupOf(s).name)+'</span>':'')+(s.faecher||[]).map(fchip).join('')+'<span class="chip">'+ic('lock')+esc(s.username||'kein Zugang')+'</span></div>'+
    '<div class="grid2" style="gap:16px"><div><h3 style="margin-bottom:6px">Offene Hausaufgaben</h3>'+(openHw.length?'<div class="list">'+openHw.map(x=>'<div class="li"><span class="dot" style="background:var(--ok)"></span><div class="grow"><b>'+esc(short(x.text,60))+'</b><span class="tiny muted">bis '+rel(x.due)+'</span></div></div>').join('')+'</div>':'<p class="muted small">Alles erledigt.</p>')+
    '<h3 style="margin:16px 0 6px">Klausuren & Noten</h3>'+(ex.length?'<div class="list">'+ex.map(e=>'<div class="li" data-a="examOpen" data-id="'+esc(e.id)+'" style="cursor:pointer">'+dbox(e.date,'#7c3aed')+'<div class="grow"><b>'+esc(examName(e))+'</b><span class="tiny muted">'+esc(short(e.themen,50))+'</span></div>'+(e.note?'<b>'+esc(e.note)+'</b>':'<span class="chip">'+rel(e.date)+'</span>')+'</div>').join('')+'</div>':'<p class="muted small">Keine Klausuren.</p>')+'</div>'+
    '<div><h3 style="margin-bottom:6px">Kurse</h3>'+(cs.length?'<div class="list">'+cs.map(c=>{ const max=(c.lessons||[]).length*3, got=courseStars(c,p); return '<div class="li"><span class="dbox" style="background:'+fcov(c.fach)+'"><b style="font-size:12px">'+esc(fg(c.fach))+'</b></span><div class="grow"><b>'+esc(c.title)+'</b><div class="bar sun" style="margin-top:5px"><i style="width:'+(max?got/max*100:0)+'%"></i></div></div><span class="tiny muted">'+got+'/'+max+'</span></div>'; }).join('')+'</div>':'<p class="muted small">Keine Kurse.</p>')+'</div></div>',
    foot:'<button class="btn ghost" data-a="newHwFor" data-id="'+esc(s.id)+'">'+ic('task')+'Hausaufgabe</button><button class="btn ghost" data-a="newMsgTo" data-id="'+esc(s.id)+'">'+ic('send')+'Nachricht</button><span class="sp"></span><button class="btn primary" data-a="editStud" data-id="'+esc(s.id)+'">'+ic('edit')+'Bearbeiten</button>' }; };
M.exam = d => ({ title: d.id?'Klausur':'Klausur eintragen', body:
  (isTeacher()&&!d.id?fld('Schüler', '<div class="seg">'+students().map(s=>'<button type="button" class="'+(d.studentId===s.id?'on':'')+'" data-a="segSet" data-k="studentId" data-v="'+esc(s.id)+'">'+ava(s,'xs')+esc(s.name)+'</button>').join('')+'</div>'):'')+
  '<div class="two">'+fld('Datum', inp('date', d.date, 'type="date"'))+fld('Fach', segF('fach', d.fach, FAECHER))+'</div>'+
  fld('Themen', ta('themen', d.themen, 'placeholder="z. B. Flächeninhalt und Umfang, Einheiten umwandeln" autofocus'), 'Damit wir gezielt üben können.')+
  (d.id && diffDays(d.date)<=0 ? fld('Note', '<div class="seg">'+['1','2','3','4','5','6'].map(n=>'<button type="button" class="'+(String(d.note)===n?'on':'')+'" data-a="segSet" data-k="note" data-v="'+n+'">'+n+'</button>').join('')+'<button type="button" data-a="segSet" data-k="note" data-v="">–</button></div>')+fld('Kommentar', inp('kommentar', d.kommentar, 'placeholder="z. B. 2-, Geometrie lief super"')):'')+
  (d.id?examLinks(d):''),
  foot:(d.id?'<button class="btn ghost" data-a="delExam">'+ic('trash')+'Löschen</button><span class="sp"></span>':'')+'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="saveExam">Speichern</button>' });
function examLinks(d){ const s = byId('students', d.studentId); if(!s) return '';
  const words = String(d.themen||'').toLowerCase().split(/[^a-zäöüß]+/).filter(w=>w.length>4);
  const cs = coursesFor(s).filter(c=>c.fach===d.fach || words.some(w=>(c.title+' '+(c.desc||'')).toLowerCase().includes(w.slice(0,6))));
  return '<div class="box"><b>Zur Vorbereitung</b>'+(cs.length?'<div class="list">'+cs.slice(0,5).map(c=>'<div class="li" data-a="openCourse" data-id="'+esc(c.id)+'" style="cursor:pointer"><span class="dbox" style="background:'+fcov(c.fach)+'"><b style="font-size:12px">'+esc(fg(c.fach))+'</b></span><div class="grow"><b>'+esc(c.title)+'</b><span class="tiny muted">Kurs öffnen</span></div>'+ic('next')+'</div>').join('')+'</div>':'<p class="muted small">Noch kein passender Kurs.</p>')+'</div>'; }
M.termin = d => ({ title: d.id?'Termin bearbeiten':'Nachhilfe-Termin', body:
  '<div class="two">'+fld('Datum', inp('date', d.date, 'type="date"'))+fld('Uhrzeit', inp('time', d.time, 'type="time"'))+'</div>'+fld('Schüler', studPick('studentIds', d.studentIds))+
  fld('Notiz (optional)', inp('note', d.note, 'placeholder="z. B. Vorbereitung auf die Bio-Klausur"'))+(!d.id?'<label class="toggle"><input type="checkbox" data-k="weekly" '+(d.weekly?'checked':'')+'> Wöchentlich wiederholen (4 Wochen)</label>':''),
  foot:(d.id?'<button class="btn ghost" data-a="delTermin">'+ic('trash')+'Löschen</button><span class="sp"></span>':'')+'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="saveTermin">Speichern</button>' });
M.settings = d => ({ title:'Einstellungen', body:(isTeacher()?fld('Dein Name (sehen die Schüler)', inp('teacherName', d.teacherName, 'autofocus')):'')+
  '<div class="box"><b>Passwort ändern</b><div class="two">'+fld('Neues Passwort', inp('pw', d.pw, 'type="password" autocomplete="new-password"'), 'Mindestens 8 Zeichen')+fld('Wiederholen', inp('pw2', d.pw2, 'type="password" autocomplete="new-password"'))+'</div></div>',
  foot:'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="saveSettings">Speichern</button>' });
M.notifs = () => { const list = myNotifs().slice(0,25), rem = reminders(), ra = S.m.d.readAt;
  return { title:'Benachrichtigungen', body:(rem.length?'<div><h3 style="margin-bottom:6px">Erinnerungen</h3><div class="list">'+rem.map(r=>'<a class="li" href="#'+r.link+'" data-a="closeM"><span class="dot" style="background:'+(r.kind==='bad'?'var(--bad)':r.kind==='warn'?'var(--orange)':'var(--accent)')+'"></span><div class="grow"><b style="font-weight:600">'+esc(r.text)+'</b></div></a>').join('')+'</div></div>':'')+
  '<div><h3 style="margin-bottom:6px">Neuigkeiten</h3>'+(list.length?'<div class="list">'+list.map(n=>'<a class="li" href="#'+esc(n.kind==='msg'?'nachrichten':(n.link||'start'))+'" data-a="closeM" style="'+(n.at>ra?'background:var(--accent-soft)':'')+'">'+ic(n.kind==='msg'?'msg':'bell')+'<div class="grow"><b style="font-weight:600">'+esc(n.text)+'</b><span class="tiny muted">'+ago(n.at)+'</span></div></a>').join('')+'</div>':'<p class="muted small">Noch keine Benachrichtigungen.</p>')+'</div>' }; };
M.menu = () => { const who = isTeacher()?{name:set().teacherName||'Lehrkraft',color:'#2f6fed'}:me(); return { title:'Konto', body:'<div class="row">'+ava(who,'lg')+'<div><b style="font-size:17px">'+esc(who.name)+'</b><div class="muted small">'+(isTeacher()?'Lehrkraft':'Klasse '+esc(who.klasse))+'</div></div></div>',
  foot:'<button class="btn ghost" data-a="settings">'+ic('gear')+'Einstellungen</button><button class="btn primary" data-a="logout">'+ic('out')+'Abmelden</button>' }; };
M.courseProgress = d => { const c = byId('courses',d.id); const studs = students().filter(s=>coursesFor(s).some(x=>x.id===c.id));
  return { title:'Fortschritt: '+esc(c.title), wide:true, body: studs.length ? '<div class="scroll"><table class="tbl"><thead><tr><th>Schüler</th>'+(c.lessons||[]).map((l,i)=>'<th>'+(i+1)+'</th>').join('')+'<th class="num">Summe</th></tr></thead><tbody>'+
    studs.map(s=>{ const p = prog(s.id); return '<tr><td class="first"><div class="who-cell">'+ava(s,'xs')+esc(s.name)+'</div></td>'+(c.lessons||[]).map(l=>'<td data-l="'+esc(l.title)+'">'+stars(p.stars?.[lessonKey(c,l)]||0)+'</td>').join('')+'<td class="num" data-l="Summe">'+courseStars(c,p)+'/'+(c.lessons||[]).length*3+'</td></tr>'; }).join('')+'</tbody></table></div>' : '<p class="muted">Diesem Kurs sind noch keine Schüler zugeordnet.</p>' }; };
M.course = d => {
  if(d.edit!=null){ const l = d.lessons[d.edit]; const base = 'lessons.'+d.edit;
    return { title:'Arbeitsblatt bearbeiten', wide:true, body:
      fld('Titel', inp(base+'.title', l.title, 'placeholder="z. B. Flächeninhalt des Rechtecks" autofocus'))+
      '<label class="toggle"><input type="checkbox" data-k="'+base+'.test" '+(l.test?'checked':'')+'> Dies ist ein Test (Abschluss)</label>'+
      fld('Merkkasten', ta(base+'.intro', l.intro, 'style="min-height:140px" placeholder="# Merke\n• Regel 1\n• Regel 2\n> Beispiel: …"'), 'Zeilen mit # = Überschrift, • = Aufzählung, > = Beispiel, **Wort** = hervorgehoben.')+
      '<h3>Aufgaben ('+l.questions.length+')</h3>'+
      l.questions.map((q,qi)=>{ const qb = base+'.questions.'+qi; const types = [['mc','Auswahl'],['input','Eingabe'],['gap','Lückentext'],['tf','Richtig/Falsch']];
        let inner;
        if(q.type==='input') inner = fld('Richtige Antwort', inp(qb+'.answer', q.answer, 'placeholder="z. B. 24 cm²"'), 'Mehrere richtige Antworten mit | trennen.');
        else if(q.type==='gap') inner = fld('Text mit Lücken', ta(qb+'.text', q.text, 'placeholder="Das [[Schwimmen]] tut gut. Wir [[schwimmen]] bis zur Boje."'), 'Lösungen in [[doppelte eckige Klammern]]. Groß-/Kleinschreibung zählt.');
        else if(q.type==='tf') inner = fld('Aussagen', ta(qb+'.tfText', q.tfText ?? (q.items||[]).map(it=>(it.a?'R: ':'F: ')+it.t).join('\n'), 'placeholder="R: Ein Quadrat hat vier gleich lange Seiten.\nF: Ein Dreieck hat vier Ecken."'), 'Jede Zeile eine Aussage: R: = richtig, F: = falsch.');
        else if(q.type==='mc' || !q.type) inner = '<div class="tiny muted" style="font-weight:700">Antworten – richtige ankreuzen</div>'+[0,1,2,3].map(oi=>'<div class="optrow"><input type="radio" name="r'+qi+'" data-k="'+qb+'.answer" value="'+oi+'" '+(Number(q.answer)===oi?'checked':'')+' aria-label="Antwort '+(oi+1)+' ist richtig">'+inp(qb+'.options.'+oi, (q.options||[])[oi], 'placeholder="Antwort '+(oi+1)+(oi>1?' (optional)':'')+'"')+'</div>').join('');
        else inner = '<p class="muted small">Spezialaufgabe ('+esc(q.type)+') – wird unverändert übernommen.</p>';
        return '<div class="qed"><div class="qed-h"><span>Aufgabe '+(qi+1)+'</span><div class="row"><div class="seg">'+types.map(([k,n])=>'<button type="button" class="'+((q.type||'mc')===k?'on':'')+'" data-a="segSet" data-k="'+qb+'.type" data-v="'+k+'">'+n+'</button>').join('')+'</div><button type="button" class="btn flat sm icon" data-a="rmQ" data-i="'+qi+'" aria-label="Aufgabe löschen">'+ic('trash')+'</button></div></div>'+
          ta(qb+'.q', q.q, 'placeholder="Arbeitsauftrag, z. B. „Berechne den Flächeninhalt.“" style="min-height:56px"')+inner+inp(qb+'.hint', q.hint, 'placeholder="Tipp bei falscher Antwort (optional)"')+'</div>'; }).join('')+
      '<button type="button" class="btn ghost" data-a="addQ">'+ic('plus')+'Aufgabe hinzufügen</button>',
      foot:'<button class="btn primary" data-a="lessonDone">Fertig</button>' };
  }
  return { title: d.id?'Kurs bearbeiten':'Neuer Kurs', wide:true, body:
    fld('Titel', inp('title', d.title, 'placeholder="z. B. Flächeninhalt und Umfang" autofocus'))+fld('Kurzbeschreibung', inp('desc', d.desc, 'placeholder="Worum geht es?"'))+
    '<div class="two">'+fld('Fach', segF('fach', d.fach, FAECHER))+fld('Klasse', segF('klasse', d.klasse, ['2','3','4','5','6','7','8','alle']))+'</div>'+
    fld('Nur für bestimmte Schüler? (optional)', studPick('studentIds', d.studentIds), 'Leer = alle Schüler der gewählten Klasse.')+
    '<label class="toggle"><input type="checkbox" data-k="draft" '+(d.draft?'checked':'')+'> Entwurf (für Schüler noch unsichtbar)</label>'+
    '<div><h3 style="margin-bottom:8px">Arbeitsblätter</h3><div class="stack" style="gap:8px">'+d.lessons.map((l,i)=>'<div class="les"><span class="dbox" style="background:'+(l.test?'var(--teal)':fcov(d.fach))+';width:36px;height:40px"><b style="font-size:14px">'+(l.test?'T':i+1)+'</b></span><span class="grow">'+esc(l.title||'Ohne Titel')+'<br><span class="muted tiny">'+l.questions.length+' Aufgaben</span></span><button type="button" class="btn flat sm icon" data-a="mvL" data-i="'+i+'" data-n="-1" aria-label="Nach oben">↑</button><button type="button" class="btn flat sm icon" data-a="editL" data-i="'+i+'" aria-label="Bearbeiten">'+ic('edit')+'</button><button type="button" class="btn flat sm icon" data-a="rmL" data-i="'+i+'" aria-label="Löschen">'+ic('trash')+'</button></div>').join('')+'</div>'+
    '<button type="button" class="btn ghost" style="margin-top:10px" data-a="addL">'+ic('plus')+'Arbeitsblatt hinzufügen</button></div>',
    foot:(d.id?'<button class="btn ghost" data-a="delCourse">'+ic('trash')+'Löschen</button><span class="sp"></span>':'')+'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="saveCourse">Speichern</button>' };
};

/* ---------- Formular-Bindung ---------- */
function setPath(o, path, v){ const ks = path.split('.'); let t = o; for(let i=0;i<ks.length-1;i++){ const k = ks[i]; if(t[k]==null) t[k] = /^\d+$/.test(ks[i+1]) ? [] : {}; t = t[k]; } t[ks[ks.length-1]] = v; }
function getPath(o, path){ return path.split('.').reduce((t,k)=>t==null?t:t[k], o); }
document.addEventListener('input', e => {
  const el = e.target;
  if(el.id==='q'){ S.ui.q = el.value; render(); return; }
  if(el.id==='chat-q'){ S.ui.chatQ = el.value; render(); const q = $('#chat-q'); q.focus(); q.setSelectionRange(q.value.length,q.value.length); return; }
  if(el.id==='chat-in'){ S.chat.draft[S.ui.chat] = el.value; grow(el); return; }
  if(el.classList.contains('ln') || el.id==='p-in'){ pInput(el); return; }
  const k = el.dataset?.k; if(!k || !S.m) return;
  setPath(S.m.d, k, el.type==='checkbox' ? el.checked : el.type==='radio' ? Number(el.value) : el.value);
  if(el.dataset.rerender) rerenderM();
});
document.addEventListener('change', e => {
  const el = e.target;
  if(el.dataset?.k && S.m && (el.type==='checkbox' || el.type==='radio' || el.tagName==='SELECT')){ setPath(S.m.d, el.dataset.k, el.type==='checkbox'?el.checked:el.type==='radio'?Number(el.value):el.value); if(el.dataset.rerender) rerenderM(); }
  if(el.dataset?.a==='studFilter'){ S.ui.stud = el.value; render(); }
  if(el.dataset?.a==='upload') upload(el.files);
  if(el.dataset?.a==='chatUpload'){ chatUpload([...el.files]); el.value=''; }
});
async function upload(files){
  if(!files?.length) return; S.m.d.uploading = true; rerenderM();
  for(const f of files){ if(f.size > 20*1024*1024){ toast(f.name+' ist größer als 20 MB.'); continue; } try{ (S.m.d.files ||= []).push(await KD.uploadFile(f)); }catch(e){ toast('Upload fehlgeschlagen: '+f.name); } }
  if(S.m){ S.m.d.uploading = false; rerenderM(); }
}

/* =====================================================================
   ARBEITSBLATT-PLAYER
   ===================================================================== */
function shuffle(a){ a = a.slice(); for(let i=a.length-1;i>0;i--){ const j = Math.floor(Math.random()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; } return a; }
function gapParts(text){ const out = []; const re = /\[\[(.+?)\]\]/g; let last = 0, m; const s = String(text||''); while((m = re.exec(s))){ if(m.index>last) out.push({t:s.slice(last,m.index)}); out.push({ans:m[1].split('|')}); last = re.lastIndex; } if(last<s.length) out.push({t:s.slice(last)}); return out; }
const normLoose = s => String(s??'').trim().replace(/\s+/g,' ').replace(/,/g,'.').replace(/[.!?]$/,'').toLowerCase();
const normCase = s => String(s??'').trim().replace(/\s+/g,' ').replace(/,/g,'.').replace(/[.!?]$/,'');
const normNum = s => normLoose(s).replace(/(\d)\s+(?=\d)/g,'$1').replace(/\s*(cm²|m²|mm²|dm²|km²|cm|mm|dm|km|m|kg|g|t|€|ct|min|h|s|°)$/,' $1').trim();
function matchAns(val, alts, cs){
  const v = cs ? normCase(val) : normLoose(val);
  return alts.some(a => { const x = cs ? normCase(a) : normLoose(a); return v===x || normNum(val)===normNum(a) && !cs || (cs && /^[\d.,\s]+[a-zäöü²°€]*$/i.test(a) && normNum(val)===normNum(a)); });
}
function renderMerk(text){
  if(!text) return '';
  const bold = s => esc(s).replace(/\*\*(.+?)\*\*/g,'<em>$1</em>');
  const lines = String(text).split('\n');
  let html = '', para = [];
  const flush = () => { if(para.length){ html += '<p>'+para.map(bold).join('<br>')+'</p>'; para = []; } };
  lines.forEach(l => { const t = l.trim(); if(!t){ flush(); return; }
    if(t.startsWith('# ')){ flush(); html += '<h4>'+bold(t.slice(2))+'</h4>'; }
    else if(/^[•\-*] /.test(t)){ flush(); html += '<div class="bul"><span>'+bold(t.slice(2))+'</span></div>'; }
    else if(t.startsWith('> ')){ flush(); html += '<div class="bsp">'+bold(t.slice(2))+'</div>'; }
    else para.push(t); });
  flush();
  return '<div class="merk">'+(/^#\s/.test(String(text).trim())?'':'<h4>Merke</h4>')+html+'</div>';
}
/* ---------- Grundschul-Aufgaben: Raster, Zahlenmauer, Hundertertafel, Bilder ---------- */
const cellAns = c => typeof c==='string' && c.startsWith('?') ? c.slice(1) : null;
const gridBlanks = q => q.type==='h100' ? (q.blanks||[]).map(String) : q.type==='wall' ? (q.rows||[]).flat().map(cellAns).filter(x=>x!=null) : (q.rows||[]).flat().map(cellAns).filter(x=>x!=null);
const isGridT = t => t==='grid' || t==='wall' || t==='h100';
function cellIn(i, ans, fb, extra=''){
  const p = S.p, a = p.ans, ok = p.res?.g?.[i];
  return '<input class="ln cell '+(fb?(ok?'right':'wrong'):'')+'" data-g="'+i+'" value="'+esc((a.g||{})[i]||'')+'" inputmode="numeric" '+(fb?'disabled':'')+' autocomplete="off" aria-label="Feld '+(i+1)+'" '+extra+'>'+(fb&&!ok?'<span class="fix cfix">'+esc(ans)+'</span>':'');
}
function gridBody(q, fb){
  let gi = 0;
  if(q.type==='wall') return '<div class="wall">'+(q.rows||[]).map(r=>'<div class="wall-row">'+r.map(c=>{ const an = cellAns(c); return '<div class="brick">'+(an!=null?cellIn(gi++, an, fb):esc(c))+'</div>'; }).join('')+'</div>').join('')+'</div>';
  if(q.type==='h100'){ const bl = (q.blanks||[]).map(Number); const marks = q.marks||{}; const hide = new Set((q.hide||[]).map(Number));
    let h = '<div class="h100">'; for(let n=1;n<=100;n++){ const bi = bl.indexOf(n); const mk = marks[n];
      h += '<div class="hc'+(n%10===0?' z':'')+'"'+(mk?' style="--mk:'+esc(mk)+'"':'')+'>'+(bi>=0?cellIn(bi, String(n), fb, mk?'style="background:'+esc(mk)+'33"':''):(hide.has(n)?'':n))+(mk?'<i class="mk"></i>':'')+'</div>'; }
    return h+'</div>'; }
  return '<div class="cgrid'+(q.worm?' worm':'')+'">'+(q.rows||[]).map(r=>'<div class="crow">'+r.map(c=>{ if(c===null) return '<div class="cc none"></div>'; const an = cellAns(c); return '<div class="cc">'+(an!=null?cellIn(gi++, an, fb):esc(c))+'</div>'; }).join('')+'</div>').join('')+'</div>';
}
function tapBody(q, fb){
  const sel = new Set(S.p.ans.tap||[]); const ok = new Set((q.ans||[]).map(Number)); const to = q.to||100;
  let h = '<div class="h100 tap">'; for(let n=q.from||1;n<=to;n++){ const s = sel.has(n); let cls = s?'on':''; if(fb){ cls = ok.has(n)?(s?'right':'miss'):(s?'wrong':''); }
    h += '<button class="hc '+cls+'" data-a="pTap" data-n="'+n+'" '+(fb?'disabled':'')+'>'+n+'</button>'; }
  return h+'</div>';
}
const SHAPE = {'🔺':'<svg viewBox="0 0 40 40"><path d="M20 5 36 34H4z" fill="#e8553e"/></svg>','⚪':'<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="15" fill="#fff" stroke="#1b1b1f" stroke-width="2.5"/></svg>','🟦':'<svg viewBox="0 0 40 40"><rect x="6" y="6" width="28" height="28" fill="#2f6fed"/></svg>','🟥':'<svg viewBox="0 0 40 40"><rect x="6" y="6" width="28" height="28" fill="#e8553e"/></svg>','🟩':'<svg viewBox="0 0 16 40"><rect x="2" y="2" width="12" height="36" rx="2" fill="#16a36a"/><path d="M2 9.2h12M2 16.4h12M2 23.6h12M2 30.8h12" stroke="#fff" stroke-width="1"/></svg>','●':'<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="#e8553e"/></svg>','▮':'<svg viewBox="0 0 16 40"><rect x="2" y="2" width="12" height="36" rx="2" fill="#2f6fed"/></svg>'};
const circ = c => '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="'+c+'"/></svg>', sq = c => '<svg viewBox="0 0 20 20"><rect x="2" y="2" width="16" height="16" fill="'+c+'"/></svg>';
Object.assign(SHAPE, {'🔴':circ('#c3002a'),'🔵':circ('#0b57d0'),'🟢':circ('#00745a'),'🟡':circ('#e0a800'),'🟠':circ('#d4640c'),'🟣':circ('#6a2a9c'),'⚫':circ('#1d2034'),'🟨':sq('#e0a800'),'🟧':sq('#d4640c'),'🟪':sq('#6a2a9c'),'⬛':sq('#1d2034'),
  '⭐':'<svg viewBox="0 0 20 20"><path d="M10 1.8l2.5 5.3 5.8.7-4.3 4 1.1 5.7L10 14.6l-5.1 2.9 1.1-5.7-4.3-4 5.8-.7z" fill="#e0a800"/></svg>',
  '🌙':'<svg viewBox="0 0 20 20"><path d="M13.5 17.5A8 8 0 0 1 8 2.6a6.5 6.5 0 1 0 9.4 11.6 8 8 0 0 1-3.9 3.3z" fill="#454b6b"/></svg>',
  '☀️':circ('#e0a800'),'☀':circ('#e0a800')});
const PAL = ['#c3002a','#0b57d0','#00745a','#d4640c','#6a2a9c','#00698f'];
const FORMS = [c=>circ(c), c=>sq(c), c=>'<svg viewBox="0 0 20 20"><path d="M10 1.5 18.5 10 10 18.5 1.5 10z" fill="'+c+'"/></svg>', c=>'<svg viewBox="0 0 20 20"><path d="M10 2 19 18H1z" fill="'+c+'"/></svg>'];
function emoShape(g){ if(SHAPE[g]) return SHAPE[g]; const k = g.replace(/\uFE0F/g,''); if(SHAPE[k]) return SHAPE[k]; let h = 0; for(const ch of k) h = (h*31 + ch.codePointAt(0)) >>> 0; return FORMS[h%4](PAL[(h>>3)%PAL.length]); }
/* Ersetzt verbliebene Symbol-Emoji im Text (z. B. Muster 🔴🔵🔴) durch schlichte Formen */
function shapeify(root){
  if(!root) return; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const hits = [];
  while(w.nextNode()){ const n = w.currentNode; EMO_RE.lastIndex = 0; if(EMO_RE.test(n.nodeValue) && !n.parentElement.closest('input,textarea,script,style')) hits.push(n); }
  EMO_RE.lastIndex = 0;
  hits.forEach(n => { const span = document.createElement('span'); span.innerHTML = esc(n.nodeValue).replace(EMO_RE, g => '<i class="sh in">'+emoShape(g)+'</i>'); n.replaceWith(span); });
}
function picHtml(pic){
  const seg = typeof Intl!=='undefined' && Intl.Segmenter ? [...new Intl.Segmenter('de',{granularity:'grapheme'}).segment(pic)].map(x=>x.segment) : Array.from(pic);
  const col = {}; let h = '';
  for(const g of seg){
    if(SHAPE[g]){ h += '<i class="sh">'+SHAPE[g]+'</i>'; continue; }
    if(EMO_RE.test(g)){ EMO_RE.lastIndex = 0; h += '<i class="sh dot">'+emoShape(g)+'</i>'; continue; }
    EMO_RE.lastIndex = 0;
    h += g==='\n' ? '<br>' : g===' ' ? '<i class="gap"></i>' : '<b class="pt">'+esc(g)+'</b>';
  }
  return '<div class="pic">'+h+'</div>';
}
function visual(q){
  let h = '';
  if(q.pic) h += picHtml(q.pic);
  if(q.dots){ const {r,c,col} = q.dots; h += '<div class="dots" style="grid-template-columns:repeat('+c+',1fr)">'+Array.from({length:r*c},()=>'<i style="background:'+(col||'#e8553e')+'"></i>').join('')+'</div>'; }
  if(q.coins) h += '<div class="coins">'+q.coins.map(v=>{ const n = Number(v); const note = n>=5; const lbl = n>=1 ? n+' €' : Math.round(n*100)+' ct'; const cls = note?'note':n>=1?'gold2':n>=0.1?'gold':'copper'; return '<span class="coin '+cls+'">'+lbl+'</span>'; }).join('')+'</div>';
  if(q.clock){ const {h:hh, m:mm} = q.clock; const ma = mm*6, ha = (hh%12)*30 + mm*0.5;
    h += '<svg class="clock" viewBox="0 0 120 120"><circle cx="60" cy="60" r="56" fill="#fff" stroke="#1b1b1f" stroke-width="4"/>'+Array.from({length:12},(_,i)=>{ const a = (i+1)*30*Math.PI/180; return '<text x="'+(60+44*Math.sin(a))+'" y="'+(60-44*Math.cos(a)+5)+'" text-anchor="middle" font-size="13" font-weight="700" fill="#1b1b1f">'+(i+1)+'</text>'; }).join('')+
      Array.from({length:60},(_,i)=>{ const a = i*6*Math.PI/180, r1 = i%5?52:49; return '<line x1="'+(60+r1*Math.sin(a))+'" y1="'+(60-r1*Math.cos(a))+'" x2="'+(60+54*Math.sin(a))+'" y2="'+(60-54*Math.cos(a))+'" stroke="#1b1b1f" stroke-width="'+(i%5?1:2)+'"/>'; }).join('')+
      '<line x1="60" y1="60" x2="'+(60+26*Math.sin(ha*Math.PI/180))+'" y2="'+(60-26*Math.cos(ha*Math.PI/180))+'" stroke="#1b1b1f" stroke-width="6" stroke-linecap="round"/><line x1="60" y1="60" x2="'+(60+40*Math.sin(ma*Math.PI/180))+'" y2="'+(60-40*Math.cos(ma*Math.PI/180))+'" stroke="#2f6fed" stroke-width="4" stroke-linecap="round"/><circle cx="60" cy="60" r="4" fill="#1b1b1f"/></svg>'; }
  if(q.nl){ const {from, to, step=1, marks=[], labels} = q.nl; const W = 560, pad = 20, n = (to-from)/step; const x = v => pad + (v-from)/(to-from)*(W-2*pad);
    let s = '<svg class="nl" viewBox="0 0 '+W+' 80"><line x1="'+pad+'" y1="40" x2="'+(W-pad+8)+'" y2="40" stroke="#1b1b1f" stroke-width="2.5"/>';
    for(let i=0;i<=n;i++){ const v = from+i*step; const big = (labels||[]).includes(v) || v%(step*5)===0; s += '<line x1="'+x(v)+'" y1="'+(big?30:34)+'" x2="'+x(v)+'" y2="'+(big?50:46)+'" stroke="#1b1b1f" stroke-width="'+(big?2:1.2)+'"/>'+(((labels||[]).includes(v)) || (!labels && big)?'<text x="'+x(v)+'" y="68" text-anchor="middle" font-size="13" font-weight="700">'+v+'</text>':''); }
    marks.forEach((m,i)=>{ s += '<path d="M'+x(m)+' 26 l-7 -12 h14z" fill="'+['#e8553e','#2f6fed','#16a36a'][i%3]+'"/><text x="'+x(m)+'" y="10" text-anchor="middle" font-size="12" font-weight="800" fill="'+['#e8553e','#2f6fed','#16a36a'][i%3]+'">'+String.fromCharCode(65+i)+'</text>'; });
    h += s+'</svg>'; }
  if(q.bars){ const {labels, values, unit=''} = q.bars; const mx = Math.max(...values, 1);
    h += '<div class="bars">'+labels.map((l,i)=>'<div class="bcol"><span class="bv">'+values[i]+'</span><i style="height:'+(values[i]/mx*120)+'px;background:'+['#2f6fed','#e8553e','#16a36a','#f29e1f','#8b5cf6','#0ea5b7'][i%6]+'"></i><span class="bl">'+esc(l)+'</span></div>').join('')+'</div>'; }
  return h ? '<div class="vis">'+h+'</div>' : '';
}
const PRAISE = ['Super!','Klasse!','Toll gemacht!','Spitze!','Richtig!','Prima!'];
const TRY = ['Fast! Schau dir die Lösung an.','Nicht schlimm – weiter geht’s.','Knapp daneben.'];
const pick = a => a[Math.floor(Math.random()*a.length)];
function confetti(){ const el = document.createElement('div'); el.className = 'confetti'; el.innerHTML = Array.from({length:18},(_,i)=>'<i style="left:'+(5+Math.random()*90)+'%;animation-delay:'+(Math.random()*.25)+'s;background:'+['#f29e1f','#e8553e','#2f6fed','#16a36a','#8b5cf6'][i%5]+'"></i>').join(''); document.body.appendChild(el); setTimeout(()=>el.remove(), 1400); }

function startLesson(ci, li){
  const c = byId('courses',ci); const l = c?.lessons?.[li]; if(!l) return;
  const qs = (l.questions||[]).filter(q=>q.q||q.text||q.items||q.rows).map(q => {
    const x = {...q, type:q.type||'mc'};
    if(x.type==='mc') x.opts = (x.noShuffle ? (q.options||[]).map((t,i)=>({t,i})) : shuffle((q.options||[]).map((t,i)=>({t,i})))).filter(o=>String(o.t??'').trim());
    if(x.type==='tf' && !x.items && x.tfText) x.items = parseTf(x.tfText);
    if(x.type==='sort') x.itemsS = shuffle((x.items||[]).map((it,i)=>({...it, i})));
    if(x.type==='order') x.itemsS = shuffle((x.items||[]).map((t,i)=>({t, i})));
    return x; });
  const max = qs.reduce((a,q)=>a+pts(q),0);
  S.p = {c, l, li, qs, i:0, phase: l.intro ? 'intro' : 'q', ans:{}, got:0, max, wrong:[], res:null};
  renderP();
}
const parseTf = txt => String(txt||'').split('\n').map(s=>s.trim()).filter(Boolean).map(s=>({a:/^r\s*:/i.test(s), t:s.replace(/^[rf]\s*:\s*/i,'')}));
function pInput(el){ const p = S.p; if(!p) return; if(el.id==='p-in') p.ans.v = el.value; else { (p.ans.g ||= {})[el.dataset.g] = el.value; } const b = $('[data-a=pCheck]'); if(b) b.disabled = !canCheck(); }
function canCheck(){ const p = S.p, q = p.qs[p.i], a = p.ans;
  if(q.type==='mc') return a.sel!=null;
  if(q.type==='input') return String(a.v||'').trim()!=='';
  if(q.type==='gap') { const n = gapParts(q.text).filter(x=>x.ans).length; return Object.values(a.g||{}).filter(v=>String(v).trim()).length===n; }
  if(q.type==='tf') return Object.keys(a.tf||{}).length===(q.items||[]).length;
  if(q.type==='sort') return Object.keys(a.so||{}).length===(q.items||[]).length;
  if(q.type==='order') return (a.ord||[]).length===(q.items||[]).length;
  if(isGridT(q.type)) return Object.values(a.g||{}).filter(v=>String(v).trim()).length===gridBlanks(q).length;
  if(q.type==='h100tap') return (a.tap||[]).length>0;
  return true; }
function checkAnswer(){
  const p = S.p, q = p.qs[p.i], a = p.ans; let got = 0, max = pts(q); const res = {};
  if(q.type==='mc'){ got = a.sel===Number(q.answer) ? 1 : 0; }
  else if(q.type==='input'){ got = matchAns(a.v, String(q.answer||'').split('|'), !!q.cs) ? 1 : 0; }
  else if(q.type==='gap'){ let gi = 0; res.g = {}; gapParts(q.text).forEach(x=>{ if(!x.ans) return; const ok = matchAns((a.g||{})[gi], x.ans, q.cs!==false); res.g[gi] = ok; if(ok) got++; gi++; }); }
  else if(q.type==='tf'){ res.tf = {}; (q.items||[]).forEach((it,i)=>{ const ok = a.tf[i]===!!it.a; res.tf[i] = ok; if(ok) got++; }); }
  else if(q.type==='sort'){ res.so = {}; (q.items||[]).forEach((it,i)=>{ const ok = Number(a.so[i])===Number(it.c); res.so[i] = ok; if(ok) got++; }); }
  else if(q.type==='order'){ got = (a.ord||[]).every((v,i)=>v===i) ? 1 : 0; }
  else if(isGridT(q.type)){ res.g = {}; gridBlanks(q).forEach((an,i)=>{ const ok = matchAns((a.g||{})[i], String(an).split('|'), false); res.g[i] = ok; if(ok) got++; }); }
  else if(q.type==='h100tap'){ const ok = new Set((q.ans||[]).map(Number)); const sel = a.tap||[]; const right = sel.filter(n=>ok.has(n)).length, wrong = sel.length-right; got = Math.max(0, right-wrong); }
  p.res = {got, max, ...res}; p.got += got; if(got<max) p.wrong.push(p.i); p.phase = 'fb'; renderP(); if(got===max && p.c.kids) confetti();
}
async function finishLesson(){
  const p = S.p; const pct = p.max ? p.got/p.max : 0;
  const st = pct>=.9?3:pct>=.7?2:pct>=.4?1:0;
  p.phase = 'end'; p.stars = st; p.xp = p.got*5; p.pct = Math.round(pct*100);
  if(!isTeacher()){
    const sid = S.session.id, old = prog(sid), key = lessonKey(p.c,p.l);
    const prev = old.stars?.[key]||0; if(st===3 && prev<3) p.xp += 20;
    const wk = weekKey(), t = today(); const days = [...new Set([...(old.days||[]), t])].sort().slice(-40);
    const body = { avatarSeed:byId('progress',sid)?.avatarSeed, xp:(old.xp||0)+p.xp, stars:{...(old.stars||{}), [key]:Math.max(prev,st)}, best:{...(old.best||{}), [key]:Math.max(old.best?.[key]||0, p.pct)}, plays:(old.plays||0)+1, lastActive:Date.now(), weekKey:wk, weekXp:(old.weekKey===wk?(old.weekXp||0):0)+p.xp, days };
    await save('progress', sid, body);
    if(p.l.test || st===3 && prev<3) notify('teacher', me().name+(p.l.test?' hat den Test „'+p.c.title+'“ mit '+p.pct+'% abgeschlossen':' hat „'+p.l.title+'“ mit 3 Sternen geschafft'), 'fortschritt', 'course');
  }
  renderP();
}
function taskBody(q, fb){
  const p = S.p, a = p.ans, r = p.res || {};
  if(q.type==='mc') return '<div class="opts">'+q.opts.map(o=>{ let cls=''; if(fb){ if(o.i===Number(q.answer)) cls='right'; else if(o.i===a.sel) cls='wrong'; } else if(o.i===a.sel) cls='sel'; return '<button class="opt '+cls+'" data-a="pSel" data-i="'+o.i+'" '+(fb?'disabled':'')+'>'+esc(o.t)+'</button>'; }).join('')+'</div>';
  if(q.type==='input') return '<input class="big-in" id="p-in" value="'+esc(a.v||'')+'" '+(fb?'disabled':'')+' placeholder="Deine Antwort" autocomplete="off" autocapitalize="off" autofocus>';
  if(q.type==='gap'){ let gi = 0; return '<div class="gap-text">'+gapParts(q.text).map(x=>{ if(!x.ans) return esc(x.t); const i = gi++; const ok = r.g?.[i]; const w = Math.max(5, Math.min(18, x.ans[0].length+2));
      return '<input class="ln '+(fb?(ok?'right':'wrong'):'')+'" data-g="'+i+'" value="'+esc((a.g||{})[i]||'')+'" style="width:'+w+'ch" '+(fb?'disabled':'')+' autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Lücke '+(i+1)+'">'+(fb&&!ok?'<span class="fix">'+esc(x.ans[0])+'</span>':''); }).join('')+'</div>'; }
  if(q.type==='tf') return '<div class="tf">'+(q.items||[]).map((it,i)=>'<div class="tf-row '+(fb?(r.tf[i]?'right':'wrong'):'')+'"><span>'+esc(it.t)+'</span><div class="seg2"><button class="'+(a.tf?.[i]===true?'on':'')+'" data-a="pTf" data-i="'+i+'" data-v="1" '+(fb?'disabled':'')+'>richtig</button><button class="'+(a.tf?.[i]===false?'on':'')+'" data-a="pTf" data-i="'+i+'" data-v="0" '+(fb?'disabled':'')+'>falsch</button></div></div>').join('')+'</div>';
  if(q.type==='sort') return '<div class="sort'+((q.cats||[]).length>3?' many':'')+'">'+q.itemsS.map(it=>'<div class="sort-row '+(fb?(r.so[it.i]?'right':'wrong'):'')+'"><b>'+esc(it.t)+(fb&&!r.so[it.i]?' <span class="fix">→ '+esc(q.cats[it.c])+'</span>':'')+'</b><div class="seg2">'+q.cats.map((c,ci)=>'<button class="'+(Number(a.so?.[it.i])===ci && a.so?.[it.i]!=null?'on':'')+'" data-a="pSort" data-i="'+it.i+'" data-v="'+ci+'" '+(fb?'disabled':'')+'>'+esc(c)+'</button>').join('')+'</div></div>').join('')+'</div>';
  if(isGridT(q.type)) return gridBody(q, fb);
  if(q.type==='h100tap') return tapBody(q, fb);
  if(q.type==='order'){ const ord = a.ord||[]; return '<div class="order">'+q.itemsS.map(it=>{ const pos = ord.indexOf(it.i); return '<button class="ord '+(pos>=0?'picked':'')+'" data-a="pOrd" data-i="'+it.i+'" '+(fb?'disabled':'')+'><span class="on" style="'+(pos<0?'background:#d5dbe0':'')+'">'+(pos>=0?pos+1:'')+'</span>'+esc(it.t)+(fb?' <span class="fix">('+(it.i+1)+')</span>':'')+'</button>'; }).join('')+'</div>'+(ord.length&&!fb?'<button class="btn ghost sm" data-a="pOrdReset">Neu ordnen</button>':''); }
  return '';
}
function taskHead(q,i){ const m = String(q.q||'').match(/^Aufgabe (\w+):\s*/); return '<span class="n">'+(m?m[1]:i+1)+'.</span><span class="task-q">'+esc(m?q.q.slice(m[0].length):(q.q||''))+'</span>'; }
function renderP(){
  const p = S.p, el = $('#player'); if(!p){ el.innerHTML = ''; document.body.style.overflow=''; return; }
  const keep = (S.p._same===S.p.i+S.p.phase) ? $('.p-main')?.scrollTop : 0; S.p._same = S.p.i+S.p.phase;
  document.body.style.overflow = 'hidden';
  const total = p.qs.length; const progress = p.phase==='end' ? 100 : p.phase==='intro' ? 0 : (p.i + (p.phase==='fb'?1:0))/Math.max(1,total)*100;
  const isTest = p.l.test;
  const head = '<div class="ws-h"><div><div class="tiny" style="color:var(--accent);font-weight:600">'+esc(p.c.fach)+' · '+esc(p.c.title)+'</div><h2>'+esc(p.l.title)+'</h2></div><div class="brand">'+logo(20)+'NEXUS</div></div>';
  let main = '', foot = '', fcls = '';
  if(p.phase==='intro'){
    main = '<div class="ws">'+head+(p.l.hi?'<p class="ws-hi">'+esc(noEmo(p.l.hi))+'</p>':'')+renderMerk(p.l.intro)+'<p style="font-size:14px;color:#6b7280">'+total+' Aufgaben · '+p.max+' Punkte'+(isTest?' · Test':'')+'</p></div>';
    foot = '<div class="p-fb muted">Lies den Merkkasten in Ruhe durch.</div><button class="btn primary" data-a="pStart" autofocus>Los geht’s '+ic('next')+'</button>';
  } else if(p.phase==='end'){
    const msg = p.stars===3?'Prima!':p.stars===2?'Gut gemacht!':p.stars===1?'Ordentlich!':'Übe weiter!';
    const band = p.pct>=90?0:p.pct>=70?1:2;
    main = '<div class="ws"><div class="p-end"><div class="big-stars">'+[0,1,2].map(i=>star(i<p.stars)).join('')+'</div><h1>'+msg+'</h1><p style="font-size:18px;font-weight:700">'+p.got+' von '+p.max+' Punkten · '+p.pct+'%</p>'+(p.l.noten?'<p style="font-size:22px;font-weight:800;color:#0d5468">Note '+(1+p.l.noten.filter(x=>p.got/p.max*100<x).length)+'</p>':'')+(isTeacher()?'<p class="muted small">Vorschau – wird nicht gespeichert</p>':'<span class="chip acc" style="font-size:14px;padding:5px 12px">'+ic('bolt')+'+'+p.xp+' Punkte</span>')+
      (p.l.noten?'':'<div class="score"><div class="'+(band===0?'on':'')+'">90–100 %<br>Prima</div><div class="'+(band===1?'on':'')+'">70–89 %<br>Gut gemacht</div><div class="'+(band===2?'on':'')+'">unter 70 %<br>Übe weiter</div></div>')+
      (p.wrong.length?'<div class="hint" style="text-align:left;width:100%">Schau dir diese Aufgaben nochmal an:<br>'+p.wrong.map(i=>'• '+(/^Aufgabe /.test(p.qs[i].q||'')?esc(short(p.qs[i].q,80)):'Aufgabe '+(i+1)+': '+esc(short(p.qs[i].q,70)))).join('<br>')+'</div>':'')+'</div></div>';
    foot = '<button class="btn ghost" data-a="pRetry">'+ic('refresh')+'Nochmal</button><span class="sp"></span>'+(p.c.lessons[p.li+1]?'<button class="btn primary" data-a="pNext">Nächstes Blatt '+ic('next')+'</button>':'<button class="btn primary" data-a="pClose">Fertig</button>');
  } else {
    const q = p.qs[p.i], fb = p.phase==='fb';
    main = '<div class="ws">'+head+(p.i===0||fb?'':'')+'<div class="task"><div class="task-n">'+taskHead(q,p.i)+'</div>'+visual(q)+taskBody(q,fb)+'</div>'+(p.l.intro?'<details><summary class="tiny" style="cursor:pointer;color:#3a8aa4;font-weight:700">Merkkasten anzeigen</summary>'+renderMerk(p.l.intro)+'</details>':'')+'</div>';
    if(fb){ const r = p.res; const all = r.got===r.max, none = r.got===0;
      fcls = all?'right':none?'wrong':'part';
      let sol = '';
      if(!all && q.type==='mc') sol = 'Richtig ist: '+esc((q.options||[])[Number(q.answer)]);
      if(!all && q.type==='input') sol = 'Richtig ist: '+esc(String(q.answer).split('|')[0]);
      if(!all && q.type==='order') sol = 'Richtige Reihenfolge: '+(q.items||[]).map((t,i)=>(i+1)+'. '+esc(short(t,30))).join('  ');
      if(!all && q.type==='h100tap') sol = 'Richtig sind: '+(q.ans||[]).join(', ');
      foot = '<div class="p-fb"><b>'+(all?(p.c.kids?pick(PRAISE)+' +'+r.got:'Richtig! +'+r.got):none?(p.c.kids?pick(TRY):'Nicht ganz'):r.got+' von '+r.max+' richtig')+'</b>'+sol+(q.hint&&!all?'<div class="small" style="margin-top:3px">'+esc(q.hint)+'</div>':'')+'</div><button class="btn '+(all?'ok':'primary')+'" data-a="pCont" autofocus>Weiter</button>';
    } else foot = '<div class="p-fb muted">Aufgabe '+(p.i+1)+' von '+total+'</div><button class="btn primary" data-a="pCheck" '+(canCheck()?'':'disabled')+'>Prüfen</button>';
  }
  el.innerHTML = '<div class="play'+(p.c.kids?' kids':'')+'"><div class="p-top"><button class="btn flat icon" data-a="pClose" aria-label="Beenden">'+ic('x')+'</button><div class="bar"><i style="width:'+progress+'%"></i></div><span class="p-pts">'+p.got+' / '+p.max+' P.</span></div><div class="p-main">'+main+'</div><div class="p-foot '+fcls+'"><div class="p-foot-in">'+foot+'</div></div></div>';
  shapeify(el.querySelector('.p-main')); shapeify(el.querySelector('.p-foot'));
  if(keep) $('.p-main').scrollTop = keep;
  const af = el.querySelector('[autofocus]') || el.querySelector('.ln:not([disabled])'); if(af && p.phase!=='intro') af.focus(); else if(af) af.focus();
}
document.addEventListener('keydown', e => {
  if(e.key==='Escape'){ if(S.m) closeM(); else if(S.ui.q){ S.ui.q=''; render(); } return; }
  if(e.key==='Enter' && e.target.id==='chat-in' && !e.shiftKey && !matchMedia('(pointer:coarse)').matches){ e.preventDefault(); A.chatSend(); return; }
  if(!S.p || e.key!=='Enter') return;
  if(e.target.id==='p-in' || e.target.classList?.contains('ln')){ e.preventDefault(); if(S.p.phase==='q' && canCheck()) checkAnswer(); else if(S.p.phase==='fb') pCont(); else if(e.target.classList.contains('ln')){ const n = document.querySelector('.play .ln[data-g="'+(Number(e.target.dataset.g)+1)+'"]'); n?.focus(); } }
});
function pCont(){ const p = S.p; p.i++; p.ans = {}; p.res = null; if(p.i>=p.qs.length) finishLesson(); else { p.phase = 'q'; renderP(); $('.p-main')?.scrollTo(0,0); } }

/* =====================================================================
   AKTIONEN
   ===================================================================== */
const A = {};
A.noop = () => {};
A.pwShow = el => { const i = el.previousElementSibling; i.type = i.type==='password' ? 'text' : 'password'; el.textContent = i.type==='password' ? 'Zeigen' : 'Verbergen'; };
A.logout = () => logout();
A.menu = () => openM('menu');
A.theme = () => { const next = isDark() ? 'light' : 'dark'; document.documentElement.dataset.theme = next; pref('theme', next); render(); };
A.clearQ = () => { S.ui.q = ''; };
A.settings = () => openM('settings', {teacherName:set().teacherName||'', pw:'', pw2:''});
A.saveSettings = async () => { const d = S.m.d;
  if(d.pw){ if(d.pw.length<8) return toast('Das Passwort braucht mindestens 8 Zeichen.'); if(d.pw!==d.pw2) return toast('Die Passwörter stimmen nicht überein.'); try{ await KD.changeOwnPassword(d.pw); }catch(e){ return toast('Passwort konnte nicht geändert werden.'); } }
  if(isTeacher() && !await save('settings','main',{...strip(set()), teacherName:d.teacherName.trim()})) return;
  closeM(); toast(d.pw?'Gespeichert – neues Passwort aktiv':'Gespeichert'); };
A.notifs = async () => { const ra = readAt(); openM('notifs', {readAt:ra}); if(myNotifs().some(n=>n.at>ra)){ try{ await S.db.collection('notifread').doc(myKey()).set({at:Date.now()}); }catch(e){} } };
A.closeM = () => closeM();
A.ovClose = (el, ev) => { if(ev.target===el) closeM(); };
A.startTab = el => { S.ui.startTab = el.dataset.t; render(); };
A.mappe = el => { S.ui.mappe = el.dataset.k; render(); };
A.fach = el => { S.ui.fach = el.dataset.f; if(S.route!=='kurse') location.hash = 'kurse'; else render(); };
A.klasse = el => { S.ui.klasse = el.dataset.k; render(); };
A.hwTab = el => { S.ui.hwTab = el.dataset.t; render(); };
A.ftype = el => { S.ui.ftype = el.dataset.t; render(); };
A.goKurse = () => { location.hash = 'kurse'; };
A.segSet = el => { const k = el.dataset.k; if(k.endsWith('.type') && getPath(S.m.d,k)!==el.dataset.v){ const base = k.replace(/\.type$/,''); setPath(S.m.d, base+'.answer', el.dataset.v==='mc'?0:''); } setPath(S.m.d, k, el.dataset.v); rerenderM(); };
A.addFach = async el => { const k = el.dataset.k; const inpEl = document.getElementById('newFach-'+k); const f = String(inpEl?.value||'').trim(); if(!f) return toast('Bitte einen Fachnamen eingeben.');
  if(!FAECHER.includes(f)){ const cur = set(); if(!await save('settings','main',{...strip(cur), faecher:[...(cur.faecher||[]), f]})) return; FAECHER.push(f); }
  if(el.dataset.single) setPath(S.m.d, k, f); else { const arr = getPath(S.m.d,k)||[]; if(!arr.includes(f)) setPath(S.m.d, k, [...arr, f]); }
  rerenderM(); toast('Fach „'+f+'“ hinzugefügt'); };
A.multiToggle = el => { const k = el.dataset.k, v = el.dataset.v; const arr = getPath(S.m.d,k) || []; setPath(S.m.d, k, arr.includes(v) ? arr.filter(x=>x!==v) : [...arr, v]); rerenderM(); };
A.multiGroup = el => { const k = el.dataset.k; const ids = el.dataset.ids.split(','); const arr = getPath(S.m.d,k)||[]; const all = ids.every(id=>arr.includes(id)); setPath(S.m.d, k, all ? arr.filter(x=>!ids.includes(x)) : [...new Set([...arr, ...ids])]); rerenderM(); };
A.renameFile = (el, ev) => { ev.stopPropagation(); const doc = byId(el.dataset.c, el.dataset.id); const f = doc?.files?.[Number(el.dataset.i)]; if(f) openM('rename', {c:el.dataset.c, id:el.dataset.id, i:Number(el.dataset.i), name:f.name}); };
A.saveRename = async () => { const d = S.m.d; const name = String(d.name||'').trim(); if(!name) return toast('Bitte einen Namen eingeben.');
  const doc = byId(d.c, d.id); if(!doc) return closeM(); const path = doc.files?.[d.i]?.path;
  if(await syncNames({[path]:name})){ closeM(); toast('Umbenannt – überall aktualisiert'); } };
/* Gleicher Dateiname überall: Kursmappe, Hausaufgaben, Nachrichten */
async function syncNames(map){
  const paths = Object.keys(map).filter(Boolean); if(!paths.length) return true;
  for(const c of ['entries','homework','msgs']){
    for(const doc of (data(c)||[])){
      if(!(doc.files||[]).some(f=>paths.includes(f.path) && f.name!==map[f.path])) continue;
      const files = doc.files.map(f=>paths.includes(f.path) ? {...f, name:map[f.path]} : f);
      if(!await save(c, doc.id, {...strip(doc), files})) return false;
    }
  }
  return true;
}
A.rmFile = el => { S.m.d.files.splice(Number(el.dataset.i),1); rerenderM(); };
A.confirmYes = async () => { const fn = S.m.d.onYes; closeM(); if(fn) await fn(); };
function ask(title, text, onYes, yes){ openM('confirm', {title, text, onYes, yes}); }
A.openFile = async el => { const p = el.dataset.p; if(!p) return; const w = window.open('', '_blank'); try{ const url = await KD.fileUrl(p); if(w) w.location = url; else location.href = url; }catch(e){ if(w) w.close(); toast('Datei konnte nicht geöffnet werden.'); } };
const preIds = el => el?.dataset?.ids ? el.dataset.ids.split(',').filter(Boolean) : (students().length===1?[students()[0].id]:[]);

/* Stunden */
A.newEntry = el => openM('entry', {date:today(), faecher:[], studentIds:preIds(el), thema:'', inhalt:'', files:[], attendance:{}, hwOn:false, hwPer:false, hwText:'', hwTexts:{}, hwDue:addDays(today(),7), oldHw:[]});
A.editEntry = el => { const e = byId('entries', el.dataset.id); const hws = hwIdsOf(e).map(id=>byId('homework',id)).filter(Boolean);
  const per = hws.length>1 || (hws.length===1 && hws[0].studentIds.length===1 && (e.studentIds||[]).length>1);
  const texts = {}; if(per) hws.forEach(h=>texts[h.studentIds[0]] = h.text);
  openM('entry', {id:e.id, date:e.date, faecher:[...entryFaecher(e)], studentIds:[...(e.studentIds||[])], thema:e.thema, inhalt:e.inhalt||'', files:[...(e.files||[])], attendance:{...(e.attendance||{})}, hwOn:!!hws.length, hwPer:per, hwText:per?'':(hws[0]?.text||''), hwTexts:texts, hwDue:hws[0]?.due||addDays(e.date,7), hwAbgabe:!!hws[0]?.abgabe, oldHw:hws.map(h=>h.id), createdAt:e.createdAt}); };
A.saveEntry = async () => {
  const d = S.m.d;
  if(!d.thema.trim()) return toast('Bitte ein Thema eintragen.');
  if(!d.studentIds.length) return toast('Bitte mindestens einen Schüler auswählen.');
  const per = d.hwOn && d.hwPer && d.studentIds.length>1;
  if(d.hwOn && !per && !String(d.hwText||'').trim()) return toast('Bitte die Hausaufgabe beschreiben.');
  if(per){ const miss = d.studentIds.find(id=>!String((d.hwTexts||{})[id]||'').trim()); if(miss) return toast('Bitte die Aufgabe für '+byId('students',miss)?.name+' eintragen.'); }
  const id = d.id || uid(); const isNew = !d.id; const hwFach = d.faecher[0] || '';
  const old = (d.oldHw||[]).map(h=>byId('homework',h)).filter(Boolean);
  const want = !d.hwOn ? [] : per ? d.studentIds.map(sid=>({ids:[sid], text:d.hwTexts[sid].trim()})) : [{ids:d.studentIds, text:d.hwText.trim()}];
  const used = new Set(), hwIds = [];
  for(const w of want){ const reuse = old.find(h=>!used.has(h.id) && (per ? h.studentIds.length===1 && h.studentIds[0]===w.ids[0] : true)); const hid = reuse?.id || uid(); used.add(hid);
    if(!await save('homework', hid, {fach:hwFach, studentIds:w.ids, text:w.text, due:d.hwDue||addDays(d.date,7), files:reuse?.files||[], entryId:id, abgabe:!!d.hwAbgabe, createdAt:reuse?.createdAt||Date.now()})) return;
    hwIds.push(hid); await notifyMany(w.ids.filter(x=>!(reuse?.studentIds||[]).includes(x)), 'Neue Hausaufgabe bis '+fmt(d.hwDue), 'aufgaben', 'hw'); }
  for(const h of old) if(!used.has(h.id)) await del('homework', h.id);
  const att = {}; d.studentIds.forEach(sid=>att[sid] = d.attendance?.[sid]||'da');
  if(!await save('entries', id, {date:d.date||today(), fach:d.faecher[0]||'', faecher:d.faecher, studentIds:d.studentIds, thema:d.thema.trim(), inhalt:d.inhalt.trim(), files:(d.files||[]).map(f=>({...f, name:String(f.name||'').trim()||'Datei'})), attendance:att, hwIds, createdAt:d.createdAt||Date.now()})) return;
  await syncNames(Object.fromEntries((d.files||[]).map(f=>[f.path, String(f.name||'').trim()||'Datei'])));
  if(isNew) await notifyMany(d.studentIds, 'Neue Stunde in der Kursmappe: '+d.thema.trim(), 'kursmappe', 'entry');
  closeM(); toast('Stunde gespeichert');
};
A.delEntry = () => { const d = S.m.d; ask('Stunde löschen?', 'Der Eintrag „'+d.thema+'“ wird gelöscht. Hausaufgaben bleiben erhalten.', async()=>{ if(await del('entries', d.id)) toast('Gelöscht'); }); };

/* Hausaufgaben */
A.newHw = el => openM('hw', {fach:'', studentIds:preIds(el), text:'', texts:{}, per:false, due:addDays(today(),7), files:[]});
A.newHwFor = el => openM('hw', {fach:byId('students',el.dataset.id)?.faecher?.[0]||'Mathe', studentIds:[el.dataset.id], text:'', texts:{}, per:false, due:addDays(today(),7), files:[]});
A.editHw = el => { const h = byId('homework', el.dataset.id); openM('hw', {id:h.id, abgabe:!!h.abgabe, fach:h.fach, studentIds:[...h.studentIds], text:h.text, due:h.due, files:[...(h.files||[])], entryId:h.entryId||null, createdAt:h.createdAt}); };
A.saveHw = async () => { const d = S.m.d;
  if(!d.studentIds.length) return toast('Bitte mindestens einen Schüler auswählen.');
  if(d.per && !d.id && d.studentIds.length>1){ const miss = d.studentIds.find(id=>!String((d.texts||{})[id]||'').trim()); if(miss) return toast('Bitte die Aufgabe für '+byId('students',miss)?.name+' eintragen.');
    for(const sid of d.studentIds){ if(!await save('homework', uid(), {fach:d.fach, studentIds:[sid], text:d.texts[sid].trim(), due:d.due||addDays(today(),7), files:d.files||[], courseIds:d.courseIds||[], entryId:null, abgabe:!!d.abgabe, createdAt:Date.now()})) return; await notify(sid, 'Neue Hausaufgabe bis '+fmt(d.due), 'aufgaben', 'hw'); }
    closeM(); toast(d.studentIds.length+' Hausaufgaben verteilt'); return; }
  if(!String(d.text||'').trim()) return toast('Bitte die Aufgabe beschreiben.');
  const id = d.id || uid(); const prev = d.id ? byId('homework', d.id) : null;
  if(!await save('homework', id, {fach:d.fach, studentIds:d.studentIds, text:d.text.trim(), due:d.due||addDays(today(),7), files:(d.files||[]).map(f=>({...f, name:String(f.name||'').trim()||'Datei'})), entryId:d.entryId||null, courseIds:d.courseIds||[], abgabe:!!d.abgabe, createdAt:d.createdAt||Date.now()})) return; await hwCourseAccess(d);
  await syncNames(Object.fromEntries((d.files||[]).map(f=>[f.path, String(f.name||'').trim()||'Datei'])));
  await notifyMany(d.studentIds.filter(x=>!(prev?.studentIds||[]).includes(x)), 'Neue Hausaufgabe bis '+fmt(d.due), 'aufgaben', 'hw');
  closeM(); toast('Hausaufgabe gespeichert'); };
A.delHw = () => { const d = S.m.d; ask('Hausaufgabe löschen?', 'Die Hausaufgabe und alle Häkchen dazu werden gelöscht.', async()=>{ if(await del('homework', d.id)){ for(const sid of d.studentIds) await del('hwstatus', d.id+'__'+sid); const e = data('entries').find(x=>hwIdsOf(x).includes(d.id)); if(e){ const c = strip(e); delete c.hwId; c.hwIds = hwIdsOf(e).filter(x=>x!==d.id); await save('entries', e.id, c); } toast('Gelöscht'); } }); };
A.toggleHw = async el => { const hid = el.dataset.id, sid = S.session.id; const st = stOf(hid,sid)||{}; const done = !st.done;
  if(await save('hwstatus', hid+'__'+sid, {...strip(st), hwId:hid, studentId:sid, done, at:Date.now()}) && done){ toast('Erledigt – super!'); notify('teacher', me().name+' hat eine Hausaufgabe erledigt', 'aufgaben', 'hw'); } };
A.hwNote = el => { const st = stOf(el.dataset.id, S.session.id)||{}; openM('hwNote', {hid:el.dataset.id, note:st.note||''}); };
A.saveNote = async () => { const d = S.m.d, sid = S.session.id; const st = stOf(d.hid,sid)||{};
  if(await save('hwstatus', d.hid+'__'+sid, {...strip(st), hwId:d.hid, studentId:sid, done:!!st.done, at:st.at||Date.now(), note:d.note.trim()})){ if(d.note.trim()) notify('teacher', me().name+' fragt zur Hausaufgabe: „'+short(d.note,80)+'“', 'aufgaben', 'msg', {from:sid}); closeM(); toast('Frage gesendet'); } };
A.hwStudent = el => { const st = stOf(el.dataset.h, el.dataset.s)||{}; openM('hwStudent', {h:el.dataset.h, s:el.dataset.s, feedback:st.feedback||''}); };
A.teacherToggle = async () => { const d = S.m.d; const st = stOf(d.h,d.s)||{}; if(await save('hwstatus', d.h+'__'+d.s, {...strip(st), hwId:d.h, studentId:d.s, done:!st.done, at:Date.now()})) rerenderM(); };
A.saveFeedback = async () => { const d = S.m.d; const st = stOf(d.h,d.s)||{};
  if(await save('hwstatus', d.h+'__'+d.s, {...strip(st), hwId:d.h, studentId:d.s, done:!!st.done, at:st.at||Date.now(), feedback:d.feedback.trim(), fbAt:Date.now()})){ if(d.feedback.trim()) notify(d.s, 'Rückmeldung zu deiner Hausaufgabe: „'+short(d.feedback,80)+'“', 'aufgaben', 'msg'); closeM(); toast('Rückmeldung gesendet'); } };

/* Nachrichten */
A.newChat = () => openM('newChat', {members:[], name:'', color:COLORS[(data('chats')||[]).length % COLORS.length]});
A.chatInfo = () => { const c = byId('chats', S.ui.chat.slice(2)); if(c) openM('chatInfo', {id:c.id, name:c.name||'', members:[...(c.members||[])], group:!!c.group, color:c.color||'#8b5cf6'}); };
A.saveNewChat = async () => { const d = S.m.d; if(!d.members.length) return toast('Bitte mindestens eine Person auswählen.');
  const group = d.members.length>1 || !!String(d.name||'').trim();
  if(group && !String(d.name).trim()) return toast('Bitte gib der Gruppe einen Namen.');
  if(!group){ const ex = (data('chats')||[]).find(c=>!c.group && (c.members||[]).length===1 && c.members[0]===d.members[0]); if(ex){ closeM(); S.ui.chat = 'c:'+ex.id; render(); return; } }
  const id = uid();
  if(!await save('chats', id, {name:group?d.name.trim():'', members:d.members, group, color:d.color, createdAt:Date.now()})) return;
  closeM(); S.ui.chat = 'c:'+id; S.chat.last = null; render(); toast(group?'Gruppe erstellt':'Chat erstellt'); };
A.saveChatInfo = async () => { const d = S.m.d; if(!d.members.length) return toast('Mindestens eine Person muss im Chat sein.');
  if(d.group && !String(d.name).trim()) return toast('Bitte einen Namen eingeben.');
  const c = byId('chats', d.id); if(!await save('chats', d.id, {...strip(c), name:d.group?d.name.trim():'', members:d.members, color:d.color})) return;
  for(const m of chatMsgs('c:'+d.id)) await save('msgs', m.id, strip(m));
  closeM(); toast('Gespeichert'); };
A.delChat = () => { const d = S.m.d; ask('Chat löschen?', 'Der Chat und alle Nachrichten darin werden für alle gelöscht.', async()=>{ for(const m of chatMsgs('c:'+d.id)) await del('msgs', m.id); if(await del('chats', d.id)){ S.ui.chat = null; render(); toast('Gelöscht'); } }); };
A.newMsg = () => { const mine = chatList(); S.ui.chat = !isTeacher() && mine.length===1 ? mine[0].id : null; if(S.route==='nachrichten') render(); else location.hash = 'nachrichten'; if(isTeacher()) setTimeout(A.newChat, 50); };
A.newMsgTo = async el => { closeM(); const sid = el.dataset.id; let ex = (data('chats')||[]).find(c=>!c.group && (c.members||[]).length===1 && c.members[0]===sid);
  if(!ex){ const id = uid(); if(!await save('chats', id, {name:'', members:[sid], group:false, createdAt:Date.now()})) return; ex = {id}; }
  S.ui.chat = 'c:'+ex.id; S.chat.last = null; if(S.route==='nachrichten') render(); else location.hash = 'nachrichten'; };
A.openChat = el => { S.ui.chat = el.dataset.id; S.chat.stick = true; S.chat.last = null; render(); };
A.closeChat = () => { S.ui.chat = null; render(); };
A.notifsSeen = async () => { try{ const cur = byId('notifread', myKey())||{}; await S.db.collection('notifread').doc(myKey()).set({...strip(cur), at:Date.now()}); }catch(e){} };
A.rmPend = el => { (S.chat.pend[S.ui.chat]||[]).splice(Number(el.dataset.i),1); render(); };
A.chatSend = async () => { const id = S.ui.chat; if(!id || S.chat.sending) return;
  const text = String(S.chat.draft[id]||'').trim(); const files = S.chat.pend[id]||[];
  if(!text && !files.length) return;
  S.chat.sending = true; render();
  const ok = await save('msgs', uid(), {chat:id, from:myId(), text, files, at:Date.now()});
  S.chat.sending = false;
  if(ok){ S.chat.draft[id] = ''; S.chat.pend[id] = []; S.chat.stick = true; S.chat.focus = true; }
  render(); };
A.delMsg = el => { const m = byId('msgs', el.dataset.id); if(!m) return; ask('Nachricht löschen?', 'Die Nachricht wird für alle gelöscht.', async()=>{ if(await del('msgs', m.id)) toast('Gelöscht'); }, 'Löschen'); };
async function chatUpload(files){
  const id = S.ui.chat; if(!id || !files?.length) return; S.chat.sending = true; render();
  for(const f of files){ if(f.size > 20*1024*1024){ toast(f.name+' ist größer als 20 MB.'); continue; } try{ (S.chat.pend[id] ||= []).push(await KD.uploadFile(f)); }catch(e){ toast('Upload fehlgeschlagen: '+f.name); } }
  S.chat.sending = false; render();
}

/* Schüler & Gruppen */
A.newStud = el => openM('stud', {name:'', klasse:'', schule:'', groupId:el?.dataset?.g || '', faecher:[], username:'', pw:genPw(), color:COLORS[students().length % COLORS.length]});
A.editStud = el => { const s = byId('students', el.dataset.id); openM('stud', {id:s.id, name:s.name, klasse:s.klasse, schule:s.schule||'', groupId:s.groupId||'', faecher:[...(s.faecher||[])], username:s.username||'', pw:'', color:s.color, eltern:s.eltern||'', kontakt:s.kontakt||'', geburtstag:s.geburtstag||'', createdAt:s.createdAt}); };
A.genPw = () => { S.m.d.pw = genPw(); rerenderM(); };
A.saveStud = async () => { const d = S.m.d;
  const name = d.name.trim(); if(!name) return toast('Bitte einen Namen eingeben.');
  const u = normUser(d.username || name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss'));
  if(!/^[a-z0-9._-]{3,40}$/.test(u)) return toast('Benutzername: mind. 3 Zeichen, nur a–z, Zahlen, Punkt, Strich.');
  if(u===set().teacherUser || students().some(s=>s.id!==d.id && s.username===u)) return toast('Dieser Benutzername ist schon vergeben.');
  const old = d.id ? byId('students', d.id) : null;
  if((!d.id || d.pw) && String(d.pw||'').length<6) return toast('Das Passwort braucht mindestens 6 Zeichen.');
  let id = d.id;
  if(!id){ const r = await KD.manageUser({action:'create', username:u, password:d.pw}); if(r.error) return toast(r.error); id = r.uid; }
  else if(d.pw || old?.username!==u){ const r = await KD.manageUser({action:'update', uid:id, username: old?.username!==u ? u : '', password:d.pw||''}); if(r.error) return toast(r.error); }
  if(!await save('students', id, {...strip(old||{}), name, username:u, klasse:d.klasse, schule:(d.schule||'').trim(), groupId:d.groupId||'', faecher:d.faecher, color:d.color, eltern:(d.eltern||'').trim(), kontakt:(d.kontakt||'').trim(), geburtstag:d.geburtstag||'', createdAt:d.createdAt||Date.now()})) return;
  await syncGroups();
  if(d.pw) openM('creds', {name, username:u, pw:d.pw}); else { closeM(); toast('Gespeichert'); } };
A.copyCreds = async () => { const d = S.m.d; try{ await navigator.clipboard.writeText('teachIO – Zugang für '+d.name+'\nAdresse: '+location.href.split('#')[0]+'\nBenutzername: '+d.username+'\nPasswort: '+d.pw); toast('Kopiert'); }catch(e){ toast('Kopieren nicht möglich – bitte abschreiben.'); } };
A.delStud = () => { const d = S.m.d; ask(d.name+' löschen?', 'Profil, Zugang, Lernfortschritt und Klausuren werden gelöscht. Einträge in der Kursmappe bleiben.', async()=>{ const r = await KD.manageUser({action:'delete', uid:d.id}); if(r.error) return toast(r.error); await del('students', d.id); await del('progress', d.id); for(const e of examsFor(d.id)) await del('exams', e.id); toast('Gelöscht'); }); };
A.studDetail = el => { S.ui.q=''; openM('studDetail', {id:el.dataset.id}); };
A.newGroup = () => openM('group', {name:'', note:'', color:COLORS[groups().length % COLORS.length], members:[]});
A.editGroup = el => { const g = byId('groups', el.dataset.id); openM('group', {id:g.id, name:g.name, note:g.note||'', color:g.color, members:students().filter(s=>s.groupId===g.id).map(s=>s.id), createdAt:g.createdAt}); };
A.saveGroup = async () => { const d = S.m.d; if(!d.name.trim()) return toast('Bitte einen Namen eingeben.'); const id = d.id || uid();
  if(!await save('groups', id, {name:d.name.trim(), note:(d.note||'').trim(), color:d.color, memberIds:d.members, createdAt:d.createdAt||Date.now()})) return;
  for(const s of students()){ const inG = d.members.includes(s.id); if(inG && s.groupId!==id) await save('students', s.id, {...strip(s), groupId:id}); if(!inG && s.groupId===id) await save('students', s.id, {...strip(s), groupId:''}); }
  closeM(); toast(d.id?'Gespeichert':'Gruppe angelegt'); };
A.delGroup = () => { const d = S.m.d; ask('Gruppe „'+d.name+'“ löschen?', 'Die Schüler bleiben erhalten.', async()=>{ if(await del('groups', d.id)){ for(const s of students().filter(x=>x.groupId===d.id)) await save('students', s.id, {...strip(s), groupId:''}); toast('Gelöscht'); } }); };

/* Klausuren */
A.newExam = el => { const sid = el?.dataset?.sid || (isTeacher() ? (students()[0]?.id||'') : S.session.id); openM('exam', {studentId:sid, date:addDays(today(),14), fach:(byId('students',sid)?.faecher||[])[0]||'Mathe', themen:''}); };
A.examOpen = el => { const e = byId('exams', el.dataset.id); if(e) openM('exam', {...e}); };
A.saveExam = async () => { const d = S.m.d; if(!d.studentId) return toast('Bitte einen Schüler auswählen.'); if(!d.date) return toast('Bitte ein Datum wählen.');
  const id = d.id || uid(); const isNew = !d.id; const prevNote = byId('exams',id)?.note;
  const body = {studentId:d.studentId, date:d.date, fach:d.fach, themen:(d.themen||'').trim(), note:d.note||'', kommentar:(d.kommentar||'').trim(), createdBy:d.createdBy||(isTeacher()?'teacher':'student'), createdAt:d.createdAt||Date.now()};
  if(!await save('exams', id, body)) return; const s = byId('students', d.studentId);
  if(isTeacher()){ if(isNew) await notify(d.studentId, d.fach+'-Klausur am '+fmt(d.date)+' eingetragen', 'klausuren', 'exam'); }
  else if(isNew) await notify('teacher', s.name+' hat eine '+d.fach+'-Klausur am '+fmt(d.date)+' eingetragen'+(body.themen?' – '+short(body.themen,60):''), 'klausuren', 'exam');
  else if(body.note && body.note!==prevNote) await notify('teacher', s.name+' hat die Note '+body.note+' eingetragen', 'klausuren', 'exam');
  closeM(); toast(isNew?'Klausur eingetragen – viel Erfolg beim Üben!':'Gespeichert'); };
A.delExam = () => { const d = S.m.d; ask('Klausur löschen?', 'Die Klausur am '+fmt(d.date)+' wird gelöscht.', async()=>{ if(await del('exams', d.id)) toast('Gelöscht'); }); };

/* Termine */
A.newTermin = el => openM('termin', {date:addDays(today(),1), time:'16:00', studentIds:preIds(el), fach:'Alle', note:'', weekly:false});
A.editTermin = el => { const x = byId('termine', el.dataset.id); openM('termin', {...x, studentIds:[...(x.studentIds||[])]}); };
A.saveTermin = async () => { const d = S.m.d; if(!d.studentIds.length) return toast('Bitte mindestens einen Schüler auswählen.');
  const isNew = !d.id; const n = isNew && d.weekly ? 4 : 1;
  for(let i=0;i<n;i++){ const id = i===0 && d.id ? d.id : uid(); if(!await save('termine', id, {date:addDays(d.date,i*7), time:d.time||'', studentIds:d.studentIds, fach:d.fach||'Alle', note:(d.note||'').trim(), createdAt:d.createdAt||Date.now()})) return; }
  if(isNew) await notifyMany(d.studentIds, 'Nachhilfe am '+fmt(d.date)+(d.time?' um '+d.time+' Uhr':'')+(n>1?' (wöchentlich)':''), 'kalender', 'termin');
  closeM(); toast(n>1?'4 Termine eingetragen':'Termin gespeichert'); };
A.delTermin = () => { const d = S.m.d; ask('Termin löschen?', 'Der Termin am '+fmt(d.date)+' wird gelöscht.', async()=>{ if(await del('termine', d.id)) toast('Gelöscht'); }); };

/* Kalender */
A.calNav = el => { const b = S.ui.calMonth ? parse(S.ui.calMonth) : new Date(new Date().getFullYear(), new Date().getMonth(), 1); b.setMonth(b.getMonth()+Number(el.dataset.n)); S.ui.calMonth = ymd(b); render(); };
A.calDay = el => { S.ui.calDay = el.dataset.d; render(); };
A.calEv = el => { const k = el.dataset.k, l = el.dataset.l; if(k==='exam') return A.examOpen(el); if(k==='termin' && isTeacher()) return A.editTermin(el); if(l && l!=='termin' && l!=='exam') location.hash = l; };

/* Kurse */
A.openCourse = el => { closeM(); S.ui.q = ''; if(S.route!=='kurse'){ S.pendingCourse = el.dataset.id; location.hash = 'kurse'; } else { S.ui.course = el.dataset.id; render(); window.scrollTo(0,0); } };
A.closeCourse = () => { S.ui.course = null; render(); };
A.locked = () => toast('Schaffe zuerst das Blatt davor (mindestens 1 Stern).');
A.play = el => startLesson(S.ui.course, Number(el.dataset.i));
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


/* =====================================================================
   NEXUS-SCHICHT – Neuaufbau nach echten Vorbildern
   Rahmen & Dateien: Google Drive (Material Design 3) · Dokumente: Google Docs
   Kurse: Cisco NetAcad-Katalog · Symbole: Google Material Symbols (Apache-2.0)
   App-Symbole: Microsoft Fluent UI System Icons (MIT) · Schrift: Google Sans Flex (OFL)
   ===================================================================== */
const MS = {"add": "M450-450H200v-60h250v-250h60v250h250v60H510v250h-60v-250Z", "home": "M220-180h150v-250h220v250h150v-390L480-765 220-570v390Zm-60 60v-480l320-240 320 240v480H530v-250H430v250H160Zm320-353Z", "folder": "M140-160q-24 0-42-18.5T80-220v-520q0-23 18-41.5t42-18.5h281l60 60h339q23 0 41.5 18.5T880-680v460q0 23-18.5 41.5T820-160H140Zm0-60h680v-460H456l-60-60H140v520Zm0 0v-520 520Z", "folder_open": "M140-160q-23 0-41.5-18.5T80-220v-520q0-23 18.5-41.5T140-800h281l60 60h339q23 0 41.5 18.5T880-680H455l-60-60H140v520l102-400h698L833-206q-6 24-22 35t-41 11H140Zm63-60h572l84-340H287l-84 340Zm0 0 84-340-84 340Zm-63-460v-60 60Z", "group": "M38-160v-94q0-35 18-63.5t50-42.5q73-32 131.5-46T358-420q62 0 120 14t131 46q32 14 50.5 42.5T678-254v94H38Zm700 0v-94q0-63-32-103.5T622-423q69 8 130 23.5t99 35.5q33 19 52 47t19 63v94H738ZM250-523q-42-42-42-108t42-108q42-42 108-42t108 42q42 42 42 108t-42 108q-42 42-108 42t-108-42Zm426 0q-42 42-108 42-11 0-24.5-1.5T519-488q24-25 36.5-61.5T568-631q0-45-12.5-79.5T519-774q11-3 24.5-5t24.5-2q66 0 108 42t42 108q0 66-42 108ZM98-220h520v-34q0-16-9.5-31T585-306q-72-32-121-43t-106-11q-57 0-106.5 11T130-306q-14 6-23 21t-9 31v34Zm324.5-346.5Q448-592 448-631t-25.5-64.5Q397-721 358-721t-64.5 25.5Q268-670 268-631t25.5 64.5Q319-541 358-541t64.5-25.5ZM358-220Zm0-411Z", "schedule": "m627-287 45-45-159-160v-201h-60v225l174 181ZM480-80q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-82 31.5-155t86-127.5Q252-817 325-848.5T480-880q82 0 155 31.5t127.5 86Q817-708 848.5-635T880-480q0 82-31.5 155t-86 127.5Q708-143 635-111.5T480-80Zm0-400Zm0 340q140 0 240-100t100-240q0-140-100-240T480-820q-140 0-240 100T140-480q0 140 100 240t240 100Z", "star": "m323-245 157-94 157 95-42-178 138-120-182-16-71-168-71 167-182 16 138 120-42 178Zm-90 125 65-281L80-590l288-25 112-265 112 265 288 25-218 189 65 281-247-149-247 149Zm247-355Z", "delete": "M261-120q-24.75 0-42.37-17.63Q201-155.25 201-180v-570h-41v-60h188v-30h264v30h188v60h-41v570q0 24-18 42t-42 18H261Zm438-630H261v570h438v-570ZM367-266h60v-399h-60v399Zm166 0h60v-399h-60v399ZM261-750v570-570Z", "cloud": "M251-160q-88 0-149.5-61.5T40-371q0-78 50-137t127-71q20-97 94-158.5T482-799q112 0 189 81.5T748-522v24q72-2 122 46.5T920-329q0 69-50 119t-119 50H251Zm0-60h500q45 0 77-32t32-77q0-45-32-77t-77-32h-63v-84q0-91-61-154t-149-63q-88 0-149.5 63T267-522h-19q-62 0-105 43.5T100-371q0 63 44 107t107 44Zm229-260Z", "search": "M796-121 533-384q-30 26-70 40.5T378-329q-108 0-183-75t-75-181q0-106 75-181t182-75q106 0 180.5 75T632-585q0 43-14 83t-42 75l264 262-44 44ZM377-389q81 0 138-57.5T572-585q0-81-57-138.5T377-781q-82 0-139.5 57.5T180-585q0 81 57.5 138.5T377-389Z", "tune": "M427-120v-225h60v83h353v60H487v82h-60Zm-307-82v-60h247v60H120Zm187-166v-82H120v-60h187v-84h60v226h-60Zm120-82v-60h413v60H427Zm166-165v-225h60v82h187v60H653v83h-60Zm-473-83v-60h413v60H120Z", "grid_view": "M120-510v-330h330v330H120Zm0 390v-330h330v330H120Zm390-390v-330h330v330H510Zm0 390v-330h330v330H510ZM180-570h210v-210H180v210Zm390 0h210v-210H570v210Zm0 390h210v-210H570v210Zm-390 0h210v-210H180v210Zm390-390Zm0 180Zm-180 0Zm0-180Z", "view_list": "M350-220h470v-137H350v137ZM140-603h150v-137H140v137Zm0 187h150v-127H140v127Zm0 196h150v-137H140v137Zm210-196h470v-127H350v127Zm0-187h470v-137H350v137ZM140-160q-24 0-42-18t-18-42v-520q0-24 18-42t42-18h680q24 0 42 18t18 42v520q0 24-18 42t-42 18H140Z", "more_vert": "M479.86-160Q460-160 446-174.14t-14-34Q432-228 446.14-242t34-14Q500-256 514-241.86t14 34Q528-188 513.86-174t-34 14Zm0-272Q460-432 446-446.14t-14-34Q432-500 446.14-514t34-14Q500-528 514-513.86t14 34Q528-460 513.86-446t-34 14Zm0-272Q460-704 446-718.14t-14-34Q432-772 446.14-786t34-14Q500-800 514-785.86t14 34Q528-732 513.86-718t-34 14Z", "settings": "m388-80-20-126q-19-7-40-19t-37-25l-118 54-93-164 108-79q-2-9-2.5-20.5T185-480q0-9 .5-20.5T188-521L80-600l93-164 118 54q16-13 37-25t40-18l20-127h184l20 126q19 7 40.5 18.5T669-710l118-54 93 164-108 77q2 10 2.5 21.5t.5 21.5q0 10-.5 21t-2.5 21l108 78-93 164-118-54q-16 13-36.5 25.5T592-206L572-80H388Zm48-60h88l14-112q33-8 62.5-25t53.5-41l106 46 40-72-94-69q4-17 6.5-33.5T715-480q0-17-2-33.5t-7-33.5l94-69-40-72-106 46q-23-26-52-43.5T538-708l-14-112h-88l-14 112q-34 7-63.5 24T306-642l-106-46-40 72 94 69q-4 17-6.5 33.5T245-480q0 17 2.5 33.5T254-413l-94 69 40 72 106-46q24 24 53.5 41t62.5 25l14 112Zm44-210q54 0 92-38t38-92q0-54-38-92t-92-38q-54 0-92 38t-38 92q0 54 38 92t92 38Zm0-130Z", "help": "M511-258q11-11 11-27t-11-27q-11-11-27-11t-27 11q-11 11-11 27t11 27q11 11 27 11t27-11Zm-62-135h59q0-26 6.5-47.5T555-490q31-26 44-51t13-55q0-53-34.5-85T486-713q-49 0-86.5 24.5T345-621l53 20q11-28 33-43.5t52-15.5q34 0 55 18.5t21 47.5q0 22-13 41.5T508-512q-30 26-44.5 51.5T449-393Zm31 313q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-83 31.5-156t86-127Q252-817 325-848.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 82-31.5 155T763-197.5q-54 54.5-127 86T480-80Zm0-60q142 0 241-99.5T820-480q0-142-99-241t-241-99q-141 0-240.5 99T140-480q0 141 99.5 240.5T480-140Zm0-340Z", "apps": "M179-179q-19-19-19-47t19-47q19-19 47-19t47 19q19 19 19 47t-19 47q-19 19-47 19t-47-19Zm254 0q-19-19-19-47t19-47q19-19 47-19t47 19q19 19 19 47t-19 47q-19 19-47 19t-47-19Zm254 0q-19-19-19-47t19-47q19-19 47-19t47 19q19 19 19 47t-19 47q-19 19-47 19t-47-19ZM179-433q-19-19-19-47t19-47q19-19 47-19t47 19q19 19 19 47t-19 47q-19 19-47 19t-47-19Zm254 0q-19-19-19-47t19-47q19-19 47-19t47 19q19 19 19 47t-19 47q-19 19-47 19t-47-19Zm254 0q-19-19-19-47t19-47q19-19 47-19t47 19q19 19 19 47t-19 47q-19 19-47 19t-47-19ZM179-687q-19-19-19-47t19-47q19-19 47-19t47 19q19 19 19 47t-19 47q-19 19-47 19t-47-19Zm254 0q-19-19-19-47t19-47q19-19 47-19t47 19q19 19 19 47t-19 47q-19 19-47 19t-47-19Zm254 0q-19-19-19-47t19-47q19-19 47-19t47 19q19 19 19 47t-19 47q-19 19-47 19t-47-19Z", "description": "M319-250h322v-60H319v60Zm0-170h322v-60H319v60ZM220-80q-24 0-42-18t-18-42v-680q0-24 18-42t42-18h361l219 219v521q0 24-18 42t-42 18H220Zm331-554v-186H220v680h520v-494H551ZM220-820v186-186 680-680Z", "edit": "M180-180h44l472-471-44-44-472 471v44Zm-60 60v-128l575-574q8-8 19-12.5t23-4.5q11 0 22 4.5t20 12.5l44 44q9 9 13 20t4 22q0 11-4.5 22.5T823-694L248-120H120Zm659-617-41-41 41 41Zm-105 64-22-22 44 44-22-22Z", "notifications": "M160-200v-60h80v-304q0-84 49.5-150.5T420-798v-22q0-25 17.5-42.5T480-880q25 0 42.5 17.5T540-820v22q81 17 130.5 83.5T720-564v304h80v60H160Zm320-302Zm0 422q-33 0-56.5-23.5T400-160h160q0 33-23.5 56.5T480-80ZM300-260h360v-304q0-75-52.5-127.5T480-744q-75 0-127.5 52.5T300-564v304Z", "logout": "M180-120q-24 0-42-18t-18-42v-600q0-24 18-42t42-18h299v60H180v600h299v60H180Zm486-185-43-43 102-102H360v-60h363L621-612l43-43 176 176-174 174Z", "person": "M372-523q-42-42-42-108t42-108q42-42 108-42t108 42q42 42 42 108t-42 108q-42 42-108 42t-108-42ZM160-160v-94q0-38 19-65t49-41q67-30 128.5-45T480-420q62 0 123 15.5T731-360q31 14 50 41t19 65v94H160Zm60-60h520v-34q0-16-9.5-30.5T707-306q-64-31-117-42.5T480-360q-57 0-111 11.5T252-306q-14 7-23 21.5t-9 30.5v34Zm324.5-346.5Q570-592 570-631t-25.5-64.5Q519-721 480-721t-64.5 25.5Q390-670 390-631t25.5 64.5Q441-541 480-541t64.5-25.5ZM480-631Zm0 411Z", "admin_panel_settings": "M734.88-289Q753-308 753-333.88q0-25.88-18.12-44t-44-18.12Q665-396 646-377.88q-19 18.12-19 44T646-289q19 19 44.88 19 25.88 0 44-19ZM689.5-145q33.5 0 60.5-14t46-40q-26-14-51.96-21t-54-7q-28.04 0-54.54 7T584-199q19 26 45.5 40t60 14ZM480-80q-138-32-229-156.5T160-522v-239l320-120 320 120v270q-14-7-30-12.5t-30-7.5v-208l-260-96-260 96v197q0 76 24.5 140T307-269.5q38 48.5 84 80.5t89 46q6 12 18 27t20 23q-9 5-19 7.5T480-80Zm212.5 0Q615-80 560-135.5T505-267q0-78.43 54.99-133.72Q614.98-456 693-456q77 0 132.5 55.28Q881-345.43 881-267q0 76-55.5 131.5T692.5-80ZM480-479Z", "school": "M479-120 189-279v-240L40-600l439-240 441 240v317h-60v-282l-91 46v240L479-120Zm0-308 315-172-315-169-313 169 313 172Zm0 240 230-127v-168L479-360 249-485v170l230 127Zm1-240Zm-1 74Zm0 0Z", "assignment": "M180-120q-24.75 0-42.37-17.63Q120-155.25 120-180v-600q0-24.75 17.63-42.38Q155.25-840 180-840h205q5-35 32-57.5t63-22.5q36 0 63 22.5t32 57.5h205q24.75 0 42.38 17.62Q840-804.75 840-780v600q0 24.75-17.62 42.37Q804.75-120 780-120H180Zm0-60h600v-600H180v600Zm100-100h273v-60H280v60Zm0-170h400v-60H280v60Zm0-170h400v-60H280v60Zm224.5-187.5Q515-818 515-832t-10.5-24.5Q494-867 480-867t-24.5 10.5Q445-846 445-832t10.5 24.5Q466-797 480-797t24.5-10.5ZM180-180v-600 600Z", "calendar_month": "M180-80q-24 0-42-18t-18-42v-620q0-24 18-42t42-18h65v-60h65v60h340v-60h65v60h65q24 0 42 18t18 42v620q0 24-18 42t-42 18H180Zm0-60h600v-430H180v430Zm0-490h600v-130H180v130Zm0 0v-130 130Zm300 230q-17 0-28.5-11.5T440-440q0-17 11.5-28.5T480-480q17 0 28.5 11.5T520-440q0 17-11.5 28.5T480-400Zm-188.5-11.5Q280-423 280-440t11.5-28.5Q303-480 320-480t28.5 11.5Q360-457 360-440t-11.5 28.5Q337-400 320-400t-28.5-11.5ZM640-400q-17 0-28.5-11.5T600-440q0-17 11.5-28.5T640-480q17 0 28.5 11.5T680-440q0 17-11.5 28.5T640-400ZM480-240q-17 0-28.5-11.5T440-280q0-17 11.5-28.5T480-320q17 0 28.5 11.5T520-280q0 17-11.5 28.5T480-240Zm-188.5-11.5Q280-263 280-280t11.5-28.5Q303-320 320-320t28.5 11.5Q360-297 360-280t-11.5 28.5Q337-240 320-240t-28.5-11.5ZM640-240q-17 0-28.5-11.5T600-280q0-17 11.5-28.5T640-320q17 0 28.5 11.5T680-280q0 17-11.5 28.5T640-240Z", "chat": "M240-399h313v-60H240v60Zm0-130h480v-60H240v60Zm0-130h480v-60H240v60ZM80-80v-740q0-24 18-42t42-18h680q24 0 42 18t18 42v520q0 24-18 42t-42 18H240L80-80Zm134-220h606v-520H140v600l74-80Zm-74 0v-520 520Z", "menu": "M120-240v-60h720v60H120Zm0-210v-60h720v60H120Zm0-210v-60h720v60H120Z", "arrow_back": "m274-450 248 248-42 42-320-320 320-320 42 42-248 248h526v60H274Z", "upload_file": "M452-202h60v-201l82 82 42-42-156-152-154 154 42 42 84-84v201ZM220-80q-24 0-42-18t-18-42v-680q0-24 18-42t42-18h361l219 219v521q0 24-18 42t-42 18H220Zm331-554v-186H220v680h520v-494H551ZM220-820v186-186 680-680Z", "create_new_folder": "M550-320h60v-90h90v-60h-90v-90h-60v90h-90v60h90v90ZM140-160q-24 0-42-18.5T80-220v-520q0-23 18-41.5t42-18.5h281l60 60h339q23 0 41.5 18.5T880-680v460q0 23-18.5 41.5T820-160H140Zm0-60h680v-460H456l-60-60H140v520Zm0 0v-520 520Z", "check": "M378-246 154-470l43-43 181 181 384-384 43 43-427 427Z", "close": "m249-207-42-42 231-231-231-231 42-42 231 231 231-231 42 42-231 231 231 231-42 42-231-231-231 231Z", "download": "M480-313 287-506l43-43 120 120v-371h60v371l120-120 43 43-193 193ZM220-160q-24 0-42-18t-18-42v-143h60v143h520v-143h60v143q0 24-18 42t-42 18H220Z", "share": "M686-80q-47.5 0-80.75-33.25T572-194q0-8 5-34L278-403q-16.28 17.34-37.64 27.17Q219-366 194-366q-47.5 0-80.75-33T80-480q0-48 33.25-81T194-594q24 0 45 9.3 21 9.29 37 25.7l301-173q-2-8-3.5-16.5T572-766q0-47.5 33.25-80.75T686-880q47.5 0 80.75 33.25T800-766q0 47.5-33.25 80.75T686-652q-23.27 0-43.64-9Q622-670 606-685L302-516q3 8 4.5 17.5t1.5 18q0 8.5-1 16t-3 15.5l303 173q16-15 36.09-23.5 20.1-8.5 43.07-8.5Q734-308 767-274.75T800-194q0 47.5-33.25 80.75T686-80Zm.04-60q22.96 0 38.46-15.54 15.5-15.53 15.5-38.5 0-22.96-15.54-38.46-15.53-15.5-38.5-15.5-22.96 0-38.46 15.54-15.5 15.53-15.5 38.5 0 22.96 15.54 38.46 15.53 15.5 38.5 15.5Zm-492-286q22.96 0 38.46-15.54 15.5-15.53 15.5-38.5 0-22.96-15.54-38.46-15.53-15.5-38.5-15.5-22.96 0-38.46 15.54-15.5 15.53-15.5 38.5 0 22.96 15.54 38.46 15.53 15.5 38.5 15.5ZM724.5-727.54q15.5-15.53 15.5-38.5 0-22.96-15.54-38.46-15.53-15.5-38.5-15.5-22.96 0-38.46 15.54-15.5 15.53-15.5 38.5 0 22.96 15.54 38.46 15.53 15.5 38.5 15.5 22.96 0 38.46-15.54ZM686-194ZM194-480Zm492-286Z", "lock": "M220-80q-24.75 0-42.37-17.63Q160-115.25 160-140v-434q0-24.75 17.63-42.38Q195.25-634 220-634h70v-96q0-78.85 55.61-134.42Q401.21-920 480.11-920q78.89 0 134.39 55.58Q670-808.85 670-730v96h70q24.75 0 42.38 17.62Q800-598.75 800-574v434q0 24.75-17.62 42.37Q764.75-80 740-80H220Zm0-60h520v-434H220v434Zm314.5-162.03Q557-324.06 557-355q0-30-22.67-54.5t-54.5-24.5q-31.83 0-54.33 24.5t-22.5 55q0 30.5 22.67 52.5t54.5 22q31.83 0 54.33-22.03ZM350-634h260v-96q0-54.17-37.88-92.08-37.88-37.92-92-37.92T388-822.08q-38 37.91-38 92.08v96ZM220-140v-434 434Z", "badge": "M140-80q-24 0-42-18t-18-42v-480q0-24 18-42t42-18h250v-140q0-24 18-42t42-18h60q24 0 42 18t18 42v140h250q24 0 42 18t18 42v480q0 24-18 42t-42 18H140Zm0-60h680v-480H570v30q0 28-18 44t-42 16h-60q-24 0-42-16t-18-44v-30H140v480Zm92-107h239v-14q0-18-9-32t-23-19q-32-11-50-14.5t-35-3.5q-19 0-40.5 4.5T265-312q-15 5-24 19t-9 32v14Zm336-67h170v-50H568v50Zm-175.5-65.5Q408-395 408-418t-15.5-38.5Q377-472 354-472t-38.5 15.5Q300-441 300-418t15.5 38.5Q331-364 354-364t38.5-15.5ZM568-427h170v-50H568v50ZM450-590h60v-230h-60v230Zm30 210Z", "history": "M477-120q-149 0-253-105.5T120-481h60q0 125 86 213t211 88q127 0 215-89t88-216q0-124-89-209.5T477-780q-68 0-127.5 31T246-667h105v60H142v-208h60v106q52-61 123.5-96T477-840q75 0 141 28t115.5 76.5Q783-687 811.5-622T840-482q0 75-28.5 141t-78 115Q684-177 618-148.5T477-120Zm128-197L451-469v-214h60v189l137 134-43 43Z", "shield": "M480-81q-140-35-230-162.5T160-523v-238l320-120 320 120v238q0 152-90 279.5T480-81Zm0-62q115-38 187.5-143.5T740-523v-196l-260-98-260 98v196q0 131 72.5 236.5T480-143Zm0-337Z", "key": "M232-432q-20-20-20-48t20-48q20-20 48-20t48 20q20 20 20 48t-20 48q-20 20-48 20t-48-20Zm48 192q-100 0-170-70T40-480q0-100 70-170t170-70q72 0 126 34t85 103h356l113 113-167 153-88-64-88 64-75-60h-51q-25 60-78.5 98.5T280-240Zm0-60q58 0 107-38.5t63-98.5h114l54 45 88-63 82 62 85-79-51-51H450q-12-56-60-96.5T280-660q-75 0-127.5 52.5T100-480q0 75 52.5 127.5T280-300Z", "visibility": "M600.5-379.5Q650-429 650-500t-49.5-120.5Q551-670 480-670t-120.5 49.5Q310-571 310-500t49.5 120.5Q409-330 480-330t120.5-49.5Zm-200-41Q368-453 368-500t32.5-79.5Q433-612 480-612t79.5 32.5Q592-547 592-500t-32.5 79.5Q527-388 480-388t-79.5-32.5ZM216-283Q98-366 40-500q58-134 176-217t264-83q146 0 264 83t176 217q-58 134-176 217t-264 83q-146 0-264-83Zm264-217Zm222.5 174.5Q804-391 857-500q-53-109-154.5-174.5T480-740q-121 0-222.5 65.5T102-500q54 109 155.5 174.5T480-260q121 0 222.5-65.5Z", "visibility_off": "m629-419-44-44q26-71-27-118t-115-24l-44-44q17-11 38-16t43-5q71 0 120.5 49.5T650-500q0 22-5.5 43.5T629-419Zm129 129-40-40q49-36 85.5-80.5T857-500q-50-111-150-175.5T490-740q-42 0-86 8t-69 19l-46-47q35-16 89.5-28T485-800q143 0 261.5 81.5T920-500q-26 64-67 117t-95 93Zm58 226L648-229q-35 14-79 21.5t-89 7.5q-146 0-265-81.5T40-500q20-52 55.5-101.5T182-696L56-822l42-43 757 757-39 44ZM223-654q-37 27-71.5 71T102-500q51 111 153.5 175.5T488-260q33 0 65-4t48-12l-64-64q-11 5-27 7.5t-30 2.5q-70 0-120-49t-50-121q0-15 2.5-30t7.5-27l-97-97Zm305 142Zm-116 58Z", "dark_mode": "M480-120q-150 0-255-105T120-480q0-150 105-255t255-105q8 0 17 .5t23 1.5q-36 32-56 79t-20 99q0 90 63 153t153 63q52 0 99-18.5t79-51.5q1 12 1.5 19.5t.5 14.5q0 150-105 255T480-120Zm0-60q109 0 190-67.5T771-406q-25 11-53.67 16.5Q688.67-384 660-384q-114.69 0-195.34-80.66Q384-545.31 384-660q0-24 5-51.5t18-62.5q-98 27-162.5 109.5T180-480q0 125 87.5 212.5T480-180Zm-4-297Z", "light_mode": "M579-381q41-41 41-99t-41-99q-41-41-99-41t-99 41q-41 41-41 99t41 99q41 41 99 41t99-41Zm-240.5 42.5Q280-397 280-480t58.5-141.5Q397-680 480-680t141.5 58.5Q680-563 680-480t-58.5 141.5Q563-280 480-280t-141.5-58.5ZM200-450H40v-60h160v60Zm720 0H760v-60h160v60ZM450-760v-160h60v160h-60Zm0 720v-160h60v160h-60ZM262-658l-100-97 43-44 96 100-39 41Zm494 496-98-100 41-41 99 98-42 43Zm-99-537 98-99 44 42-99 98-43-41ZM162-205l99-98 42 42-98 99-43-43Zm318-275Z", "send": "M120-160v-640l760 320-760 320Zm60-93 544-227-544-230v168l242 62-242 60v167Zm0 0v-457 457Z", "attach_file": "M728-326q0 103-72.18 174.5-72.17 71.5-175 71.5Q378-80 305.5-151.5T233-326v-380q0-72.5 51.5-123.25T408-880q72 0 123.5 50.75T583-706v360q0 42-30 72t-72.5 30q-42.5 0-72.5-29.67-30-29.68-30-72.33v-370h60v370q0 17 12.5 29.5t30.64 12.5q18.14 0 30-12.5T523-346v-360q0-48-33.5-81t-81.71-33q-48.21 0-81.5 33.06T293-706v380q0 78 54.97 132T481-140q77.92 0 132.46-54Q668-248 668-326v-390h60v390Z", "refresh": "M480-160q-133 0-226.5-93.5T160-480q0-133 93.5-226.5T480-800q85 0 149 34.5T740-671v-129h60v254H546v-60h168q-38-60-97-97t-137-37q-109 0-184.5 75.5T220-480q0 109 75.5 184.5T480-220q83 0 152-47.5T728-393h62q-29 105-115 169t-195 64Z", "play_arrow": "M320-203v-560l440 280-440 280Zm60-280Zm0 171 269-171-269-171v342Z", "bolt": "m393-165 279-335H492l36-286-253 366h154l-36 255Zm-73 85 40-280H160l360-520h80l-40 320h240L400-80h-80Zm154-396Z", "chevron_right": "M530-481 332-679l43-43 241 241-241 241-43-43 198-198Z", "chevron_left": "M561-240 320-481l241-241 43 43-198 198 198 198-43 43Z", "arrow_forward": "M686-450H160v-60h526L438-758l42-42 320 320-320 320-42-42 248-248Z", "check_circle": "m421-298 283-283-46-45-237 237-120-120-45 45 165 166Zm59 218q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-83 31.5-156t86-127Q252-817 325-848.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 82-31.5 155T763-197.5q-54 54.5-127 86T480-80Zm0-60q142 0 241-99.5T820-480q0-142-99-241t-241-99q-141 0-240.5 99T140-480q0 141 99.5 240.5T480-140Zm0-340Z", "error": "M503.5-289.48q9.5-9.48 9.5-23.5t-9.48-23.52q-9.48-9.5-23.5-9.5t-23.52 9.48q-9.5 9.48-9.5 23.5t9.48 23.52q9.48 9.5 23.5 9.5t23.52-9.48ZM453-433h60v-253h-60v253Zm27.27 353q-82.74 0-155.5-31.5Q252-143 197.5-197.5t-86-127.34Q80-397.68 80-480.5t31.5-155.66Q143-709 197.5-763t127.34-85.5Q397.68-880 480.5-880t155.66 31.5Q709-817 763-763t85.5 127Q880-563 880-480.27q0 82.74-31.5 155.5Q817-252 763-197.68q-54 54.31-127 86Q563-80 480.27-80Zm.23-60Q622-140 721-239.5t99-241Q820-622 721.19-721T480-820q-141 0-240.5 98.81T140-480q0 141 99.5 240.5t241 99.5Zm-.5-340Z", "info": "M453-280h60v-240h-60v240Zm50.5-323.2q9.5-9.2 9.5-22.8 0-14.45-9.48-24.22-9.48-9.78-23.5-9.78t-23.52 9.78Q447-640.45 447-626q0 13.6 9.48 22.8 9.48 9.2 23.5 9.2t23.52-9.2ZM480.27-80q-82.74 0-155.5-31.5Q252-143 197.5-197.5t-86-127.34Q80-397.68 80-480.5t31.5-155.66Q143-709 197.5-763t127.34-85.5Q397.68-880 480.5-880t155.66 31.5Q709-817 763-763t85.5 127Q880-563 880-480.27q0 82.74-31.5 155.5Q817-252 763-197.68q-54 54.31-127 86Q563-80 480.27-80Zm.23-60Q622-140 721-239.5t99-241Q820-622 721.19-721T480-820q-141 0-240.5 98.81T140-480q0 141 99.5 240.5t241 99.5Zm-.5-340Z", "warning": "m40-120 440-760 440 760H40Zm104-60h672L480-760 144-180Zm361.5-65.68q8.5-8.67 8.5-21.5 0-12.82-8.68-21.32-8.67-8.5-21.5-8.5-12.82 0-21.32 8.68-8.5 8.67-8.5 21.5 0 12.82 8.68 21.32 8.67 8.5 21.5 8.5 12.82 0 21.32-8.68ZM454-348h60v-224h-60v224Zm26-122Z", "format_bold": "M275-200v-560h228q66 0 114.5 42T666-612q0 38-21 70t-56 49v6q43 14 69.5 50t26.5 81q0 68-52.5 112T510-200H275Zm86-76h144q38 0 66-25t28-63q0-37-28-62t-66-25H361v175Zm0-247h136q35 0 60.5-23t25.5-58q0-35-25.5-58.5T497-686H361v163Z", "format_italic": "M224-199v-80h134l139-409H338v-80h380v80H584L445-279h159v80H224Z", "format_underlined": "M200-140v-60h560v60H200Zm123.5-198.5Q267-397 267-497v-343h83v343q0 63 34 101t96 38q62 0 96-38t34-101v-343h83v343q0 100-56.5 158.5T480-280q-100 0-156.5-58.5Z", "format_list_bulleted": "M377-198v-60h463v60H377Zm0-252v-60h463v60H377Zm0-253v-60h463v60H377ZM189-161q-28.05 0-48.02-19Q121-199 121-227.5t19.5-48q19.5-19.5 48-19.5t47.5 19.98q19 19.97 19 48.02 0 27.23-19.39 46.61Q216.23-161 189-161Zm0-252q-28.05 0-48.02-19.5Q121-452 121-480t19.98-47.5Q160.95-547 189-547q27.23 0 46.61 19.5Q255-508 255-480t-19.39 47.5Q216.23-413 189-413Zm-48.5-272.5Q121-705 121-733t19.5-47.5Q160-800 188-800t47.5 19.5Q255-761 255-733t-19.5 47.5Q216-666 188-666t-47.5-19.5Z", "format_list_numbered": "M120-80v-60h100v-30h-60v-60h60v-30H120v-60h120q17 0 28.5 11.5T280-280v40q0 17-11.5 28.5T240-200q17 0 28.5 11.5T280-160v40q0 17-11.5 28.5T240-80H120Zm0-280v-110q0-17 11.5-28.5T160-510h60v-30H120v-60h120q17 0 28.5 11.5T280-560v70q0 17-11.5 28.5T240-450h-60v30h100v60H120Zm60-280v-180h-60v-60h120v240h-60Zm189 431v-60h471v60H369Zm0-243v-60h471v60H369Zm0-243v-60h471v60H369Z", "format_align_left": "M120-120v-60h720v60H120Zm0-165v-60h480v60H120Zm0-165v-60h720v60H120Zm0-165v-60h480v60H120Zm0-165v-60h720v60H120Z", "format_align_center": "M120-120v-60h720v60H120Zm160-165v-60h400v60H280ZM120-450v-60h720v60H120Zm160-165v-60h400v60H280ZM120-780v-60h720v60H120Z", "format_align_right": "M120-780v-60h720v60H120Zm240 165v-60h480v60H360ZM120-450v-60h720v60H120Zm240 165v-60h480v60H360ZM120-120v-60h720v60H120Z", "undo": "M259-200v-60h310q70 0 120.5-46.5T740-422q0-69-50.5-115.5T569-584H274l114 114-42 42-186-186 186-186 42 42-114 114h294q95 0 163.5 64T800-422q0 94-68.5 158T568-200H259Z", "redo": "M392-200q-95 0-163.5-64T160-422q0-94 68.5-158T392-644h294L572-758l42-42 186 186-186 186-42-42 114-114H391q-70 0-120.5 46.5T220-422q0 69 50.5 115.5T391-260h310v60H392Z", "print": "M658-648v-132H302v132h-60v-192h476v192h-60Zm-518 60h680-680Zm599 95q12 0 21-9t9-21q0-12-9-21t-21-9q-12 0-21 9t-9 21q0 12 9 21t21 9Zm-81 313v-192H302v192h356Zm60 60H242v-176H80v-246q0-45.05 30.5-75.53Q141-648 186-648h588q45.05 0 75.53 30.47Q880-587.05 880-542v246H718v176Zm102-236v-186.21Q820-562 806.78-575q-13.23-13-32.78-13H186q-19.55 0-32.77 13.22Q140-561.55 140-542v186h102v-76h476v76h102Z", "image": "M180-120q-24 0-42-18t-18-42v-600q0-24 18-42t42-18h600q24 0 42 18t18 42v600q0 24-18 42t-42 18H180Zm0-60h600v-600H180v600Zm56-97h489L578-473 446-302l-93-127-117 152Zm-56 97v-600 600Z", "link": "M450-280H280q-83 0-141.5-58.5T80-480q0-83 58.5-141.5T280-680h170v60H280q-58.33 0-99.17 40.76-40.83 40.77-40.83 99Q140-422 180.83-381q40.84 41 99.17 41h170v60ZM325-450v-60h310v60H325Zm185 170v-60h170q58.33 0 99.17-40.76 40.83-40.77 40.83-99Q820-538 779.17-579q-40.84-41-99.17-41H510v-60h170q83 0 141.5 58.5T880-480q0 83-58.5 141.5T680-280H510Z", "table": "M180-120q-24 0-42-18t-18-42v-600q0-24 18-42t42-18h600q24 0 42 18t18 42v600q0 24-18 42t-42 18H180Zm270-250H180v190h270v-190Zm60 0v190h270v-190H510Zm-60-60v-190H180v190h270Zm60 0h270v-190H510v190ZM180-680h600v-100H180v100Z", "text_fields": "M290-160v-540H80v-100h520v100H390v540H290Zm360 0v-340H520v-100h360v100H750v340H650Z", "filter_list": "M400-240v-60h160v60H400ZM240-450v-60h480v60H240ZM120-660v-60h720v60H120Z", "sort": "M120-240v-60h240v60H120Zm0-210v-60h480v60H120Zm0-210v-60h720v60H120Z", "person_add": "M730-400v-130H600v-60h130v-130h60v130h130v60H790v130h-60ZM252-523q-42-42-42-108t42-108q42-42 108-42t108 42q42 42 42 108t-42 108q-42 42-108 42t-108-42ZM40-160v-94q0-35 17.5-63.5T108-360q75-33 133.5-46.5T360-420q60 0 118 13.5T611-360q33 15 51 43t18 63v94H40Zm60-60h520v-34q0-16-9-30.5T587-306q-71-33-120-43.5T360-360q-58 0-107.5 10.5T132-306q-15 7-23.5 21.5T100-254v34Zm324.5-346.5Q450-592 450-631t-25.5-64.5Q399-721 360-721t-64.5 25.5Q270-670 270-631t25.5 64.5Q321-541 360-541t64.5-25.5ZM360-631Zm0 411Z", "block": "M324-111.5Q251-143 197-197t-85.5-127Q80-397 80-480t31.5-156Q143-709 197-763t127-85.5Q397-880 480-880t156 31.5Q709-817 763-763t85.5 127Q880-563 880-480t-31.5 156Q817-251 763-197t-127 85.5Q563-80 480-80t-156-31.5ZM480-140q61.01 0 117.51-20.5Q654-181 699-220L220-699q-38 46-59 102.17T140-480q0 142.37 98.81 241.19Q337.63-140 480-140Zm259-121q37-45 59-101.49 22-56.5 22-117.51 0-142.38-98.81-241.19T480-820q-60.66 0-116.83 21T261-739l478 478ZM480-480Z", "lock_reset": "M480-80q-88 0-164-35t-130.5-94q-54.5-59-83-138T81-513h61q-7 75 16 142.5t69.5 119Q274-200 339-169.5T480-139q142 0 241-99t99-241q0-142-99-241t-241-99q-100 0-180.5 51.5T177-633h129v60H80v-227h60v109q54-86 142.5-137.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm-80-245q-14 0-24.5-10.5T365-360v-120q0-14 11.5-24.5T405-515v-45q0-31 22-53t53-22q31 0 53 22t22 53v45q17 0 28.5 10.5T595-480v120q0 14-10.5 24.5T560-325H400Zm35-190h90v-45q0-19-13-32t-32-13q-19 0-32 13t-13 32v45Z", "account_circle": "M222-255q63-44 125-67.5T480-346q71 0 133.5 23.5T739-255q44-54 62.5-109T820-480q0-145-97.5-242.5T480-820q-145 0-242.5 97.5T140-480q0 61 19 116t63 109Zm160.5-234.5Q343-529 343-587t39.5-97.5Q422-724 480-724t97.5 39.5Q617-645 617-587t-39.5 97.5Q538-450 480-450t-97.5-39.5ZM480-80q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-83 31.5-155.5t86-127Q252-817 325-848.5T480-880q83 0 155.5 31.5t127 86q54.5 54.5 86 127T880-480q0 82-31.5 155t-86 127.5q-54.5 54.5-127 86T480-80Zm107.5-76Q640-172 691-212q-51-36-104-55t-107-19q-54 0-107 19t-104 55q51 40 103.5 56T480-140q55 0 107.5-16Zm-52-375.5Q557-553 557-587t-21.5-55.5Q514-664 480-664t-55.5 21.5Q403-621 403-587t21.5 55.5Q446-510 480-510t55.5-21.5ZM480-587Zm0 374Z", "manage_accounts": "M292-527q-42-42-42-108t42-108q42-42 108-42t108 42q42 42 42 108t-42 108q-42 42-108 42t-108-42ZM80-164v-94q0-35 17.5-63t50.5-43q72-32 133.5-46T400-424h23q-6 14-9 27.5t-5 32.5h-9q-58 0-113.5 12.5T172-310q-16 8-24 22.5t-8 29.5v34h269q5 18 12 32.5t17 27.5H80Zm587 44-10-66q-17-5-34.5-14.5T593-222l-55 12-25-42 47-44q-2-9-2-25t2-25l-47-44 25-42 55 12q12-12 29.5-21.5T657-456l10-66h54l10 66q17 5 34.5 14.5T795-420l55-12 25 42-47 44q2 9 2 25t-2 25l47 44-25 42-55-12q-12 12-29.5 21.5T731-186l-10 66h-54Zm85-143q22-22 22-58t-22-58q-22-22-58-22t-58 22q-22 22-22 58t22 58q22 22 58 22t58-22ZM464.5-570.5Q490-596 490-635t-25.5-64.5Q439-725 400-725t-64.5 25.5Q310-674 310-635t25.5 64.5Q361-545 400-545t64.5-25.5ZM400-635Zm9 411Z", "domain": "M80-120v-720h390v165h410v555H80Zm60-60h105v-105H140v105Zm0-165h105v-105H140v105Zm0-165h105v-105H140v105Zm0-165h105v-105H140v105Zm165 495h105v-105H305v105Zm0-165h105v-105H305v105Zm0-165h105v-105H305v105Zm0-165h105v-105H305v105Zm165 495h350v-435H470v105h80v60h-80v105h80v60h-80v105Zm185-270v-60h60v60h-60Zm0 165v-60h60v60h-60Z", "policy": "M480-80q-140-35-230-162.5T160-522v-238l320-120 320 120v238q0 78-21.5 154.5T703-225L563-359q-19 11-40.16 18-21.16 7-42.84 7-62 0-105.5-43T331-482.5q0-62.5 43.5-106T480-632q62 0 105.5 43.5T629-482q0 21-6 42t-19 38l88 84q24-43 36-96.5T740-522v-198.48L480-815l-260 94.52V-522q0 131 72.5 236.5T480.2-142q28.8-8 70.3-33t65.5-48l42 43q-35 32-83.5 60.5T480-80Zm63-339.5q26-25.5 26-63T542.8-546q-26.21-26-63-26-36.8 0-62.8 26t-26 63.5q0 37.5 26.2 63 26.21 25.5 63 25.5 36.8 0 62.8-25.5ZM479-484Z", "gavel": "M160-120v-60h480v60H160Zm222-212L160-554l70-72 224 222-72 72Zm254-254L414-810l72-70 222 222-72 72Zm202 426L302-696l42-42 536 536-42 42Z", "draft": "M220-80q-24 0-42-18t-18-42v-680q0-24 18-42t42-18h361l219 219v521q0 24-18 42t-42 18H220Zm331-554v-186H220v680h520v-494H551ZM220-820v186-186 680-680Z", "picture_as_pdf": "M331-431h37v-83h48q15.73 0 26.36-10.64Q453-535.28 453-551v-48q0-15.72-10.64-26.36Q431.73-636 416-636h-85v205Zm37-120v-48h48v48h-48Zm129 120h84q15 0 26-10.64 11-10.63 11-26.36v-131q0-15.72-11-26.36Q596-636 581-636h-84v205Zm37-37v-131h47v131h-47Zm133 37h37v-83h50v-37h-50v-48h50v-37h-87v205ZM260-200q-24 0-42-18t-18-42v-560q0-24 18-42t42-18h560q24 0 42 18t18 42v560q0 24-18 42t-42 18H260Zm0-60h560v-560H260v560ZM140-80q-24 0-42-18t-18-42v-620h60v620h620v60H140Zm120-740v560-560Z", "drive_file_move": "m526-410-75 75 42 42 147-147-147-147-42 42 75 75H320v60h206ZM140-160q-24 0-42-18.5T80-220v-520q0-23 18-41.5t42-18.5h281l60 60h339q23 0 41.5 18.5T880-680v460q0 23-18.5 41.5T820-160H140Zm0-60h680v-460H456l-60-60H140v520Zm0 0v-520 520Z", "timer": "M360-860v-60h240v60H360Zm90 447h60v-230h-60v230ZM340.5-109.5Q275-138 226-187t-77.5-114.5Q120-367 120-441t28.5-139.5Q177-646 226-695t114.5-77.5Q406-801 480-801q67 0 126 22.5T711-716l51-51 42 42-51 51q36 40 61.5 97T840-441q0 74-28.5 139.5T734-187q-49 49-114.5 77.5T480-81q-74 0-139.5-28.5Zm352-119Q780-316 780-441t-87.5-212.5Q605-741 480-741t-212.5 87.5Q180-566 180-441t87.5 212.5Q355-141 480-141t212.5-87.5ZM480-440Z", "language": "M323-111.5Q250-143 196-197t-85-127.5Q80-398 80-482t31-156.5Q142-711 196-765t127-84.5Q396-880 480-880t157 30.5Q710-819 764-765t85 126.5Q880-566 880-482t-31 157.5Q818-251 764-197t-127 85.5Q564-80 480-80t-157-31.5ZM480-138q35-36 58.5-82.5T577-331H384q14 60 37.5 108t58.5 85Zm-85-12q-25-38-43-82t-30-99H172q38 71 88 111.5T395-150Zm171-1q72-23 129.5-69T788-331H639q-13 54-30.5 98T566-151ZM152-391h159q-3-27-3.5-48.5T307-482q0-25 1-44.5t4-43.5H152q-7 24-9.5 43t-2.5 45q0 26 2.5 46.5T152-391Zm221 0h215q4-31 5-50.5t1-40.5q0-20-1-38.5t-5-49.5H373q-4 31-5 49.5t-1 38.5q0 21 1 40.5t5 50.5Zm275 0h160q7-24 9.5-44.5T820-482q0-26-2.5-45t-9.5-43H649q3 35 4 53.5t1 34.5q0 22-1.5 41.5T648-391Zm-10-239h150q-33-69-90.5-115T565-810q25 37 42.5 80T638-630Zm-254 0h194q-11-53-37-102.5T480-820q-32 27-54 71t-42 119Zm-212 0h151q11-54 28-96.5t43-82.5q-75 19-131 64t-91 115Z", "workspace_premium": "m385-412 36-115-95-74h116l38-119 37 119h117l-95 74 35 115-94-71-95 71ZM244-40v-304q-45-47-64.5-103T160-560q0-136 92-228t228-92q136 0 228 92t92 228q0 57-19.5 113T716-344v304l-236-79-236 79Zm420.5-335.5Q740-451 740-560t-75.5-184.5Q589-820 480-820t-184.5 75.5Q220-669 220-560t75.5 184.5Q371-300 480-300t184.5-75.5ZM304-124l176-55 176 55v-171q-40 29-86 42t-90 13q-44 0-90-13t-86-42v171Zm176-86Z", "verified": "m346-60-76-130-151-31 17-147-96-112 96-111-17-147 151-31 76-131 134 62 134-62 77 131 150 31-17 147 96 111-96 112 17 147-150 31-77 130-134-62-134 62Zm27-79 107-45 110 45 67-100 117-30-12-119 81-92-81-94 12-119-117-28-69-100-108 45-110-45-67 100-117 28 12 119-81 94 81 92-12 121 117 28 70 100Zm107-341Zm-43 133 227-225-45-41-182 180-95-99-46 45 141 140Z", "quiz": "M572-352q12-12 12-29t-12-29q-12-12-29-12t-29 12q-12 12-12 29t12 29q12 12 29 12t29-12Zm-54-114h47q2-29 8.5-43t32.5-39q27-26 37.5-45.4Q654-612.79 654-639q0-45.88-31.5-74.94Q591-743 540-743q-38 0-68 20.5T428-665l45 19q11-25 27.5-38t39.5-13q29.78 0 48.39 17T607-637q0 20-9 35t-32 32q-32 29-40 46.5t-8 57.5ZM260-200q-24 0-42-18t-18-42v-560q0-24 18-42t42-18h560q24 0 42 18t18 42v560q0 24-18 42t-42 18H260Zm0-60h560v-560H260v560ZM140-80q-24 0-42-18t-18-42v-620h60v620h620v60H140Zm120-740v560-560Z", "task_alt": "M480-80q-85 0-158-30.5T195-195q-54-54-84.5-127T80-480q0-84 30.5-157T195-764q54-54 127-85t158-31q75 0 140 24t117 66l-43 43q-44-35-98-54t-116-19q-145 0-242.5 97.5T140-480q0 145 97.5 242.5T480-140q145 0 242.5-97.5T820-480q0-30-4.5-58.5T802-594l46-46q16 37 24 77t8 83q0 85-31 158t-85 127q-54 54-127 84.5T480-80Zm-59-218L256-464l45-45 120 120 414-414 46 45-460 460Z", "groups": "M0-240v-53q0-38.57 41.5-62.78Q83-380 150.38-380q12.16 0 23.39.5t22.23 2.15q-8 17.35-12 35.17-4 17.81-4 37.18v65H0Zm240 0v-65q0-32 17.5-58.5T307-410q32-20 76.5-30t96.5-10q53 0 97.5 10t76.5 30q32 20 49 46.5t17 58.5v65H240Zm540 0v-65q0-19.86-3.5-37.43T765-377.27q11-1.73 22.17-2.23 11.17-.5 22.83-.5 67.5 0 108.75 23.77T960-293v53H780Zm-480-60h360v-6q0-37-50.5-60.5T480-390q-79 0-129.5 23.5T300-305v5ZM149.57-410q-28.57 0-49.07-20.56Q80-451.13 80-480q0-29 20.56-49.5Q121.13-550 150-550q29 0 49.5 20.5t20.5 49.93q0 28.57-20.5 49.07T149.57-410Zm660 0q-28.57 0-49.07-20.56Q740-451.13 740-480q0-29 20.56-49.5Q781.13-550 810-550q29 0 49.5 20.5t20.5 49.93q0 28.57-20.5 49.07T809.57-410ZM480-480q-50 0-85-35t-35-85q0-51 35-85.5t85-34.5q51 0 85.5 34.5T600-600q0 50-34.5 85T480-480Zm.35-60Q506-540 523-557.35t17-43Q540-626 522.85-643t-42.5-17q-25.35 0-42.85 17.15t-17.5 42.5q0 25.35 17.35 42.85t43 17.5ZM480-300Zm0-300Z", "event": "M528-248.18q-28-28.19-28-69Q500-358 528.18-386q28.19-28 69-28Q638-414 666-385.82q28 28.19 28 69Q694-276 665.82-248q-28.19 28-69 28Q556-220 528-248.18ZM180-80q-24 0-42-18t-18-42v-620q0-24 18-42t42-18h65v-60h65v60h340v-60h65v60h65q24 0 42 18t18 42v620q0 24-18 42t-42 18H180Zm0-60h600v-430H180v430Zm0-490h600v-130H180v130Zm0 0v-130 130Z", "mail": "M140-160q-24 0-42-18t-18-42v-520q0-24 18-42t42-18h680q24 0 42 18t18 42v520q0 24-18 42t-42 18H140Zm340-302L140-685v465h680v-465L480-462Zm0-60 336-218H145l335 218ZM140-685v-55 520-465Z", "upload": "M450-313v-371L330-564l-43-43 193-193 193 193-43 43-120-120v371h-60ZM220-160q-24 0-42-18t-18-42v-143h60v143h520v-143h60v143q0 24-18 42t-42 18H220Z", "grading": "M660-120 555-226l43-42 63 63 138-139 43 42-182 182Zm-540 0v-60h360v60H120Zm0-165v-60h360v60H120Zm0-165v-60h720v60H120Zm0-165v-60h720v60H120Zm0-165v-60h720v60H120Z", "monitoring": "M120-120v-76l60-60v136h-60Zm165 0v-236l60-60v296h-60Zm165 0v-296l60 61v235h-60Zm165 0v-235l60-60v295h-60Zm165 0v-396l60-60v456h-60ZM120-356v-85l280-278 160 160 280-281v85L560-474 400-634 120-356Z", "bar_chart": "M660-160v-280h140v280H660Zm-250 0v-640h140v640H410Zm-250 0v-440h140v440H160Z", "devices": "M501-540ZM80-160v-60h421v60H80Zm100-120q-24 0-42-18t-18-42v-400q0-24 18-42t42-18h600q24 0 42 18t18 42H180v400h321v60H180Zm640 60v-400H621v400h199Zm-214 60q-18 0-31.5-13.5T561-205v-430q0-18 13.5-31.5T606-680h229q18 0 31.5 13.5T880-635v430q0 18-13.5 31.5T835-160H606Zm115-360q12 0 21-9t9-21q0-12-9-21t-21.48-9Q709-580 700-571t-9 21.48q0 11.52 9 20.52t21 9Zm0 100Z", "computer": "M40-120v-60h880v60H40Zm100-120q-24 0-42-18t-18-42v-480q0-24 18-42t42-18h680q24 0 42 18t18 42v480q0 24-18 42t-42 18H140Zm0-60h680v-480H140v480Zm0 0v-480 480Z", "open_in_new": "M180-120q-24 0-42-18t-18-42v-600q0-24 18-42t42-18h279v60H180v600h600v-279h60v279q0 24-18 42t-42 18H180Zm202-219-42-43 398-398H519v-60h321v321h-60v-218L382-339Z", "content_copy": "M300-200q-24 0-42-18t-18-42v-560q0-24 18-42t42-18h440q24 0 42 18t18 42v560q0 24-18 42t-42 18H300Zm0-60h440v-560H300v560ZM180-80q-24 0-42-18t-18-42v-620h60v620h500v60H180Zm120-180v-560 560Z", "format_size": "M570-160v-540H360v-100h520v100H670v540H570Zm-360 0v-340H80v-100h360v100H310v340H210Z", "horizontal_rule": "M160-450v-60h640v60H160Z", "checklist": "M222-214 80-356l42-42 100 99 179-179 42 43-221 221Zm0-320L80-676l42-42 100 99 179-179 42 43-221 221Zm298 244v-60h360v60H520Zm0-320v-60h360v60H520Z", "calendar_today": "M180-80q-24 0-42-18t-18-42v-620q0-24 18-42t42-18h65v-60h65v60h340v-60h65v60h65q24 0 42 18t18 42v620q0 24-18 42t-42 18H180Zm0-60h600v-430H180v430Zm0-490h600v-130H180v130Zm0 0v-130 130Z", "menu_book": "M560-574v-48q33-14 67.5-21t72.5-7q26 0 51 4t49 10v44q-24-9-48.5-13.5T700-610q-38 0-73 9.5T560-574Zm0 220v-49q33-13.5 67.5-20.25T700-430q26 0 51 4t49 10v44q-24-9-48.5-13.5T700-390q-38 0-73 9t-67 27Zm0-110v-48q33-14 67.5-21t72.5-7q26 0 51 4t49 10v44q-24-9-48.5-13.5T700-500q-38 0-73 9.5T560-464ZM248-300q53.57 0 104.28 12.5Q403-275 452-250v-427q-45-30-97.62-46.5Q301.76-740 248-740q-38 0-74.5 9.5T100-707v434q31-14 70.5-20.5T248-300Zm264 50q50-25 98-37.5T712-300q38 0 78.5 6t69.5 16v-429q-34-17-71.82-25-37.82-8-76.18-8-54 0-104.5 16.5T512-677v427Zm-30 90q-51-38-111-58.5T248-239q-36.54 0-71.77 9T106-208q-23.1 11-44.55-3Q40-225 40-251v-463q0-15 7-27.5T68-761q42-20 87.39-29.5 45.4-9.5 92.61-9.5 63 0 122.5 17T482-731q51-35 109.5-52T712-800q46.87 0 91.93 9.5Q849-781 891-761q14 7 21.5 19.5T920-714v463q0 27.89-22.5 42.45Q875-194 853-208q-34-14-69.23-22.5Q748.54-239 712-239q-63 0-121 21t-109 58ZM276-489Z", "local_fire_department": "M220-400q0 63 28.5 118.5T328-189q-4-12-6-24.5t-2-24.5q0-32 12-60t35-51l113-111 113 111q23 23 35 51t12 60q0 12-2 24.5t-6 24.5q51-37 79.5-92.5T740-400q0-54-23-105.5T651-600q-21 15-44 23.5t-46 8.5q-61 0-101-41.5T420-714v-20q-46 33-83 73t-63 83.5q-26 43.5-40 89T220-400Zm260 24-71 70q-14 14-21.5 31t-7.5 37q0 41 29 69.5t71 28.5q42 0 71-28.5t29-69.5q0-20-7.5-37T551-306l-71-70Zm0-464v132q0 34 23.5 57t57.5 23q18 0 33.5-7.5T622-658l18-22q74 42 117 117t43 163q0 134-93 227T480-80q-134 0-227-93t-93-227q0-128 86-246.5T480-840Z", "arrow_drop_down": "M480-360 280-559h400L480-360Z", "drag_indicator": "M349.91-160q-28.91 0-49.41-20.59-20.5-20.59-20.5-49.5t20.59-49.41q20.59-20.5 49.5-20.5t49.41 20.59q20.5 20.59 20.5 49.5t-20.59 49.41q-20.59 20.5-49.5 20.5Zm260 0q-28.91 0-49.41-20.59-20.5-20.59-20.5-49.5t20.59-49.41q20.59-20.5 49.5-20.5t49.41 20.59q20.5 20.59 20.5 49.5t-20.59 49.41q-20.59 20.5-49.5 20.5Zm-260-250q-28.91 0-49.41-20.59-20.5-20.59-20.5-49.5t20.59-49.41q20.59-20.5 49.5-20.5t49.41 20.59q20.5 20.59 20.5 49.5t-20.59 49.41q-20.59 20.5-49.5 20.5Zm260 0q-28.91 0-49.41-20.59-20.5-20.59-20.5-49.5t20.59-49.41q20.59-20.5 49.5-20.5t49.41 20.59q20.5 20.59 20.5 49.5t-20.59 49.41q-20.59 20.5-49.5 20.5Zm-260-250q-28.91 0-49.41-20.59-20.5-20.59-20.5-49.5t20.59-49.41q20.59-20.5 49.5-20.5t49.41 20.59q20.5 20.59 20.5 49.5t-20.59 49.41q-20.59 20.5-49.5 20.5Zm260 0q-28.91 0-49.41-20.59-20.5-20.59-20.5-49.5t20.59-49.41q20.59-20.5 49.5-20.5t49.41 20.59q20.5 20.59 20.5 49.5t-20.59 49.41q-20.59 20.5-49.5 20.5Z", "article": "M277-279h275v-60H277v60Zm0-171h406v-60H277v60Zm0-171h406v-60H277v60Zm-97 501q-24 0-42-18t-18-42v-600q0-24 18-42t42-18h600q24 0 42 18t18 42v600q0 24-18 42t-42 18H180Zm0-60h600v-600H180v600Zm0-600v600-600Z", "note_stack": "M280-140v-480q0-25.06 17.5-42.53Q315-680 340-680h480q24.75 0 42.38 17.62Q880-644.75 880-620v340L680-80H340q-24.75 0-42.37-17.63Q280-115.25 280-140ZM81-725q-5-25 9.5-44.5T130-794l473-84q25-5 44.5 9t24.5 39l16 90h-60l-14-79-473 83 79 450v83q-20-2-35-15t-19-34L81-725Zm259 105v480h308v-172h172v-308H340Zm240 240Z", "contract": "M225-80q-43.75 0-74.37-30.63Q120-141.25 120-185v-135h120v-560h600v695q0 43.75-30.62 74.37Q778.75-80 735-80H225Zm509.91-60Q754-140 767-152.94q13-12.94 13-32.06v-635H300v500h390v135q0 19.12 12.91 32.06 12.91 12.94 32 12.94ZM360-640v-60h360v60H360Zm0 120v-60h360v60H360ZM224-140h406v-120H180v75q0 19.12 13 32.06Q206-140 224-140Zm0 0h-44 450-406Z", "inventory_2": "M180-80q-24.75 0-42.37-17.63Q120-115.25 120-140v-483q-17-6-28.5-21.39T80-680v-140q0-24.75 17.63-42.38Q115.25-880 140-880h680q24.75 0 42.38 17.62Q880-844.75 880-820v140q0 20.22-11.5 35.61T840-623v483q0 24.75-17.62 42.37Q804.75-80 780-80H180Zm0-540v480h600v-480H180Zm-40-60h680v-140H140v140Zm220 260h240v-60H360v60Zm120 40Z", "storage": "M120-160v-148h720v148H120Zm60-38h72v-72h-72v72Zm-60-454v-148h720v148H120Zm60-38h72v-72h-72v72Zm-60 284v-148h720v148H120Zm60-38h72v-72h-72v72Z", "star_f": "m233-120 65-281L80-590l288-25 112-265 112 265 288 25-218 189 65 281-247-149-247 149Z", "check_circle_f": "m421-298 283-283-46-45-237 237-120-120-45 45 165 166Zm59 218q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-83 31.5-156t86-127Q252-817 325-848.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 82-31.5 155T763-197.5q-54 54.5-127 86T480-80Z", "folder_f": "M140-160q-24 0-42-18.5T80-220v-520q0-23 18-41.5t42-18.5h281l60 60h339q23 0 41.5 18.5T880-680v460q0 23-18.5 41.5T820-160H140Z", "description_f": "M319-250h322v-60H319v60Zm0-170h322v-60H319v60ZM220-80q-24 0-42-18t-18-42v-680q0-24 18-42t42-18h361l219 219v521q0 24-18 42t-42 18H220Zm331-554h189L551-820v186Z", "person_f": "M372-523q-42-42-42-108t42-108q42-42 108-42t108 42q42 42 42 108t-42 108q-42 42-108 42t-108-42ZM160-160v-94q0-38 19-65t49-41q67-30 128.5-45T480-420q62 0 123 15.5T731-360q31 14 50 41t19 65v94H160Z", "lock_f": "M220-80q-24.75 0-42.37-17.63Q160-115.25 160-140v-434q0-24.75 17.63-42.38Q195.25-634 220-634h70v-96q0-78.85 55.61-134.42Q401.21-920 480.11-920q78.89 0 134.39 55.58Q670-808.85 670-730v96h70q24.75 0 42.38 17.62Q800-598.75 800-574v434q0 24.75-17.62 42.37Q764.75-80 740-80H220Zm314.5-222.03Q557-324.06 557-355q0-30-22.67-54.5t-54.5-24.5q-31.83 0-54.33 24.5t-22.5 55q0 30.5 22.67 52.5t54.5 22q31.83 0 54.33-22.03ZM350-634h260v-96q0-54.17-37.88-92.08-37.88-37.92-92-37.92T388-822.08q-38 37.91-38 92.08v96Z", "calculate": "M314-228h50v-88h88v-50h-88v-88h-50v88h-88v50h88v88Zm215-35h201v-49H529v49Zm0-107h201v-50H529v50Zm37-163 61-61 61 61 36-36-61-61 61-61-36-36-61 61-61-61-36 36 61 61-61 61 36 36Zm-325-72h196v-50H241v50Zm-61 485q-24 0-42-18t-18-42v-600q0-24 18-42t42-18h600q24 0 42 18t18 42v600q0 24-18 42t-42 18H180Zm0-60h600v-600H180v600Zm0-600v600-600Z", "eco": "M213-175q-43.59-45-68.3-104Q120-338 120-400q0-73 25.5-133.5T222-645q35-35 87-59t122.5-37.5Q502-755 591-758.5t198 3.5q8 108 5.5 197.5t-16 160.75q-13.5 71.25-38 124.56Q716-218.87 680-183q-51 51-110 77T444-80q-69 0-126.5-23.5T213-175Zm103 0q25 17 58 26t69.92 9Q497-140 547-162t91-64q27-27 46-70.5t31-103Q727-459 731-534t0-165q-94-2-168.5 2.5T431-680q-57 12-98 30.5T266-604q-42 43-64 91t-22 98q0 48 20.5 100.5T251-230q53-98 127-176t157-123q-87 75-141 162.5T316-175Zm0 0Zm0 0Z", "inbox": "M180-120q-24 0-42-18t-18-42v-600q0-24 18-42t42-18h600q24 0 42 18t18 42v600q0 24-18 42t-42 18H180Zm0-60h600v-136H634q-26 40-67.5 61.5T480-233q-45 0-86.5-21.5T326-316H180v136Zm374-136.5q33-23.5 56-59.5h170v-404H180v404h170q23 36 56.25 59.5 33.24 23.5 74 23.5Q521-293 554-316.5ZM180-180h600-600Z", "reply": "M780-200v-156q0-60-39-99t-99-39H236l163 163-43 43-236-236 236-236 43 43-163 163h406q85 0 141.5 56.5T840-356v156h-60Z", "brightness_medium": "M481-29 346-160H160v-186L26-480l134-134v-186h186l135-134 133 134h186v186l134 134-134 134v186H614L481-29Zm0-257q81 0 138-57.05 57-57.06 57-138Q676-562 618.96-619 561.92-676 481-676v390Zm0 173 107.92-107H740v-151l109-109-109-109v-151H589L481-849 371-740H220v151L111-480l109 109v151h150l111 107Zm-1-368Z", "event_available": "M433-228 295-365l42-42 96 94 184-184 42 43-226 226ZM180-80q-24 0-42-18t-18-42v-620q0-24 18-42t42-18h65v-60h65v60h340v-60h65v60h65q24 0 42 18t18 42v620q0 24-18 42t-42 18H180Zm0-60h600v-430H180v430Zm0-490h600v-130H180v130Zm0 0v-130 130Z", "contrast": "M324-111.5Q251-143 197-197t-85.5-127Q80-397 80-480t31.5-156Q143-709 197-763t127-85.5Q397-880 480-880t156 31.5Q709-817 763-763t85.5 127Q880-563 880-480t-31.5 156Q817-251 763-197t-127 85.5Q563-80 480-80t-156-31.5ZM500-140q137-10 228.5-106T820-480q0-138-91.5-234T500-820v680Z", "science": "M172-120q-41.78 0-59.39-39T124-230l248-280v-270h-52q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32 8.62-8.5 21.37-8.5h320q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5h-52v270l248 280q29 32 11.39 71T788-120H172Zm-12-60h640L528-488v-292h-96v292L160-180Zm318-300Z", "history_edu": "M321-160q-24 0-42-18t-18-42v-100h124v-127q-38 3-76-10.5T241-500v-58h-50L60-689q36-34 86-55.5T248-766q30 0 68.5 9.5T385-726v-74h455v535q0 44-30.5 74.5T735-160H321Zm124-160h245v55q0 20 12.5 32.5T735-220q20 0 32.5-12.5T780-265v-475H445v57l241 241v43h-43L517-525l-17 20q-13 15-26 23t-29 15v147ZM218-618h83v89q17 11 33.5 16.5T368-507q25 0 51-13.5t38-27.5l17-20-69-69q-32-32-72-50.5T248-706q-27 0-49 6.5T154-682l64 64Zm412 358H321v40h323q-6-6-10-16.5t-4-23.5Zm-309 40v-40 40Z", "translate": "m475-80 185-480h79L924-80h-65l-45-117H584L539-80h-64ZM162-201l-42-42 201-201q-51-53-85.5-107.5T183-660h65q16 43 43.5 85t72.5 88q46-48 85-117.5T505-740H40v-60h290v-80h60v80h290v60H567q-17 78-61.5 159.5T406-443l102 104-24 63-121-125-201 200Zm443-51h188l-94-248-94 248Z", "replay": "M339.5-108Q274-136 225-185t-77-114.5Q120-365 120-440h60q0 125 87.5 212.5T480-140q125 0 212.5-87.5T780-440q0-125-85-212.5T485-740h-23l73 73-41 42-147-147 147-147 41 41-78 78h23q75 0 140.5 28T735-695q49 49 77 114.5T840-440q0 75-28 140.5T735-185q-49 49-114.5 77T480-80q-75 0-140.5-28Z"};
Object.assign(FLUENT, {"dokumente": ["0 0 48 48", "<path fill=\"url(#ic_fluent_document_text_48_color__a)\" d=\"M11 43h26a3 3 0 0 0 3-3V18l-10-4-4-10H11a3 3 0 0 0-3 3v33a3 3 0 0 0 3 3\"/><path fill=\"url(#ic_fluent_document_text_48_color__b)\" fill-opacity=\".5\" d=\"M11 43h26a3 3 0 0 0 3-3V18l-10-4-4-10H11a3 3 0 0 0-3 3v33a3 3 0 0 0 3 3\"/><path fill=\"url(#ic_fluent_document_text_48_color__c)\" d=\"M26 15V4l14 14H29a3 3 0 0 1-3-3\"/><path fill=\"url(#ic_fluent_document_text_48_color__d)\" fill-opacity=\".9\" d=\"M16.25 23a1.25 1.25 0 1 0 0 2.5h15.5a1.25 1.25 0 1 0 0-2.5zM15 30.25c0-.69.56-1.25 1.25-1.25h15.5a1.25 1.25 0 1 1 0 2.5h-15.5c-.69 0-1.25-.56-1.25-1.25M16.25 35a1.25 1.25 0 1 0 0 2.5h15.5a1.25 1.25 0 1 0 0-2.5z\"/><defs><linearGradient id=\"ic_fluent_document_text_48_color__a\" x1=\"30.4\" x2=\"33.48\" y1=\"4\" y2=\"36.91\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#6ce0ff\"/><stop offset=\"1\" stop-color=\"#4894fe\"/></linearGradient><linearGradient id=\"ic_fluent_document_text_48_color__c\" x1=\"32.98\" x2=\"29.48\" y1=\"9.83\" y2=\"15.67\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#9ff0f9\"/><stop offset=\"1\" stop-color=\"#b3e0ff\"/></linearGradient><linearGradient id=\"ic_fluent_document_text_48_color__d\" x1=\"33\" x2=\"17.47\" y1=\"43.3\" y2=\"15.8\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#9deaff\"/><stop offset=\"1\" stop-color=\"#fff\"/></linearGradient><radialGradient id=\"ic_fluent_document_text_48_color__b\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(134.35 19.57 11.3)scale(24.7968 14.6539)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".36\" stop-color=\"#4a43cb\"/><stop offset=\"1\" stop-color=\"#4a43cb\" stop-opacity=\"0\"/></radialGradient></defs>"], "teams": ["0 0 48 48", "<path fill=\"url(#ic_fluent_people_team_48_color__a)\" d=\"M37.22 40A6.96 6.96 0 0 0 44 33v-9.75A4.26 4.26 0 0 0 39.75 19h-5.5q-.44 0-.84.08c-1.95.4-3.41 2.11-3.41 4.17V33a6.96 6.96 0 0 0 6.98 7h.24\"/><path fill=\"url(#ic_fluent_people_team_48_color__b)\" fill-opacity=\".5\" d=\"M37.22 40A6.96 6.96 0 0 0 44 33v-9.75A4.26 4.26 0 0 0 39.75 19h-5.5q-.44 0-.84.08c-1.95.4-3.41 2.11-3.41 4.17V33a6.96 6.96 0 0 0 6.98 7h.24\"/><path fill=\"url(#ic_fluent_people_team_48_color__c)\" d=\"M11.22 40A6.96 6.96 0 0 0 18 33v-9.75A4.26 4.26 0 0 0 13.75 19h-5.5q-.44 0-.84.08C5.46 19.48 4 21.2 4 23.25V33a6.96 6.96 0 0 0 6.98 7h.24\"/><path fill=\"url(#ic_fluent_people_team_48_color__d)\" fill-opacity=\".5\" d=\"M11.22 40A6.96 6.96 0 0 0 18 33v-9.75A4.26 4.26 0 0 0 13.75 19h-5.5q-.44 0-.84.08C5.46 19.48 4 21.2 4 23.25V33a6.96 6.96 0 0 0 6.98 7h.24\"/><path fill=\"url(#ic_fluent_people_team_48_color__e)\" d=\"M19.25 19A4.25 4.25 0 0 0 15 23.25V34a9 9 0 1 0 18 0V23.25C33 20.9 31.1 19 28.75 19z\"/><path fill=\"url(#ic_fluent_people_team_48_color__f)\" d=\"M19.25 19A4.25 4.25 0 0 0 15 23.25V34a9 9 0 1 0 18 0V23.25C33 20.9 31.1 19 28.75 19z\"/><path fill=\"url(#ic_fluent_people_team_48_color__g)\" d=\"M37 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10\"/><path fill=\"url(#ic_fluent_people_team_48_color__h)\" d=\"M11 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10\"/><path fill=\"url(#ic_fluent_people_team_48_color__i)\" d=\"M18 11a6 6 0 1 1 12 0 6 6 0 0 1-12 0\"/><defs><linearGradient id=\"ic_fluent_people_team_48_color__a\" x1=\"33.33\" x2=\"45.2\" y1=\"21.79\" y2=\"34.43\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".13\" stop-color=\"#7a41dc\"/><stop offset=\"1\" stop-color=\"#5b2ab5\"/></linearGradient><linearGradient id=\"ic_fluent_people_team_48_color__c\" x1=\"7.33\" x2=\"19.2\" y1=\"21.79\" y2=\"34.43\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".13\" stop-color=\"#9c6cfe\"/><stop offset=\"1\" stop-color=\"#7a41dc\"/></linearGradient><linearGradient id=\"ic_fluent_people_team_48_color__e\" x1=\"19.28\" x2=\"32.66\" y1=\"22.19\" y2=\"38.21\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".13\" stop-color=\"#bd96ff\"/><stop offset=\"1\" stop-color=\"#9c6cfe\"/></linearGradient><linearGradient id=\"ic_fluent_people_team_48_color__f\" x1=\"24\" x2=\"44.56\" y1=\"16.14\" y2=\"44.95\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#885edb\" stop-opacity=\"0\"/><stop offset=\"1\" stop-color=\"#e362f8\"/></linearGradient><linearGradient id=\"ic_fluent_people_team_48_color__g\" x1=\"34.38\" x2=\"39.47\" y1=\"8.33\" y2=\"16.47\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".13\" stop-color=\"#7a41dc\"/><stop offset=\"1\" stop-color=\"#5b2ab5\"/></linearGradient><linearGradient id=\"ic_fluent_people_team_48_color__h\" x1=\"8.38\" x2=\"13.47\" y1=\"8.33\" y2=\"16.47\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".13\" stop-color=\"#9c6cfe\"/><stop offset=\"1\" stop-color=\"#7a41dc\"/></linearGradient><linearGradient id=\"ic_fluent_people_team_48_color__i\" x1=\"20.85\" x2=\"26.97\" y1=\"6.6\" y2=\"16.36\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".13\" stop-color=\"#bd96ff\"/><stop offset=\"1\" stop-color=\"#9c6cfe\"/></linearGradient><radialGradient id=\"ic_fluent_people_team_48_color__b\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(8.7001 -.00781 .01988 22.1392 27.8 29)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".43\" stop-color=\"#3b148a\"/><stop offset=\"1\" stop-color=\"#3b148a\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"ic_fluent_people_team_48_color__d\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(180.04 11.27 14.5)scale(11.0348 28.0801)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".43\" stop-color=\"#3b148a\"/><stop offset=\"1\" stop-color=\"#3b148a\" stop-opacity=\"0\"/></radialGradient></defs>"], "profil": ["0 0 48 48", "<path fill=\"url(#ic_fluent_person_48_color__a)\" d=\"M12.25 28A4.25 4.25 0 0 0 8 32.25V33c0 3.76 1.94 6.57 4.92 8.38C15.85 43.16 19.79 44 24 44s8.15-.84 11.08-2.62C38.06 39.57 40 36.76 40 33v-.75C40 29.9 38.1 28 35.75 28z\"/><path fill=\"url(#ic_fluent_person_48_color__b)\" d=\"M12.25 28A4.25 4.25 0 0 0 8 32.25V33c0 3.76 1.94 6.57 4.92 8.38C15.85 43.16 19.79 44 24 44s8.15-.84 11.08-2.62C38.06 39.57 40 36.76 40 33v-.75C40 29.9 38.1 28 35.75 28z\"/><path fill=\"url(#ic_fluent_person_48_color__c)\" d=\"M24 4a10 10 0 1 0 0 20 10 10 0 0 0 0-20\"/><defs><linearGradient id=\"ic_fluent_person_48_color__a\" x1=\"15.61\" x2=\"20.78\" y1=\"30.13\" y2=\"46.64\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".13\" stop-color=\"#9c6cfe\"/><stop offset=\"1\" stop-color=\"#7a41dc\"/></linearGradient><linearGradient id=\"ic_fluent_person_48_color__b\" x1=\"24\" x2=\"31.24\" y1=\"26.1\" y2=\"53.14\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#885edb\" stop-opacity=\"0\"/><stop offset=\"1\" stop-color=\"#e362f8\"/></linearGradient><linearGradient id=\"ic_fluent_person_48_color__c\" x1=\"18.76\" x2=\"28.95\" y1=\"6.66\" y2=\"22.93\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".13\" stop-color=\"#9c6cfe\"/><stop offset=\"1\" stop-color=\"#7a41dc\"/></linearGradient></defs>"], "verwaltung": ["0 0 48 48", "<path fill=\"url(#ic_fluent_shield_checkmark_48_color__a)\" d=\"M24.86 4.35a1.25 1.25 0 0 0-1.73 0c-2.75 2.64-6.68 4.08-10.03 4.84a36 36 0 0 1-5.86.81h-.02c-.68.02-1.22.57-1.22 1.25v9.5c0 4.84 1.24 9.66 4.1 13.77 2.86 4.13 7.29 7.47 13.53 9.42q.37.12.74 0C36.94 40.02 42 30.5 42 21v-9.75c0-.68-.54-1.23-1.22-1.25h-.02l-.41-.02-1.25-.1c-1.06-.11-2.54-.32-4.2-.7-3.35-.75-7.28-2.19-10.04-4.83\"/><path fill=\"url(#ic_fluent_shield_checkmark_48_color__b)\" fill-opacity=\".5\" d=\"M24.86 4.35a1.25 1.25 0 0 0-1.73 0c-2.75 2.64-6.68 4.08-10.03 4.84a36 36 0 0 1-5.86.81h-.02c-.68.02-1.22.57-1.22 1.25v9.5c0 4.84 1.24 9.66 4.1 13.77 2.86 4.13 7.29 7.47 13.53 9.42q.37.12.74 0C36.94 40.02 42 30.5 42 21v-9.75c0-.68-.54-1.23-1.22-1.25h-.02l-.41-.02-1.25-.1c-1.06-.11-2.54-.32-4.2-.7-3.35-.75-7.28-2.19-10.04-4.83\"/><path fill=\"#444\" d=\"M46 35a11 11 0 1 0-22 0 11 11 0 0 0 22 0\"/><path fill=\"url(#ic_fluent_shield_checkmark_48_color__c)\" d=\"M46 35a11 11 0 1 0-22 0 11 11 0 0 0 22 0\"/><path fill=\"#d9d9d9\" d=\"M41.7 30.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 1.4-1.4l3.3 3.29 7.3-7.3a1 1 0 0 1 1.4 0\"/><path fill=\"url(#ic_fluent_shield_checkmark_48_color__d)\" d=\"M41.7 30.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 1.4-1.4l3.3 3.29 7.3-7.3a1 1 0 0 1 1.4 0\"/><defs><radialGradient id=\"ic_fluent_shield_checkmark_48_color__a\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(54.5 13.89 -17.16)scale(95.1985 84.0956)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".34\" stop-color=\"#0fafff\"/><stop offset=\".53\" stop-color=\"#367af2\"/><stop offset=\".68\" stop-color=\"#5750e2\"/><stop offset=\".86\" stop-color=\"#cc23d1\"/></radialGradient><radialGradient id=\"ic_fluent_shield_checkmark_48_color__b\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(0 14.75 -15.1714 0 35.57 37.75)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".5\" stop-color=\"#1e1868\"/><stop offset=\"1\" stop-color=\"#1e1868\" stop-opacity=\"0\"/></radialGradient><linearGradient id=\"ic_fluent_shield_checkmark_48_color__c\" x1=\"24.79\" x2=\"39.97\" y1=\"28.13\" y2=\"43.9\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#52d17c\"/><stop offset=\"1\" stop-color=\"#22918b\"/></linearGradient><linearGradient id=\"ic_fluent_shield_checkmark_48_color__d\" x1=\"30.63\" x2=\"32.9\" y1=\"31.02\" y2=\"42.26\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#fff\"/><stop offset=\"1\" stop-color=\"#e3ffd9\"/></linearGradient></defs>"], "einstellungen2": ["0 0 48 48", "<path fill=\"url(#ic_fluent_settings_48_color__a)\" d=\"M19.5 43.47a19.4 19.4 0 0 0 9.01 0 1.9 1.9 0 0 0 1.47-1.68l.34-3.07a2.32 2.32 0 0 1 3.25-1.87l2.81 1.23a1.9 1.9 0 0 0 2.2-.45 20 20 0 0 0 4.51-7.78 1.9 1.9 0 0 0-.7-2.13l-2.49-1.84a2.33 2.33 0 0 1 0-3.77l2.49-1.83a1.9 1.9 0 0 0 .7-2.14c-.9-2.9-2.45-5.55-4.52-7.78a1.9 1.9 0 0 0-2.2-.45l-2.8 1.24q-.44.2-.92.2a2.34 2.34 0 0 1-2.32-2.09l-.34-3.06a1.9 1.9 0 0 0-1.5-1.68q-2.21-.5-4.47-.52-2.28.04-4.5.52a1.9 1.9 0 0 0-1.5 1.68l-.34 3.06a2.35 2.35 0 0 1-3.26 1.9l-2.8-1.24a1.9 1.9 0 0 0-2.2.45 20 20 0 0 0-4.51 7.78 1.9 1.9 0 0 0 .7 2.13l2.49 1.84a2.34 2.34 0 0 1 0 3.77l-2.5 1.83a1.9 1.9 0 0 0-.7 2.14c.91 2.9 2.45 5.56 4.52 7.78a2 2 0 0 0 1.41.62q.4 0 .78-.16l2.82-1.24q.44-.2.92-.2a2.34 2.34 0 0 1 2.33 2.08l.34 3.06a1.9 1.9 0 0 0 1.47 1.67M24 30.25a6.25 6.25 0 1 1 0-12.5 6.25 6.25 0 0 1 0 12.5\"/><defs><linearGradient id=\"ic_fluent_settings_48_color__a\" x1=\"33.59\" x2=\"11.23\" y1=\"42.45\" y2=\"7.61\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#70777d\"/><stop offset=\"1\" stop-color=\"#b9c0c7\"/></linearGradient></defs>"], "stundenplan": ["0 0 24 24", "<path fill=\"url(#ic_fluent_calendar_clock_24_color__a)\" d=\"M21 7.5v10.25c0 1.8-1.46 3.25-3.25 3.25H6.25A3.25 3.25 0 0 1 3 17.75V7.5l9-1z\"/><path fill=\"url(#ic_fluent_calendar_clock_24_color__b)\" d=\"M21 7.5v10.25c0 1.8-1.46 3.25-3.25 3.25H6.25A3.25 3.25 0 0 1 3 17.75V7.5l9-1z\"/><path fill=\"url(#ic_fluent_calendar_clock_24_color__c)\" fill-opacity=\".3\" d=\"M21 7.5v10.25c0 1.8-1.46 3.25-3.25 3.25H6.25A3.25 3.25 0 0 1 3 17.75V7.5l9-1z\"/><path fill=\"url(#ic_fluent_calendar_clock_24_color__d)\" d=\"M17.75 3C19.55 3 21 4.46 21 6.25V8H3V6.25C3 4.45 4.46 3 6.25 3z\"/><path fill=\"url(#ic_fluent_calendar_clock_24_color__e)\" d=\"M17.5 12a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11\"/><path fill=\"url(#ic_fluent_calendar_clock_24_color__f)\" fill-rule=\"evenodd\" d=\"M17.5 14c.28 0 .5.22.5.5V17h2a.5.5 0 0 1 0 1h-2.5a.5.5 0 0 1-.5-.5v-3c0-.28.22-.5.5-.5\" clip-rule=\"evenodd\"/><defs><linearGradient id=\"ic_fluent_calendar_clock_24_color__a\" x1=\"9.43\" x2=\"14.14\" y1=\"6.5\" y2=\"20.93\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#b3e0ff\"/><stop offset=\"1\" stop-color=\"#8cd0ff\"/></linearGradient><linearGradient id=\"ic_fluent_calendar_clock_24_color__b\" x1=\"13.93\" x2=\"16.63\" y1=\"12.43\" y2=\"24.27\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#dcf8ff\" stop-opacity=\"0\"/><stop offset=\"1\" stop-color=\"#ff6ce8\" stop-opacity=\".7\"/></linearGradient><linearGradient id=\"ic_fluent_calendar_clock_24_color__d\" x1=\"3.72\" x2=\"5.36\" y1=\"3\" y2=\"11.54\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#0094f0\"/><stop offset=\"1\" stop-color=\"#2764e7\"/></linearGradient><linearGradient id=\"ic_fluent_calendar_clock_24_color__e\" x1=\"13.83\" x2=\"19.33\" y1=\"11.39\" y2=\"23.61\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#1ec8b0\"/><stop offset=\"1\" stop-color=\"#2764e7\"/></linearGradient><linearGradient id=\"ic_fluent_calendar_clock_24_color__f\" x1=\"17.31\" x2=\"16.4\" y1=\"14.61\" y2=\"17.88\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#fdfdfd\"/><stop offset=\"1\" stop-color=\"#d1d1ff\"/></linearGradient><radialGradient id=\"ic_fluent_calendar_clock_24_color__c\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(0 8.56818 -8.35714 0 17.79 19.02)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".54\" stop-color=\"#4a43cb\"/><stop offset=\"1\" stop-color=\"#4a43cb\" stop-opacity=\"0\"/></radialGradient></defs>"], "abwesenheit": ["0 0 24 24", "<path fill=\"url(#ic_fluent_calendar_cancel_24_color__a)\" d=\"M21 7.5v10.25c0 1.8-1.46 3.25-3.25 3.25H6.25A3.25 3.25 0 0 1 3 17.75V7.5l9-1z\"/><path fill=\"url(#ic_fluent_calendar_cancel_24_color__b)\" d=\"M21 7.5v10.25c0 1.8-1.46 3.25-3.25 3.25H6.25A3.25 3.25 0 0 1 3 17.75V7.5l9-1z\"/><path fill=\"url(#ic_fluent_calendar_cancel_24_color__c)\" fill-opacity=\".3\" d=\"M21 7.5v10.25c0 1.8-1.46 3.25-3.25 3.25H6.25A3.25 3.25 0 0 1 3 17.75V7.5l9-1z\"/><path fill=\"url(#ic_fluent_calendar_cancel_24_color__d)\" d=\"M17.75 3C19.55 3 21 4.46 21 6.25V8H3V6.25C3 4.45 4.46 3 6.25 3z\"/><path fill=\"url(#ic_fluent_calendar_cancel_24_color__e)\" d=\"M17.5 12a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11\"/><path fill=\"url(#ic_fluent_calendar_cancel_24_color__f)\" d=\"M15.02 15.02a.5.5 0 0 0 0 .71l1.77 1.77-1.76 1.77a.5.5 0 1 0 .7.7l1.77-1.76 1.77 1.77a.5.5 0 0 0 .7-.71l-1.76-1.77 1.77-1.77a.5.5 0 0 0-.7-.7l-1.78 1.76-1.77-1.77a.5.5 0 0 0-.7 0\"/><defs><linearGradient id=\"ic_fluent_calendar_cancel_24_color__a\" x1=\"9.43\" x2=\"14.14\" y1=\"6.5\" y2=\"20.93\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#b3e0ff\"/><stop offset=\"1\" stop-color=\"#8cd0ff\"/></linearGradient><linearGradient id=\"ic_fluent_calendar_cancel_24_color__b\" x1=\"13.93\" x2=\"16.63\" y1=\"12.43\" y2=\"24.27\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#dcf8ff\" stop-opacity=\"0\"/><stop offset=\"1\" stop-color=\"#ff6ce8\" stop-opacity=\".7\"/></linearGradient><linearGradient id=\"ic_fluent_calendar_cancel_24_color__d\" x1=\"3.72\" x2=\"5.36\" y1=\"3\" y2=\"11.54\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#0094f0\"/><stop offset=\"1\" stop-color=\"#2764e7\"/></linearGradient><linearGradient id=\"ic_fluent_calendar_cancel_24_color__e\" x1=\"13.72\" x2=\"20.94\" y1=\"12.69\" y2=\"23.34\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#f83f54\"/><stop offset=\"1\" stop-color=\"#ca2134\"/></linearGradient><linearGradient id=\"ic_fluent_calendar_cancel_24_color__f\" x1=\"15.5\" x2=\"17.86\" y1=\"17.7\" y2=\"20.15\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#fdfdfd\"/><stop offset=\"1\" stop-color=\"#fecbe6\"/></linearGradient><radialGradient id=\"ic_fluent_calendar_cancel_24_color__c\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(0 8.56818 -8.35714 0 17.79 19.02)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".54\" stop-color=\"#4a43cb\"/><stop offset=\"1\" stop-color=\"#4a43cb\" stop-opacity=\"0\"/></radialGradient></defs>"], "cloud": ["0 0 48 48", "<path fill=\"url(#ic_fluent_cloud_48_color__a)\" d=\"M24 9a12 12 0 0 0-11.96 11h-.54a8.5 8.5 0 0 0 0 17h25a8.5 8.5 0 0 0 0-17h-.54A12 12 0 0 0 24 9\"/><path fill=\"url(#ic_fluent_cloud_48_color__b)\" fill-opacity=\".3\" d=\"M20 28.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0\"/><path fill=\"url(#ic_fluent_cloud_48_color__c)\" fill-opacity=\".3\" d=\"M24 33a12 12 0 1 0-11.96-12.98 8.5 8.5 0 0 1 7.2 12q2.2.96 4.76.98\"/><path fill=\"url(#ic_fluent_cloud_48_color__d)\" d=\"M24 33a12 12 0 1 0-11.96-12.98 8.5 8.5 0 0 1 7.2 12q2.2.96 4.76.98\"/><path fill=\"url(#ic_fluent_cloud_48_color__e)\" fill-opacity=\".5\" d=\"M24 9a12 12 0 0 0-11.96 11h-.54a8.5 8.5 0 0 0 0 17h25a8.5 8.5 0 0 0 0-17h-.54A12 12 0 0 0 24 9\"/><defs><linearGradient id=\"ic_fluent_cloud_48_color__a\" x1=\"4.5\" x2=\"22.08\" y1=\"14.25\" y2=\"41.65\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#0fafff\"/><stop offset=\"1\" stop-color=\"#367af2\"/></linearGradient><linearGradient id=\"ic_fluent_cloud_48_color__b\" x1=\"3\" x2=\"14.46\" y1=\"22.91\" y2=\"33.06\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#fff\"/><stop offset=\"1\" stop-color=\"#fcfcfc\" stop-opacity=\"0\"/></linearGradient><linearGradient id=\"ic_fluent_cloud_48_color__c\" x1=\"16.19\" x2=\"19.36\" y1=\"10.35\" y2=\"26.9\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#fff\"/><stop offset=\"1\" stop-color=\"#fcfcfc\" stop-opacity=\"0\"/></linearGradient><radialGradient id=\"ic_fluent_cloud_48_color__d\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(-22.88 77.27 -17.74)scale(14.6589 13.0847)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".41\" stop-color=\"#2c87f5\"/><stop offset=\"1\" stop-color=\"#2c87f5\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"ic_fluent_cloud_48_color__e\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(62.44 5.14 21.98)scale(34.9921 259.97)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".5\" stop-color=\"#dd3ce2\" stop-opacity=\"0\"/><stop offset=\"1\" stop-color=\"#dd3ce2\"/></radialGradient></defs>"], "board": ["0 0 28 28", "<path fill=\"url(#ic_fluent_board_28_color__a)\" d=\"m25 18-5.5-1-5.5 1-1 3.5 1 3.5h7.25A3.75 3.75 0 0 0 25 21.25z\"/><path fill=\"url(#ic_fluent_board_28_color__b)\" d=\"m14 3-1 7.5 1 7.5h11V6.75A3.75 3.75 0 0 0 21.25 3z\"/><path fill=\"url(#ic_fluent_board_28_color__c)\" d=\"M14 25V11l-5.5-1L3 11v10.25A3.75 3.75 0 0 0 6.75 25z\"/><path fill=\"url(#ic_fluent_board_28_color__d)\" d=\"M14 3v8H3V6.75A3.75 3.75 0 0 1 6.75 3z\"/><defs><linearGradient id=\"ic_fluent_board_28_color__a\" x1=\"9\" x2=\"14.58\" y1=\"14.09\" y2=\"28.12\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#b0f098\"/><stop offset=\"1\" stop-color=\"#52d17c\"/></linearGradient><linearGradient id=\"ic_fluent_board_28_color__b\" x1=\"15.4\" x2=\"24.36\" y1=\"4.67\" y2=\"15.55\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#52d17c\"/><stop offset=\"1\" stop-color=\"#309c61\"/></linearGradient><linearGradient id=\"ic_fluent_board_28_color__c\" x1=\"4.57\" x2=\"13.19\" y1=\"12.37\" y2=\"21.11\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#42b870\"/><stop offset=\"1\" stop-color=\"#1a7f7c\"/></linearGradient><linearGradient id=\"ic_fluent_board_28_color__d\" x1=\"4.57\" x2=\"7.93\" y1=\"4.6\" y2=\"12.57\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#b0f098\"/><stop offset=\"1\" stop-color=\"#64de89\"/></linearGradient></defs>"]});
const msvg = (n, fill) => '<svg class="ms" viewBox="0 -960 960 960" width="100%" height="100%" aria-hidden="true"><path d="'+(MS[(fill?n+'_f':n)]||MS[n]||'')+'"/></svg>';
const ICMAP = {back:'arrow_back', bell:'notifications', bolt:'bolt', book:'menu_book', cal:'calendar_month', check:'check', clip:'attach_file', edit:'edit', exam:'quiz', flame:'local_fire_department', gear:'settings', home:'home', lock:'lock', moon:'dark_mode', msg:'chat', next:'chevron_right', out:'logout', play:'play_arrow', plus:'add', refresh:'refresh', search:'search', send:'send', sun:'light_mode', task:'assignment', trash:'delete', users:'group', x:'close'};
Object.keys(I).forEach(k => delete I[k]);
Object.entries(ICMAP).forEach(([k,v]) => I[k] = msvg(v));
Object.keys(MS).forEach(k => { if(!k.endsWith('_f')) I[k] = msvg(k); });
const mi = (n, cls='') => '<span class="mi '+cls+'">'+msvg(n)+'</span>';
const mif = (n, cls='') => '<span class="mi '+cls+'">'+msvg(n,true)+'</span>';

/* ---------- Apps & Navigation (Gruppen wie Drive/Schulportal) ---------- */
APPS.splice(0, APPS.length,
  {id:'kurse', name:'Kurse', d:'Kurskatalog & Lernpfade', g:'Lernen'},
  {id:'aufgaben', name:'Aufgaben', d:'Hausaufgaben & Abgaben', g:'Lernen'},
  {id:'klausuren', name:'Klausuren', d:'Klausurplaner & Noten', g:'Lernen'},
  {id:'fortschritt', name:'Fortschritt', d:'Leistung & Auswertung', g:'Lernen'},
  {id:'kursmappe', name:'Mein Unterricht', d:'Kursmappe, Stunden, Material', g:'Organisation'},
  {id:'kalender', name:'Kalender', d:'Termine & Fristen', g:'Organisation'},
  {id:'nachrichten', name:'Nachrichten', d:'Chats & Gruppen', g:'Kommunikation'},
  {id:'dateien', name:'Dateien', d:'Ablage wie Drive', g:'Ablage'},
  {id:'dokumente', name:'Dokumente', d:'Texte schreiben & teilen', g:'Ablage'},
  {id:'schueler', name:'Benutzer', d:'Schüler, Gruppen, Zugänge', g:'Verwaltung', teacher:true}
);
const NAV_GROUPS = ['Lernen','Organisation','Kommunikation','Ablage','Verwaltung'];
const PAGES = ['profil','einstellungen','rechtliches'];
if(!COLS.includes('drive')) COLS.push('drive');
S.ui.dv = S.ui.dv || {sec:'ablage', folder:null, view:pref('dview')||'list', type:'alle'};
S.ui.cat = S.ui.cat || {fach:'Alle', klasse:'alle', typ:'alle', q:''};

/* ---------- Drive-Daten ---------- */
const drive = () => data('drive')||[];
const dItem = id => drive().find(x=>x.id===id);
const isMine = x => isTeacher() ? (x.owner||'teacher')==='teacher' : x.owner===S.session.id;
const myUid = () => isTeacher() ? 'teacher' : S.session.id;
const ownerName = x => (x.owner||'teacher')==='teacher' ? (isTeacher()?'ich':(set().teacherName||'Lehrkraft')) : (x.owner===myUid()?'ich':(byId('students',x.owner)?.name||'–'));
const KINDS = { folder:{n:'Ordner', ic:'folder', col:'#444746'}, doc:{n:'Dokument', ic:'description', col:'#0b57d0'}, pdf:{n:'PDF', ic:'picture_as_pdf', col:'#c5221f'}, img:{n:'Bild', ic:'image', col:'#c5221f'}, file:{n:'Datei', ic:'draft', col:'#444746'} };
const kindOf = x => x.kind==='folder' ? 'folder' : x.kind==='doc' ? 'doc' : x.kind==='notebook' ? 'notebook' : /pdf/i.test((x.mime||'')+x.name) ? 'pdf' : /image|\.(png|jpe?g|gif|webp|heic)$/i.test((x.mime||'')+x.name) ? 'img' : 'file';
let kIcon = (x, cls='') => { const k = KINDS[kindOf(x)]; return '<span class="mi kic '+cls+'" style="color:'+k.col+'">'+msvg(k.ic, true)+'</span>'; };
const fsize = b => !b ? '–' : b<1024 ? b+' B' : b<1048576 ? Math.round(b/1024)+' KB' : (b/1048576).toFixed(1).replace('.',',')+' MB';
const fdate = t => { if(!t) return '–'; const d = new Date(t), n = new Date(); if(d.toDateString()===n.toDateString()) return d.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}); return d.toLocaleDateString('de-DE',{day:'numeric',month:'short',year: d.getFullYear()===n.getFullYear()?undefined:'numeric'}); };
async function dSave(x){ const id = x.id || uid(); const body = {...strip(x), updatedAt:Date.now()}; if(!body.owner) body.owner = myUid(); if(!body.shared) body.shared = []; return (await save('drive', id, body)) ? id : null; }
function legacyFiles(){
  const t = isTeacher(), sid = t?null:S.session.id, rows = [];
  (t?data('entries'):entriesFor(sid)).forEach(e=>(e.files||[]).forEach((f,i)=>rows.push({id:'L-e-'+e.id+'-'+i, legacy:true, kind:'file', name:f.name, mime:f.type, path:f.path, updatedAt:parse(e.date).getTime(), owner:'teacher', src:'Stunde: '+e.thema})));
  (t?data('homework'):hwFor(sid)).forEach(h=>(h.files||[]).forEach((f,i)=>rows.push({id:'L-h-'+h.id+'-'+i, legacy:true, kind:'file', name:f.name, mime:f.type, path:f.path, updatedAt:h.createdAt||parse(h.due).getTime(), owner:'teacher', src:'Hausaufgabe'})));
  return rows;
}

/* ---------- Rahmen (Drive-Layout) ---------- */
function navItem(id, name, icon, on, badge){ return '<a href="#'+id+'" class="nx-ni'+(on?' on':'')+'" '+(on?'aria-current="page"':'')+'>'+'<span class="nx-nic">'+icon+'</span><span class="nx-nl">'+esc(name)+'</span>'+(badge?'<span class="nx-nb">'+badge+'</span>':'')+'</a>'; }
function driveTabs(){
  const dv = S.ui.dv, t = isTeacher();
  const items = [['ablage','Meine Ablage','folder'],['freigegeben', t?'Geteilt':'Für mich freigegeben','group'],['unterricht','Aus dem Unterricht','school'],['zuletzt','Zuletzt verwendet','schedule'],['markiert','Markiert','star'],['papierkorb','Papierkorb','delete']].filter(x=>t||x[0]!=='unterricht');
  return '<div class="dv-tabs" role="tablist">'+items.map(([k,n,i])=>'<button role="tab" aria-selected="'+(dv.sec===k)+'" class="'+(dv.sec===k?'on':'')+'" data-a="dvSec" data-s="'+k+'">'+mi(i,'sm')+'<span>'+n+'</span></button>').join('')+'</div>';
}
function driveSubnav(){
  const dv = S.ui.dv, t = isTeacher();
  const items = [['ablage','Meine Ablage','folder'],['freigegeben', t?'Geteilt':'Für mich freigegeben','group'],['unterricht','Aus dem Unterricht','school'],['zuletzt','Zuletzt verwendet','schedule'],['markiert','Markiert','star'],['papierkorb','Papierkorb','delete']].filter(x=>t||x[0]!=='unterricht');
  return '<div class="nx-sub">'+items.map(([k,n,i])=>'<button class="nx-si'+(dv.sec===k?' on':'')+'" data-a="dvSec" data-s="'+k+'">'+mi(i)+'<span>'+n+'</span></button>').join('')+'</div>';
}
function render(){
  syncFaecher();
  const app = $('#app');
  if(!S.ready) return;
  if(!S.session){ if($('#app .lg2,#app .lgs')) return; app.innerHTML = loginView(); $('#lg-user')?.focus(); return; }
  if(S.session.role==='student' && !me()){ logout(); return; }
  if(S.route!=='start' && !PAGES.includes(S.route) && !appsFor().some(a=>a.id===S.route)) S.route = 'start';
  const b = badges(); const nb = unread(), rem = reminders().length;
  const who = isTeacher() ? {name:set().teacherName||'Lehrkraft', color:'#0b57d0'} : me();
  const activeSearch = document.activeElement?.id==='q';
  S.chat.focus = document.activeElement?.id==='chat-in';
  const groups = NAV_GROUPS.map(g => { const list = appsFor().filter(a=>a.g===g); if(!list.length) return '';
    return '<div class="nx-ng"><div class="nx-gh">'+g+'</div>'+list.map(a => navItem(a.id, a.name, appIcon(a.id), S.route===a.id, b[a.id]) ).join('')+'</div>'; }).join('');
  app.innerHTML =
  '<div class="nx'+(S.ui.drawer?' drawer':'')+(pref('navc')==='1'?' navc':'')+'">'+
    '<header class="nx-top">'+
      '<button class="nx-ib nx-burger" data-a="drawer" aria-label="Menü">'+mi('menu')+'</button>'+
      '<a class="nx-brand" href="#start">'+logo(36)+'<span class="wm">teach<b>IO</b></span></a>'+
      '<div class="nx-search search">'+mi('search','s-ic')+'<input id="q" placeholder="In teachIO suchen" value="'+esc(S.ui.q)+'" autocomplete="off" aria-label="Suchen">'+(S.ui.q?'<button class="nx-ib s-x" data-a="clearSearch" aria-label="Suche löschen">'+mi('close')+'</button>':'')+mi('tune','s-tune')+searchResults()+'</div>'+
      '<div class="nx-tr">'+
        
        '<a class="nx-ib" href="#einstellungen" aria-label="Einstellungen">'+mi('settings')+'</a>'+
        '<button class="nx-ib ib" data-a="notifs" aria-label="Benachrichtigungen">'+mi('notifications')+(nb?'<span class="dotn">'+nb+'</span>':(rem?'<span class="dotw"></span>':''))+'</button>'+
        '<button class="nx-ib" data-a="waffle" aria-label="Alle Apps" aria-expanded="'+(S.ui.pop==='waffle')+'">'+mi('apps')+'</button>'+
        '<button class="nx-av" data-a="acct" aria-label="Konto: '+esc(who.name)+'" aria-expanded="'+(S.ui.pop==='acct')+'">'+ava(who,'sm')+'</button>'+
      '</div>'+
    '</header>'+
    '<aside class="nx-nav" aria-label="Navigation">'+
      '<button class="nx-new" data-a="newMenu" aria-expanded="'+(S.ui.pop==='new')+'" aria-label="Neu erstellen">'+mi('add')+'<span>Neu</span></button>'+
      '<nav>'+navItem('start','Startseite', appIcon('start'), S.route==='start')+groups+'</nav>'+
      
    '</aside>'+
    '<div class="nx-scrim" data-a="drawer"></div>'+
    '<main class="nx-main'+(S.route==='nachrichten'?' full':'')+'"><div class="nx-surface r-'+S.route+'">'+(S.slow?'<div class="nx-banner">'+mi('warning')+'Verbindung langsam – Daten sind evtl. nicht aktuell</div>':'')+view()+'</div></main>'+
    popover()+
  '</div>';
  if(activeSearch){ const q = $('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  afterChatRender();
}
function popover(){
  const p = S.ui.pop; if(!p) return '';
  if(p==='waffle') return '<div class="nx-pop waffle" role="dialog" aria-label="Apps"><div class="wf-grid">'+[{id:'start',name:'Startseite'},...appsFor()].map(a=>'<a class="wf-app" href="#'+a.id+'" data-a="popClose">'+appIcon(a.id)+'<span>'+esc(a.name)+'</span></a>').join('')+'</div></div>';
  if(p==='acct'){ const who = isTeacher() ? {name:set().teacherName||'Lehrkraft', color:'#0b57d0'} : me();
    return '<div class="nx-pop acct" role="dialog" aria-label="Konto"><div class="ac-mail">'+esc(isTeacher()?'Lehrkraft · Administrator':'@'+(who.username||'')+' · Schüler')+'</div><div class="ac-av">'+ava(who,'xl')+'</div><div class="ac-hi">Hallo, '+esc(String(who.name).split(' ')[0])+'!</div>'+
      '<a class="ac-btn" href="#profil" data-a="popClose">Profil verwalten</a><div class="ac-row"><a href="#einstellungen" data-a="popClose">'+mi('settings')+'Einstellungen</a><button data-a="logout">'+mi('logout')+'Abmelden</button></div></div>'; }
  if(p==='new'){ const t = isTeacher(); const it = (a, icon, label, extra='') => '<button class="mn-i" data-a="'+a+'" '+extra+'>'+icon+'<span>'+label+'</span></button>';
    return '<div class="nx-pop newm" role="menu">'+
      (S.route==='dateien'||S.route==='dokumente' ? it('dvNewFolder', mi('create_new_folder'), 'Neuer Ordner')+'<label class="mn-i">'+mi('upload_file')+'<span>Datei hochladen</span><input type="file" data-a="dvUpload" multiple hidden></label><hr>' : '')+
      (t?it('docNew', mif('description','c-doc'), 'Dokument'):'')+
      (t ? '<hr>'+it('newEntry', appIcon('kursmappe'), 'Stunde eintragen')+it('newHw', appIcon('aufgaben'), 'Hausaufgabe')+it('newTermin', appIcon('kalender'), 'Termin')+it('newExam', appIcon('klausuren'), 'Klausur')+it('newCourse', appIcon('kurse'), 'Kurs')+it('newStud', appIcon('schueler'), 'Benutzer anlegen')
          : '<hr>'+it('newChat', appIcon('nachrichten'), 'Nachricht'))+
    '</div>'; }
  return '';
}
A.drawer = () => { if(innerWidth>900){ const c = pref('navc')==='1'; pref('navc', c?'0':'1'); } else S.ui.drawer = !S.ui.drawer; render(); };
A.waffle = () => { S.ui.pop = S.ui.pop==='waffle' ? null : 'waffle'; render(); };
A.acct = () => { S.ui.pop = S.ui.pop==='acct' ? null : 'acct'; render(); };
A.newMenu = () => { S.ui.pop = S.ui.pop==='new' ? null : 'new'; render(); };
A.popClose = () => { S.ui.pop = null; S.ui.drawer = false; };
A.clearSearch = () => { S.ui.q = ''; render(); };
document.addEventListener('click', ev => { if(S.ui.pop && !ev.target.closest('.nx-pop,[data-a=waffle],[data-a=acct],[data-a=newMenu]')){ const keep = ev.target.closest('[data-a]'); S.ui.pop = null; if(!keep) render(); else setTimeout(()=>{ if(!S.m) render(); }, 0); } }, true);
window.addEventListener('hashchange', () => { S.ui.pop = null; S.ui.drawer = false; S.ui.dvMenu = null; if(S.m) closeM(); });
document.addEventListener('keydown', e => { if(e.key==='Escape' && S.ui.pop){ S.ui.pop = null; render(); } });

/* ---------- Startseite (Launcher + Übersicht) ---------- */
const gradeNum = n => { const m = String(n||'').trim().match(/^([1-6])\s*([+-])?/); if(!m) return null; return Number(m[1]) + (m[2]==='+'?-0.3:m[2]==='-'?0.3:0); };
const fmtN = v => v==null ? '–' : v.toFixed(1).replace('.',',');
function hbars(rows, unit){ if(!rows.length) return '';
  return '<div class="hb" role="list">'+rows.map(r=>'<div class="hb-r" role="listitem"><span class="hb-l" title="'+esc(r.label)+'">'+esc(r.label)+'</span><span class="hb-t"><i style="width:'+Math.max(2,Math.min(100,r.pct))+'%;'+(r.color?'background:'+r.color:'')+'"></i></span><span class="hb-v">'+esc(r.value)+'</span></div>').join('')+'</div>'; }
function gradeBars(list){ // Note 1 = höchster Balken
  if(!list.length) return '';
  return '<div class="gb" role="img" aria-label="Notenverlauf: '+esc(list.map(x=>x.label+' '+fmtN(x.g)).join(', '))+'"><div class="gb-ax">'+[1,2,3,4,5,6].map(n=>'<span style="bottom:'+((6-n)/5*100)+'%">'+n+'</span>').join('')+'</div><div class="gb-plot">'+
    list.map(x=>{ const h = Math.max(3,(6-x.g)/5*100); return '<div class="gb-c" title="'+esc(x.label+' · '+x.sub+' · Note '+fmtN(x.g))+'"><i style="height:'+h+'%"><span class="gb-v">'+fmtN(x.g)+'</span></i><span class="gb-l">'+esc(x.label)+'</span></div>'; }).join('')+'</div></div>'; }
function heat(days){ const set = new Set(days||[]); const out = []; const d0 = parse(today()); const start = addDays(today(), -(7*8-1) - ((d0.getDay()+6)%7) + 6);
  for(let i=0;i<56;i++){ const k = addDays(start, i); out.push('<i class="'+(set.has(k)?'on':'')+(k===today()?' now':'')+(k>today()?' fut':'')+'" title="'+fmt(k)+(set.has(k)?' · gelernt':'')+'"></i>'); }
  return '<div class="hm"><div class="hm-wd"><span>Mo</span><span></span><span>Mi</span><span></span><span>Fr</span><span></span><span>So</span></div><div class="hm-g">'+out.join('')+'</div></div>'; }
function wCard(title, link, body, cls=''){ return '<section class="w '+cls+'"><div class="w-h"><h2>'+title+'</h2>'+(link?'<a class="w-more" href="#'+link+'" aria-label="'+esc(title)+' öffnen">'+mi('chevron_right')+'</a>':'')+'</div>'+body+'</section>'; }
function vStart(){
  const t = isTeacher(); const b = badges();
  const who = t ? (set().teacherName||'') : me().name.split(' ')[0];
  const ev = events().filter(e=>{ const n = diffDays(e.date); return n>=0 && n<=21 && !e.done; }).sort((a,c)=>String(a.date).localeCompare(String(c.date))).slice(0,6);
  const rem = reminders();
  const KIND = {hw:['Abgabe','assignment'], exam:['Klausur','quiz'], termin:['Termin','event'], stunde:['Stunde','school']};
  const apps = '<section class="st-panel"><div class="st-apps">'+appsFor().map(a=>'<a class="st-app" href="#'+a.id+'"><span class="st-tile" style="--tile:'+(ACC[a.id]||'#1A73E8')+'">'+appIcon(a.id)+(b[a.id]?'<span class="st-cnt">'+b[a.id]+'</span>':'')+'</span><span class="st-an">'+esc(a.name)+'</span></a>').join('')+'</div></section>';
  const anst = ev.length ? '<div class="w-list">'+ev.map(e=>{ const k = KIND[e.kind]||['Eintrag','event']; const d = parse(e.date); return '<a class="w-li" href="#'+(e.link==='termin'?'kalender':e.link)+'"><span class="w-date"><b>'+d.getDate()+'</b><small>'+['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'][d.getMonth()]+'</small></span><span class="w-tx"><b>'+esc(e.title)+'</b><small>'+k[0]+(e.sub?' · '+esc(short(e.sub,40)):'')+'</small></span>'+(diffDays(e.date)<=1?'<span class="w-due">'+rel(e.date)+'</span>':'')+'</a>'; }).join('')+'</div>' : '<p class="w-empty">Nichts in den nächsten drei Wochen.</p>';
  let widgets = '';
  if(!t){
    const s = me(), p = prog(s.id), hs = hwStats(s.id), cs = coursesFor(s);
    const ex = examsFor(s.id).filter(e=>gradeNum(e.note)!=null).sort(by('date')).slice(-8);
    const gs = ex.map(e=>({label:(e.fach||'').slice(0,3), sub:fmt(e.date), g:gradeNum(e.note)}));
    const avg = gs.length ? gs.reduce((a,x)=>a+x.g,0)/gs.length : null;
    const cr = cs.map(c=>{ const pr = courseProg(c); return {label:c.title, pct:pr.total?pr.done/pr.total*100:0, value:pr.done+'/'+pr.total}; }).sort((a,b2)=>b2.pct-a.pct).slice(0,6);
    const kpi = (v, l) => '<div class="kp"><b>'+v+'</b><span>'+l+'</span></div>';
    widgets =
      '<div class="w-kpis">'+kpi(fmtN(avg),'Notenschnitt')+kpi(hs.total?Math.round(hs.done/hs.total*100)+' %':'–','Hausaufgaben erledigt')+kpi(p.xp||0,'Punkte · Level '+level(p.xp).lv)+kpi(streak(p),'Tage in Folge')+'</div>'+
      '<div class="w-grid">'+
      wCard('Meine Noten','klausuren', gs.length ? gradeBars(gs)+'<p class="w-foot">Durchschnitt '+fmtN(avg)+' aus '+gs.length+' Noten</p>' : '<p class="w-empty">Noch keine Noten eingetragen.</p>')+
      wCard('Meine Kurse','kurse', cr.length ? hbars(cr) : '<p class="w-empty">Noch keine Kurse zugewiesen.</p>')+
      wCard('Lernaktivität','fortschritt', heat(p.days)+'<p class="w-foot">Letzte 8 Wochen · '+(p.days||[]).filter(d=>diffDays(d)>-56).length+' Lerntage</p>')+
      wCard('Anstehend','kalender', anst)+
      '</div>';
  } else {
    const studs = students();
    const hw = studs.map(s=>{ const h = hwStats(s.id); return {label:s.name, pct:h.total?h.done/h.total*100:0, value:h.total?Math.round(h.done/h.total*100)+' %':'–', color:s.color}; });
    const gr = studs.map(s=>{ const g = examsFor(s.id).map(e=>gradeNum(e.note)).filter(x=>x!=null); const a = g.length?g.reduce((x,y)=>x+y,0)/g.length:null; return a==null?null:{label:s.name, pct:(6.3-a)/5.3*100, value:fmtN(a), color:s.color}; }).filter(Boolean);
    const act = studs.map(s=>{ const p = prog(s.id); const n = (p.days||[]).filter(d=>diffDays(d)>-14).length; return {label:s.name, pct:n/14*100, value:n+' Tage', color:s.color}; });
    const open = data('homework').filter(h=>(h.studentIds||[]).some(id=>byId('students',id)&&!isDone(h.id,id))).length;
    const kpi = (v, l) => '<div class="kp"><b>'+v+'</b><span>'+l+'</span></div>';
    widgets =
      '<div class="w-kpis">'+kpi(studs.length,'Schüler')+kpi(open,'laufende Hausaufgaben')+kpi(data('exams').filter(e=>diffDays(e.date)>=0&&diffDays(e.date)<=14).length,'Klausuren in 14 Tagen')+kpi(myCourses().length,'Kurse')+'</div>'+
      '<div class="w-grid">'+
      wCard('Notenschnitt je Schüler','klausuren', gr.length?hbars(gr)+'<p class="w-foot">Länger = besser (1,0 = voll)</p>':'<p class="w-empty">Noch keine Noten eingetragen.</p>')+
      wCard('Hausaufgaben erledigt','aufgaben', hw.length?hbars(hw):'<p class="w-empty">Noch keine Schüler.</p>')+
      wCard('Lerntage (14 Tage)','fortschritt', act.length?hbars(act):'<p class="w-empty">Noch keine Aktivität.</p>')+
      wCard('Anstehend','kalender', anst)+
      '</div>';
  }
  return '<div class="st">'+
    '<h1 class="st-h">'+gruss()+(who?', '+esc(who):'')+'</h1>'+
    (rem.length?'<div class="st-alerts">'+rem.slice(0,3).map(r=>'<a class="nx-alert '+(r.kind==='bad'?'bad':r.kind==='warn'?'warn':'info')+'" href="#'+r.link+'">'+mi(r.kind==='bad'?'error':r.kind==='warn'?'warning':'info')+'<span>'+esc(r.text)+'</span>'+mi('chevron_right')+'</a>').join('')+'</div>':'')+
    apps+widgets+
  '</div>';
}

/* ---------- DATEIEN (Google-Drive-Aufbau) ---------- */
function dvList(){
  const dv = S.ui.dv; const all = drive();
  let list;
  if(dv.sec==='unterricht') list = legacyFiles();
  else if(dv.sec==='papierkorb') list = all.filter(x=>x.trashed && isMine(x));
  else if(dv.sec==='markiert') list = all.filter(x=>!x.trashed && (x.starredBy||[]).includes(myUid()));
  else if(dv.sec==='zuletzt') list = all.filter(x=>!x.trashed && x.kind!=='folder').sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).slice(0,40);
  else if(dv.sec==='freigegeben') list = all.filter(x=>!x.trashed && (isTeacher() ? (x.shared||[]).length : !isMine(x)) && (dv.folder ? x.parent===dv.folder : (isTeacher() || !dItem(x.parent) || isMine(dItem(x.parent)))));
  else list = all.filter(x=>!x.trashed && isMine(x) && (x.parent||null)===(dv.folder||null));
  if(dv.type!=='alle') list = list.filter(x=>kindOf(x)===dv.type);
  if(dv.sec!=='zuletzt') list.sort((a,b)=>(a.kind==='folder'?0:1)-(b.kind==='folder'?0:1) || String(a.name).localeCompare(String(b.name),'de'));
  return list;
}
function crumbs(){
  const dv = S.ui.dv; const root = {ablage:'Meine Ablage', freigegeben:isTeacher()?'Geteilt':'Für mich freigegeben', unterricht:'Aus dem Unterricht', zuletzt:'Zuletzt verwendet', markiert:'Markiert', papierkorb:'Papierkorb'}[dv.sec];
  const path = []; let f = dv.folder ? dItem(dv.folder) : null; while(f){ path.unshift(f); f = f.parent ? dItem(f.parent) : null; }
  return '<nav class="dv-crumbs" aria-label="Pfad"><button data-a="dvOpenFolder" data-id="">'+root+'</button>'+path.map((p,i)=>mi('chevron_right','cr-sep')+(i===path.length-1?'<span class="cr-cur">'+esc(p.name)+(isMine(p)?'<button class="nx-ib sm" data-a="dvMenu" data-id="'+esc(p.id)+'" aria-label="Ordneraktionen">'+mi('arrow_drop_down')+'</button>':'')+'</span>':'<button data-a="dvOpenFolder" data-id="'+esc(p.id)+'">'+esc(p.name)+'</button>')).join('')+'</nav>';
}
function dRow(x){
  const sel = S.ui.dv.sel===x.id;
  return '<div class="dv-tr'+(sel?' sel':'')+'" role="row" tabindex="0" data-a="dvSel" data-id="'+esc(x.id)+'" data-dbl="dvOpen">'+
    '<span class="dv-name">'+kIcon(x)+'<b>'+esc(x.name)+'</b>'+((x.shared||[]).length?mi('group','sh-ic'):'')+((x.starredBy||[]).includes(myUid())?mif('star','star-ic'):'')+'</span>'+
    '<span class="muted hide-s">'+esc(x.legacy?x.src:ownerName(x))+'</span>'+
    '<span class="muted">'+fdate(x.updatedAt)+'</span>'+
    '<span class="muted hide-s">'+(x.kind==='folder'||x.kind==='doc'?'–':fsize(x.size))+'</span>'+
    '<span class="dv-act"><button class="nx-ib sm" data-a="dvMenu" data-id="'+esc(x.id)+'" aria-label="Weitere Aktionen">'+mi('more_vert')+'</button></span></div>';
}
function dCard(x){
  return '<div class="dv-card" tabindex="0" data-a="dvSel" data-id="'+esc(x.id)+'" data-dbl="dvOpen">'+
    '<div class="dc-h">'+kIcon(x,'sm')+'<b>'+esc(x.name)+'</b><button class="nx-ib sm" data-a="dvMenu" data-id="'+esc(x.id)+'" aria-label="Weitere Aktionen">'+mi('more_vert')+'</button></div>'+
    '<div class="dc-th">'+(x.kind==='doc'?'<div class="tpl-in">'+(x.html||'')+'</div>':'<span class="dc-big" style="color:'+KINDS[kindOf(x)].col+'">'+msvg(KINDS[kindOf(x)].ic,true)+'</span>')+'</div>'+
    '<div class="dc-f">'+ava(x.owner==='teacher'||!x.owner?{name:set().teacherName||'L',color:'#0b57d0'}:byId('students',x.owner),'xs')+'<span>'+(x.legacy?esc(short(x.src,28)):'Geändert: '+fdate(x.updatedAt))+'</span></div></div>';
}
function vDateien(){
  const dv = S.ui.dv; const list = dvList(); const folders = list.filter(x=>x.kind==='folder'), files = list.filter(x=>x.kind!=='folder');
  const canNew = dv.sec==='ablage';
  const types = [['alle','Typ'],['folder','Ordner'],['doc','Dokumente'],['pdf','PDFs'],['img','Bilder'],['file','Andere']];
  const canNew2 = isTeacher() ? dv.sec!=='papierkorb' : dv.sec==='ablage';
  const body = !list.length ? '<div class="nx-empty big">'+mi(dv.sec==='papierkorb'?'delete':dv.sec==='markiert'?'star':'cloud')+'<b>'+(dv.sec==='papierkorb'?'Der Papierkorb ist leer':dv.sec==='markiert'?'Keine markierten Dateien':dv.sec==='freigegeben'?'Noch nichts freigegeben':dv.folder?'Dieser Ordner ist leer':'Hier ist noch nichts')+'</b><span>'+(canNew?'Ziehe Dateien hierher oder nutze die Schaltfläche „Neu“.':dv.sec==='papierkorb'?'Gelöschte Dateien landen zuerst hier.':'')+'</span></div>'
    : dv.view==='grid'
      ? (folders.length?'<h3 class="dv-gh">Ordner</h3><div class="dv-folders">'+folders.map(x=>'<div class="dv-fold dv-ft'+(dv.sel===x.id?' sel':'')+'" tabindex="0" data-a="dvSel" data-id="'+esc(x.id)+'" data-dbl="dvOpen"><span class="dv-fart">'+folderSvg(x, 120)+'</span><span class="dv-fn"><b>'+esc(x.name)+'</b><small>'+(drive().filter(c=>c.parent===x.id&&!c.trashed).length)+' Elemente'+((x.shared||[]).length?' · geteilt':'')+'</small></span><button class="nx-ib sm" data-a="dvMenu" data-id="'+esc(x.id)+'" aria-label="Weitere Aktionen">'+mi('more_vert')+'</button></div>').join('')+'</div>':'')+
        (files.length?'<h3 class="dv-gh">Dateien</h3><div class="dv-cards">'+files.map(dCard).join('')+'</div>':'')
      : '<div class="dv-table" role="table"><div class="dv-tr dv-th" role="row"><span>Name '+mi('arrow_upward','sort-ic')+'</span><span class="hide-s">'+(dv.sec==='unterricht'?'Quelle':'Inhaber')+'</span><span>Zuletzt geändert</span><span class="hide-s">Dateigröße</span><span></span></div>'+list.map(dRow).join('')+'</div>';
  return '<div class="dv" data-drop="'+(canNew2?1:0)+'">'+driveTabs()+
    '<div class="dv-head">'+crumbs()+'<div class="dv-tools"><div class="seg-m" role="group" aria-label="Ansicht"><button class="'+(dv.view==='list'?'on':'')+'" data-a="dvView" data-v="list" aria-label="Listenansicht">'+(dv.view==='list'?mi('check','sm'):'')+mi('view_list')+'</button><button class="'+(dv.view==='grid'?'on':'')+'" data-a="dvView" data-v="grid" aria-label="Kachelansicht">'+(dv.view==='grid'?mi('check','sm'):'')+mi('grid_view')+'</button></div></div></div>'+
    '<div class="dv-chips">'+'<div class="chip-m'+(dv.type!=='alle'?' on':'')+'"><select data-a="dvType" aria-label="Typ">'+types.map(([v,n])=>'<option value="'+v+'"'+(dv.type===v?' selected':'')+'>'+n+'</option>').join('')+'</select>'+mi('arrow_drop_down')+'</div>'+
      (dv.sec==='papierkorb'&&list.length?'<span class="dv-note">Elemente im Papierkorb kannst du wiederherstellen oder endgültig löschen.</span>':'')+'</div>'+
    body+(S.ui.dvMenu?dvMenuHtml():'')+'</div>';
}
function dvMenuHtml(){
  const x = dItem(S.ui.dvMenu.id) || legacyFiles().find(l=>l.id===S.ui.dvMenu.id); if(!x) return '';
  const it = (a, icon, l, cls='') => '<button class="mn-i '+cls+'" data-a="'+a+'" data-id="'+esc(x.id)+'">'+mi(icon)+'<span>'+l+'</span></button>';
  const mine = !x.legacy && isMine(x); const st = (x.starredBy||[]).includes(myUid());
  const items = x.trashed ? it('dvRestore','history','Wiederherstellen')+it('dvPurge','delete_forever'in MS?'delete_forever':'delete','Endgültig löschen','bad')
    : it('dvOpen','open_in_new','Öffnen')+(x.kind!=='folder'&&!x.legacy?'':'')+(mine?it('dvRename','edit','Umbenennen'):'')+(mine?it('dvShare','person_add','Freigeben'):'')+(!x.legacy?it('dvStar', 'star', st?'Markierung entfernen':'Markieren'):'')+(x.path?it('dvDownload','download','Herunterladen'):'')+(mine?'<hr>'+it('dvTrash','delete','In den Papierkorb'):'');
  return '<div class="nx-ctx" style="left:'+S.ui.dvMenu.x+'px;top:'+S.ui.dvMenu.y+'px" role="menu">'+items+'</div>';
}
A.dvSec = el => { S.ui.dv = {...S.ui.dv, sec:el.dataset.s, folder:null, sel:null}; S.ui.dvMenu = null; if(S.route!=='dateien') location.hash = 'dateien'; else render(); };
A.dvView = el => { S.ui.dv.view = el.dataset.v; pref('dview', el.dataset.v); render(); };
A.dvOpenFolder = el => { S.ui.dv.folder = el.dataset.id || null; S.ui.dv.sel = null; render(); };
A.dvSel = (el, ev) => { if(ev.target.closest('[data-a=dvMenu]')) return; const id = el.dataset.id; const now = Date.now();
  if(S.ui.dv.sel===id && now-(S.ui._lastSel||0)<450){ A.dvOpen(el); return; } S.ui._lastSel = now; S.ui.dv.sel = id; S.ui.dvMenu = null;
  if(matchMedia('(pointer:coarse)').matches){ A.dvOpen(el); return; } document.querySelectorAll('.dv .sel').forEach(n=>n.classList.remove('sel')); el.classList.add('sel'); };
A.dvOpen = el => { const id = el.dataset.id; const x = dItem(id) || legacyFiles().find(l=>l.id===id); S.ui.dvMenu = null; if(!x) return;
  if(x.kind==='folder'){ S.ui.dv.folder = x.id; S.ui.dv.sel = null; if(S.ui.dv.sec!=='freigegeben') S.ui.dv.sec = 'ablage'; render(); return; }
  if(x.kind==='doc'){ S.ui.doc = x.id; location.hash = 'dokumente'; if(S.route==='dokumente') render(); return; }
  if(x.path) A.openFile({dataset:{p:x.path}}); };
A.dvMenu = (el, ev) => { ev.stopPropagation(); const r = el.getBoundingClientRect(); S.ui.dvMenu = {id:el.dataset.id, x:Math.min(r.left, innerWidth-260), y:Math.min(r.bottom+4, innerHeight-330)}; render(); };
document.addEventListener('click', ev => { if(S.ui.dvMenu && !ev.target.closest('.nx-ctx,[data-a=dvMenu]')){ S.ui.dvMenu = null; if(!ev.target.closest('[data-a]')) render(); } }, true);
document.addEventListener('contextmenu', ev => { const row = ev.target.closest('.dv [data-a=dvSel]'); if(!row) return; ev.preventDefault(); S.ui.dvMenu = {id:row.dataset.id, x:Math.min(ev.clientX, innerWidth-260), y:Math.min(ev.clientY, innerHeight-330)}; S.ui.dv.sel = row.dataset.id; render(); });
document.addEventListener('keydown', ev => { const row = ev.target.closest?.('.dv [data-a=dvSel]'); if(row && ev.key==='Enter'){ A.dvOpen(row); } });
A.dvNewFolder = () => { S.ui.pop = null; openM('dvName', {mode:'folder', name:'Unbenannter Ordner'}); };
A.dvRename = el => { const x = dItem(el.dataset.id); S.ui.dvMenu = null; render(); openM('dvName', {mode:'rename', id:x.id, name:x.name}); };
M.dvName = d => ({ title: d.mode==='folder'?'Neuer Ordner':'Umbenennen', body: inp('name', d.name, 'autofocus aria-label="Name" onfocus="this.select()"'), foot:'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="dvNameOk">'+(d.mode==='folder'?'Erstellen':'OK')+'</button>' });
A.dvNameOk = async () => { const d = S.m.d; const name = String(d.name||'').trim(); if(!name) return toast('Bitte gib einen Namen ein.');
  if(d.mode==='folder'){ if(await dSave({kind:'folder', name, parent:S.ui.dv.folder||null})){ closeM(); toast('Ordner erstellt'); } }
  else { const x = dItem(d.id); if(await dSave({...x, name})){ closeM(); toast('Umbenannt'); } } };
A.dvStar = async el => { const x = dItem(el.dataset.id); S.ui.dvMenu = null; const s = new Set(x.starredBy||[]); s.has(myUid())?s.delete(myUid()):s.add(myUid()); await save('drive', x.id, {...strip(x), starredBy:[...s]}); };
A.dvTrash = async el => { const x = dItem(el.dataset.id); S.ui.dvMenu = null; const kids = drive().filter(k=>k.parent===x.id); await dSave({...x, trashed:true}); for(const k of kids) await dSave({...k, trashed:true}); toast('„'+x.name+'“ wurde in den Papierkorb verschoben'); };
A.dvRestore = async el => { const x = dItem(el.dataset.id); S.ui.dvMenu = null; await dSave({...x, trashed:false, parent: x.parent && dItem(x.parent) && !dItem(x.parent).trashed ? x.parent : null}); toast('Wiederhergestellt'); };
A.dvPurge = el => { const x = dItem(el.dataset.id); S.ui.dvMenu = null; ask('Endgültig löschen?', '„'+x.name+'“ wird endgültig gelöscht. Das kann nicht rückgängig gemacht werden.', async()=>{ await del('drive', x.id); toast('Endgültig gelöscht'); }); };
A.dvDownload = el => { const x = dItem(el.dataset.id) || legacyFiles().find(l=>l.id===el.dataset.id); S.ui.dvMenu = null; if(x?.path) A.openFile({dataset:{p:x.path}}); };
A.dvShare = el => { const x = dItem(el.dataset.id); S.ui.dvMenu = null; render(); openM('dvShare', {id:x.id, name:x.name, shared:[...(x.shared||[])]}); };
M.dvShare = d => ({ title:'„'+esc(d.name)+'“ freigeben', body:
  '<div class="sh-sec"><h3>Personen mit Zugriff</h3><div class="sh-list"><div class="sh-p">'+ava({name:set().teacherName||'Lehrkraft',color:'#0b57d0'},'sm')+'<div class="grow"><b>'+esc(set().teacherName||'Lehrkraft')+' (ich)</b><span class="muted small">Eigentümer</span></div></div>'+
    d.shared.map(id=>{ const s = byId('students',id); return s?'<div class="sh-p">'+ava(s,'sm')+'<div class="grow"><b>'+esc(s.name)+'</b><span class="muted small">Klasse '+esc(s.klasse)+' · Betrachter</span></div><button class="nx-ib sm" data-a="multiToggle" data-k="shared" data-v="'+esc(id)+'" aria-label="Zugriff entfernen">'+mi('close')+'</button></div>':''; }).join('')+'</div></div>'+
  '<div class="sh-sec"><h3>Personen hinzufügen</h3>'+studPick('shared', d.shared)+'</div>'+
  '<div class="sh-sec"><h3>Allgemeiner Zugriff</h3><div class="sh-p">'+mi('lock','sh-lock')+'<div class="grow"><b>Eingeschränkt</b><span class="muted small">Nur Personen mit Zugriff können das Element öffnen</span></div></div></div>',
  foot:'<button class="btn primary" data-a="dvShareOk">Fertig</button>' });
A.dvShareOk = async () => { const d = S.m.d; const x = dItem(d.id); const add = d.shared.filter(id=>!(x.shared||[]).includes(id));
  const apply = async (it) => { await dSave({...it, shared:d.shared}); for(const k of drive().filter(k=>k.parent===it.id)) await apply(k); };
  await apply(x); if(add.length) await notifyMany(add, (x.kind==='folder'?'Ordner':'Datei')+' freigegeben: '+x.name, 'dateien', 'file'); closeM(); toast('Freigabe gespeichert'); };
A.dvType = () => {};
document.addEventListener('change', e => { const el = e.target;
  if(el.dataset?.a==='dvType'){ S.ui.dv.type = el.value; render(); }
  if(el.dataset?.a==='dvUpload'){ S.ui.pop = null; dvUpload([...el.files]); el.value=''; } });
async function dvUpload(files){
  if(!files.length) return; if(S.route!=='dateien'){ S.ui.dv = {...S.ui.dv, sec:'ablage', folder:null}; location.hash = 'dateien'; }
  const parent = S.ui.dv.folder||null; let ok = 0;
  toast(files.length===1 ? '„'+files[0].name+'“ wird hochgeladen …' : files.length+' Dateien werden hochgeladen …');
  for(const f of files){ if(f.size>25*1048576){ toast('„'+f.name+'“ ist größer als 25 MB.'); continue; }
    try{ const r = await KD.uploadFile(f); if(await dSave({kind:'file', name:f.name, path:r.path, mime:f.type, size:f.size, parent})) ok++; }catch(e){ toast('„'+f.name+'“ konnte nicht hochgeladen werden.'); } }
  if(ok) toast(ok===1?'1 Datei hochgeladen':ok+' Dateien hochgeladen');
}
['dragover','drop'].forEach(t => document.addEventListener(t, e => { const z = e.target.closest?.('.dv[data-drop="1"]'); if(!z) return; e.preventDefault(); if(t==='drop') dvUpload([...e.dataTransfer.files]); }));

/* ---------- DOKUMENTE (Google-Docs-Aufbau) ---------- */
const DOC_TPL = [
  {id:'leer', n:'Leeres Dokument', html:''},
  {id:'ab', n:'Arbeitsblatt', html:'<h1>Arbeitsblatt</h1><p><b>Name:</b> ____________________ &nbsp; <b>Datum:</b> __________</p><h2>Aufgabe 1</h2><p>&nbsp;</p><h2>Aufgabe 2</h2><p>&nbsp;</p><h2>Aufgabe 3</h2><p>&nbsp;</p>'},
  {id:'protokoll', n:'Protokoll', html:'<h1>Protokoll</h1><p><b>Datum:</b> &nbsp; <b>Ort:</b> &nbsp; <b>Anwesend:</b></p><h2>Tagesordnung</h2><ol><li>&nbsp;</li></ol><h2>Ergebnisse</h2><p>&nbsp;</p><h2>Nächste Schritte</h2><ul><li>&nbsp;</li></ul>'},
  {id:'referat', n:'Referat', html:'<h1>Titel des Referats</h1><p><i>Name · Fach · Datum</i></p><h2>Einleitung</h2><p>&nbsp;</p><h2>Hauptteil</h2><p>&nbsp;</p><h2>Fazit</h2><p>&nbsp;</p><h2>Quellen</h2><ol><li>&nbsp;</li></ol>'},
  {id:'brief', n:'Brief', html:'<p>Absender<br>Straße<br>PLZ Ort</p><p>&nbsp;</p><p>Empfänger<br>Straße<br>PLZ Ort</p><p style="text-align:right">Ort, Datum</p><h3>Betreff</h3><p>Sehr geehrte Damen und Herren,</p><p>&nbsp;</p><p>Mit freundlichen Grüßen</p>'},
  {id:'lernplan', n:'Lernplan', html:'<h1>Lernplan</h1><p><b>Ziel:</b> &nbsp;</p><table><tr><th>Tag</th><th>Thema</th><th>Erledigt</th></tr><tr><td>Mo</td><td></td><td></td></tr><tr><td>Di</td><td></td><td></td></tr><tr><td>Mi</td><td></td><td></td></tr><tr><td>Do</td><td></td><td></td></tr><tr><td>Fr</td><td></td><td></td></tr></table>'}
];
const tplThumb = t => '<div class="tpl-page">'+(t.html?'<div class="tpl-in">'+t.html+'</div>':'<span class="tpl-plus">'+msvg('add')+'</span>')+'</div>';
function vDokumente(){
  if(S.ui.doc){ const d = dItem(S.ui.doc); if(d) return docEditor(d); S.ui.doc = null; }
  const docs = drive().filter(x=>x.kind==='doc' && !x.trashed && (isMine(x) || (x.shared||[]).includes(S.session?.id))).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
  const own = S.ui.docOwn||'alle'; const shown = docs.filter(x=>own==='alle' || (own==='ich'?isMine(x):!isMine(x)));
  const canCreate = isTeacher();
  return '<div class="dh">'+
    (canCreate?'<section class="dh-tpl"><div class="dh-tpl-in"><div class="dh-row"><h2>Neues Dokument erstellen</h2></div><div class="tpl-strip">'+DOC_TPL.map(t=>'<button class="tpl" data-a="docNew" data-t="'+t.id+'">'+tplThumb(t)+'<span>'+t.n+'</span></button>').join('')+'</div></div></section>':'')+
    '<section class="dh-list"><div class="dh-row"><h2>Letzte Dokumente</h2><div class="chip-m"><select data-a="docOwn" aria-label="Inhaber">'+[['alle','Inhaber: alle'],['ich','Eigene'],['andere','Nicht eigene']].map(([v,n])=>'<option value="'+v+'"'+(own===v?' selected':'')+'>'+n+'</option>').join('')+'</select>'+mi('arrow_drop_down')+'</div></div>'+
    (shown.length?'<div class="dh-grid">'+shown.map(x=>'<div class="dh-doc" tabindex="0" data-a="docOpen" data-id="'+esc(x.id)+'"><div class="dh-th"><div class="tpl-in">'+(x.html||'')+'</div></div><div class="dh-meta"><b>'+esc(x.name)+'</b><div class="dh-sub">'+mif('description','c-doc')+((x.shared||[]).length?mi('group','sm'):'')+'<span>'+(isMine(x)?'Geändert ':'Geteilt · ')+fdate(x.updatedAt)+'</span><button class="nx-ib sm" data-a="dvMenu" data-id="'+esc(x.id)+'" aria-label="Weitere Aktionen">'+mi('more_vert')+'</button></div></div></div>').join('')+'</div>'
      :'<div class="nx-empty big">'+mif('description')+'<b>Noch keine Dokumente</b><span>'+(canCreate?'Wähle oben eine Vorlage, um ein Dokument zu erstellen.':'Sobald deine Lehrkraft ein Dokument mit dir teilt, erscheint es hier.')+'</span></div>')+
    '</section>'+(S.ui.dvMenu?dvMenuHtml():'')+'</div>';
}
document.addEventListener('change', e => { if(e.target.dataset?.a==='docOwn'){ S.ui.docOwn = e.target.value; render(); } });
A.docOwn = () => {};
A.docNew = async el => { S.ui.pop = null; if(!isTeacher()) return toast('Dokumente legt deine Lehrkraft an und teilt sie mit dir.');
  const t = DOC_TPL.find(x=>x.id===(el.dataset?.t||'leer')) || DOC_TPL[0];
  const id = await dSave({kind:'doc', name: t.id==='leer'?'Unbenanntes Dokument':t.n, html:t.html, text:'', parent:S.route==='dateien'&&S.ui.dv.sec==='ablage'?S.ui.dv.folder:null});
  if(id){ S.ui.doc = id; if(S.route!=='dokumente') location.hash = 'dokumente'; else render(); } };
A.docOpen = (el, ev) => { if(ev?.target.closest('[data-a=dvMenu]')) return; S.ui.doc = el.dataset.id; render(); window.scrollTo(0,0); };
A.docBack = () => { docFlush(); S.ui.doc = null; render(); };
const FONTS = [['Google Sans Flex','Google Sans'],['Georgia','Georgia'],['Arial','Arial'],['Times New Roman','Times New Roman'],['Courier New','Courier New']];
function docEditor(d){
  const ro = !isMine(d);
  const tb = (cmd, icon, label, val) => '<button class="tb-b" data-a="docCmd" data-c="'+cmd+'"'+(val?' data-v="'+val+'"':'')+' aria-label="'+label+'" title="'+label+'">'+mi(icon)+'</button>';
  return '<div class="de'+(ro?' ro':'')+'">'+
    '<header class="de-top"><button class="nx-ib" data-a="docBack" aria-label="Zurück zu Dokumente">'+mi('arrow_back')+'</button>'+mif('description','de-logo c-doc')+
      '<div class="de-tt"><input class="de-title" id="doc-title" value="'+esc(d.name)+'" aria-label="Dokumenttitel" '+(ro?'readonly':'')+'><div class="de-menu">'+['Datei','Bearbeiten','Ansicht','Einfügen','Format','Tools','Hilfe'].map(m=>'<button data-a="docMenu" data-m="'+m+'">'+m+'</button>').join('')+'<span class="de-saved" id="doc-saved">'+(ro?'Nur Lesezugriff':'Alle Änderungen gespeichert')+'</span></div></div>'+
      '<span class="sp"></span>'+(ro?'':'<button class="de-share" data-a="dvShare" data-id="'+esc(d.id)+'">'+mi('lock')+'Freigeben</button>')+'</header>'+
    (ro?'':'<div class="de-tb" role="toolbar" aria-label="Formatierung">'+
      tb('undo','undo','Rückgängig')+tb('redo','redo','Wiederholen')+tb('print','print','Drucken')+'<span class="tb-sep"></span>'+
      '<select class="tb-s" data-a="docBlock" aria-label="Absatzformat"><option value="p">Normaler Text</option><option value="h1">Titel</option><option value="h2">Überschrift 1</option><option value="h3">Überschrift 2</option></select><span class="tb-sep"></span>'+
      '<select class="tb-s" data-a="docFont" aria-label="Schriftart">'+FONTS.map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')+'</select><span class="tb-sep"></span>'+
      tb('bold','format_bold','Fett (Strg+B)')+tb('italic','format_italic','Kursiv (Strg+I)')+tb('underline','format_underlined','Unterstrichen (Strg+U)')+'<label class="tb-b" title="Textfarbe">'+mi('format_color_text')+'<input type="color" data-a="docColor" aria-label="Textfarbe"></label><span class="tb-sep"></span>'+
      tb('link','link','Link einfügen')+tb('table','table','Tabelle einfügen')+tb('hr','horizontal_rule','Trennlinie')+'<span class="tb-sep"></span>'+
      tb('justifyLeft','format_align_left','Linksbündig')+tb('justifyCenter','format_align_center','Zentriert')+tb('justifyRight','format_align_right','Rechtsbündig')+'<span class="tb-sep"></span>'+
      tb('insertUnorderedList','format_list_bulleted','Aufzählung')+tb('insertOrderedList','format_list_numbered','Nummerierte Liste')+tb('checklist','checklist','Checkliste')+
    '</div>')+
    '<div class="de-canvas"><div class="de-page" id="doc-page" '+(ro?'':'contenteditable="true"')+' spellcheck="true" lang="de" aria-label="Dokumentinhalt">'+(d.html||'<p><br></p>')+'</div></div>'+
  '</div>';
}
let docTimer = null;
function docFlush(){ clearTimeout(docTimer); const pg = $('#doc-page'), d = S.ui.doc && dItem(S.ui.doc); if(!pg || !d || !isMine(d)) return; const html = pg.innerHTML, name = $('#doc-title')?.value.trim() || 'Unbenanntes Dokument';
  if(html===d.html && name===d.name) return; d.html = html; d.name = name; dSave({...d, html, name, text:pg.innerText.slice(0,400)}).then(ok=>{ const s = $('#doc-saved'); if(s) s.textContent = ok?'Alle Änderungen gespeichert':'Nicht gespeichert – keine Verbindung'; }); }
document.addEventListener('input', e => { if(e.target.id==='doc-page' || e.target.id==='doc-title'){ const s = $('#doc-saved'); if(s) s.textContent = 'Wird gespeichert …'; clearTimeout(docTimer); docTimer = setTimeout(docFlush, 900); } });
window.addEventListener('beforeunload', () => docFlush());
A.docCmd = el => { const c = el.dataset.c; const pg = $('#doc-page'); if(!pg) return; pg.focus();
  if(c==='print'){ window.print(); return; }
  if(c==='link'){ const u = prompt('Link-Adresse (https://…)'); if(u && /^https?:\/\//i.test(u)) document.execCommand('createLink', false, u); }
  else if(c==='table'){ document.execCommand('insertHTML', false, '<table><tr><th>&nbsp;</th><th>&nbsp;</th><th>&nbsp;</th></tr><tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr><tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr></table><p><br></p>'); }
  else if(c==='hr') document.execCommand('insertHorizontalRule');
  else if(c==='checklist') document.execCommand('insertHTML', false, '<ul class="ck"><li>&nbsp;</li></ul>');
  else document.execCommand(c);
  docTimer = setTimeout(docFlush, 600); };
document.addEventListener('change', e => { const a = e.target.dataset?.a; if(!a) return; const pg = $('#doc-page'); if(!pg) return;
  if(a==='docBlock'){ pg.focus(); document.execCommand('formatBlock', false, e.target.value); docTimer = setTimeout(docFlush, 600); }
  if(a==='docFont'){ pg.focus(); document.execCommand('fontName', false, e.target.value); docTimer = setTimeout(docFlush, 600); }
  if(a==='docColor'){ pg.focus(); document.execCommand('foreColor', false, e.target.value); docTimer = setTimeout(docFlush, 600); } });
document.addEventListener('click', e => { const li = e.target.closest('#doc-page ul.ck > li'); if(li && e.offsetX < 0){ li.classList.toggle('done'); docTimer = setTimeout(docFlush, 300); } });
A.docMenu = el => { const m = el.dataset.m; if(m==='Datei') openM('docFile', {id:S.ui.doc}); else if(m==='Hilfe') openM('docHelp', {}); else toast('Nutze die Werkzeugleiste unter dem Titel.'); };
M.docFile = d => { const x = dItem(d.id); return { title:'Datei', body:'<div class="mn-list">'+
  '<button class="mn-i" data-a="docNew">'+mi('add')+'<span>Neues Dokument</span></button>'+
  '<button class="mn-i" data-a="dvShare" data-id="'+esc(x.id)+'">'+mi('person_add')+'<span>Freigeben</span></button>'+
  '<button class="mn-i" data-a="docPrint">'+mi('print')+'<span>Drucken / als PDF speichern</span></button>'+
  '<button class="mn-i" data-a="docDownload">'+mi('download')+'<span>Herunterladen (.html für Word)</span></button>'+
  '<button class="mn-i bad" data-a="dvTrash" data-id="'+esc(x.id)+'">'+mi('delete')+'<span>In den Papierkorb</span></button></div>' }; };
M.docHelp = () => ({ title:'Tastenkürzel', body:'<table class="kbd">'+[['Fett','Strg + B'],['Kursiv','Strg + I'],['Unterstrichen','Strg + U'],['Rückgängig','Strg + Z'],['Wiederholen','Strg + Y'],['Drucken','Strg + P']].map(([a,b])=>'<tr><td>'+a+'</td><td><kbd>'+b+'</kbd></td></tr>').join('')+'</table>' });
A.docPrint = () => { closeM(); setTimeout(()=>window.print(), 100); };
A.docDownload = () => { closeM(); const d = dItem(S.ui.doc); const html = '<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>'+esc(d.name)+'</title></head><body>'+d.html+'</body></html>'; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html],{type:'application/msword'})); a.download = d.name.replace(/[\\/:*?"<>|]+/g,'_')+'.doc'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href), 2000); };

/* ---------- KURSE (Aufbau wie Cisco-NetAcad-Katalog) ---------- */
const courseProg = c => { if(isTeacher()) return null; const p = prog(S.session.id); const ls = c.lessons||[]; const done = ls.filter(l=>(p.stars?.[lessonKey(c,l)]||0)>0).length; return {done, total:ls.length, stars:courseStars(c,p), max:ls.length*3}; };
const levelLabel = c => (!c.klasse||c.klasse==='alle') ? 'Alle Klassen' : 'Klasse '+c.klasse;
function cCover(c, big){ const col = fcov(c.fach); return '<div class="ncc-img'+(big?' big':'')+'" style="--cc:'+col+'"><span class="ncc-g">'+esc(fg(c.fach))+'</span><span class="ncc-lv">'+esc(levelLabel(c))+'</span>'+((c.lessons||[]).some(l=>l.test)?'<span class="ncc-ver">mit Test</span>':'')+'</div>'; }
function cCard(c){
  const pr = courseProg(c); const n = (c.lessons||[]).length; const q = (c.lessons||[]).reduce((a,l)=>a+(l.questions||[]).length,0);
  return '<article class="ncc"><button class="ncc-hit" data-a="openCourse" data-id="'+esc(c.id)+'" aria-label="'+esc(c.title)+' öffnen"></button>'+cCover(c)+
    '<div class="ncc-body"><div class="ncc-type">'+mi('menu_book','sm')+'<span>Kurs · '+esc(c.fach||'')+'</span>'+(c.draft&&isTeacher()?'<span class="ncc-draft">Entwurf</span>':'')+'</div><h3 class="ncc-t">'+esc(c.title)+'</h3><p class="ncc-d">'+esc(c.desc||'')+'</p>'+
    '<div class="ncc-f"><span>'+mi('schedule','sm')+n+' Blätter</span><span>'+mi('quiz','sm')+q+' Aufgaben</span>'+(pr?'<span class="ncc-pr">'+(pr.done===pr.total&&pr.total?mif('check_circle','sm ok'):'')+pr.done+'/'+pr.total+'</span>':(c.studentIds?.length?'<span>'+mi('group','sm')+c.studentIds.length+'</span>':'<span>'+mi('lock','sm')+'Frei</span>'))+'</div>'+
    (pr&&pr.total?'<div class="ncc-bar"><i style="width:'+(pr.done/pr.total*100)+'%"></i></div>':'')+'</div></article>';
}
function vKurse(){
  if(S.ui.course) return vCourse();
  const t = isTeacher(); const cat = S.ui.cat; const all = myCourses();
  const fs = FAECHER.filter(f=>all.some(c=>c.fach===f));
  const ks = [...new Set(all.map(c=>c.klasse).filter(k=>k&&k!=='alle'))].sort((a,b)=>a-b);
  let cs = all.filter(c=>(cat.fach==='Alle'||c.fach===cat.fach) && (cat.klasse==='alle'||c.klasse===cat.klasse||c.klasse==='alle'));
  if(!t && cat.typ!=='alle') cs = cs.filter(c=>{ const p = courseProg(c); return cat.typ==='offen' ? p.done===0 : cat.typ==='laufend' ? p.done>0&&p.done<p.total : p.total&&p.done===p.total; });
  cs.sort((a,b)=>(a.order||999)-(b.order||999) || String(a.title).localeCompare(String(b.title),'de'));
  const feat = !t ? cs.find(c=>{ const p = courseProg(c); return p.done>0 && p.done<p.total; }) || cs[0] : cs[0];
  const secs = (cat.fach==='Alle' ? fs : [cat.fach]).map(f=>[f, cs.filter(c=>c.fach===f)]).filter(([,l])=>l.length);
  const check = (k, v, label, cur) => '<label class="nc-chk"><input type="radio" name="'+k+'" data-a="catSet" data-k="'+k+'" value="'+esc(v)+'"'+(cur===v?' checked':'')+'><span>'+esc(label)+'</span></label>';
  return '<div class="nc">'+
    '<aside class="nc-side"><nav class="nc-bc"><a href="#start">Startseite</a>'+mi('chevron_right','sm')+'<span>Kurskatalog</span></nav><h1 class="nc-h1">Kurskatalog</h1>'+
      '<h2 class="nc-h2">'+mi('grid_view')+'Fächer</h2><ul class="nc-subj"><li><button class="'+(cat.fach==='Alle'?'on':'')+'" data-a="catFach" data-f="Alle">Alle Fächer</button></li>'+fs.map(f=>'<li><button class="'+(cat.fach===f?'on':'')+'" data-a="catFach" data-f="'+esc(f)+'">'+esc(f)+'</button></li>').join('')+'</ul>'+
      '<h2 class="nc-h2">'+mi('filter_list')+'Filter</h2>'+
      '<fieldset class="nc-fs"><legend>Klasse</legend>'+check('klasse','alle','Alle Klassen',cat.klasse)+ks.map(k=>check('klasse',k,'Klasse '+k,cat.klasse)).join('')+'</fieldset>'+
      (!t?'<fieldset class="nc-fs"><legend>Fortschritt</legend>'+[['alle','Alle'],['offen','Nicht begonnen'],['laufend','Begonnen'],['fertig','Abgeschlossen']].map(([v,n])=>check('typ',v,n,cat.typ)).join('')+'</fieldset>':'')+
    '</aside>'+
    '<div class="nc-main">'+
      (feat||t?'<div class="nc-top"><h2 class="nc-sec">'+(t?'Empfohlen':'Weiterlernen')+'</h2>'+(t?'<button class="nx-btn filled" data-a="newCourse">'+mi('add')+'Kurs erstellen</button>':'')+'</div>':'')+
      (feat?'<div class="nc-feat"><button class="ncc-hit" data-a="openCourse" data-id="'+esc(feat.id)+'" aria-label="'+esc(feat.title)+'"></button>'+cCover(feat)+'<div class="nf-b"><div class="ncc-type">'+mi('menu_book','sm')+'<span>Kurs · '+esc(feat.fach)+'</span></div><b class="nf-t">'+esc(feat.title)+'</b><p class="ncc-d">'+esc(feat.desc||'')+'</p><span class="nf-more">'+(t?'Mehr erfahren':'Weiterlernen')+mi('chevron_right','sm')+'</span></div></div>':'')+
      (all.length?'<h2 class="nc-sec big">Katalog durchsuchen</h2>':'')+
      (secs.length?secs.map(([f,l])=>'<section class="nc-row"><div class="nr-h"><h3>'+esc(f)+'</h3><span class="nr-sep"></span><button class="nr-all" data-a="catFach" data-f="'+esc(f)+'">Alle anzeigen</button></div><div class="nr-track">'+(cat.fach==='Alle'&&!t?l.slice(0,4):l).map(cCard).join('')+'</div>'+(cat.fach==='Alle'&&l.length>4?'<button class="nr-more" data-a="catFach" data-f="'+esc(f)+'">Alle '+l.length+' Kurse in '+esc(f)+' anzeigen'+mi('chevron_right','sm')+'</button>':'')+'</section>').join('')
        :'<div class="nx-empty big">'+mi('menu_book')+(all.length?'<b>Keine Kurse gefunden</b><span>Ändere die Filter.</span>':'<b>Noch keine Kurse</b><span>'+(t?'Erstelle deinen ersten Kurs.':'Sobald deine Lehrkraft dir einen Kurs zuweist, erscheint er hier.')+'</span>')+'</div>')+
    '</div></div>';
}
A.catFach = el => { S.ui.cat.fach = el.dataset.f; render(); };
A.catSet = () => {};
document.addEventListener('change', e => { if(e.target.dataset?.a==='catSet'){ S.ui.cat[e.target.dataset.k] = e.target.value; render(); } });
A.catScroll = el => { const tr = el.closest('.nc-row').querySelector('.nr-track'); tr.scrollBy({left: Number(el.dataset.d)*tr.clientWidth*0.9, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}); };
function vCourse(){
  const c = byId('courses',S.ui.course); if(!c){ S.ui.course = null; return vKurse(); }
  const t = isTeacher(); const p = t ? {stars:{},best:{}} : prog(S.session.id); const pr = courseProg(c);
  const ls = c.lessons||[]; const q = ls.reduce((a,l)=>a+(l.questions||[]).length,0); const hasTest = ls.some(l=>l.test);
  const next = t ? 0 : Math.max(0, ls.findIndex(l=>!(p.stars?.[lessonKey(c,l)]>0))); const tab = S.ui.ctab||'lehrplan';
  const stat = (icon, label) => '<div class="ncs">'+mi(icon)+'<b>'+label+'</b></div>';
  const lehrplan = ls.length ? '<ol class="ncl">'+ls.map((l,i)=>{ const st = p.stars?.[lessonKey(c,l)]||0; const lock = !lessonUnlocked(c,i,p); const best = p.best?.[lessonKey(c,l)]; const isT = l.test||/test|bist du fit/i.test(l.title);
      return '<li class="ncl-i'+(lock?' lock':'')+'"><span class="ncl-n">'+(isT?'T':i+1)+'</span><div class="ncl-b"><b>'+esc(l.title)+'</b><span class="muted">'+(isT?'Test':'Arbeitsblatt')+' · '+(l.questions||[]).length+' Aufgaben · '+lessonMax(l)+' Punkte'+(best!=null?' · Bestwert '+best+' %':'')+'</span></div>'+(t?'':'<span class="ncl-st">'+stars(st)+'</span>')+'<button class="nx-btn '+(lock?'tonal':'outlined')+' sm" data-a="'+(lock?'locked':'play')+'" data-i="'+i+'">'+(lock?mi('lock','sm')+'Gesperrt':st?'Wiederholen':'Starten')+'</button></li>'; }).join('')+'</ol>' : '<div class="nx-empty">'+mi('menu_book')+'<b>Noch keine Blätter</b><span>Füge im Bearbeiten-Modus Arbeitsblätter hinzu.</span></div>';
  const ziele = '<ul class="ncz">'+ls.filter(l=>!l.test).map(l=>'<li>'+mi('check','sm ok')+esc(l.title)+'</li>').join('')+'</ul>';
  return '<div class="ncd">'+
    '<div class="ncd-l"><nav class="nc-bc"><button data-a="closeCourse">Katalog</button>'+mi('chevron_right','sm')+'<span>'+esc(c.title)+'</span></nav>'+
      '<div class="ncd-prov"><span class="ncd-type">'+esc(c.fach||'Kurs')+'</span></div><h1 class="ncd-h1">'+esc(c.title)+'</h1>'+(c.desc?'<p class="ncd-d">'+esc(c.desc)+'</p>':'')+
      '<div class="ncd-box"><div class="ncd-tabs"><div class="on">'+mi('menu_book')+'<div><b>Selbstlernen</b><span>Arbeitsblätter im eigenen Tempo</span></div></div><div>'+mi('school')+'<div><b>Mit Lehrkraft</b><span>Im Unterricht besprochen</span></div></div></div>'+
        '<div class="ncd-cta">'+(t?'<button class="nx-btn green" data-a="editCourse" data-id="'+esc(c.id)+'">'+mi('edit','sm')+'Kurs bearbeiten</button><button class="nx-btn outlined" data-a="courseProgress" data-id="'+esc(c.id)+'">'+mi('monitoring','sm')+'Fortschritt</button><span class="ncd-n">'+(c.studentIds?.length?c.studentIds.length+' Schüler zugewiesen':'Für alle freigegeben')+'</span>'
          :(ls.length?'<button class="nx-btn green" data-a="play" data-i="'+next+'">'+(pr.done?'Weiterlernen':'Kurs starten')+'</button>':'')+'<span class="ncd-n">'+pr.done+' von '+pr.total+' Blättern · '+pr.stars+' von '+pr.max+' Sternen</span>')+'</div></div>'+
    '</div>'+
    '<div class="ncd-r">'+cCover(c,true)+'<div class="ncd-stats">'+stat('lock_open' in MS?'lock_open':'lock','Frei')+stat('schedule',ls.length+' Blätter')+stat('signal_cellular_alt' in MS?'signal_cellular_alt':'bar_chart',esc(levelLabel(c)))+stat('quiz',q+' Aufgaben')+stat(hasTest?'workspace_premium':'task_alt',hasTest?'Mit Test':'Übungen')+stat('school',esc(c.fach||''))+'</div></div>'+
    '<div class="ncd-under"><div class="ncd-nav" role="tablist">'+[['lehrplan','Lehrplan'],['ziele','Lernziele'],['ueber','Überblick']].map(([k,n])=>'<button role="tab" aria-selected="'+(tab===k)+'" class="'+(tab===k?'on':'')+'" data-a="ctab" data-t="'+k+'">'+n+'</button>').join('')+'</div>'+
      (tab==='lehrplan'?lehrplan:tab==='ziele'?ziele:'<div class="ncd-txt"><p>'+esc(c.desc||'Dieser Kurs besteht aus Arbeitsblättern mit Merkkasten und Übungen vom Leichten zum Schweren.')+'</p><p>Jedes Blatt beginnt mit einem Merkkasten. Danach folgen Übungen, die sofort ausgewertet werden. Für jedes Blatt gibt es bis zu drei Sterne; das nächste Blatt wird freigeschaltet, sobald das vorige bearbeitet ist.</p></div>')+'</div>'+
  '</div>';
}
A.ctab = el => { S.ui.ctab = el.dataset.t; render(); };

/* ---------- PROFIL ---------- */
function vProfil(){
  const t = isTeacher(); const s = t ? null : me(); const who = t ? {name:set().teacherName||'Lehrkraft', color:'#0b57d0'} : s;
  const row = (k, v, act) => '<div class="pf-r"><span class="pf-k">'+k+'</span><span class="pf-v">'+v+'</span>'+(act||'<span></span>')+'</div>';
  const grp = t ? [] : groups().filter(g=>(g.memberIds||[]).includes(s.id));
  const hs = t ? null : hwStats(s.id); const p = t ? null : prog(s.id);
  return '<div class="pg">'+
    '<div class="pf-hero">'+ava(who,'xxl')+'<h1>'+esc(who.name)+'</h1><p>'+(t?'Lehrkraft · Administrator von teachIO':'Schüler · Klasse '+esc(s.klasse))+'</p></div>'+
    '<section class="pg-card"><h2>Persönliche Daten</h2><p class="pg-sub">Diese Angaben sehen deine Lehrkraft'+(t?' und deine Schüler':'')+' in teachIO.</p>'+
      row('Name', esc(who.name), t?'<button class="nx-ib" data-a="pfEditName" aria-label="Name bearbeiten">'+mi('edit')+'</button>':'')+
      row('Benutzername', t?'Lehrkraft-Zugang':esc(s.username||'–'))+
      row('Rolle', t?'Lehrkraft (alle Rechte)':'Schüler')+
      (t?'':row('Klasse', esc(s.klasse||'–'))+row('Schule', esc(s.schule||'–'))+row('Gruppen', grp.length?grp.map(g=>'<span class="nx-chip">'+esc(g.name)+'</span>').join(' '):'–'))+
      row('Profilfarbe', '<span class="pf-col" style="background:'+esc(who.color||'#6b7280')+'"></span>')+
    '</section>'+
    '<section class="pg-card"><h2>Sicherheit</h2><p class="pg-sub">Schütze deinen Zugang mit einem eigenen, sicheren Passwort.</p>'+
      row('Passwort', '••••••••', '<button class="nx-btn outlined sm" data-a="pfPw">Ändern</button>')+
      row('Anmeldung', 'Benutzername und Passwort')+
    '</section>'+
    (t?'':'<section class="pg-card"><h2>Mein Lernstand</h2><div class="pf-kpi"><div><b>'+(p.xp||0)+'</b><span>Punkte</span></div><div><b>'+coursesFor(s).reduce((a,c)=>a+courseStars(c,p),0)+'</b><span>Sterne</span></div><div><b>'+hs.done+'/'+hs.total+'</b><span>Hausaufgaben erledigt</span></div><div><b>'+streak(p)+'</b><span>Tage in Folge</span></div></div></section>')+
    '<section class="pg-card"><h2>Daten & Datenschutz</h2>'+row('Meine Daten', 'Alle über dich gespeicherten Daten als Datei', '<button class="nx-btn outlined sm" data-a="pfExport">Herunterladen</button>')+''+'</section>'+
  '</div>';
}
A.pfEditName = () => openM('settings', {teacherName:set().teacherName||'', pw:'', pw2:''});
A.pfPw = () => openM('pw', {pw:'', pw2:''});
M.pw = d => ({ title:'Passwort ändern', body: fld('Neues Passwort', inp('pw', d.pw, 'type="password" autocomplete="new-password" autofocus'), 'Mindestens 8 Zeichen. Nutze kein Passwort, das du schon woanders verwendest.')+fld('Neues Passwort bestätigen', inp('pw2', d.pw2, 'type="password" autocomplete="new-password"')),
  foot:'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="pwOk">Passwort ändern</button>' });
A.pwOk = async () => { const d = S.m.d; if(String(d.pw).length<8) return toast('Das Passwort braucht mindestens 8 Zeichen.'); if(d.pw!==d.pw2) return toast('Die Passwörter stimmen nicht überein.');
  try{ await KD.changeOwnPassword(d.pw); closeM(); toast('Passwort geändert'); }catch(e){ toast('Passwort konnte nicht geändert werden.'); } };
A.pfExport = () => { const t = isTeacher(); const out = t ? Object.fromEntries(COLS.map(c=>[c, data(c)])) : { profil: me(), fortschritt: prog(S.session.id), hausaufgaben: hwFor(S.session.id), abgaben: data('hwstatus').filter(x=>x.studentId===S.session.id), klausuren: examsFor(S.session.id), dateien: drive().filter(x=>x.owner===S.session.id) };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out,null,2)],{type:'application/json'})); a.download = 'nexus-meine-daten-'+today()+'.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),2000); toast('Export erstellt'); };

/* ---------- EINSTELLUNGEN ---------- */
function vEinstellungen(){
  const th = pref('theme')||'system', fsz = pref('fsize')||'normal', mot = pref('motion')||'system';
  const radio = (k, v, label, cur, sub) => '<label class="st-opt"><input type="radio" name="'+k+'" data-a="stSet" data-k="'+k+'" value="'+v+'"'+(cur===v?' checked':'')+'><span><b>'+label+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span></label>';
  const sw = (k, label, sub) => { const on = pref(k)!=='0'; return '<label class="st-sw"><span><b>'+label+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span><input type="checkbox" role="switch" data-a="stSw" data-k="'+k+'"'+(on?' checked':'')+'><i></i></label>'; };
  return '<div class="pg"><h1 class="pg-h1">Einstellungen</h1>'+
    '<section class="pg-card"><h2>Darstellung</h2><div class="st-grid">'+radio('theme','system','Wie Gerät',th,'Folgt dem hellen oder dunklen Modus deines Geräts')+radio('theme','light','Hell',th)+radio('theme','dark','Dunkel',th)+'</div></section>'+
    '<section class="pg-card"><h2>Barrierefreiheit</h2><h3 class="st-h3">Schriftgröße</h3><div class="st-grid">'+radio('fsize','normal','Normal',fsz)+radio('fsize','gross','Groß',fsz)+radio('fsize','sehrgross','Sehr groß',fsz)+'</div>'+
      '<h3 class="st-h3">Bewegung</h3><div class="st-grid">'+radio('motion','system','Wie Gerät',mot)+radio('motion','reduce','Animationen reduzieren',mot)+'</div></section>'+
    '<section class="pg-card"><h2>Benachrichtigungen</h2><p class="pg-sub">Was soll in der Glocke oben rechts erscheinen?</p>'+sw('n-hw','Hausaufgaben','Neue Aufgaben und Erinnerungen vor der Abgabe')+sw('n-exam','Klausuren','Erinnerungen in der Woche vor einer Klausur')+sw('n-msg','Nachrichten','Neue Chat-Nachrichten')+sw('n-file','Dateien','Wenn jemand etwas mit dir teilt')+'</section>'+
    '<section class="pg-card"><h2>Konto</h2><div class="st-links"><a href="#profil">'+mi('account_circle')+'<span><b>Profil</b><small>Persönliche Daten und Passwort</small></span>'+mi('chevron_right')+'</a>'+(isTeacher()?'<a href="#schueler">'+mi('manage_accounts')+'<span><b>Benutzer verwalten</b><small>Zugänge, Gruppen, Klassen</small></span>'+mi('chevron_right')+'</a><button data-a="settings">'+mi('badge')+'<span><b>Anzeigename der Lehrkraft</b><small>'+esc(set().teacherName||'nicht gesetzt')+'</small></span>'+mi('chevron_right')+'</button>':'')+'<button data-a="logout">'+mi('logout')+'<span><b>Abmelden</b><small>Von diesem Gerät abmelden</small></span>'+mi('chevron_right')+'</button></div></section>'+
  '</div>';
}
function applyPrefs(){ const r = document.documentElement; const th = pref('theme'); if(th && th!=='system') r.dataset.theme = th; else delete r.dataset.theme;
  r.dataset.kernTheme = isDark()?'dark':'light'; r.dataset.fsize = pref('fsize')||'normal'; r.dataset.motion = pref('motion')||'system'; }
applyPrefs();
A.stSet = () => {}; A.stSw = () => {};
document.addEventListener('change', e => { const a = e.target.dataset?.a;
  if(a==='stSet'){ pref(e.target.dataset.k, e.target.value); applyPrefs(); render(); toast('Gespeichert'); }
  if(a==='stSw'){ pref(e.target.dataset.k, e.target.checked?'1':'0'); toast('Gespeichert'); } });
A.theme = () => { const next = isDark() ? 'light' : 'dark'; pref('theme', next); applyPrefs(); render(); };

/* ---------- RECHTLICHES ---------- */
function vRechtliches(){
  const imp = set().impressum||'';
  const lic = [['KERN UX-Standard (@kern-ux/native)','EUPL-1.2','Bausteine (Tabellen, Hinweise, Formulare)'],['Material Symbols (Google)','Apache-2.0','Bedien-Symbole'],['Google Sans Flex','SIL OFL 1.1','Schrift, lokal eingebunden'],['Fluent UI System Icons (Microsoft)','MIT','App-Symbole'],['Supabase JS','MIT','Datenbank- und Anmeldedienst (EU-Rechenzentrum Frankfurt)']];
  return '<div class="pg"><h1 class="pg-h1">Rechtliches</h1>'+
    '<section class="pg-card" id="impressum"><h2>Impressum</h2>'+(imp?'<div class="pg-txt">'+esc(imp).replace(/\n/g,'<br>')+'</div>':'<div class="nx-alert warn">'+mi('warning')+'<span>Das Impressum ist noch nicht ausgefüllt. '+(isTeacher()?'Trage Name, Anschrift und Kontakt des Anbieters ein.':'')+'</span></div>')+(isTeacher()?'<button class="nx-btn outlined sm" data-a="impEdit">'+mi('edit','sm')+'Impressum bearbeiten</button>':'')+'</section>'+
    '<section class="pg-card" id="datenschutz"><h2>Datenschutz</h2><div class="pg-txt">'+
      '<p><b>Welche Daten?</b> Name, Benutzername, Klasse, Lernstand (Punkte, Sterne, Ergebnisse), Hausaufgaben-Status, Nachrichten sowie hochgeladene Dateien und Dokumente.</p>'+
      '<p><b>Wozu?</b> Ausschließlich zur Organisation des Unterrichts und der Nachhilfe. Keine Werbung, kein Tracking, keine Weitergabe an Dritte zu eigenen Zwecken.</p>'+
      '<p><b>Wo?</b> Gespeichert bei Supabase in einem Rechenzentrum in Frankfurt am Main (EU). Schriften und Symbole sind in teachIO eingebettet; beim Öffnen werden keine Google-Server kontaktiert.</p>'+
      '<p><b>Wer sieht was?</b> Schüler sehen nur ihre eigenen Daten und das, was mit ihnen geteilt wurde. Die Lehrkraft verwaltet alle Zugänge.</p>'+
      '<p><b>Deine Rechte:</b> Auskunft, Berichtigung, Löschung und Datenübertragbarkeit. Unter <a href="#profil">Profil → Meine Daten</a> kannst du deine Daten jederzeit herunterladen.</p>'+
      '<p class="muted small">Hinweis für den Betreiber: Diese Übersicht ersetzt keine rechtlich geprüfte Datenschutzerklärung.</p></div></section>'+
    '<section class="pg-card" id="lizenzen"><h2>Lizenzen & verwendete Bausteine</h2><table class="kern-table"><thead class="kern-table__head"><tr class="kern-table__row"><th class="kern-table__header" scope="col">Baustein</th><th class="kern-table__header" scope="col">Lizenz</th><th class="kern-table__header" scope="col">Verwendung</th></tr></thead><tbody class="kern-table__body">'+lic.map(([a,b,c])=>'<tr class="kern-table__row"><th class="kern-table__header" scope="row">'+a+'</th><td class="kern-table__cell">'+b+'</td><td class="kern-table__cell">'+c+'</td></tr>').join('')+'</tbody></table></section>'+
  '</div>';
}
A.impEdit = () => openM('imp', {text:set().impressum||''});
M.imp = d => ({ title:'Impressum bearbeiten', wide:true, body: fld('Angaben', ta('text', d.text, 'rows="10" autofocus placeholder="Name\nStraße Hausnummer\nPLZ Ort\nE-Mail\nTelefon"'), 'Pflichtangaben nach § 5 DDG: Name und Anschrift, schnelle Kontaktmöglichkeit (E-Mail).'),
  foot:'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="impOk">Speichern</button>' });
A.impOk = async () => { if(await save('settings','main',{...strip(set()), impressum:S.m.d.text})){ closeM(); toast('Impressum gespeichert'); } };

/* ---------- Routing ---------- */
function view(){
  switch(S.route){
    case 'kursmappe': return vKursmappe();
    case 'aufgaben': return vAufgaben();
    case 'kurse': return vKurse();
    case 'kalender': return vKalender();
    case 'klausuren': return vKlausuren();
    case 'nachrichten': return vNachrichten();
    case 'dateien': return vDateien();
    case 'dokumente': return vDokumente();
    case 'fortschritt': return vFortschritt();
    case 'schueler': return vSchueler();
    case 'profil': return vProfil();
    case 'einstellungen': return vEinstellungen();
    case 'rechtliches': return vRechtliches();
    default: return vStart();
  }
}


/* ---------- App-Symbole im App-Stil (farbige Kachel + Glyphe, Material Symbols Rounded) ---------- */
const MSR = {"home": "M160-180v-390q0-14.25 6.38-27 6.37-12.75 17.62-21l260-195q15.68-12 35.84-12Q500-825 516-813l260 195q11.25 8.25 17.63 21 6.37 12.75 6.37 27v390q0 24.75-17.62 42.37Q764.75-120 740-120H590q-12.75 0-21.37-8.63Q560-137.25 560-150v-220q0-12.75-8.62-21.38Q542.75-400 530-400H430q-12.75 0-21.37 8.62Q400-382.75 400-370v220q0 12.75-8.62 21.37Q382.75-120 370-120H220q-24.75 0-42.37-17.63Q160-155.25 160-180Z", "school": "M860-313v-252L508-375q-14 8-29 7.5t-29-8.5L88-574q-8-5-11.5-11.5T73-600q0-8 3.5-14.5T88-626l362-198q7-4 14-6t15-2q8 0 15 2t14 6l396 215q8 4 12 11.5t4 15.5v269q0 13-8.5 21.5T890-283q-13 0-21.5-8.5T860-313ZM450-136 220-262q-14-8-22.5-22t-8.5-31v-174l261 143q14 8 29 8t29-8l261-143v174q0 17-8.5 31T738-262L508-136q-7 4-14 6t-15 2q-8 0-15-2t-14-6Z", "task_alt": "M480-80q-85 0-158-30.5T195-195q-54-54-84.5-127T80-480q0-84 30.5-157T195-764q54-54 127-85t158-31q60 0 117 17.5T704-811q11 7 13.5 19t-5.5 22q-8 10-20 11t-23-6q-42-27-90-41t-99-14q-145 0-242.5 97.5T140-480q0 145 97.5 242.5T480-140q145 0 242.5-97.5T820-480q0-19-1.5-37t-5.5-35q-2-13 4-24t18-13q13-3 24 4.5t13 20.5q4 20 6 41t2 43q0 85-31 158t-85 127q-54 54-127 84.5T480-80Zm-59-309 392-392q9-9 22-9t23 9q10 10 10 23t-10 23L442-319q-9 9-21 9t-21-9L278-442q-9-9-8.5-22.5T279-487q9-9 22.5-9t22.5 9l97 98Z", "quiz": "M572-352q12-12 12-29t-12-29q-12-12-29-12t-29 12q-12 12-12 29t12 29q12 12 29 12t29-12Zm-30-114q10 0 16.5-6.5T567-489q2-14 11-27.5t28-31.5q28-27 38-46t10-45q0-46-31.5-75T540-743q-32 0-59 15t-43 42q-5 8-1 17t14 14q9 4 18 .5t15-11.5q11-16 25-23.5t31-7.5q29 0 48 17t19 43q0 19-9 33.5T566-570q-22 18-33.5 38.5T519-489q-1 9 6 16t17 7ZM260-200q-24 0-42-18t-18-42v-560q0-24 18-42t42-18h560q24 0 42 18t18 42v560q0 24-18 42t-42 18H260ZM140-80q-24 0-42-18t-18-42v-590q0-13 8.5-21.5T110-760q13 0 21.5 8.5T140-730v590h590q13 0 21.5 8.5T760-110q0 13-8.5 21.5T730-80H140Z", "monitoring": "M128.5-128.63Q120-137.25 120-150v-46q0-12.75 8.68-21.38 8.67-8.62 21.5-8.62 12.82 0 21.32 8.62 8.5 8.63 8.5 21.38v46q0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63Zm165 0Q285-137.25 285-150v-206q0-12.75 8.68-21.38 8.67-8.62 21.5-8.62 12.82 0 21.32 8.62 8.5 8.63 8.5 21.38v206q0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63Zm165 0Q450-137.25 450-150v-146q0-12.75 8.68-21.38 8.67-8.62 21.5-8.62 12.82 0 21.32 8.62 8.5 8.63 8.5 21.38v146q0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63Zm165 0Q615-137.25 615-150v-246q0-12.75 8.68-21.38 8.67-8.62 21.5-8.62 12.82 0 21.32 8.62 8.5 8.63 8.5 21.38v246q0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63Zm165 0Q780-137.25 780-150v-366q0-12.75 8.68-21.38 8.67-8.62 21.5-8.62 12.82 0 21.32 8.62 8.5 8.63 8.5 21.38v366q0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63ZM559.5-499q-11.5 0-22.46-4.7-10.97-4.69-20.04-13.3L400-634 172-407q-9.07 9-21.53 8.5-12.47-.5-21.34-9.5-8.13-9-8.63-21t8.5-21l229-227q9.07-8.87 20.04-12.93Q389-694 400-694t22.34 4.07Q433.68-685.87 442-677l118 118 229-229q9-9 21-9t20.87 9q8.13 9 8.63 21t-8.5 21L602-517q-8 9-19.5 13.5t-23 4.5Z", "menu_book": "M512-250q50-25 98-37.5T712-300q38 0 78.5 6t69.5 16v-429q-34-17-72-25t-76-8q-54 0-104.5 16.5T512-677v427Zm-44.5 77.5Q461-174 456-178q-47-29-100-45t-108-16q-37 0-72 9t-70 22q-23 11-44.5-3T40-251v-463q0-15 7-27.5T68-761q42-20 87.5-29.5T248-800q63 0 122.5 17T482-731q51-35 109.5-52T712-800q47 0 92 9.5t87 29.5q14 7 21.5 19.5T920-714v463q0 28-22.5 42.5t-44.5.5q-34-14-69-22.5t-72-8.5q-54 0-106 16t-98 45q-5 4-11.5 5.5T482-171q-8 0-14.5-1.5ZM560-608q0-6 4-11.5t9-7.5q30-11 61.5-17t65.5-6q22 0 43 2.5t41 7.5q6 2 11 7.5t5 12.5q0 11-7.5 17t-18.5 3q-17-5-35.5-7.5T700-610q-29 0-56 5.5T591-588q-14 5-22.5-.5T560-608Zm0 220q0-6 4-12t9-8q30-11 61.5-16.5T700-430q22 0 43 2.5t41 7.5q6 2 11 7.5t5 12.5q0 11-7.5 17t-18.5 3q-17-5-35.5-7.5T700-390q-29 0-56 5t-53 16q-14 5-22.5 0t-8.5-19Zm0-110q0-6 4-11.5t9-7.5q30-11 61.5-17t65.5-6q22 0 43 2.5t41 7.5q6 2 11 7.5t5 12.5q0 11-7.5 17t-18.5 3q-17-5-35.5-7.5T700-500q-29 0-56 5.5T591-478q-14 5-22.5-.5T560-498Z", "calendar_month": "M180-80q-24 0-42-18t-18-42v-620q0-24 18-42t42-18h65v-28q0-13.6 9-22.8 9-9.2 23.02-9.2t23.5 9.2Q310-861.6 310-848v28h340v-28q0-13.6 9-22.8 9-9.2 23.02-9.2t23.5 9.2Q715-861.6 715-848v28h65q24 0 42 18t18 42v620q0 24-18 42t-42 18H180Zm0-60h600v-430H180v430Zm300-260q-17 0-28.5-11.5T440-440q0-17 11.5-28.5T480-480q17 0 28.5 11.5T520-440q0 17-11.5 28.5T480-400Zm-188.5-11.5Q280-423 280-440t11.5-28.5Q303-480 320-480t28.5 11.5Q360-457 360-440t-11.5 28.5Q337-400 320-400t-28.5-11.5ZM640-400q-17 0-28.5-11.5T600-440q0-17 11.5-28.5T640-480q17 0 28.5 11.5T680-440q0 17-11.5 28.5T640-400ZM480-240q-17 0-28.5-11.5T440-280q0-17 11.5-28.5T480-320q17 0 28.5 11.5T520-280q0 17-11.5 28.5T480-240Zm-188.5-11.5Q280-263 280-280t11.5-28.5Q303-320 320-320t28.5 11.5Q360-297 360-280t-11.5 28.5Q337-240 320-240t-28.5-11.5ZM640-240q-17 0-28.5-11.5T600-280q0-17 11.5-28.5T640-320q17 0 28.5 11.5T680-280q0 17-11.5 28.5T640-240Z", "chat": "M240-240 131-131q-14 14-32.5 6.34Q80-132.31 80-152v-668q0-24 18-42t42-18h680q24 0 42 18t18 42v520q0 24-18 42t-42 18H240Zm30-159h253q12.75 0 21.38-8.68 8.62-8.67 8.62-21.5 0-12.82-8.62-21.32-8.63-8.5-21.38-8.5H270q-12.75 0-21.37 8.68-8.63 8.67-8.63 21.5 0 12.82 8.63 21.32 8.62 8.5 21.37 8.5Zm0-130h420q12.75 0 21.38-8.68 8.62-8.67 8.62-21.5 0-12.82-8.62-21.32-8.63-8.5-21.38-8.5H270q-12.75 0-21.37 8.68-8.63 8.67-8.63 21.5 0 12.82 8.63 21.32 8.62 8.5 21.37 8.5Zm0-130h420q12.75 0 21.38-8.68 8.62-8.67 8.62-21.5 0-12.82-8.62-21.32-8.63-8.5-21.38-8.5H270q-12.75 0-21.37 8.68-8.63 8.67-8.63 21.5 0 12.82 8.63 21.32 8.62 8.5 21.37 8.5Z", "folder": "M140-160q-24 0-42-18.5T80-220v-520q0-23 18-41.5t42-18.5h256q12 0 23.5 5t19.5 13l42 42h339q23 0 41.5 18.5T880-680v460q0 23-18.5 41.5T820-160H140Z", "description": "M349-250h262q13 0 21.5-8.5T641-280q0-13-8.5-21.5T611-310H349q-13 0-21.5 8.5T319-280q0 13 8.5 21.5T349-250Zm0-170h262q13 0 21.5-8.5T641-450q0-13-8.5-21.5T611-480H349q-13 0-21.5 8.5T319-450q0 13 8.5 21.5T349-420ZM220-80q-24 0-42-18t-18-42v-680q0-24 18-42t42-18h336q12 0 23.5 5t19.5 13l183 183q8 8 13 19.5t5 23.5v496q0 24-18 42t-42 18H220Zm331-584q0 13 8.5 21.5T581-634h159L551-820v156Z", "group": "M38-254q0-35 18-63.5t50-42.5q73-32 131.5-46T358-420q62 0 120 14t131 46q32 14 50.5 42.5T678-254v34q0 25-17.5 42.5T618-160H98q-25 0-42.5-17.5T38-220v-34Zm686 94q5-15 9.5-29.5T738-220v-34q0-63-29-101.5T622-420q69 8 130 22t99 34q33 19 52 47t19 63v34q0 25-17.5 42.5T862-160H724ZM250-523q-42-42-42-108t42-108q42-42 108-42t108 42q42 42 42 108t-42 108q-42 42-108 42t-108-42Zm426 0q-42 42-108 42-11 0-24.5-1.5T519-488q24-25 36.5-61.5T568-631q0-45-12.5-79.5T519-774q11-3 24.5-5t24.5-2q66 0 108 42t42 108q0 66-42 108Z", "person": "M372-523q-42-42-42-108t42-108q42-42 108-42t108 42q42 42 42 108t-42 108q-42 42-108 42t-108-42ZM160-220v-34q0-38 19-65t49-41q67-30 128.5-45T480-420q62 0 123 15.5T731-360q31 14 50 41t19 65v34q0 25-17.5 42.5T740-160H220q-25 0-42.5-17.5T160-220Z", "settings": "M421-80q-14 0-25-9t-13-23l-15-94q-19-7-40-19t-37-25l-86 40q-14 6-28 1.5T155-226L97-330q-8-13-4.5-27t15.5-23l80-59q-2-9-2.5-20.5T185-480q0-9 .5-20.5T188-521l-80-59q-12-9-15.5-23t4.5-27l58-104q8-13 22-17.5t28 1.5l86 40q16-13 37-25t40-18l15-95q2-14 13-23t25-9h118q14 0 25 9t13 23l15 94q19 7 40.5 18.5T669-710l86-40q14-6 27.5-1.5T804-734l59 104q8 13 4.5 27.5T852-580l-80 57q2 10 2.5 21.5t.5 21.5q0 10-.5 21t-2.5 21l80 58q12 8 15.5 22.5T863-330l-58 104q-8 13-22 17.5t-28-1.5l-86-40q-16 13-36.5 25.5T592-206l-15 94q-2 14-13 23t-25 9H421Zm59-270q54 0 92-38t38-92q0-54-38-92t-92-38q-54 0-92 38t-38 92q0 54 38 92t92 38Z", "shield_person": "M577-490.17q40-40.17 40-97T576.83-684q-40.17-40-97-40T383-683.83q-40 40.17-40 97T383.17-490q40.17 40 97 40T577-490.17ZM480-143q60-20 108-59.5t83-90.5q-44.67-21.02-92.97-32.01Q529.72-336 479.86-336t-98.07 10.99Q333.58-314.02 289-293q35 51 83 90.5T480-143Zm-9.88 58q-4.56-1-9.12-3-139-47-220-168.5t-81-266.61V-719q0-19.26 10.88-34.66Q181.75-769.07 199-776l260-97q11-4 21-4t21 4l260 97q17.25 6.93 28.13 22.34Q800-738.26 800-719v195.89Q800-378 719-256.5T499-88q-4.56 2-9.12 3T480-84q-5.32 0-9.88-1Z", "admin_panel_settings": "M693-80q-78 0-133-55.5T505-267q0-78 55-133.5T693-456q77 0 132.5 55.5T881-267q0 76-55.5 131.5T693-80ZM160-522v-197q0-19 11-34.5t28-22.5l260-97q11-4 21-4t21 4l260 97q17 7 28 22.5t11 34.5v190q0 14-11 21.5t-24 2.5q-17-5-35.5-8t-36.5-3q-103 0-175.5 73T445-267q0 40 13.5 79t38.5 71q10 13 2.5 26T478-82q-69-20-122-51.5T251-237q-43-60-67-132.5T160-522Zm575 233q18-19 18-45t-18-44q-18-18-44-18t-45 18q-19 18-19 44t19 45q19 19 45 19t44-19Zm-45 144q28 0 53-11t43-31q4-5 2.5-11t-6.5-8q-22-10-45-15.5t-47-5.5q-24 0-47 5t-45 16q-5 2-7 8t2 11q18 21 43.5 31.5T690-145Z", "forum": "M850-123q-5 0-10.5-2t-10.5-7L721-240H300q-25 0-42.5-17.5T240-300v-80h440q25 0 42.5-17.5T740-440v-280h80q25 0 42.5 17.5T880-660v507q0 14-9.5 22t-20.5 8ZM110-322q-11 0-20.5-8T80-352v-468q0-25 17.5-42.5T140-880h480q25 0 42.5 17.5T680-820v320q0 25-17.5 42.5T620-440H240L131-331q-5 5-10.5 7t-10.5 2Z"};
const APP_ICON = {
  start:['#5f6368','#3c4043','home'], kurse:['#4f6cf5','#3949ab','school'], aufgaben:['#34c06a','#188038','task_alt'], klausuren:['#f2564a','#c5221f','quiz'],
  fortschritt:['#a259ff','#7b2bd6','monitoring'], kursmappe:['#ff9f2e','#e8710a','menu_book'], kalender:['#21b6c9','#0e8a9a','calendar_month'],
  nachrichten:['#2fb36b','#0b8043','forum'], dateien:['#ffc531','#f29900','folder'], dokumente:['#3d8bfd','#1a63d8','description'],
  schueler:['#8a93a6','#5b6477','group'], profil:['#8a93a6','#5b6477','person'], einstellungen:['#8a93a6','#5b6477','settings'], verwaltung:['#3c4a5e','#1f2937','admin_panel_settings']
};
appIcon.n = 0;
function appIcon(k){
  const [a,b,g] = APP_ICON[k] || APP_ICON.start; const n = ++appIcon.n;
  return '<svg class="ai app-ic" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="ag'+n+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient></defs>'+
    '<path d="M24 0C40.4 0 48 7.6 48 24S40.4 48 24 48 0 40.4 0 24 7.6 0 24 0z" fill="url(#ag'+n+')"/>'+
    '<path d="M24 1C39.8 1 47 8.2 47 24" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="1"/>'+
    '<svg x="10" y="10" width="28" height="28" viewBox="0 -960 960 960"><path fill="#fff" d="'+(MSR[g]||'')+'"/></svg></svg>';
}
/* Logo: Knotenpunkt – drei verbundene Punkte in einer Squircle-Kachel */
let NX_LG = 0;
let NX_LOGO = (sz) => { const n = String(++NX_LG); return '<svg class="nx-logo" viewBox="0 0 64 64" width="'+(sz||32)+'" height="'+(sz||32)+'" role="img" aria-label="teachIO"><defs><linearGradient id="lgb'+n+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5A6CD6"/><stop offset="1" stop-color="#26317E"/></linearGradient></defs><path d="M15 4h29l16 16v29a11 11 0 0 1-11 11H15A11 11 0 0 1 4 49V15A11 11 0 0 1 15 4z" fill="url(#lgb'+n+')"/><path d="M44 4v10a6 6 0 0 0 6 6h10z" fill="#A9B5F5"/><path d="M44 14a6 6 0 0 0 6 6h10l-3 0a13 13 0 0 1-13-13z" fill="#000" opacity=".08"/><g fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"><path d="M27 17v21.5a8.5 8.5 0 0 0 8.5 8.5H39"/><path d="M18.5 27H36"/></g><circle cx="45.5" cy="27" r="4.4" fill="#F1CF7A"/></svg>'; };

/* ---------- Anmeldung (Aufbau wie Google-Anmeldung, Material 3) ---------- */
function loginView(){
  const icons = ['kurse','aufgaben','klausuren','kalender','nachrichten','dateien','dokumente','fortschritt'].map(k=>'<span class="lg-ic" title="'+esc(APPS.find(a=>a.id===k)?.name||'')+'">'+appIcon(k)+'</span>').join('');
  return '<div class="lg"><main class="lg-card">'+
    '<div class="lg-l">'+NX_LOGO(48)+'<h1>Anmelden</h1><p>Weiter zu teachIO – Unterricht, Aufgaben, Kurse und Dateien an einem Ort.</p><div class="lg-icons" aria-hidden="true">'+icons+'</div></div>'+
    '<form id="loginForm" class="lg-r" autocomplete="on" novalidate>'+
      '<div class="of"><input id="lg-user" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder=" " required><label for="lg-user">Benutzername</label></div>'+
      '<div class="of"><input id="lg-pw" name="password" type="password" autocomplete="current-password" placeholder=" " required><label for="lg-pw">Passwort</label></div>'+
      '<label class="lg-show"><input type="checkbox" data-a="pwToggle"> Passwort anzeigen</label>'+
      '<div class="auth-err" id="auth-err" role="alert"></div>'+
      '<p class="lg-hint">Passwort vergessen? Deine Lehrkraft kann es in der Benutzerverwaltung zurücksetzen.</p>'+
      '<div class="lg-act"><button class="nx-btn filled" type="submit" id="lg-btn">Anmelden</button></div>'+
    '</form></main>'+
    '<footer class="lg-foot"><span>Deutsch</span><span class="wm">teach<b>IO</b></span></footer></div>';
}
document.addEventListener('change', e => { if(e.target.dataset?.a==='pwToggle'){ const p = $('#lg-pw'); if(p) p.type = e.target.checked ? 'text' : 'password'; } });


/* =====================================================================
   EINHEITLICHES SEITENSYSTEM (Google-Konto / Apple-Einstellungen)
   Zentrierte Spalte · gruppierte Karten · Zeilen mit Symbol, Titel, Text, Aktion
   ===================================================================== */
const UI = {
  head: (app, title, sub, actions='') => '<header class="u-head">'+(app?'<span class="u-hic" style="--tile:'+(ACC[app]||'#1A73E8')+'">'+appIcon(app)+'</span>':'')+'<div class="u-ht"><h1>'+title+'</h1>'+(sub?'<p>'+sub+'</p>':'')+'</div>'+(actions?'<div class="u-hact">'+actions+'</div>':'')+'</header>',
  card: (title, body, opt={}) => '<section class="u-card'+(opt.cls?' '+opt.cls:'')+'">'+(title?'<div class="u-ch"><div><h2>'+title+'</h2>'+(opt.sub?'<p>'+opt.sub+'</p>':'')+'</div>'+(opt.act||'')+'</div>':'')+body+'</section>',
  row: (o) => { const tag = o.href ? 'a' : (o.a ? 'button' : 'div'); const attrs = o.href ? ' href="#'+o.href+'"' : (o.a ? ' type="button" data-a="'+o.a+'"'+Object.entries(o.data||{}).map(([k,v])=>' data-'+k+'="'+esc(v)+'"').join('') : '');
    return '<'+tag+' class="u-row'+(o.cls?' '+o.cls:'')+((o.href||o.a)?' hit':'')+'"'+attrs+'>'+(o.lead||'')+'<span class="u-rt"><b>'+o.title+'</b>'+(o.sub?'<small>'+o.sub+'</small>':'')+(o.extra||'')+'</span>'+(o.trail!==undefined?o.trail:((o.href||o.a)?mi('chevron_right','u-chev'):''))+'</'+tag+'>'; },
  tile: (color, icon) => '<span class="u-tile" style="--c:'+color+'">'+msvg(icon)+'</span>',
  date: (d) => { const x = parse(d); return '<span class="u-date"><small>'+['So','Mo','Di','Mi','Do','Fr','Sa'][x.getDay()]+'</small><b>'+x.getDate()+'</b><small>'+['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'][x.getMonth()]+'</small></span>'; },
  badge: (t, kind='') => '<span class="u-badge '+kind+'">'+t+'</span>',
  tabs: (key, cur, items) => '<nav class="u-tabs" role="tablist">'+items.map(([k,n])=>'<button role="tab" aria-selected="'+(cur===k)+'" class="'+(cur===k?'on':'')+'" data-a="uTab" data-k="'+key+'" data-v="'+k+'">'+n+'</button>').join('')+'</nav>',
  empty: (icon, t, s) => '<div class="u-empty">'+mi(icon)+'<b>'+t+'</b>'+(s?'<span>'+s+'</span>':'')+'</div>'
};
A.uTab = el => { S.ui[el.dataset.k] = el.dataset.v; render(); };
const fColor = f => fc(f) || '#5f6368';
const fIcon = f => ({Mathe:'calculate', Deutsch:'menu_book', Englisch:'language', Biologie:'eco'})[f] && MS[({Mathe:'calculate', Deutsch:'menu_book', Englisch:'language', Biologie:'eco'})[f]] ? ({Mathe:'calculate', Deutsch:'menu_book', Englisch:'language', Biologie:'eco'})[f] : 'school';

/* ---------- MEIN UNTERRICHT (Schulportal Hessen: Kursmappen, Einträge, Hausaufgaben, Abgaben) ---------- */
if(!APPS.find(a=>a.id==='kursmappe').merged){ const i = APPS.findIndex(a=>a.id==='aufgaben'); if(i>=0) APPS.splice(i,1); const km = APPS.find(a=>a.id==='kursmappe'); km.merged = true; km.d = 'Kursmappen, Hausaufgaben, Abgaben'; km.g = 'Lernen'; APPS.splice(APPS.indexOf(km),1); APPS.splice(1,0,km); }
ALIAS.aufgaben = 'kursmappe'; ALIAS.hausaufgaben = 'kursmappe';
const kmEntries = () => (isTeacher() ? data('entries') : entriesFor(S.session.id)).filter(e=>!isTeacher() || matchF(e.studentIds||[]));
const kmHw = () => (isTeacher() ? data('homework') : hwFor(S.session.id)).filter(h=>!isTeacher() || matchF(h.studentIds||[]));
function kmFaecher(){ const set = new Set(); kmEntries().forEach(e=>entryFaecher(e).forEach(f=>f&&set.add(f))); kmHw().forEach(h=>h.fach&&set.add(h.fach)); const order = FAECHER.filter(f=>set.has(f)); [...set].forEach(f=>{ if(!order.includes(f)) order.push(f); }); return order; }
function kmTimeline(f){
  const ents = kmEntries().filter(e=>entryFaecher(e).includes(f)).map(e=>({kind:'e', date:e.date, e, hws:hwIdsOf(e).map(id=>byId('homework',id)).filter(Boolean)}));
  const linked = new Set(ents.flatMap(x=>x.hws.map(h=>h.id)));
  const lone = kmHw().filter(h=>h.fach===f && !linked.has(h.id)).map(h=>({kind:'h', date:h.createdAt?ymd(new Date(h.createdAt)):h.due, hws:[h]}));
  return [...ents, ...lone].sort((a,b)=>String(b.date).localeCompare(String(a.date)));
}
const subStatus = (h, sid) => { const st = stOf(h.id, sid)||{}; const ab = st.abgabe; if(st.feedback) return ['Rückmeldung', 'ok']; if(ab && (ab.files?.length || ab.text)) return ['Abgegeben', 'info']; if(st.done) return ['Erledigt', 'ok']; return diffDays(h.due)<0 ? ['Überfällig', 'bad'] : ['Offen', '']; };
function hwBlock(h){
  const t = isTeacher(); const n = diffDays(h.due);
  const ids = (h.studentIds||[]).filter(id=>byId('students',id));
  let foot;
  if(t){ const done = ids.filter(id=>isDone(h.id,id)).length, sub = ids.filter(id=>{ const a = stOf(h.id,id)?.abgabe; return a && (a.files?.length||a.text); }).length;
    foot = '<div class="hw-f">'+ids.map(id=>{ const s = byId('students',id); const [l,k] = subStatus(h,id); return '<button class="hw-p" data-a="hwReview" data-id="'+esc(h.id)+'" data-s="'+esc(id)+'">'+ava(s,'xs')+'<span>'+esc(s.name.split(' ')[0])+'</span>'+UI.badge(l,k)+'</button>'; }).join('')+
      '<span class="sp"></span>'+(h.abgabe?'<button class="nx-btn tonal sm" data-a="hwReview" data-id="'+esc(h.id)+'">'+mi('inbox' in MS?'inbox':'download','sm')+'Abgaben '+sub+'/'+ids.length+'</button>':'<span class="muted small">'+done+'/'+ids.length+' erledigt</span>')+'<button class="nx-ib sm" data-a="editHw" data-id="'+esc(h.id)+'" aria-label="Hausaufgabe bearbeiten">'+mi('edit')+'</button></div>'; }
  else { const sid = S.session.id; const st = stOf(h.id,sid)||{}; const [l,k] = subStatus(h,sid);
    foot = '<div class="hw-f"><label class="hw-ck"><input type="checkbox" data-a="hwCheck" data-id="'+esc(h.id)+'"'+(st.done?' checked':'')+'><span>Erledigt</span></label>'+UI.badge(l,k)+'<span class="sp"></span>'+
      (h.abgabe?'<button class="nx-btn '+(st.abgabe?'outlined':'abg')+' sm" data-a="hwAbgabe" data-id="'+esc(h.id)+'">'+mi('upload','sm')+(st.abgabe?'Abgabe ansehen':'Abgabe')+'</button>':'')+
      '<button class="nx-ib sm" data-a="hwNote" data-id="'+esc(h.id)+'" aria-label="Frage zur Hausaufgabe">'+mi('chat')+'</button></div>'+
      (st.feedback?'<div class="hw-fb">'+mi('reply' in MS?'reply':'chat','sm')+'<span><b>Rückmeldung:</b> '+esc(st.feedback)+'</span></div>':''); }
  return '<div class="hw-box"><div class="hw-h">'+mi('assignment','sm')+'<b>Hausaufgabe</b><span class="hw-due '+(n<0?'bad':n<=1?'warn':'')+'">bis '+fmt(h.due)+(h.abgabe?' · Abgabe über teachIO':'')+'</span></div><div class="hw-t">'+esc(h.text).replace(/\n/g,'<br>')+'</div>'+filesHtml(h.files)+foot+'</div>';
}
function vKursmappe(){
  const t = isTeacher(); const fs = kmFaecher();
  if(S.ui.km && !fs.includes(S.ui.km)) S.ui.km = null;
  if(S.ui.km) return vKm(S.ui.km);
  const openHw = kmHw().filter(h => t ? (h.studentIds||[]).some(id=>byId('students',id)&&!isDone(h.id,id)) : !isDone(h.id,S.session.id)).sort(by('due'));
  const rows = fs.map(f=>{ const tl = kmTimeline(f); const last = tl.find(x=>x.kind==='e'); const open = openHw.filter(h=>h.fach===f).length;
    return UI.row({a:'kmOpen', data:{f}, lead:UI.tile(fColor(f), fIcon(f)), title:esc(f), sub:(last?'Letzte Stunde '+fmt(last.date)+': '+esc(short(last.e.thema,50)):'Noch keine Stunde')+' · '+tl.filter(x=>x.kind==='e').length+' Einträge', trail:(open?UI.badge(open+' offen','warn'):'')+mi('chevron_right','u-chev')}); }).join('');
  return '<div class="u-page">'+UI.head('kursmappe','Mein Unterricht', t?'Kursmappen deiner Schüler: Stunden, Material, Hausaufgaben und Abgaben an einem Ort.':'Deine Kursmappen: was im Unterricht gemacht wurde, Hausaufgaben und Abgaben.', t?'<button class="nx-btn filled" data-a="newEntry">'+mi('add')+'Stunde eintragen</button>':'')+
    (t?'<div class="u-filter">'+mi('person','sm')+filterSel()+'</div>':'')+
    (openHw.length?UI.card('Offene Hausaufgaben', openHw.slice(0,6).map(h=>UI.row({a:'kmOpen', data:{f:h.fach}, lead:UI.tile(fColor(h.fach),'assignment'), title:esc(short(h.text.split('\n')[0],70)), sub:esc(h.fach)+' · bis '+fmt(h.due)+(t?' · '+esc(names(h.studentIds)):''), trail:UI.badge(diffDays(h.due)<0?'Überfällig':rel(h.due), diffDays(h.due)<0?'bad':diffDays(h.due)<=1?'warn':'')+mi('chevron_right','u-chev')})).join(''), {sub:openHw.length+' insgesamt'}):'')+
    UI.card('Kursmappen', rows || UI.empty('menu_book','Noch keine Kursmappen', t?'Trage eine Stunde ein – die Kursmappe des Fachs entsteht automatisch.':'Sobald deine Lehrkraft eine Stunde einträgt, erscheint hier die Kursmappe.'))+
  '</div>';
}
A.kmOpen = el => { S.ui.km = el.dataset.f; S.ui.kmTab = 'eintraege'; render(); window.scrollTo(0,0); };
A.kmBack = () => { S.ui.km = null; render(); };
function vKm(f){
  const t = isTeacher(); const tab = S.ui.kmTab||'eintraege'; const tl = kmTimeline(f);
  let body = '';
  if(tab==='eintraege'){
    let lastMonth = '';
    body = tl.length ? tl.map(x=>{ const m = parse(x.date).toLocaleDateString('de-DE',{month:'long',year:'numeric'}); const mh = m!==lastMonth ? '<div class="km-month">'+m+'</div>' : ''; lastMonth = m;
      if(x.kind==='e'){ const e = x.e; const att = t && e.attendance ? Object.entries(e.attendance).filter(([id,v])=>v!=='da' && byId('students',id)) : [];
        return mh+'<article class="km-e">'+UI.date(e.date)+'<div class="km-b"><div class="km-top"><h3>'+esc(e.thema)+'</h3>'+(t?'<button class="nx-ib sm" data-a="editEntry" data-id="'+esc(e.id)+'" aria-label="Stunde bearbeiten">'+mi('edit')+'</button>':'')+'</div>'+
          (t?'<div class="km-who">'+mi('group','sm')+esc(names(e.studentIds))+(att.length?' · '+att.map(([id,v])=>esc(byId('students',id).name.split(' ')[0])+': '+(v==='fehlt'?'fehlt':v==='entschuldigt'?'entschuldigt':v)).join(', '):'')+'</div>':'')+
          (e.inhalt?'<div class="km-txt">'+esc(e.inhalt).replace(/\n/g,'<br>')+'</div>':'')+(e.files?.length?'<div class="km-mat"><span class="km-l">Material</span>'+filesHtml(e.files)+'</div>':'')+x.hws.map(hwBlock).join('')+'</div></article>'; }
      return mh+'<article class="km-e">'+UI.date(x.date)+'<div class="km-b"><div class="km-top"><h3>Aufgabe</h3></div>'+x.hws.map(hwBlock).join('')+'</div></article>'; }).join('')
      : UI.empty('menu_book','Noch keine Einträge', t?'Trage die erste Stunde für '+esc(f)+' ein.':'');
    body = UI.card('', body, {cls:'km-list'});
  } else if(tab==='anwesenheit'){
    const ents = kmEntries().filter(e=>entryFaecher(e).includes(f)).sort(by('date',-1)).slice(0,14);
    const studs = [...new Set(ents.flatMap(e=>e.studentIds||[]))].map(id=>byId('students',id)).filter(Boolean);
    body = UI.card('Anwesenheit', ents.length&&studs.length ? '<div class="u-tblw"><table class="u-tbl"><thead><tr><th>Schüler</th>'+ents.map(e=>'<th title="'+esc(e.thema)+'">'+parse(e.date).getDate()+'.'+(parse(e.date).getMonth()+1)+'.</th>').join('')+'<th>Quote</th></tr></thead><tbody>'+
      studs.map(s=>{ let da=0,n=0; const cells = ents.map(e=>{ if(!(e.studentIds||[]).includes(s.id)) return '<td class="na">–</td>'; n++; const v = e.attendance?.[s.id]||'da'; if(v==='da') da++; return '<td>'+(v==='da'?mi('check','sm ok'):'<span class="u-badge bad">'+(v==='entschuldigt'?'E':'F')+'</span>')+'</td>'; }).join('');
        return '<tr><th>'+ava(s,'xs')+esc(s.name)+'</th>'+cells+'<td><b>'+(n?Math.round(da/n*100):0)+' %</b></td></tr>'; }).join('')+'</tbody></table></div><p class="u-note">F = gefehlt, E = entschuldigt. Anwesenheit trägst du beim Bearbeiten einer Stunde ein.</p>' : UI.empty('event_available' in MS?'event_available':'event','Noch keine Stunden'), {sub:'Letzte 14 Stunden'});
  } else {
    const ex = (t?data('exams').filter(e=>byId('students',e.studentId)&&matchF([e.studentId])):examsFor(S.session.id)).filter(e=>e.fach===f).sort(by('date',-1));
    body = UI.card('Leistungen in '+esc(f), ex.length ? ex.map(e=>{ const s = byId('students',e.studentId); const g = gradeNum(e.note);
      return UI.row({a:'examOpen', data:{id:e.id}, lead:UI.date(e.date), title:esc(examName(e))+(t?' · '+esc(s?.name||''):''), sub:esc(short(String(e.themen||'').replace(/\n/g,' · '),80)), trail:(g!=null?'<span class="u-grade g'+Math.round(g)+'">'+esc(e.note)+'</span>':UI.badge(diffDays(e.date)>=0?rel(e.date):'ohne Note'))+mi('chevron_right','u-chev')}); }).join('') : UI.empty('quiz','Noch keine Klausuren in '+esc(f)));
  }
  return '<div class="u-page">'+
    '<nav class="u-bc"><button data-a="kmBack">Mein Unterricht</button>'+mi('chevron_right','sm')+'<span>'+esc(f)+'</span></nav>'+
    '<header class="u-head">'+UI.tile(fColor(f), fIcon(f)).replace('u-tile','u-tile big')+'<div class="u-ht"><h1>'+esc(f)+'</h1><p>Kursmappe · '+tl.filter(x=>x.kind==='e').length+' Stunden · '+tl.reduce((a,x)=>a+x.hws.length,0)+' Hausaufgaben</p></div>'+(t?'<div class="u-hact"><button class="nx-btn outlined" data-a="newHw">'+mi('assignment','sm')+'Hausaufgabe</button><button class="nx-btn filled" data-a="newEntry">'+mi('add')+'Stunde</button></div>':'')+'</header>'+
    UI.tabs('kmTab', tab, [['eintraege','Einträge'], ...(t?[['anwesenheit','Anwesenheit']]:[]), ['leistungen','Leistungen']])+
    body+'</div>';
}
/* Hausaufgabe abhaken (Schüler) */
A.hwCheck = () => {};
document.addEventListener('change', e => { if(e.target.dataset?.a==='hwCheck') A.toggleHw({dataset:{id:e.target.dataset.id}}); });
/* Abgabe (Schüler) */
A.hwAbgabe = el => { const h = byId('homework', el.dataset.id); const st = stOf(h.id, S.session.id)||{}; openM('abgabe', {id:h.id, files:[...(st.abgabe?.files||[])], text:st.abgabe?.text||'', up:false}); };
M.abgabe = d => { const h = byId('homework', d.id); const st = stOf(h.id, S.session.id)||{}; const late = diffDays(h.due)<0;
  return { title:'Abgabe · '+esc(h.fach), wide:true, body:
    '<div class="ab-task">'+UI.badge('bis '+fmt(h.due), late?'bad':'')+'<p>'+esc(h.text).replace(/\n/g,'<br>')+'</p>'+filesHtml(h.files)+'</div>'+
    (st.feedback?'<div class="hw-fb">'+mi('chat','sm')+'<span><b>Rückmeldung der Lehrkraft:</b> '+esc(st.feedback)+'</span></div>':'')+
    fld('Deine Dateien', '<div class="ab-files">'+(d.files.length?d.files.map((f,i)=>'<div class="ab-f">'+kIcon({name:f.name,mime:f.type})+'<a href="#" data-a="openFile" data-p="'+esc(f.path)+'">'+esc(f.name)+'</a><button class="nx-ib sm" data-a="abRm" data-i="'+i+'" aria-label="Datei entfernen">'+mi('close')+'</button></div>').join(''):'<span class="muted small">Noch keine Datei</span>')+'</div>'+
      '<label class="nx-btn outlined sm ab-up">'+mi('upload','sm')+(d.up?'Lädt hoch …':'Dateien auswählen')+'<input type="file" data-a="abUpload" multiple accept="application/pdf,image/*,.doc,.docx,.odt,.txt" hidden></label>', 'PDF, Fotos oder Word – je Datei höchstens 20 MB. Fotografiere Heftseiten gerade und gut beleuchtet.')+
    fld('Text (optional)', ta('text', d.text, 'rows="4" placeholder="Antwort oder Kommentar für deine Lehrkraft"')),
    foot:'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="abSend">'+(st.abgabe?'Abgabe aktualisieren':'Abgeben')+'</button>' }; };
document.addEventListener('change', async e => { if(e.target.dataset?.a!=='abUpload' || !S.m) return; const files = [...e.target.files]; e.target.value=''; S.m.d.up = true; rerenderM();
  for(const f of files){ if(f.size>20*1048576){ toast('„'+f.name+'“ ist größer als 20 MB.'); continue; } try{ const r = await KD.uploadFile(f); S.m.d.files.push({path:r.path, name:f.name, type:f.type}); }catch(err){ toast('„'+f.name+'“ konnte nicht hochgeladen werden.'); } }
  S.m.d.up = false; rerenderM(); });
A.abRm = el => { S.m.d.files.splice(Number(el.dataset.i),1); rerenderM(); };
A.abUpload = () => {};
A.abSend = async () => { const d = S.m.d, sid = S.session.id; if(d.up) return toast('Bitte warte, bis alle Dateien hochgeladen sind.'); if(!d.files.length && !String(d.text).trim()) return toast('Lade eine Datei hoch oder schreibe einen Text.');
  const st = stOf(d.id, sid)||{}; if(await save('hwstatus', d.id+'__'+sid, {...strip(st), hwId:d.id, studentId:sid, done:true, at:Date.now(), abgabe:{files:d.files, text:String(d.text).trim(), at:Date.now()}})){ closeM(); toast('Abgegeben'); notify('teacher', me().name+' hat eine Abgabe eingereicht', 'kursmappe', 'hw'); } };
/* Abgaben prüfen (Lehrkraft) */
A.hwReview = el => { const h = byId('homework', el.dataset.id); const fb = {}; (h.studentIds||[]).forEach(id=>fb[id] = stOf(h.id,id)?.feedback||''); openM('review', {id:h.id, sel:el.dataset.s||'', fb}); };
M.review = d => { const h = byId('homework', d.id); const ids = (h.studentIds||[]).filter(id=>byId('students',id));
  return { title:'Abgaben · '+esc(h.fach)+' · bis '+fmt(h.due), wide:true, body:'<div class="ab-task"><p>'+esc(h.text).replace(/\n/g,'<br>')+'</p></div>'+
    ids.map(id=>{ const s = byId('students',id); const st = stOf(h.id,id)||{}; const ab = st.abgabe; const [l,k] = subStatus(h,id);
      return '<section class="rv'+(d.sel===id?' on':'')+'"><div class="rv-h">'+ava(s,'sm')+'<b>'+esc(s.name)+'</b>'+UI.badge(l,k)+'<span class="sp"></span>'+(ab?'<span class="muted small">'+new Date(ab.at).toLocaleString('de-DE',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'})+(ab.at>parse(h.due).getTime()+864e5?' · verspätet':'')+'</span>':'')+'</div>'+
        (ab?((ab.files||[]).length?'<div class="ab-files">'+ab.files.map(f=>'<div class="ab-f">'+kIcon({name:f.name,mime:f.type})+'<a href="#" data-a="openFile" data-p="'+esc(f.path)+'">'+esc(f.name)+'</a></div>').join('')+'</div>':'')+(ab.text?'<blockquote class="rv-txt">'+esc(ab.text).replace(/\n/g,'<br>')+'</blockquote>':''):'<p class="muted small">'+(st.done?'Als erledigt markiert, keine Datei abgegeben.':'Noch nichts abgegeben.')+'</p>')+
        (st.note?'<p class="small"><b>Frage:</b> '+esc(st.note)+'</p>':'')+
        fld('Rückmeldung an '+esc(s.name.split(' ')[0]), ta('fb.'+id, d.fb[id], 'rows="2" placeholder="z. B. Gut gelöst! Bei Aufgabe 2 nochmal die Einheiten prüfen."'))+'</section>'; }).join(''),
    foot:'<button class="btn ghost" data-a="closeM">Schließen</button><button class="btn primary" data-a="reviewSave">Rückmeldungen speichern</button>' }; };
A.reviewSave = async () => { const d = S.m.d; const h = byId('homework', d.id); let n = 0;
  for(const id of h.studentIds||[]){ const v = String(d.fb[id]||'').trim(); const st = stOf(h.id,id)||{}; if(v===(st.feedback||'')) continue;
    if(await save('hwstatus', h.id+'__'+id, {...strip(st), hwId:h.id, studentId:id, feedback:v, fbAt:Date.now()})){ n++; if(v) await notify(id, 'Rückmeldung zu deiner Hausaufgabe in '+h.fach, 'kursmappe', 'hw'); } }
  closeM(); toast(n?'Rückmeldungen gespeichert':'Keine Änderungen'); };
/* Abgabe-Option in den Formularen */
{ const mh = M.hw; M.hw = d => { const r = mh(d); r.body += '<label class="toggle u-tg"><input type="checkbox" data-k="abgabe" '+(d.abgabe?'checked':'')+'> Abgabe über teachIO (Schüler laden Dateien oder Text hoch)</label>'; return r; };
  const me2 = M.entry; M.entry = d => { const r = me2(d); if(d.hwOn) r.body += '<label class="toggle u-tg"><input type="checkbox" data-k="hwAbgabe" '+(d.hwAbgabe?'checked':'')+'> Abgabe der Hausaufgabe über teachIO</label>'; return r; }; }

/* ---------- Bibliotheken nach dem Zeichnen einhängen ---------- */
const MOUNTS = [];
function mountWidgets(){ while(MOUNTS.length){ const f = MOUNTS.shift(); try{ f(); }catch(e){ console.error(e); } } }
const _render = render;
render = function(){ _render(); mountWidgets(); };
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

/* ---------- KALENDER (FullCalendar, MIT – Aufbau wie Google Kalender) ---------- */
const EV_COL = {hw:'#2E8D88', exam:'#7454C9', termin:'#4A5BC4', stunde:'#CC6B3A'};
const EV_N = {hw:'Abgaben', exam:'Klausuren', termin:'Termine', stunde:'Stunden'};
function vKalender(){
  const t = isTeacher(); const hide = S.ui.calHide || {};
  const up = events().filter(e=>diffDays(e.date)>=0 && !hide[e.kind]).sort((a,b)=>String(a.date).localeCompare(String(b.date))).slice(0,8);
  MOUNTS.push(mountCal);
  return '<div class="u-page wide ncal">'+UI.head('kalender','Kalender', 'Stunden, Abgaben, Klausuren und Termine – alles an einem Ort.', (t?'<button class="nx-btn filled" data-a="newTermin">'+mi('add')+'Termin</button>':''))+
    '<div class="cal-grid"><aside class="cal-side">'+UI.card('Meine Kalender', Object.keys(EV_N).map(k=>'<label class="cal-k"><input type="checkbox" data-a="calKind" data-k="'+k+'"'+(hide[k]?'':' checked')+' style="accent-color:'+EV_COL[k]+'"><span>'+EV_N[k]+'</span></label>').join(''))+
      UI.card('Als Nächstes', up.length?up.map(e=>UI.row({lead:UI.date(e.date), title:esc(e.title), sub:esc(EV_N[e.kind].replace(/n$|e$/,''))+(e.sub?' · '+esc(short(e.sub,30)):''), cls:'sm'})).join(''):UI.empty('event','Nichts geplant'))+'</aside>'+
    '<section class="u-card cal-main"><div id="fc"></div></section></div></div>';
}
function mountCal(){
  const el = document.getElementById('fc'); if(!el || !window.FullCalendar) return; const hide = S.ui.calHide || {};
  const evs = events().filter(e=>!hide[e.kind]).map((e,i)=>{ const time = e.kind==='termin' && /(\d{1,2}):(\d{2})/.exec(e.title); return { id:String(i), title:e.title.replace(/^Nachhilfe /,'').replace(/^Abgabe: /,'').replace(/^Stunde: /,''), start: time ? e.date+'T'+time[1].padStart(2,'0')+':'+time[2] : e.date, allDay:!time, backgroundColor:EV_COL[e.kind], borderColor:EV_COL[e.kind], extendedProps:e, classNames:[e.done?'done':'', 'k-'+e.kind] }; });
  const cal = new FullCalendar.Calendar(el, { locale:'de', firstDay:1, height: el.dataset.gc ? '100%' : 'auto', initialView: S.ui.calView || (innerWidth<700?'listMonth':'dayGridMonth'), initialDate: S.ui.calDate || undefined, nowIndicator:true, dayMaxEvents:3, navLinks:true, editable:isTeacher(), eventDurationEditable:false, eventAllow:(d,ev)=>['exam','termin'].includes(ev.extendedProps.kind), eventDrop: info => calMove(info),
    headerToolbar: el.dataset.gc ? false : innerWidth<700 ? {left:'prev,next', center:'title', right:'today'} : {left:'today prev,next title', center:'', right:'dayGridMonth,timeGridWeek,listMonth'},
    buttonText:{today:'Heute', month:'Monat', week:'Woche', list:'Liste'}, allDayText:'ganztägig', noEventsText:'Keine Einträge', moreLinkText:n=>'+ '+n+' weitere',
    events:evs, eventClick: info => { info.jsEvent?.preventDefault?.(); const e = info.event.extendedProps; A.calEv({dataset:{k:e.kind, id:e.id||'', l:e.link, ti:e.title||'', d:info.event.startStr.slice(0,10)}}); },
    dateClick: info => { if(isTeacher()) openM('termin', {date:info.dateStr.slice(0,10), time:'', studentIds:preIds(), note:'', weekly:false}); },
    datesSet: info => { const tt = document.getElementById('gcal-title'); if(tt) tt.textContent = info.view.title; S.ui.calView = info.view.type; S.ui.calDate = ymd(info.view.currentStart); } });
  cal.render(); S.calApi = cal; const tt = document.getElementById('gcal-title'); if(tt) tt.textContent = cal.view.title;
}
A.calKind = () => {};
document.addEventListener('change', e => { if(e.target.dataset?.a==='calKind'){ S.ui.calHide = {...(S.ui.calHide||{}), [e.target.dataset.k]: !e.target.checked}; render(); } });

/* ---------- KLAUSUREN (Klausurenplaner + Leistungsübersicht) ---------- */
function vKlausuren(){
  const t = isTeacher(); const tab = S.ui.exTab || 'plan';
  const all = (t?data('exams').filter(e=>byId('students',e.studentId)):examsFor(S.session.id)).filter(e=>!t || matchF([e.studentId]));
  const up = all.filter(e=>diffDays(e.date)>=0).sort(by('date')), past = all.filter(e=>diffDays(e.date)<0).sort(by('date',-1));
  const graded = all.filter(e=>gradeNum(e.note)!=null).sort(by('date'));
  const avg = graded.length ? graded.reduce((a,e)=>a+gradeNum(e.note),0)/graded.length : null;
  const exRow = e => { const s = byId('students',e.studentId), n = diffDays(e.date), g = gradeNum(e.note);
    return UI.row({a:'examOpen', data:{id:e.id}, lead:UI.date(e.date), title:esc(examName(e))+(t&&s?' · '+esc(s.name):''), sub:esc(e.fach||'')+(e.themen?' · '+esc(short(String(e.themen).replace(/\n/g,' · '),90)):''),
      trail:(g!=null?'<span class="u-grade g'+Math.round(g)+'">'+esc(e.note)+'</span>':n>=0?UI.badge(n===0?'heute':n===1?'morgen':'in '+n+' Tagen', n<=3?'bad':n<=7?'warn':''):UI.badge('Note fehlt'))+mi('chevron_right','u-chev')}); };
  let body;
  if(tab==='plan') body = UI.card('Anstehend', up.length?up.map(exRow).join(''):UI.empty('event','Keine Klausur geplant', t?'':'Deine Lehrkraft trägt anstehende Klausuren hier ein.'), {sub:up.length?up.filter(e=>diffDays(e.date)<=14).length+' in den nächsten 14 Tagen':''})+
    UI.card('Vergangen', past.length?past.map(exRow).join(''):UI.empty('history','Noch keine vergangenen Klausuren'));
  else if(tab==='noten'){
    const byF = {}; graded.forEach(e=>{ (byF[e.fach] ||= []).push(gradeNum(e.note)); });
    MOUNTS.push(() => gradeChart(graded));
    body = '<div class="u-kpis"><div><b>'+fmtN(avg)+'</b><span>Gesamtschnitt</span></div><div><b>'+graded.length+'</b><span>Noten</span></div><div><b>'+(graded.length?fmtN(Math.min(...graded.map(e=>gradeNum(e.note)))):'–')+'</b><span>Beste Note</span></div><div><b>'+up.length+'</b><span>anstehend</span></div></div>'+
      UI.card('Notenverlauf', graded.length?'<div class="u-chart"><canvas id="gchart" aria-label="Notenverlauf"></canvas></div>':UI.empty('monitoring','Noch keine Noten','Noten erscheinen hier, sobald sie eingetragen sind.'))+
      UI.card('Schnitt je Fach', Object.keys(byF).length?Object.entries(byF).map(([f,gs])=>{ const a = gs.reduce((x,y)=>x+y,0)/gs.length; return UI.row({lead:UI.tile(fColor(f), fIcon(f)), title:esc(f), sub:gs.length+' Note'+(gs.length>1?'n':''), trail:'<span class="u-grade g'+Math.round(a)+'">'+fmtN(a)+'</span>'}); }).join(''):UI.empty('school','Noch keine Noten'));
  } else {
    const studs = students().filter(s=>matchF([s.id])); const fs = FAECHER.filter(f=>graded.some(e=>e.fach===f));
    body = UI.card('Notenübersicht', studs.length&&fs.length?'<div class="u-tblw"><table class="u-tbl"><thead><tr><th>Schüler</th>'+fs.map(f=>'<th>'+esc(f)+'</th>').join('')+'<th>Schnitt</th></tr></thead><tbody>'+studs.map(s=>{ const mine = graded.filter(e=>e.studentId===s.id); const cells = fs.map(f=>{ const g = mine.filter(e=>e.fach===f).map(e=>gradeNum(e.note)); return '<td>'+(g.length?'<span class="u-grade g'+Math.round(g.reduce((a,b)=>a+b,0)/g.length)+'">'+fmtN(g.reduce((a,b)=>a+b,0)/g.length)+'</span>':'–')+'</td>'; }).join(''); const a = mine.length?mine.reduce((x,e)=>x+gradeNum(e.note),0)/mine.length:null; return '<tr><th>'+ava(s,'xs')+esc(s.name)+'</th>'+cells+'<td><b>'+fmtN(a)+'</b></td></tr>'; }).join('')+'</tbody></table></div>':UI.empty('table','Noch keine Noten eingetragen'));
  }
  return '<div class="u-page">'+UI.head('klausuren','Klausuren', t?'Klausurenplaner und Noten aller Schüler.':'Deine Klausuren, Lernthemen und Noten.', t?'<button class="nx-btn filled" data-a="newExam">'+mi('add')+'Klausur eintragen</button>':'')+
    (t?'<div class="u-filter">'+mi('person','sm')+filterSel()+'</div>':'')+
    UI.tabs('exTab', tab, [['plan','Klausurenplan'],['noten','Meine Noten'.replace('Meine ', t?'':'Meine ')], ...(t?[['matrix','Notenübersicht']]:[])])+body+'</div>';
}
function gradeChart(list){ const el = document.getElementById('gchart'); if(!el || !window.Chart) return;
  const fs = [...new Set(list.map(e=>e.fach))]; const ink = cssVar('--md-on-var')||'#444', grid = cssVar('--md-div')||'#e1e3e1';
  new Chart(el, { type:'line', data:{ datasets: fs.map(f=>({ label:f, data:list.filter(e=>e.fach===f).map(e=>({x:parse(e.date).getTime(), y:gradeNum(e.note)})), borderColor:fColor(f), backgroundColor:fColor(f), tension:.3, pointRadius:4, borderWidth:2 })) },
    options:{ responsive:true, maintainAspectRatio:false, interaction:{mode:'nearest', intersect:false},
      scales:{ y:{ reverse:true, min:1, max:6, ticks:{stepSize:1, color:ink}, grid:{color:grid}, title:{display:true, text:'Note', color:ink} }, x:{ type:'linear', ticks:{ color:ink, callback:v=>new Date(v).toLocaleDateString('de-DE',{day:'numeric',month:'short'}) }, grid:{display:false} } },
      plugins:{ legend:{ position:'bottom', labels:{ color:ink, usePointStyle:true, boxWidth:8 } }, tooltip:{ callbacks:{ title:i=>new Date(i[0].parsed.x).toLocaleDateString('de-DE'), label:i=>i.dataset.label+': '+fmtN(i.parsed.y) } } } } }); }

/* ---------- FORTSCHRITT ---------- */
function vFortschritt(){
  const t = isTeacher();
  if(t){ MOUNTS.push(mountProgTable);
    return '<div class="u-page wide">'+UI.head('fortschritt','Fortschritt', 'Lernstand aller Schüler – sortieren, filtern und exportieren.', '<button class="nx-btn outlined" data-a="tblCsv" data-t="prog">'+mi('download','sm')+'Als CSV</button>')+UI.card('', '<div class="u-tbsearch">'+mi('search','sm')+'<input id="tb-q" placeholder="Schüler suchen" aria-label="Schüler suchen"></div><div id="tb-prog" class="u-tabulator"></div>', {cls:'flush'})+'</div>'; }
  const s = me(), p = prog(s.id), L = level(p.xp), cs = coursesFor(s), hs = hwStats(s.id);
  return '<div class="u-page">'+UI.head('fortschritt','Fortschritt','Wie weit du in deinen Kursen bist und wie regelmäßig du lernst.')+
    '<div class="u-kpis"><div><b>'+(p.xp||0)+'</b><span>Punkte</span></div><div><b>'+L.lv+'</b><span>Level</span></div><div><b>'+streak(p)+'</b><span>Tage in Folge</span></div><div><b>'+(hs.total?Math.round(hs.done/hs.total*100)+' %':'–')+'</b><span>Hausaufgaben</span></div></div>'+
    UI.card('Level '+L.lv, '<div class="u-prog"><i style="width:'+L.pct+'%"></i></div><p class="u-note">Noch '+(100-L.pct)+' Punkte bis Level '+(L.lv+1)+'.</p>')+
    UI.card('Kurse', cs.length?cs.map(c=>{ const pr = courseProg(c); return UI.row({a:'openCourse', data:{id:c.id}, lead:UI.tile(fColor(c.fach), fIcon(c.fach)), title:esc(c.title), sub:pr.done+' von '+pr.total+' Blättern · '+pr.stars+' von '+pr.max+' Sternen', extra:'<span class="u-prog sm"><i style="width:'+(pr.total?pr.done/pr.total*100:0)+'%"></i></span>'}); }).join(''):UI.empty('school','Noch keine Kurse'))+
    UI.card('Lernaktivität', heat(p.days)+'<p class="u-note">Jedes Kästchen ist ein Tag der letzten 8 Wochen.</p>')+'</div>';
}
let progTbl = null;
function mountProgTable(){ const el = document.getElementById('tb-prog'); if(!el || !window.Tabulator) return;
  const rows = students().map(s=>{ const h = hwStats(s.id), p = prog(s.id), la = lastActive(s.id); const g = examsFor(s.id).map(e=>gradeNum(e.note)).filter(x=>x!=null);
    return { id:s.id, name:s.name, klasse:s.klasse, hw:h.total?Math.round(h.done/h.total*100):null, sterne:coursesFor(s).reduce((a,c)=>a+courseStars(c,p),0), punkte:p.xp||0, level:level(p.xp).lv, serie:streak(p), schnitt:g.length?+(g.reduce((a,b)=>a+b,0)/g.length).toFixed(1):null, aktiv:la||'' }; });
  progTbl = new Tabulator(el, { data:rows, layout:'fitColumns', responsiveLayout:'collapse', locale:'de', placeholder:'Noch keine Schüler',
    columns:[ {title:'Schüler', field:'name', minWidth:150, formatter:c=>{ const s = byId('students',c.getRow().getData().id); return ava(s,'xs')+' '+esc(c.getValue()); }},
      {title:'Klasse', field:'klasse', width:90, hozAlign:'center'}, {title:'Hausaufgaben', field:'hw', formatter:c=>c.getValue()==null?'–':'<span class="u-prog sm in"><i style="width:'+c.getValue()+'%"></i></span> '+c.getValue()+' %', minWidth:150},
      {title:'Notenschnitt', field:'schnitt', hozAlign:'center', formatter:c=>c.getValue()==null?'–':'<span class="u-grade g'+Math.round(c.getValue())+'">'+fmtN(c.getValue())+'</span>', width:130},
      {title:'Sterne', field:'sterne', hozAlign:'right', width:90}, {title:'Punkte', field:'punkte', hozAlign:'right', width:95}, {title:'Serie', field:'serie', hozAlign:'right', width:85, formatter:c=>c.getValue()+' T.'},
      {title:'Zuletzt aktiv', field:'aktiv', width:140, formatter:c=>c.getValue()?esc(String(c.getValue())):'–'} ] });
  progTbl.on('rowClick', (e,row)=>{ S.ui.user = row.getData().id; location.hash = 'schueler'; });
  const q = document.getElementById('tb-q'); q && q.addEventListener('input', ()=>progTbl.setFilter(r=>r.name.toLowerCase().includes(q.value.toLowerCase())));
}
A.tblCsv = el => { const tb = el.dataset.t==='prog' ? progTbl : userTbl; tb && tb.download('csv', (el.dataset.t==='prog'?'fortschritt':'benutzer')+'-'+today()+'.csv', {delimiter:';', bom:true}); };

/* ---------- BENUTZER (Verwaltung: Tabelle mit Suche, Filter, Mehrfachauswahl + Detailseite) ---------- */
let userTbl = null;
function vSchueler(){
  if(S.ui.user){ const s = byId('students', S.ui.user); if(s) return vUser(s); S.ui.user = null; }
  const studs = students(); const gs = groups();
  MOUNTS.push(mountUserTable);
  return '<div class="u-page wide">'+UI.head('schueler','Benutzer', 'Konten, Lerngruppen und Zugänge verwalten.', '<button class="nx-btn outlined" data-a="newGroup">'+mi('group','sm')+'Lerngruppe</button><button class="nx-btn filled" data-a="newStud">'+mi('person_add','sm')+'Benutzer anlegen</button>')+
    '<div class="u-kpis"><div><b>'+studs.length+'</b><span>Schüler</span></div><div><b>'+gs.length+'</b><span>Lerngruppen</span></div><div><b>'+studs.filter(s=>s.username).length+'</b><span>mit Zugang</span></div><div><b>'+studs.filter(s=>{ const la = prog(s.id).days||[]; return la.some(d=>diffDays(d)>-7); }).length+'</b><span>aktiv (7 Tage)</span></div></div>'+
    UI.card('', '<div class="u-tbbar"><div class="u-tbsearch">'+mi('search','sm')+'<input id="tb-q" placeholder="Name oder Benutzername" aria-label="Benutzer suchen"></div><div class="chip-m"><select id="tb-g" aria-label="Lerngruppe"><option value="">Alle Lerngruppen</option>'+gs.map(g=>'<option value="'+esc(g.id)+'">'+esc(g.name)+'</option>').join('')+'</select>'+mi('arrow_drop_down')+'</div><span class="sp"></span><span id="tb-sel" class="u-note"></span><button class="nx-btn outlined sm" data-a="bulkGroup" disabled>'+mi('group','sm')+'Gruppe zuweisen</button><button class="nx-btn outlined sm" data-a="bulkHw" disabled>'+mi('assignment','sm')+'Hausaufgabe</button><button class="nx-btn outlined sm" data-a="tblCsv" data-t="user">'+mi('download','sm')+'CSV</button></div><div id="tb-user" class="u-tabulator"></div>', {cls:'flush'})+
    UI.card('Lerngruppen', gs.length?gs.map(g=>UI.row({a:'editGroup', data:{id:g.id}, lead:'<span class="gav" aria-hidden="true"></span>', title:esc(g.name), sub:(g.memberIds||[]).length+((g.memberIds||[]).length===1?' Mitglied · ':' Mitglieder · ')+esc(names(g.memberIds))})).join(''):UI.empty('group','Noch keine Lerngruppen','Lerngruppen fassen Schüler zusammen, z. B. Geschwister oder eine Klasse.'))+'</div>';
}
function mountUserTable(){ const el = document.getElementById('tb-user'); if(!el || !window.Tabulator) return;
  const rows = students().map(s=>{ const g = groups().find(x=>(x.memberIds||[]).includes(s.id)); const h = hwStats(s.id); const gr = examsFor(s.id).map(e=>gradeNum(e.note)).filter(x=>x!=null);
    return { id:s.id, name:s.name, user:s.username||'', klasse:s.klasse||'', gruppe:g?.name||'', gid:g?.id||'', faecher:(s.faecher||[]).join(', '), offen:h.open, schnitt:gr.length?+(gr.reduce((a,b)=>a+b,0)/gr.length).toFixed(1):null, aktiv:lastActive(s.id)||'' }; });
  userTbl = new Tabulator(el, { data:rows, layout:'fitColumns', responsiveLayout:'collapse', selectableRows:true, placeholder:'Noch keine Benutzer – lege oben den ersten an.',
    columns:[ {formatter:'rowSelection', titleFormatter:'rowSelection', hozAlign:'center', headerSort:false, width:44, cellClick:(e,c)=>c.getRow().toggleSelect()},
      {title:'Name', field:'name', minWidth:150, formatter:c=>{ const s = byId('students',c.getRow().getData().id); return '<span class="tb-name" data-uid="'+esc(s?.id||'')+'">'+ava(s,'xs')+'<b>'+esc(c.getValue())+'</b></span>'; }},
      {title:'Benutzername', field:'user', minWidth:120, formatter:c=>c.getValue()?esc(c.getValue()):'<span class="u-badge bad">kein Zugang</span>'},
      {title:'Klasse', field:'klasse', width:85, hozAlign:'center'}, {title:'Lerngruppe', field:'gruppe', minWidth:120},
      {title:'Fächer', field:'faecher', minWidth:110}, {title:'Offen', field:'offen', width:80, hozAlign:'right'},
      {title:'Schnitt', field:'schnitt', width:90, hozAlign:'center', formatter:c=>c.getValue()==null?'–':fmtN(c.getValue())},
      {title:'Status', field:'user', width:100, formatter:c=>c.getValue()?'<span class="u-badge ok">Aktiv</span>':'<span class="u-badge">Ohne Login</span>'} ] });
  userTbl.on('rowClick', (e,row)=>{ if(e.target.closest('.tabulator-cell[tabulator-field=""]') || e.target.type==='checkbox') return; S.ui.user = row.getData().id; render(); window.scrollTo(0,0); });
  userTbl.on('rowSelectionChanged', d => { const n = d.length; const sel = document.getElementById('tb-sel'); if(sel) sel.textContent = n?n+' ausgewählt':''; document.querySelectorAll('[data-a=bulkGroup],[data-a=bulkHw]').forEach(b=>b.disabled=!n); });
  const q = document.getElementById('tb-q'), g = document.getElementById('tb-g');
  const f = () => userTbl.setFilter(r => (!q.value || (r.name+' '+r.user).toLowerCase().includes(q.value.toLowerCase())) && (!g.value || r.gid===g.value));
  q.addEventListener('input', f); g.addEventListener('change', f);
}
A.bulkHw = () => { const ids = userTbl?.getSelectedData().map(r=>r.id)||[]; if(ids.length) openM('hw', {fach:'', studentIds:ids, text:'', texts:{}, per:false, due:addDays(today(),7), files:[]}); };
A.bulkGroup = () => { const ids = userTbl?.getSelectedData().map(r=>r.id)||[]; if(!ids.length) return; openM('bulkGroup', {ids, gid:''}); };
M.bulkGroup = d => ({ title:'Lerngruppe zuweisen', body:'<p class="small muted">'+d.ids.length+' Schüler ausgewählt: '+esc(names(d.ids))+'</p>'+fld('Lerngruppe', '<select class="inp" data-k="gid"><option value="">– auswählen –</option>'+groups().map(g=>'<option value="'+esc(g.id)+'">'+esc(g.name)+'</option>').join('')+'</select>'), foot:'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="bulkGroupOk">Zuweisen</button>' });
A.bulkGroupOk = async () => { const d = S.m.d; if(!d.gid) return toast('Bitte eine Lerngruppe wählen.');
  for(const g of groups()){ const has = (g.memberIds||[]); const next = g.id===d.gid ? [...new Set([...has, ...d.ids])] : has.filter(x=>!d.ids.includes(x)); if(next.length!==has.length || g.id===d.gid) await save('groups', g.id, {...strip(g), memberIds:next}); }
  for(const id of d.ids){ const s = byId('students',id); await save('students', id, {...strip(s), groupId:d.gid}); }
  closeM(); toast('Lerngruppe zugewiesen'); };
function vUser(s){
  const h = hwStats(s.id), p = prog(s.id), cs = coursesFor(s); const ex = examsFor(s.id).sort(by('date',-1)); const g = groups().find(x=>(x.memberIds||[]).includes(s.id));
  const gr = ex.map(e=>gradeNum(e.note)).filter(x=>x!=null); const row = (k,v,act) => '<div class="pf-r"><span class="pf-k">'+k+'</span><span class="pf-v">'+v+'</span>'+(act||'<span></span>')+'</div>';
  const hws = hwFor(s.id).sort(by('due',-1)).slice(0,8);
  return '<div class="u-page">'+'<nav class="u-bc"><button data-a="userBack">Benutzer</button>'+mi('chevron_right','sm')+'<span>'+esc(s.name)+'</span></nav>'+
    '<div class="pf-hero">'+ava(s,'xxl')+'<h1>'+esc(s.name)+'</h1><p>Schüler · Klasse '+esc(s.klasse||'–')+(g?' · '+esc(g.name):'')+'</p><div class="pf-act"><button class="nx-btn outlined sm" data-a="newMsgTo" data-id="'+esc(s.id)+'">'+mi('chat','sm')+'Nachricht</button><button class="nx-btn outlined sm" data-a="newHwFor" data-id="'+esc(s.id)+'">'+mi('assignment','sm')+'Hausaufgabe</button><button class="nx-btn outlined sm" data-a="newExam" data-sid="'+esc(s.id)+'">'+mi('quiz','sm')+'Klausur</button></div></div>'+
    '<div class="u-kpis"><div><b>'+fmtN(gr.length?gr.reduce((a,b)=>a+b,0)/gr.length:null)+'</b><span>Notenschnitt</span></div><div><b>'+(h.total?Math.round(h.done/h.total*100)+' %':'–')+'</b><span>Hausaufgaben</span></div><div><b>'+(p.xp||0)+'</b><span>Punkte</span></div><div><b>'+streak(p)+'</b><span>Tage in Folge</span></div></div>'+
    UI.card('Konto', row('Name', esc(s.name), '<button class="nx-btn outlined sm" data-a="editStud" data-id="'+esc(s.id)+'">Ändern</button>')+row('Benutzername', s.username?esc(s.username):'<span class="u-badge bad">kein Zugang</span>', '<button class="nx-btn outlined sm" data-a="editStud" data-id="'+esc(s.id)+'">Ändern</button>')+row('Passwort', '••••••••', '<button class="nx-btn outlined sm" data-a="editStud" data-id="'+esc(s.id)+'">Zurücksetzen</button>')+row('Rolle', 'Schüler')+row('Klasse', esc(s.klasse||'–'), '<button class="nx-btn outlined sm" data-a="editStud" data-id="'+esc(s.id)+'">Ändern</button>')+row('Schule', esc(s.schule||'–'), '<button class="nx-btn outlined sm" data-a="editStud" data-id="'+esc(s.id)+'">Ändern</button>')+row('Lerngruppe', g?esc(g.name):'–', '<button class="nx-btn outlined sm" data-a="editStud" data-id="'+esc(s.id)+'">Ändern</button>')+row('Fächer', (s.faecher||[]).map(f=>'<span class="nx-chip">'+esc(f)+'</span>').join(' ')||'–', '<button class="nx-btn outlined sm" data-a="editStud" data-id="'+esc(s.id)+'">Ändern</button>')+row('Eltern', esc(s.eltern||'–'), '<button class="nx-btn outlined sm" data-a="editStud" data-id="'+esc(s.id)+'">Ändern</button>')+row('Kontakt', esc(s.kontakt||'–'), '<button class="nx-btn outlined sm" data-a="editStud" data-id="'+esc(s.id)+'">Ändern</button>')+row('Geburtstag', s.geburtstag?fmt(s.geburtstag):'–', '<button class="nx-btn outlined sm" data-a="editStud" data-id="'+esc(s.id)+'">Ändern</button>'), {sub:'Zugangsdaten und Stammdaten – alles änderbar'})+
    UI.card('Hausaufgaben & Abgaben', hws.length?hws.map(x=>{ const [l,k] = subStatus(x,s.id); return UI.row({a:'hwReview', data:{id:x.id, s:s.id}, lead:UI.tile(fColor(x.fach),'assignment'), title:esc(short(x.text.split('\n')[0],60)), sub:esc(x.fach)+' · bis '+fmt(x.due), trail:UI.badge(l,k)+mi('chevron_right','u-chev')}); }).join(''):UI.empty('assignment','Keine Hausaufgaben'))+
    UI.card('Klausuren & Noten', ex.length?ex.map(e=>{ const gg = gradeNum(e.note); return UI.row({a:'examOpen', data:{id:e.id}, lead:UI.date(e.date), title:esc(examName(e)), sub:esc(e.fach||''), trail:(gg!=null?'<span class="u-grade g'+Math.round(gg)+'">'+esc(e.note)+'</span>':UI.badge(diffDays(e.date)>=0?rel(e.date):'ohne Note'))+mi('chevron_right','u-chev')}); }).join(''):UI.empty('quiz','Keine Klausuren'))+
    UI.card('Kurse', cs.length?cs.map(c=>{ const pr = {done:(c.lessons||[]).filter(l=>(p.stars?.[lessonKey(c,l)]||0)>0).length, total:(c.lessons||[]).length}; return UI.row({lead:UI.tile(fColor(c.fach), fIcon(c.fach)), title:esc(c.title), sub:pr.done+' von '+pr.total+' Blättern', extra:'<span class="u-prog sm"><i style="width:'+(pr.total?pr.done/pr.total*100:0)+'%"></i></span>'}); }).join(''):UI.empty('school','Keine Kurse'))+
    UI.card('Lernaktivität', heat(p.days))+
    UI.card('Gefahrenbereich', UI.row({a:'editStud', data:{id:s.id}, lead:mi('delete','u-red'), title:'Benutzer löschen', sub:'Konto, Fortschritt und Klausuren werden entfernt.'}), {cls:'danger'})+'</div>';
}
A.userBack = () => { S.ui.user = null; render(); };

/* ---------- EINSTELLUNGEN: Darstellung als Symbol-Auswahl ---------- */
{ const vE = vEinstellungen; vEinstellungen = function(){ const th = pref('theme')||'system'; const fsz = pref('fsize')||'normal';
  const seg = (k, cur, items) => '<div class="ic-seg" role="radiogroup">'+items.map(([v,icon,l])=>'<label class="'+(cur===v?'on':'')+'" title="'+l+'"><input type="radio" name="'+k+'" data-a="stSet" data-k="'+k+'" value="'+v+'"'+(cur===v?' checked':'')+'>'+mi(icon)+'<span>'+l+'</span></label>').join('')+'</div>';
  const html = vE(); return html.replace(/<section class="pg-card"><h2>Darstellung<\/h2>[\s\S]*?<\/section>/, '<section class="pg-card"><h2>Darstellung</h2><div class="pf-r"><span class="pf-k">Design</span>'+seg('theme', th, [['system','brightness_medium' in MS?'brightness_medium':'contrast','Automatisch'],['light','light_mode','Hell'],['dark','dark_mode','Dunkel']])+'<span></span></div><div class="pf-r"><span class="pf-k">Schriftgröße</span>'+seg('fsize', fsz, [['normal','text_fields','Normal'],['gross','format_size','Groß'],['sehrgross','format_size','Sehr groß']])+'<span></span></div></section>')
    .replace(/<section class="pg-card"><h2>Barrierefreiheit<\/h2><h3 class="st-h3">Schriftgröße<\/h3><div class="st-grid">[\s\S]*?<\/div>/, '<section class="pg-card"><h2>Barrierefreiheit</h2>'); }; }


/* ---------- Rechte: Schüler lesen, Lehrkraft verwaltet ---------- */
const ROLE_CAN = { teacher:new Set(['*']), student:new Set(['hw.check','hw.submit','hw.ask','msg.send','course.play','profile.pw','profile.export']) };
const can = p => { const r = isTeacher()?'teacher':'student'; return ROLE_CAN[r].has('*') || ROLE_CAN[r].has(p); };
{ const guard = (name) => { const f = A[name]; if(!f) return; A[name] = (...a) => isTeacher() ? f(...a) : toast('Das kann nur deine Lehrkraft eintragen.'); };
  ['newExam','saveExam','delExam','newTermin','saveTermin','newEntry','newHw','newCourse','editCourse','docNew','dvNewFolder','newGroup','newStud','editStud','editGroup','impEdit'].forEach(guard);
  const eo = A.examOpen; A.examOpen = el => isTeacher() ? eo(el) : openM('examView', {id:el.dataset.id}); }
M.examView = d => { const e = byId('exams', d.id); const g = gradeNum(e.note);
  return { title:esc(examName(e)), body:'<div class="u-card flat">'+
    '<div class="pf-r"><span class="pf-k">Fach</span><span class="pf-v">'+esc(e.fach||'–')+'</span><span></span></div>'+
    '<div class="pf-r"><span class="pf-k">Datum</span><span class="pf-v">'+fmt(e.date)+' · '+rel(e.date)+'</span><span></span></div>'+
    '<div class="pf-r"><span class="pf-k">Note</span><span class="pf-v">'+(g!=null?'<span class="u-grade g'+Math.round(g)+'">'+esc(e.note)+'</span>':'noch keine')+'</span><span></span></div>'+
    (e.themen?'<div class="pf-r"><span class="pf-k">Themen</span><span class="pf-v">'+esc(e.themen).replace(/\n/g,'<br>')+'</span><span></span></div>':'')+'</div>'+
    '<p class="u-note">Klausuren und Noten trägt deine Lehrkraft ein. Falls etwas fehlt oder falsch ist, schreib ihr eine Nachricht.</p>',
    foot:'<button class="btn ghost" data-a="closeM">Schließen</button><a class="btn primary" href="#nachrichten" data-a="closeM">Nachricht an Lehrkraft</a>' }; };


/* ---------- Illustrationen statt Farbklecksen (Kurse & Lernmodus) ---------- */
const UD_PAGE = {start:'BackToSchool', nachrichten:'Messaging', kursmappe:'ToDoList', aufgaben:'ToDoList', klausuren:'DataReport', fortschritt:'Report', kalender:'Events', dateien:'FileSearching', dokumente:'TakingNotes', schueler:'Together', kurse:'Studying', profil:'Hello', einstellungen:'Hello', anfragen:'HighFive', notizen:'TakingNotes'};
const udSvg = (n, cls='') => { const v = (window.NX_UD||{})[n]; return v ? '<span class="udi '+cls+'">'+v+'</span>' : ''; };
const ill = k => { const n = ({start:'BackToSchool', right:'HighFive', wrong:'Thoughts', part:'Thoughts', end:'Celebration'})[k] || UD_PAGE[S.route] || 'BackToSchool'; return udSvg(n) || ''; };
function cCover(c, big){ const pool = Object.keys(window.NX_ILL||{}).filter(k=>/^p\d+$/.test(k)); let h = 0; for(const ch of String(c.id||c.title)) h = (h*31 + ch.charCodeAt(0))>>>0; const k = pool.length ? pool[h % pool.length] : '_'; return '<div class="ncc-img ill-cov'+(big?' big':'')+'" style="--cc:'+fColor(c.fach)+'">'+ill(k)+'</div>'; }
const _renderP = renderP;
renderP = function(){
  _renderP(); const p = S.p, el = $('#player .play'); if(!p || !el) return;
  el.classList.add('np'); el.style.setProperty('--cc', fColor(p.c.fach));
  const fcls = el.querySelector('.p-foot')?.className || '';
  const k = p.phase==='intro' ? (p.l.test?'test':'intro') : p.phase==='end' ? 'end' : /right/.test(fcls) ? 'right' : /wrong|part/.test(fcls) ? 'wrong' : (p.c.fach in (window.NX_ILL||{}) ? p.c.fach : '_');
  const total = p.qs.length;
  const aside = document.createElement('aside'); aside.className = 'p-ill';
  aside.innerHTML = '<div class="pi-top"><span class="pi-f">'+esc(p.c.fach||'')+'</span><b>'+esc(p.c.title)+'</b><span>'+esc(p.l.title)+'</span></div><div class="pi-art">'+ill(k)+'</div>'+
    (p.phase==='q'||p.phase==='fb' ? '<div class="pi-steps">'+p.qs.map((q,i)=>'<i class="'+(i<p.i||(i===p.i&&p.phase==='fb')?(p.wrong.includes(i)?'bad':'ok'):i===p.i?'cur':'')+'"></i>').join('')+'</div><div class="pi-n">Aufgabe '+(p.i+1)+' von '+total+'</div>' : '');
  el.insertBefore(aside, el.querySelector('.p-main'));
  el.querySelectorAll('.ws-h .brand').forEach(n=>n.remove());
};


/* ---------- Für Schüler: Fehler gezielt üben ---------- */
A.pWrong = () => { const p = S.p; const qs = p.wrong.map(i=>({...p.qs[i]})); if(!qs.length) return; const max = qs.reduce((a,q)=>a+pts(q),0);
  S.p = {c:p.c, l:{...p.l, title:p.l.title+' – Fehler üben', intro:p.l.intro}, li:p.li, qs, i:0, phase:'q', ans:{}, got:0, max, wrong:[], res:null, practice:true}; renderP(); };
{ const fl = finishLesson; finishLesson = async function(){ const p = S.p; if(!p.practice) return fl(); const pct = p.max ? p.got/p.max : 0; p.phase = 'end'; p.stars = pct>=.9?3:pct>=.7?2:pct>=.4?1:0; p.xp = 0; p.pct = Math.round(pct*100); renderP(); }; }
{ const rp = renderP; renderP = function(){ rp(); const p = S.p; if(p?.phase!=='end') return; const f = $('#player .p-foot-in'); if(!f) return;
  if(p.wrong.length && !f.querySelector('[data-a=pWrong]')) f.insertAdjacentHTML('afterbegin', '<button class="btn ghost" data-a="pWrong">'+mi('replay' in MS?'replay':'refresh','sm')+p.wrong.length+' Fehler üben</button>');
  if(p.practice){ const n = f.querySelector('[data-a=pNext]'); if(n) n.remove(); } }; }

/* ---------- Für Schüler: „Heute für dich“ – automatischer Lernplan ---------- */
function todayPlan(){
  const sid = S.session.id, items = [];
  hwFor(sid).filter(h=>!isDone(h.id,sid)).sort(by('due')).slice(0,3).forEach(h=>{ const n = diffDays(h.due); items.push({prio:n<0?0:n<=1?1:3, row:UI.row({href:'kursmappe', lead:UI.tile(fColor(h.fach),'assignment'), title:'Hausaufgabe '+esc(h.fach), sub:esc(short(h.text.split('\n')[0],60))+' · bis '+fmt(h.due), trail:UI.badge(n<0?'überfällig':rel(h.due), n<0?'bad':n<=1?'warn':'')+mi('chevron_right','u-chev')})}); });
  examsFor(sid).filter(e=>{ const n = diffDays(e.date); return n>=0 && n<=14; }).sort(by('date')).slice(0,2).forEach(e=>{ const n = diffDays(e.date); const c = coursesFor(me()).find(x=>x.fach===e.fach && (x.lessons||[]).length);
    items.push({prio:n<=3?1:2, row:UI.row({a:c?'openCourse':'examOpen', data:c?{id:c.id}:{id:e.id}, lead:UI.tile(fColor(e.fach),'quiz'), title:'Für die '+esc(e.fach)+'-Klausur üben', sub:(e.themen?esc(short(String(e.themen).replace(/\n/g,' · '),60)):'Klausur '+fmt(e.date))+(c?' · Kurs: '+esc(c.title):''), trail:UI.badge(n===0?'heute':n===1?'morgen':'in '+n+' Tagen', n<=3?'bad':'warn')+mi('chevron_right','u-chev')})}); });
  const p = prog(sid); for(const c of coursesFor(me())){ const i = (c.lessons||[]).findIndex(l=>!(p.stars?.[lessonKey(c,l)]>0)); if(i>=0){ items.push({prio:4, row:UI.row({a:'planPlay', data:{c:c.id, i}, lead:UI.tile(fColor(c.fach),'play_arrow'), title:'Weiterlernen: '+esc(c.lessons[i].title), sub:esc(c.title)+' · Blatt '+(i+1)+' von '+c.lessons.length, trail:'<span class="u-badge info">ca. '+Math.max(5, Math.round((c.lessons[i].questions||[]).length*1.5))+' Min.</span>'+mi('chevron_right','u-chev')})}); break; } }
  return items.sort((a,b)=>a.prio-b.prio).map(x=>x.row).join('');
}
A.planPlay = el => startLesson(el.dataset.c, Number(el.dataset.i));
{ const vs = vStart; vStart = function(){ const html = vs(); if(isTeacher()) return html; const plan = todayPlan();
  const card = UI.card('Heute für dich', plan || UI.empty('task_alt','Alles erledigt','Keine offenen Hausaufgaben und keine Klausur in Sicht.'), {sub:'Automatisch aus Hausaufgaben, Klausuren und Kursen zusammengestellt'});
  return html.replace('<div class="w-kpis">', '<div class="st-plan">'+card+'</div><div class="w-kpis">'); }; }


/* ---------- MEIN UNTERRICHT v2: eine Liste aller Stunden, Hausaufgabe in derselben Zeile ---------- */
function kmAll(){ const fs = kmFaecher(); const seen = new Set(); const rows = [];
  fs.forEach(f=>kmTimeline(f).forEach(x=>{ const key = x.kind==='e' ? 'e'+x.e.id : 'h'+x.hws[0].id; if(seen.has(key)) return; seen.add(key); rows.push(x); }));
  return rows.sort((a,b)=>String(b.date).localeCompare(String(a.date))); }
function hwStatusHtml(h){ const t = isTeacher();
  if(t){ const ids = (h.studentIds||[]).filter(id=>byId('students',id)); const done = ids.filter(id=>isDone(h.id,id)).length; const sub = ids.filter(id=>{ const a = stOf(h.id,id)?.abgabe; return a && (a.files?.length||a.text); }).length;
    return '<button class="km-st" data-a="hwReview" data-id="'+esc(h.id)+'" title="Abgaben und Status">'+(h.abgabe?sub+'/'+ids.length+' abgegeben':done+'/'+ids.length+' erledigt')+'</button>'; }
  const sid = S.session.id; const st = stOf(h.id,sid)||{}; const [l,k] = subStatus(h,sid);
  return '<label class="km-ck" title="Als erledigt markieren"><input type="checkbox" data-a="hwCheck" data-id="'+esc(h.id)+'"'+(st.done?' checked':'')+'><span class="km-stx '+k+'">'+l+'</span></label>'+(h.abgabe?'<button class="km-st abg" data-a="hwAbgabe" data-id="'+esc(h.id)+'">'+(st.abgabe?'Abgabe ansehen':'Abgeben')+'</button>':'');
}
const fileLinks = fs => (fs||[]).map(f=>'<a class="km-file" href="#" data-a="openFile" data-p="'+esc(f.path||'')+'" title="'+esc(f.name)+'">'+kIcon({name:f.name, mime:f.type},'sm')+'<span>'+esc(f.name)+'</span></a>').join('');
function vKursmappe(){
  const t = isTeacher(); const fs = kmFaecher(); const ff = S.ui.kmF || 'alle'; const q = (S.ui.kmQ||'').toLowerCase();
  let rows = kmAll(); if(ff!=='alle') rows = rows.filter(x=> x.kind==='e' ? entryFaecher(x.e).includes(ff) : x.hws[0].fach===ff);
  if(q) rows = rows.filter(x=>((x.e?.thema||'')+' '+(x.e?.inhalt||'')+' '+x.hws.map(h=>h.text).join(' ')).toLowerCase().includes(q));
  const open = S.ui.kmOpenId;
  const list = rows.map(x=>{ const e = x.e; const id = e ? 'e'+e.id : 'h'+x.hws[0].id; const isOpen = open===id; const fach = e ? entryFaecher(e).join(', ') : x.hws[0].fach; const d = parse(x.date);
    const hw = x.hws.map(h=>{ const n = diffDays(h.due); return '<div class="km-hw km-sec"><span class="km-hwl km-lab">'+mi('assignment','sm')+'Hausaufgabe <em class="'+(n<0&&!isDone(h.id,S.session?.id)?'bad':'')+'">bis '+fmt(h.due)+'</em></span><span class="km-hwt">'+esc(h.text).replace(/\n/g,'<br>')+'</span>'+(h.files?.length?'<span class="km-files km-mat"><span class="km-ml">Material</span>'+fileLinks(h.files)+'</span>':'')+'<span class="km-act">'+hwStatusHtml(h)+(isOpen&&!t?'<button class="km-st" data-a="hwNote" data-id="'+esc(h.id)+'">Frage stellen</button>':'')+(t?'<button class="nx-ib sm" data-a="editHw" data-id="'+esc(h.id)+'" aria-label="Hausaufgabe bearbeiten">'+mi('edit')+'</button>':'')+'</span>'+(!t&&isOpen&&stOf(h.id,S.session.id)?.feedback?'<span class="km-fb"><b>Rückmeldung:</b> '+esc(stOf(h.id,S.session.id).feedback)+'</span>':'')+'</div>'; }).join('');
    return '<article class="km-r'+(isOpen?' open':'')+'">'+
      '<button class="km-hit" data-a="kmToggle" data-id="'+id+'" aria-expanded="'+isOpen+'" aria-label="'+esc(e?e.thema:'Aufgabe')+' '+(isOpen?'zuklappen':'aufklappen')+'"></button>'+
      '<div class="km-d"><b>'+d.getDate()+'.'+(d.getMonth()+1)+'.</b><small>'+['So','Mo','Di','Mi','Do','Fr','Sa'][d.getDay()]+'</small></div>'+
      '<div class="km-c"><div class="km-h"><span class="km-f">'+esc(fach||'')+'</span><b>'+esc(e?e.thema:'Hausaufgabe')+'</b>'+(t&&e?'<span class="km-w">'+esc(names(e.studentIds))+'</span>':'')+''+'</div>'+
        (e?.inhalt||e?.files?.length?'<div class="km-sec km-u"><span class="km-lab">'+mi('school','sm')+'Im Unterricht</span>'+(e.inhalt?'<div class="km-in">'+esc(e.inhalt).replace(/\n/g,'<br>')+'</div>':'')+(e.files?.length?'<div class="km-files km-mat"><span class="km-ml">Material</span>'+fileLinks(e.files)+'</div>':'')+'</div>':'')+hw+
        (isOpen&&t&&e?'<div class="km-tools"><button class="nx-btn outlined sm" data-a="editEntry" data-id="'+esc(e.id)+'">'+mi('edit','sm')+'Stunde bearbeiten</button></div>':'')+
      '</div>'+mi(isOpen?'expand_less' in MS?'expand_less':'chevron_right':'chevron_right','km-chev')+'</article>'; }).join('');
  return '<div class="u-page">'+UI.head('kursmappe','Mein Unterricht', t?'Alle Stunden mit Inhalt, Material und Hausaufgabe – neueste zuerst.':'Was im Unterricht gemacht wurde und deine Hausaufgaben – neueste zuerst.', t?'<button class="nx-btn filled" data-a="newEntry">'+mi('add')+'Stunde eintragen</button>':'')+
    '<div class="km-bar"><div class="u-tbsearch">'+mi('search','sm')+'<input id="km-q" value="'+esc(S.ui.kmQ||'')+'" placeholder="Stunden und Hausaufgaben durchsuchen" aria-label="Suchen"></div>'+
      '<div class="km-fs">'+['alle',...fs].map(f=>'<button class="'+(ff===f?'on':'')+'" data-a="kmF" data-f="'+esc(f)+'">'+(f==='alle'?'Alle':esc(f))+'</button>').join('')+'</div>'+(t?'<span class="u-filter in">'+filterSel()+'</span>':'')+'</div>'+
    '<section class="u-card km2">'+(list||UI.empty('menu_book', q||ff!=='alle'?'Nichts gefunden':'Noch keine Stunden', t?'Trage die erste Stunde ein – mit Inhalt, Material und Hausaufgabe.':'Sobald deine Lehrkraft eine Stunde einträgt, steht sie hier.'))+'</section></div>';
}
A.kmToggle = el => { S.ui.kmOpenId = S.ui.kmOpenId===el.dataset.id ? null : el.dataset.id; render(); };
A.kmF = el => { S.ui.kmF = el.dataset.f; render(); };
document.addEventListener('input', e => { if(e.target.id==='km-q'){ S.ui.kmQ = e.target.value; clearTimeout(S.ui._kmt); S.ui._kmt = setTimeout(()=>{ render(); const q = $('#km-q'); if(q){ q.focus(); q.setSelectionRange(q.value.length,q.value.length); } }, 200); } });


/* =====================================================================
   DESIGN 2.0 – schwebende Navigationsschiene, schwebende Kopfzeile, Glas,
   Formulare in Vollansicht, Schüler per Eingabe auswählen
   ===================================================================== */
function render(){
  syncFaecher();
  const app = $('#app');
  if(!S.ready) return;
  if(!S.session){ if($('#app .lg2,#app .lgs')) return; app.innerHTML = loginView(); $('#lg-user')?.focus(); return; }
  if(S.session.role==='student' && !me()){ logout(); return; }
  if(S.route!=='start' && !PAGES.includes(S.route) && !appsFor().some(a=>a.id===S.route)) S.route = 'start';
  const b = badges(); b.kursmappe = (b.kursmappe||0) + (b.aufgaben||0);
  const nb = unread(), rem = reminders().length;
  const who = isTeacher() ? {name:set().teacherName||'Lehrkraft', color:'#1D4ED8'} : me();
  const activeSearch = document.activeElement?.id==='q';
  S.chat.focus = document.activeElement?.id==='chat-in';
  const rail = sideNav(b, who);
  app.innerHTML =
  '<div class="nx2'+(S.ui.drawer?' drawer':'')+'">'+
    '<header class="tb"><button class="nx-ib tb-burger" data-a="drawer" aria-label="Menü">'+mi('menu')+'</button><a class="tb-brand" href="#start">'+logo(34)+'<span class="wm">teach<b>IO</b></span></a>'+
      '<div class="nx-search search tb-search">'+mi('search','s-ic')+'<input id="q" placeholder="In teachIO suchen" value="'+esc(S.ui.q)+'" autocomplete="off" aria-label="Suchen">'+(S.ui.q?'<button class="nx-ib s-x" data-a="clearSearch" aria-label="Suche löschen">'+mi('close')+'</button>':'')+searchResults()+'</div>'+
      '<div class="tb-r"><button class="nx-ib tb-theme" data-a="themeToggle" aria-label="Hell oder dunkel" title="Hell / Dunkel">'+mi(isDark()?'light_mode' in MS?'light_mode':'settings':'dark_mode' in MS?'dark_mode':'settings')+'</button><button class="nx-ib" data-a="newMenu" aria-label="Neu erstellen" title="Neu">'+mi('add')+'</button><a class="nx-ib" href="#einstellungen" aria-label="Einstellungen" title="Einstellungen">'+mi('settings')+'</a><button class="nx-ib ib" data-a="notifs" aria-label="Benachrichtigungen" title="Benachrichtigungen">'+mi('notifications')+(nb?'<span class="dotn">'+nb+'</span>':(rem?'<span class="dotw"></span>':''))+'</button><button class="nx-av" data-a="acct" aria-label="Konto: '+esc(who.name)+'">'+ava(who,'sm')+'</button></div></header>'+
    '<nav class="rl sb2" aria-label="Navigation">'+rail+'</nav>'+
    '<div class="nx-scrim" data-a="drawer"></div>'+
    '<main class="mn'+(['nachrichten','kalender','klausuren','kursmappe','fortschritt','dateien','dokumente','schueler','kurse','start','profil','einstellungen','notizen','anfragen'].includes(S.route)&&!(S.route==='dokumente'&&S.ui.doc)&&!(S.route==='kurse'&&S.ui.course)?' full':'')+'"><div class="sf r-'+S.route+'">'+(S.slow?'<div class="nx-banner">'+mi('warning')+'Verbindung langsam – Daten sind evtl. nicht aktuell</div>':'')+view()+'</div></main>'+
    (S.m && !SMALL_M.has(S.m.type) ? '' : '')+popover()+
  '</div>';
  if(activeSearch){ const q = $('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  afterChatRender();
}
/* Formulare: immer Vollansicht (nur Rückfragen bleiben klein) */
const SMALL_M = new Set(['confirm']);
function renderM(){
  const m = S.m; const host = $('#modal'); if(!m){ host.innerHTML=''; document.body.classList.remove('pv-open'); return; }
  const fn = M[m.type]; if(!fn) return; const r = fn(m.d); const title = String(r.title).replace(/<[^>]+>/g,'').trim();
  if(SMALL_M.has(m.type)){ host.innerHTML = '<div class="ov" data-a="ovClose"><div class="dlg" role="alertdialog" aria-modal="true" aria-label="'+esc(title)+'"><div class="dlg-h"><h2>'+r.title+'</h2></div><div class="dlg-b">'+r.body+'</div>'+(r.foot?'<div class="dlg-f">'+r.foot+'</div>':'')+'</div></div>'; }
  else { document.body.classList.add('pv-open');
    host.innerHTML = '<div class="pv" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><header class="pv-h"><button class="nx-ib" data-a="closeM" aria-label="Zurück">'+mi('arrow_back')+'</button><h1>'+r.title+'</h1><div class="pv-act">'+(r.foot||'')+'</div></header><div class="pv-b"><div class="pv-in">'+r.body+'</div></div></div>'; }
  const f = $('#modal [autofocus]'); if(f && !renderM._noFocus) f.focus();
}
{ const cm = closeM; closeM = function(){ cm(); document.body.classList.remove('pv-open'); }; }
document.addEventListener('keydown', e => { if(e.key==='Escape' && S.m && !e.target.closest('.tok')) closeM(); });

/* Schüler & Klassen per Eingabe wählen (Token-Feld mit Vorschlägen) */
function studPick(k, sel){
  if(!students().length) return '<p class="muted small">Lege zuerst Schüler an.</p>';
  sel = sel || [];
  const chips = sel.map(id=>byId('students',id)).filter(Boolean).map(s=>'<span class="tok-c">'+ava(s,'xs')+esc(s.name)+'<button type="button" data-a="tokRm" data-k="'+esc(k)+'" data-v="'+esc(s.id)+'" aria-label="'+esc(s.name)+' entfernen">'+mi('close')+'</button></span>').join('');
  return '<div class="tok" data-k="'+esc(k)+'">'+chips+'<input class="tok-in" data-tok="'+esc(k)+'" placeholder="'+(sel.length?'Weitere hinzufügen …':'Klasse oder Namen eintippen …')+'" autocomplete="off" aria-label="Schüler oder Klasse eintippen"><div class="tok-s" role="listbox"></div></div>'+
    (sel.length?'<small class="tok-n">'+sel.length+' ausgewählt · <button type="button" class="lnk" data-a="tokClear" data-k="'+esc(k)+'">alle entfernen</button></small>':'');
}
function tokSuggest(input){ const k = input.dataset.tok, q = input.value.trim().toLowerCase(), box = input.parentElement.querySelector('.tok-s'); const sel = getPath(S.m.d,k)||[];
  const gs = groups().filter(g=>!q || g.name.toLowerCase().includes(q)).map(g=>({t:'g', id:g.id, name:g.name, sub:(g.memberIds||[]).filter(id=>byId('students',id)).length+' Schüler', ids:(g.memberIds||[]).filter(id=>byId('students',id))})).filter(g=>g.ids.length);
  const ss = students().filter(s=>!sel.includes(s.id) && (!q || s.name.toLowerCase().includes(q) || (s.username||'').toLowerCase().includes(q))).map(s=>({t:'s', id:s.id, name:s.name, sub:'Klasse '+(s.klasse||'–'), s}));
  const items = [...gs, ...ss].slice(0,8);
  box.innerHTML = items.length ? items.map((x,i)=>'<button type="button" role="option" class="tok-o'+(i===0?' hi':'')+'" data-a="tokAdd" data-k="'+esc(k)+'" data-ids="'+esc(x.t==='g'?x.ids.join(','):x.id)+'">'+(x.t==='g'?'<span class="tok-gi">'+mi('groups' in MS?'groups':'group')+'</span>':ava(x.s,'xs'))+'<span><b>'+esc(x.name)+'</b><small>'+(x.t==='g'?'Klasse/Gruppe · '+x.sub:esc(x.sub))+'</small></span></button>').join('') : '<div class="tok-none">Keine Treffer</div>';
  box.classList.toggle('on', document.activeElement===input); }
document.addEventListener('focusin', e => { if(e.target.classList?.contains('tok-in')) tokSuggest(e.target); });
document.addEventListener('input', e => { if(e.target.classList?.contains('tok-in')) tokSuggest(e.target); });
document.addEventListener('focusout', e => { if(e.target.classList?.contains('tok-in')) setTimeout(()=>{ const b = e.target.parentElement?.querySelector('.tok-s'); if(b && !b.contains(document.activeElement)) b.classList.remove('on'); }, 150); });
document.addEventListener('keydown', e => { const t = e.target; if(!t.classList?.contains('tok-in')) return; const box = t.parentElement.querySelector('.tok-s'); const os = [...box.querySelectorAll('.tok-o')]; let i = os.findIndex(o=>o.classList.contains('hi'));
  if(e.key==='ArrowDown' || e.key==='ArrowUp'){ e.preventDefault(); if(!os.length) return; os[i]?.classList.remove('hi'); i = (i + (e.key==='ArrowDown'?1:-1) + os.length) % os.length; os[i].classList.add('hi'); }
  else if(e.key==='Enter'){ e.preventDefault(); if(os[i]) A.tokAdd(os[i]); }
  else if(e.key==='Backspace' && !t.value){ const k = t.dataset.tok; const arr = getPath(S.m.d,k)||[]; if(arr.length){ setPath(S.m.d,k,arr.slice(0,-1)); tokRefocus(k); } }
  else if(e.key==='Escape'){ box.classList.remove('on'); } });
function tokRefocus(k){ rerenderM(); const i = document.querySelector('.tok-in[data-tok="'+k+'"]'); if(i){ i.focus(); } }
A.tokAdd = el => { const k = el.dataset.k; const ids = el.dataset.ids.split(',').filter(Boolean); const arr = getPath(S.m.d,k)||[]; setPath(S.m.d, k, [...new Set([...arr, ...ids])]); tokRefocus(k); };
A.tokRm = el => { const k = el.dataset.k; setPath(S.m.d, k, (getPath(S.m.d,k)||[]).filter(x=>x!==el.dataset.v)); tokRefocus(k); };
A.tokClear = el => { setPath(S.m.d, el.dataset.k, []); tokRefocus(el.dataset.k); };

/* App-Farben moderner und kräftiger */
Object.assign(APP_ICON, {
  start:['#64748B','#334155','home'], kurse:['#6366F1','#4338CA','school'], kursmappe:['#FB923C','#EA580C','menu_book'], klausuren:['#F43F5E','#BE123C','quiz'],
  fortschritt:['#A855F7','#7E22CE','monitoring'], kalender:['#22D3EE','#0891B2','calendar_month'], nachrichten:['#34D399','#059669','forum'],
  dateien:['#FBBF24','#D97706','folder'], dokumente:['#60A5FA','#2563EB','description'], schueler:['#94A3B8','#475569','group']
});

/* Anmeldung: Vollbild mit Illustrationen */
function loginView(){
  const pics = ['p0','p4','p1','p7','p2','p5'].map((k,i)=>'<div class="lg2-pic p'+i+'">'+((window.NX_ILL||{})[k]||'')+'</div>').join('');
  return '<div class="lg2">'+
    '<section class="lg2-art" aria-hidden="true"><div class="lg2-brand">'+logo(44)+'<span class="wm">teach<b>IO</b></span></div><div class="lg2-pics">'+pics+'</div><div class="lg2-claim"><h2>Lernen. Organisieren. Verbinden.</h2><p>Kurse, Unterricht, Hausaufgaben, Klausuren und Nachrichten – an einem Ort.</p></div></section>'+
    '<main class="lg2-form"><form id="loginForm" class="lg2-card" autocomplete="on" novalidate>'+
      '<div class="lg2-logo">'+logo(52)+'</div><h1>Willkommen zurück</h1><p class="lg2-sub">Melde dich mit deinem teachIO-Zugang an.</p>'+
      '<div class="of"><input id="lg-user" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder=" " required><label for="lg-user">Benutzername</label></div>'+
      '<div class="of"><input id="lg-pw" name="password" type="password" autocomplete="current-password" placeholder=" " required><label for="lg-pw">Passwort</label></div>'+
      '<label class="lg-show"><input type="checkbox" data-a="pwToggle"> Passwort anzeigen</label>'+
      '<div class="auth-err" id="auth-err" role="alert"></div>'+
      '<button class="nx-btn filled lg2-btn" type="submit" id="lg-btn">Anmelden</button>'+
      '<p class="lg-hint">Passwort vergessen? Deine Lehrkraft setzt es in der Benutzerverwaltung zurück.</p>'+
    '</form></main></div>';
}


/* ---------- Startseite 2.0: ruhige Kennzahlen, Ringe, Linien statt Balken ---------- */
function spark(vals, w=96, h=28){ if(!vals.length) return ''; const mx = Math.max(1,...vals); const pts = vals.map((v,i)=>[i*(w/(vals.length-1||1)), h-3-(v/mx)*(h-6)]);
  const d = pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');
  return '<svg class="spark" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" aria-hidden="true"><path d="'+d+' L'+w+' '+h+' L0 '+h+' Z" fill="color-mix(in srgb,var(--md-primary) 12%,transparent)"/><path d="'+d+'" fill="none" stroke="var(--md-primary)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>'; }
const daysSeries = (days, n=14) => { const set = new Set(days||[]); return Array.from({length:n},(_,i)=>set.has(addDays(today(), i-n+1))?1:0).reduce((acc,v,i)=>{ acc.push(((acc[i-1]||0)*0.55)+v); return acc; },[]); };
function heat2(days){ const set = new Set(days||[]); const d0 = parse(today()); const weeks = 12; const start = addDays(today(), -(weeks*7-1) - ((d0.getDay()+6)%7) + 6); let cells = '', months = '', lastM = -1;
  for(let w=0; w<weeks; w++){ const first = parse(addDays(start, w*7)); if(first.getMonth()!==lastM){ months += '<span style="grid-column:'+(w+1)+'">'+['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'][first.getMonth()]+'</span>'; lastM = first.getMonth(); } }
  for(let i=0;i<weeks*7;i++){ const k = addDays(start,i); cells += '<i class="'+(set.has(k)?'on':'')+(k===today()?' now':'')+(k>today()?' fut':'')+'" title="'+fmt(k)+(set.has(k)?' · gelernt':'')+'"></i>'; }
  return '<div class="hm2"><div class="hm2-m">'+months+'</div><div class="hm2-g">'+cells+'</div><div class="hm2-l"><span>weniger</span><i></i><i class="on"></i><span>gelernt</span></div></div>'; }
function vStart(){
  const t = isTeacher(); const b = badges(); b.kursmappe = (b.kursmappe||0)+(b.aufgaben||0);
  const who = t ? (set().teacherName||'') : me().name.split(' ')[0];
  const rem = reminders();
  const ev = events().filter(e=>{ const n = diffDays(e.date); return n>=0 && n<=21 && !e.done; }).sort((a,c)=>String(a.date).localeCompare(String(c.date))).slice(0,5);
  const KIND = {hw:'Abgabe', exam:'Klausur', termin:'Termin', stunde:'Stunde', skl:'Schulklausur'};
  const anst = ev.length ? ev.map(e=>UI.row({href:e.link==='termin'?'kalender':e.link==='aufgaben'?'kursmappe':e.link, lead:UI.date(e.date), title:esc(e.title.replace(/^Abgabe: /,'')), sub:KIND[e.kind]||'', trail:(diffDays(e.date)<=1?UI.badge(rel(e.date),'bad'):'')+mi('chevron_right','u-chev')})).join('') : UI.empty('event','Nichts in den nächsten drei Wochen');
  const apps = '<section class="st-panel"><div class="st-apps">'+appsFor().map(a=>'<a class="st-app" href="#'+a.id+'"><span class="st-tile" style="--tile:'+(ACC[a.id]||'#1A73E8')+'">'+appIcon(a.id)+(b[a.id]?'<span class="st-cnt">'+b[a.id]+'</span>':'')+'</span><span class="st-an">'+esc(a.name)+'</span></a>').join('')+'</div></section>';
  const metric = (label, value, extra='') => '<div class="ov2-m"><span class="ov2-l">'+label+'</span><span class="ov2-v">'+value+'</span>'+extra+'</div>';
  let body = '';
  if(t){
    const studs = students(); const open = data('homework').filter(h=>(h.studentIds||[]).some(id=>byId('students',id)&&!isDone(h.id,id))).length;
    const all = studs.map(s=>{ const h = hwStats(s.id), p = prog(s.id); const g = examsFor(s.id).map(e=>gradeNum(e.note)).filter(x=>x!=null); return {s, hw:h.total?h.done/h.total*100:null, g:g.length?g.reduce((a,b)=>a+b,0)/g.length:null, days:(p.days||[]).filter(d=>diffDays(d)>-14).length, p}; });
    const avgHw = all.filter(x=>x.hw!=null); const avgG = all.filter(x=>x.g!=null);
    body = '<div class="w-kpis ov2">'+metric('Schüler', studs.length)+metric('Offene Hausaufgaben', open)+metric('Erledigt im Schnitt', avgHw.length?Math.round(avgHw.reduce((a,x)=>a+x.hw,0)/avgHw.length)+' %':'–')+metric('Notenschnitt', fmtN(avgG.length?avgG.reduce((a,x)=>a+x.g,0)/avgG.length:null))+'</div>'+
      '<div class="w-grid2">'+UI.card('Schüler im Überblick', all.length ? '<div class="so-h"><span>Schüler</span><span>Hausaufgaben</span><span>Schnitt</span><span>Aktivität (14 Tage)</span><span></span></div>'+all.map(x=>'<a class="so-r" href="#schueler" data-a="goUser" data-id="'+esc(x.s.id)+'"><span class="so-n">'+ava(x.s,'sm')+'<b>'+esc(x.s.name)+'</b></span><span class="so-hw">'+(x.hw==null?'<span class="muted">–</span>':ring(x.hw,30,4)+'<b>'+Math.round(x.hw)+' %</b>')+'</span><span>'+(x.g==null?'<span class="muted">–</span>':'<span class="u-grade g'+Math.round(x.g)+'">'+fmtN(x.g)+'</span>')+'</span><span class="so-sp">'+spark(daysSeries(x.p.days))+'<small>'+x.days+' Tage</small></span>'+mi('chevron_right','u-chev')+'</a>').join('') : UI.empty('group','Noch keine Schüler'), {cls:'span2'})+
      UI.card('Anstehend', anst)+'</div>';
  } else {
    const s = me(), p = prog(s.id), hs = hwStats(s.id), cs = coursesFor(s);
    const ex = examsFor(s.id).filter(e=>gradeNum(e.note)!=null).sort(by('date'));
    const avg = ex.length ? ex.reduce((a,e)=>a+gradeNum(e.note),0)/ex.length : null;
    MOUNTS.push(() => gradeChart2(ex));
    body = '<div class="w-kpis ov2">'+metric('Notenschnitt', fmtN(avg))+metric('Hausaufgaben erledigt', hs.total?Math.round(hs.done/hs.total*100)+' %':'–')+metric('Punkte', (p.xp||0), '<span class="ov2-s">Level '+level(p.xp).lv+'</span>')+metric('Lernserie', streak(p)+' Tage')+'</div>'+
      '<div class="w-grid2">'+
        UI.card('Meine Noten', ex.length?'<div class="ch2"><canvas id="gchart2" aria-label="Notenverlauf"></canvas></div>':UI.empty('monitoring','Noch keine Noten'), {cls:'span2'})+
        UI.card('Hausaufgaben', '<div class="hwring">'+ring(hs.total?hs.done/hs.total*100:0, 120, 12, 'var(--md-primary)')+'<div><b>'+hs.done+' von '+hs.total+'</b><span>erledigt</span>'+(hs.open?'<span class="u-badge warn">'+hs.open+' offen</span>':'')+'</div></div>')+
        UI.card('Meine Kurse', cs.length?'<div class="crings">'+cs.slice(0,6).map(c=>{ const pr = courseProg(c); return '<a class="cring" href="#kurse" data-a="openCourse" data-id="'+esc(c.id)+'">'+ring(pr.total?pr.done/pr.total*100:0, 56, 6, fColor(c.fach))+'<span>'+esc(c.title)+'</span></a>'; }).join('')+'</div>':UI.empty('school','Noch keine Kurse'), {cls:'span2'})+
        UI.card('Lernaktivität', heat2(p.days)+'<p class="u-note">'+(p.days||[]).filter(d=>diffDays(d)>-84).length+' Lerntage in den letzten 12 Wochen</p>')+
        UI.card('Anstehend', anst)+
      '</div>';
  }
  return '<div class="st">'+'<div class="st-top"><h1 class="st-h">'+gruss()+(who?', '+esc(who):'')+'</h1><span class="st-date">'+new Date().toLocaleDateString('de-DE',{weekday:'long', day:'numeric', month:'long'})+'</span></div>'+
    (rem.length?'<div class="st-alerts">'+rem.slice(0,3).map(r=>'<a class="nx-alert '+(r.kind==='bad'?'bad':r.kind==='warn'?'warn':'info')+'" href="#'+(r.link==='aufgaben'?'kursmappe':r.link)+'">'+mi(r.kind==='bad'?'error':r.kind==='warn'?'warning':'info')+'<span>'+esc(r.text)+'</span>'+mi('chevron_right')+'</a>').join('')+'</div>':'')+
    apps+body+'</div>';
}
A.goUser = (el, ev) => { ev?.preventDefault?.(); S.ui.user = el.dataset.id; location.hash = 'schueler'; if(S.route==='schueler') render(); };
function gradeChart2(list){ const el = document.getElementById('gchart2'); if(!el || !window.Chart) return; const ctx = el.getContext('2d'); const ink = cssVar('--md-on-var')||'#526077', grid = 'rgba(100,116,139,.12)';
  const g = ctx.createLinearGradient(0,0,0,220); g.addColorStop(0,'rgba(59,130,246,.28)'); g.addColorStop(1,'rgba(59,130,246,0)');
  new Chart(el, { type:'line', data:{ labels:list.map(e=>(e.fach||'').slice(0,3)+' · '+parse(e.date).toLocaleDateString('de-DE',{day:'numeric',month:'short'})), datasets:[{ data:list.map(e=>gradeNum(e.note)), borderColor:'#2563EB', backgroundColor:g, fill:true, tension:.4, borderWidth:3, pointRadius:5, pointBackgroundColor:'#fff', pointBorderColor:'#2563EB', pointBorderWidth:2.5, pointHoverRadius:7 }] },
    options:{ responsive:true, maintainAspectRatio:false, plugins:{legend:{display:false}, tooltip:{backgroundColor:'rgba(15,23,42,.9)', padding:10, cornerRadius:10, displayColors:false, callbacks:{label:i=>'Note '+fmtN(i.parsed.y)}}},
      scales:{ y:{ reverse:true, min:1, max:6, ticks:{stepSize:1, color:ink}, grid:{color:grid}, border:{display:false} }, x:{ ticks:{color:ink, maxRotation:0, autoSkip:true}, grid:{display:false}, border:{display:false} } } } }); }


/* ---------- Fortschritt 2.0 (Vorbild: Abschlussbericht/Fortschrittsliste eines LMS + Aktivitätskalender) ---------- */
function cProg2(c, sid){ const p = prog(sid || (isTeacher()?null:S.session.id)) || {}; const ls = c.lessons||[]; const done = ls.filter(l=>(p.stars||{})[lessonKey(c,l)]).length; return {total:ls.length, done, stars:courseStars(c,p), max:ls.length*3}; }
const agoSafe = t => { const n = typeof t==='number' ? t : Date.parse(t); return n && n>0 && n<=Date.now()+6e4 ? ago(n) : (n>Date.now() ? 'gerade eben' : '–'); };
function progDetail(s){
  const p = prog(s.id), cs = coursesFor(s), hs = hwStats(s.id), L = level(p.xp), la = lastActive(s.id);
  const ex = examsFor(s.id).filter(e=>gradeNum(e.note)!=null).sort(by('date'));
  const avg = ex.length ? ex.reduce((a,e)=>a+gradeNum(e.note),0)/ex.length : null;
  const allL = cs.reduce((a,c)=>a+(c.lessons||[]).length,0), doneL = cs.reduce((a,c)=>a+cProg2(c,s.id).done,0);
  const m = (l,v,sub='') => '<div class="ov2-m"><span class="ov2-l">'+l+'</span><span class="ov2-v">'+v+'</span>'+(sub?'<span class="ov2-s">'+sub+'</span>':'')+'</div>';
  const matrix = cs.length ? '<div class="pm">'+cs.map(c=>{ const cp = cProg2(c,s.id); const ls = c.lessons||[];
      return '<div class="pm-r"><a class="pm-c" href="#kurse" data-a="openCourse" data-id="'+esc(c.id)+'"><i style="background:'+fColor(c.fach)+'"></i><span><b>'+esc(c.title)+'</b><small>'+esc(c.fach)+' · '+cp.done+' von '+cp.total+' Blättern</small></span></a>'+
        '<div class="pm-cells">'+ls.map((l,i)=>{ const st = (p.stars||{})[lessonKey(c,l)]||0; return '<span class="pm-x s'+st+'" title="'+esc(l.title)+(st?' · '+st+' von 3 Sternen':' · offen')+'">'+(st?'':'')+'</span>'; }).join('')+'</div>'+
        '<span class="pm-p">'+(cp.total?Math.round(cp.done/cp.total*100):0)+' %</span></div>'; }).join('')+
      '<div class="pm-leg"><span><i class="pm-x s0"></i>offen</span><span><i class="pm-x s1"></i>1 Stern</span><span><i class="pm-x s2"></i>2 Sterne</span><span><i class="pm-x s3"></i>3 Sterne</span></div></div>' : UI.empty('school','Keine Kurse zugewiesen');
  const hw = hwFor(s.id).sort(by('due',-1)).slice(0,8);
  const hwList = hw.length ? hw.map(h=>{ const st = stOf(h.id,s.id)||{}; const done = !!st.done; const late = !done && h.due && diffDays(h.due)<0;
      return UI.row({lead:'<span class="pt-dot '+(done?'ok':late?'bad':'')+'"></span>', title:esc(h.title||h.text||'Hausaufgabe'), sub:(h.due?'Fällig '+fmt(h.due):'Ohne Datum')+(st.abgabe?' · abgegeben':''), trail:done?UI.badge('Erledigt','ok'):late?UI.badge('Überfällig','bad'):UI.badge('Offen','warn')}); }).join('') : UI.empty('task_alt','Keine Hausaufgaben');
  MOUNTS.push(() => gradeChart2(ex));
  return '<div class="w-kpis ov2">'+m('Kurse abgeschlossen', allL?Math.round(doneL/allL*100)+' %':'–', doneL+' von '+allL+' Blättern')+m('Hausaufgaben', hs.total?Math.round(hs.done/hs.total*100)+' %':'–', hs.done+' von '+hs.total+' erledigt')+m('Notenschnitt', fmtN(avg), ex.length+' Noten')+m('Zuletzt aktiv', agoSafe(la), 'Level '+L.lv+' · '+(p.xp||0)+' Punkte')+'</div>'+
    '<div class="w-grid2">'+
      UI.card('Fortschrittsliste', matrix, {cls:'span2'})+
      UI.card('Lernaktivität', heat2(p.days)+'<p class="u-note">'+streak(p)+' Tage in Folge · '+(p.days||[]).filter(d=>diffDays(d)>-84).length+' Lerntage in 12 Wochen</p>')+
      UI.card('Notenverlauf', ex.length?'<div class="ch2"><canvas id="gchart2"></canvas></div>':UI.empty('monitoring','Noch keine Noten'))+
      UI.card('Hausaufgaben', hwList, {cls:'span2'})+
    '</div>';
}
function vFortschritt(){
  if(!isTeacher()){ const s = me(); return '<div class="u-page wide">'+UI.head('fortschritt','Fortschritt','Dein Lernstand auf einen Blick.')+progDetail(s)+'</div>'; }
  const studs = students(); if(!studs.length) return '<div class="u-page wide">'+UI.head('fortschritt','Fortschritt')+UI.empty('group','Noch keine Schüler')+'</div>';
  if(!S.ui.pgS || !byId('students', S.ui.pgS)) S.ui.pgS = studs[0].id;
  const q = (S.ui.pgQ||'').toLowerCase();
  const list = studs.filter(s=>!q || s.name.toLowerCase().includes(q)).map(s=>{ const h = hwStats(s.id); const cs = coursesFor(s); const all = cs.reduce((a,c)=>a+(c.lessons||[]).length,0), dn = cs.reduce((a,c)=>a+cProg2(c,s.id).done,0);
    return '<button class="pl-i'+(s.id===S.ui.pgS?' on':'')+'" data-a="pgSel" data-id="'+esc(s.id)+'">'+ava(s,'sm')+'<span><b>'+esc(s.name)+'</b><small>'+(all?Math.round(dn/all*100)+' % Kurse':'keine Kurse')+' · '+(h.open?h.open+' offen':'alles erledigt')+'</small></span></button>'; }).join('');
  const s = byId('students', S.ui.pgS);
  return '<div class="pl">'+
    '<aside class="pl-side"><h1 class="pl-h">Fortschritt</h1><label class="pl-q">'+mi('search')+'<input id="pg-q" placeholder="Schüler suchen" value="'+esc(S.ui.pgQ||'')+'"></label><div class="pl-l">'+(list||'<p class="u-note">Kein Treffer</p>')+'</div><button class="nx-btn outlined pl-csv" data-a="tblCsv" data-t="prog">'+mi('download','sm')+'Alle als CSV</button></aside>'+
    '<section class="pl-main"><div class="pl-top"><span class="pl-av">'+ava(s)+'</span><div><h2>'+esc(s.name)+'</h2><span>'+esc([s.klasse?'Klasse '+s.klasse:'', (byId('groups',s.groupId)||{}).name||''].filter(Boolean).join(' · '))+'</span></div><button class="nx-btn outlined" data-a="msgTo" data-id="'+esc(s.id)+'">'+mi('chat','sm')+'Nachricht</button></div>'+progDetail(s)+'</section></div>';
}
A.pgSel = el => { S.ui.pgS = el.dataset.id; render(); };
document.addEventListener('input', e => { if(e.target.id==='pg-q'){ S.ui.pgQ = e.target.value; const pos = e.target.selectionStart; render(); const n = document.getElementById('pg-q'); if(n){ n.focus(); n.setSelectionRange(pos,pos); } } });
A.msgTo = el => { const id = el.dataset.id; const c = (data('chats')||[]).find(c=>!c.group && (c.members||[]).length===1 && c.members[0]===id) || (data('chats')||[]).find(c=>(c.members||[]).includes(id)); if(c){ S.ui.chat = c.id; S.chat && (S.chat.stick = true, S.chat.last = null); } location.hash = 'nachrichten'; };
{ const _csv = A.tblCsv; A.tblCsv = el => { if(el.dataset.t!=='prog' || (typeof progTbl!=='undefined' && progTbl && document.querySelector('.tabulator'))) return _csv(el);
  const rows = [['Schüler','Kurse %','Hausaufgaben erledigt','Hausaufgaben gesamt','Notenschnitt','Punkte','Serie (Tage)','Zuletzt aktiv']].concat(students().map(s=>{ const p = prog(s.id), h = hwStats(s.id), cs = coursesFor(s); const all = cs.reduce((a,c)=>a+(c.lessons||[]).length,0), dn = cs.reduce((a,c)=>a+cProg2(c,s.id).done,0); const g = examsFor(s.id).map(e=>gradeNum(e.note)).filter(x=>x!=null); const la = lastActive(s.id);
    return [s.name, all?Math.round(dn/all*100):'', h.done, h.total, g.length?fmtN(g.reduce((a,b)=>a+b,0)/g.length):'', p.xp||0, streak(p), la?new Date(la).toLocaleString('de-DE'):'']; }));
  const csv = '\ufeff'+rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(';')).join('\r\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv],{type:'text/csv'})); a.download = 'fortschritt-'+today()+'.csv'; a.click(); }; }


/* ---------- Benachrichtigungen als Panel (wie Gmail/Drive), Profil schlicht ---------- */
const NAPP = n => n.kind==='msg' ? 'nachrichten' : ({aufgaben:'kursmappe', kursmappe:'kursmappe', klausuren:'klausuren', kalender:'kalender', kurse:'kurse', dateien:'dateien', fortschritt:'fortschritt'})[n.link] || (/hausaufgabe|abgabe/i.test(n.text)?'kursmappe':/klausur|note/i.test(n.text)?'klausuren':/termin|stunde/i.test(n.text)?'kalender':'kursmappe');
A.notifs = async () => { S.ui.pop = S.ui.pop==='notif' ? null : 'notif'; S.ui.notifRa = readAt(); render(); const ra = readAt(); if(myNotifs().some(n=>n.at>ra)){ try{ await S.db.collection('notifread').doc(myKey()).set({...(byId('notifread',myKey())||{}), at:Date.now()}); }catch(e){} } };
A.notifF = el => { S.ui.notifF = el.dataset.f; render(); };
{ const _pop = popover; popover = function(){ if(S.ui.pop!=='notif') return _pop();
  const ra = S.ui.notifRa||0, f = S.ui.notifF||'alle'; let list = myNotifs(); if(f==='neu') list = list.filter(n=>n.at>ra);
  const rem = reminders();
  const day = at => { const d = Math.floor((Date.now()-at)/864e5); return d<1?'Heute':d<2?'Gestern':d<7?'Diese Woche':'Früher'; };
  let last = '', body = '';
  list.forEach(n=>{ const g = day(n.at); if(g!==last){ body += '<div class="np-g">'+g+'</div>'; last = g; }
    body += '<a class="np-i'+(n.at>ra?' new':'')+'" href="#'+esc(n.kind==='msg'?'nachrichten':(n.link==='aufgaben'?'kursmappe':(n.link||'start')))+'" data-a="popClose"><span class="np-ic">'+appIcon(NAPP(n))+'</span><span class="np-t"><span>'+esc(n.text)+'</span><small>'+ago(n.at)+'</small></span>'+(n.at>ra?'<i class="np-dot"></i>':'')+'</a>'; });
  return '<div class="nx-pop np" role="dialog" aria-label="Benachrichtigungen"><div class="np-h"><b>Benachrichtigungen</b><div class="np-f"><button class="'+(f==='alle'?'on':'')+'" data-a="notifF" data-f="alle">Alle</button><button class="'+(f==='neu'?'on':'')+'" data-a="notifF" data-f="neu">Ungelesen</button></div></div>'+
    (rem.length?'<div class="np-rem">'+rem.slice(0,3).map(r=>'<a href="#'+esc(r.link==='aufgaben'?'kursmappe':r.link)+'" data-a="popClose" class="'+(r.kind==='bad'?'bad':r.kind==='warn'?'warn':'')+'">'+mi(r.kind==='bad'?'error':r.kind==='warn'?'warning':'info','sm')+'<span>'+esc(r.text)+'</span></a>').join('')+'</div>':'')+
    '<div class="np-l">'+(body||'<div class="np-e">'+mi('notifications')+'<span>Keine Benachrichtigungen</span></div>')+'</div></div>'; }; }

function vProfil(){
  const t = isTeacher(); const s = t ? null : me(); const who = t ? {name:set().teacherName||'Lehrkraft', color:'#0b57d0'} : s;
  const grp = t ? [] : groups().filter(g=>(g.memberIds||[]).includes(s.id));
  const row = (k, v, act='') => '<div class="pr-r"><span class="pr-k">'+k+'</span><span class="pr-v">'+v+'</span><span class="pr-a">'+act+'</span></div>';
  const sec = (title, rows) => '<section class="pr-s"><h2>'+title+'</h2>'+rows+'</section>';
  const hs = t ? null : hwStats(s.id), p = t ? null : prog(s.id);
  return '<div class="u-page pr">'+
    '<header class="pr-top"><span class="pr-av">'+ava(who)+'</span><div><h1>'+esc(who.name)+'</h1><span>'+(t?'Lehrkraft · Administrator':'Schüler'+(s.klasse?' · Klasse '+esc(s.klasse):''))+'</span></div></header>'+
    sec('Persönliche Daten',
      row('Name', esc(who.name), t?'<button class="nx-btn outlined" data-a="pfEditName">Bearbeiten</button>':'')+
      row('Benutzername', t?'Lehrkraft-Zugang':esc(s.username||'–'))+
      row('Rolle', t?'Lehrkraft (alle Rechte)':'Schüler')+
      (t?'':row('Klasse', esc(s.klasse||'–'))+row('Schule', esc(s.schule||'–'))+row('Klassen / Gruppen', grp.length?grp.map(g=>esc(g.name)).join(', '):'–')))+
    sec('Anmeldung und Sicherheit', row('Passwort', 'Zuletzt geändert: unbekannt', '<button class="nx-btn outlined" data-a="pfPw">Ändern</button>')+row('Anmeldeverfahren', 'Benutzername und Passwort'))+
    (t?'':sec('Lernstand', row('Hausaufgaben', hs.done+' von '+hs.total+' erledigt', '<a class="nx-btn outlined" href="#fortschritt">Details</a>')+row('Punkte', String(p.xp||0)+' (Level '+level(p.xp).lv+')')+row('Lernserie', streak(p)+' Tage')))+
    sec('Daten und Datenschutz', row('Meine Daten', 'Alle über dich gespeicherten Daten als JSON-Datei', '<button class="nx-btn outlined" data-a="pfExport">Herunterladen</button>'))+
  '</div>';
}


/* ---------- App-Symbole: gleiche Form, Google-Farbpalette ---------- */
Object.assign(APP_ICON, {
  start:['#80868B','#5F6368','home'], kurse:['#5E97F6','#1A73E8','school'], kursmappe:['#FDBA3D','#F29900','menu_book'],
  klausuren:['#F06B5E','#D93025','quiz'], fortschritt:['#B66CF7','#9334E6','monitoring'], kalender:['#3FCCE8','#12A4C4','calendar_month'],
  nachrichten:['#46B866','#1E8E3E','forum'], dateien:['#FCC934','#F9AB00','folder'], dokumente:['#4C8DF6','#1967D2','description'],
  schueler:['#7E868C','#5F6368','group'], aufgaben:['#46B866','#1E8E3E','task_alt']
});


/* ---------- Drive-Tabellen: ein Muster für alle Listen ---------- */
const DT = (cols, rows, empty) => rows.length
  ? '<div class="dt" style="--dt:'+cols.map(c=>c.w||'1fr').join(' ')+'"><div class="dt-h">'+cols.map(c=>'<span class="'+(c.cls||'')+'">'+c.t+'</span>').join('')+'</div>'+rows.join('')+'</div>'
  : '<div class="dt-e">'+(empty||'Keine Einträge')+'</div>';
const DR = (cells, attrs='') => '<div class="dt-r" '+attrs+'>'+cells.map(c=>typeof c==='string'?'<span>'+c+'</span>':'<span class="'+(c.cls||'')+'">'+c.h+'</span>').join('')+'</div>';
const DSEC = (title, body, act='') => '<section class="ds"><div class="ds-h"><h2>'+title+'</h2>'+act+'</div>'+body+'</section>';
const ficon = (name, col) => '<span class="dt-ic" style="color:'+col+'">'+mi(name)+'</span>';

function vUser(s){
  const h = hwStats(s.id), p = prog(s.id), cs = coursesFor(s); const ex = examsFor(s.id).sort(by('date',-1)); const g = groups().find(x=>(x.memberIds||[]).includes(s.id));
  const gr = ex.map(e=>gradeNum(e.note)).filter(x=>x!=null);
  const row = (k, v, act='') => '<div class="pr-r"><span class="pr-k">'+k+'</span><span class="pr-v">'+v+'</span><span class="pr-a">'+act+'</span></div>';
  const hwRows = hwFor(s.id).sort(by('due',-1)).map(x=>{ const [l,k] = subStatus(x,s.id); return DR([{cls:'dt-n', h:ficon('assignment','#F29900')+'<b>'+esc(short(x.text.split('\n')[0],80))+'</b>'}, esc(x.fach||'–'), fmt(x.due), UI.badge(l,k)], 'data-a="hwReview" data-id="'+esc(x.id)+'" data-s="'+esc(s.id)+'"'); });
  const exRows = ex.map(e=>{ const gg = gradeNum(e.note); return DR([{cls:'dt-n', h:ficon('quiz','#D93025')+'<b>'+esc(examName(e))+'</b>'}, esc(e.fach||'–'), fmt(e.date), gg!=null?'<span class="u-grade g'+Math.round(gg)+'">'+esc(e.note)+'</span>':'<span class="muted">'+(diffDays(e.date)>=0?rel(e.date):'ohne Note')+'</span>'], 'data-a="examOpen" data-id="'+esc(e.id)+'"'); });
  const cRows = cs.map(c=>{ const ls = c.lessons||[]; const dn = ls.filter(l=>(p.stars?.[lessonKey(c,l)]||0)>0).length; const pct = ls.length?Math.round(dn/ls.length*100):0;
    return DR([{cls:'dt-n', h:ficon(fIcon(c.fach)||'school', fColor(c.fach))+'<b>'+esc(c.title)+'</b>'}, esc(c.fach||'–'), dn+' von '+ls.length, '<span class="dt-bar"><i style="width:'+pct+'%"></i></span><span class="dt-pc">'+pct+' %</span>']); });
  const la = lastActive(s.id);
  return '<div class="u-page">'+
    '<nav class="u-bc"><button data-a="userBack">Benutzer</button>'+mi('chevron_right','sm')+'<span>'+esc(s.name)+'</span></nav>'+
    '<header class="pr-top"><span class="pr-av">'+ava(s)+'</span><div><h1>'+esc(s.name)+'</h1><span>Schüler'+(s.klasse?' · Klasse '+esc(s.klasse):'')+(g?' · '+esc(g.name):'')+' · zuletzt aktiv '+agoSafe(la)+'</span></div>'+
      '<div class="pr-acts"><button class="nx-btn outlined" data-a="newMsgTo" data-id="'+esc(s.id)+'">'+mi('chat','sm')+'Nachricht</button><button class="nx-btn outlined" data-a="newHwFor" data-id="'+esc(s.id)+'">'+mi('assignment','sm')+'Hausaufgabe</button><button class="nx-btn outlined" data-a="newExam" data-sid="'+esc(s.id)+'">'+mi('quiz','sm')+'Klausur</button></div></header>'+
    '<div class="dsum"><div><span>Notenschnitt</span><b>'+fmtN(gr.length?gr.reduce((a,b)=>a+b,0)/gr.length:null)+'</b></div><div><span>Hausaufgaben erledigt</span><b>'+h.done+' von '+h.total+'</b></div><div><span>Punkte</span><b>'+(p.xp||0)+'</b></div><div><span>Lerntage (14 Tage)</span><b>'+(p.days||[]).filter(d=>diffDays(d)>-14).length+'</b></div></div>'+
    DSEC('Konto', row('Name', esc(s.name), '<button class="nx-btn outlined" data-a="editStud" data-id="'+esc(s.id)+'">Bearbeiten</button>')+row('Benutzername', s.username?esc(s.username):'<span class="u-badge bad">kein Zugang</span>')+row('Passwort', '••••••••', '<button class="nx-btn outlined" data-a="editStud" data-id="'+esc(s.id)+'">Zurücksetzen</button>')+row('Klasse', esc(s.klasse||'–'))+row('Schule', esc(s.schule||'–'))+row('Lerngruppe', g?esc(g.name):'–')+row('Fächer', esc((s.faecher||[]).join(', ')||'–')))+
    DSEC('Hausaufgaben und Abgaben', DT([{t:'Aufgabe',w:'minmax(0,3fr)'},{t:'Fach',w:'120px'},{t:'Fällig',w:'110px'},{t:'Status',w:'140px'}], hwRows, 'Keine Hausaufgaben'))+
    DSEC('Klausuren und Noten', DT([{t:'Klausur',w:'minmax(0,3fr)'},{t:'Fach',w:'120px'},{t:'Datum',w:'110px'},{t:'Note',w:'140px'}], exRows, 'Keine Klausuren'))+
    DSEC('Kurse', DT([{t:'Kurs',w:'minmax(0,3fr)'},{t:'Fach',w:'120px'},{t:'Blätter',w:'110px'},{t:'Fortschritt',w:'200px'}], cRows, 'Keine Kurse'))+
    '<div class="ds-del"><button class="nx-btn outlined danger" data-a="editStud" data-id="'+esc(s.id)+'">'+mi('delete','sm')+'Benutzer löschen</button><span>Konto, Fortschritt und Klausuren werden entfernt.</span></div>'+
  '</div>';
}


/* ---------- App-Symbole im Google-Produktstil: flach, mehrfarbig, eigene Motive ---------- */
const GI = {
  start:'<path d="M24 6 5 21.5V42a2 2 0 0 0 2 2h12V31h10v13h12a2 2 0 0 0 2-2V21.5z" fill="#4285F4"/><path d="M24 6 5 21.5l3.2 3.9L24 12.6l15.8 12.8 3.2-3.9z" fill="#EA4335"/><rect x="19" y="31" width="10" height="13" fill="#FBBC04"/>',
  kurse:'<path d="M24 9 2 20l22 11 22-11z" fill="#4285F4"/><path d="M11 25.5V35c0 3.9 5.8 7 13 7s13-3.1 13-7v-9.5L24 32z" fill="#1A56C4"/><path d="M41 21.5v13" stroke="#FBBC04" stroke-width="2.6" stroke-linecap="round"/><circle cx="41" cy="37" r="3" fill="#FBBC04"/><path d="M24 9 2 20l4 2L24 13l18 9 4-2z" fill="#8AB4F8" opacity=".55"/>',
  kursmappe:'<path d="M4 11c7-2.5 13.5-2 20 2v30c-6.5-4-13-4.5-20-2z" fill="#34A853"/><path d="M44 11c-7-2.5-13.5-2-20 2v30c6.5-4 13-4.5 20-2z" fill="#4285F4"/><path d="M24 13v30" stroke="#fff" stroke-width="1.5"/><path d="M33 9.5h6V24l-3-2.4-3 2.4z" fill="#EA4335"/>',
  klausuren:'<rect x="8" y="7" width="32" height="38" rx="3" fill="#E8EAED"/><rect x="8" y="7" width="32" height="38" rx="3" fill="none" stroke="#DADCE0"/><rect x="16" y="3" width="16" height="8" rx="2" fill="#EA4335"/><path d="m14 26 6 6 13-13" fill="none" stroke="#34A853" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><rect x="14" y="37" width="20" height="3" rx="1.5" fill="#BDC1C6"/>',
  fortschritt:'<rect x="6" y="28" width="8" height="15" rx="2" fill="#FBBC04"/><rect x="18" y="20" width="8" height="23" rx="2" fill="#EA4335"/><rect x="30" y="12" width="8" height="31" rx="2" fill="#4285F4"/><path d="M6 21 18 12l9 5L42 5" fill="none" stroke="#34A853" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>',
  kalender:'<rect x="5" y="8" width="38" height="36" rx="4" fill="#fff" stroke="#DADCE0" stroke-width="1.5"/><path d="M9 8h30a4 4 0 0 1 4 4v6H5v-6a4 4 0 0 1 4-4z" fill="#4285F4"/><rect x="13" y="4" width="3.5" height="9" rx="1.75" fill="#1A56C4"/><rect x="31.5" y="4" width="3.5" height="9" rx="1.75" fill="#1A56C4"/><rect x="11" y="23" width="6" height="6" rx="1.5" fill="#EA4335"/><rect x="21" y="23" width="6" height="6" rx="1.5" fill="#BDC1C6"/><rect x="31" y="23" width="6" height="6" rx="1.5" fill="#BDC1C6"/><rect x="11" y="33" width="6" height="6" rx="1.5" fill="#BDC1C6"/><rect x="21" y="33" width="6" height="6" rx="1.5" fill="#FBBC04"/><rect x="31" y="33" width="6" height="6" rx="1.5" fill="#34A853"/>',
  nachrichten:'<path d="M6 8h24a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H15l-7 6v-6H6a4 4 0 0 1-4-4V12a4 4 0 0 1 4-4z" fill="#34A853"/><path d="M42 18H20a4 4 0 0 0-4 4v12a4 4 0 0 0 4 4h13l7 6v-6h2a4 4 0 0 0 4-4V22a4 4 0 0 0-4-4z" fill="#4285F4"/><circle cx="25" cy="28" r="2" fill="#fff"/><circle cx="31" cy="28" r="2" fill="#fff"/><circle cx="37" cy="28" r="2" fill="#fff"/>',
  dateien:'<path d="M4 12a3 3 0 0 1 3-3h12l4 5h18a3 3 0 0 1 3 3v24a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill="#F29900"/><path d="M4 19a3 3 0 0 1 3-3h34a3 3 0 0 1 3 3v22a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill="#FBBC04"/><rect x="10" y="24" width="14" height="3" rx="1.5" fill="#fff" opacity=".7"/>',
  dokumente:'<path d="M11 3h18l11 11v29a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="#4285F4"/><path d="M29 3v9a2 2 0 0 0 2 2h9z" fill="#A1C2FA"/><rect x="15" y="22" width="18" height="2.8" rx="1.4" fill="#fff"/><rect x="15" y="28" width="18" height="2.8" rx="1.4" fill="#fff"/><rect x="15" y="34" width="12" height="2.8" rx="1.4" fill="#fff"/>',
  schueler:'<circle cx="17" cy="16" r="7" fill="#4285F4"/><path d="M3 40c0-8 6.3-13 14-13s14 5 14 13z" fill="#4285F4"/><circle cx="33" cy="18" r="6" fill="#34A853"/><path d="M27.5 28.7c1.7-.5 3.5-.7 5.5-.7 6.6 0 12 4.4 12 11v1H33c0-4.9-2.1-8.8-5.5-11.3z" fill="#34A853"/>',
  forum:'<rect x="4" y="6" width="40" height="28" rx="4" fill="#A142F4"/><rect x="10" y="13" width="22" height="3" rx="1.5" fill="#fff"/><rect x="10" y="20" width="28" height="3" rx="1.5" fill="#fff" opacity=".8"/><path d="M12 34h12l-8 8z" fill="#A142F4"/>',
  umfragen:'<rect x="6" y="8" width="36" height="9" rx="4.5" fill="#E8EAED"/><rect x="6" y="8" width="26" height="9" rx="4.5" fill="#4285F4"/><rect x="6" y="20" width="36" height="9" rx="4.5" fill="#E8EAED"/><rect x="6" y="20" width="14" height="9" rx="4.5" fill="#EA4335"/><rect x="6" y="32" width="36" height="9" rx="4.5" fill="#E8EAED"/><rect x="6" y="32" width="20" height="9" rx="4.5" fill="#FBBC04"/>',
  glossar:'<path d="M10 5h26a3 3 0 0 1 3 3v35H13a4 4 0 0 1-4-4V6z" fill="#00897B"/><path d="M13 39h26v4H13a2 2 0 0 1 0-4z" fill="#B2DFDB"/><text x="24" y="28" text-anchor="middle" font-family="Google Sans Flex,Arial" font-weight="700" font-size="15" fill="#fff">Aa</text>',
  einstellungen:'<path d="M24 4l4 5 6-1 1 6 5 4-3 6 3 6-5 4-1 6-6-1-4 5-4-5-6 1-1-6-5-4 3-6-3-6 5-4 1-6 6 1z" fill="#5F6368"/><circle cx="24" cy="24" r="7" fill="#fff"/>'
};
GI.aufgaben = GI.klausuren;
function appIcon(k){ const g = GI[k] || GI.start; return '<svg class="ai app-ic gi" viewBox="0 0 48 48" aria-hidden="true">'+g+'</svg>'; }


/* ---------- Klausuren 2.0: eine Seite, Drive-Tabellen, Noten direkt eintragen ---------- */
function vKlausuren(){
  const t = isTeacher();
  const all = (t?data('exams').filter(e=>byId('students',e.studentId)):examsFor(S.session.id)).filter(e=>!t || matchF([e.studentId]));
  const up = all.filter(e=>diffDays(e.date)>=0).sort(by('date')), past = all.filter(e=>diffDays(e.date)<0).sort(by('date',-1));
  const graded = all.filter(e=>gradeNum(e.note)!=null).sort(by('date'));
  const open = past.filter(e=>gradeNum(e.note)==null);
  const avg = graded.length ? graded.reduce((a,e)=>a+gradeNum(e.note),0)/graded.length : null;
  const sName = e => esc(byId('students',e.studentId)?.name||'–');
  const gradeCell = e => { const g = gradeNum(e.note); return g!=null ? '<span class="u-grade g'+Math.round(g)+'">'+esc(e.note)+'</span>' : '<span class="muted">–</span>'; };
  const when = e => { const n = diffDays(e.date); return n===0?'<b class="dt-warn">heute</b>':n===1?'<b class="dt-warn">morgen</b>':n>0&&n<=7?'<span class="dt-warn">in '+n+' Tagen</span>':'<span class="muted">in '+n+' Tagen</span>'; };
  const cols = t ? [{t:'Klausur',w:'minmax(0,2fr)'},{t:'Schüler',w:'minmax(0,1fr)'},{t:'Fach',w:'110px'},{t:'Datum',w:'110px'},{t:'',w:'120px'}] : [{t:'Klausur',w:'minmax(0,2fr)'},{t:'Lernthemen',w:'minmax(0,2fr)'},{t:'Datum',w:'110px'},{t:'',w:'120px'}];
  const upRows = up.map(e=>DR(t ? [{cls:'dt-n',h:ficon('quiz','#D93025')+'<b>'+esc(examName(e))+'</b>'}, sName(e), esc(e.fach||'–'), fmt(e.date), when(e)] : [{cls:'dt-n',h:ficon('quiz','#D93025')+'<b>'+esc(examName(e))+'</b>'}, '<span class="muted">'+esc(short(String(e.themen||'–').replace(/\n/g,' · '),80))+'</span>', fmt(e.date), when(e)], 'data-a="examOpen" data-id="'+esc(e.id)+'"'));
  const pastRows = past.filter(e=>!t || gradeNum(e.note)!=null).map(e=>DR(t ? [{cls:'dt-n',h:ficon('quiz','#5F6368')+'<b>'+esc(examName(e))+'</b>'}, sName(e), esc(e.fach||'–'), fmt(e.date), gradeCell(e)] : [{cls:'dt-n',h:ficon('quiz','#5F6368')+'<b>'+esc(examName(e))+'</b>'}, '<span class="muted">'+esc(short(String(e.themen||'').replace(/\n/g,' · '),80))+'</span>', fmt(e.date), gradeCell(e)], 'data-a="examOpen" data-id="'+esc(e.id)+'"'));
  let html = '<div class="u-page">'+UI.head('klausuren','Klausuren', t?'Klausurenplan und Noten aller Schüler.':'Deine Klausuren, Lernthemen und Noten.', t?'<span class="u-filter in">'+filterSel()+'</span><button class="nx-btn filled" data-a="newExam">'+mi('add')+'Klausur eintragen</button>':'')+
    '<div class="dsum"><div><span>Anstehend</span><b>'+up.length+'</b></div><div><span>In den nächsten 14 Tagen</span><b>'+up.filter(e=>diffDays(e.date)<=14).length+'</b></div><div><span>'+(t?'Noten offen':'Noten')+'</span><b>'+(t?open.length:graded.length)+'</b></div><div><span>Notenschnitt</span><b>'+fmtN(avg)+'</b></div></div>';
  if(t && open.length) html += DSEC('Noten eintragen', DT([{t:'Klausur',w:'minmax(0,2fr)'},{t:'Schüler',w:'minmax(0,1fr)'},{t:'Fach',w:'110px'},{t:'Datum',w:'110px'},{t:'Note',w:'120px'}],
      open.map(e=>DR([{cls:'dt-n',h:ficon('edit','#1A73E8')+'<b>'+esc(examName(e))+'</b>'}, sName(e), esc(e.fach||'–'), fmt(e.date), '<input class="dt-in" data-grade="'+esc(e.id)+'" placeholder="z. B. 2+" maxlength="3" aria-label="Note für '+sName(e)+'">'])), ''), '<span class="ds-hint">Note eintippen und Enter drücken</span>');
  html += DSEC('Anstehende Klausuren', DT(cols, upRows, t?'Keine Klausur geplant':'Keine Klausur geplant. Deine Lehrkraft trägt sie hier ein.'));
  if(t){ const studs = students().filter(s=>matchF([s.id])); const fs = FAECHER.filter(f=>graded.some(e=>e.fach===f));
    html += DSEC('Notenübersicht', studs.length&&fs.length ? DT([{t:'Schüler',w:'minmax(160px,1.4fr)'}, ...fs.map(f=>({t:esc(f),w:'1fr'})), {t:'Schnitt',w:'100px'}], studs.map(s=>{ const mine = graded.filter(e=>e.studentId===s.id); const cell = f => { const gs = mine.filter(e=>e.fach===f).map(e=>gradeNum(e.note)); return gs.length?'<span class="u-grade g'+Math.round(gs.reduce((a,b)=>a+b,0)/gs.length)+'">'+fmtN(gs.reduce((a,b)=>a+b,0)/gs.length)+'</span>':'<span class="muted">–</span>'; }; const a = mine.length?mine.reduce((x,e)=>x+gradeNum(e.note),0)/mine.length:null;
      return DR([{cls:'dt-n',h:ava(s,'xs')+'<b>'+esc(s.name)+'</b>'}, ...fs.map(cell), '<b>'+fmtN(a)+'</b>'], 'data-a="goUser" data-id="'+esc(s.id)+'"'); })) : '<div class="dt-e">Noch keine Noten</div>'); }
  else if(graded.length){ MOUNTS.push(() => gradeChart2(graded)); html += DSEC('Notenverlauf', '<div class="ch2"><canvas id="gchart2"></canvas></div>'); }
  html += DSEC(t?'Benotete Klausuren':'Vergangene Klausuren', DT(cols.slice(0,-1).concat({t:'Note',w:'120px'}), pastRows, 'Noch keine'));
  return html+'</div>';
}
document.addEventListener('keydown', async e => { const el = e.target; if(!el.dataset?.grade || e.key!=='Enter') return; const v = el.value.trim(); if(!v) return;
  if(gradeNum(v)==null){ toast('Bitte eine Note von 1 bis 6 eingeben, z. B. 2+ oder 3-.'); return; }
  const ex = byId('exams', el.dataset.grade); if(!ex) return; el.disabled = true;
  if(await save('exams', ex.id, {...strip(ex), note:v})){ toast('Note gespeichert'); notify(ex.studentId, 'Neue Note: '+examName(ex)+' – '+v, 'klausuren'); } else el.disabled = false; });


/* ---------- Eigenes Symbol-Set: feine Linien, ein Akzent in teachIO-Blau ---------- */
const LI = {
  start:'<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/><path class="a" d="M9.5 20v-5.5h5V20"/>',
  kurse:'<path d="M2.5 9 12 4.5 21.5 9 12 13.5z"/><path d="M6.5 11v4.5c0 1.7 2.5 3 5.5 3s5.5-1.3 5.5-3V11"/><path class="a" d="M21.5 9v5"/>',
  kursmappe:'<path d="M3 5.5c3-1 6-.8 9 1v13c-3-1.8-6-2-9-1z"/><path d="M21 5.5c-3-1-6-.8-9 1v13c3-1.8 6-2 9-1z"/><path class="a" d="M15.5 4.6V10l1.5-1 1.5 1V4.4"/>',
  klausuren:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1"/><path class="a" d="m8.5 13 2.3 2.3L15.5 10.5"/>',
  fortschritt:'<path d="M4 20h16"/><path d="M6 20v-5M10.5 20v-8M15 20v-6M19.5 20V9"/><path class="a" d="m5 11 5-4.5 4 3L20 4"/>',
  kalender:'<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/><circle class="af" cx="15.5" cy="15" r="1.6"/>',
  nachrichten:'<path d="M4 5h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><path class="a" d="M17 9h3a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-1v2.5L16 19h-4"/>',
  dateien:'<path d="M3 7a2 2 0 0 1 2-2h4.5l2 2.2H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path class="a" d="M3 10.5h18"/>',
  dokumente:'<path d="M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5"/><path class="a" d="M8.5 13h7M8.5 16.5h5"/>',
  schueler:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.4-3.6 3-6 6.5-6s6.1 2.4 6.5 6"/><path class="a" d="M16 4.8a3.3 3.3 0 0 1 0 6.4M18 14.4c2 .8 3.3 2.8 3.5 5.6"/>',
  forum:'<path d="M4 4h16v11H9l-5 4z"/><path class="a" d="M8 8.5h8M8 11.5h5"/>',
  umfragen:'<path d="M4 6h16M4 12h16M4 18h16" opacity=".25"/><path class="a" d="M4 6h11M4 12h6M4 18h13"/>',
  glossar:'<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3"/><path class="a" d="m9 13 2.5-6 2.5 6M9.8 11h3.4"/>',
  einstellungen:'<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>'
};
LI.aufgaben = LI.klausuren;
function appIcon(k){ return '<svg class="ai app-ic lic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(LI[k]||LI.start)+'</svg>'; }


/* ---------- Neue Apps: Forum, Abstimmungen, Glossar (nach dem Vorbild der LernSys-Aktivitäten) ---------- */
['board','reacts'].forEach(c=>{ if(!COLS.includes(c)) COLS.push(c); if(!S.d[c]) S.d[c] = []; });
{ const i = APPS.findIndex(a=>a.id==='nachrichten');
  APPS.splice(i+1, 0, {id:'forum', name:'Forum', d:'Themen und Antworten', g:'Kommunikation'}, {id:'umfragen', name:'Umfragen', d:'Umfragen der Lehrkraft', g:'Kommunikation'}, {id:'glossar', name:'Glossar', d:'Begriffe nachschlagen', g:'Lernen'}); }
const posts = type => (data('board')||[]).filter(b=>b.type===type && (isTeacher() || (b.studentIds||[]).includes(S.session.id))).sort(by('at',-1));
const reactsOf = id => (data('reacts')||[]).filter(r=>r.post===id).sort(by('at'));
const whoName = id => id==='teacher' ? (set().teacherName||'Lehrkraft') : (byId('students',id)?.name||'Schüler');
const forWhom = b => { const ids = b.studentIds||[]; const g = groups().find(g=>(g.memberIds||[]).length && (g.memberIds||[]).length===ids.length && g.memberIds.every(x=>ids.includes(x))); return g ? esc(g.name) : esc(names(ids)); };
const agoD = at => { const d = Math.floor((Date.now()-at)/864e5); return d<1 ? ago(at) : fmt(new Date(at).toISOString().slice(0,10)); };
async function addReact(post, body){ const b = byId('board', post); if(!b) return false; return save('reacts', uid(), {post, from:myId(), readers:b.studentIds||[], at:Date.now(), ...body}); }
A.boardNew = el => openM('board', {type:el.dataset.t, title:'', text:'', opts:['',''], studentIds:preIds(), anon:false, fach:''});
A.boardEdit = el => { const b = byId('board', el.dataset.id); openM('board', {...b, opts:b.opts||['','']}); };
A.optAdd = () => { S.m.d.opts = [...(S.m.d.opts||[]), '']; rerenderM(); };
M.board = d => { const T = {forum:'Thema', poll:'Abstimmung', glossar:'Begriff'}[d.type];
  return { title:(d.id?T+' bearbeiten':'Neue'+(d.type==='forum'?'s':'')+' '+T),
  body: fld(d.type==='glossar'?'Begriff':'Titel', inp('title', d.title, 'autofocus placeholder="'+(d.type==='glossar'?'z. B. Nominalisierung':d.type==='poll'?'z. B. Wann passt der nächste Termin?':'z. B. Fragen zur Mathe-Hausaufgabe')+'"'))+
    (d.type==='glossar'?fld('Fach', inp('fach', d.fach, 'placeholder="z. B. Deutsch"')):'')+
    fld(d.type==='glossar'?'Erklärung':d.type==='poll'?'Beschreibung (optional)':'Beitrag', ta('text', d.text, 'rows="5"'))+
    (d.type==='poll'?'<div class="fld"><span>Antwortmöglichkeiten</span>'+(d.opts||[]).map((o,i)=>inp('opts.'+i, o, 'placeholder="Möglichkeit '+(i+1)+'"')).join('')+'<button class="nx-btn outlined" data-a="optAdd" style="align-self:flex-start">'+mi('add','sm')+'Möglichkeit hinzufügen</button></div><label class="toggle"><input type="checkbox" data-k="anon" '+(d.anon?'checked':'')+'> Anonym (Namen werden nicht angezeigt)</label>':'')+
    fld('Für wen?', studPick('studentIds', d.studentIds), 'Klasse oder Namen eintippen'),
  foot:(d.id?'<button class="btn ghost" data-a="boardDel">Löschen</button><span class="sp"></span>':'')+'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="boardSave">'+(d.id?'Speichern':'Veröffentlichen')+'</button>' }; };
A.boardSave = async () => { const d = S.m.d; if(!String(d.title||'').trim()) return toast('Bitte einen Titel eingeben.'); if(!(d.studentIds||[]).length) return toast('Bitte mindestens eine Klasse oder einen Schüler eintragen.');
  const opts = (d.opts||[]).map(o=>String(o).trim()).filter(Boolean); if(d.type==='poll' && opts.length<2) return toast('Bitte mindestens zwei Antwortmöglichkeiten eintragen.');
  const id = d.id || uid(); const body = {type:d.type, title:d.title.trim(), text:String(d.text||'').trim(), studentIds:d.studentIds, at:d.at||Date.now(), anon:!!d.anon, fach:String(d.fach||'').trim(), ...(d.type==='poll'?{opts}:{}), closed:!!d.closed};
  if(await save('board', id, body)){ closeM(); toast(d.id?'Gespeichert':'Veröffentlicht'); if(!d.id && d.type!=='glossar') notifyMany(d.studentIds, (d.type==='poll'?'Neue Abstimmung: ':'Neues Thema im Forum: ')+body.title, d.type==='poll'?'umfragen':'forum'); } };
A.boardDel = () => { const d = S.m.d; const id = d.id; openM('confirm', {title:'Löschen?', text:'„'+d.title+'“ wirklich löschen? Alle Antworten werden ebenfalls entfernt.', yes:'Löschen', onYes: async () => { for(const r of reactsOf(id)) await del('reacts', r.id); if(await del('board', id)){ S.ui.post = null; toast('Gelöscht'); } }}); };
A.boardClose = async el => { const b = byId('board', el.dataset.id); await save('board', b.id, {...strip(b), closed:!b.closed}); };
A.postOpen = el => { S.ui.post = el.dataset.id; render(); };
A.postBack = () => { S.ui.post = null; render(); };

/* Forum */
function vForum(){
  const t = isTeacher(); const b = S.ui.post && byId('board', S.ui.post);
  if(b && b.type==='forum'){ const rs = reactsOf(b.id).filter(r=>r.kind==='reply');
    return '<div class="u-page"><nav class="u-bc"><button data-a="postBack">Forum</button>'+mi('chevron_right','sm')+'<span>'+esc(short(b.title,60))+'</span></nav>'+
      '<article class="fp"><header class="fp-h"><span class="pr-av">'+ava({name:whoName('teacher')})+'</span><div><b>'+esc(whoName('teacher'))+'</b><small>'+agoD(b.at)+' · für '+forWhom(b)+'</small></div>'+(t?'<button class="nx-btn outlined" data-a="boardEdit" data-id="'+esc(b.id)+'">Bearbeiten</button>':'')+'</header><h1>'+esc(b.title)+'</h1>'+(b.text?'<div class="fp-t">'+esc(b.text).replace(/\n/g,'<br>')+'</div>':'')+'</article>'+
      '<div class="fr-l">'+(rs.length?rs.map(r=>'<div class="fr"><span class="pr-av">'+ava({name:whoName(r.from)})+'</span><div class="fr-b"><div class="fr-m"><b>'+esc(whoName(r.from))+'</b><small>'+agoD(r.at)+'</small>'+((t||r.from===myId())?'<button class="fr-x" data-a="replyDel" data-id="'+esc(r.id)+'" aria-label="Antwort löschen">'+mi('delete','sm')+'</button>':'')+'</div><div>'+esc(r.text).replace(/\n/g,'<br>')+'</div></div></div>').join(''):'<div class="dt-e">Noch keine Antworten.</div>')+'</div>'+
      (b.closed?'<div class="dt-e">Dieses Thema ist geschlossen.</div>':'<div class="fr-new"><textarea id="fr-in" class="inp" rows="3" placeholder="Antwort schreiben"></textarea><button class="nx-btn filled" data-a="replySend" data-id="'+esc(b.id)+'">Antworten</button></div>')+'</div>'; }
  S.ui.post = null; const list = posts('forum');
  const rows = list.map(p=>{ const rs = reactsOf(p.id).filter(r=>r.kind==='reply'); const last = rs.length?rs[rs.length-1].at:p.at;
    return DR([{cls:'dt-n', h:ficon('chat', p.closed?'#80868B':'#1A73E8')+'<b>'+esc(p.title)+'</b>'+(p.closed?'<span class="u-badge">geschlossen</span>':'')}, t?forWhom(p):esc(whoName('teacher')), String(rs.length), agoD(last)], 'data-a="postOpen" data-id="'+esc(p.id)+'"'); });
  return '<div class="u-page">'+UI.head('forum','Forum', t?'Themen für deine Klassen – Schüler antworten direkt darunter.':'Themen deiner Lehrkraft – stelle Fragen und antworte.', t?'<button class="nx-btn filled" data-a="boardNew" data-t="forum">'+mi('add')+'Neues Thema</button>':'')+
    DSEC('Themen', DT([{t:'Thema',w:'minmax(0,3fr)'},{t:t?'Für':'Von',w:'minmax(0,1fr)'},{t:'Antworten',w:'100px'},{t:'Letzte Aktivität',w:'140px'}], rows, t?'Noch keine Themen. Lege das erste an.':'Noch keine Themen.'))+'</div>';
}
A.replySend = async el => { const v = ($('#fr-in')?.value||'').trim(); if(!v) return; if(await addReact(el.dataset.id, {kind:'reply', text:v})){ if(!isTeacher()) notify('teacher', me().name+' hat im Forum geantwortet: '+byId('board',el.dataset.id).title, 'forum'); } };
A.replyDel = async el => { await del('reacts', el.dataset.id); };

/* Abstimmungen */
function vUmfragen(){
  const t = isTeacher(); const list = posts('poll');
  const card = p => { const rs = reactsOf(p.id).filter(r=>r.kind==='vote'); const mine = rs.find(r=>r.from===myId()); const total = rs.length; const show = t || mine || p.closed;
    const opts = (p.opts||[]).map((o,i)=>{ const n = rs.filter(r=>r.opt===i).length; const pct = total?Math.round(n/total*100):0; const voters = (!p.anon && t) ? rs.filter(r=>r.opt===i).map(r=>whoName(r.from)).join(', ') : '';
      return show ? '<div class="po-r'+(mine&&mine.opt===i?' me':'')+'"><div class="po-l"><span>'+esc(o)+(mine&&mine.opt===i?' <small>(deine Wahl)</small>':'')+'</span><b>'+pct+' %</b></div><div class="po-bar"><i style="width:'+pct+'%"></i></div>'+(voters?'<small class="po-v">'+esc(voters)+'</small>':'')+'</div>'
        : '<button class="po-o" data-a="vote" data-id="'+esc(p.id)+'" data-i="'+i+'"><span class="po-rad"></span>'+esc(o)+'</button>'; }).join('');
    return '<section class="ds po"><div class="ds-h"><h2>'+esc(p.title)+'</h2><span class="ds-hint">'+(p.closed?'Beendet · ':'')+total+' Stimme'+(total===1?'':'n')+(p.anon?' · anonym':'')+(t?' · für '+forWhom(p):'')+'</span></div><div class="po-b">'+(p.text?'<p class="po-t">'+esc(p.text)+'</p>':'')+opts+
      '<div class="po-a">'+(mine&&!p.closed?'<button class="nx-btn outlined" data-a="unvote" data-id="'+esc(mine.id)+'">Stimme ändern</button>':'')+(t?'<button class="nx-btn outlined" data-a="boardClose" data-id="'+esc(p.id)+'">'+(p.closed?'Wieder öffnen':'Beenden')+'</button><button class="nx-btn outlined" data-a="boardEdit" data-id="'+esc(p.id)+'">Bearbeiten</button>':'')+'</div></div></section>'; };
  return '<div class="u-page">'+UI.head('umfragen','Abstimmungen', t?'Frage deine Schüler – Ergebnisse siehst du sofort.':'Stimme ab – das Ergebnis siehst du nach deiner Stimme.', t?'<button class="nx-btn filled" data-a="boardNew" data-t="poll">'+mi('add')+'Neue Abstimmung</button>':'')+
    (list.length?list.map(card).join(''):'<section class="ds"><div class="dt-e">'+(t?'Noch keine Abstimmungen. Lege die erste an.':'Gerade gibt es keine Abstimmung.')+'</div></section>')+'</div>';
}
A.vote = async el => { const p = byId('board', el.dataset.id); if(p.closed) return; if(reactsOf(p.id).some(r=>r.kind==='vote'&&r.from===myId())) return; await addReact(p.id, {kind:'vote', opt:Number(el.dataset.i)}); };
A.unvote = async el => { await del('reacts', el.dataset.id); };

/* Glossar */
function vGlossar(){
  const t = isTeacher(); const q = (S.ui.glQ||'').toLowerCase(); const L = S.ui.glL||'';
  let list = posts('glossar').sort((a,b)=>a.title.localeCompare(b.title,'de'));
  const letters = [...new Set(list.map(x=>x.title[0].toUpperCase()))];
  if(q) list = list.filter(x=>(x.title+' '+x.text+' '+x.fach).toLowerCase().includes(q)); if(L) list = list.filter(x=>x.title[0].toUpperCase()===L);
  let last = '', body = '';
  list.forEach(x=>{ const l = x.title[0].toUpperCase(); if(l!==last){ body += '<div class="gl-l">'+esc(l)+'</div>'; last = l; }
    body += '<div class="gl-r"><div class="gl-k"><b>'+esc(x.title)+'</b>'+(x.fach?'<small>'+esc(x.fach)+'</small>':'')+'</div><div class="gl-v">'+esc(x.text).replace(/\n/g,'<br>')+'</div>'+(t?'<button class="nx-ib" data-a="boardEdit" data-id="'+esc(x.id)+'" aria-label="Bearbeiten">'+mi('edit')+'</button>':'<span></span>')+'</div>'; });
  return '<div class="u-page">'+UI.head('glossar','Glossar', 'Wichtige Begriffe aus dem Unterricht – kurz erklärt.', t?'<button class="nx-btn filled" data-a="boardNew" data-t="glossar">'+mi('add')+'Begriff hinzufügen</button>':'')+
    '<div class="gl-bar"><div class="u-tbsearch">'+mi('search','sm')+'<input id="gl-q" value="'+esc(S.ui.glQ||'')+'" placeholder="Begriff suchen"></div><div class="gl-az"><button class="'+(L?'':'on')+'" data-a="glL" data-l="">Alle</button>'+'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ'.split('').map(c=>'<button class="'+(L===c?'on':'')+'" data-a="glL" data-l="'+c+'"'+(letters.includes(c)?'':' disabled')+'>'+c+'</button>').join('')+'</div></div>'+
    '<section class="ds">'+(body||'<div class="dt-e">'+(q||L?'Kein Begriff gefunden.':t?'Noch keine Begriffe. Lege den ersten an.':'Noch keine Begriffe.')+'</div>')+'</section></div>';
}
A.glL = el => { S.ui.glL = el.dataset.l; render(); };
document.addEventListener('input', e => { if(e.target.id==='gl-q'){ S.ui.glQ = e.target.value; const pos = e.target.selectionStart; render(); const n = document.getElementById('gl-q'); if(n){ n.focus(); n.setSelectionRange(pos,pos); } } });

{ const _view = view; view = function(){ if(S.route==='forum') return vForum(); if(S.route==='umfragen') return vUmfragen(); if(S.route==='glossar') return vGlossar(); return _view(); }; }


/* ---------- Arbeitsblätter: Bibliothek der Lehrkraft (sortiert, zuweisen, anhängen) ---------- */
{ for(const id of ['forum','umfragen','glossar']){ const i = APPS.findIndex(a=>a.id===id); if(i>=0) APPS.splice(i,1); }
  const i = APPS.findIndex(a=>a.id==='dateien'); APPS.splice(i, 0, {id:'blaetter', name:'Arbeitsblätter', d:'Deine Arbeitsblätter sortiert', teacher:true, g:'Ablage'});
  Object.assign(ALIAS, {glossar:'blaetter', forum:'nachrichten', umfragen:'nachrichten'}); }
LI.blaetter = '<path d="M8 3h8l4 4v11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M16 3v4h4"/><path d="M4.5 7v13a1 1 0 0 0 1 1h10"/><path class="a" d="M10 11h6M10 14h4"/>';
const libItems = () => (data('board')||[]).filter(b=>b.type==='blatt').sort((a,b)=>String(a.thema||'').localeCompare(String(b.thema||''),'de') || a.title.localeCompare(b.title,'de'));
A.blattNew = () => { if(!isTeacher()) return; openM('blatt', {title:'', fach:S.ui.libF&&S.ui.libF!=='alle'?S.ui.libF:'Mathe', klasse:'', thema:'', note:'', files:[]}); };
A.blattEdit = el => { const b = byId('board', el.dataset.id); openM('blatt', {...b, files:[...(b.files||[])]}); };
M.blatt = d => ({ title: d.id?'Arbeitsblatt bearbeiten':'Arbeitsblatt hinzufügen',
  body: fld('Titel', inp('title', d.title, 'autofocus placeholder="z. B. Nominalisierung – Übungsblatt 1"'))+
    fld('Fach', segF('fach', d.fach, FAECHER))+
    '<div class="two">'+fld('Thema / Ordner', inp('thema', d.thema, 'placeholder="z. B. Groß- und Kleinschreibung" list="lib-themen"')+'<datalist id="lib-themen">'+[...new Set(libItems().map(x=>x.thema).filter(Boolean))].map(t=>'<option value="'+esc(t)+'">').join('')+'</datalist>')+fld('Klasse', inp('klasse', d.klasse, 'placeholder="z. B. 5"'))+'</div>'+
    fld('Notiz (nur für dich)', ta('note', d.note, 'rows="2" placeholder="z. B. Lösungen auf Seite 2"'))+
    fld('Dateien', filesEd(d), 'PDF, Bild oder Word-Datei'),
  foot:(d.id?'<button class="btn ghost" data-a="blattDel">Löschen</button><span class="sp"></span>':'')+'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="blattSave">Speichern</button>' });
A.blattSave = async () => { const d = S.m.d; if(!String(d.title||'').trim()) return toast('Bitte einen Titel eingeben.'); if(!(d.files||[]).length) return toast('Bitte mindestens eine Datei anhängen.');
  if(await save('board', d.id||uid(), {type:'blatt', title:d.title.trim(), fach:d.fach||'', thema:String(d.thema||'').trim(), klasse:String(d.klasse||'').trim(), note:String(d.note||'').trim(), files:d.files, studentIds:[], at:d.at||Date.now(), used:d.used||0})){ closeM(); toast('Gespeichert'); } };
A.blattDel = () => { const id = S.m.d.id, t = S.m.d.title; openM('confirm', {title:'Arbeitsblatt löschen?', text:'„'+t+'“ wird aus deiner Bibliothek entfernt. Bereits zugewiesene Hausaufgaben behalten die Datei.', yes:'Löschen', onYes: async () => { if(await del('board', id)) toast('Gelöscht'); }}); };
const bumpUse = async id => { const b = byId('board', id); if(b) await save('board', id, {...strip(b), used:(b.used||0)+1, lastUsed:Date.now()}); };
A.blattAssign = el => { const b = byId('board', el.dataset.id); bumpUse(b.id); openM('hw', {fach:b.fach||'', studentIds:[], text:b.title, texts:{}, per:false, due:addDays(today(),7), files:[...(b.files||[])]}); };
A.blattLesson = el => { const b = byId('board', el.dataset.id); bumpUse(b.id); openM('entry', {date:today(), faecher:b.fach?[b.fach]:[], studentIds:[], thema:b.thema||b.title, inhalt:'', files:[...(b.files||[])], attendance:{}, hwOn:false, hwPer:false, hwText:'', hwTexts:{}, hwDue:addDays(today(),7), oldHw:[]}); };
A.libF = el => { S.ui.libF = el.dataset.f; render(); };
A.libOpen = el => { const b = byId('board', el.dataset.id); const f = (b.files||[])[0]; if(f) A.openFile({dataset:{p:f.path||''}, preventDefault(){}}); };
function vBlaetter(){
  if(!isTeacher()) return '<div class="u-page">'+UI.empty('lock','Nur für Lehrkräfte')+'</div>';
  const q = (S.ui.libQ||'').toLowerCase(), F = S.ui.libF||'alle'; let list = libItems();
  const fs = FAECHER.filter(f=>list.some(x=>x.fach===f)).concat([...new Set(list.map(x=>x.fach).filter(f=>f&&!FAECHER.includes(f)))]);
  if(F!=='alle') list = list.filter(x=>x.fach===F); if(q) list = list.filter(x=>(x.title+' '+x.thema+' '+x.klasse+' '+(x.files||[]).map(f=>f.name).join(' ')).toLowerCase().includes(q));
  const groupsBy = {}; list.forEach(x=>{ (groupsBy[(x.fach||'Ohne Fach')+'||'+(x.thema||'Ohne Thema')] ||= []).push(x); });
  const cols = [{t:'Name',w:'minmax(0,2.4fr)'},{t:'Klasse',w:'80px'},{t:'Dateien',w:'minmax(0,1.6fr)'},{t:'Verwendet',w:'100px'},{t:'',w:'230px'}];
  const row = x => DR([{cls:'dt-n', h:ficon('description', fColor(x.fach))+'<b>'+esc(x.title)+'</b>'}, esc(x.klasse||'–'), '<span class="lib-f">'+fileLinks(x.files)+'</span>', '<span class="muted">'+(x.used?x.used+'×':'–')+'</span>',
    {cls:'lib-a', h:'<button class="nx-btn outlined sm" data-a="blattAssign" data-id="'+esc(x.id)+'">'+mi('assignment','sm')+'Zuweisen</button><button class="nx-btn outlined sm" data-a="blattLesson" data-id="'+esc(x.id)+'">'+mi('add','sm')+'Stunde</button><button class="nx-ib" data-a="blattEdit" data-id="'+esc(x.id)+'" aria-label="Bearbeiten">'+mi('edit')+'</button>'}]);
  const secs = Object.entries(groupsBy).sort((a,b)=>a[0].localeCompare(b[0],'de')).map(([k,xs])=>{ const [f,t] = k.split('||'); return DSEC('<span class="lib-dot" style="background:'+fColor(f)+'"></span>'+esc(f)+' <span class="lib-sep">/</span> '+esc(t)+' <span class="ds-hint">'+xs.length+'</span>', DT(cols, xs.map(row))); }).join('');
  return '<div class="u-page">'+UI.head('blaetter','Arbeitsblätter','Deine Arbeitsblätter nach Fach und Thema – direkt als Hausaufgabe zuweisen oder an eine Stunde anhängen.','<button class="nx-btn filled" data-a="blattNew">'+mi('upload_file','sm')+'Arbeitsblatt hinzufügen</button>')+
    '<div class="km-bar"><div class="u-tbsearch">'+mi('search','sm')+'<input id="lib-q" value="'+esc(S.ui.libQ||'')+'" placeholder="Arbeitsblätter durchsuchen"></div><div class="km-fs">'+['alle',...fs].map(f=>'<button class="'+(F===f?'on':'')+'" data-a="libF" data-f="'+esc(f)+'">'+(f==='alle'?'Alle':esc(f))+'</button>').join('')+'</div></div>'+
    (secs || DSEC('Bibliothek', '<div class="dt-e">'+(q||F!=='alle'?'Nichts gefunden.':'Noch keine Arbeitsblätter. Lade dein erstes hoch – danach kannst du es mit einem Klick zuweisen oder an eine Stunde anhängen.')+'</div>'))+'</div>';
}
document.addEventListener('input', e => { if(e.target.id==='lib-q'){ S.ui.libQ = e.target.value; const pos = e.target.selectionStart; render(); const n = document.getElementById('lib-q'); if(n){ n.focus(); n.setSelectionRange(pos,pos); } } });
{ const _v = view; view = function(){ return S.route==='blaetter' ? vBlaetter() : _v(); }; }
/* In Stunde/Hausaufgabe: aus der Bibliothek anhängen */
{ const _fe = filesEd; filesEd = function(d){ const base = _fe(d); if(!isTeacher() || !S.m || !['entry','hw'].includes(S.m.type)) return base;
  const items = libItems(); if(!items.length) return base;
  const q = (d.libQ||'').toLowerCase(); const list = items.filter(x=>!q || (x.title+' '+x.thema+' '+x.fach).toLowerCase().includes(q)).slice(0,8);
  const has = p => (d.files||[]).some(f=>f.path===p);
  return base+'<div class="lib-pick"><button type="button" class="nx-btn outlined sm" data-a="libToggle">'+mi('description','sm')+(d.libOn?'Bibliothek schließen':'Aus Arbeitsblättern anhängen')+'</button>'+
    (d.libOn?'<div class="lib-pl"><input class="inp" data-k="libQ" value="'+esc(d.libQ||'')+'" placeholder="Arbeitsblatt suchen">'+list.map(x=>{ const on = (x.files||[]).every(f=>has(f.path)); return '<button type="button" class="lib-o'+(on?' on':'')+'" data-a="libAdd" data-id="'+esc(x.id)+'"><span class="lib-dot" style="background:'+fColor(x.fach)+'"></span><span><b>'+esc(x.title)+'</b><small>'+esc([x.fach,x.thema,x.klasse?'Kl. '+x.klasse:''].filter(Boolean).join(' · '))+'</small></span>'+mi(on?'check':'add','sm')+'</button>'; }).join('')+'</div>':'')+'</div>'; }; }
A.libToggle = () => { S.m.d.libOn = !S.m.d.libOn; rerenderM(); };
A.libAdd = el => { const b = byId('board', el.dataset.id); const d = S.m.d; d.files ||= []; const all = (b.files||[]).every(f=>d.files.some(x=>x.path===f.path));
  if(all) d.files = d.files.filter(x=>!(b.files||[]).some(f=>f.path===x.path)); else { (b.files||[]).forEach(f=>{ if(!d.files.some(x=>x.path===f.path)) d.files.push({...f}); }); bumpUse(b.id); }
  rerenderM(); };


/* ---------- Etwas Farbe: jede App hat ihren eigenen Akzent ---------- */
const ACC = {start:'#1A73E8', kurse:'#1A73E8', kursmappe:'#E37400', klausuren:'#D93025', fortschritt:'#9334E6', kalender:'#129EAF', nachrichten:'#1E8E3E', blaetter:'#D01884', dateien:'#F29900', dokumente:'#1967D2', schueler:'#5F6368', aufgaben:'#1E8E3E', einstellungen:'#5F6368'};
function appIcon(k){ return '<svg class="ai app-ic lic" style="--acc:'+(ACC[k]||'#1A73E8')+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(LI[k]||LI.start)+'</svg>'; }
document.addEventListener('input', e => { if(e.target.dataset?.k==='libQ' && S.m){ S.m.d.libQ = e.target.value; const pos = e.target.selectionStart; rerenderM(); const n = document.querySelector('[data-k="libQ"]'); if(n){ n.focus(); n.setSelectionRange(pos,pos); } } });


/* ---------- Nachrichten wie Teams: Abstimmungen direkt im Chat ---------- */
function pollCard(pid){ const p = byId('board', pid); if(!p) return '<div class="cp cp-gone">Abstimmung wurde entfernt.</div>';
  const t = isTeacher(); const rs = reactsOf(p.id).filter(r=>r.kind==='vote'); const mine = rs.find(r=>r.from===myId()); const total = rs.length; const show = t || mine || p.closed;
  return '<div class="cp"><div class="cp-h">'+mi('bar_chart','sm')+'<span>Abstimmung'+(p.anon?' · anonym':'')+(p.closed?' · beendet':'')+'</span></div><b class="cp-q">'+esc(p.title)+'</b>'+
    (p.opts||[]).map((o,i)=>{ const n = rs.filter(r=>r.opt===i).length, pct = total?Math.round(n/total*100):0; const voters = (!p.anon && t) ? rs.filter(r=>r.opt===i).map(r=>whoName(r.from)).join(', ') : '';
      return show ? '<div class="po-r'+(mine&&mine.opt===i?' me':'')+'"><div class="po-l"><span>'+esc(o)+(mine&&mine.opt===i?' <small>(deine Wahl)</small>':'')+'</span><b>'+n+'</b></div><div class="po-bar"><i style="width:'+pct+'%"></i></div>'+(voters?'<small class="po-v">'+esc(voters)+'</small>':'')+'</div>'
        : '<button class="po-o" data-a="vote" data-id="'+esc(p.id)+'" data-i="'+i+'"><span class="po-rad"></span>'+esc(o)+'</button>'; }).join('')+
    '<div class="cp-f"><span>'+total+' Stimme'+(total===1?'':'n')+'</span>'+(mine&&!p.closed?'<button class="lnk" data-a="unvote" data-id="'+esc(mine.id)+'">Stimme ändern</button>':'')+(t?'<button class="lnk" data-a="boardClose" data-id="'+esc(p.id)+'">'+(p.closed?'Wieder öffnen':'Beenden')+'</button>':'')+'</div></div>'; }
A.chatPoll = () => { S.ui.chatPlus = false; const cid = String(S.ui.chat||'').replace(/^c:/,''); const c = (data('chats')||[]).find(x=>x.id===cid); if(!c) return; openM('chatpoll', {chat:c.id, title:'', opts:['',''], anon:false}); };
M.chatpoll = d => ({ title:'Abstimmung im Chat',
  body: fld('Frage', inp('title', d.title, 'autofocus placeholder="z. B. Wann passt der nächste Termin?"'))+
    '<div class="fld"><span>Antwortmöglichkeiten</span>'+(d.opts||[]).map((o,i)=>inp('opts.'+i, o, 'placeholder="Möglichkeit '+(i+1)+'"')).join('')+'<button class="nx-btn outlined sm" data-a="optAdd" style="align-self:flex-start">'+mi('add','sm')+'Möglichkeit hinzufügen</button></div>'+
    '<label class="toggle"><input type="checkbox" data-k="anon" '+(d.anon?'checked':'')+'> Anonym (Namen werden nicht angezeigt)</label>',
  foot:'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="chatPollSend">Senden</button>' });
A.chatPollSend = async () => { const d = S.m.d; const c = byId('chats', d.chat); const opts = (d.opts||[]).map(o=>String(o).trim()).filter(Boolean);
  if(!String(d.title||'').trim()) return toast('Bitte eine Frage eingeben.'); if(opts.length<2) return toast('Bitte mindestens zwei Antwortmöglichkeiten eintragen.');
  const pid = uid(); if(!await save('board', pid, {type:'poll', title:d.title.trim(), opts, anon:!!d.anon, studentIds:c.members||[], chat:c.id, at:Date.now(), closed:false})) return;
  if(await save('msgs', uid(), {chat:'c:'+c.id, from:myId(), text:'', pollId:pid, at:Date.now()})){ closeM(); S.chat.stick = true; toast('Abstimmung gesendet'); render(); } };


/* ---------- Kalender im Aufbau des Kurskatalogs ---------- */
const EV_IC = {hw:'assignment', exam:'quiz', termin:'event', stunde:'school'};
const EV_T = {hw:'Abgabe', exam:'Klausur', termin:'Termin', stunde:'Stunde', skl:'Schulklausur'};
const evTitle = e => String(e.title||'').replace(/^Nachhilfe /,'').replace(/^Abgabe: /,'').replace(/^Stunde: /,'');
const evWhen = e => { const n = diffDays(e.date); return n===0?'Heute':n===1?'Morgen':n===-1?'Gestern':(n>0?'in '+n+' Tagen':'vor '+(-n)+' Tagen'); };
function evCard(e){ return '<article class="ncc ev"><button class="ncc-hit" data-a="calEv" data-k="'+e.kind+'" data-id="'+esc(e.id||'')+'" data-l="'+esc(e.link||'')+'" aria-label="'+esc(evTitle(e))+'"></button>'+cCover({id:e.kind+e.title+e.date})+
  '<div class="ncc-body"><div class="ncc-type">'+mi(EV_IC[e.kind]||'event','sm')+'<span>'+EV_T[e.kind]+(e.fach?' · '+esc(e.fach):'')+'</span></div><h3 class="ncc-t">'+esc(evTitle(e))+'</h3><p class="ncc-d">'+esc(e.sub||'')+'</p>'+
  '<div class="ncc-f"><span>'+mi('calendar_month','sm')+parse(e.date).toLocaleDateString('de-DE',{weekday:'short', day:'numeric', month:'short'})+'</span><span class="'+(diffDays(e.date)<=1?'ev-soon':'')+'">'+evWhen(e)+'</span></div></div></article>'; }
function vKalender(){
  const t = isTeacher(); const hide = S.ui.calHide || {}; const view = S.ui.calV || 'dayGridMonth';
  const evs = events().filter(e=>!hide[e.kind]);
  const up = evs.filter(e=>diffDays(e.date)>=0 && !e.done).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  const next = up[0]; const soon = up.filter(e=>diffDays(e.date)<=14).slice(0,8);
  S.ui.calView = view; MOUNTS.push(mountCal);
  const chk = (k) => '<label class="nc-chk"><input type="checkbox" data-a="calKind" data-k="'+k+'"'+(hide[k]?'':' checked')+' style="accent-color:'+EV_COL[k]+'"><span><i class="cal-dot" style="background:'+EV_COL[k]+'"></i>'+EV_N[k]+'</span></label>';
  const rad = (v,l) => '<label class="nc-chk"><input type="radio" name="calv" data-a="calV" value="'+v+'"'+(view===v?' checked':'')+'><span>'+l+'</span></label>';
  return '<div class="nc">'+
    '<aside class="nc-side"><nav class="nc-bc"><a href="#start">Startseite</a>'+mi('chevron_right','sm')+'<span>Kalender</span></nav><h1 class="nc-h1">Kalender</h1>'+
      '<h2 class="nc-h2">'+mi('calendar_month')+'Meine Kalender</h2><fieldset class="nc-fs">'+Object.keys(EV_N).map(chk).join('')+'</fieldset>'+
      '<h2 class="nc-h2">'+mi('filter_list')+'Ansicht</h2><fieldset class="nc-fs">'+rad('dayGridMonth','Monat')+rad('timeGridWeek','Woche')+rad('listMonth','Liste')+'</fieldset>'+
    '</aside>'+
    '<div class="nc-main">'+
      '<div class="nc-top"><h2 class="nc-sec">Übersicht</h2>'+(t?'<button class="nx-btn filled" data-a="newTermin">'+mi('add')+'Termin eintragen</button>':'')+'</div>'+
      '<div class="cal-box">'+'<div id="fc"></div></div>'+
      '<div class="nr-h cal-nh"><h3>Als Nächstes</h3><span class="nr-sep"></span></div>'+
      (next?'<div class="nc-feat"><button class="ncc-hit" data-a="calEv" data-k="'+next.kind+'" data-id="'+esc(next.id||'')+'" data-l="'+esc(next.link||'')+'" aria-label="'+esc(evTitle(next))+'"></button>'+cCover({id:next.kind+next.title+next.date})+'<div class="nf-b"><div class="ncc-type">'+mi(EV_IC[next.kind]||'event','sm')+'<span>'+EV_T[next.kind]+' · '+evWhen(next)+'</span></div><b class="nf-t">'+esc(evTitle(next))+'</b><p class="ncc-d">'+parse(next.date).toLocaleDateString('de-DE',{weekday:'long', day:'numeric', month:'long'})+(next.sub?' · '+esc(next.sub):'')+'</p><span class="nf-more">Öffnen'+mi('chevron_right','sm')+'</span></div></div>'
        :'<div class="dt-e cal-none">In den nächsten Wochen steht nichts an.</div>')+
      (soon.length>1?'<section class="nc-row"><div class="nr-h"><h3>Die nächsten zwei Wochen</h3><span class="nr-sep"></span><span class="nr-all muted">'+soon.length+' Einträge</span></div><div class="nr-track">'+soon.slice(1).map(evCard).join('')+'</div></section>':'')+
    '</div></div>';
}
document.addEventListener('change', e => { if(e.target.dataset?.a==='calV'){ S.ui.calV = e.target.value; S.ui.calView = e.target.value; render(); } });
{ const _mc = mountCal; mountCal = function(){ const el = document.getElementById('fc'); if(el) S.ui.calView = S.ui.calV || 'dayGridMonth'; _mc(); }; }


/* ---------- Arbeitsblätter-App entfernt; farbige App-Kacheln ---------- */
{ const i = APPS.findIndex(a=>a.id==='blaetter'); if(i>=0) APPS.splice(i,1); ALIAS.blaetter = 'dateien'; ALIAS.glossar = 'dateien'; }
const ACC2 = {start:['#4F8EF7','#1A5FD6'], kurse:['#4F8EF7','#1A5FD6'], kursmappe:['#FFA53A','#E8710A'], klausuren:['#F2665C','#C5221F'], fortschritt:['#A970F5','#7A2FD6'], kalender:['#2FC1D6','#0B8FA3'], nachrichten:['#3DBA68','#16833A'], dateien:['#FBC23B','#E99A00'], dokumente:['#5A93F5','#1A56C4'], schueler:['#8A94A6','#4F5B6E'], aufgaben:['#3DBA68','#16833A'], einstellungen:['#8A94A6','#4F5B6E']};
appIcon.n2 = 0;
function appIcon(k){ const [a,b] = ACC2[k] || ACC2.start; const n = ++appIcon.n2;
  return '<svg class="ai app-ic tile" viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="tg'+n+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient></defs><rect width="40" height="40" rx="10" fill="url(#tg'+n+')"/><rect x=".5" y=".5" width="39" height="39" rx="9.5" fill="none" stroke="#fff" stroke-opacity=".18"/>'+
    '<g transform="translate(8 8)" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" class="tg">'+(LI[k]||LI.start)+'</g></svg>'; }


/* ---------- Startseite: Begrüßung mit Illustration (wie Kurskatalog) ---------- */
{ const _vs = vStart; vStart = function(){ const html = _vs();
  const t = isTeacher(); const who = t ? (set().teacherName||'') : me().name.split(' ')[0];
  const up = events().filter(e=>diffDays(e.date)>=0 && !e.done).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  const today0 = up.filter(e=>diffDays(e.date)===0).length, week = up.filter(e=>diffDays(e.date)<=7).length;
  const hero = '<div class="st-hero"><div class="sh-b"><span class="sh-d">'+new Date().toLocaleDateString('de-DE',{weekday:'long', day:'numeric', month:'long', year:'numeric'})+'</span><h1>'+gruss()+(who?', '+esc(who):'')+'</h1><p>'+(today0?today0+' Eintr'+(today0===1?'ag':'äge')+' heute · ':'Heute steht nichts an · ')+week+' in den nächsten 7 Tagen</p>'+
    '<div class="sh-a"><a class="nx-btn filled" href="#kalender">'+mi('calendar_month','sm')+'Kalender öffnen</a><a class="nx-btn outlined" href="#kursmappe">'+mi('menu_book','sm')+'Mein Unterricht</a></div></div><div class="sh-ill">'+ill('start')+'</div></div>';
  return html.replace(/<div class="st-top">[\s\S]*?<\/span><\/div>/, hero); }; }


/* ---------- App-Symbole wie Microsoft 365 / Google: ohne Kachel, ein Farbton in Abstufungen ---------- */
const HUE = {start:['#9EC2FF','#4A8DF8','#1B5FD1'], kurse:['#9EC2FF','#4A8DF8','#1B4FB0'], kursmappe:['#FFC98A','#F59A30','#C96A05'], klausuren:['#FFB0A8','#EE5A4E','#B4261C'], fortschritt:['#D2B4FB','#9A5CF0','#6A2BC2'],
  kalender:['#9FE3EE','#21AFC4','#0B7889'], nachrichten:['#A6E3B8','#34A85A','#1A7037'], dateien:['#FFE08A','#F7B500','#C78A00'], dokumente:['#A9C8FF','#3F7FEA','#1C4FAE'], schueler:['#C7CED9','#7C8798','#4A5466'], aufgaben:['#A6E3B8','#34A85A','#1A7037'], einstellungen:['#C7CED9','#7C8798','#4A5466']};
const GT = {
  start:'<path class="d" d="M24 7 6 21v20a2 2 0 0 0 2 2h32a2 2 0 0 0 2-2V21z"/><path class="m" d="M24 7 6 21v20a2 2 0 0 0 2 2h32a2 2 0 0 0 2-2V21z" transform="translate(0 4) scale(1 .92)" opacity=".0"/><path class="l" d="M24 7 4 22.5l3 3.6L24 12.6l17 13.5 3-3.6z"/><rect class="l" x="19" y="29" width="10" height="14" rx="1.5"/>',
  kurse:'<path class="d" d="M11 24v10c0 4 5.8 8 13 8s13-4 13-8V24l-13 6.5z"/><path class="m" d="M24 8 2 19l22 11 22-11z"/><path class="l" d="M24 8 2 19l4.4 2.2L24 12.4l17.6 8.8L46 19z" opacity=".7"/><path class="d" d="M40 21v12.5" stroke-width="2.6" stroke-linecap="round" fill="none" style="stroke:var(--d)"/><circle class="d" cx="40" cy="35.5" r="2.8"/>',
  kursmappe:'<path class="d" d="M4 10c7.5-2.8 14-2.2 20 1.8v31c-6-4-12.5-4.6-20-1.8z"/><path class="m" d="M44 10c-7.5-2.8-14-2.2-20 1.8v31c6-4 12.5-4.6 20-1.8z"/><path class="l" d="M30 9.2h7v15l-3.5-2.6L30 24.2z"/>',
  klausuren:'<rect class="m" x="8" y="7" width="32" height="38" rx="4"/><rect class="d" x="16" y="3.5" width="16" height="8" rx="2.5"/><path class="l" d="m15 25.5 6 6 12-12" fill="none" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" style="stroke:var(--l)"/>',
  fortschritt:'<rect class="l" x="6" y="27" width="9" height="16" rx="2.5"/><rect class="m" x="19.5" y="18" width="9" height="25" rx="2.5"/><rect class="d" x="33" y="8" width="9" height="35" rx="2.5"/>',
  kalender:'<rect class="m" x="5" y="8" width="38" height="36" rx="5"/><path class="d" d="M10 8h28a5 5 0 0 1 5 5v5H5v-5a5 5 0 0 1 5-5z"/><rect class="d" x="13" y="4" width="4" height="9" rx="2"/><rect class="d" x="31" y="4" width="4" height="9" rx="2"/><rect class="l" x="11" y="24" width="7" height="6" rx="1.5"/><rect class="l" x="20.5" y="24" width="7" height="6" rx="1.5"/><rect class="l" x="30" y="24" width="7" height="6" rx="1.5"/><rect class="l" x="11" y="33" width="7" height="6" rx="1.5"/><rect class="l" x="20.5" y="33" width="7" height="6" rx="1.5"/>',
  nachrichten:'<path class="l" d="M42 17H21a4 4 0 0 0-4 4v12a4 4 0 0 0 4 4h12l7 6v-6h2a4 4 0 0 0 4-4V21a4 4 0 0 0-4-4z"/><path class="m" d="M6 6h24a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H15l-7 6v-6H6a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z"/><rect class="l" x="9" y="13" width="17" height="2.8" rx="1.4"/><rect class="l" x="9" y="19" width="11" height="2.8" rx="1.4"/>',
  dateien:'<path class="d" d="M4 12a3 3 0 0 1 3-3h12l4 5h18a3 3 0 0 1 3 3v24a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z"/><path class="m" d="M4 19a3 3 0 0 1 3-3h34a3 3 0 0 1 3 3v22a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z"/>',
  dokumente:'<path class="m" d="M11 3h18l11 11v29a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path class="l" d="M29 3v9a2 2 0 0 0 2 2h9z"/><rect class="l" x="15" y="22" width="18" height="2.8" rx="1.4"/><rect class="l" x="15" y="28" width="18" height="2.8" rx="1.4"/><rect class="l" x="15" y="34" width="12" height="2.8" rx="1.4"/>',
  schueler:'<circle class="l" cx="33" cy="17" r="6"/><path class="l" d="M27 28.6c1.8-.6 3.8-.9 6-.9 6.6 0 12 4.4 12 11v1.3H33c0-4.9-2.2-8.9-6-11.4z"/><circle class="m" cx="17" cy="15" r="7.5"/><path class="m" d="M3 40c0-8 6.3-13 14-13s14 5 14 13z"/>',
  einstellungen:'<path class="m" d="M24 4l4 5 6-1 1 6 5 4-3 6 3 6-5 4-1 6-6-1-4 5-4-5-6 1-1-6-5-4 3-6-3-6 5-4 1-6 6 1z"/><circle class="l" cx="24" cy="24" r="7"/>'
};
GT.aufgaben = GT.klausuren;
function appIcon(k){ const [l,m,d] = HUE[k] || HUE.start;
  return '<svg class="ai app-ic ms365" viewBox="0 0 48 48" style="--l:'+l+';--m:'+m+';--d:'+d+'" aria-hidden="true">'+(GT[k]||GT.start)+'</svg>'; }


/* ---------- Rechtsklick-Menüs und Ziehen & Ablegen ---------- */
function ctxItems(el){ const t = isTeacher(); const it = []; const add = (icon, label, a, data={}, cls='') => it.push({icon, label, a, data, cls});
  const km = el.closest('.km-r'); if(km){ const hit = km.querySelector('.km-hit'); const id = hit?.dataset.id||''; const isE = id[0]==='e', raw = id.slice(1);
    add(km.classList.contains('open')?'expand_less':'expand_more', km.classList.contains('open')?'Zuklappen':'Aufklappen', 'kmToggle', {id});
    if(t && isE){ add('edit','Stunde bearbeiten','editEntry',{id:raw}); }
    const hwIds = [...km.querySelectorAll('[data-a=editHw],[data-a=hwCheck],[data-a=hwAbgabe]')].map(x=>x.dataset.id).filter((v,i,a)=>v&&a.indexOf(v)===i);
    hwIds.forEach(h=>{ if(t) add('assignment','Hausaufgabe bearbeiten','editHw',{id:h}); else { add(isDone(h,S.session.id)?'close':'check', isDone(h,S.session.id)?'Als offen markieren':'Als erledigt markieren','toggleHw',{id:h}); if(byId('homework',h)?.abgabe) add('upload_file','Abgeben','hwAbgabe',{id:h}); } });
    return it; }
  const dr = el.closest('.dt-r[data-a]'); if(dr){ const a = dr.dataset.a, id = dr.dataset.id;
    if(a==='examOpen'){ add('open_in_new','Öffnen','examOpen',{id}); }
    else if(a==='hwReview'){ add('open_in_new','Abgabe ansehen','hwReview',{id, s:dr.dataset.s}); if(t) add('edit','Hausaufgabe bearbeiten','editHw',{id}); }
    else if(a==='goUser'){ add('person','Profil öffnen','goUser',{id}); add('chat','Nachricht schreiben','newMsgTo',{id}); add('assignment','Hausaufgabe zuweisen','newHwFor',{id}); }
    else if(a==='postOpen'){ add('open_in_new','Öffnen','postOpen',{id}); }
    return it; }
  const tr = el.closest('.tabulator-row'); if(tr && t && S.route==='schueler'){ const id = tr.querySelector('[data-uid]')?.dataset.uid || tr.dataset.uid; return it; }
  const cc = el.closest('.ncc,.nc-feat'); if(cc){ const h = cc.querySelector('.ncc-hit'); if(!h) return it;
    if(h.dataset.a==='openCourse'){ add('play_arrow','Kurs öffnen','openCourse',{id:h.dataset.id}); if(t) add('edit','Kurs bearbeiten','editCourse',{id:h.dataset.id}); }
    else add('open_in_new','Öffnen', h.dataset.a, {...h.dataset});
    return it; }
  const bub = el.closest('.bub'); if(bub){ const txt = bub.querySelector('.b-text')?.innerText; const del = bub.querySelector('[data-a=delMsg]');
    if(txt) add('content_copy','Text kopieren','ctxCopy',{t:txt}); if(del) add('delete','Löschen','delMsg',{id:del.dataset.id},'bad'); return it; }
  const ci = el.closest('.c-item[data-a=openChat]'); if(ci){ add('chat','Chat öffnen','openChat',{id:ci.dataset.id}); return it; }
  const ap = el.closest('.st-app,.rl-i'); if(ap){ const h = ap.getAttribute('href'); add('open_in_new','Öffnen','ctxGo',{h}); add('tab','In neuem Tab öffnen','ctxTab',{h}); return it; }
  return it; }
A.ctxCopy = el => { navigator.clipboard?.writeText(el.dataset.t||''); toast('Kopiert'); };
A.ctxGo = el => { location.hash = (el.dataset.h||'#start').replace(/^#/,''); };
A.ctxTab = el => { window.open(location.pathname+(el.dataset.h||''), '_blank'); };
const ctxClose = () => { document.getElementById('nx-cm')?.remove(); };
document.addEventListener('contextmenu', ev => {
  if(ev.target.closest('input,textarea,[contenteditable=true],.dv [data-a=dvSel]')) return;
  const items = ctxItems(ev.target); if(!items.length) return;
  ev.preventDefault(); ctxClose();
  const m = document.createElement('div'); m.id = 'nx-cm'; m.className = 'nx-cm'; m.setAttribute('role','menu');
  m.innerHTML = items.map((x,i)=>x.a==='-'?'<hr>':'<button role="menuitem" class="'+x.cls+'" data-i="'+i+'">'+mi(x.icon in MS ? x.icon : 'chevron_right')+'<span>'+esc(x.label)+'</span></button>').join('');
  document.body.appendChild(m); const r = m.getBoundingClientRect();
  m.style.left = Math.min(ev.clientX, innerWidth - r.width - 8)+'px'; m.style.top = Math.min(ev.clientY, innerHeight - r.height - 8)+'px';
  m.onclick = e => { const b = e.target.closest('button'); if(!b) return; const x = items[+b.dataset.i]; ctxClose(); const fake = {dataset:{...x.data}, closest:()=>null, preventDefault(){}}; if(A[x.a]) A[x.a](fake, {preventDefault(){}}); };
});
['mousedown','resize','hashchange','wheel'].forEach(t => window.addEventListener(t, e => { if(e.target?.closest?.('#nx-cm')) return; if(t==='mousedown' && e.button===2) return; ctxClose(); }, true));
document.addEventListener('keydown', e => { const m = document.getElementById('nx-cm'); if(!m) return; if(e.key==='Escape'){ ctxClose(); return; }
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){ e.preventDefault(); const bs = [...m.querySelectorAll('button')]; const i = bs.indexOf(document.activeElement); bs[(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length].focus(); } });

async function calMove(info){ const p = info.event.extendedProps; const nd = ymd(info.event.start); const col = p.kind==='exam'?'exams':'termine'; const x = byId(col, p.id); if(!x){ info.revert(); return; }
  if(await save(col, x.id, {...strip(x), date:nd})){ toast((p.kind==='exam'?'Klausur':'Termin')+' auf '+fmt(nd)+' verschoben'); (p.kind==='exam'?[x.studentId]:(x.studentIds||[])).forEach(sid=>notify(sid, (p.kind==='exam'?'Klausur verschoben: '+examName(x):'Termin verschoben')+' – neu am '+fmt(nd), p.kind==='exam'?'klausuren':'kalender')); } else info.revert(); }
/* Ziehen & Ablegen: Dateien in Formulare, Chats und in Mein Unterricht */
let dragDepth = 0;
const dropTarget = () => S.m && document.querySelector('.pv [data-a=upload]') ? 'form' : (S.route==='nachrichten' && S.ui.chat && S.ui.chat!=='news') ? 'chat' : (S.route==='kursmappe' && isTeacher()) ? 'entry' : null;
document.addEventListener('dragenter', e => { if(!e.dataTransfer?.types?.includes('Files') || e.target.closest?.('.dv[data-drop="1"]')) return; const t = dropTarget(); if(!t) return; dragDepth++; document.body.classList.add('drop-on'); document.body.dataset.drop = {form:'Dateien hier ablegen, um sie anzuhängen', chat:'Dateien hier ablegen, um sie zu senden', entry:'Dateien ablegen – neue Stunde mit diesen Dateien'}[t]; });
document.addEventListener('dragleave', e => { if(!document.body.classList.contains('drop-on')) return; if(--dragDepth<=0){ dragDepth = 0; document.body.classList.remove('drop-on'); } });
document.addEventListener('dragover', e => { if(document.body.classList.contains('drop-on')) e.preventDefault(); });
document.addEventListener('drop', async e => { if(!document.body.classList.contains('drop-on')) return; e.preventDefault(); dragDepth = 0; document.body.classList.remove('drop-on');
  const files = [...(e.dataTransfer?.files||[])]; if(!files.length) return; const t = dropTarget();
  if(t==='form') return upload(files);
  if(t==='chat') return chatUpload(files);
  if(t==='entry'){ A.newEntry({dataset:{}}); await upload(files); } });

/* Kalender: Klausuren und Termine per Ziehen verschieben */



/* ---------- Diagramme: rund, ruhig, hochwertig ---------- */
ring.n = 0;
function ring(pct, size=40, w=5, col, label){ const r = (size-w)/2, c = 2*Math.PI*r, p = Math.max(0,Math.min(100,pct||0)); const n = ++ring.n;
  return '<svg class="ring" width="'+size+'" height="'+size+'" viewBox="0 0 '+size+' '+size+'" role="img" aria-label="'+(label||Math.round(p)+' Prozent')+'"><defs><linearGradient id="rg'+n+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7BAAF7"/><stop offset="1" stop-color="#1A5FD6"/></linearGradient></defs>'+
    '<circle cx="'+size/2+'" cy="'+size/2+'" r="'+r+'" fill="none" stroke="var(--md-sc-high)" stroke-width="'+w+'"/>'+(p>0?'<circle cx="'+size/2+'" cy="'+size/2+'" r="'+r+'" fill="none" stroke="'+(col&&col!=='var(--md-primary)'?col:'url(#rg'+n+')')+'" stroke-width="'+w+'" stroke-linecap="round" stroke-dasharray="'+Math.max(.01,c*p/100)+' '+c+'" transform="rotate(-90 '+size/2+' '+size/2+')"/>':'')+
    (size>=56?'<text x="50%" y="50%" dominant-baseline="central" text-anchor="middle" class="ring-t">'+Math.round(p)+'%</text>':'')+'</svg>'; }
spark.n = 0;
function spark(vals, w=110, h=30){ if(!vals.length) return ''; const n = ++spark.n; const mx = Math.max(1,...vals); const pts = vals.map((v,i)=>[i*(w/(vals.length-1||1)), h-4-(v/mx)*(h-8)]);
  let d = 'M'+pts[0][0]+' '+pts[0][1]; for(let i=1;i<pts.length;i++){ const [x0,y0] = pts[i-1], [x1,y1] = pts[i]; const cx = (x0+x1)/2; d += ' C'+cx+' '+y0+' '+cx+' '+y1+' '+x1+' '+y1; }
  return '<svg class="spark" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" aria-hidden="true"><defs><linearGradient id="sg'+n+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4A8DF8" stop-opacity=".22"/><stop offset="1" stop-color="#4A8DF8" stop-opacity="0"/></linearGradient></defs><path d="'+d+' L'+w+' '+h+' L0 '+h+' Z" fill="url(#sg'+n+')"/><path d="'+d+'" fill="none" stroke="#1A5FD6" stroke-width="1.8" stroke-linecap="round"/></svg>'; }
function gradeChart2(list){ const el = document.getElementById('gchart2'); if(!el || !window.Chart) return; const ctx = el.getContext('2d'); const ink = cssVar('--md-on-var')||'#5F6368';
  const g = ctx.createLinearGradient(0,0,0,el.clientHeight||220); g.addColorStop(0,'rgba(74,141,248,.20)'); g.addColorStop(1,'rgba(74,141,248,0)');
  new Chart(el, { type:'line', data:{ labels:list.map(e=>parse(e.date).toLocaleDateString('de-DE',{day:'numeric',month:'short'})), datasets:[{ data:list.map(e=>gradeNum(e.note)), fachs:list.map(e=>e.fach), notes:list.map(e=>e.note), borderColor:'#1A5FD6', backgroundColor:g, fill:true, cubicInterpolationMode:'monotone', borderWidth:2.2, pointRadius:0, pointHoverRadius:5, pointBackgroundColor:'#1A5FD6', pointBorderColor:'#fff', pointBorderWidth:2 }] },
    options:{ responsive:true, maintainAspectRatio:false, layout:{padding:{top:6,right:8}}, interaction:{mode:'index', intersect:false},
      plugins:{legend:{display:false}, tooltip:{backgroundColor:'#fff', titleColor:'#202124', bodyColor:'#3C4043', borderColor:'#DADCE0', borderWidth:1, padding:10, cornerRadius:8, displayColors:false, titleFont:{family:'Google Sans Flex', weight:'500'}, bodyFont:{family:'Google Sans Flex'}, callbacks:{ title:i=>list[i[0].dataIndex].fach+' · '+i[0].label, label:i=>'Note '+list[i.dataIndex].note }}},
      scales:{ y:{ reverse:true, min:1, max:6, ticks:{stepSize:1, color:ink, font:{family:'Google Sans Flex', size:11}, padding:8}, grid:{color:'rgba(60,64,67,.08)', drawTicks:false}, border:{display:false} },
               x:{ ticks:{color:ink, font:{family:'Google Sans Flex', size:11}, maxRotation:0, autoSkip:true, padding:6}, grid:{display:false}, border:{display:false} } } } }); }


/* ---------- Klausuren: Auswertung mit Linien-, Balken- und Kreisdiagramm ---------- */
const CH_COL = ['#1A73E8','#E8710A','#1E8E3E','#9334E6','#D93025','#12A4C4','#F9AB00','#5F6368'];
const chFont = {family:'Google Sans Flex', size:11};
const chTip = {get backgroundColor(){ return isDark()?'#2A2D33':'#fff'; }, get titleColor(){ return isDark()?'#E3E3E3':'#202124'; }, get bodyColor(){ return isDark()?'#C4C7C5':'#3C4043'; }, get borderColor(){ return isDark()?'#3C4043':'#DADCE0'; }, borderWidth:1, padding:10, cornerRadius:8, boxPadding:4, titleFont:{family:'Google Sans Flex', weight:'500'}, bodyFont:{family:'Google Sans Flex'}};
const chLegend = {position:'bottom', labels:{usePointStyle:true, pointStyle:'circle', boxWidth:8, boxHeight:8, padding:14, color:'#5F6368', font:chFont}};
function examCharts(graded, by){ // by: 'student' (Lehrkraft) | 'fach'
  if(!window.Chart || !graded.length) return;
  const ink = cssVar('--md-on-var')||'#5F6368', grid = 'rgba(60,64,67,.08)';
  const keyOf = e => by==='student' ? (byId('students',e.studentId)?.name||'–') : (e.fach||'Sonstiges');
  const keys = [...new Set(graded.map(keyOf))];
  const el1 = document.getElementById('ex-line'); if(el1){ new Chart(el1, { type:'line', data:{ datasets: by==='fach' ? [{ label:'Alle Noten', data:graded.map(e=>({x:parse(e.date).getTime(), y:gradeNum(e.note), n:e.note, f:examName(e)})), borderColor:'#1A73E8', backgroundColor:'rgba(26,115,232,.08)', fill:true, cubicInterpolationMode:'monotone', borderWidth:2.2, pointRadius:5, pointHoverRadius:7, pointBackgroundColor:graded.map(e=>CH_COL[keys.indexOf(keyOf(e))%8]), pointBorderColor:'#fff', pointBorderWidth:2 }] : keys.map((k,i)=>({ label:k, data:graded.filter(e=>keyOf(e)===k).map(e=>({x:parse(e.date).getTime(), y:gradeNum(e.note), n:e.note, f:examName(e)})), borderColor:CH_COL[i%8], backgroundColor:CH_COL[i%8], cubicInterpolationMode:'monotone', borderWidth:2.2, pointRadius:3, pointHoverRadius:6, pointBorderColor:'#fff', pointBorderWidth:1.5 })) },
    options:{ responsive:true, maintainAspectRatio:false, interaction:{mode:'nearest', intersect:false}, plugins:{legend:by==='fach'?{display:false}:chLegend, tooltip:{...chTip, callbacks:{title:i=>new Date(i[0].parsed.x).toLocaleDateString('de-DE',{day:'numeric',month:'long',year:'numeric'}), label:i=>' '+i.dataset.label+': '+i.raw.f+' – Note '+i.raw.n}}},
      scales:{ y:{reverse:true, min:1, max:6, ticks:{stepSize:1, color:ink, font:chFont, padding:8}, grid:{color:grid, drawTicks:false}, border:{display:false}}, x:{type:'linear', ticks:{color:ink, font:chFont, maxTicksLimit:6, callback:v=>new Date(v).toLocaleDateString('de-DE',{month:'short', year:'2-digit'})}, grid:{display:false}, border:{display:false}} } } }); }
  const fs = [...new Set(graded.map(e=>e.fach||'Sonstiges'))];
  const el2 = document.getElementById('ex-bar'); if(el2){ const groups = by==='student' ? keys : ['Schnitt'];
    new Chart(el2, { type:'bar', data:{ labels:fs, datasets: groups.map((k,i)=>({ label:k, data:fs.map(f=>{ const gs = graded.filter(e=>(e.fach||'Sonstiges')===f && (by!=='student'||keyOf(e)===k)).map(e=>gradeNum(e.note)); return gs.length ? +(gs.reduce((a,b)=>a+b,0)/gs.length).toFixed(2) : null; }), backgroundColor:by==='student'?CH_COL[i%8]:fs.map((f,j)=>CH_COL[j%8]), borderRadius:6, borderSkipped:false, maxBarThickness:34, categoryPercentage:.7, barPercentage:.85 })) },
      options:{ responsive:true, maintainAspectRatio:false, plugins:{legend:by==='student'?chLegend:{display:false}, tooltip:{...chTip, callbacks:{label:i=>' '+(by==='student'?i.dataset.label+': ':'')+'Ø '+String(i.raw).replace('.',',')}}},
        scales:{ y:{min:0, max:6, reverse:false, ticks:{stepSize:1, color:ink, font:chFont, padding:8, callback:v=>v}, grid:{color:grid, drawTicks:false}, border:{display:false}, title:{display:true, text:'Ø Note (niedriger = besser)', color:ink, font:chFont}}, x:{ticks:{color:ink, font:chFont}, grid:{display:false}, border:{display:false}} } } }); }
  const el3 = document.getElementById('ex-pie'); if(el3){ const cnt = [1,2,3,4,5,6].map(n=>graded.filter(e=>Math.round(gradeNum(e.note))===n).length);
    new Chart(el3, { type:'doughnut', data:{ labels:['Note 1','Note 2','Note 3','Note 4','Note 5','Note 6'], datasets:[{ data:cnt, backgroundColor:['#1E8E3E','#34A853','#F9AB00','#E8710A','#D93025','#A50E0E'], borderColor:isDark()?'#1B1D23':'#ffffff', borderWidth:3, borderRadius:4, hoverOffset:6 }] },
      options:{ responsive:true, maintainAspectRatio:false, cutout:'68%', plugins:{legend:{...chLegend, position:'right'}, tooltip:{...chTip, callbacks:{label:i=>' '+i.label+': '+i.raw+'×'}}} } }); }
}
{ const _vk = vKlausuren; vKlausuren = function(){ let html = _vk(); const t = isTeacher();
  const all = (t?data('exams').filter(e=>byId('students',e.studentId)):examsFor(S.session.id)).filter(e=>!t || matchF([e.studentId]));
  const graded = all.filter(e=>gradeNum(e.note)!=null).sort(by('date'));
  if(!graded.length) return html;
  const by_ = t && students().filter(s=>matchF([s.id])).length>1 ? 'student' : 'fach';
  const avg = graded.reduce((a,e)=>a+gradeNum(e.note),0)/graded.length; const last3 = graded.slice(-3), first3 = graded.slice(0,3);
  const trend = graded.length>=4 ? (last3.reduce((a,e)=>a+gradeNum(e.note),0)/last3.length) - (first3.reduce((a,e)=>a+gradeNum(e.note),0)/first3.length) : 0;
  const best = graded.reduce((a,e)=>gradeNum(e.note)<gradeNum(a.note)?e:a, graded[0]);
  MOUNTS.push(() => examCharts(graded, by_));
  const sec = '<section class="exa"><div class="exa-k"><div><span>Gesamtschnitt</span><b>'+fmtN(avg)+'</b></div><div><span>Entwicklung</span><b class="'+(trend<-0.15?'up':trend>0.15?'down':'')+'">'+(graded.length<4?'–':trend<-0.15?'besser':trend>0.15?'schlechter':'stabil')+'</b><small>'+(graded.length<4?'ab 4 Noten':(trend<=0?'':'+')+fmtN(trend)+' seit Beginn')+'</small></div><div><span>Beste Note</span><b>'+esc(best.note)+'</b><small>'+esc(examName(best))+'</small></div><div><span>Noten</span><b>'+graded.length+'</b></div></div>'+
    '<div class="exa-g"><div class="exa-c wide"><h3>Notenverlauf'+(by_==='student'?' je Schüler':'')+'</h3><div class="exa-cv"><canvas id="ex-line"></canvas></div></div>'+
    '<div class="exa-c"><h3>Schnitt je Fach</h3><div class="exa-cv"><canvas id="ex-bar"></canvas></div></div>'+
    '<div class="exa-c"><h3>Notenverteilung</h3><div class="exa-cv"><canvas id="ex-pie"></canvas></div></div></div></section>';
  return html.replace(/(<div class="dsum">[\s\S]*?<\/div><\/div>)/, '$1'+DSEC('Auswertung', sec, t?'<span class="ds-hint">Schüler oben rechts filtern für die Einzelansicht</span>':'')); }; }


/* ---------- Nachrichten im Aufbau von Google Chat (dezent, mit Illustrationen) ---------- */
function chatAva(c){ if(c.group) return '<span class="gav sm" aria-hidden="true"></span>'; const id = (c.doc?.members||[])[0]; return isTeacher() ? ava(byId('students',id)||{name:c.name}) : ava({id:'teacher', name:set().teacherName||'Lehrkraft'}); }
A.chatPanel = () => { S.ui.chatPanel = !S.ui.chatPanel; render(); };
A.chatPlus = () => { S.ui.chatPlus = !S.ui.chatPlus; render(); };
function vNachrichten(){
  const t = isTeacher(); const list = chatList(); const cur = S.ui.chat;
  const item = c => '<button class="gc-i'+(cur===c.id?' on':'')+(c.unread?' un':'')+'" data-a="openChat" data-id="'+esc(c.id)+'">'+chatAva(c)+'<span class="gc-t"><span class="gc-n"><b>'+esc(c.name)+'</b><small>'+(c.lastMsg?(diffDays(ymd(new Date(c.lastMsg.at)))===0?timeOf(c.lastMsg.at):fmt(ymd(new Date(c.lastMsg.at)))):'')+'</small></span><span class="gc-p">'+esc(c.lastMsg?((c.lastMsg.from===myId()?'Du: ':'')+(c.lastMsg.pollId?'Abstimmung':preview(c.lastMsg))):c.sub)+'</span></span>'+(c.unread?'<span class="gc-b">'+c.unread+'</span>':'')+'</button>';
  const dms = list.filter(c=>!c.group), grs = list.filter(c=>c.group);
  const left = '<aside class="gc-l"><div class="gc-lh"><h1>Chat</h1>'+(t?'<button class="nx-btn filled gc-new" data-a="newChat">'+mi('add','sm')+'Neuer Chat</button>':'')+'</div>'+
    '<label class="gc-s">'+mi('search','sm')+'<input id="chat-q" placeholder="In Chats suchen" value="'+esc(S.ui.chatQ||'')+'" autocomplete="off"></label><div class="gc-ls">'+
    '<button class="gc-i'+(cur==='news'?' on':'')+(unread()?' un':'')+'" data-a="openChat" data-id="news"><span class="gc-sys gc-sysl">'+sxSvg('mitteilungen')+'</span><span class="gc-t"><span class="gc-n"><b>Mitteilungen</b></span><span class="gc-p">'+esc(myNotifs()[0]?short(myNotifs()[0].text,44):'Noch keine Mitteilungen')+'</span></span>'+(unread()?'<span class="gc-b">'+unread()+'</span>':'')+'</button>'+
    (dms.length?'<div class="gc-sec">Direktnachrichten</div>'+dms.map(item).join(''):'')+(grs.length?'<div class="gc-sec">Gruppen</div>'+grs.map(item).join(''):'')+
    (!list.length?'<p class="gc-hint">'+(t?'Starte mit „Neuer Chat“ eine Unterhaltung.':'Noch keine Chats.')+'</p>':'')+'</div></aside>';
  let mid, panel = '';
  if(cur==='news'){ const ns = myNotifs(); const ra = readAt();
    mid = '<section class="gc-m"><header class="gc-h"><button class="nx-ib gc-back" data-a="closeChat" aria-label="Zurück">'+mi('arrow_back')+'</button><span class="gc-sys gc-sysl">'+sxSvg('mitteilungen')+'</span><div class="gc-ht"><b>Mitteilungen</b><small>Hausaufgaben, Stunden, Erinnerungen</small></div></header>'+
      '<div class="gc-msgs" id="c-msgs">'+(ns.length?ns.slice().reverse().map(n=>'<div class="gm sys'+(n.at>ra?' new':'')+'"><span class="gc-sys sm">'+mi('notifications','sm')+'</span><div class="gm-b"><div class="gm-h"><b>teachIO</b><small>'+dayLabel(n.at)+', '+timeOf(n.at)+'</small></div><div class="gm-t">'+esc(n.text)+(n.link&&n.kind!=='msg'?' <a href="#'+esc(n.link==='aufgaben'?'kursmappe':n.link)+'">Öffnen</a>':'')+'</div></div></div>').join(''):'<div class="gc-empty">'+ill('empty')+'<b>Alles erledigt</b><span>Neue Mitteilungen erscheinen hier.</span></div>')+'</div></section>';
  } else if(cur){
    const c = list.find(x=>x.id===cur); if(!c){ S.ui.chat = null; return vNachrichten(); }
    const ms = chatMsgs(cur); let lastDay = '', lastFrom = '', lastAt = 0;
    const body = ms.map(m=>{ const mine = m.from===myId(); const day = dayLabel(m.at||Date.now()); let h = '';
      if(day!==lastDay){ h += '<div class="gc-day"><span>'+day+'</span></div>'; lastDay = day; lastFrom = ''; }
      const who = m.from==='teacher' ? (set().teacherName||'Lehrkraft') : (m.fromName || byId('students',m.from)?.name || '');
      const cont = lastFrom===m.from && (m.at-lastAt) < 5*60e3; lastFrom = m.from; lastAt = m.at||0;
      const imgs = (m.files||[]).filter(isImg), docs = (m.files||[]).filter(f=>!isImg(f));
      const content = (m.text?'<div class="gm-t">'+linkify(esc(m.text)).replace(/\n/g,'<br>')+'</div>':'')+
        (imgs.length?'<div class="b-imgs">'+imgs.map(f=>'<a href="#" data-a="openFile" data-p="'+esc(f.path)+'"><img class="lazy" data-path="'+esc(f.path)+'" alt="'+esc(f.name)+'"'+(S.chat.urls[f.path]?' src="'+esc(S.chat.urls[f.path].u)+'"':'')+'></a>').join('')+'</div>':'')+
        (docs.length?'<div class="gm-f">'+docs.map(f=>'<a class="gm-fc" href="#" data-a="openFile" data-p="'+esc(f.path)+'">'+kIcon({name:f.name, mime:f.type})+'<span>'+esc(f.name)+'</span></a>').join('')+'</div>':'')+(m.pollId?pollCard(m.pollId):'');
      const acts = '<span class="gm-a">'+(m.text?'<button class="nx-ib" data-a="ctxCopy" data-t="'+esc(m.text)+'" aria-label="Kopieren" title="Kopieren">'+mi('content_copy','sm')+'</button>':'')+((t||mine)?'<button class="nx-ib" data-a="delMsg" data-id="'+esc(m.id)+'" aria-label="Löschen" title="Löschen">'+mi('delete','sm')+'</button>':'')+'</span>';
      const wObj = m.from==='teacher' ? {id:'teacher', name:set().teacherName||'Lehrkraft'} : (byId('students',m.from)||{name:who});
      h += '<div class="gm sl'+(mine?' mine':'')+(cont?' cont':'')+'">'+(cont?'<span class="gm-sp"></span>':ava(wObj))+'<div class="gm-b">'+(cont?'':'<div class="gm-h"><b>'+esc(who||'Du')+(mine?' <span class="gm-you">Du</span>':'')+'</b><small>'+timeOf(m.at||Date.now())+'</small></div>')+content+'</div>'+acts+'</div>';
      return h; }).join('');
    const pend = S.chat.pend[cur]||[];
    const files = ms.flatMap(m=>(m.files||[]).map(f=>({...f, at:m.at}))).reverse(); const polls = ms.filter(m=>m.pollId).map(m=>byId('board',m.pollId)).filter(Boolean);
    const memIds = c.doc.members||[];
    if(S.ui.chatPanel) panel = '<aside class="gc-p2"><div class="gc-p2h"><b>Details</b><button class="nx-ib" data-a="chatPanel" aria-label="Schließen">'+mi('close')+'</button></div>'+
      '<div class="gc-p2s"><h3>Mitglieder · '+(memIds.length+1)+'</h3><div class="gc-mem"><span class="ava"></span><span>'+esc(set().teacherName||'Lehrkraft')+'<small>Lehrkraft</small></span></div>'+memIds.map(id=>'<div class="gc-mem">'+ava(byId('students',id)||{id, name:'Schüler'})+'<span>'+esc(byId('students',id)?.name||'Schüler')+'<small>Schüler</small></span></div>').join('')+'</div>'+
      '<div class="gc-p2s"><h3>Dateien · '+files.length+'</h3>'+(files.length?files.slice(0,12).map(f=>'<a class="gc-fl" href="#" data-a="openFile" data-p="'+esc(f.path)+'">'+kIcon({name:f.name, mime:f.type})+'<span>'+esc(f.name)+'<small>'+fmt(ymd(new Date(f.at)))+'</small></span></a>').join(''):'<p class="gc-hint">Noch keine Dateien geteilt.</p>')+'</div>'+
      '<div class="gc-p2s"><h3>Abstimmungen · '+polls.length+'</h3>'+(polls.length?polls.map(p=>'<div class="gc-fl">'+mi('bar_chart','sm')+'<span>'+esc(p.title)+'<small>'+reactsOf(p.id).filter(r=>r.kind==='vote').length+' Stimmen'+(p.closed?' · beendet':'')+'</small></span></div>').join(''):'<p class="gc-hint">Noch keine Abstimmungen.</p>')+'</div></aside>';
    mid = '<section class="gc-m"><header class="gc-h"><button class="nx-ib gc-back" data-a="closeChat" aria-label="Zurück">'+mi('arrow_back')+'</button>'+chatAva(c)+'<div class="gc-ht"><b>'+esc(c.name)+'</b><small>'+esc(c.group?(memIds.length+1)+' Mitglieder':c.sub)+'</small></div>'+
        '<div class="gc-ha"><button class="nx-ib'+(S.ui.chatPanel?' on':'')+'" data-a="chatPanel" aria-label="Details" title="Mitglieder, Dateien und Abstimmungen">'+mi('info')+'</button>'+(t?'<button class="nx-ib" data-a="chatInfo" aria-label="Chat bearbeiten" title="Chat bearbeiten">'+mi('settings')+'</button>':'')+'</div></header>'+
      '<div class="gc-msgs" id="c-msgs">'+(body||'<div class="gc-empty">'+ill('start')+'<b>Neue Unterhaltung</b><span>Schreib die erste Nachricht – Fotos, PDFs und Abstimmungen gehen auch.</span></div>')+'</div>'+
      (pend.length||S.chat.sending?'<div class="gc-pend">'+pend.map((f,i)=>'<span class="gm-fc">'+kIcon({name:f.name, mime:f.type})+'<span>'+esc(f.name)+'</span><button type="button" class="nx-ib" data-a="rmPend" data-i="'+i+'" aria-label="Entfernen">'+mi('close','sm')+'</button></span>').join('')+(S.chat.sending?'<span class="gc-hint">Lädt hoch …</span>':'')+'</div>':'')+
      '<div class="gc-c"><div class="gc-plus"><button class="nx-ib" data-a="chatPlus" aria-label="Mehr" title="Anhängen">'+mi('add_circle' in MS?'add_circle':'add')+'</button>'+(S.ui.chatPlus?'<div class="gc-pm"><label class="mn-i">'+mi('upload_file')+'<span>Datei hochladen</span><input type="file" data-a="chatUpload" multiple accept="image/*,application/pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt" hidden></label><label class="mn-i">'+mi('photo_camera' in MS?'photo_camera':'image')+'<span>Foto aufnehmen</span><input type="file" data-a="chatUpload" accept="image/*" capture="environment" hidden></label>'+(t?'<button class="mn-i" data-a="chatPoll">'+mi('bar_chart')+'<span>Abstimmung</span></button>':'')+'</div>':'')+'</div>'+
        '<textarea id="chat-in" rows="1" placeholder="Nachricht an '+esc(c.name)+'" aria-label="Nachricht">'+esc(S.chat.draft[cur]||'')+'</textarea>'+
        '<button class="gc-send" data-a="chatSend" aria-label="Senden" '+(S.chat.sending?'disabled':'')+'>'+mi('send')+'</button></div></section>';
  } else mid = '<section class="gc-m gc-none"><div class="gc-empty">'+ill('intro')+'<b>Wähle eine Unterhaltung</b><span>'+(t?'Schreib einem Schüler allein oder der ganzen Gruppe – mit Dateien und Abstimmungen.':'Schreib deiner Lehrkraft oder deiner Gruppe.')+'</span>'+(t?'<button class="nx-btn filled" data-a="newChat">'+mi('add','sm')+'Neuer Chat</button>':'')+'</div></section>';
  return '<div class="chat gc gch'+(cur?' open':'')+(panel?' wp':'')+'">'+left+mid+panel+'</div>';
}
document.addEventListener('change', e => { if(e.target.dataset?.a==='chatUpload'){ S.ui.chatPlus = false; } }, true);


/* ---------- Kalender im selben Aufbau wie die Nachrichten (Google) ---------- */
function miniMonth(){ const base = parse(S.ui.calDate || today()); const y = base.getFullYear(), m = base.getMonth(); const first = new Date(y, m, 1); const start = new Date(y, m, 1 - ((first.getDay()+6)%7));
  const evDays = new Set(events().map(e=>e.date)); let cells = '';
  for(let i=0;i<42;i++){ const d = new Date(start); d.setDate(start.getDate()+i); const k = ymd(d); cells += '<button class="mm-d'+(d.getMonth()!==m?' out':'')+(k===today()?' now':'')+(evDays.has(k)?' ev':'')+'" data-a="calGo" data-d="'+k+'">'+d.getDate()+'</button>'; }
  return '<div class="mm"><div class="mm-h"><b>'+first.toLocaleDateString('de-DE',{month:'long', year:'numeric'})+'</b><span><button class="nx-ib" data-a="mmMove" data-n="-1" aria-label="Vorheriger Monat">'+mi('chevron_left')+'</button><button class="nx-ib" data-a="mmMove" data-n="1" aria-label="Nächster Monat">'+mi('chevron_right')+'</button></span></div><div class="mm-g">'+['M','D','M','D','F','S','S'].map(x=>'<span>'+x+'</span>').join('')+cells+'</div></div>'; }
A.mmMove = el => { const d = parse(S.ui.calDate || today()); d.setMonth(d.getMonth()+Number(el.dataset.n), 1); S.ui.calDate = ymd(d); S.calApi?.gotoDate(S.ui.calDate); render(); };
A.calGo = el => { S.ui.calDate = el.dataset.d; S.calApi?.gotoDate(el.dataset.d); if(S.ui.calV==='dayGridMonth' || !S.ui.calV){} render(); };
A.calNav = el => { const c = S.calApi; if(!c) return; const a = el.dataset.n; if(a==='today') c.today(); else if(a==='prev') c.prev(); else c.next(); S.ui.calDate = ymd(c.getDate()); render(); };
A.calSetV = el => { S.ui.calV = el.dataset.v; S.ui.calView = el.dataset.v; render(); };
function vKalender(){
  const t = isTeacher(); const hide = S.ui.calHide || {}; const view = S.ui.calV || 'dayGridMonth'; S.ui.calView = view;
  const up = events().filter(e=>!hide[e.kind] && diffDays(e.date)>=0 && !e.done).sort((a,b)=>String(a.date).localeCompare(String(b.date))).slice(0,6);
  MOUNTS.push(mountCal);
  const left = '<aside class="gc-l"><div class="gc-lh"><h1>Kalender</h1></div>'+(t?'<div class="gcal-cr"><button class="gcal-new" data-a="newTermin">'+mi('add')+'<span>Erstellen</span></button></div>':'<div class="gcal-cr"><button class="gcal-new" data-a="sklNew">'+mi('add')+'<span>Klausur melden</span></button></div>')+sklPending()+
    '<div class="gc-ls">'+miniMonth()+
    '<div class="gc-sec">Anzeigen</div><div class="gcal-chips">'+Object.keys(EV_N).map(k=>'<label class="gcal-k2'+(hide[k]?' off':'')+'" style="--c:'+EV_COL[k]+'"><input type="checkbox" data-a="calKind" data-k="'+k+'"'+(hide[k]?'':' checked')+'><i></i><span>'+EV_N[k]+'</span><b>'+events().filter(e=>e.kind===k && diffDays(e.date)>=0).length+'</b></label>').join('')+'</div>'+
    '<div class="gc-sec">Als Nächstes</div>'+(up.length?up.map(e=>'<button class="gc-i" data-a="calEv" data-k="'+e.kind+'" data-id="'+esc(e.id||'')+'" data-l="'+esc(e.link||'')+'"><span class="gcal-dt"><small>'+parse(e.date).toLocaleDateString('de-DE',{weekday:'short'})+'</small><b>'+parse(e.date).getDate()+'</b></span><span class="gc-t"><span class="gc-n"><b>'+esc(evTitle(e))+'</b></span><span class="gc-p"><i class="cal-dot" style="background:'+EV_COL[e.kind]+'"></i>'+EV_T[e.kind]+' · '+evWhen(e)+'</span></span></button>').join(''):'<p class="gc-hint">In den nächsten Wochen steht nichts an.</p>')+
    '</div></aside>';
  const seg = [['dayGridMonth','Monat'],['timeGridWeek','Woche'],['listMonth','Liste']];
  const main = '<section class="gc-m"><header class="gc-h gcal-h"><button class="nx-btn outlined gcal-today" data-a="calNav" data-n="today">Heute</button><button class="nx-ib" data-a="calNav" data-n="prev" aria-label="Zurück">'+mi('chevron_left')+'</button><button class="nx-ib" data-a="calNav" data-n="next" aria-label="Weiter">'+mi('chevron_right')+'</button><h2 id="gcal-title" class="gcal-t"></h2>'+
    '<div class="gcal-seg" role="radiogroup">'+seg.map(([v,l])=>'<button class="'+(view===v?'on':'')+'" data-a="calSetV" data-v="'+v+'" role="radio" aria-checked="'+(view===v)+'">'+l+'</button>').join('')+'</div></header>'+
    '<div class="gcal-b"><div id="fc" data-gc="1"></div></div></section>';
  return '<div class="chat gc gcal">'+left+main+'</div>';
}


/* ---------- Klausuren im Google-Aufbau (wie Nachrichten und Kalender) ---------- */
A.exSel = el => { S.ui.exSel = el.dataset.id; render(); };
A.exBack = () => { S.ui.exSel = null; render(); };
A.exSave = async el => { const ex = byId('exams', el.dataset.id); const v = (document.getElementById('ex-note')?.value||'').trim(); if(v && gradeNum(v)==null) return toast('Bitte eine Note von 1 bis 6 eingeben, z. B. 2+ oder 3-.');
  if(await save('exams', ex.id, {...strip(ex), note:v})){ toast('Gespeichert'); if(v && v!==ex.note) notify(ex.studentId, 'Neue Note: '+examName(ex)+' – '+v, 'klausuren'); } };
function vKlausurenG(){
  const t = isTeacher(); const q = (S.ui.exQ||'').toLowerCase();
  const all = (t?data('exams').filter(e=>byId('students',e.studentId)):examsFor(S.session.id)).filter(e=>!t || matchF([e.studentId]));
  const sN = e => byId('students',e.studentId)?.name||'';
  const match = e => !q || (examName(e)+' '+sN(e)+' '+(e.fach||'')+' '+(e.themen||'')).toLowerCase().includes(q);
  const up = all.filter(e=>diffDays(e.date)>=0 && match(e)).sort(by('date'));
  const open = all.filter(e=>diffDays(e.date)<0 && gradeNum(e.note)==null && match(e)).sort(by('date',-1));
  const done = all.filter(e=>gradeNum(e.note)!=null && match(e)).sort(by('date',-1));
  const graded = all.filter(e=>gradeNum(e.note)!=null).sort(by('date'));
  const it = e => { const g = gradeNum(e.note); return '<button class="gc-i'+(S.ui.exSel===e.id?' on':'')+'" data-a="exSel" data-id="'+esc(e.id)+'"><span class="gcal-dt"><small>'+parse(e.date).toLocaleDateString('de-DE',{month:'short'})+'</small><b>'+parse(e.date).getDate()+'</b></span><span class="gc-t"><span class="gc-n"><b>'+esc(examName(e))+'</b></span><span class="gc-p">'+esc([t?sN(e):'', e.fach&&realF(e.fach)?'':e.fach, diffDays(e.date)>=0?evWhen(e):''].filter(Boolean).join(' · ')||fmt(e.date))+'</span></span>'+(g!=null?'<span class="u-grade g'+Math.round(g)+'">'+esc(e.note)+'</span>':'')+'</button>'; };
  const left = '<aside class="gc-l"><div class="gc-lh"><h1>Klausuren</h1></div>'+(t?'<div class="gcal-cr"><button class="gcal-new" data-a="newExam">'+mi('add')+'<span>Klausur eintragen</span></button></div>':'')+
    '<label class="gc-s">'+mi('search','sm')+'<input id="ex-q" placeholder="Klausuren suchen" value="'+esc(S.ui.exQ||'')+'" autocomplete="off"></label>'+(t?'<div class="gx-f">'+filterSel()+'</div>':'')+
    '<div class="gc-ls"><button class="gc-i'+(!S.ui.exSel?' on':'')+'" data-a="exBack"><span class="gc-sys">'+mi('monitoring','sm')+'</span><span class="gc-t"><span class="gc-n"><b>Auswertung</b></span><span class="gc-p">'+graded.length+' Noten · Ø '+fmtN(graded.length?graded.reduce((a,e)=>a+gradeNum(e.note),0)/graded.length:null)+'</span></span></button>'+
    (t&&open.length?'<div class="gc-sec">Note fehlt · '+open.length+'</div>'+open.map(it).join(''):'')+
    '<div class="gc-sec">Anstehend · '+up.length+'</div>'+(up.length?up.map(it).join(''):'<p class="gc-hint">Keine Klausur geplant.</p>')+
    '<div class="gc-sec">'+(t?'Benotet':'Meine Noten')+' · '+done.length+'</div>'+(done.length?done.map(it).join(''):'<p class="gc-hint">Noch keine Noten.</p>')+'</div></aside>';
  let main; const ex = S.ui.exSel && byId('exams', S.ui.exSel);
  if(ex){ const s = byId('students', ex.studentId); const g = gradeNum(ex.note); const row = (k,v) => '<div class="pr-r"><span class="pr-k">'+k+'</span><span class="pr-v">'+v+'</span><span></span></div>';
    main = '<section class="gc-m"><header class="gc-h"><button class="nx-ib" data-a="exBack" aria-label="Zurück">'+mi('arrow_back')+'</button><div class="gc-ht"><b>'+esc(examName(ex))+'</b><small>'+parse(ex.date).toLocaleDateString('de-DE',{weekday:'long', day:'numeric', month:'long', year:'numeric'})+' · '+evWhen(ex)+'</small></div>'+(t?'<div class="gc-ha"><button class="nx-btn outlined" data-a="examOpen" data-id="'+esc(ex.id)+'">'+mi('edit','sm')+'Bearbeiten</button></div>':'')+'</header>'+
      '<div class="gx-b"><div class="gx-hero">'+cCover({id:'ex'+ex.id})+'<div class="gx-hb"><span class="gx-k">'+mi('quiz','sm')+(ex.fach||'Klausur')+'</span><h2>'+esc(examName(ex))+'</h2>'+(t&&s?'<span class="gx-who">'+ava(s)+esc(s.name)+'</span>':'')+
        '<div class="gx-grade">'+(g!=null?'<span class="u-grade big g'+Math.round(g)+'">'+esc(ex.note)+'</span><span>Note</span>':'<span class="gx-ng">'+(diffDays(ex.date)>=0?'Noch nicht geschrieben':'Noch keine Note')+'</span>')+'</div></div></div>'+
        (t?'<section class="ds"><div class="ds-h"><h2>Note eintragen</h2></div><div class="gx-ne"><input id="ex-note" class="dt-in" value="'+esc(ex.note||'')+'" placeholder="z. B. 2+" maxlength="3"><button class="nx-btn filled" data-a="exSave" data-id="'+esc(ex.id)+'">Speichern</button><span class="ds-hint">Der Schüler wird benachrichtigt.</span></div></section>':'')+
        DSEC('Details', row('Datum', fmt(ex.date))+(t&&s?row('Schüler', esc(s.name)):'')+row('Fach', esc(ex.fach||'–'))+row('Lernthemen', ex.themen?esc(ex.themen).replace(/\n/g,'<br>'):'–'))+'</div></section>';
  } else {
    main = '<section class="gc-m"><header class="gc-h"><div class="gc-ht"><b>Auswertung</b><small>'+(t?'Alle ausgewählten Schüler':'Deine Noten')+'</small></div></header><div class="gx-b">'+
      (graded.length ? '<div class="gx-aw"></div>' : '<div class="gc-empty">'+ill('test')+'<b>Noch keine Noten</b><span>'+(t?'Trag Klausuren ein – nach der Benotung erscheinen hier Verlauf, Schnitt je Fach und Verteilung.':'Sobald Noten eingetragen sind, siehst du hier deine Entwicklung.')+'</span></div>')+'</div></section>';
  }
  let html = '<div class="chat gc gex">'+left+main+'</div>';
  if(!ex && graded.length){ // Auswertung aus dem bisherigen Aufbau übernehmen
    const by_ = t && students().filter(s=>matchF([s.id])).length>1 ? 'student' : 'fach';
    const avg = graded.reduce((a,e)=>a+gradeNum(e.note),0)/graded.length; const l3 = graded.slice(-3), f3 = graded.slice(0,3);
    const trend = graded.length>=4 ? (l3.reduce((a,e)=>a+gradeNum(e.note),0)/l3.length)-(f3.reduce((a,e)=>a+gradeNum(e.note),0)/f3.length) : 0;
    const best = graded.reduce((a,e)=>gradeNum(e.note)<gradeNum(a.note)?e:a, graded[0]);
    MOUNTS.push(() => examCharts(graded, by_));
    let mat = '';
    if(t){ const studs = students().filter(s=>matchF([s.id])); const fs = FAECHER.filter(f=>graded.some(e=>e.fach===f));
      mat = DSEC('Notenübersicht', DT([{t:'Schüler',w:'minmax(160px,1.4fr)'}, ...fs.map(f=>({t:esc(f),w:'1fr'})), {t:'Schnitt',w:'90px'}], studs.map(s=>{ const mine = graded.filter(e=>e.studentId===s.id); const cell = f => { const gs = mine.filter(e=>e.fach===f).map(e=>gradeNum(e.note)); return gs.length?'<span class="u-grade g'+Math.round(gs.reduce((a,b)=>a+b,0)/gs.length)+'">'+fmtN(gs.reduce((a,b)=>a+b,0)/gs.length)+'</span>':'<span class="muted">–</span>'; }; const a = mine.length?mine.reduce((x,e)=>x+gradeNum(e.note),0)/mine.length:null; return DR([{cls:'dt-n',h:ava(s)+'<b>'+esc(s.name)+'</b>'}, ...fs.map(cell), '<b>'+fmtN(a)+'</b>'], 'data-a="goUser" data-id="'+esc(s.id)+'"'); }))); }
    const aw = '<div class="exa-k"><div><span>Gesamtschnitt</span><b>'+fmtN(avg)+'</b></div><div><span>Entwicklung</span><b class="'+(trend<-0.15?'up':trend>0.15?'down':'')+'">'+(graded.length<4?'–':trend<-0.15?'besser':trend>0.15?'schlechter':'stabil')+'</b><small>'+(graded.length<4?'ab 4 Noten':(trend<=0?'':'+')+fmtN(trend)+' seit Beginn')+'</small></div><div><span>Beste Note</span><b>'+esc(best.note)+'</b><small>'+esc(examName(best))+'</small></div><div><span>Noten</span><b>'+graded.length+'</b></div></div>'+
      '<div class="exa-g"><div class="exa-c wide"><h3>Notenverlauf'+(by_==='student'?' je Schüler':'')+'</h3><div class="exa-cv"><canvas id="ex-line"></canvas></div></div><div class="exa-c"><h3>Schnitt je Fach</h3><div class="exa-cv"><canvas id="ex-bar"></canvas></div></div><div class="exa-c"><h3>Notenverteilung</h3><div class="exa-cv"><canvas id="ex-pie"></canvas></div></div></div>'+mat;
    html = html.replace('<div class="gx-aw"></div>', aw);
  }
  return html;
}
vKlausuren = vKlausurenG;
document.addEventListener('input', e => { if(e.target.id==='ex-q'){ S.ui.exQ = e.target.value; const pos = e.target.selectionStart; render(); const n = document.getElementById('ex-q'); if(n){ n.focus(); n.setSelectionRange(pos,pos); } } });
document.addEventListener('keydown', e => { if(e.target.id==='ex-note' && e.key==='Enter'){ const b = document.querySelector('[data-a=exSave]'); b && A.exSave(b); } });


/* ---------- Mein Unterricht im Google-Aufbau (Liste links, Stunde rechts) ---------- */
A.kmSel = el => { S.ui.kmSel = el.dataset.id; render(); };
function vKursmappeG(){
  const t = isTeacher(); const fs = kmFaecher(); const ff = S.ui.kmF || 'alle'; const q = (S.ui.kmQ||'').toLowerCase();
  let rows = kmAll(); if(ff!=='alle') rows = rows.filter(x=> x.kind==='e' ? entryFaecher(x.e).includes(ff) : x.hws[0].fach===ff);
  if(q) rows = rows.filter(x=>((x.e?.thema||'')+' '+(x.e?.inhalt||'')+' '+x.hws.map(h=>h.text).join(' ')).toLowerCase().includes(q));
  const idOf = x => x.e ? 'e'+x.e.id : 'h'+x.hws[0].id;
  if(!rows.some(x=>idOf(x)===S.ui.kmSel)) S.ui.kmSel = rows[0] ? idOf(rows[0]) : null;
  const sid = S.session?.id;
  const openHw = x => x.hws.some(h=>t ? (h.studentIds||[]).some(s=>!isDone(h.id,s)) : !isDone(h.id,sid));
  let lastG = '';
  const list = rows.map(x=>{ const d = parse(x.date); const n = diffDays(x.date); const g = n>-7 ? 'Diese Woche' : d.toLocaleDateString('de-DE',{month:'long', year:'numeric'});
    const head = g!==lastG ? '<div class="gc-sec">'+g+'</div>' : ''; lastG = g; const id = idOf(x);
    const title = x.e ? x.e.thema : 'Hausaufgabe'; const sub = [x.e ? entryFaecher(x.e).join(', ') : x.hws[0].fach, t && x.e ? names(x.e.studentIds) : ''].filter(Boolean).join(' · ');
    if(!t){ const hw = x.hws[0]; const op = openHw(x); const due = hw ? parse(hw.due) : null; const prev = x.e?.inhalt ? short(String(x.e.inhalt).replace(/\s+/g,' '), 90) : '';
      return head+'<button class="gc-i km-rich'+(S.ui.kmSel===id?' on':'')+'" data-a="kmSel" data-id="'+esc(id)+'"><span class="kmr-top"><span class="kmr-d">'+['So','Mo','Di','Mi','Do','Fr','Sa'][d.getDay()]+', '+d.getDate()+'. '+d.toLocaleDateString('de-DE',{month:'short'})+'</span>'+(sub?'<span class="kmr-f">'+esc(sub)+'</span>':'')+'</span>'+
        '<b class="kmr-t">'+esc(x.e ? title : short(String(hw?.text||'Hausaufgabe'), 70))+'</b>'+(prev?'<span class="kmr-p">'+esc(prev)+'</span>':'')+
        '<span class="kmr-b">'+(hw?'<span class="kmr-hw'+(op?' open':' done')+'">'+mi(op?'assignment':'check_circle','sm')+(op?'Hausaufgabe bis '+(due?due.toLocaleDateString('de-DE',{weekday:'short', day:'numeric', month:'numeric'}):''):'Hausaufgabe erledigt')+'</span>':'')+(x.e?.files?.length?'<span class="kmr-m">'+mi('attach_file','sm')+x.e.files.length+' Material'+(x.e.files.length>1?'ien':'')+'</span>':'')+'</span></button>'; }
    return head+'<button class="gc-i'+(S.ui.kmSel===id?' on':'')+'" data-a="kmSel" data-id="'+esc(id)+'"><span class="gcal-dt"><small>'+['So','Mo','Di','Mi','Do','Fr','Sa'][d.getDay()]+'</small><b>'+d.getDate()+'</b></span><span class="gc-t"><span class="gc-n"><b>'+esc(title)+'</b></span><span class="gc-p">'+esc(sub)+'</span></span>'+
      '<span class="km-ind">'+(x.e?.files?.length?mi('attach_file','sm'):'')+(x.hws.length?'<i class="km-hd'+(openHw(x)?' open':'')+'" title="'+(openHw(x)?'Hausaufgabe offen':'Hausaufgabe erledigt')+'"></i>':'')+'</span></button>'; }).join('');
  const left = '<aside class="gc-l"><div class="gc-lh"><h1>Unterricht</h1></div>'+(t?'<div class="gcal-cr"><button class="gcal-new" data-a="newEntry">'+mi('add')+'<span>Stunde eintragen</span></button></div>':'')+
    '<label class="gc-s">'+mi('search','sm')+'<input id="km-q" placeholder="Stunden und Hausaufgaben suchen" value="'+esc(S.ui.kmQ||'')+'" autocomplete="off"></label>'+
    '<div class="gk-f">'+['alle',...fs].map(f=>'<button class="'+(ff===f?'on':'')+'" data-a="kmF" data-f="'+esc(f)+'">'+(f==='alle'?'Alle':esc(f))+'</button>').join('')+'</div>'+(t?'<div class="gx-f">'+filterSel()+'</div>':'')+
    '<div class="gc-ls">'+(list||'<p class="gc-hint">'+(q||ff!=='alle'?'Nichts gefunden.':t?'Noch keine Stunden. Trag die erste ein.':'Sobald deine Lehrkraft eine Stunde einträgt, steht sie hier.')+'</p>')+'</div></aside>';
  const x = rows.find(r=>idOf(r)===S.ui.kmSel); let main;
  if(!x) main = '<section class="gc-m gc-none"><div class="gc-empty">'+ill('intro')+'<b>'+(t?'Noch keine Stunden':'Noch nichts eingetragen')+'</b><span>'+(t?'Trag deine erste Stunde mit Inhalt, Material und Hausaufgabe ein.':'Hier erscheint, was im Unterricht gemacht wurde und deine Hausaufgaben.')+'</span>'+(t?'<button class="nx-btn filled" data-a="newEntry">'+mi('add','sm')+'Stunde eintragen</button>':'')+'</div></section>';
  else { const e = x.e; const d = parse(x.date);
    const hw = x.hws.map(h=>'<div class="gk-hw"><div class="gk-hwh">'+mi('assignment','sm')+'<b>Hausaufgabe</b><span class="'+(diffDays(h.due)<0&&!t&&!isDone(h.id,sid)?'bad':'')+'">bis '+fmt(h.due)+'</span>'+(t?'<button class="nx-ib" data-a="editHw" data-id="'+esc(h.id)+'" aria-label="Hausaufgabe bearbeiten">'+mi('edit','sm')+'</button>':'')+'</div><div class="gk-hwt">'+esc(h.text).replace(/\n/g,'<br>')+'</div>'+hwCourseChips(h)+(h.files?.length?'<div class="km-files">'+fileLinks(h.files)+'</div>':'')+'<div class="km-act">'+hwStatusHtml(h)+(!t?'<button class="km-st" data-a="hwNote" data-id="'+esc(h.id)+'">Frage stellen</button>':'')+'</div>'+(!t&&stOf(h.id,sid)?.feedback?'<div class="km-fb"><b>Rückmeldung:</b> '+esc(stOf(h.id,sid).feedback)+'</div>':'')+'</div>').join('');
    main = '<section class="gc-m"><header class="gc-h"><div class="gc-ht"><b>'+esc(e?e.thema:'Hausaufgabe')+'</b><small>'+d.toLocaleDateString('de-DE',{weekday:'long', day:'numeric', month:'long', year:'numeric'})+(e?' · '+esc(entryFaecher(e).join(', ')):'')+'</small></div>'+(t&&e?'<div class="gc-ha"><button class="nx-btn outlined" data-a="editEntry" data-id="'+esc(e.id)+'">'+mi('edit','sm')+'Stunde bearbeiten</button></div>':'')+'</header>'+
      '<div class="gx-b">'+(e?'<div class="gk-card">':'<div class="gk-card" hidden>')+(t&&e?'<div class="gk-who">'+(e.studentIds||[]).map(id=>byId('students',id)).filter(Boolean).map(s=>'<span>'+ava(s)+esc(s.name)+'</span>').join('')+'</div>':'')+
        (e?.inhalt?'<h3 class="gk-h">Im Unterricht</h3><div class="gk-in">'+esc(e.inhalt).replace(/\n/g,'<br>')+'</div>':'')+
        (e?.files?.length?'<h3 class="gk-h">Material</h3><div class="km-files">'+fileLinks(e.files)+'</div>':'')+
        (!e?.inhalt && !e?.files?.length && e?'<p class="gc-hint">Für diese Stunde ist kein Inhalt eingetragen.</p>':'')+'</div>'+hw+'</div></section>'; }
  return '<div class="chat gc gkm">'+left+main+'</div>';
}
vKursmappe = vKursmappeG;


/* ---------- Fortschritt im Google-Aufbau ---------- */
function vFortschrittG(){
  const t = isTeacher();
  if(!t){ const s = me(); const cs = coursesFor(s); const p = prog(s.id);
    const left = '<aside class="gc-l"><div class="gc-lh"><h1>Fortschritt</h1></div><div class="gc-ls"><button class="gc-i on"><span class="gc-sys">'+mi('monitoring','sm')+'</span><span class="gc-t"><span class="gc-n"><b>Übersicht</b></span><span class="gc-p">Level '+level(p.xp).lv+' · '+(p.xp||0)+' Punkte</span></span></button>'+
      '<div class="gc-sec">Meine Kurse · '+cs.length+'</div>'+(cs.length?cs.map(c=>{ const cp = cProg2(c,s.id); const pct = cp.total?Math.round(cp.done/cp.total*100):0; return '<button class="gc-i" data-a="openCourse" data-id="'+esc(c.id)+'">'+ring(pct,36,4)+'<span class="gc-t"><span class="gc-n"><b>'+esc(c.title)+'</b></span><span class="gc-p">'+esc(c.fach||'')+' · '+cp.done+' von '+cp.total+' Blättern</span></span><span class="gc-pc">'+pct+' %</span></button>'; }).join(''):'<p class="gc-hint">Noch keine Kurse.</p>')+'</div></aside>';
    return '<div class="chat gc gfp">'+left+'<section class="gc-m"><header class="gc-h">'+ava(s)+'<div class="gc-ht"><b>'+esc(s.name)+'</b><small>Dein Lernstand'+(s.klasse?' · Klasse '+esc(s.klasse):'')+'</small></div></header><div class="gx-b">'+progDetail(s)+'</div></section></div>'; }
  const studs = students(); const q = (S.ui.pgQ||'').toLowerCase();
  if(!studs.length) return '<div class="chat gc gfp"><aside class="gc-l"><div class="gc-lh"><h1>Fortschritt</h1></div></aside><section class="gc-m gc-none"><div class="gc-empty">'+ill('empty')+'<b>Noch keine Schüler</b><span>Leg unter „Benutzer“ deine Schüler an.</span></div></section></div>';
  if(!S.ui.pgS || !byId('students', S.ui.pgS)) S.ui.pgS = studs[0].id;
  const byG = {}; studs.filter(s=>!q || s.name.toLowerCase().includes(q)).forEach(s=>{ const g = groups().find(g=>(g.memberIds||[]).includes(s.id)); (byG[g?g.name:'Ohne Lerngruppe'] ||= []).push(s); });
  const list = Object.entries(byG).map(([g,ss])=>'<div class="gc-sec">'+esc(g)+' · '+ss.length+'</div>'+ss.map(s=>{ const h = hwStats(s.id); const cs = coursesFor(s); const all = cs.reduce((a,c)=>a+(c.lessons||[]).length,0), dn = cs.reduce((a,c)=>a+cProg2(c,s.id).done,0); const pct = all?Math.round(dn/all*100):0;
    return '<button class="gc-i'+(s.id===S.ui.pgS?' on':'')+'" data-a="pgSel" data-id="'+esc(s.id)+'">'+ava(s)+'<span class="gc-t"><span class="gc-n"><b>'+esc(s.name)+'</b></span><span class="gc-p">'+pct+' % Kurse · '+(h.open?h.open+' Hausaufgabe'+(h.open>1?'n':'')+' offen':'alles erledigt')+'</span></span>'+ring(pct,28,3.5)+'</button>'; }).join('')).join('');
  const s = byId('students', S.ui.pgS); const g = groups().find(g=>(g.memberIds||[]).includes(s.id));
  const left = '<aside class="gc-l"><div class="gc-lh"><h1>Fortschritt</h1><button class="nx-ib" data-a="tblCsv" data-t="prog" title="Alle als CSV herunterladen" aria-label="Als CSV herunterladen">'+mi('download')+'</button></div><label class="gc-s">'+mi('search','sm')+'<input id="pg-q" placeholder="Schüler suchen" value="'+esc(S.ui.pgQ||'')+'" autocomplete="off"></label><div class="gc-ls">'+(list||'<p class="gc-hint">Kein Treffer.</p>')+'</div></aside>';
  const main = '<section class="gc-m"><header class="gc-h">'+ava(s)+'<div class="gc-ht"><b>'+esc(s.name)+'</b><small>'+esc([s.klasse?'Klasse '+s.klasse:'', g?.name||'', 'zuletzt aktiv '+agoSafe(lastActive(s.id))].filter(Boolean).join(' · '))+'</small></div><div class="gc-ha"><button class="nx-btn outlined" data-a="msgTo" data-id="'+esc(s.id)+'">'+mi('chat','sm')+'Nachricht</button><button class="nx-btn outlined" data-a="newHwFor" data-id="'+esc(s.id)+'">'+mi('assignment','sm')+'Hausaufgabe</button></div></header><div class="gx-b">'+progDetail(s)+'</div></section>';
  return '<div class="chat gc gfp">'+left+main+'</div>';
}
vFortschritt = vFortschrittG;


/* ---------- Dateien im Google-Aufbau (wie Google Drive) ---------- */
{ const _vd = vDateien; vDateien = function(){ const t = isTeacher(); const dv = S.ui.dv;
  let html = _vd(); html = html.replace(/<div class="dv-tabs"[\s\S]*?<\/div>/, '');
  const items = t ? [['ablage','Meine Ablage','folder'],['freigegeben','Geteilt','group'],['unterricht','Aus dem Unterricht','school'],['zuletzt','Zuletzt verwendet','schedule'],['markiert','Markiert','star'],['papierkorb','Papierkorb','delete']] : [['unterricht','Aus dem Unterricht','school']];
  const mine = drive().filter(x=>!x.trashed && x.kind!=='folder' && isMine(x)); const used = mine.reduce((a,x)=>a+(x.size||0),0);
  const left = '<aside class="gc-l"><div class="gc-lh"><h1>Dateien</h1></div>'+(t?'<div class="gcal-cr"><button class="gcal-new" data-a="newMenu">'+mi('add')+'<span>Neu</span></button></div>':'')+'<div class="gc-ls">'+
    items.map(([k,n,i])=>'<button class="gc-i gdv-n'+(dv.sec===k?' on':'')+'" data-a="dvSec" data-s="'+k+'">'+mi(i)+'<span class="gc-t"><span class="gc-n"><b>'+n+'</b></span></span></button>').join('')+
    '<div class="gdv-st">'+mi('cloud','sm')+'<span>'+mine.length+' Datei'+(mine.length===1?'':'en')+' · '+fsize(used)+'</span></div></div></aside>';
  return '<div class="chat gc gdv">'+left+'<section class="gc-m"><div class="gx-b gdv-b">'+html+'</div></section></div>'; }; }



Object.assign(MS, {"title": "M430-160v-540H200v-100h560v100H530v540H430Z", "notes": "M120-240v-60h480v60H120Zm0-210v-60h720v60H120Zm0-210v-60h720v60H120Z", "palette": "M480-80q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-85 32-158t87.5-127q55.5-54 130-84.5T489-880q79 0 150 26.5T763.5-780q53.5 47 85 111.5T880-527q0 108-63 170.5T650-294h-75q-18 0-31 14t-13 31q0 27 14.5 46t14.5 44q0 38-21 58.5T480-80Zm0-400Zm-198 11q15-15 15-35t-15-35q-15-15-35-15t-35 15q-15 15-15 35t15 35q15 15 35 15t35-15Zm126-170q15-15 15-35t-15-35q-15-15-35-15t-35 15q-15 15-15 35t15 35q15 15 35 15t35-15Zm214 0q15-15 15-35t-15-35q-15-15-35-15t-35 15q-15 15-15 35t15 35q15 15 35 15t35-15Zm131 170q15-15 15-35t-15-35q-15-15-35-15t-35 15q-15 15-15 35t15 35q15 15 35 15t35-15ZM480-140q11 0 15.5-4.5T500-159q0-14-14.5-26T471-238q0-46 30-81t76-35h73q76 0 123-44.5T820-527q0-132-100-212.5T489-820q-146 0-247.5 98.5T140-480q0 141 99.5 240.5T480-140Z", "apartment": "M120-120v-555h165v-165h390v330h165v390H533v-165H427v165H120Zm60-60h105v-105H180v105Zm0-165h105v-105H180v105Zm0-165h105v-105H180v105Zm165 165h105v-105H345v105Zm0-165h105v-105H345v105Zm0-165h105v-105H345v105Zm165 330h105v-105H510v105Zm0-165h105v-105H510v105Zm0-165h105v-105H510v105Zm165 495h105v-105H675v105Zm0-165h105v-105H675v105Z", "list": "M290-620v-60h550v60H290Zm0 170v-60h550v60H290Zm0 170v-60h550v60H290ZM150-620q-12 0-21-9t-9-21.5q0-12.5 9-21t21.5-8.5q12.5 0 21 8.62 8.5 8.63 8.5 21.38 0 12-8.62 21-8.63 9-21.38 9Zm0 170q-12 0-21-9t-9-21.5q0-12.5 9-21t21.5-8.5q12.5 0 21 8.62 8.5 8.63 8.5 21.38 0 12-8.62 21-8.63 9-21.38 9Zm0 170q-12 0-21-9t-9-21.5q0-12.5 9-21t21.5-8.5q12.5 0 21 8.62 8.5 8.63 8.5 21.38 0 12-8.62 21-8.63 9-21.38 9Z", "short_text": "M160-390v-60h389v60H160Zm0-120v-60h640v60H160Z"});
/* ---------- Formulare im Google-Stil (wie der Termin-Editor von Google Kalender) ---------- */
const FLD_IC = [[/datum|fällig|bis wann|tag/i,'calendar_month'],[/uhrzeit|zeit/i,'schedule'],[/schüler|für wen|mit wem|mitglied|teilnehm/i,'group'],[/fach|fächer/i,'menu_book'],[/klasse/i,'school'],[/passwort/i,'key'],[/benutzername|login/i,'badge'],[/name/i,'person'],[/thema|titel|frage|begriff/i,'title'],[/datei|material|anhang|arbeitsbl/i,'attach_file'],[/note/i,'grade'],[/notiz|beschreib|inhalt|was haben|text|aufgabe|erklärung|lernthemen|beitrag/i,'notes'],[/farbe/i,'palette'],[/lerngruppe|gruppe/i,'groups'],[/schule/i,'apartment'],[/antwort/i,'list']];
function decorateForm(){ const pv = document.querySelector('#modal .pv'); if(!pv) return;
  pv.querySelectorAll('.pv-in > .fld, .pv-in > .two > .fld, .pv-in > label.fld').forEach(f=>{ if(f.querySelector(':scope > .fld-ic')) return; const lab = f.querySelector(':scope > span')?.textContent||''; const hit = FLD_IC.find(([re])=>re.test(lab)); const ic = document.createElement('span'); ic.className = 'fld-ic'; ic.innerHTML = hit && hit[1] in MS ? mi(hit[1]) : ''; if(!hit || !(hit[1] in MS)) ic.classList.add('empty'); f.prepend(ic); f.classList.add('g'); });
  const first = pv.querySelector('.pv-in input.inp[data-k], .pv-in textarea.inp[data-k]'); if(first && /title|thema|frage/.test(first.dataset.k||'') && !first.closest('.two')) first.closest('.fld')?.classList.add('g-title');
}
{ const _rm = renderM; renderM = function(){ _rm(); decorateForm(); }; for(const k in _rm) renderM[k] = _rm[k]; }


/* ---------- Dokumente und Klassen im Google-Aufbau ---------- */
A.docOwnSet = el => { S.ui.docOwn = el.dataset.v; render(); };
{ const _vdo = vDokumente; vDokumente = function(){ if(S.ui.doc && dItem(S.ui.doc)) return _vdo();
  const t = isTeacher(); const own = S.ui.docOwn||'alle';
  const docs = drive().filter(x=>x.kind==='doc' && !x.trashed && (isMine(x) || (x.shared||[]).includes(S.session?.id)));
  const nav = [['alle','Alle Dokumente','description', docs.length],['ich', t?'Von mir':'Eigene','person', docs.filter(isMine).length],['andere', t?'Mit mir geteilt':'Von meiner Lehrkraft','group', docs.filter(x=>!isMine(x)).length]];
  const recent = docs.slice().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).slice(0,6);
  const left = '<aside class="gc-l"><div class="gc-lh"><h1>Dokumente</h1></div>'+(t?'<div class="gcal-cr"><button class="gcal-new" data-a="docNew" data-t="leer">'+mi('add')+'<span>Neues Dokument</span></button></div>':'')+
    '<div class="gc-ls">'+nav.map(([k,n,i,c])=>'<button class="gc-i gdv-n'+(own===k?' on':'')+'" data-a="docOwnSet" data-v="'+k+'">'+mi(i)+'<span class="gc-t"><span class="gc-n"><b>'+n+'</b><small>'+c+'</small></span></span></button>').join('')+
    (recent.length?'<div class="gc-sec">Zuletzt geöffnet</div>'+recent.map(x=>'<button class="gc-i" data-a="docOpen" data-id="'+esc(x.id)+'">'+mif('description','c-doc')+'<span class="gc-t"><span class="gc-n"><b>'+esc(x.name)+'</b></span><span class="gc-p">'+fdate(x.updatedAt)+'</span></span></button>').join(''):'')+'</div></aside>';
  let html = _vdo();
  return '<div class="chat gc gdo">'+left+'<section class="gc-m"><div class="gx-b gdo-b">'+html+'</div></section></div>'; }; }
{ const _vs = vSchueler; vSchueler = function(){ const studs = students(); const q = (S.ui.clQ||'').toLowerCase();
  const byG = {}; studs.filter(s=>!q || (s.name+' '+(s.username||'')).toLowerCase().includes(q)).forEach(s=>{ const g = groups().find(g=>(g.memberIds||[]).includes(s.id)); (byG[g?g.id:'_'] ||= []).push(s); });
  const gOrder = groups().map(g=>g.id).filter(id=>byG[id]).concat(byG._?['_']:[]);
  const list = gOrder.map(gid=>{ const g = byId('groups',gid); return '<div class="gc-sec gcl-sec"><span>'+(g?esc(g.name):'Ohne Lerngruppe')+' · '+byG[gid].length+'</span>'+(g?'<button class="nx-ib" data-a="editGroup" data-id="'+esc(g.id)+'" aria-label="Lerngruppe bearbeiten" title="Lerngruppe bearbeiten">'+mi('edit','sm')+'</button>':'')+'</div>'+
    byG[gid].map(s=>'<button class="gc-i'+(S.ui.user===s.id?' on':'')+'" data-a="goUser" data-id="'+esc(s.id)+'">'+ava(s)+'<span class="gc-t"><span class="gc-n"><b>'+esc(s.name)+'</b></span><span class="gc-p">'+esc([s.klasse?'Klasse '+s.klasse:'', s.username?'@'+s.username:'kein Zugang'].filter(Boolean).join(' · '))+'</span></span>'+(hwStats(s.id).open?'<span class="gc-b">'+hwStats(s.id).open+'</span>':'')+'</button>').join(''); }).join('');
  const left = '<aside class="gc-l"><div class="gc-lh"><h1>Klassen</h1><button class="nx-ib" data-a="newGroup" aria-label="Lerngruppe anlegen" title="Lerngruppe anlegen">'+mi('group_add' in MS?'group_add':'groups')+'</button></div><div class="gcal-cr"><button class="gcal-new" data-a="newStud">'+mi('person_add' in MS?'person_add':'add')+'<span>Schüler anlegen</span></button></div>'+
    '<label class="gc-s">'+mi('search','sm')+'<input id="cl-q" placeholder="Schüler suchen" value="'+esc(S.ui.clQ||'')+'" autocomplete="off"></label><div class="gc-ls"><button class="gc-i'+(!S.ui.user?' on':'')+'" data-a="userBack"><span class="gc-sys">'+mi('group','sm')+'</span><span class="gc-t"><span class="gc-n"><b>Alle Benutzer</b></span><span class="gc-p">'+studs.length+' Schüler · '+groups().length+' Lerngruppen</span></span></button>'+list+'</div></aside>';
  return '<div class="chat gc gcl">'+left+'<section class="gc-m"><div class="gx-b gcl-b">'+_vs()+'</div></section></div>'; }; }
document.addEventListener('input', e => { if(e.target.id==='cl-q'){ S.ui.clQ = e.target.value; const pos = e.target.selectionStart; render(); const n = document.getElementById('cl-q'); if(n){ n.focus(); n.setSelectionRange(pos,pos); } } });


/* ---------- Kurse im Google-Aufbau, Titelbilder wie Google Classroom ---------- */
const COV_PAL = ['#1A73E8','#1E8E3E','#E37400','#D93025','#9334E6','#12A4C4','#C5221F','#F29900'];
function cCover(c, big){ const pool = Object.keys(window.NX_ILL||{}).filter(k=>/^p\d+$/.test(k)); let h = 0; for(const ch of String(c.id||c.title)) h = (h*31 + ch.charCodeAt(0))>>>0; const k = pool.length ? pool[h % pool.length] : '_';
  const fc = {Mathe:'#1A73E8', Deutsch:'#D93025', Englisch:'#9334E6', Biologie:'#1E8E3E'}[c.fach] || COV_PAL[h % COV_PAL.length];
  return '<div class="ncc-img ill-cov gcov'+(big?' big':'')+'" style="--cc:'+fc+'"><span class="gcov-s a"></span><span class="gcov-s b"></span>'+ill(k)+'</div>'; }
{ const _vk = vKurse; vKurse = function(){ if(S.ui.course) return _vk();
  const t = isTeacher(); if(!t) Object.assign(S.ui.cat,{fach:'Alle',klasse:'alle',typ:'alle'}); const cat = S.ui.cat; const all = myCourses(); const fs = FAECHER.filter(f=>all.some(c=>c.fach===f));
  const ks = [...new Set(all.map(c=>c.klasse).filter(k=>k&&k!=='alle'))].sort((a,b)=>a-b);
  const cnt = f => all.filter(c=>f==='Alle'||c.fach===f).length;
  const FI = {Alle:'school', Mathe:'calculate', Deutsch:'menu_book', Englisch:'language', Biologie:'eco'};
  const nav = ['Alle',...fs].map(f=>'<button class="gc-i gdv-n'+(cat.fach===f?' on':'')+'" data-a="catFach" data-f="'+esc(f)+'">'+mi(FI[f] in MS ? FI[f] : 'school')+'<span class="gc-t"><span class="gc-n"><b>'+(f==='Alle'?'Alle Fächer':esc(f))+'</b><small>'+cnt(f)+'</small></span></span></button>').join('');
  const chip = (k,v,l,cur) => '<button class="'+(cur===v?'on':'')+'" data-a="catPick" data-k="'+k+'" data-v="'+esc(v)+'">'+esc(l)+'</button>';
  const left = '<aside class="gc-l"><div class="gc-lh"><h1>Kurse</h1></div>'+(t?'<div class="gcal-cr"><button class="gcal-new" data-a="newCourse">'+mi('add')+'<span>Kurs erstellen</span></button></div>':'')+
    '<div class="gc-ls">'+nav+(ks.length?'<div class="gc-sec">Klasse</div><div class="gk-f">'+chip('klasse','alle','Alle',cat.klasse)+ks.map(k=>chip('klasse',k,'Klasse '+k,cat.klasse)).join('')+'</div>':'')+
    (!t?'<div class="gc-sec">Fortschritt</div><div class="gk-f">'+[['alle','Alle'],['offen','Nicht begonnen'],['laufend','Begonnen'],['fertig','Abgeschlossen']].map(([v,n])=>chip('typ',v,n,cat.typ)).join('')+'</div>':'')+'</div></aside>';
  let html = _vk().replace(/<aside class="nc-side">[\s\S]*?<\/aside>/, '');
  if(!t){ const p = prog(S.session.id); const mine = all; const pct = c => { const ls = c.lessons||[]; return ls.length ? Math.round(ls.filter(l=>(p.stars||{})[lessonKey(c,l)]).length/ls.length*100) : 0; };
    const next = mine.filter(c=>pct(c)<100).sort((a,b)=>pct(b)-pct(a));
    const leftS = '<aside class="gc-l"><div class="gc-lh"><h1>Kurse</h1></div><div class="gc-ls"><div class="gc-sec">Meine Kurse · '+mine.length+'</div>'+
      (mine.length ? mine.map(c=>'<button class="gc-i" data-a="openCourse" data-id="'+esc(c.id)+'">'+ring(pct(c), 34, 4)+'<span class="gc-t"><span class="gc-n"><b>'+esc(c.title)+'</b></span><span class="gc-p">'+esc(c.fach||'')+' · '+pct(c)+' % geschafft</span></span></button>').join('') : '<p class="ss-e">Deine Lehrkraft hat dir noch keine Kurse zugewiesen.</p>')+
      (next[0]?'<div class="gc-sec">Weitermachen</div><button class="gc-i kc-next" data-a="openCourse" data-id="'+esc(next[0].id)+'">'+sxSvg('kurse','gc-sx')+'<span class="gc-t"><span class="gc-n"><b>'+esc(next[0].title)+'</b></span><span class="gc-p">Als Nächstes dran</span></span></button>':'')+'</div></aside>';
    return '<div class="chat gc gku">'+leftS+'<section class="gc-m"><div class="gx-b gku-b">'+html+'</div></section></div>'; }
  return '<div class="chat gc gku">'+left+'<section class="gc-m"><div class="gx-b gku-b">'+html+'</div></section></div>'; }; }
A.catPick = el => { S.ui.cat[el.dataset.k] = el.dataset.v; render(); };


/* ---------- Startseite im Google-Aufbau, Apps wie das Google-App-Menü ---------- */
{ const _vst = vStart; vStart = function(){ const t = isTeacher();
  let html = _vst();
  const up = events().filter(e=>diffDays(e.date)>=0 && !e.done).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  const today0 = up.filter(e=>diffDays(e.date)===0), next = up.filter(e=>diffDays(e.date)>0).slice(0,6);
  const chats = chatList().filter(c=>c.unread).slice(0,4);
  const evIt = e => '<button class="gc-i" data-a="calEv" data-k="'+e.kind+'" data-id="'+esc(e.id||'')+'" data-l="'+esc(e.link||'')+'"><span class="gcal-dt"><small>'+parse(e.date).toLocaleDateString('de-DE',{weekday:'short'})+'</small><b>'+parse(e.date).getDate()+'</b></span><span class="gc-t"><span class="gc-n"><b>'+esc(evTitle(e))+'</b></span><span class="gc-p"><i class="cal-dot" style="background:'+EV_COL[e.kind]+'"></i>'+EV_T[e.kind]+' · '+evWhen(e)+'</span></span></button>';
  const left = '<aside class="gc-l"><div class="gc-lh"><h1>Start</h1></div><div class="gst-d">'+new Date().toLocaleDateString('de-DE',{weekday:'long', day:'numeric', month:'long'})+'</div><div class="gc-ls">'+
    '<div class="gc-sec">Heute</div>'+(today0.length?today0.map(evIt).join(''):'<p class="gc-hint">Heute steht nichts an.</p>')+
    '<div class="gc-sec">Demnächst</div>'+(next.length?next.map(evIt).join(''):'<p class="gc-hint">Keine weiteren Einträge.</p>')+
    (chats.length?'<div class="gc-sec">Ungelesene Nachrichten</div>'+chats.map(c=>'<button class="gc-i un" data-a="openChatGo" data-id="'+esc(c.id)+'">'+chatAva(c)+'<span class="gc-t"><span class="gc-n"><b>'+esc(c.name)+'</b></span><span class="gc-p">'+esc(c.lastMsg?preview(c.lastMsg):'')+'</span></span><span class="gc-b">'+c.unread+'</span></button>').join(''):'')+
    '</div></aside>';
  html = html.replace('<section class="st-panel">','<section class="st-panel gwaf">');
  return '<div class="chat gc gst">'+left+'<section class="gc-m"><div class="gx-b gst-b">'+html+'</div></section></div>'; }; }
A.openChatGo = el => { S.ui.chat = el.dataset.id; location.hash = 'nachrichten'; };


/* ---------- Anmeldung wie die Google-Anmeldung ---------- */
function loginView(){
  const pics = [['p0','#1A73E8'],['p4','#1E8E3E'],['p1','#F29900'],['p7','#D93025']].map(([k,c])=>'<div class="ill-cov gcov lg3-pic" style="--cc:'+c+'"><span class="gcov-s a"></span><span class="gcov-s b"></span>'+((window.NX_ILL||{})[k]||'')+'</div>').join('');
  return '<div class="lg2 lg3"><div class="lg3-card">'+
    '<section class="lg3-l"><div class="lg3-logo">'+logo(64)+'</div><div class="lg3-wm"><span class="wm">teach<b>IO</b></span></div><h1>Anmelden</h1><p>Weiter zu teachIO – Kurse, Unterricht, Hausaufgaben, Klausuren und Nachrichten an einem Ort.</p><div class="lg3-pics" aria-hidden="true">'+pics+'</div></section>'+
    '<form id="loginForm" class="lg3-r" autocomplete="on" novalidate>'+
      '<div class="of"><input id="lg-user" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder=" " required><label for="lg-user">Benutzername</label></div>'+
      '<div class="of"><input id="lg-pw" name="password" type="password" autocomplete="current-password" placeholder=" " required><label for="lg-pw">Passwort</label></div>'+
      '<label class="lg-show"><input type="checkbox" data-a="pwToggle"> Passwort anzeigen</label>'+
      '<div class="auth-err" id="auth-err" role="alert"></div>'+
      '<p class="lg-hint">Passwort vergessen? Deine Lehrkraft setzt es in der Benutzerverwaltung zurück.</p>'+
      '<div class="lg3-act"><button class="nx-btn filled lg2-btn" type="submit" id="lg-btn">Weiter</button></div>'+
    '</form></div><footer class="lg3-f"><span>Deutsch</span><span>Hilfe bei deiner Lehrkraft</span></footer></div>';
}


/* ---------- Profil und Einstellungen im Google-Konto-Aufbau ---------- */
function acctWrap(cur, inner){ const t = isTeacher(); const who = t ? {id:'teacher', name:set().teacherName||'Lehrkraft'} : me();
  const it = (h,i,l) => '<a class="gc-i gdv-n'+(cur===h?' on':'')+'" href="#'+h+'">'+mi(i)+'<span class="gc-t"><span class="gc-n"><b>'+l+'</b></span></span></a>';
  const left = '<aside class="gc-l"><div class="gc-lh"><h1>Konto</h1></div><div class="gac-who">'+ava(who)+'<span><b>'+esc(who.name)+'</b><small>'+(t?'Lehrkraft':'Schüler')+'</small></span></div><div class="gc-ls">'+
    it('profil','person','Profil')+it('einstellungen','settings','Einstellungen')+(t?it('schueler','group','Benutzer verwalten'):'')+
    '<div class="gc-sec">Konto</div><button class="gc-i gdv-n" data-a="logout">'+mi('logout')+'<span class="gc-t"><span class="gc-n"><b>Abmelden</b></span></span></button></div></aside>';
  return '<div class="chat gc gac">'+left+'<section class="gc-m"><div class="gx-b gac-b">'+inner+'</div></section></div>'; }
{ const _vp = vProfil; vProfil = function(){ return acctWrap('profil', _vp()); }; }
{ const _ve = vEinstellungen; vEinstellungen = function(){ return acctWrap('einstellungen', _ve()); }; }


/* Handy: nach Auswahl in Listen zur Detailansicht springen */
['kmSel','exSel','pgSel','goUser'].forEach(n=>{ const f = A[n]; if(!f) return; A[n] = (...a) => { const r = f(...a); if(innerWidth<900) setTimeout(()=>document.querySelector('.gc-m')?.scrollIntoView({behavior:'smooth', block:'start'}), 60); return r; }; });

/* ---------- Rechtsklick überall, passend zur Seite ---------- */
function ctxItems(el){ const t = isTeacher(); const it = []; const add = (icon, label, a, data={}, cls='') => it.push({icon, label, a, data, cls}); const sep = () => it.length && it[it.length-1].a!=='-' && it.push({a:'-'});
  const g = el.closest('[data-a]'); const a = g?.dataset.a, id = g?.dataset.id;
  // Unterricht
  if(a==='kmSel'){ const raw = id.slice(1); add('open_in_new','Öffnen','kmSel',{id});
    if(id[0]==='e'){ const e = byId('entries', raw); if(t){ add('edit','Stunde bearbeiten','editEntry',{id:raw}); add('content_copy','Als neue Stunde kopieren','ctxCopyEntry',{id:raw}); } (e?hwIdsOf(e):[]).forEach(h=>{ if(t) add('assignment','Hausaufgabe bearbeiten','editHw',{id:h}); else add(isDone(h,S.session.id)?'close':'check', isDone(h,S.session.id)?'Hausaufgabe als offen markieren':'Hausaufgabe erledigt','toggleHw',{id:h}); }); }
    else { const h = raw; if(t) add('assignment','Hausaufgabe bearbeiten','editHw',{id:h}); else { add(isDone(h,S.session.id)?'close':'check', isDone(h,S.session.id)?'Als offen markieren':'Als erledigt markieren','toggleHw',{id:h}); if(byId('homework',h)?.abgabe) add('upload_file','Abgeben','hwAbgabe',{id:h}); } }
    return it; }
  // Klausuren
  if(a==='exSel'){ const e = byId('exams', id); add('open_in_new','Öffnen','exSel',{id}); if(t){ add('edit','Bearbeiten','examOpen',{id}); add('chat','Nachricht an '+(byId('students',e?.studentId)?.name||'Schüler'),'newMsgTo',{id:e?.studentId}); sep(); add('delete','Löschen','ctxDel',{c:'exams', id, n:examName(e||{})},'bad'); } return it; }
  // Fortschritt / Klassen / Schüler
  if(a==='pgSel' || a==='goUser' || g?.closest?.('.tabulator-row') || el.closest('.tabulator-row')){ const sid = id || el.closest('.tabulator-row')?.querySelector('[data-uid]')?.dataset.uid; if(!sid || !t) return it; const s = byId('students', sid);
    add('person','Profil öffnen','goUser',{id:sid}); add('monitoring','Fortschritt ansehen','ctxProg',{id:sid}); sep();
    add('chat','Nachricht schreiben','newMsgTo',{id:sid}); add('assignment','Hausaufgabe zuweisen','newHwFor',{id:sid}); add('quiz','Klausur eintragen','newExam',{sid}); add('school','Kurs zuweisen','ctxCourseFor',{id:sid}); sep();
    add('edit','Bearbeiten / Passwort zurücksetzen','editStud',{id:sid}); return it; }
  // Kurse
  if(a==='openCourse'){ const c = byId('courses', id); add('play_arrow','Kurs öffnen','openCourse',{id}); if(t){ add('group','Zuweisen an …','ctxAssign',{id}); add('edit','Kurs bearbeiten','editCourse',{id}); } return it; }
  // Kalender-Einträge und Tage
  if(a==='calEv'){ add('open_in_new','Öffnen','calEv',{...g.dataset}); if(t && g.dataset.k==='exam') add('edit','Klausur bearbeiten','examOpen',{id}); if(t && g.dataset.k==='termin') add('edit','Termin bearbeiten','editTermin',{id}); return it; }
  const fe = el.closest('.fc-event'); if(fe && S.calApi){ const ev = S.calApi.getEvents().find(x=>x.el===fe || fe.contains(x.el) || x.el?.contains?.(fe)); const p = ev?.extendedProps; if(p){ add('open_in_new','Öffnen','calEv',{k:p.kind, id:p.id||'', l:p.link||''}); if(t && p.kind==='exam') add('edit','Klausur bearbeiten','examOpen',{id:p.id}); if(t && p.kind==='termin') add('edit','Termin bearbeiten','editTermin',{id:p.id}); } return it; }
  const fd = el.closest('.fc-daygrid-day,.fc-timegrid-col'); if(fd && t){ const d = fd.dataset.date; add('event','Termin am '+fmt(d),'ctxTerminAt',{d}); add('quiz','Klausur am '+fmt(d),'ctxExamAt',{d}); add('assignment','Hausaufgabe fällig am '+fmt(d),'ctxHwAt',{d}); return it; }
  // Chat
  if(a==='openChat' || a==='openChatGo'){ add('chat','Öffnen','openChatGo',{id}); return it; }
  const gm = el.closest('.gm'); if(gm){ const txt = gm.querySelector('.gm-t')?.innerText; const del = gm.querySelector('[data-a=delMsg]'); if(txt) add('content_copy','Text kopieren','ctxCopy',{t:txt}); if(del) add('delete','Löschen','delMsg',{id:del.dataset.id},'bad'); return it; }
  // Dokumente
  if(a==='docOpen'){ add('open_in_new','Öffnen','docOpen',{id}); add('tab','In neuem Tab öffnen','ctxTab',{h:'#dokumente'}); return it; }
  // Hausaufgabe in der Detailansicht
  const hw = el.closest('.gk-hw'); if(hw){ const hid = hw.querySelector('[data-a=editHw],[data-a=hwCheck],[data-a=hwAbgabe]')?.dataset.id; if(hid){ if(t) add('edit','Hausaufgabe bearbeiten','editHw',{id:hid}); else { add(isDone(hid,S.session.id)?'close':'check', isDone(hid,S.session.id)?'Als offen markieren':'Als erledigt markieren','toggleHw',{id:hid}); add('help','Frage stellen','hwNote',{id:hid}); } } return it; }
  // Apps
  const ap = el.closest('.st-app,.rl-i'); if(ap){ const h = ap.getAttribute('href'); add('open_in_new','Öffnen','ctxGo',{h}); add('tab','In neuem Tab öffnen','ctxTab',{h}); return it; }
  // freie Fläche: Neu-Aktionen der Seite
  if(t && el.closest('.gc-m,.sf')){ const r = S.route;
    if(r==='kursmappe') add('add','Stunde eintragen','newEntry'); if(r==='klausuren') add('add','Klausur eintragen','newExam'); if(r==='kalender') add('add','Termin eintragen','newTermin'); if(r==='kurse') add('add','Kurs erstellen','newCourse'); if(r==='schueler') add('person_add' in MS?'person_add':'add','Schüler anlegen','newStud'); if(r==='nachrichten') add('add','Neuer Chat','newChat'); if(r==='dokumente') add('add','Neues Dokument','docNew',{t:'leer'}); }
  return it; }
A.ctxProg = el => { S.ui.pgS = el.dataset.id; location.hash = 'fortschritt'; };
A.ctxDel = el => { const {c, id, n} = el.dataset; openM('confirm', {title:'Löschen?', text:'„'+n+'“ wird gelöscht.', yes:'Löschen', onYes: async () => { if(await del(c, id)){ toast('Gelöscht'); if(S.ui.exSel===id) S.ui.exSel = null; } }}); };
A.ctxCopyEntry = el => { const e = byId('entries', el.dataset.id); if(!e) return; A.newEntry({dataset:{}}); Object.assign(S.m.d, {faecher:[...(e.faecher||[])], studentIds:[...(e.studentIds||[])], thema:e.thema, inhalt:e.inhalt||'', files:[...(e.files||[])]}); rerenderM(); };
A.ctxTerminAt = el => openM('termin', {date:el.dataset.d, time:'', studentIds:preIds(), note:'', weekly:false});
A.ctxExamAt = el => { A.newExam({dataset:{}}); S.m.d.date = el.dataset.d; rerenderM(); };
A.ctxHwAt = el => { A.newHw({dataset:{}}); S.m.d.due = el.dataset.d; rerenderM(); };
A.ctxAssign = el => { const c = byId('courses', el.dataset.id); if(!c) return; openM('cassign', {id:c.id, title:c.title, studentIds:[...(c.studentIds||[])]}); };
A.ctxCourseFor = el => { const sid = el.dataset.id; openM('cfor', {sid, q:'', sel:myCourses().filter(c=>(c.studentIds||[]).includes(sid)).map(c=>c.id)}); };
M.cassign = d => ({ title:'Kurs zuweisen: '+esc(d.title), body: fld('Für wen?', studPick('studentIds', d.studentIds), 'Klasse oder Namen eintippen. Leer = für alle passenden Klassen sichtbar.'), foot:'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="cassignSave">Zuweisen</button>' });
A.cassignSave = async () => { const d = S.m.d; const c = byId('courses', d.id); if(!c) return; if(await save('courses', c.id, {...strip(c), studentIds:d.studentIds})){ closeM(); toast(d.studentIds.length?'Zugewiesen an '+d.studentIds.length+' Schüler':'Für alle passenden Klassen freigegeben'); const neu = d.studentIds.filter(x=>!(c.studentIds||[]).includes(x)); if(neu.length) notifyMany(neu, 'Neuer Kurs für dich: '+c.title, 'kurse'); } };
M.cfor = d => { const s = byId('students', d.sid); const cs = myCourses().sort((a,b)=>String(a.fach).localeCompare(String(b.fach),'de')||String(a.title).localeCompare(String(b.title),'de')); return { title:'Kurse für '+esc(s?.name||''), body:'<div class="cf-l">'+cs.map(c=>'<label class="cf-i"><input type="checkbox" data-a="cforT" data-id="'+esc(c.id)+'"'+(d.sel.includes(c.id)?' checked':'')+'><span><b>'+esc(c.title)+'</b><small>'+esc(c.fach||'')+(c.klasse&&c.klasse!=='alle'?' · Klasse '+esc(c.klasse):'')+(c.draft?' · Entwurf':'')+'</small></span></label>').join('')+'</div>', foot:'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="cforSave">Speichern</button>' }; };
document.addEventListener('change', e => { if(e.target.dataset?.a==='cforT' && S.m?.type==='cfor'){ const id = e.target.dataset.id; S.m.d.sel = e.target.checked ? [...new Set([...S.m.d.sel, id])] : S.m.d.sel.filter(x=>x!==id); } });
A.cforSave = async () => { const d = S.m.d; let n = 0; for(const c of myCourses()){ const has = (c.studentIds||[]).includes(d.sid), want = d.sel.includes(c.id); if(has===want) continue; const ids = want ? [...(c.studentIds||[]), d.sid] : (c.studentIds||[]).filter(x=>x!==d.sid); if(await save('courses', c.id, {...strip(c), studentIds:ids})) n++; } closeM(); toast(n?'Kurse aktualisiert':'Keine Änderung'); };
/* Menü mit Trennlinien darstellen */
{ const _ci = ctxItems; ctxItems = function(el){ const r = _ci(el); while(r.length && r[r.length-1].a==='-') r.pop(); return r; }; }
document.addEventListener('contextmenu', () => { setTimeout(()=>{ const m = document.getElementById('nx-cm'); if(!m) return; }, 0); });


/* ---------- App-Symbole im Stil der Google-Apps: flach, Google-Farben, klare Formen ---------- */
const GB='#4285F4', GR='#EA4335', GY='#FBBC04', GG='#34A853', GBD='#1967D2', GGD='#188038', GYD='#F29900';
const GS = {
  start:'<path d="M24 6 6 20v21a2 2 0 0 0 2 2h14V30h4v13h14a2 2 0 0 0 2-2V20z" fill="'+GB+'"/><path d="M24 6v24h-2v13H8a2 2 0 0 1-2-2V20z" fill="'+GB+'"/><path d="M24 6l18 14v21a2 2 0 0 1-2 2H26V30h-2z" fill="'+GG+'"/><path d="M24 4 3 20.4l2.6 3.2L24 9.4z" fill="'+GR+'"/><path d="M24 4l21 16.4-2.6 3.2L24 9.4z" fill="'+GY+'"/>',
  kurse:'<path d="M24 8 2 19l22 11z" fill="'+GB+'"/><path d="M24 8l22 11-22 11z" fill="'+GG+'"/><path d="M11 25.5V34c0 4 5.8 8 13 8s13-4 13-8v-8.5L24 32z" fill="'+GR+'"/><path d="M40 21v12" stroke="'+GY+'" stroke-width="3" stroke-linecap="round"/><circle cx="40" cy="35.5" r="3.2" fill="'+GY+'"/>',
  kursmappe:'<path d="M4 10.5c7-2.6 13.5-2 20 1.8v31c-6.5-3.8-13-4.4-20-1.8z" fill="'+GB+'"/><path d="M44 10.5c-7-2.6-13.5-2-20 1.8v31c6.5-3.8 13-4.4 20-1.8z" fill="'+GG+'"/><path d="M22.5 12.3h3v31h-3z" fill="'+GY+'"/><path d="M31 9.6h6.5v14.6L34.25 21.6 31 24.2z" fill="'+GR+'"/>',
  klausuren:'<rect x="8" y="7" width="32" height="38" rx="4" fill="'+GB+'"/><path d="M40 33v8a4 4 0 0 1-4 4h-8z" fill="'+GBD+'"/><rect x="16" y="3.5" width="16" height="8" rx="2.5" fill="'+GY+'"/><path d="m15.5 25.5 6 6L33 20" fill="none" stroke="#fff" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>',
  fortschritt:'<rect x="5" y="26" width="9" height="15" rx="2" fill="'+GY+'"/><rect x="19.5" y="17" width="9" height="24" rx="2" fill="'+GR+'"/><rect x="34" y="7" width="9" height="34" rx="2" fill="'+GB+'"/><rect x="3" y="40" width="42" height="4" rx="2" fill="'+GG+'"/>',
  kalender:'<rect x="5" y="8" width="38" height="36" rx="5" fill="'+GB+'"/><path d="M10 8h28a5 5 0 0 1 5 5v5H5v-5a5 5 0 0 1 5-5z" fill="'+GBD+'"/><rect x="13" y="4" width="4.4" height="9" rx="2.2" fill="'+GY+'"/><rect x="30.6" y="4" width="4.4" height="9" rx="2.2" fill="'+GY+'"/><rect x="11" y="24" width="7.5" height="6.5" rx="1.6" fill="#fff"/><rect x="20.25" y="24" width="7.5" height="6.5" rx="1.6" fill="#fff"/><rect x="29.5" y="24" width="7.5" height="6.5" rx="1.6" fill="'+GR+'"/><rect x="11" y="33" width="7.5" height="6.5" rx="1.6" fill="#fff"/><rect x="20.25" y="33" width="7.5" height="6.5" rx="1.6" fill="'+GG+'"/>',
  nachrichten:'<path d="M42 16H22a4 4 0 0 0-4 4v12a4 4 0 0 0 4 4h11l7 6v-6h2a4 4 0 0 0 4-4V20a4 4 0 0 0-4-4z" fill="'+GG+'"/><path d="M6 6h24a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H15l-7 6v-6H6a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z" fill="'+GB+'"/><circle cx="11" cy="17" r="2.6" fill="#fff"/><circle cx="18" cy="17" r="2.6" fill="#fff"/><circle cx="25" cy="17" r="2.6" fill="'+GY+'"/>',
  dateien:'<path d="M4 12a3 3 0 0 1 3-3h12l4 5h18a3 3 0 0 1 3 3v24a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill="'+GYD+'"/><path d="M4 19a3 3 0 0 1 3-3h34a3 3 0 0 1 3 3v22a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill="'+GY+'"/><rect x="10" y="24" width="12" height="3.2" rx="1.6" fill="'+GB+'"/>',
  dokumente:'<path d="M11 3h18l11 11v29a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="'+GB+'"/><path d="M29 3v9a2 2 0 0 0 2 2h9z" fill="'+GBD+'"/><rect x="15" y="22" width="18" height="2.8" rx="1.4" fill="#fff"/><rect x="15" y="28" width="18" height="2.8" rx="1.4" fill="#fff"/><rect x="15" y="34" width="11" height="2.8" rx="1.4" fill="#fff"/>',
  schueler:'<circle cx="34" cy="16" r="6" fill="'+GG+'"/><path d="M27.5 27.6c1.9-.6 4-.9 6.5-.9 6.6 0 11 4.4 11 11v1.3H33c0-4.9-2-8.9-5.5-11.4z" fill="'+GG+'"/><circle cx="17" cy="14" r="7.5" fill="'+GB+'"/><path d="M3 40c0-8 6.3-13 14-13s14 5 14 13z" fill="'+GB+'"/><circle cx="25" cy="6.5" r="2.5" fill="'+GY+'"/><circle cx="8" cy="5" r="2" fill="'+GR+'"/>',
  einstellungen:'<path d="M24 4l4 5 6-1 1 6 5 4-3 6 3 6-5 4-1 6-6-1-4 5-4-5-6 1-1-6-5-4 3-6-3-6 5-4 1-6 6 1z" fill="#5F6368"/><circle cx="24" cy="24" r="7" fill="#fff"/>'
};
GS.aufgaben = GS.klausuren;
function appIcon(k){ return '<svg class="ai app-ic ms365 gg" viewBox="0 0 48 48" aria-hidden="true">'+(GS[k]||GS.start)+'</svg>'; }


/* ---------- App-Symbole: schlicht und professionell (Material Symbols, je eine Google-Farbe) ---------- */
const GM = {start:['home','#1A73E8'], kurse:['school','#1A73E8'], kursmappe:['menu_book','#F29900'], klausuren:['quiz','#D93025'], fortschritt:['monitoring','#1E8E3E'], kalender:['calendar_month','#1967D2'], nachrichten:['chat','#188038'], dateien:['folder','#F9AB00'], dokumente:['description','#4285F4'], schueler:['group','#5F6368'], aufgaben:['task_alt','#1E8E3E'], einstellungen:['settings','#5F6368']};
function appIcon(k){ const [g,c] = GM[k] || GM.start; return '<svg class="ai app-ic ms365 gmi" viewBox="0 0 48 48" aria-hidden="true"><svg x="2" y="2" width="44" height="44" viewBox="0 -960 960 960"><path fill="'+c+'" d="'+(MSR[g]||'')+'"/></svg></svg>'; }


/* ---------- Anmeldung: dunkel, leuchtende Farbflächen, Vorschau der echten Funktionen ---------- */
function loginView(){
  const card = (cls, head, body) => '<div class="lgx-c '+cls+'"><div class="lgx-ch">'+head+'</div>'+body+'</div>';
  const chart = '<svg viewBox="0 0 220 70" class="lgx-ln" aria-hidden="true"><defs><linearGradient id="lgxg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8AB4F8" stop-opacity=".45"/><stop offset="1" stop-color="#8AB4F8" stop-opacity="0"/></linearGradient></defs><path d="M0 52 C30 48 40 30 70 34 S110 50 140 28 S190 10 220 14 L220 70 L0 70Z" fill="url(#lgxg)"/><path d="M0 52 C30 48 40 30 70 34 S110 50 140 28 S190 10 220 14" fill="none" stroke="#8AB4F8" stroke-width="3" stroke-linecap="round"/></svg>';
  return '<div class="lg2 lgx"><section class="lgx-l"><div class="lgx-bg" aria-hidden="true"><i class="b1"></i><i class="b2"></i><i class="b3"></i><i class="b4"></i></div><div class="lgx-grid" aria-hidden="true"></div>'+
    '<div class="lgx-top">'+logo(52)+'<span class="wm">teach<b>IO</b></span></div>'+
    '<div class="lgx-hero"><h1>Unterricht,<br>der <span>mitdenkt.</span></h1><p>Kurse, Hausaufgaben, Klausuren, Kalender und Nachrichten – an einem Ort, für Lehrkräfte und Schüler.</p></div>'+
    '<div class="lgx-cards" aria-hidden="true">'+
      card('c1', mi('monitoring','sm')+'<span>Notenverlauf</span><b>1,8</b>', chart+'<div class="lgx-tr">'+mi('trending_up' in MS?'trending_up':'monitoring','sm')+'besser als im Vormonat</div>')+
      card('c2', mi('calendar_month','sm')+'<span>Heute</span>', '<div class="lgx-ev"><i style="background:#4285F4"></i><span><b>Mathe – Brüche</b><small>16:00 · Raum 2</small></span></div><div class="lgx-ev"><i style="background:#EA4335"></i><span><b>Deutsch-Klausur</b><small>Freitag</small></span></div>')+
      card('c3', mi('assignment','sm')+'<span>Hausaufgaben</span>', '<div class="lgx-hw"><span class="lgx-ring" style="--p:78"></span><span><b>7 von 9</b><small>erledigt</small></span></div>')+
      card('c4', mi('chat','sm')+'<span>Nachricht</span>', '<p class="lgx-msg">„Danke, Aufgabe 3 habe ich jetzt verstanden.“</p>')+
    '</div></section>'+
    '<form id="loginForm" class="lgx-r" autocomplete="on" novalidate><div class="lgx-fh"><div class="lgx-ml">'+logo(40)+'</div><h2>Anmelden</h2><p>Mit dem Zugang deiner Lehrkraft</p></div>'+
      '<div class="of"><input id="lg-user" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder=" " required><label for="lg-user">Benutzername</label></div>'+
      '<div class="of"><input id="lg-pw" name="password" type="password" autocomplete="current-password" placeholder=" " required><label for="lg-pw">Passwort</label></div>'+
      '<label class="lg-show"><input type="checkbox" data-a="pwToggle"> Passwort anzeigen</label>'+
      '<div class="auth-err" id="auth-err" role="alert"></div>'+
      '<button class="nx-btn filled lg2-btn" type="submit" id="lg-btn">Anmelden</button>'+
      '<p class="lg-hint">Passwort vergessen? Deine Lehrkraft setzt es in der Benutzerverwaltung zurück.</p></form></div>';
}


/* ---------- Anmeldung hell und groß wie Google: Menschen, Diagramme, Ablauf ---------- */
function loginView(){
  const I = window.NX_ILL||{};
  const chart = '<svg viewBox="0 0 200 64" class="lgg-ln" aria-hidden="true"><defs><linearGradient id="lggg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4285F4" stop-opacity=".25"/><stop offset="1" stop-color="#4285F4" stop-opacity="0"/></linearGradient></defs><path d="M0 50 C25 46 38 28 64 32 S100 48 128 26 S172 8 200 12 L200 64 L0 64Z" fill="url(#lggg)"/><path d="M0 50 C25 46 38 28 64 32 S100 48 128 26 S172 8 200 12" fill="none" stroke="#1A73E8" stroke-width="2.6" stroke-linecap="round"/><circle cx="200" cy="12" r="4" fill="#1A73E8"/></svg>';
  const bars = '<div class="lgg-bars">'+[[38,'#FBBC04'],[56,'#EA4335'],[44,'#34A853'],[72,'#4285F4'],[60,'#4285F4']].map(([h,c])=>'<i style="height:'+h+'%;background:'+c+'"></i>').join('')+'</div>';
  const flow = '<svg viewBox="0 0 220 120" class="lgg-flow" aria-hidden="true"><g font-family="Google Sans Flex,Arial" font-size="10" font-weight="500" text-anchor="middle">'+
    '<rect x="70" y="2" width="80" height="22" rx="11" fill="#E8F0FE"/><text x="110" y="17" fill="#1967D2">Aufgabe lesen</text>'+
    '<path d="M110 24v12" stroke="#9AA0A6" stroke-width="1.5" marker-end="url(#ar)"/>'+
    '<path d="M110 40 136 54 110 68 84 54Z" fill="#FEF7E0" stroke="#F9AB00"/><text x="110" y="57" fill="#B06000">Klar?</text>'+
    '<path d="M136 54h30v14" stroke="#9AA0A6" stroke-width="1.5" fill="none"/><path d="M84 54H54v14" stroke="#9AA0A6" stroke-width="1.5" fill="none"/>'+
    '<rect x="14" y="70" width="80" height="22" rx="6" fill="#FCE8E6"/><text x="54" y="85" fill="#C5221F">Frage stellen</text>'+
    '<rect x="126" y="70" width="80" height="22" rx="6" fill="#E6F4EA"/><text x="166" y="85" fill="#137333">Lösen</text>'+
    '<path d="M166 92v10H110v4" stroke="#9AA0A6" stroke-width="1.5" fill="none"/><path d="M54 92v10h56" stroke="#9AA0A6" stroke-width="1.5" fill="none"/>'+
    '<rect x="78" y="104" width="64" height="16" rx="8" fill="#1A73E8"/><text x="110" y="115.5" fill="#fff">Abgeben</text></g></svg>';
  return '<div class="lg2 lgg"><section class="lgg-l"><div class="lgg-top">'+logo(48)+'<span class="wm">teach<b>IO</b></span></div>'+
    '<div class="lgg-hero"><h1>Gemeinsam lernen.<br><span>Einfach organisiert.</span></h1><p>Kurse, Unterricht, Hausaufgaben, Klausuren und Nachrichten – für Lehrkräfte und Schüler an einem Ort.</p></div>'+
    '<div class="lgg-stage" aria-hidden="true"><span class="lgg-dot d1"></span><span class="lgg-dot d2"></span><span class="lgg-dot d3"></span><span class="lgg-dot d4"></span>'+
      '<div class="lgg-ill main">'+(I.p3||'')+'</div><div class="lgg-ill side">'+(I.p14||'')+'</div>'+
      '<div class="lgg-card k1"><div class="lgg-ch">'+mi('monitoring','sm')+'Notenverlauf<b>1,8</b></div>'+chart+'</div>'+
      '<div class="lgg-card k2"><div class="lgg-ch">'+mi('account_tree' in MS?'account_tree':'list','sm')+'Lösungsweg</div>'+flow+'</div>'+
      '<div class="lgg-card k3"><div class="lgg-ch">'+mi('bar_chart' in MS?'bar_chart':'monitoring','sm')+'Lernzeit pro Woche</div>'+bars+'</div>'+
      '<div class="lgg-card k4"><div class="lgg-ev"><i style="background:#4285F4"></i><span><b>Mathe – Brüche</b><small>Heute, 16:00</small></span></div><div class="lgg-ev"><i style="background:#34A853"></i><span><b>Hausaufgabe erledigt</b><small>7 von 9</small></span></div></div>'+
    '</div></section>'+
    '<form id="loginForm" class="lgg-r" autocomplete="on" novalidate><div class="lgg-fh">'+logo(44)+'<h2>Anmelden</h2><p>Weiter zu teachIO</p></div>'+
      '<div class="of"><input id="lg-user" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder=" " required><label for="lg-user">Benutzername</label></div>'+
      '<div class="of"><input id="lg-pw" name="password" type="password" autocomplete="current-password" placeholder=" " required><label for="lg-pw">Passwort</label></div>'+
      '<label class="lg-show"><input type="checkbox" data-a="pwToggle"> Passwort anzeigen</label>'+
      '<div class="auth-err" id="auth-err" role="alert"></div>'+
      '<p class="lg-hint">Passwort vergessen? Deine Lehrkraft setzt es in der Benutzerverwaltung zurück.</p>'+
      '<div class="lgg-act"><button class="nx-btn filled lg2-btn" type="submit" id="lg-btn">Weiter</button></div></form></div>';
}


/* ---------- Konto im Stil der Apple-Systemeinstellungen ---------- */
const ACCT = () => { const t = isTeacher(); return [
  [['profil','Persönliche Daten','person','#0A84FF'],['sicherheit','Anmeldung & Sicherheit','lock' in MS?'lock':'key','#8E8E93']],
  [['darstellung','Darstellung','palette' in MS?'palette':'settings','#5E5CE6'],['bedienung','Bedienungshilfen','visibility' in MS?'visibility':'person','#0A84FF'],['mitteilungen','Mitteilungen','notifications','#FF3B30']],
  t?[['benutzer','Benutzer verwalten','group','#34C759'],['daten','Daten & Datenschutz','shield' in MS?'shield':'lock','#8E8E93']]:[['lernstand','Mein Lernstand','monitoring','#34C759'],['daten','Daten & Datenschutz','shield' in MS?'shield':'lock','#8E8E93']] ]; };
const AIC_MAP = {person:'profil', key:'sicherheit', lock:'sicherheit', palette:'darstellung', settings:'darstellung', visibility:'bedienung', notifications:'mitteilungen', group:'schueler', monitoring:'fortschritt', shield:'daten', download:'daten', assignment:'aufgaben', quiz:'klausuren', chat:'nachrichten', folder:'dateien', description:'dokumente'};
const aIc = (i,c) => '<span class="ac-ic sx-t">'+sxSvg(AIC_MAP[i]||'start')+'</span>';
A.acSel = el => { const k = el.dataset.k; if(k==='benutzer'){ location.hash = 'schueler'; return; } S.ui.acct = k; if(S.route!=='profil') location.hash = 'profil'; else render(); };
function acRow(label, val, opts={}){ return '<'+(opts.a?'button data-a="'+opts.a+'"'+(opts.k?' data-k="'+opts.k+'"':''):'div')+' class="ac-r'+(opts.a?' tap':'')+'">'+(opts.ic?aIc(opts.ic[0],opts.ic[1]):'')+'<span class="ac-l">'+label+(opts.sub?'<small>'+opts.sub+'</small>':'')+'</span><span class="ac-v">'+(val||'')+'</span>'+(opts.a&&!opts.noChev?mi('chevron_right','sm ac-ch'):'')+(opts.ctl||'')+'</'+(opts.a?'button':'div')+'>'; }
const acGroup = (rows, head, foot) => (head?'<div class="ac-gh">'+head+'</div>':'')+'<div class="ac-g">'+rows.join('')+'</div>'+(foot?'<div class="ac-gf">'+foot+'</div>':'');
const acSw = (k) => '<label class="ios-sw"><input type="checkbox" role="switch" data-a="stSw" data-k="'+k+'"'+(pref(k)!=='0'?' checked':'')+'><i></i></label>';
function acctSection(k){ const t = isTeacher(); const who = t ? {id:'teacher', name:set().teacherName||'Lehrkraft'} : me();
  if(k==='profil'){ const grp = t ? [] : groups().filter(g=>(g.memberIds||[]).includes(who.id));
    return '<div class="ac-hero"><span class="ac-av">'+ava(who)+'</span><h2>'+esc(who.name)+'</h2><p>'+(t?'Lehrkraft · Administrator':'Schüler'+(who.klasse?' · Klasse '+esc(who.klasse):''))+'</p></div>'+
      acGroup([acRow('Name', esc(who.name), t?{a:'pfEditName'}:{}), acRow('Benutzername', t?'Lehrkraft-Zugang':esc(who.username||'–')), acRow('Rolle', t?'Lehrkraft':'Schüler')].concat(t?[]:[acRow('Klasse', esc(who.klasse||'–')), acRow('Schule', esc(who.schule||'–')), acRow('Lerngruppe', grp.length?grp.map(g=>esc(g.name)).join(', '):'–')]), 'Persönliche Daten', t?'':'Änderungen an deinen Daten nimmt deine Lehrkraft vor.'); }
  if(k==='sicherheit') return acGroup([acRow('Passwort ändern','', {a:'pfPw', ic:['key' in MS?'key':'lock','#8E8E93']}), acRow('Anmeldeverfahren','Benutzername + Passwort', {ic:['person','#0A84FF']})], 'Anmeldung', 'Wähle ein Passwort mit mindestens 8 Zeichen. Gib es nie weiter.')+acGroup([acRow('<span class="ac-bad">Abmelden</span>','', {a:'logout', noChev:true})]);
  if(k==='darstellung'){ const th = pref('theme')||'system'; const tile = (v,l) => '<label class="ac-th'+(th===v?' on':'')+'"><input type="radio" name="theme" data-a="stSet" data-k="theme" value="'+v+'"'+(th===v?' checked':'')+'><span class="ac-pv '+v+'"><i></i><b></b><b></b></span><span>'+l+'</span></label>';
    return acGroup(['<div class="ac-thr">'+tile('light','Hell')+tile('dark','Dunkel')+tile('system','Automatisch')+'</div>'], 'Erscheinungsbild', '„Automatisch“ folgt dem hellen oder dunklen Modus deines Geräts.'); }
  if(k==='bedienung'){ const fs = pref('fsize')||'normal'; const seg = '<div class="ios-seg">'+[['klein','Klein'],['normal','Mittel'],['gross','Groß'],['sehrgross','Sehr groß']].map(([v,l])=>'<label class="'+(fs===v?'on':'')+'"><input type="radio" name="fsize" data-a="stSet" data-k="fsize" value="'+v+'"'+(fs===v?' checked':'')+'>'+l+'</label>').join('')+'</div>';
    return acGroup([acRow('Schriftgröße', seg)], 'Text')+acGroup([acRow('Bewegung reduzieren','', {ctl:'<label class="ios-sw"><input type="checkbox" role="switch" data-a="acMotion"'+(pref('motion')==='reduce'?' checked':'')+'><i></i></label>'})], 'Bewegung', 'Weniger Animationen und Übergänge.'); }
  if(k==='mitteilungen') return acGroup([acRow('Hausaufgaben','', {sub:'Neue Aufgaben und Erinnerungen', ic:['assignment','#FF9500'], ctl:acSw('n-hw')}), acRow('Klausuren','', {sub:'Erinnerungen in der Woche davor', ic:['quiz','#FF3B30'], ctl:acSw('n-exam')}), acRow('Nachrichten','', {sub:'Neue Chat-Nachrichten', ic:['chat','#34C759'], ctl:acSw('n-msg')}), acRow('Dateien','', {sub:'Neu freigegebene Dateien', ic:['folder','#0A84FF'], ctl:acSw('n-file')})], 'In der Glocke anzeigen');
  if(k==='lernstand' && !t){ const hs = hwStats(who.id), p = prog(who.id); return acGroup([acRow('Hausaufgaben', hs.done+' von '+hs.total+' erledigt', {a:'ctxGo', k:''}), acRow('Punkte', String(p.xp||0)+' · Level '+level(p.xp).lv), acRow('Lernserie', streak(p)+' Tage'), acRow('Hausaufgaben-Striche', String(striche(who.id).length))], 'Überblick')+acGroup([acRow('Fortschritt öffnen','', {a:'acGoProg'})]); }
  if(k==='daten') return acGroup([acRow('Meine Daten herunterladen','', {a:'pfExport', sub:'Alles, was über dich gespeichert ist, als Datei', ic:['download','#0A84FF']})], 'Deine Daten', 'Gespeichert in einem Rechenzentrum in Frankfurt am Main (EU). Keine Werbung, kein Tracking.');
  return '';
}
A.acMotion = () => {}; A.acGoProg = () => { location.hash = 'fortschritt'; };
document.addEventListener('change', e => { if(e.target.dataset?.a==='acMotion'){ pref('motion', e.target.checked?'reduce':'system'); applyPrefs(); toast('Gespeichert'); } });
function vKonto(defSec){ const t = isTeacher(); const who = t ? {id:'teacher', name:set().teacherName||'Lehrkraft'} : me();
  const sec = S.ui.acct || defSec; const all = ACCT().flat(); const cur = all.find(x=>x[0]===sec) || all[0];
  const left = '<aside class="gc-l ac-side"><div class="gc-lh"><h1>Konto</h1></div><button class="ac-me'+(cur[0]==='profil'?' on':'')+'" data-a="acSel" data-k="profil">'+ava(who)+'<span><b>'+esc(who.name)+'</b><small>teachIO-Konto · '+(t?'Lehrkraft':'Schüler')+'</small></span></button>'+
    ACCT().map(g=>'<div class="ac-sg">'+g.map(([k,l,i,c])=>'<button class="ac-si'+(cur[0]===k?' on':'')+'" data-a="acSel" data-k="'+k+'">'+'<span class="ac-ic sx-t">'+sxSvg(k)+'</span>'+'<span>'+l+'</span></button>').join('')+'</div>').join('')+'</aside>';
  return '<div class="chat gc gac ac">'+left+'<section class="gc-m"><div class="gx-b ac-b"><div class="ac-in"><h1 class="ac-t">'+cur[1]+'</h1>'+acctSection(cur[0])+'</div></div></section></div>'; }
vProfil = () => vKonto('profil');
vEinstellungen = () => vKonto('darstellung');

window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if(h==='einstellungen') S.ui.acct = null; }, true);
/* ---------- nx50: SaaS-Icons (eigene geometrische Zeichen) ---------- */
const SXC = {co:'#D9645A',am:'#DDA23A',te:'#2E8D88',bl:'#4A5BC4',vi:'#7454C9',pk:'#C24A62',gr:'#3F9468',sk:'#3B8CC9'};
const SX = (() => { const c = SXC, I = 'class="sx-ink"', MB = 'class="sx-mb"';
  const r = {
  start:'<rect x="8" y="8" width="22" height="22" rx="7" '+I+'/><rect x="34" y="8" width="22" height="22" rx="11" fill="'+c.co+'"/><rect x="8" y="34" width="22" height="22" rx="11" fill="'+c.am+'"/><path d="M34 41a7 7 0 0 1 7-7h15v15a7 7 0 0 1-7 7H34z" fill="'+c.bl+'"/>',
  kurse:'<path d="M32 6 58 19 32 32 6 19z" fill="'+c.bl+'"/><path d="M6 31l26 13 26-13" fill="none" stroke="'+c.te+'" stroke-width="8" stroke-linejoin="round" stroke-linecap="round" '+MB+'/><path d="M6 44l26 13 26-13" fill="none" stroke="'+c.am+'" stroke-width="8" stroke-linejoin="round" stroke-linecap="round" '+MB+'/>',
  kursmappe:'<path d="M32 14C24 6 12 6 6 8v42c6-2 18-2 26 6z" fill="'+c.co+'"/><path d="M32 14c8-8 20-8 26-6v42c-6-2-18-2-26 6z" fill="'+c.am+'" '+MB+'/><rect x="40" y="4" width="8" height="22" rx="2" '+I+'/>',
  klausuren:'<circle cx="32" cy="32" r="26" fill="'+c.gr+'"/><path d="M19 33l9 9 18-20" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="14" r="8" fill="'+c.am+'" '+MB+'/>',
  fortschritt:'<rect x="7" y="36" width="13" height="21" rx="6.5" fill="'+c.sk+'"/><rect x="25.5" y="24" width="13" height="33" rx="6.5" fill="'+c.bl+'"/><rect x="44" y="10" width="13" height="47" rx="6.5" '+I+'/><circle cx="50.5" cy="16.5" r="5" fill="'+c.co+'"/>',
  kalender:'<rect x="6" y="10" width="52" height="48" rx="12" '+I+'/><path d="M6 22a12 12 0 0 1 12-12h28a12 12 0 0 1 12 12v2H6z" fill="'+c.co+'"/>'+[[18,36],[30,36],[42,36],[18,46],[30,46]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3.6" class="sx-dot"/>').join('')+'<circle cx="42" cy="46" r="6" fill="'+c.am+'"/>',
  nachrichten:'<path d="M6 26a20 18 0 1 1 10 15.6L8 46l2-9A18 18 0 0 1 6 26z" fill="'+c.vi+'"/><path d="M58 38a18 16 0 1 0-8 13.4L57 55l-2-8a16 16 0 0 0 3-9z" fill="'+c.pk+'" '+MB+'/>',
  dateien:'<path d="M6 18a8 8 0 0 1 8-8h12l6 7h18a8 8 0 0 1 8 8v4H6z" '+I+'/><rect x="6" y="24" width="52" height="32" rx="9" fill="'+c.am+'"/><rect x="14" y="44" width="18" height="5" rx="2.5" fill="#1C2024" opacity=".85"/>',
  dokumente:'<path d="M14 6h24l16 16v28a8 8 0 0 1-8 8H14a8 8 0 0 1-8-8V14a8 8 0 0 1 8-8z" fill="'+c.bl+'"/><path d="M38 6l16 16H44a6 6 0 0 1-6-6z" fill="'+c.sk+'"/><rect x="15" y="32" width="26" height="5" rx="2.5" fill="#fff"/><rect x="15" y="42" width="18" height="5" rx="2.5" fill="#fff" opacity=".7"/>',
  schueler:'<circle cx="20" cy="24" r="12" fill="'+c.te+'"/><circle cx="44" cy="24" r="12" fill="'+c.co+'" '+MB+'/><path d="M6 56a14 14 0 0 1 28 0z" fill="'+c.te+'"/><path d="M30 56a14 14 0 0 1 28 0z" fill="'+c.co+'" '+MB+'/>',
  profil:'<circle cx="32" cy="22" r="12" fill="'+c.bl+'"/><path d="M10 58a22 20 0 0 1 44 0z" '+I+'/>',
  sicherheit:'<rect x="10" y="26" width="44" height="32" rx="10" '+I+'/><path d="M20 28V20a12 12 0 0 1 24 0v8" fill="none" stroke="'+c.gr+'" stroke-width="7"/><circle cx="32" cy="42" r="5" fill="'+c.am+'"/>',
  darstellung:'<circle cx="24" cy="26" r="16" fill="'+c.co+'"/><circle cx="40" cy="26" r="16" fill="'+c.am+'" '+MB+'/><circle cx="32" cy="40" r="16" fill="'+c.bl+'" '+MB+'/>',
  bedienung:'<rect x="6" y="14" width="52" height="10" rx="5" class="sx-trk"/><circle cx="40" cy="19" r="9" fill="'+c.vi+'"/><rect x="6" y="40" width="52" height="10" rx="5" class="sx-trk"/><circle cx="20" cy="45" r="9" fill="'+c.te+'"/>',
  mitteilungen:'<path d="M32 6a18 18 0 0 1 18 18v14l6 8H8l6-8V24A18 18 0 0 1 32 6z" fill="'+c.am+'"/><circle cx="32" cy="54" r="6" '+I+'/><circle cx="50" cy="12" r="7" fill="'+c.co+'"/>',
  daten:'<ellipse cx="32" cy="14" rx="24" ry="8" fill="'+c.sk+'"/><path d="M8 14v12c0 4.4 10.7 8 24 8s24-3.6 24-8V14c0 4.4-10.7 8-24 8S8 18.4 8 14z" fill="'+c.bl+'"/><path d="M8 32v16c0 4.4 10.7 8 24 8s24-3.6 24-8V32c0 4.4-10.7 8-24 8S8 36.4 8 32z" '+I+'/>'
  };
  r.aufgaben = '<rect x="8" y="6" width="48" height="52" rx="12" fill="'+c.te+'"/><path d="M20 24l5 5 10-11" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><rect x="20" y="38" width="24" height="6" rx="3" fill="#fff" opacity=".75"/><circle cx="50" cy="12" r="7" fill="'+c.am+'" '+MB+'/>';
  r.einstellungen = r.bedienung; r.lernstand = r.fortschritt; r.benutzer = r.schueler;
  return r; })();
let sxSvg = (k, cls='') => '<svg class="sx '+cls+'" viewBox="0 0 64 64" aria-hidden="true">'+(SX[k]||SX.start)+'</svg>';
appIcon = function(k){ return sxSvg(k, 'ai app-ic'); };


/* ---------- nx51: SaaS-Seitenleiste ---------- */
A.sbToggle = () => { pref('sb', pref('sb')==='mini' ? 'full' : 'mini'); render(); };
const SB_GROUPS = [['Lernen',['kurse','kursmappe','aufgaben','klausuren','fortschritt']],['Organisation',['kalender','nachrichten','dateien','dokumente']],['Verwaltung',['schueler']]];
const sbName = a => a.id==='kursmappe' ? 'Unterricht' : a.id==='schueler' ? 'Klassen' : a.name;
function sideNav(b, who){
  const apps = appsFor(), used = new Set();
  const item = a => { used.add(a.id); const on = S.route===a.id || (a.id==='profil' && S.route==='einstellungen');
    return '<a href="#'+a.id+'" class="rl-i sb-i'+(on?' on':'')+'"'+(on?' aria-current="page"':'')+' title="'+esc(sbName(a))+'">'+sxSvg(a.id,'sb-ic')+'<span class="sb-l">'+esc(sbName(a))+'</span>'+(b[a.id]?'<span class="sb-b">'+b[a.id]+'</span>':'')+'</a>'; };
  document.documentElement.dataset.sb = pref('sb')==='mini' ? 'mini' : '';
  let h = '<div class="sb-top"><a class="sb-brand" href="#start" title="Start">'+logo(28)+'<span class="wm">teach<b>IO</b></span></a><button class="sb-tg" data-a="sbToggle" aria-label="Seitenleiste ein- oder ausklappen" title="Seitenleiste ein-/ausklappen">'+'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3.5"/><path d="M9.5 4.5v15"/></svg>'+'</button></div>';
  h += '<div class="sb-g">'+item({id:'start', name:'Start'})+'</div>';
  SB_GROUPS.forEach(([g, ids]) => { const xs = ids.map(id=>apps.find(a=>a.id===id)).filter(Boolean); if(xs.length) h += '<div class="sb-g"><div class="sb-h">'+g+'</div>'+xs.map(item).join('')+'</div>'; });
  const rest = apps.filter(a=>!used.has(a.id)); if(rest.length) h += '<div class="sb-g"><div class="sb-h">Weitere</div>'+rest.map(item).join('')+'</div>';
  h += '<span class="sb-sp"></span><a class="sb-me'+(['profil','einstellungen'].includes(S.route)?' on':'')+'" href="#profil">'+ava(who,'sm')+'<span><b>'+esc(who.name||'')+'</b><small>'+(isTeacher()?'Lehrkraft':'Schüler')+'</small></span>'+mi('settings','sm')+'</a>';
  return h; }


/* ---------- nx52: Kurs-Cover als geometrische Muster (statt Illustrationen) ---------- */
const FACH_C = {Mathe:'#4A5BC4', Deutsch:'#D9645A', Englisch:'#7454C9', Biologie:'#2E8D88', Physik:'#3B8CC9', Chemie:'#C24A62', Geschichte:'#DDA23A', Erdkunde:'#3F9468'};
function cCover(c, big){ let h = 0; for(const ch of String(c.id||c.title||'')) h = (h*31 + ch.charCodeAt(0))>>>0;
  const pal = ['#4A5BC4','#D9645A','#7454C9','#2E8D88','#DDA23A','#C24A62','#3B8CC9','#3F9468'];
  const base = FACH_C[c.fach] || pal[h % pal.length]; const others = pal.filter(x=>x!==base);
  const a = others[(h>>>3) % others.length], b = others[(h>>>7) % others.length] === a ? others[((h>>>7)+1) % others.length] : others[(h>>>7) % others.length];
  const v = (h>>>11) % 4; let g = '';
  if(v===0) g = '<circle cx="250" cy="40" r="70" fill="'+a+'"/><rect x="196" y="78" width="120" height="120" rx="26" fill="'+b+'" opacity=".92"/>'+[0,1,2,3].map(i=>[0,1,2].map(j=>'<circle cx="'+(26+i*18)+'" cy="'+(30+j*18)+'" r="4" fill="#fff" opacity=".55"/>').join('')).join('');
  if(v===1) g = '<path d="M320 0v140H180A140 140 0 0 1 320 0z" fill="'+a+'"/><circle cx="196" cy="54" r="28" fill="'+b+'"/><rect x="24" y="96" width="96" height="14" rx="7" fill="#fff" opacity=".5"/><rect x="24" y="116" width="60" height="14" rx="7" fill="#fff" opacity=".3"/>';
  if(v===2) g = [0,1,2,3,4].map(i=>'<rect x="'+(170+i*30)+'" y="'+(110-i*22)+'" width="22" height="'+(40+i*22)+'" rx="11" fill="'+(i%2?a:b)+'"/>').join('')+'<circle cx="40" cy="34" r="14" fill="#fff" opacity=".55"/>';
  if(v===3) g = '<rect x="180" y="-30" width="120" height="120" rx="60" fill="'+a+'"/><rect x="230" y="60" width="120" height="120" rx="60" fill="'+b+'" opacity=".92"/><path d="M24 118l30-30 22 22 40-48" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" opacity=".6"/>';
  return '<div class="ncc-img gcov sxc'+(big?' big':'')+'" style="--cc:'+base+'"><svg viewBox="0 0 320 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="320" height="140" fill="'+base+'"/>'+g+'</svg></div>'; }

/* ---------- nx53: Anmeldung im SaaS-Stil ---------- */
function loginView(){
  const nav = ['start','kurse','kursmappe','klausuren','kalender','nachrichten','dateien'].map((k,i)=>'<span class="lgs-ni'+(i===3?' on':'')+'">'+sxSvg(k)+'<i></i></span>').join('');
  const rows = [['Mathe – Brüche','Klausur · Fr','#4A5BC4','2,0'],['Deutsch – Nominalisierung','Hausaufgabe · heute','#D9645A','7/9'],['Biologie – Wirbeltiere','Kurs · 6 Blätter','#2E8D88','64 %']].map(([t,s,c,v])=>'<div class="lgs-row"><span class="lgs-dot" style="background:'+c+'"></span><span><b>'+t+'</b><small>'+s+'</small></span><em>'+v+'</em></div>').join('');
  const chart = '<svg viewBox="0 0 260 80" preserveAspectRatio="none" aria-hidden="true"><path d="M0 62 C30 58 46 40 74 44 S118 60 150 36 S210 14 260 18" fill="none" stroke="#4A5BC4" stroke-width="2.5" stroke-linecap="round" vector-effect="non-scaling-stroke"/>'+[0,1,2,3].map(i=>'<line x1="0" x2="260" y1="'+(10+i*22)+'" y2="'+(10+i*22)+'" stroke="currentColor" stroke-opacity=".08" vector-effect="non-scaling-stroke"/>').join('')+'</svg>';
  return '<div class="lgs"><section class="lgs-l"><div class="lgs-brand">'+logo(32)+'<span class="wm">teach<b>IO</b></span></div>'+
    '<form id="loginForm" class="lgs-f" autocomplete="on" novalidate><h1>Willkommen zurück</h1><p class="lgs-sub">Melde dich mit deinem teachIO-Zugang an.</p>'+
      '<label class="lgs-lb" for="lg-user">Benutzername</label><input class="lgs-in" id="lg-user" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="z. B. amira" required>'+
      '<label class="lgs-lb" for="lg-pw">Passwort</label><input class="lgs-in" id="lg-pw" name="password" type="password" autocomplete="current-password" placeholder="••••••••" required>'+
      '<label class="lgs-show"><input type="checkbox" data-a="pwToggle"> Passwort anzeigen</label>'+
      '<div class="auth-err" id="auth-err" role="alert"></div>'+
      '<button class="nx-btn filled lgs-btn" type="submit" id="lg-btn">Anmelden</button>'+
      '<p class="lgs-hint">Passwort vergessen? Deine Lehrkraft setzt es in der Benutzerverwaltung zurück.</p></form>'+
    '<div class="lgs-foot">© '+new Date().getFullYear()+' teachIO</div></section>'+
    '<section class="lgs-r" aria-hidden="true"><div class="lgs-txt"><h2>Kurse, Unterricht und Klausuren.<br><span>An einem Ort.</span></h2><p>Für Lehrkräfte und Schüler – Hausaufgaben, Noten, Nachrichten und Dateien ohne Chaos.</p></div>'+
      '<div class="lgs-win"><div class="lgs-bar"><i></i><i></i><i></i></div><div class="lgs-app"><nav>'+nav+'</nav><div class="lgs-main">'+
        '<div class="lgs-kpis"><div><small>Notenschnitt</small><b>1,8</b></div><div><small>Erledigt</small><b>86 %</b></div><div><small>Diese Woche</small><b>4</b></div></div>'+
        '<div class="lgs-card"><div class="lgs-ch"><b>Notenverlauf</b><small>Sept. – Dez.</small></div>'+chart+'</div>'+
        '<div class="lgs-card">'+rows+'</div></div></div></div>'+
      '<svg class="lgs-deco" viewBox="0 0 200 200" aria-hidden="true"><circle cx="150" cy="50" r="50" fill="#DDA23A"/><rect x="40" y="90" width="100" height="100" rx="30" fill="#D9645A" style="mix-blend-mode:multiply"/></svg>'+
    '</section></div>'; }


/* ---------- nx54: Kurs-Cover mit Menschen passend zum Thema ---------- */
const UD_TOPIC = [[/bruch|brüche|prozent|diagramm|statistik/i,'PieChart'],[/fläche|umfang/i,'Wireframing'],[/geometr|körper|winkel|form/i,'BuildingBlocks'],[/größe|einheit|gewicht|geld|rechn|zahl|plus|minus|mal|teil|einmaleins/i,'Calculator'],[/gleichung|term|funktion/i,'Wireframing'],
  [/lesen|buch|lektüre|gedicht|märchen|geschichte erz/i,'BookLover'],[/rechtschreib|schreib|aufsatz|nominal|grammatik|wortart|diktat/i,'TakingNotes'],[/ausflug|reise|see|klassenfahrt/i,'Trip'],
  [/wirbel|tier|hund|katze|vogel|fisch/i,'GoodDoggy'],[/pflanze|blume|baum|wald|natur|ökolog/i,'Gardening'],[/zelle|körper des|mensch|organ|experiment|labor|chemie|physik/i,'Science'],
  [/vocab|vokabel|english|englisch|speak|dialog/i,'Hello'],[/kunst|mal|zeichn/i,'ArtLover'],[/musik|lied|song/i,'Music'],[/sport|lauf|ball/i,'Workout'],[/informatik|programm|code|computer/i,'Programming'],[/geschichte|antike|mittelalter/i,'BackInTheDay']];
const UD_FACH = {Mathe:['Calculator','PieChart','BuildingBlocks','Wireframing'], Deutsch:['BookLover','Bibliophile','TakingNotes','ReadingList'], Englisch:['Hello','Messaging','Presentation','Trip'], Biologie:['Science','Gardening','Exploring','GoodDoggy'], Physik:['AlienScience','Science'], Chemie:['Science','AlienScience'], Geschichte:['BackInTheDay'], Kunst:['ArtLover'], Musik:['Music'], Sport:['Workout','Goal'], Informatik:['Programming','Coding']};
function udFor(c){ const txt = (c.title||'')+' '+(c.desc||c.beschreibung||''); for(const [re,n] of UD_TOPIC) if(re.test(c.title||'')) return n; for(const [re,n] of UD_TOPIC) if(re.test(txt)) return n;
  let h = 0; for(const ch of String(c.id||c.title||'')) h = (h*31 + ch.charCodeAt(0))>>>0; const list = UD_FACH[c.fach] || ['Studying','ReadingList','Presentation','Goal']; return list[h % list.length]; }
function cCover(c, big){ const base = FACH_C[c.fach] || ['#4A5BC4','#D9645A','#7454C9','#2E8D88','#C99227','#C24A62'][(avHash(c))%6];
  return '<div class="ncc-img gcov udc'+(big?' big':'')+'" style="--cc:'+base+'"><span class="udc-b"></span>'+udSvg(udFor(c),'udc-i')+'</div>'; }

/* ---------- nx55: Anmeldung – groß, Bento mit Menschen und Diagrammen ---------- */
function loginView(){
  const av = (n,i) => '<span class="lgb-av">'+avNew({id:'demo'+i, name:n})+'</span>';
  const chart = '<svg viewBox="0 0 300 110" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="lgbg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#4A5BC4" stop-opacity=".28"/><stop offset="1" stop-color="#4A5BC4" stop-opacity="0"/></linearGradient></defs><path d="M0 88 C40 82 60 52 100 58 S160 86 200 50 S260 18 300 20 V110 H0Z" fill="url(#lgbg)"/><path d="M0 88 C40 82 60 52 100 58 S160 86 200 50 S260 18 300 20" fill="none" stroke="#4A5BC4" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>';
  const bars = '<div class="lgb-bars">'+[[40,'#DDA23A'],[64,'#D9645A'],[48,'#2E8D88'],[82,'#4A5BC4'],[70,'#7454C9'],[92,'#1C2024']].map(([h,c])=>'<i style="height:'+h+'%;background:'+c+'"></i>').join('')+'</div>';
  return '<div class="lgs lgb"><section class="lgs-l"><div class="lgs-brand">'+logo(34)+'<span class="wm">teach<b>IO</b></span></div>'+
    '<form id="loginForm" class="lgs-f" autocomplete="on" novalidate><h1>Willkommen zurück</h1><p class="lgs-sub">Melde dich mit deinem teachIO-Zugang an.</p>'+
      '<label class="lgs-lb" for="lg-user">Benutzername</label><input class="lgs-in" id="lg-user" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="z. B. amira" required>'+
      '<label class="lgs-lb" for="lg-pw">Passwort</label><input class="lgs-in" id="lg-pw" name="password" type="password" autocomplete="current-password" placeholder="••••••••" required>'+
      '<label class="lgs-show"><input type="checkbox" data-a="pwToggle"> Passwort anzeigen</label>'+
      '<div class="auth-err" id="auth-err" role="alert"></div>'+
      '<button class="nx-btn filled lgs-btn" type="submit" id="lg-btn">Anmelden</button>'+
      '<p class="lgs-hint">Passwort vergessen? Deine Lehrkraft setzt es in der Benutzerverwaltung zurück.</p></form>'+
    '<div class="lgs-foot">© '+new Date().getFullYear()+' teachIO</div></section>'+
    '<section class="lgb-r" aria-hidden="true"><div class="lgb-brand">'+logo(30)+'<span class="wm">teach<b>IO</b></span></div><h2>Lernen, das man <span>sieht.</span></h2>'+
      '<div class="lgb-grid">'+
        '<div class="lgb-t t1" style="--c:#4A5BC4">'+udSvg('Studying')+'<b class="lgb-tag">'+sxSvg('kursmappe')+'Mein Unterricht</b></div>'+
        '<div class="lgb-t t2 dark"><small>Notenschnitt</small><strong>1,8</strong><span class="lgb-up">▲ 0,4 seit September</span></div>'+
        '<div class="lgb-t t3"><div class="lgb-h">'+sxSvg('fortschritt')+'<b>Notenverlauf</b></div>'+chart+'</div>'+
        '<div class="lgb-t t4" style="--c:#C99227">'+udSvg('HighFive')+'<b class="lgb-tag">'+sxSvg('klausuren')+'Klausur bestanden</b></div>'+
        '<div class="lgb-t t5"><div class="lgb-h">'+sxSvg('nachrichten')+'<b>Nachrichten</b></div><div class="lgb-msg">'+av('Amira',1)+'<p><b>Amira</b>Ich hab Aufgabe 4 geschafft!</p></div><div class="lgb-msg">'+av('Lehrkraft',2)+'<p><b>Frau Kaya</b>Super, weiter so!</p></div><div class="lgb-msg">'+av('Nourhanne',3)+'<p><b>Nourhanne</b>Wann ist die Mathe-Klausur?</p></div><div class="lgb-poll"><b>Abstimmung · Lerntermin</b><span><i style="width:72%"></i><em>Freitag</em><small>72 %</small></span><span><i style="width:28%"></i><em>Montag</em><small>28 %</small></span></div></div>'+
        '<div class="lgb-t t6" style="--c:#2E8D88">'+udSvg('Science')+'<b class="lgb-tag">'+sxSvg('kurse')+'Biologie</b></div>'+
        '<div class="lgb-t t7"><div class="lgb-h">'+sxSvg('kalender')+'<b>Lernzeit pro Woche</b></div>'+bars+'</div>'+
      '</div></section></div>'; }


/* ---------- nx56: Datei in einen Chat senden ---------- */
{ const _dm = dvMenuHtml; dvMenuHtml = function(){ const x = dItem(S.ui.dvMenu.id) || legacyFiles().find(l=>l.id===S.ui.dvMenu.id); if(!x) return '';
    if(S.ui.dvMenu.chat){ const cs = chatList(); return '<div class="nx-ctx" style="left:'+S.ui.dvMenu.x+'px;top:'+S.ui.dvMenu.y+'px" role="menu"><div class="mn-h">An Chat senden</div>'+(cs.length?cs.map(c=>'<button class="mn-i" data-a="dvSendTo" data-id="'+esc(x.id)+'" data-c="'+esc(c.id)+'">'+chatAva(c)+'<span>'+esc(c.name)+'</span></button>').join(''):'<div class="mn-h">Noch keine Chats</div>')+'</div>'; }
    const h = _dm(); if(!x.path || x.kind==='folder' || x.trashed) return h;
    return h.replace(/(<button class="mn-i [^"]*" data-a="dvOpen"[^>]*>[\s\S]*?<\/button>)/, '$1<button class="mn-i " data-a="dvToChat" data-id="'+esc(x.id)+'">'+mi('chat')+'<span>In Chat senden</span></button>'); }; }
A.dvToChat = () => { S.ui.dvMenu = {...S.ui.dvMenu, chat:true}; render(); };
A.dvSendTo = async el => { const x = dItem(el.dataset.id) || legacyFiles().find(l=>l.id===el.dataset.id); const c = el.dataset.c; S.ui.dvMenu = null;
  if(!x || !x.path){ render(); return; }
  const ok = await save('msgs', uid(), {chat:c, from:myId(), text:'', files:[{path:x.path, name:x.name, type:x.mime||''}], at:Date.now()});
  if(ok){ toast('„'+x.name+'“ wurde gesendet'); } render(); };


function ssQuick(){ const t = isTeacher(); const q = t ? [['newEntry','kursmappe','Stunde eintragen'],['newHw','aufgaben','Hausaufgabe'],['newExam','klausuren','Klausur'],['newChat','nachrichten','Nachricht']] : [['go:kursmappe','kursmappe','Mein Unterricht'],['go:klausuren','klausuren','Klausuren'],['go:fortschritt','fortschritt','Fortschritt'],['newChat','nachrichten','Nachricht']];
  return '<section class="ss-w ss-q"><header>'+sxSvg('start')+'<b>Schnellzugriff</b></header><div class="ss-ql">'+q.map(([a,k,l])=>a.startsWith('go:')?'<a class="ss-qb" href="#'+a.slice(3)+'">'+sxSvg(k)+'<span>'+l+'</span></a>':'<button class="ss-qb" data-a="'+a+'">'+sxSvg(k)+'<span>'+l+'</span></button>').join('')+'</div></section>'; }
const APP_TINT = {start:'#4A5BC4', kurse:'#4A5BC4', kursmappe:'#D9645A', aufgaben:'#2E8D88', klausuren:'#3F9468', fortschritt:'#3B8CC9', kalender:'#D9645A', nachrichten:'#7454C9', dateien:'#DDA23A', dokumente:'#4A5BC4', schueler:'#2E8D88'};
/* ---------- nx57: Startseite als SaaS-Dashboard (Banner + Widgets) ---------- */
{ const _vs = vStart; vStart = function(){ const html = _vs(); const tp = document.createElement('template'); tp.innerHTML = html;
    const q = sel => tp.content.querySelector(sel);
    const hero = q('.st-hero'), alerts = q('.st-alerts'), apps = q('.st-panel'), kpis = q('.w-kpis'), grid = q('.w-grid2'), ls = q('.gc-ls'), date = q('.gst-d');
    if(!hero || !ls) return html;
    const icons = {'Heute':'kalender', 'Demnächst':'aufgaben', 'Ungelesene Nachrichten':'nachrichten', 'Nachrichten':'nachrichten'};
    let cards = [], cur = null;
    [...ls.children].forEach(el => { if(el.classList.contains('gc-sec')){ const t = el.textContent.trim().replace(/\s*·.*$/,''); cur = {t, items:[]}; cards.push(cur); } else if(cur) cur.items.push(el.outerHTML); else { cur = {t:'Überblick', items:[el.outerHTML]}; cards.push(cur); } });
    const side = cards.map(c=>'<section class="ss-w"><header>'+sxSvg(icons[c.t]||'start')+'<b>'+esc(c.t)+'</b>'+(c.items.length?'<span class="ss-n">'+c.items.filter(x=>!/gc-empty|nichts|Keine/.test(x)).length+'</span>':'')+'</header><div class="ss-wl">'+(c.items.join('')||'<p class="ss-e">Nichts geplant.</p>')+'</div></section>').join('');
    const hb = hero.querySelector('.sh-b'), hi = hero.querySelector('.sh-ill');
    const greet = '<section class="ss-w ss-greet"><div class="ss-gt">'+(hb?hb.innerHTML:'')+'</div><div class="ss-gi">'+(hi?hi.innerHTML:'')+'</div></section>';
    const appsHtml = apps ? apps.innerHTML.replace(/<a class="st-app" href="#([a-z]+)">/g, (m,k)=>'<a class="st-app" href="#'+k+'" style="--t:'+(APP_TINT[k]||'#4A5BC4')+'">') : '';
    return '<div class="ss"><div class="ss-grid"><aside class="ss-side">'+greet+(kpis?'<section class="ss-w ss-kpi"><header>'+sxSvg('fortschritt')+'<b>Überblick</b></header>'+kpis.outerHTML+'</section>':'')+side+'</aside><div class="ss-main">'+(alerts?alerts.outerHTML:'')+(apps?'<section class="ss-apps">'+appsHtml+'</section>':'')+(grid?grid.outerHTML:'')+'</div></div></div>'; }; }


/* ---------- nx58: eigenes Profilbild wählen ---------- */
const AV_CHOICES = who => Array.from({length:15}, (_,i) => (who.id||'teacher')+'-v'+i);
function avPicker(){ const t = isTeacher(); const who = t ? {id:'teacher', name:set().teacherName||'Lehrkraft'} : me(); const cur = avSeed(who);
  const opts = [String(who.id||'teacher'), ...AV_CHOICES(who)];
  return '<div class="ac-gh">Profilbild</div><div class="ac-g av-pick">'+opts.map(sd=>'<button class="av-o'+(sd===cur?' on':'')+'" data-a="avPick" data-s="'+esc(sd)+'" aria-label="Profilbild wählen">'+(()=>{ let v=''; try{ v = window.NX_AV(sd, AV_PASTEL[avHash({id:sd})%8]).replace(/<metadata[\s\S]*?<\/metadata>/,'').replace(/viewboxMask/g,'vp'+avHash({id:sd})); }catch(e){} return v; })()+'</button>').join('')+'</div><div class="ac-gf">Wähle ein Bild – es wird überall in teachIO angezeigt.</div>'; }
A.avPick = async el => { const sd = el.dataset.s; AV_CACHE.clear();
  if(isTeacher()){ if(await save('settings','main',{...strip(set()), avatarSeed:sd})) toast('Profilbild gespeichert'); }
  else { const id = S.session.id; const cur = byId('progress', id) || {}; if(await save('progress', id, {...strip(cur), avatarSeed:sd})) toast('Profilbild gespeichert'); }
  render(); };
{ const _as = acctSection; acctSection = function(k){ const h = _as(k); return k==='profil' ? h + avPicker() : h; }; }


/* ---------- nx59: Diagramme im SaaS-/Apple-Stil ---------- */
const CH2 = ['#4A5BC4','#2E8D88','#DDA23A','#D9645A','#7454C9','#3B8CC9','#C24A62','#3F9468'];
const GRADE_C = n => n<=1.5 ? '#2E8D88' : n<=2.5 ? '#3F9468' : n<=3.5 ? '#4A5BC4' : n<=4.5 ? '#DDA23A' : '#D9645A';
const chF2 = {family:'Plus Jakarta Sans', size:11.5, weight:'500'};
const chTip2 = {backgroundColor:'#1C2024', titleColor:'#fff', bodyColor:'rgba(255,255,255,.82)', borderWidth:0, padding:{x:12,y:10}, cornerRadius:12, caretSize:0, caretPadding:10, displayColors:false, titleFont:{family:'Plus Jakarta Sans', weight:'700', size:12.5}, bodyFont:{family:'Plus Jakarta Sans', size:12}};
const chInk = () => isDark() ? 'rgba(237,238,240,.55)' : 'rgba(28,32,36,.45)';
const chGrid = () => isDark() ? 'rgba(237,238,240,.07)' : 'rgba(28,32,36,.06)';
const chLeg2 = {position:'bottom', align:'start', labels:{usePointStyle:true, pointStyle:'rectRounded', boxWidth:10, boxHeight:10, padding:16, get color(){ return isDark()?'#EDEEF0':'#1C2024'; }, font:{family:'Plus Jakarta Sans', size:12, weight:'600'}}};
const yGrade = () => ({reverse:true, min:1, max:6, ticks:{stepSize:1, color:chInk(), font:chF2, padding:10}, grid:{color:chGrid(), drawTicks:false}, border:{display:false, dash:[4,4]}});
if(window.Chart){ Chart.defaults.font.family = 'Plus Jakarta Sans'; Chart.defaults.animation.duration = 500; Chart.defaults.animation.easing = 'easeOutQuart'; }
const areaFill = (ctx, col) => { const c = ctx.chart.ctx, a = ctx.chart.chartArea; if(!a) return 'transparent'; const g = c.createLinearGradient(0,a.top,0,a.bottom); g.addColorStop(0, col+'2E'); g.addColorStop(1, col+'00'); return g; };
const centerText = (big, small) => ({ id:'ct', afterDraw(ch){ const {ctx, chartArea:a} = ch; if(!a) return; const x = (a.left+a.right)/2, y = (a.top+a.bottom)/2; ctx.save(); ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillStyle = isDark()?'#EDEEF0':'#1C2024'; ctx.font = '800 26px Plus Jakarta Sans'; ctx.fillText(big, x, y-8); ctx.fillStyle = chInk(); ctx.font = '600 11.5px Plus Jakarta Sans'; ctx.fillText(small, x, y+14); ctx.restore(); } });

function ring(pct, size=40, w=5, col, label){ const r = (size-w)/2, c = 2*Math.PI*r, p = Math.max(0,Math.min(100,pct||0));
  const cc = col && col!=='var(--md-primary)' ? col : (p>=80?'#2E8D88':p>=40?'#4A5BC4':p>0?'#DDA23A':'#4A5BC4');
  return '<svg class="ring" width="'+size+'" height="'+size+'" viewBox="0 0 '+size+' '+size+'" role="img" aria-label="'+(label||Math.round(p)+' Prozent')+'"><circle cx="'+size/2+'" cy="'+size/2+'" r="'+r+'" fill="none" stroke="var(--md-sc-high)" stroke-width="'+w+'"/>'+(p>0?'<circle cx="'+size/2+'" cy="'+size/2+'" r="'+r+'" fill="none" stroke="'+cc+'" stroke-width="'+w+'" stroke-linecap="round" stroke-dasharray="'+Math.max(.01,c*p/100)+' '+c+'" transform="rotate(-90 '+size/2+' '+size/2+')"/>':'')+(size>=56?'<text x="50%" y="50%" dominant-baseline="central" text-anchor="middle" class="ring-t">'+Math.round(p)+'%</text>':'')+'</svg>'; }
function spark(vals, w=110, h=30){ if(!vals.length) return ''; const mx = Math.max(1,...vals); const bw = Math.max(2, w/vals.length - 2);
  return '<svg class="spark sp2" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" aria-hidden="true">'+vals.map((v,i)=>{ const bh = v ? Math.max(3,(v/mx)*(h-2)) : 2; return '<rect x="'+(i*(w/vals.length)+1)+'" y="'+(h-bh)+'" width="'+bw+'" height="'+bh+'" rx="'+Math.min(2,bw/2)+'" fill="'+(v?'#4A5BC4':'var(--md-sc-high)')+'" opacity="'+(v? .35+.65*(v/mx) : 1)+'"/>'; }).join('')+'</svg>'; }
function gradeChart2(list){ const el = document.getElementById('gchart2'); if(!el || !window.Chart) return;
  new Chart(el, { type:'line', data:{ labels:list.map(e=>parse(e.date).toLocaleDateString('de-DE',{day:'numeric',month:'short'})), datasets:[{ data:list.map(e=>gradeNum(e.note)), borderColor:'#4A5BC4', backgroundColor:c=>areaFill(c,'#4A5BC4'), fill:'start', tension:.35, borderWidth:2.5, pointRadius:list.length<14?3.5:0, pointHoverRadius:6, pointBackgroundColor:'#fff', pointBorderColor:'#4A5BC4', pointBorderWidth:2 }] },
    options:{ responsive:true, maintainAspectRatio:false, layout:{padding:{top:8,right:10}}, interaction:{mode:'index', intersect:false}, plugins:{legend:{display:false}, tooltip:{...chTip2, callbacks:{ title:i=>list[i[0].dataIndex].fach+' · '+i[0].label, label:i=>'Note '+list[i.dataIndex].note }}},
      scales:{ y:yGrade(), x:{ ticks:{color:chInk(), font:chF2, maxRotation:0, autoSkip:true, padding:8}, grid:{display:false}, border:{display:false} } } } }); }
function examCharts(graded, by){
  if(!window.Chart || !graded.length) return;
  const keyOf = e => by==='student' ? (byId('students',e.studentId)?.name||'–') : (e.fach||'Sonstiges');
  const keys = [...new Set(graded.map(keyOf))];
  const pt = e => ({x:parse(e.date).getTime(), y:gradeNum(e.note), n:e.note, f:examName(e)});
  const el1 = document.getElementById('ex-line'); if(el1){ const one = by==='fach' || keys.length===1;
    new Chart(el1, { type:'line', data:{ datasets: one ? [{ label:'Noten', data:graded.map(pt), borderColor:'#4A5BC4', backgroundColor:c=>areaFill(c,'#4A5BC4'), fill:'start', tension:.35, borderWidth:2.5, pointRadius:4, pointHoverRadius:7, pointBackgroundColor:'#fff', pointBorderColor:graded.map(e=>GRADE_C(gradeNum(e.note))), pointBorderWidth:2.5 }]
      : keys.map((k,i)=>({ label:k, data:graded.filter(e=>keyOf(e)===k).map(pt), borderColor:CH2[i%8], backgroundColor:CH2[i%8], tension:.35, borderWidth:2.5, pointRadius:3, pointHoverRadius:6, pointBackgroundColor:'#fff', pointBorderWidth:2 })) },
      options:{ responsive:true, maintainAspectRatio:false, layout:{padding:{top:8,right:10}}, interaction:{mode:'nearest', intersect:false}, plugins:{legend:one?{display:false}:chLeg2, tooltip:{...chTip2, callbacks:{title:i=>i[0].raw.f, label:i=>new Date(i.parsed.x).toLocaleDateString('de-DE',{day:'numeric',month:'long'})+' · Note '+i.raw.n}}},
        scales:{ y:yGrade(), x:{type:'linear', ticks:{color:chInk(), font:chF2, maxTicksLimit:6, padding:8, callback:v=>new Date(v).toLocaleDateString('de-DE',{month:'short'})}, grid:{display:false}, border:{display:false}} } } }); }
  const fs = [...new Set(graded.map(e=>e.fach||'Sonstiges'))];
  const avg = f => { const gs = graded.filter(e=>(e.fach||'Sonstiges')===f).map(e=>gradeNum(e.note)); return gs.length ? +(gs.reduce((a,b)=>a+b,0)/gs.length).toFixed(2) : null; };
  const el2 = document.getElementById('ex-bar'); if(el2){ const vals = fs.map(avg);
    new Chart(el2, { type:'bar', data:{ labels:fs, datasets:[{ label:'Ø', data:vals.map(v=>v==null?null:+(7-v).toFixed(2)), real:vals, backgroundColor:vals.map(v=>GRADE_C(v||3)), borderRadius:10, borderSkipped:false, maxBarThickness:40, categoryPercentage:.62, barPercentage:1 }] },
      options:{ responsive:true, maintainAspectRatio:false, layout:{padding:{top:22}}, plugins:{legend:{display:false}, tooltip:{...chTip2, callbacks:{label:i=>'Ø Note '+String(vals[i.dataIndex]).replace('.',',')}}},
        scales:{ y:{min:0, max:6, ticks:{display:false}, grid:{color:chGrid(), drawTicks:false}, border:{display:false}}, x:{ticks:{color:isDark()?'#EDEEF0':'#1C2024', font:{...chF2, weight:'600', size:12}}, grid:{display:false}, border:{display:false}} } },
      plugins:[{ id:'vl', afterDatasetsDraw(ch){ const {ctx} = ch; const meta = ch.getDatasetMeta(0); ctx.save(); ctx.textAlign='center'; ctx.font='800 13px Plus Jakarta Sans'; ctx.fillStyle = isDark()?'#EDEEF0':'#1C2024'; meta.data.forEach((b,i)=>{ if(vals[i]!=null) ctx.fillText(String(vals[i]).replace('.',','), b.x, b.y-8); }); ctx.restore(); } }] }); }
  const el3 = document.getElementById('ex-pie'); if(el3){ const cnt = [1,2,3,4,5,6].map(n=>graded.filter(e=>Math.round(gradeNum(e.note))===n).length);
    const all = graded.map(e=>gradeNum(e.note)); const av = all.reduce((a,b)=>a+b,0)/all.length;
    new Chart(el3, { type:'doughnut', data:{ labels:['Note 1','Note 2','Note 3','Note 4','Note 5','Note 6'], datasets:[{ data:cnt, backgroundColor:['#2E8D88','#3F9468','#4A5BC4','#DDA23A','#D9645A','#C24A62'], borderWidth:0, spacing:3, borderRadius:6, hoverOffset:4 }] },
      options:{ responsive:true, maintainAspectRatio:false, cutout:'76%', plugins:{legend:{...chLeg2, position:'right', align:'center'}, tooltip:{...chTip2, callbacks:{label:i=>i.label+': '+i.raw+'×'}}} }, plugins:[centerText(String(av.toFixed(1)).replace('.',','), 'Ø Note')] }); }
}


/* ---------- nx60: Diagramme wie in SaaS-Tools (Kopfzahl, Referenzlinie, Balken mit Spur, Verteilung) ---------- */
const crosshair = { id:'xh', afterDatasetsDraw(ch){ const a = ch.tooltip?.getActiveElements?.(); if(!a || !a.length) return; const x = a[0].element.x, {ctx, chartArea:c} = ch; ctx.save(); ctx.strokeStyle = isDark()?'rgba(237,238,240,.25)':'rgba(28,32,36,.18)'; ctx.setLineDash([3,3]); ctx.beginPath(); ctx.moveTo(x,c.top); ctx.lineTo(x,c.bottom); ctx.stroke(); ctx.restore(); } };
const refLine = (val, label) => ({ id:'rl', afterDatasetsDraw(ch){ const y = ch.scales.y.getPixelForValue(val), {ctx, chartArea:c} = ch; ctx.save(); ctx.strokeStyle = '#DDA23A'; ctx.lineWidth = 1.5; ctx.setLineDash([5,4]); ctx.beginPath(); ctx.moveTo(c.left,y); ctx.lineTo(c.right,y); ctx.stroke(); ctx.setLineDash([]); ctx.font = '700 11px Plus Jakarta Sans'; const w = ctx.measureText(label).width + 14; ctx.fillStyle = '#DDA23A'; ctx.beginPath(); ctx.roundRect(c.right-w, y-10, w, 20, 10); ctx.fill(); ctx.fillStyle = '#1C2024'; ctx.textBaseline='middle'; ctx.fillText(label, c.right-w+7, y+.5); ctx.restore(); } });
const lastPill = { id:'lp', afterDatasetsDraw(ch){ const ds = ch.data.datasets[0]; const m = ch.getDatasetMeta(0); const p = m.data[m.data.length-1]; if(!p) return; const raw = ds.data[ds.data.length-1]; const txt = 'Note '+(raw.n||raw); const {ctx} = ch; ctx.save(); ctx.beginPath(); ctx.arc(p.x,p.y,7,0,Math.PI*2); ctx.fillStyle='rgba(62,99,221,.18)'; ctx.fill(); ctx.beginPath(); ctx.arc(p.x,p.y,4,0,Math.PI*2); ctx.fillStyle='#4A5BC4'; ctx.fill(); ctx.font='700 11px Plus Jakarta Sans'; const w = ctx.measureText(txt).width+14; const x = Math.min(p.x-w/2, ch.chartArea.right-w), y = p.y-28; ctx.fillStyle='#1C2024'; ctx.beginPath(); ctx.roundRect(x,y,w,20,10); ctx.fill(); ctx.fillStyle='#fff'; ctx.textBaseline='middle'; ctx.fillText(txt, x+7, y+10.5); ctx.restore(); } };
function chHead(el, big, label, delta, good){ const box = el.closest('.exa-c,.ds,.u-card') || el.parentElement.parentElement; if(!box || box.querySelector('.ch-hd')) return; const h = document.createElement('div'); h.className = 'ch-hd';
  h.innerHTML = '<div><small>'+label+'</small><b>'+big+'</b></div>'+(delta?'<span class="ch-dl '+(good?'up':'dn')+'">'+(good?'▲ ':'▼ ')+delta+'</span>':'');
  box.insertBefore(h, el.parentElement.parentElement===box ? el.parentElement : box.firstChild?.nextSibling || null); }
function examCharts(graded, by){
  if(!window.Chart || !graded.length) return;
  const g = graded.slice().sort((a,b)=>parse(a.date)-parse(b.date)); const nums = g.map(e=>gradeNum(e.note)); const av = nums.reduce((a,b)=>a+b,0)/nums.length;
  const fmtN = v => String(Math.round(v*10)/10).replace('.',',');
  const el1 = document.getElementById('ex-line'); if(el1){ const d = nums.length>1 ? nums[0]-nums[nums.length-1] : 0;
    chHead(el1, fmtN(nums[nums.length-1]), 'Letzte Note', d ? fmtN(Math.abs(d))+' seit '+parse(g[0].date).toLocaleDateString('de-DE',{month:'short'}) : '', d>0);
    new Chart(el1, { type:'line', data:{ datasets:[{ label:'Noten', data:g.map(e=>({x:parse(e.date).getTime(), y:gradeNum(e.note), n:e.note, f:examName(e)})), borderColor:'#4A5BC4', backgroundColor:c=>areaFill(c,'#4A5BC4'), fill:'start', tension:.3, cubicInterpolationMode:'monotone', borderWidth:2.5, pointRadius:g.length<=10?3.5:0, pointBackgroundColor:'#fff', pointBorderColor:'#4A5BC4', pointBorderWidth:2, pointHoverRadius:6, pointHoverBackgroundColor:'#fff', pointHoverBorderColor:'#4A5BC4', pointHoverBorderWidth:3 }] },
      options:{ responsive:true, maintainAspectRatio:false, layout:{padding:{top:34,right:12,left:4}}, interaction:{mode:'index', intersect:false}, plugins:{legend:{display:false}, tooltip:{...chTip2, callbacks:{title:i=>i[0].raw.f, label:i=>new Date(i.parsed.x).toLocaleDateString('de-DE',{day:'numeric',month:'long'})+' · Note '+i.raw.n}}},
        scales:{ y:{...yGrade(), position:'right'}, x:{type:'linear', ticks:{color:chInk(), font:chF2, maxTicksLimit:6, padding:8, callback:v=>{ const span = g.length>1 ? parse(g[g.length-1].date)-parse(g[0].date) : 0; return new Date(v).toLocaleDateString('de-DE', span < 75*864e5 ? {day:'numeric', month:'short'} : {month:'short'}); }}, grid:{display:false}, border:{display:false}} } },
      plugins:[crosshair, refLine(av, 'Ø '+fmtN(av)), lastPill] }); }
  const fs = [...new Set(g.map(e=>e.fach||'Sonstiges'))];
  const el2 = document.getElementById('ex-bar'); if(el2){ const rows = fs.map(f=>{ const gs = g.filter(e=>(e.fach||'Sonstiges')===f).map(e=>gradeNum(e.note)); return {f, v:gs.reduce((a,b)=>a+b,0)/gs.length, n:gs.length}; }).sort((a,b)=>a.v-b.v);
    const host = el2.parentElement; host.classList.add('hb-host');
    host.innerHTML = '<div class="hb">'+rows.map(r=>'<div class="hb-r"><span class="hb-l">'+esc(r.f)+'<small>'+r.n+' Klausur'+(r.n>1?'en':'')+'</small></span><span class="hb-t"><i style="width:'+Math.max(6,(6.5-r.v)/5.5*100)+'%;background:'+GRADE_C(r.v)+'"></i></span><b>'+fmtN(r.v)+'</b></div>').join('')+'<div class="hb-ax"><span>6</span><span>4</span><span>2</span><span>1</span></div></div>'; }
  const el3 = document.getElementById('ex-pie'); if(el3){ const cnt = [1,2,3,4,5,6].map(n=>g.filter(e=>Math.round(gradeNum(e.note))===n).length); const tot = g.length; const cols = ['#2E8D88','#3F9468','#4A5BC4','#DDA23A','#D9645A','#C24A62'];
    const host = el3.parentElement; host.classList.add('hb-host');
    host.innerHTML = '<div class="dist"><div class="dist-bar">'+cnt.map((c,i)=>c?'<i style="flex:'+c+';background:'+cols[i]+'" title="Note '+(i+1)+': '+c+'"></i>':'').join('')+'</div>'+
      '<div class="dist-cols">'+cnt.map((c,i)=>'<div class="dist-c"><span class="dist-v">'+c+'</span><span class="dist-k"><i style="height:'+(tot?Math.max(4,c/Math.max(...cnt)*100):4)+'%;background:'+(c?cols[i]:'var(--md-sc-high)')+'"></i></span><span class="dist-n">'+(i+1)+'</span></div>').join('')+'</div>'+
      '<div class="dist-f"><span><b>'+Math.round((cnt[0]+cnt[1])/Math.max(1,tot)*100)+' %</b> sehr gut oder gut</span><span><b>'+(cnt[4]+cnt[5])+'</b> unter 4</span></div></div>'; }
}


/* =====================================================================
   nx61: NOTIZEN – handschriftliche Notizbücher (wie GoodNotes / Samsung Notes)
   Notizbücher sind Einträge in „drive“ (kind:'notebook') → erscheinen in Dateien,
   lassen sich teilen, als PDF exportieren, in Chats senden und an Hausaufgaben hängen.
   ===================================================================== */
SX.notizen = '<rect x="12" y="6" width="42" height="52" rx="9" fill="#DDA23A"/><rect x="12" y="6" width="12" height="52" rx="6" class="sx-ink"/>'+[16,26,36,46].map(y=>'<rect x="8" y="'+y+'" width="10" height="4" rx="2" fill="#DDA23A"/>').join('')+'<path d="M48 22 30 40l-3 9 9-3 18-18z" fill="#4A5BC4"/><path d="M27 49l3-9 6 6z" class="sx-ink"/>';
APPS.push({id:'notizen', name:'Notes', d:'Handschriftliche Notizbücher', teacher:true});
{ const dk = APPS.find(a=>a.id==='dokumente'); if(dk) dk.teacher = true; }
SB_GROUPS[1][1].push('notizen');
APP_TINT.notizen = '#C99227';
KINDS.notebook = {n:'Notizbuch', ic:'menu_book' in MS ? 'menu_book' : 'description', col:'#C99227'};
UD_PAGE.notizen = 'TakingNotes';


const NB_SIZES = { a4:{n:'A4 hoch', w:794, h:1123}, a4q:{n:'A4 quer', w:1123, h:794}, a5:{n:'A5 hoch', w:559, h:794}, wb:{n:'Whiteboard', w:1600, h:1000} };
const NB_TPL = [['leer','Blanko'],['liniert','Liniert'],['kariert','Kariert'],['punkte','Gepunktet'],['cornell','Cornell'],['schmal','Liniert eng'],['noten','Notenlinien'],['check','Checkliste'],['wochen','Wochenplan'],['millimeter','Millimeter']];
const NB_PAPER = [['#FFFFFF','Weiß'],['#FBF7EE','Creme'],['#F2F3F5','Grau'],['#1F2126','Dunkel']];
const NB_COVERS = [
  {id:'c1', bg:'#2B2F36', fg:'#fff'}, {id:'c2', bg:'#3C4A8F', fg:'#fff'}, {id:'c3', bg:'#2D6E6A', fg:'#fff'}, {id:'c4', bg:'#A9493F', fg:'#fff'},
  {id:'c5', bg:'#C9923A', fg:'#1C2024'}, {id:'c6', bg:'#5B4599', fg:'#fff'}, {id:'c7', bg:'#E9E4D8', fg:'#1C2024'}, {id:'c8', bg:'#3A6E9E', fg:'#fff'},
  {id:'p1', bg:'#3C4A8F', fg:'#fff', pat:'dots'}, {id:'p2', bg:'#2D6E6A', fg:'#fff', pat:'stripes'}, {id:'p3', bg:'#C9923A', fg:'#1C2024', pat:'grid'}, {id:'p4', bg:'#2B2F36', fg:'#fff', pat:'circles'},
  {id:'p5', bg:'#A9493F', fg:'#fff', pat:'waves'}, {id:'p6', bg:'#5B4599', fg:'#fff', pat:'blocks'}, {id:'p7', bg:'#F4F4F2', fg:'#1C2024', pat:'blocks2'}, {id:'p8', bg:'#3F9468', fg:'#fff', pat:'dots'}
];
NB_COVERS.push(...[['Studying','#E9EEFF','#4A5BC4'],['BookLover','#FFEDE8','#E5484D'],['Science','#E3F7F2','#2E8D88'],['Calculator','#EEF0FF','#4A5BC4'],['Hello','#F3EBFF','#7454C9'],['Gardening','#E8F6EA','#3F9468'],['Music','#FFF4DD','#C99227'],['ArtLover','#FFE9F0','#C24A62'],['Programming','#E6F4FE','#3B8CC9'],['Trip','#FFF0E6','#CC6B3A'],['TakingNotes','#F4F4F2','#1C2024'],['Presentation','#EAF2FF','#2A5FD6']].map(([u,bg,col])=>({id:'u-'+u, ud:u, bg, col})));
const NB_COLORS = ['#1C2024','#4A5BC4','#C24A62','#2E8D88','#DDA23A','#7454C9','#3B8CC9','#FFFFFF'];
const NB_HL = ['#FFE14D','#7CF0A9','#8BD3FF','#FF9EC4','#FFB774'];
const NB_PENS = [['fountain','Füller'],['ball','Kugelschreiber'],['brush','Pinsel'],['pencil','Bleistift']];
const NB_SHAPES = [['rect','Rechteck'],['ellipse','Ellipse'],['line','Linie'],['arrow','Pfeil'],['triangle','Dreieck']];

const COVER_URL = {};
function nbCoverImg(path){ if(COVER_URL[path]) return COVER_URL[path]==='…' ? '' : COVER_URL[path]; COVER_URL[path] = '…'; KD.fileUrl(path).then(u=>{ COVER_URL[path] = u; render(); if(S.m) rerenderM(); if(NB.pop) nbPopRender(); }).catch(()=>{}); return ''; }
function nbCoverArt(cv, title, big){ if(String(cv||'').startsWith('img:')){ const u = nbCoverImg(cv.slice(4));
    return '<svg class="nb-cv" viewBox="0 0 120 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="120" height="160" fill="#E9E4D8"/>'+(u?'<image href="'+esc(u)+'" x="0" y="0" width="120" height="160" preserveAspectRatio="xMidYMid slice"/>':'')+'<rect x="0" y="0" width="8" height="160" fill="#000" opacity=".15"/><rect x="20" y="118" width="80" height="26" rx="8" fill="#fff" opacity=".95"/><text x="60" y="135" text-anchor="middle" font-family="Plus Jakarta Sans" font-weight="700" font-size="9" fill="#1C2024">'+esc(String(title).slice(0,18))+'</text></svg>'; }
  const c = NB_COVERS.find(x=>x.id===cv) || NB_COVERS[1]; let pat = '';
  if(c.ud){ const raw = (window.NX_UD||{})[c.ud]||''; const inner = raw.replace(/^<svg/, '<svg x="10" y="14" width="100" height="84" preserveAspectRatio="xMidYMid meet"');
    return '<svg class="nb-cv" viewBox="0 0 120 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="120" height="160" fill="'+c.bg+'"/><circle cx="96" cy="22" r="30" fill="'+c.col+'" opacity=".14"/><g style="color:'+c.col+'">'+inner+'</g><rect x="0" y="0" width="8" height="160" fill="#000" opacity=".08"/><rect x="22" y="122" width="76" height="22" rx="5" fill="#FBFAF7"/><text x="60" y="136.5" text-anchor="middle" font-family="Plus Jakarta Sans" font-weight="600" font-size="7.6" fill="#2B2F36">'+esc(String(title).slice(0,18))+'</text></svg>'; }
  if(c.pat==='dots') pat = '<pattern id="pd'+c.id+'" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2" fill="#fff" opacity=".22"/></pattern><rect width="120" height="160" fill="url(#pd'+c.id+')"/>';
  if(c.pat==='stripes') pat = '<pattern id="ps'+c.id+'" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="14" fill="#fff" opacity=".14"/></pattern><rect width="120" height="160" fill="url(#ps'+c.id+')"/>';
  if(c.pat==='grid') pat = '<pattern id="pg'+c.id+'" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M12 0H0V12" fill="none" stroke="#1C2024" stroke-opacity=".12"/></pattern><rect width="120" height="160" fill="url(#pg'+c.id+')"/>';
  if(c.pat==='circles') pat = '<circle cx="100" cy="30" r="40" fill="#DDA23A"/><circle cx="30" cy="140" r="34" fill="#D9645A"/><circle cx="70" cy="150" r="16" fill="#4A5BC4"/>';
  if(c.pat==='waves') pat = [0,1,2,3,4,5].map(i=>'<path d="M-10 '+(30+i*24)+' q15 -10 30 0 t30 0 t30 0 t30 0 t30 0" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="5"/>').join('');
  if(c.pat==='blocks') pat = '<rect x="64" y="-10" width="70" height="70" rx="20" fill="#DDA23A"/><rect x="-14" y="110" width="70" height="70" rx="35" fill="#2E8D88"/>';
  if(c.pat==='blocks2') pat = '<rect x="70" y="0" width="50" height="50" fill="#4A5BC4"/><circle cx="95" cy="75" r="25" fill="#D9645A"/><rect x="0" y="120" width="60" height="40" rx="20" fill="#DDA23A"/>';
  const gid = 'nbg'+c.id+(big?'b':''); const t1 = esc(title.slice(0,20));
  return '<svg class="nb-cv" viewBox="0 0 120 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="'+gid+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".10"/></linearGradient></defs>'+
    '<rect width="120" height="160" fill="'+c.bg+'"/>'+pat+'<rect width="120" height="160" fill="url(#'+gid+')"/>'+
    '<rect x="0" y="0" width="11" height="160" fill="#000" opacity=".10"/><line x1="11.5" y1="0" x2="11.5" y2="160" stroke="#fff" stroke-opacity=".18"/><line x1="7" y1="6" x2="7" y2="154" stroke="#fff" stroke-opacity=".28" stroke-dasharray="2.5 3"/>'+
    '<rect x="100" y="0" width="6" height="160" fill="#000" opacity=".16"/><rect x="100" y="0" width="1.4" height="160" fill="#fff" opacity=".12"/>'+
    '<rect x="22" y="20" width="66" height="24" rx="5" fill="#FBFAF7"/><rect x="25" y="23" width="60" height="18" rx="3.5" fill="none" stroke="#1C2024" stroke-opacity=".12"/>'+
    '<text x="55" y="35.5" text-anchor="middle" font-family="Plus Jakarta Sans" font-weight="600" font-size="'+(title.length>12?6.4:8)+'" fill="#2B2F36">'+t1+'</text></svg>'; }

/* ---------- Bibliothek ---------- */
const notebooks = () => drive().filter(x=>x.kind==='notebook' && !x.trashed && (isTeacher() || isMine(x) || (x.shared||[]).includes(S.session?.id)));
function vNotizen(){ const t = isTeacher(); const f = S.ui.nbF || 'alle';
  const all = notebooks().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)); const list = all.filter(x=>f==='alle' || (f==='ich'?isMine(x):!isMine(x)));
  const nav = [['alle','Alle Notizbücher','description', all.length],['ich','Von mir','person', all.filter(isMine).length],['geteilt', t?'Geteilt':'Von meiner Lehrkraft','group', all.filter(x=>!isMine(x)).length]];
  const left = '<aside class="gc-l"><div class="gc-lh"><h1>Notes</h1></div><div class="gcal-cr"><button class="gcal-new" data-a="nbNewOpen">'+mi('add')+'<span>Neues Notizbuch</span></button></div>'+
    '<div class="gc-ls">'+nav.map(([k,n,i,c])=>'<button class="gc-i gdv-n'+(f===k?' on':'')+'" data-a="nbF" data-f="'+k+'">'+mi(i)+'<span class="gc-t"><span class="gc-n"><b>'+n+'</b><small>'+c+'</small></span></span></button>').join('')+
    (all.length?'<div class="gc-sec">Zuletzt geöffnet</div>'+all.slice(0,6).map(x=>'<button class="gc-i" data-a="nbOpen" data-id="'+esc(x.id)+'">'+sxSvg('notizen','gc-sx')+'<span class="gc-t"><span class="gc-n"><b>'+esc(x.name||'Notizbuch')+'</b></span><span class="gc-p">'+fdate(x.updatedAt)+'</span></span></button>').join(''):'')+
    '</div><input type="file" id="nb-pdf-in" accept="application/pdf" hidden></aside>';
  const tpls = [['leer','Blanko'],['liniert','Liniert'],['kariert','Kariert'],['punkte','Gepunktet'],['cornell','Cornell']];
  const strip = '<section class="dh-tpl"><div class="dh-tpl-in"><div class="dh-row"><h2>Neues Notizbuch erstellen</h2></div><div class="tpl-strip">'+
    tpls.map(([k,l])=>'<button class="tpl nbt" data-a="nbQuick" data-t="'+k+'"><canvas class="nbn-pv" data-tpl="'+k+'" data-paper="#FFFFFF" width="90" height="120"></canvas><span>'+l+'</span></button>').join('')+
    '<button class="tpl nbt" data-a="nbImportPick"><span class="nbt-pdf">'+mi('upload' in MS?'upload':'add')+'<b>PDF</b></span><span>PDF importieren</span></button></div></div></section>';
  const grid = list.length ? '<div class="dh-grid nb-grid">'+list.map(x=>'<div class="nb-it" tabindex="0" data-a="nbOpen" data-id="'+esc(x.id)+'"><div class="nb-book">'+nbCoverArt(x.cover, x.name||'Notizbuch')+'</div><div class="nb-m"><span class="nb-mt"><b>'+esc(x.name||'Notizbuch')+'</b><small>'+((x.shared||[]).length?'Geteilt · ':'')+fdate(x.updatedAt)+' · '+((x.pages||[]).length)+' S.</small></span><button class="nx-ib sm" data-a="dvMenu" data-id="'+esc(x.id)+'" aria-label="Weitere Aktionen">'+mi('expand_more' in MS?'expand_more':'more_vert','sm')+'</button></div></div>').join('')+'</div>'
    : '<div class="nx-empty big nb-empty">'+udSvg('TakingNotes','nb-ill')+'<b>Noch keine Notizbücher</b><span>Wähle oben eine Vorlage oder importiere ein PDF, um darauf zu schreiben.</span></div>';
  const html = '<div class="dh">'+strip+'<section class="dh-list"><div class="dh-row"><h2>Meine Notizbücher</h2></div>'+grid+'</section>'+(S.ui.dvMenu?dvMenuHtml():'')+'</div>';
  setTimeout(nbPreviews, 0);
  return '<div class="chat gc gdo gnb">'+left+'<section class="gc-m"><div class="gx-b gdo-b">'+html+'</div></section></div>'; }
A.nbQuick = el => openM('nbNew', {name:'', cover:'u-Studying', tpl:el.dataset.t, paper:'#FFFFFF', size:'a4'});
A.nbF = el => { S.ui.nbF = el.dataset.f; render(); };
{ const _v = view; view = function(){ return S.route==='notizen' ? vNotizen() : _v(); }; }

/* Neues Notizbuch */
M.nbNew = d => ({ title:'Neues Notizbuch', body:
  '<div class="fld"><label>Titel</label><input class="inp" data-k="name" value="'+esc(d.name)+'" placeholder="z. B. Mathe Klasse 5"></div>'+
  '<div class="fld"><label>Umschlag</label><div class="nbn-cv">'+NB_COVERS.filter(c=>c.ud).slice(0,8).concat(NB_COVERS.slice(0,7)).concat(NB_COVERS.filter((c,i)=>!c.ud && i>=7 && c.id===d.cover)).map(c=>'<button type="button" class="nbn-c'+(d.cover===c.id?' on':'')+'" data-a="nbNewSet" data-k="cover" data-v="'+c.id+'">'+nbCoverArt(c.id, d.name||'Titel')+'</button>').join('')+
    (String(d.cover).startsWith('img:')?'<button type="button" class="nbn-c on">'+nbCoverArt(d.cover, d.name||'Titel')+'</button>':'')+
    '<label class="nbn-c nbn-up" title="Eigenes Bild als Umschlag">'+mi('image' in MS?'image':'add')+'<span>Bild</span><input type="file" accept="image/*" data-a="nbCoverUp" hidden></label></div></div>'+
  '<div class="fld"><label>Papier</label><div class="nbn-tp">'+NB_TPL.slice(0,5).map(([k,l])=>'<button type="button" class="nbn-t'+(d.tpl===k?' on':'')+'" data-a="nbNewSet" data-k="tpl" data-v="'+k+'"><canvas class="nbn-pv" data-tpl="'+k+'" data-paper="'+esc(d.paper)+'" width="90" height="120"></canvas><span>'+l+'</span></button>').join('')+'</div></div>'+
  '<div class="nbn-row"><div class="fld"><label>Papierfarbe</label><div class="nbn-pc">'+NB_PAPER.map(([c,l])=>'<button type="button" class="nbn-p'+(d.paper===c?' on':'')+'" style="--p:'+c+'" data-a="nbNewSet" data-k="paper" data-v="'+c+'" title="'+l+'"></button>').join('')+'</div></div>'+
  '<div class="fld"><label>Format</label><select class="inp" data-k="size">'+Object.entries(NB_SIZES).map(([k,s])=>'<option value="'+k+'"'+(d.size===k?' selected':'')+'>'+s.n+'</option>').join('')+'</select></div></div>',
  foot:'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="nbNewOk">Erstellen</button>', wide:true });
A.nbNewOk = async () => { const d = S.m.d; const s = NB_SIZES[d.size]||NB_SIZES.a4; const nb = {kind:'notebook', name:(d.name||'').trim()||'Neues Notizbuch', cover:d.cover, paper:d.paper, size:d.size, pages:[{id:uid(), tpl:d.tpl, paper:d.paper, w:s.w, h:s.h, items:[]}]};
  const id = await dSave(nb); if(id){ closeM(); nbOpenId(id); } };
A.nbNewOpen = () => openM('nbNew', {name:'', cover:'u-Studying', tpl:'liniert', paper:'#FFFFFF', size:'a4'});
A.nbNewSet = el => { S.m.d[el.dataset.k] = el.dataset.v; rerenderM(); };
{ const _rM = renderM; renderM = function(){ const r = _rM.apply(this, arguments); setTimeout(nbPreviews, 0); return r; }; }
function nbPreviews(){ document.querySelectorAll('canvas.nbn-pv').forEach(c=>{ const ctx = c.getContext('2d'); ctx.save(); ctx.scale(90/794, 120/1123); nbPaint(ctx, {tpl:c.dataset.tpl, paper:c.dataset.paper||'#fff', w:794, h:1123, lw:5}); ctx.restore(); }); }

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
try{ const p = JSON.parse(localStorage.getItem('kl-nbtools')||'null'); if(p) Object.assign(NB, {pen:p.pen||NB.pen, pencil:p.pencil||NB.pencil, hl:p.hl||NB.hl, er:p.er||NB.er, shape:p.shape||NB.shape, text:p.text||NB.text, finger:p.finger!==false, penSeen:!!p.penSeen}); }catch(e){}
const nbKeep = () => { try{ localStorage.setItem('kl-nbtools', JSON.stringify({pen:NB.pen, pencil:NB.pencil, hl:NB.hl, er:NB.er, shape:NB.shape, text:NB.text, finger:NB.finger, penSeen:NB.penSeen})); }catch(e){} };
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
  ctx.fillStyle = p.paper || '#FFFFFF'; ctx.fillRect(0,0,W,H); ctx.lineWidth = p.lw || 1;
  const hl = (y,c) => { ctx.strokeStyle = c||ln; ctx.beginPath(); ctx.moveTo(0,y+.5); ctx.lineTo(W,y+.5); ctx.stroke(); };
  const vl = (x,c) => { ctx.strokeStyle = c||ln; ctx.beginPath(); ctx.moveTo(x+.5,0); ctx.lineTo(x+.5,H); ctx.stroke(); };
  switch(p.tpl){
    case 'liniert': for(let y=120;y<H-40;y+=32) hl(y); vl(84,'rgba(229,70,102,.35)'); break;
    case 'schmal': for(let y=100;y<H-30;y+=24) hl(y); vl(72,'rgba(229,70,102,.35)'); break;
    case 'kariert': for(let y=0;y<H;y+=19) hl(y); for(let x=0;x<W;x+=19) vl(x); break;
    case 'millimeter': for(let y=0;y<H;y+=4) hl(y, y%38===0?ln:(dark?'rgba(255,255,255,.05)':'rgba(62,99,221,.08)')); for(let x=0;x<W;x+=4) vl(x, x%38===0?ln:(dark?'rgba(255,255,255,.05)':'rgba(62,99,221,.08)')); break;
    case 'punkte': ctx.fillStyle = dot; for(let y=24;y<H;y+=24) for(let x=24;x<W;x+=24){ ctx.beginPath(); ctx.arc(x,y,1.3*(p.lw||1),0,Math.PI*2); ctx.fill(); } break;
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
    if(NB.editing && NB.editing.it===it){ ctx.restore(); return; }
    ctx.fillStyle = it.c||'#1C2024'; ctx.font = '500 '+(it.fs||20)+'px Plus Jakarta Sans'; ctx.textBaseline = 'top'; const pad = it.t==='note'?12:0, maxW = it.w - pad*2, lh = (it.fs||20)*1.35; let y = it.y+pad;
    String(it.text||'').split('\n').forEach(par=>{ let line = ''; par.split(' ').forEach(w=>{ const tst = line ? line+' '+w : w; if(ctx.measureText(tst).width > maxW && line){ ctx.fillText(line, it.x+pad, y); y += lh; line = w; } else line = tst; }); ctx.fillText(line, it.x+pad, y); y += lh; });
    ctx.restore(); return; }
  if(it.t==='img'){ const im = nbImg(it.path, ()=>nbDraw(pi)); if(im) ctx.drawImage(im, it.x, it.y, it.w, it.h); else { ctx.save(); ctx.fillStyle = 'rgba(28,32,36,.06)'; ctx.fillRect(it.x,it.y,it.w,it.h); ctx.restore(); } return; }
  if(it.t==='tape'){ ctx.save(); if(it.open){ ctx.strokeStyle = 'rgba(229,160,0,.5)'; ctx.setLineDash([6,4]); ctx.strokeRect(it.x,it.y,it.w,it.h); } else { ctx.fillStyle = it.c||'#DDA23A'; ctx.globalAlpha = .96; ctx.fillRect(it.x,it.y,it.w,it.h); ctx.globalAlpha = .18; ctx.fillStyle = '#fff'; for(let x=it.x; x<it.x+it.w; x+=14) ctx.fillRect(x, it.y, 6, it.h); } ctx.restore(); }
}
function nbDraw(pi){ const el = document.querySelector('.nb-pg[data-i="'+pi+'"]'); if(!el) return; const c = el.querySelector('.nb-c'), ctx = c.getContext('2d'), p = NB.doc.pages[pi]; const s = c.width / p.w;
  ctx.setTransform(s,0,0,s,0,0); ctx.clearRect(0,0,p.w,p.h); nbPaint(ctx, p);
  if(p.bg){ const im = nbImg(p.bg, ()=>nbDraw(pi)); if(im) ctx.drawImage(im, 0, 0, p.w, p.h); }
  (p.items||[]).forEach((it,i)=>{ if(it.t!=='tape') nbDrawItem(ctx, it, i, pi); }); (p.items||[]).forEach((it,i)=>{ if(it.t==='tape') nbDrawItem(ctx, it, i, pi); });
  nbOverlay(pi); }
function nbOverlay(pi, extra){ const el = document.querySelector('.nb-pg[data-i="'+pi+'"]'); if(!el) return; const o = el.querySelector('.nb-o'), ctx = o.getContext('2d'), p = NB.doc.pages[pi], s = o.width/p.w; ctx.setTransform(s,0,0,s,0,0); ctx.clearRect(0,0,p.w,p.h);
  if(NB.sel && NB.sel.pi===pi){ const b = NB.sel.box; ctx.save(); ctx.strokeStyle = '#4A5BC4'; ctx.lineWidth = 1.5/NB.zoom; ctx.setLineDash([6/NB.zoom,4/NB.zoom]); ctx.strokeRect(b.x-6, b.y-6, b.w+12, b.h+12); ctx.restore(); }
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
  el.addEventListener('pointerdown', e => { if(!NB.doc) return; if(e.button>0 && e.pointerType!=='pen') return; if(e.target.closest('.nb-ta')) return; let t = NB.tool; const ed = nbCanEdit();
    if(e.pointerType==='pen'){ if(!NB.penSeen){ NB.penSeen = true; NB.finger = false; nbKeep(); } if((e.buttons & 32) || e.button===5 || (e.buttons & 2) || e.button===2) t = 'er'; }
    if(e.pointerType==='touch'){ if(NB.pinch || NB.penDown || (e.width>36 && e.height>36)) { e.preventDefault(); return; } // Handballen / Zoom ignorieren
      if(t==='hand' || NB.penSeen){ nbPanStart(e); return; } }
    if(t==='hand'){ nbPanStart(e); return; }
    if(e.pointerType==='pen') NB.penDown = true;
    if(!ed && t!=='laser') return;
    NB.cur = pi; const [x,y] = nbPt(el, e); pid = e.pointerId; try{ el.setPointerCapture(pid); }catch(_){} e.preventDefault(); nbCommitText(); NB.pop = null; nbPopRender();
    const p = NB.doc.pages[pi]; p.items ||= [];
    const tapeHit = p.items.findIndex(it=>it.t==='tape' && inBox(x,y,it)); if(tapeHit>=0 && t!=='er' && t!=='lasso'){ p.items[tapeHit].open = !p.items[tapeHit].open; nbChanged(pi); cur = null; return; }
    NB.liveCancel = () => { if(cur && cur.finger){ cur = null; nbOverlay(pi); } };
    if(t==='pen' || t==='pencil' || t==='hl'){ const st = t==='pen'?NB.pen:t==='pencil'?NB.pencil:NB.hl; cur = {finger:e.pointerType==='touch', t:'s', k:t==='pen'?NB.pen.type:t==='pencil'?'pencil':'hl', c:st.c, w:st.w, real:e.pointerType==='pen', p:[+x.toFixed(1),+y.toFixed(1),Math.round((e.pressure||.5)*100)]}; return; }
    if(t==='er'){ nbSnap(pi); cur = {er:true, removed:0}; cur.removed += nbErase(pi,x,y); return; }
    if(t==='lasso'){ if(NB.sel && NB.sel.pi===pi && inBox(x,y,NB.sel.box,8)){ nbSnap(pi); cur = {move:true, x, y}; return; } NB.sel = null; cur = {lasso:[[x,y]]}; return; }
    if(t==='shape'){ cur = {t:'sh', k:NB.shape.k, c:NB.shape.c, w:NB.shape.w, x1:x, y1:y, x2:x, y2:y}; return; }
    if(t==='tape'){ cur = {t:'tape', x, y, w:0, h:0, c:'#DDA23A', open:false, sx:x, sy:y}; return; }
    if(t==='laser'){ cur = {laser:[[x,y,performance.now()]]}; nbLaser(pi, cur); return; }
    if(t==='text' || t==='note'){ const hit = p.items.findIndex(it=>(it.t==='text'||it.t==='note') && inBox(x,y,nbBox(it))); if(hit>=0) nbEditText(pi, hit); else { nbSnap(pi); const it = t==='note' ? {t:'note', x:x-10, y:y-10, w:200, h:180, bg:'#FFE08A', c:'#1C2024', fs:Math.min(NB.text.fs,20), text:''} : {t:'text', x, y, w:Math.min(420, p.w-x-24), c:NB.text.c, fs:NB.text.fs, text:''}; p.items.push(it); nbEditText(pi, p.items.length-1); } cur = null; return; }
  });
  el.addEventListener('pointermove', e => { if(!cur || e.pointerId!==pid) return; const [x,y] = nbPt(el, e);
    if(cur.t==='s'){ const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; evs.forEach(ev=>{ const [qx,qy] = nbPt(el, ev); cur.p.push(+qx.toFixed(1), +qy.toFixed(1), Math.round((ev.pressure||.5)*100)); }); if(!cur._raf){ cur._raf = requestAnimationFrame(()=>{ if(cur){ cur._raf = 0; nbOverlay(pi, ctx=>nbDrawItem(ctx, cur)); } }); } return; }
    if(cur.er){ cur.removed += nbErase(pi,x,y); nbOverlay(pi, ctx=>{ ctx.strokeStyle = 'rgba(28,32,36,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x,y,NB.er.w,0,Math.PI*2); ctx.stroke(); }); return; }
    if(cur.lasso){ cur.lasso.push([x,y]); nbOverlay(pi, ctx=>{ ctx.save(); ctx.strokeStyle = '#4A5BC4'; ctx.fillStyle = 'rgba(62,99,221,.06)'; ctx.lineWidth = 1.5; ctx.setLineDash([6,5]); ctx.beginPath(); cur.lasso.forEach((q,k)=>k?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1])); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }); return; }
    if(cur.move){ const dx = x-cur.x, dy = y-cur.y; cur.x = x; cur.y = y; NB.sel.idx.forEach(i=>nbMove(NB.doc.pages[pi].items[i], dx, dy)); NB.sel.box.x += dx; NB.sel.box.y += dy; nbDraw(pi); return; }
    if(cur.t==='sh'){ cur.x2 = x; cur.y2 = y; if(e.shiftKey && (cur.k==='rect'||cur.k==='ellipse')){ const d = Math.max(Math.abs(x-cur.x1),Math.abs(y-cur.y1)); cur.x2 = cur.x1+Math.sign(x-cur.x1)*d; cur.y2 = cur.y1+Math.sign(y-cur.y1)*d; } nbOverlay(pi, ctx=>nbDrawItem(ctx, cur)); return; }
    if(cur.t==='tape'){ cur.x = Math.min(cur.sx,x); cur.y = Math.min(cur.sy,y); cur.w = Math.abs(x-cur.sx); cur.h = Math.abs(y-cur.sy); nbOverlay(pi, ctx=>nbDrawItem(ctx, cur)); return; }
    if(cur.laser){ cur.laser.push([x,y,performance.now()]); return; }
  });
  const up = e => { if(e.pointerType==='pen') NB.penDown = false; if(!cur || e.pointerId!==pid) return; const p = NB.doc.pages[pi]; const c = cur; cur = null; if(c._raf){ cancelAnimationFrame(c._raf); } delete c._raf;
    if(c.t==='s'){ if(c.p.length>=6 || c.k!=='hl'){ if(c.p.length<6) c.p.push(c.p[0]+.5, c.p[1]+.5, c.p[2]); nbSnap(pi); delete c.real; delete c.finger; p.items.push(c); nbChanged(pi); } else nbOverlay(pi); return; }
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
function nbEditText(pi, i){ nbCommitText(); const el = document.querySelector('.nb-pg[data-i="'+pi+'"]'), it = NB.doc.pages[pi].items[i]; if(!el || !it) return; NB.editing = {pi, it}; nbDraw(pi);
  const ta = document.createElement('textarea'); ta.className = 'nb-ta'+(it.t==='note'?' note':''); ta.value = it.text||''; const z = NB.zoom, pad = it.t==='note'?12:0;
  Object.assign(ta.style, {left:(it.x*z)+'px', top:(it.y*z)+'px', width:(it.w*z)+'px', minHeight:((it.h||(it.fs||20)*1.6)*z)+'px', fontSize:((it.fs||20)*z)+'px', color:it.c||'#1C2024', padding:(pad*z)+'px', background:it.t==='note'?(it.bg||'#FFE08A'):'transparent'});
  ta.addEventListener('input', ()=>{ ta.style.height = 'auto'; ta.style.height = ta.scrollHeight+'px'; });
  ta.addEventListener('keydown', ev=>{ if(ev.key==='Escape'){ ev.preventDefault(); nbCommitText(); } ev.stopPropagation(); });
  el.querySelector('.nb-dom').appendChild(ta); setTimeout(()=>{ ta.focus(); ta.style.height = ta.scrollHeight+'px'; }, 0); }
function nbCommitText(){ const ed = NB.editing; if(!ed) return; NB.editing = null; const ta = document.querySelector('#nb-root .nb-ta'); const p = NB.doc?.pages[ed.pi]; const it = ed.it;
  if(it && ta){ it.text = ta.value; if(it.t==='text' && !it.text.trim()){ const k = p.items.indexOf(it); if(k>=0) p.items.splice(k,1); } } ta?.remove(); if(p) nbChanged(ed.pi); }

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
        '<button data-a="nbCover">'+mi('palette','sm')+'Umschlag ändern</button><div class="nb-ml nb-auto"><span>Stift &amp; Finger automatisch<small style="display:block;font-weight:500;color:var(--md-on-var)">Stift schreibt · Finger blättert · zwei Finger zoomen · Stifttaste radiert</small></span></div>':'')+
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


/* ---------- nx62: Hell/Dunkel-Schalter, Dateien für Schüler, Kennzahlen als Widget ---------- */
A.themeToggle = () => { pref('theme', isDark() ? 'light' : 'dark'); applyPrefs(); AV_CACHE.clear(); render(); };
{ const _dl = dvList; dvList = function(){ if(isTeacher()) return _dl(); S.ui.dv.sec = 'unterricht'; const dv = S.ui.dv; let list = legacyFiles().concat(drive().filter(x=>!x.trashed && x.kind!=='folder' && !isMine(x))); if(dv.type && dv.type!=='alle') list = list.filter(x=>kindOf(x)===dv.type); return list.sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)); }; }


/* ---------- nx63: Schüler melden Klausuren ihrer Schule (nur Termine, keine Noten) ---------- */
if(!COLS.includes('skl')) COLS.push('skl'); if(!S.d.skl) S.d.skl = [];
EV_COL.skl = '#C24A62'; EV_N.skl = 'Schulklausuren';
const sklFor = () => (data('skl')||[]).filter(x=>isTeacher() ? byId('students',x.studentId) : x.studentId===S.session?.id);
{ const _ev = events; events = function(){ const t = isTeacher(); const ev = _ev();
    sklFor().filter(x=>!t || x.ack).forEach(x=>{ const s = byId('students',x.studentId); ev.push({date:x.date, kind:'skl', color:'#C24A62', title:'Schulklausur'+(t&&s?' · '+s.name:'')+': '+(x.fach||'')+(x.title?' – '+x.title:''), sub:(x.ack?'zur Kenntnis genommen':'neu gemeldet')+(x.note?' · '+x.note:''), id:x.id, link:'skl'}); });
    return ev; }; }
{ const _ce = A.calEv; A.calEv = el => { if(el.dataset.k==='skl') return A.sklOpen(el); return _ce(el); }; }
const sklPending = () => { if(!isTeacher()) return ''; const n = sklFor().filter(x=>!x.ack); return n.length ? '<div class="skl-p" data-a="sklList"><span class="skl-dot"></span><b>'+n.length+' neue Schulklausur'+(n.length>1?'en':'')+'</b><small>Zur Kenntnis nehmen</small></div>' : ''; };
M.sklNew = d => ({ title:'Klausur an deiner Schule melden', body:
  '<p class="muted small" style="margin:0 0 12px">Trag ein, wann du in der Schule eine Klausur oder Arbeit schreibst. Deine Lehrkraft sieht den Termin im Kalender und kann dich gezielt vorbereiten.</p>'+
  fld('Fach', segF('fach', d.fach, ['Mathe','Deutsch','Englisch','Biologie','Physik','Chemie','Geschichte','Erdkunde','Sonstiges']))+
  fld('Datum', '<input class="inp" type="date" data-k="date" value="'+esc(d.date)+'" min="'+today()+'">')+
  fld('Thema (optional)', inp('title', d.title, 'placeholder="z. B. Bruchrechnung"'))+
  fld('Notiz (optional)', inp('note', d.note, 'placeholder="z. B. Seiten 40–52"')),
  foot:'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="sklSave">Melden</button>' });
A.sklNew = () => openM('sklNew', {fach:'Mathe', date:addDays(today(),7), title:'', note:''});
A.sklSave = async () => { const d = S.m.d; if(!d.date) return toast('Bitte ein Datum wählen.'); const sid = S.session.id;
  if(await save('skl', uid(), {studentId:sid, fach:d.fach, date:d.date, title:(d.title||'').trim(), note:(d.note||'').trim(), ack:false, at:Date.now()})){
    notify('teacher', (me()?.name||'Ein Schüler')+' hat eine Klausur gemeldet: '+d.fach+' am '+fmt(d.date), 'anfragen', 'exam'); closeM(); toast('Klausur gemeldet – deine Lehrkraft wird benachrichtigt'); } };
M.sklView = d => { const x = byId('skl', d.id); if(!x) return {title:'Klausur', body:'<p>Nicht gefunden.</p>'}; const s = byId('students', x.studentId); const t = isTeacher();
  return { title:'Schulklausur: '+esc(x.fach||''), body:
    '<div class="skl-v"><div>'+dbox(x.date,'#C24A62')+'</div><div><b>'+esc(x.fach||'')+(x.title?' – '+esc(x.title):'')+'</b><span class="muted small">'+fmt(x.date)+' · gemeldet von '+esc(s?.name||'')+'</span>'+(x.note?'<p>'+esc(x.note)+'</p>':'')+
    '<span class="skl-st '+(x.ack?'ok':'new')+'">'+(x.ack?'Zur Kenntnis genommen':'Noch nicht bestätigt')+'</span></div></div>',
    foot:(t && !x.ack ? '<button class="btn primary" data-a="sklAck" data-id="'+esc(x.id)+'">Zur Kenntnis nehmen</button>' : '')+((t || !x.ack) ? '<button class="btn bad" data-a="sklDel" data-id="'+esc(x.id)+'">Löschen</button>' : '')+'<button class="btn ghost" data-a="closeM">Schließen</button>' }; };
A.sklOpen = el => openM('sklView', {id:el.dataset.id});
A.sklAck = async el => { const x = byId('skl', el.dataset.id); if(!x) return; if(await save('skl', x.id, {...strip(x), ack:true, ackAt:Date.now()})){ notify(x.studentId, 'Deine Lehrkraft hat die '+x.fach+'-Klausur am '+fmt(x.date)+' zur Kenntnis genommen', 'kalender', 'exam'); closeM(); toast('Zur Kenntnis genommen'); } };
A.sklDel = el => { const id = el.dataset.id; ask('Gemeldete Klausur löschen?', 'Der Termin verschwindet aus dem Kalender.', async () => { if(await del('skl', id)){ closeM(); toast('Gelöscht'); } }, 'Löschen'); };
A.sklList = () => { const n = sklFor().filter(x=>!x.ack).sort((a,b)=>a.date.localeCompare(b.date))[0]; S.ui.rqF = 'open'; S.ui.rqSel = n ? 'skl:'+n.id : null; if(S.route!=='anfragen') location.hash = 'anfragen'; else render(); };

const SXT = {"start": ["#6B7280", "#2B2F36", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M224,120v96a8,8,0,0,1-8,8H160a8,8,0,0,1-8-8V164a4,4,0,0,0-4-4H108a4,4,0,0,0-4,4v52a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V120a16,16,0,0,1,4.69-11.31l80-80a16,16,0,0,1,22.62,0l80,80A16,16,0,0,1,224,120Z\"/></g>"], "kurse": ["#5A6BC8", "#2B3786", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M176,207.24a119,119,0,0,0,16-7.73V240a8,8,0,0,1-16,0Zm11.76-88.43-56-29.87a8,8,0,0,0-7.52,14.12L171,128l17-9.06Zm64-29.87-120-64a8,8,0,0,0-7.52,0l-120,64a8,8,0,0,0,0,14.12L32,117.87v48.42a15.91,15.91,0,0,0,4.06,10.65C49.16,191.53,78.51,216,128,216a130,130,0,0,0,48-8.76V130.67L171,128l-43,22.93L43.83,106l0,0L25,96,128,41.07,231,96l-18.78,10-.06,0L188,118.94a8,8,0,0,1,4,6.93v73.64a115.63,115.63,0,0,0,27.94-22.57A15.91,15.91,0,0,0,224,166.29V117.87l27.76-14.81a8,8,0,0,0,0-14.12Z\"/></g>"], "kursmappe": ["#D47D5E", "#93402C", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M232,48H168a32,32,0,0,0-32,32v87.73a8.17,8.17,0,0,1-7.47,8.25,8,8,0,0,1-8.53-8V80A32,32,0,0,0,88,48H24a8,8,0,0,0-8,8V200a8,8,0,0,0,8,8H96a24,24,0,0,1,24,23.94,7.9,7.9,0,0,0,5.12,7.55A8,8,0,0,0,136,232a24,24,0,0,1,24-24h72a8,8,0,0,0,8-8V56A8,8,0,0,0,232,48ZM208,168H168.27a8.17,8.17,0,0,1-8.25-7.47,8,8,0,0,1,8-8.53h39.73a8.17,8.17,0,0,1,8.25,7.47A8,8,0,0,1,208,168Zm0-32H168.27a8.17,8.17,0,0,1-8.25-7.47,8,8,0,0,1,8-8.53h39.73a8.17,8.17,0,0,1,8.25,7.47A8,8,0,0,1,208,136Zm0-32H168.27A8.17,8.17,0,0,1,160,96.53,8,8,0,0,1,168,88h39.73A8.17,8.17,0,0,1,216,95.47,8,8,0,0,1,208,104Z\"/></g>"], "aufgaben": ["#74C29A", "#2F8A68", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M208,32H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32Zm-34.34,77.66-56,56a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32Z\"/></g>"], "klausuren": ["#5AA382", "#1F5F48", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M96,113.89,107.06,136H84.94ZM232,56V216a8,8,0,0,1-11.58,7.16L192,208.94l-28.42,14.22a8,8,0,0,1-7.16,0L128,208.94,99.58,223.16a8,8,0,0,1-7.16,0L64,208.94,35.58,223.16A8,8,0,0,1,24,216V56A16,16,0,0,1,40,40H216A16,16,0,0,1,232,56ZM135.16,156.42l-32-64a8,8,0,0,0-14.32,0l-32,64a8,8,0,0,0,14.32,7.16L76.94,152h38.12l5.78,11.58a8,8,0,1,0,14.32-7.16ZM208,128a8,8,0,0,0-8-8H184V104a8,8,0,0,0-16,0v16H152a8,8,0,0,0,0,16h16v16a8,8,0,0,0,16,0V136h16A8,8,0,0,0,208,128Z\"/></g>"], "fortschritt": ["#6699D1", "#2A5596", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40ZM200,192H56a8,8,0,0,1-8-8V72a8,8,0,0,1,16,0v76.69l34.34-34.35a8,8,0,0,1,11.32,0L128,132.69,172.69,88H144a8,8,0,0,1,0-16h48a8,8,0,0,1,8,8v48a8,8,0,0,1-16,0V99.31l-50.34,50.35a8,8,0,0,1-11.32,0L104,131.31l-40,40V176H200a8,8,0,0,1,0,16Z\"/></g>"], "kalender": ["#CF6A7A", "#862C42", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M208,32H184V24a8,8,0,0,0-16,0v8H88V24a8,8,0,0,0-16,0v8H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM84,184a12,12,0,1,1,12-12A12,12,0,0,1,84,184Zm44,0a12,12,0,1,1,12-12A12,12,0,0,1,128,184Zm0-40a12,12,0,1,1,12-12A12,12,0,0,1,128,144Zm44,40a12,12,0,1,1,12-12A12,12,0,0,1,172,184Zm0-40a12,12,0,1,1,12-12A12,12,0,0,1,172,144Zm36-64H48V48H72v8a8,8,0,0,0,16,0V48h80v8a8,8,0,0,0,16,0V48h24Z\"/></g>"], "nachrichten": ["#957CD4", "#4F3696", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M128,24A104,104,0,0,0,36.18,176.88L24.83,210.93a16,16,0,0,0,20.24,20.24l34.05-11.35A104,104,0,1,0,128,24ZM84,140a12,12,0,1,1,12-12A12,12,0,0,1,84,140Zm44,0a12,12,0,1,1,12-12A12,12,0,0,1,128,140Zm44,0a12,12,0,1,1,12-12A12,12,0,0,1,172,140Z\"/></g>"], "dateien": ["#DDB25A", "#9C6C1C", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M232,88V200.89A15.13,15.13,0,0,1,216.89,216H40a16,16,0,0,1-16-16V64A16,16,0,0,1,40,48H93.33a16.12,16.12,0,0,1,9.6,3.2L130.67,72H216A16,16,0,0,1,232,88Z\"/></g>"], "dokumente": ["#6A8FD5", "#2C4A9C", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,176H96a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Zm0-32H96a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Zm-8-56V44l44,44Z\"/></g>"], "schueler": ["#58AEA4", "#1C6862", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M64.12,147.8a4,4,0,0,1-4,4.2H16a8,8,0,0,1-7.8-6.17,8.35,8.35,0,0,1,1.62-6.93A67.79,67.79,0,0,1,37,117.51a40,40,0,1,1,66.46-35.8,3.94,3.94,0,0,1-2.27,4.18A64.08,64.08,0,0,0,64,144C64,145.28,64,146.54,64.12,147.8Zm182-8.91A67.76,67.76,0,0,0,219,117.51a40,40,0,1,0-66.46-35.8,3.94,3.94,0,0,0,2.27,4.18A64.08,64.08,0,0,1,192,144c0,1.28,0,2.54-.12,3.8a4,4,0,0,0,4,4.2H240a8,8,0,0,0,7.8-6.17A8.33,8.33,0,0,0,246.17,138.89Zm-89,43.18a48,48,0,1,0-58.37,0A72.13,72.13,0,0,0,65.07,212,8,8,0,0,0,72,224H184a8,8,0,0,0,6.93-12A72.15,72.15,0,0,0,157.19,182.07Z\"/></g>"], "notizen": ["#DB955C", "#9A4F21", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M227.32,73.37,182.63,28.69a16,16,0,0,0-22.63,0L36.69,152A15.86,15.86,0,0,0,32,163.31V208a16,16,0,0,0,16,16H216a8,8,0,0,0,0-16H115.32l112-112A16,16,0,0,0,227.32,73.37ZM192,108.69,147.32,64l24-24L216,84.69Z\"/></g>"], "profil": ["#7B8FE8", "#4A5BC4", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M230.93,220a8,8,0,0,1-6.93,4H32a8,8,0,0,1-6.92-12c15.23-26.33,38.7-45.21,66.09-54.16a72,72,0,1,1,73.66,0c27.39,8.95,50.86,27.83,66.09,54.16A8,8,0,0,1,230.93,220Z\"/></g>"], "sicherheit": ["#B4B9C1", "#6B7280", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M208,80H176V56a48,48,0,0,0-96,0V80H48A16,16,0,0,0,32,96V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V96A16,16,0,0,0,208,80ZM96,56a32,32,0,0,1,64,0V80H96Z\"/></g>"], "darstellung": ["#B49AEE", "#7454C9", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M200.77,53.89A103.27,103.27,0,0,0,128,24h-1.07A104,104,0,0,0,24,128c0,43,26.58,79.06,69.36,94.17A32,32,0,0,0,136,192a16,16,0,0,1,16-16h46.21a31.81,31.81,0,0,0,31.2-24.88,104.43,104.43,0,0,0,2.59-24A103.28,103.28,0,0,0,200.77,53.89ZM84,168a12,12,0,1,1,12-12A12,12,0,0,1,84,168Zm0-56a12,12,0,1,1,12-12A12,12,0,0,1,84,112Zm44-24a12,12,0,1,1,12-12A12,12,0,0,1,128,88Zm44,24a12,12,0,1,1,12-12A12,12,0,0,1,172,112Z\"/></g>"], "bedienung": ["#7FA6EE", "#3E62C9", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M32,80a8,8,0,0,1,8-8H77.17a28,28,0,0,1,53.66,0H216a8,8,0,0,1,0,16H130.83a28,28,0,0,1-53.66,0H40A8,8,0,0,1,32,80Zm184,88H194.83a28,28,0,0,0-53.66,0H40a8,8,0,0,0,0,16H141.17a28,28,0,0,0,53.66,0H216a8,8,0,0,0,0-16Z\"/></g>"], "mitteilungen": ["#EE8A97", "#C24A62", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M168,224a8,8,0,0,1-8,8H96a8,8,0,1,1,0-16h64A8,8,0,0,1,168,224Zm53.81-48.06C216.25,166.38,208,139.33,208,104a80,80,0,1,0-160,0c0,35.34-8.26,62.38-13.81,71.94A16,16,0,0,0,48,200H208a16,16,0,0,0,13.8-24.06Z\"/></g>"], "daten": ["#B4B9C1", "#6B7280", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M128,24C74.17,24,32,48.6,32,80v96c0,31.4,42.17,56,96,56s96-24.6,96-56V80C224,48.6,181.83,24,128,24Zm80,104c0,9.62-7.88,19.43-21.61,26.92C170.93,163.35,150.19,168,128,168s-42.93-4.65-58.39-13.08C55.88,147.43,48,137.62,48,128V111.36c17.06,15,46.23,24.64,80,24.64s62.94-9.68,80-24.64Zm-21.61,74.92C170.93,211.35,150.19,216,128,216s-42.93-4.65-58.39-13.08C55.88,195.43,48,185.62,48,176V159.36c17.06,15,46.23,24.64,80,24.64s62.94-9.68,80-24.64V176C208,185.62,200.12,195.43,186.39,202.92Z\"/></g>"], "einstellungen": ["#7FA6EE", "#3E62C9", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M32,80a8,8,0,0,1,8-8H77.17a28,28,0,0,1,53.66,0H216a8,8,0,0,1,0,16H130.83a28,28,0,0,1-53.66,0H40A8,8,0,0,1,32,80Zm184,88H194.83a28,28,0,0,0-53.66,0H40a8,8,0,0,0,0,16H141.17a28,28,0,0,0,53.66,0H216a8,8,0,0,0,0-16Z\"/></g>"], "lernstand": ["#7DB8E8", "#3B6FC2", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40ZM200,192H56a8,8,0,0,1-8-8V72a8,8,0,0,1,16,0v76.69l34.34-34.35a8,8,0,0,1,11.32,0L128,132.69,172.69,88H144a8,8,0,0,1,0-16h48a8,8,0,0,1,8,8v48a8,8,0,0,1-16,0V99.31l-50.34,50.35a8,8,0,0,1-11.32,0L104,131.31l-40,40V176H200a8,8,0,0,1,0,16Z\"/></g>"], "benutzer": ["#7ECDC4", "#2E8D88", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M64.12,147.8a4,4,0,0,1-4,4.2H16a8,8,0,0,1-7.8-6.17,8.35,8.35,0,0,1,1.62-6.93A67.79,67.79,0,0,1,37,117.51a40,40,0,1,1,66.46-35.8,3.94,3.94,0,0,1-2.27,4.18A64.08,64.08,0,0,0,64,144C64,145.28,64,146.54,64.12,147.8Zm182-8.91A67.76,67.76,0,0,0,219,117.51a40,40,0,1,0-66.46-35.8,3.94,3.94,0,0,0,2.27,4.18A64.08,64.08,0,0,1,192,144c0,1.28,0,2.54-.12,3.8a4,4,0,0,0,4,4.2H240a8,8,0,0,0,7.8-6.17A8.33,8.33,0,0,0,246.17,138.89Zm-89,43.18a48,48,0,1,0-58.37,0A72.13,72.13,0,0,0,65.07,212,8,8,0,0,0,72,224H184a8,8,0,0,0,6.93-12A72.15,72.15,0,0,0,157.19,182.07Z\"/></g>"], "anfragen": ["#C08A56", "#7A4A22", "#fff", "<g transform=\"scale(.09375)\"><path d=\"M208,32H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32Zm0,176H48V168H76.69L96,187.32A15.89,15.89,0,0,0,107.31,192h41.38A15.86,15.86,0,0,0,160,187.31L179.31,168H208v40Z\"/></g>"]};
/* ---------- nx64: App-Icons im Apple-Stil (Squircle, Ton-in-Ton-Verlauf, klares Symbol) ---------- */
sxSvg = function(k, cls=''){ const d = SXT[k] || SXT.start; const [a,b,fg,g] = d; const kk = SXT[k]?k:'start'; const id = 'sxg-'+kk;
  const dark = fg!=='#fff';
  return '<svg class="sx sxa '+cls+'" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient>'+
    '<radialGradient id="'+id+'h" cx=".25" cy=".1" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></radialGradient>'+
    '<linearGradient id="'+id+'p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="'+(dark?.45:.2)+'"/><stop offset="1" stop-color="#fff" stop-opacity="'+(dark?.18:.04)+'"/></linearGradient></defs>'+
    '<rect width="64" height="64" rx="15" fill="url(#'+id+')"/><rect width="64" height="64" rx="15" fill="url(#'+id+'h)"/>'+
    '<rect x="10" y="10" width="44" height="44" rx="13" fill="url(#'+id+'p)" stroke="#fff" stroke-opacity="'+(dark?.5:.22)+'" stroke-width="1"/>'+
    '<g transform="translate(15 16.2) scale(1.4)" fill="#000" opacity=".16">'+g+'</g><g transform="translate(15 15) scale(1.4)" fill="'+fg+'">'+g+'</g>'+
    '<rect x=".5" y=".5" width="63" height="63" rx="14.5" fill="none" stroke="#fff" stroke-opacity=".22"/></svg>'; };



appIcon = function(k){ return sxSvg(k, 'ai app-ic'); };


/* ---------- nx65: Kurse in Hausaufgaben ---------- */
const allCourses = () => (data('courses')||[]).slice().sort((a,b)=>String(a.fach||'').localeCompare(String(b.fach||''),'de') || String(a.title).localeCompare(String(b.title),'de'));
{ const mh2 = M.hw; M.hw = d => { if(!Array.isArray(d.courseIds)) d.courseIds = []; const r = mh2(d); const cs = allCourses(); if(!isTeacher() || !cs.length) return r;
    const q = (d.cQ||'').toLowerCase(); const fl = cs.filter(c=>!q || (c.title+' '+(c.fach||'')).toLowerCase().includes(q) || d.courseIds.includes(c.id));
    r.body += '<div class="fld hwc"><span>Kurse zur Bearbeitung'+(d.courseIds.length?' · '+d.courseIds.length+' gewählt':'')+'</span><input class="inp" data-k="cQ" value="'+esc(d.cQ||'')+'" placeholder="Kurs suchen …"><div class="hwc-l">'+
      fl.slice(0,40).map(c=>'<button type="button" class="hwc-c'+(d.courseIds.includes(c.id)?' on':'')+'" data-a="multiToggle" data-k="courseIds" data-v="'+esc(c.id)+'">'+sxSvg('kurse','hwc-ic')+'<span><b>'+esc(c.title)+'</b><small>'+esc(c.fach||'')+' · '+((c.lessons||[]).length)+' Blätter</small></span>'+(d.courseIds.includes(c.id)?mi('check','sm'):'')+'</button>').join('')+'</div><small>Die Schüler sehen die Kurse direkt bei der Hausaufgabe und können sie öffnen.</small></div>';
    return r; }; }
document.addEventListener('input', e => { if(e.target.dataset?.k==='cQ' && S.m?.type==='hw'){ S.m.d.cQ = e.target.value; clearTimeout(window.__cq); window.__cq = setTimeout(()=>{ rerenderM(); const i = document.querySelector('#modal [data-k=cQ]'); if(i){ i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); } });
async function hwCourseAccess(d){ for(const cid of (d.courseIds||[])){ const c = byId('courses', cid); if(!c || !(c.studentIds||[]).length) continue; const add = d.studentIds.filter(id=>!c.studentIds.includes(id)); if(add.length) await save('courses', c.id, {...strip(c), studentIds:[...c.studentIds, ...add]}); } }
function hwCourseChips(h){ const cs = (h.courseIds||[]).map(id=>byId('courses',id)).filter(Boolean); if(!cs.length) return '';
  return '<div class="hwc-chips"><span>Kurse dazu</span>'+cs.map(c=>'<a class="hwc-chip" href="#" data-a="openCourseId" data-id="'+esc(c.id)+'">'+sxSvg('kurse','hwc-ic')+esc(c.title)+mi('chevron_right','sm')+'</a>').join('')+'</div>'; }
A.openCourseId = (el, ev) => { ev?.preventDefault?.(); A.openCourse(el); };


/* ---------- nx66: Rechtsklick überall ---------- */
{ const _ci2 = ctxItems; ctxItems = function(el){ if(el.closest?.('#nb-root,#modal,.nx-cm')) return []; const t = isTeacher(); let r = _ci2(el); const it = []; const add = (icon, label, a, data={}, cls='') => it.push({icon, label, a, data, cls}); const sep = () => it.length && it[it.length-1].a!=='-' && it.push({a:'-'});
    if(!r.length){ const g = el.closest('[data-a]'); const a = g?.dataset.a, id = g?.dataset.id;
      if(a==='nbOpen' && id){ const x = dItem(id); add('open_in_new','Öffnen','nbOpen',{id}); if(x && (isMine(x)||t)){ add('person_add','Freigeben','dvShare',{id}); add('edit','Umbenennen','dvRename',{id}); sep(); add('delete','In den Papierkorb','dvTrash',{id},'bad'); } }
      else if(a==='nbQuick') add('add','Notizbuch mit dieser Vorlage','nbQuick',{t:g.dataset.t});
      else if(a==='openCourseId' || a==='catFach') { if(id) add('open_in_new','Kurs öffnen','openCourse',{id}); }
      else if(a==='sklList' && t) add('done_all' in MS?'done_all':'check','Gemeldete Klausur ansehen','sklList');
      else if(a==='nbF' || a==='docOwnSet' || a==='dvSec') add('open_in_new','Öffnen',a,{...g.dataset});
    }
    if(!r.length && !it.length){ // freie Fläche: passende „Neu“-Aktionen
      if(t){ const R = S.route; const pri = {kursmappe:['newEntry','newHw'], klausuren:['newExam'], kalender:['newTermin','newExam'], kurse:['newCourse'], schueler:['newStud','newGroup'], notizen:['nbNewOpen'], dokumente:['docNew'], nachrichten:['newChat'], dateien:['newMenu']}[R] || [];
        const L = {newEntry:['edit_note' in MS?'edit_note':'edit','Stunde eintragen'], newHw:['assignment','Hausaufgabe aufgeben'], newExam:['quiz','Klausur eintragen'], newTermin:['event' in MS?'event':'calendar_month','Termin anlegen'], newCourse:['school','Kurs erstellen'], newStud:['person_add','Schüler anlegen'], newGroup:['groups' in MS?'groups':'group','Lerngruppe anlegen'], nbNewOpen:['add','Neues Notizbuch'], docNew:['description','Neues Dokument'], newChat:['chat','Neuer Chat'], newMenu:['upload' in MS?'upload':'add','Neu / Hochladen']};
        const all = [...new Set([...pri, 'newEntry','newHw','newExam','newTermin','newChat','nbNewOpen'])];
        all.forEach((k,i)=>{ if(i===pri.length && pri.length) sep(); add(L[k][0], L[k][1], k, k==='docNew'?{t:'leer'}:{}); }); }
      else { if(S.route==='kalender') add('add','Klausur melden','sklNew'); add('chat','Nachricht an die Lehrkraft','newChat'); }
    }
    return r.length ? r : it; }; }


function nbPanStart(e){ const sc = document.getElementById('nb-scroll'); if(!sc) return; const id = e.pointerId; let lx = e.clientX, ly = e.clientY, vx = 0, vy = 0, lt = performance.now();
  const mv = ev => { if(ev.pointerId!==id || NB.pinch) return; const dx = ev.clientX-lx, dy = ev.clientY-ly; sc.scrollLeft -= dx; sc.scrollTop -= dy; const now = performance.now(), dt = Math.max(1, now-lt); vx = dx/dt; vy = dy/dt; lx = ev.clientX; ly = ev.clientY; lt = now; };
  const end = ev => { if(ev.pointerId!==id) return; window.removeEventListener('pointermove', mv, true); window.removeEventListener('pointerup', end, true); window.removeEventListener('pointercancel', end, true);
    let f = 0; const glide = () => { if(Math.abs(vx)+Math.abs(vy) < .02 || f++>60) return; sc.scrollLeft -= vx*16; sc.scrollTop -= vy*16; vx *= .92; vy *= .92; requestAnimationFrame(glide); }; requestAnimationFrame(glide); };
  window.addEventListener('pointermove', mv, true); window.addEventListener('pointerup', end, true); window.addEventListener('pointercancel', end, true); }


document.addEventListener('change', async e => { const a = e.target.dataset?.a; if((a!=='nbCoverUp' && a!=='nbCoverUp2') || !e.target.files?.[0]) return; const f = e.target.files[0]; if(f.size>10*1024*1024) return toast('Bild ist größer als 10 MB.');
  toast('Bild wird hochgeladen …'); try{ const up = await KD.uploadFile(f); const v = 'img:'+up.path; if(a==='nbCoverUp' && S.m){ S.m.d.cover = v; rerenderM(); } else if(NB.doc){ NB.doc.cover = v; nbDirty(); nbPopRender(); } toast('Umschlag gesetzt'); }catch(err){ toast('Upload fehlgeschlagen.'); } });


/* ---------- nx67: Handy – Tab-Leiste, Liste/Detail, Zurück-Knopf ---------- */
const isMob = () => innerWidth <= 900;
const MOB_LD = ['kursmappe','klausuren','fortschritt','schueler','profil','einstellungen'];
{ const _r = render; render = function(){ _r.apply(this, arguments); try{ mobileAfter(); }catch(e){ console.error(e); } }; }
function mobileAfter(){ const nx = document.querySelector('#app .nx2'); if(!nx) return;
  document.querySelector('#app .m-tabs')?.remove();
  const b = badges(); const nb = unread();
  const tabs = [['start','Start'],['kursmappe', isTeacher()?'Unterricht':'Unterricht'],['kalender','Kalender'],['nachrichten','Chat']];
  nx.insertAdjacentHTML('beforeend', '<nav class="m-tabs" aria-label="Hauptnavigation">'+tabs.map(([k,l])=>'<a href="#'+k+'" class="m-tab'+(S.route===k?' on':'')+'">'+sxSvg(k,'m-ic')+'<span>'+l+'</span>'+((k==='nachrichten'&&nb)||(k==='kursmappe'&&b.kursmappe)?'<i>'+(k==='nachrichten'?nb:b.kursmappe)+'</i>':'')+'</a>').join('')+
    '<button class="m-tab'+(S.ui.drawer?' on':'')+'" data-a="drawer"><svg class="sx sxa sxl m-ic" viewBox="0 0 64 64" aria-hidden="true"><rect x="2" y="2" width="60" height="60" rx="18" fill="#EEF0F4"/><g fill="#fff" stroke="#1C2024" stroke-width="2.4"><rect x="15" y="15" width="14" height="14" rx="4"/><rect x="35" y="15" width="14" height="14" rx="4"/><rect x="15" y="35" width="14" height="14" rx="4"/><rect x="35" y="35" width="14" height="14" rx="4" fill="#FFD98A"/></g><rect x="2" y="2" width="60" height="60" rx="18" fill="none" stroke="#1C2024" stroke-width="2.4"/></svg><span>Mehr</span></button></nav>');
  const g = document.querySelector('#app .chat.gc'); if(!g) return;
  const ld = MOB_LD.includes(S.route) || g.classList.contains('gac');
  g.classList.toggle('m-ld', ld); g.classList.toggle('m-det', ld && !!S.ui.mDet);
  if(ld && S.ui.mDet){ const m = g.querySelector('.gc-m, .ac-in'); if(m && !m.querySelector('.m-back')) m.insertAdjacentHTML('afterbegin', '<button class="m-back" data-a="mBack">'+mi('arrow_back','sm')+'<span>Zurück</span></button>'); } }
A.mBack = () => { S.ui.mDet = false; render(); document.querySelector('#app .gc-l')?.scrollTo?.(0,0); };
document.addEventListener('click', e => { if(!isMob()) return; const g = e.target.closest('#app .chat.gc'); if(!g) return; if(!(MOB_LD.includes(S.route) || g.classList.contains('gac'))) return;
  const it = e.target.closest('.gc-l .gc-i, .ac-side .ac-si, .ac-side .ac-me, .gc-l .tabulator-row'); if(it && !it.closest('.m-back')) S.ui.mDet = true; }, true);
window.addEventListener('hashchange', () => { S.ui.mDet = false; S.ui.drawer = false; });
{ let lw = innerWidth; window.addEventListener('resize', () => { if((lw<=900) !== (innerWidth<=900)){ lw = innerWidth; render(); } }); }


/* ---------- nx68: Scroll-Position bei jedem Neuzeichnen behalten (kein Springen) ---------- */
const SCROLL_SEL = ['.mn','.gc-l','.gc-ls','.gc-m','.gx-b','.ss','.ss-side','.ac-in','.ac-side','.gc-msgs','.dh','.nbl','.tabulator-tableholder','.fc-scroller','.ss-wl','.rl'];
{ const _r2 = render; render = function(){ const app = document.getElementById('app'); const saved = []; let chatBottom = false, route = S.route;
    if(app && app.firstElementChild){ SCROLL_SEL.forEach(sel => app.querySelectorAll(sel).forEach((el,i) => { if(el.scrollTop || el.scrollLeft) saved.push([sel, i, el.scrollTop, el.scrollLeft]); }));
      const cm = app.querySelector('.gc-msgs'); if(cm) chatBottom = cm.scrollHeight - cm.scrollTop - cm.clientHeight < 40; }
    const prevRoute = render.__route; render.__route = route; const prevKey = render.__key; const key = route+'|'+(S.ui.course||'')+'|'+(S.ui.chat||'')+'|'+(S.ui.mDet?1:0);
    _r2.apply(this, arguments); render.__key = key;
    if(!app || prevRoute!==route) return;
    const sameView = prevKey===key;
    saved.forEach(([sel,i,t,l]) => { const el = app.querySelectorAll(sel)[i]; if(!el) return; if(!sameView && /gc-m|gx-b|ac-in/.test(sel)) return; el.scrollTop = t; el.scrollLeft = l; });
    const cm = app.querySelector('.gc-msgs'); if(cm && (chatBottom || !sameView)) cm.scrollTop = cm.scrollHeight; }; }


/* ---------- nx69: Hausaufgaben-Striche ---------- */
const striche = sid => (byId('students', sid)?.striche || []).slice().sort((a,b)=>b.at-a.at);
async function strichAdd(sid, note, hwId){ const st = byId('students', sid); if(!st) return; const list = [...(st.striche||[]), {id:uid(), at:Date.now(), note:note||'', hwId:hwId||null}];
  if(await save('students', sid, {...strip(st), striche:list})){ notify(sid, 'Du hast einen Hausaufgaben-Strich bekommen'+(note?': '+note:''), 'fortschritt', 'hw'); toast('Strich für '+st.name+' vergeben ('+list.length+')'); } }
A.strichAdd = el => { const sid = el.dataset.s, hw = el.dataset.hw ? byId('homework', el.dataset.hw) : null; openM('strich', {sid, hwId:hw?.id||'', note: hw ? 'Hausaufgabe '+(hw.fach||'')+' vom '+fmt(hw.due)+' nicht gemacht' : 'Hausaufgabe nicht gemacht'}); };
M.strich = d => { const st = byId('students', d.sid); return { title:'Hausaufgaben-Strich für '+esc(st?.name||''), body:
  '<p class="muted small" style="margin:0 0 12px">Bisher '+striche(d.sid).length+' Strich'+(striche(d.sid).length===1?'':'e')+'. '+esc(st?.name||'')+' wird benachrichtigt und sieht den Strich im Fortschritt.</p>'+
  fld('Grund', '<input class="inp" data-k="note" value="'+esc(d.note)+'">'),
  foot:'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="strichSave">Strich vergeben</button>' }; };
A.strichSave = async () => { const d = S.m.d; closeM(); await strichAdd(d.sid, d.note, d.hwId); };
A.strichDel = el => { const sid = el.dataset.s, id = el.dataset.id; ask('Strich entfernen?', 'Der Hausaufgaben-Strich wird gelöscht.', async () => { const st = byId('students', sid); if(await save('students', sid, {...strip(st), striche:(st.striche||[]).filter(x=>x.id!==id)})) toast('Strich entfernt'); }, 'Entfernen'); };
function strichCard(s){ const l = striche(s.id), t = isTeacher();
  return '<section class="u-card st-card"><div class="st-hd"><b>Hausaufgaben-Striche</b><span class="st-n'+(l.length>=3?' warn':'')+'">'+l.length+'</span>'+(t?'<button class="nx-btn outlined sm" data-a="strichAdd" data-s="'+esc(s.id)+'">'+mi('add','sm')+'Strich</button>':'')+'</div>'+
    '<div class="st-bar">'+Array.from({length:Math.max(5,l.length)},(_,i)=>'<i class="'+(i<l.length?'on':'')+'"></i>').join('')+'</div>'+
    (l.length?'<div class="st-l">'+l.slice(0,8).map(x=>'<div class="st-r"><span>'+fmt(new Date(x.at).toISOString().slice(0,10))+'</span><em>'+esc(x.note||'Hausaufgabe nicht gemacht')+'</em>'+(t?'<button class="nx-ib sm" data-a="strichDel" data-s="'+esc(s.id)+'" data-id="'+esc(x.id)+'" aria-label="Strich entfernen">'+mi('close','sm')+'</button>':'')+'</div>').join('')+'</div>':'<p class="muted small" style="margin:6px 0 0">Keine Striche – super!</p>')+'</section>'; }
{ const _pd = progDetail; progDetail = function(s){ const h = _pd(s); return h.replace(/(<\/div>\s*)$/, strichCard(s)+'$1'); }; }
{ const _mr = M.review; M.review = d => { const r = _mr(d); const h = byId('homework', d.id); if(!isTeacher() || !h) return r;
    r.body += '<div class="st-rev"><div class="st-hd"><b>Hausaufgaben-Striche</b></div>'+(h.studentIds||[]).map(id=>{ const st = byId('students', id); if(!st) return ''; const done = isDone(h.id, id);
      return '<div class="st-rr">'+ava(st,'sm')+'<span><b>'+esc(st.name)+'</b><small>'+(done?'erledigt':'nicht erledigt')+' · '+striche(id).length+' Striche</small></span>'+(done?'':'<button class="nx-btn outlined sm" data-a="strichAdd" data-s="'+esc(id)+'" data-hw="'+esc(h.id)+'">'+mi('add','sm')+'Strich</button>')+'</div>'; }).join('')+'</div>';
    return r; }; }
{ const _ci3 = ctxItems; ctxItems = function(el){ const r = _ci3(el); if(!isTeacher() || !r.length) return r; const u = el.closest?.('[data-uid],[data-a=goUser],[data-a=pgSel],[data-a=clSel]'); const sid = u?.dataset.uid || u?.dataset.id || u?.dataset.s;
    if(sid && byId('students', sid)) r.push({a:'-'}, {icon:'remove' in MS?'remove':'add', label:'Hausaufgaben-Strich geben', a:'strichAdd', data:{s:sid}}); return r; }; }


/* ---------- nx70: Ordner (Farbe & Motiv), Mehrfachauswahl, Ziehen & Ablegen ---------- */
const FOLD_COL = [['#7FA6EE','#3E62C9','Blau'],['#7ECDC4','#2E8D88','Petrol'],['#74C29A','#2F8A68','Grün'],['#F1CF7A','#D29A2E','Gelb'],['#F1B07A','#D0703A','Orange'],['#EE8A97','#C24A62','Rosé'],['#B49AEE','#7454C9','Violett'],['#B4B9C1','#6B7280','Grau'],['#6B7280','#2B2F36','Graphit']];
const FOLD_MOT = ['Studying','BookLover','Calculator','Science','Hello','Gardening','Music','ArtLover','Programming','Presentation','Trip','TakingNotes'];
function folderSvg(x, size){ const c = FOLD_COL.find(f=>f[1]===x?.color) || FOLD_COL[0]; const id = 'fd'+Math.random().toString(36).slice(2,7); const mot = x?.motif && (window.NX_UD||{})[x.motif];
  return '<svg class="fold-svg" viewBox="0 0 120 96" width="'+(size||28)+'" height="'+Math.round((size||28)*.8)+'" aria-hidden="true"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+c[0]+'"/><stop offset="1" stop-color="'+c[1]+'"/></linearGradient></defs>'+
    '<path d="M8 14a10 10 0 0 1 10-10h26c4 0 6 1.5 9 4.5l4 4c2 2 4 3 7 3h38a10 10 0 0 1 10 10v6H8z" fill="'+c[1]+'"/>'+
    '<rect x="6" y="24" width="108" height="68" rx="11" fill="url(#'+id+')"/><rect x="6" y="24" width="108" height="8" rx="4" fill="#fff" opacity=".18"/>'+
    (mot ? '<g style="color:#fff" opacity=".95">'+mot.replace(/^<svg/, '<svg x="30" y="32" width="60" height="54" preserveAspectRatio="xMidYMid meet"')+'</g>' : '')+'</svg>'; }
{ const _ki = kIcon; kIcon = function(x, cls=''){ return x && x.kind==='folder' ? '<span class="mi kic fold-ic '+cls+'">'+folderSvg(x, 26)+'</span>' : _ki(x, cls); }; }
M.dvFolder = d => { const x = {color:d.color, motif:d.motif}; const where = dvCtx();
  return { title: d.id ? 'Ordner bearbeiten' : 'Neuer Ordner', body:
    '<div class="fd-ed2"><div class="fd-pv">'+folderSvg(x, 200)+'<input class="inp fd-name" data-k="name" value="'+esc(d.name)+'" placeholder="Ordnername" maxlength="60" autofocus onfocus="this.select()">'+(d.id?'':'<small class="fd-where">'+mi('folder','sm')+'Wird erstellt in: <b>'+esc(where.label)+'</b></small>')+'</div>'+
    '<div class="fd-opts"><div class="fd-h">Farbe</div><div class="fd-cols">'+FOLD_COL.map(c=>'<button type="button" class="fd-col'+(d.color===c[1]?' on':'')+'" style="--a:'+c[0]+';--b:'+c[1]+'" data-a="fdSet" data-k="color" data-v="'+c[1]+'" title="'+c[2]+'" aria-label="'+c[2]+'"></button>').join('')+'</div>'+
    '<div class="fd-h">Motiv <span>optional</span></div><div class="fd-mots"><button type="button" class="fd-mot'+(!d.motif?' on':'')+'" data-a="fdSet" data-k="motif" data-v="">'+mi('block' in MS?'block':'close','sm')+'<span>Ohne</span></button>'+FOLD_MOT.map(m=>'<button type="button" class="fd-mot'+(d.motif===m?' on':'')+'" data-a="fdSet" data-k="motif" data-v="'+m+'" title="'+m+'">'+udSvg(m)+'</button>').join('')+'</div></div></div>',
    foot:'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="fdSave">'+(d.id?'Speichern':'Erstellen')+'</button>' }; };
A.fdTab = el => { S.m.d.tab = el.dataset.v; rerenderM(); };
A.fdSet = el => { S.m.d[el.dataset.k] = el.dataset.v; const pv = document.querySelector('#modal .fd-pv .fold-svg'); if(pv){ pv.outerHTML = folderSvg({color:S.m.d.color, motif:S.m.d.motif}, 200); document.querySelectorAll('#modal [data-a=fdSet][data-k='+el.dataset.k+']').forEach(b=>b.classList.toggle('on', b===el)); } else rerenderM(); };
A.fdSave = async () => { const d = S.m.d; const name = String(d.name||'').trim(); if(!name) return toast('Bitte gib einen Namen ein.');
  if(d.id){ const x = dItem(d.id); if(await dSave({...x, name, color:d.color, motif:d.motif||''})){ closeM(); toast('Ordner gespeichert'); } }
  else if(await dSave({kind:'folder', name, color:d.color, motif:d.motif||'', parent:S.ui.dv.folder||null})){ closeM(); toast('Ordner erstellt'); } };
A.dvNewFolder = () => { S.ui.pop = null; openM('dvFolder', {name:'Neuer Ordner', color:'#3E62C9', motif:'', tab:'farbe'}); };
A.dvFolderEdit = el => { const x = dItem(el.dataset.id); S.ui.dvMenu = null; if(!x) return; openM('dvFolder', {id:x.id, name:x.name, color:x.color||'#3E62C9', motif:x.motif||'', tab:'farbe'}); };
{ const _dmf = dvMenuHtml; dvMenuHtml = function(){ const h = _dmf(); const x = dItem(S.ui.dvMenu?.id); if(!x || S.ui.dvMenu?.chat) return h;
    let add = '<button class="mn-i " data-a="dvMoveOpen" data-id="'+esc(x.id)+'">'+mi('drive_file_move' in MS?'drive_file_move':'folder','sm')+'<span>Verschieben nach …</span></button>';
    if(x.kind==='folder') add = '<button class="mn-i " data-a="dvFolderEdit" data-id="'+esc(x.id)+'">'+mi('palette','sm')+'<span>Farbe & Motiv</span></button>' + add;
    return h.replace(/(<button class="mn-i [^"]*" data-a="dvRename"[^>]*>[\s\S]*?<\/button>)/, '$1'+add); }; }
/* Verschieben */
const dvMulti = () => (S.ui.dv.multi ||= []);
async function dvMoveTo(ids, parent){ let n = 0; for(const id of ids){ const x = dItem(id); if(!x || x.id===parent) continue; let p = parent, bad = false; while(p){ if(p===x.id){ bad = true; break; } p = dItem(p)?.parent; } if(bad) continue; if((x.parent||null)===(parent||null)) continue; await dSave({...x, parent:parent||null}); n++; }
  S.ui.dv.multi = []; if(n) toast(n===1 ? 'Verschoben' : n+' Elemente verschoben'); render(); }
M.dvMove = d => { const all = drive().filter(f=>f.kind==='folder' && !f.trashed && !d.ids.includes(f.id)); const tree = (parent, lv) => all.filter(f=>(f.parent||null)===parent).sort((a,b)=>a.name.localeCompare(b.name,'de')).map(f=>'<button class="mv-i'+(d.to===f.id?' on':'')+'" style="padding-left:'+(12+lv*20)+'px" data-a="mvPick" data-v="'+esc(f.id)+'">'+folderSvg(f, 24)+'<span>'+esc(f.name)+'</span></button>'+tree(f.id, lv+1)).join('');
  return { title:(d.ids.length>1?d.ids.length+' Elemente':'„'+esc(dItem(d.ids[0])?.name||'')+'“')+' verschieben', body:'<div class="mv-l"><button class="mv-i'+(!d.to?' on':'')+'" data-a="mvPick" data-v="">'+mi('home','sm')+'<span>Meine Ablage (oberste Ebene)</span></button>'+tree(null, 1)+'</div>',
    foot:'<button class="btn ghost" data-a="dvNewFolder">'+mi('create_new_folder' in MS?'create_new_folder':'add','sm')+'Neuer Ordner</button><span class="sp"></span><button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="mvOk">Hierher verschieben</button>' }; };
A.mvPick = el => { S.m.d.to = el.dataset.v || ''; rerenderM(); };
A.mvOk = async () => { const d = S.m.d; closeM(); await dvMoveTo(d.ids, d.to||null); };
A.dvMoveOpen = el => { S.ui.dvMenu = null; const ids = dvMulti().length && dvMulti().includes(el.dataset.id) ? [...dvMulti()] : [el.dataset.id]; openM('dvMove', {ids, to:''}); };
/* Mehrfachauswahl mit Strg/⌘ oder Umschalt */
document.addEventListener('click', e => { const row = e.target.closest('.dv [data-a=dvSel]'); if(!row || !isTeacher()) return; if(!(e.ctrlKey||e.metaKey||e.shiftKey)) { if(!e.target.closest('[data-a=dvMenu]') && dvMulti().length){ S.ui.dv.multi = []; } return; }
  e.preventDefault(); e.stopPropagation(); const id = row.dataset.id; const m = dvMulti();
  if(e.shiftKey && S.ui.dv.sel){ const rows = [...document.querySelectorAll('.dv [data-a=dvSel]')].map(r=>r.dataset.id); const a = rows.indexOf(S.ui.dv.sel), b = rows.indexOf(id); rows.slice(Math.min(a,b), Math.max(a,b)+1).forEach(x=>{ if(!m.includes(x)) m.push(x); }); }
  else { const i = m.indexOf(id); if(i>=0) m.splice(i,1); else { if(!m.length && S.ui.dv.sel && S.ui.dv.sel!==id) m.push(S.ui.dv.sel); m.push(id); } }
  render(); }, true);
A.dvMultiClear = () => { S.ui.dv.multi = []; render(); };
A.dvMultiTrash = async () => { const ids = [...dvMulti()]; for(const id of ids){ const x = dItem(id); if(x) await dSave({...x, trashed:true}); } S.ui.dv.multi = []; toast(ids.length+' in den Papierkorb verschoben'); render(); };
A.dvMultiMove = () => openM('dvMove', {ids:[...dvMulti()], to:''});
A.dvMultiAll = () => { S.ui.dv.multi = [...document.querySelectorAll('.dv [data-a=dvSel]')].map(r=>r.dataset.id); render(); };
{ const _dl3 = dvList; dvList = function(){ const h = _dl3(); return h; }; }
/* Ziehen & Ablegen */
document.addEventListener('dragstart', e => { const row = e.target.closest?.('.dv [data-a=dvSel]'); if(!row || !isTeacher()) return; const id = row.dataset.id; const ids = dvMulti().includes(id) ? [...dvMulti()] : [id];
  e.dataTransfer.setData('application/x-teachio-items', JSON.stringify(ids)); e.dataTransfer.effectAllowed = 'move'; const g = document.createElement('div'); g.className = 'dv-ghost'; g.textContent = ids.length>1 ? ids.length+' Elemente' : (dItem(id)?.name||''); document.body.appendChild(g); e.dataTransfer.setDragImage(g, 10, 10); setTimeout(()=>g.remove(), 0); });
const dvDropTarget = t => t.closest?.('.dv [data-a=dvSel]') && dItem(t.closest('.dv [data-a=dvSel]').dataset.id)?.kind==='folder' ? t.closest('.dv [data-a=dvSel]') : t.closest?.('.dv-crumbs [data-a=dvOpenFolder], [data-a=dvSec][data-s=ablage]');
document.addEventListener('dragover', e => { if(!e.dataTransfer?.types?.includes('application/x-teachio-items')) return; const t = dvDropTarget(e.target); document.querySelectorAll('.dv-dropon').forEach(n=>n!==t&&n.classList.remove('dv-dropon')); if(t){ e.preventDefault(); e.dataTransfer.dropEffect = 'move'; t.classList.add('dv-dropon'); } }, true);
document.addEventListener('drop', e => { if(!e.dataTransfer?.types?.includes('application/x-teachio-items')) return; const t = dvDropTarget(e.target); document.querySelectorAll('.dv-dropon').forEach(n=>n.classList.remove('dv-dropon')); if(!t) return; e.preventDefault(); e.stopPropagation();
  let ids = []; try{ ids = JSON.parse(e.dataTransfer.getData('application/x-teachio-items')); }catch(_){}
  const to = t.matches('[data-a=dvSel]') ? t.dataset.id : (t.dataset.id || null); dvMoveTo(ids.filter(i=>i!==to), to); }, true);
{ const _r3 = render; render = function(){ _r3.apply(this, arguments); if(S.route!=='dateien' || !isTeacher()) return; const m = dvMulti();
    document.querySelectorAll('.dv [data-a=dvSel]').forEach(r=>{ r.setAttribute('draggable','true'); r.classList.toggle('msel', m.includes(r.dataset.id)); });
    const dv = document.querySelector('#app .dv'); document.querySelector('#app .dv-mbar')?.remove();
    if(dv && m.length) dv.insertAdjacentHTML('afterbegin', '<div class="dv-mbar"><button class="nx-ib sm" data-a="dvMultiClear" aria-label="Auswahl aufheben">'+mi('close','sm')+'</button><b>'+m.length+' ausgewählt</b><button class="btn ghost sm" data-a="dvMultiAll">Alle</button><span class="sp"></span><button class="btn ghost sm" data-a="dvMultiMove">'+mi('drive_file_move' in MS?'drive_file_move':'folder','sm')+'Verschieben</button><button class="btn ghost sm bad" data-a="dvMultiTrash">'+mi('delete','sm')+'Löschen</button></div>'); }; }


/* ---------- nx71: Klassenbücher im Unterricht (Lehrkraft) ---------- */
const KB_ILL = ['Studying','BookLover','Calculator','Science','Presentation','TakingNotes','Hello','Gardening'];
function kbBooks(){ const gs = groups().map(g=>({key:'g:'+g.id, name:g.name, kind:'Lerngruppe', ids:students().filter(s=>s.groupId===g.id).map(s=>s.id)}));
  const solo = students().filter(s=>!s.groupId || !groups().some(g=>g.id===s.groupId)).map(s=>({key:s.id, name:s.name, kind:'Einzelunterricht'+(s.klasse?' · Klasse '+s.klasse:''), ids:[s.id]}));
  return [...gs, ...solo].map((b,i)=>{ const keep = S.ui.stud; S.ui.stud = b.key; let rows = []; try{ rows = kmAll(); }catch(e){} S.ui.stud = keep; let h = 0; for(const ch of b.key) h = (h*31+ch.charCodeAt(0))>>>0;
    const st = (set().kbStyle||{})[b.key]||{}; const col = FOLD_COL[st.c!=null ? st.c : h % 7] || FOLD_COL[0]; return {...b, rows, last:rows[0]?.date, open:rows.filter(x=>x.hws.some(hw=>(hw.studentIds||[]).some(s=>!isDone(hw.id,s)))).length, ill:st.ill || KB_ILL[h % KB_ILL.length], col}; }); }
function kbCover(b){ return '<div class="kb-cv" style="--a:'+b.col[0]+';--b:'+b.col[1]+'"><span class="kb-spine"></span>'+udSvg(b.ill,'kb-ill')+'<span class="kb-lab"><small>Klassenbuch</small><b>'+esc(b.name)+'</b></span></div>'; }
{ const _vkg = vKursmappeG; vKursmappeG = function(){ if(!isTeacher()) return _vkg(); const books = kbBooks();
    if(S.ui.kb && !books.some(b=>b.key===S.ui.kb)) S.ui.kb = null;
    if(S.ui.kb){ S.ui.stud = S.ui.kb; const b = books.find(x=>x.key===S.ui.kb); const h = _vkg();
      return h.replace('<div class="gc-lh"><h1>Unterricht</h1></div>', '<div class="kb-top"><button class="kb-bk" data-a="kbClose" title="Alle Klassenbücher" aria-label="Alle Klassenbücher">'+mi('arrow_back','sm')+'</button><span class="kb-mini" style="--a:'+b.col[0]+';--b:'+b.col[1]+'"></span><div class="kb-tt"><small>Klassenbuch</small><b>'+esc(b.name)+'</b><span>'+esc(b.kind)+' · '+b.rows.length+' Eintr'+(b.rows.length===1?'ag':'äge')+'</span></div><button class="nx-ib kb-dots" data-a="kbMenu" data-k="'+esc(b.key)+'" aria-label="Klassenbuch-Menü">'+mi('more_horiz' in MS?'more_horiz':'more_vert','sm')+'</button></div>').replace(/<select class="inp fsel" data-a="studFilter"[\s\S]*?<\/select>/, ''); }
    S.ui.stud = 'alle';
    const left = '<aside class="gc-l"><div class="gc-lh"><h1>Unterricht</h1></div><div class="gcal-cr"><button class="gcal-new" data-a="newEntry">'+mi('add')+'<span>Stunde eintragen</span></button></div><div class="gc-ls"><div class="gc-sec">Klassenbücher · '+books.length+'</div>'+
      books.map(b=>'<button class="gc-i" data-a="kbOpen" data-k="'+esc(b.key)+'"><span class="kb-mini" style="--a:'+b.col[0]+';--b:'+b.col[1]+'"></span><span class="gc-t"><span class="gc-n"><b>'+esc(b.name)+'</b><small>'+b.rows.length+'</small></span><span class="gc-p">'+esc(b.kind)+'</span></span></button>').join('')+'</div></aside>';
    const grid = books.length ? '<div class="kb-grid">'+books.map(b=>'<div class="kb-it" tabindex="0" data-a="kbOpen" data-k="'+esc(b.key)+'">'+kbCover(b)+'<button class="kb-dots" data-a="kbMenu" data-k="'+esc(b.key)+'" aria-label="Menü">'+mi('more_horiz' in MS?'more_horiz':'more_vert','sm')+'</button><div class="kb-meta"><b>'+esc(b.name)+'</b><span>'+esc(b.kind)+'</span><div class="kb-row"><span class="kb-avs">'+b.ids.slice(0,4).map(id=>ava(byId('students',id),'sm')).join('')+'</span><span class="kb-st">'+b.rows.length+' Einträge'+(b.last?' · zuletzt '+fmt(b.last):'')+'</span></div>'+(b.open?'<span class="kb-open">'+b.open+' offene Hausaufgabe'+(b.open>1?'n':'')+'</span>':'')+'</div></div>').join('')+'<button class="kb-add" data-a="kbNew">'+mi('add')+'<b>Neues Klassenbuch</b><span>Lerngruppe anlegen</span></button></div>'
      : '<div class="nx-empty big">'+udSvg('Studying','nb-ill')+'<b>Noch keine Klassen</b><span>Lege unter „Klassen“ Schüler und Lerngruppen an – für jede Gruppe entsteht automatisch ein Klassenbuch.</span></div>';
    return '<div class="kb-page"><header class="kb-hd"><div><h1>Unterricht</h1><p>Wähle ein Klassenbuch – dort trägst du Stunden und Hausaufgaben ein.</p></div><div class="kb-hda"><button class="nx-btn outlined" data-a="kbNew">'+mi('add','sm')+'Neues Klassenbuch</button><button class="gcal-new kb-new" data-a="newEntry">'+mi('edit')+'<span>Stunde eintragen</span></button></div></header>'+grid+'</div>'; }; }
vKursmappe = vKursmappeG;
A.kbOpen = el => { S.ui.kb = el.dataset.k; S.ui.stud = el.dataset.k; S.ui.kmSel = null; S.ui.mDet = false; render(); };
A.kbClose = () => { S.ui.kb = null; S.ui.stud = 'alle'; S.ui.mDet = false; render(); };


/* ---------- nx72: Anmeldung neu + Zugang anfordern / Passwort vergessen ---------- */
function lgSide(){ return '<section class="lgx-r" aria-hidden="true"><div class="lgx-grid"></div>'+
    '<div class="lgx-brand">'+logo(52)+'<span class="wm">teach<b>IO</b></span></div>'+
    '<h2>Unterricht, Hausaufgaben<br>und Lernen – <em>an einem Ort.</em></h2>'+
    '<div class="lgx-stage">'+udSvg('Studying','lgx-ill')+
      '<div class="lgx-c c1"><span class="lgx-ic">'+sxSvg('klausuren')+'</span><div><b>Mathe-Klausur</b><small>Note 1,7 · besser als zuletzt</small></div></div>'+
      '<div class="lgx-c c2"><span class="lgx-ic">'+sxSvg('kursmappe')+'</span><div><b>Hausaufgabe erledigt</b><small>Deutsch · Nominalisierung</small></div><i class="lgx-ok">'+mi('check','sm')+'</i></div>'+
      '<div class="lgx-c c3"><div class="lgx-bars">'+[38,54,46,70,62,86].map(h=>'<i style="height:'+h+'%"></i>').join('')+'</div><small>Lernzeit diese Woche</small></div>'+
    '</div></section>'; }
function loginView(){ const m = S.ui.lgMode || 'login'; let f = '';
  if(m==='login') f = '<form id="loginForm" class="lgx-f" autocomplete="on" novalidate><h1>Anmelden</h1><p class="lgx-sub">Willkommen zurück! Melde dich mit deinem teachIO-Zugang an.</p>'+
      '<label class="lgs-lb" for="lg-user">Benutzername</label><input class="lgs-in" id="lg-user" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="z. B. amira" required>'+
      '<label class="lgs-lb" for="lg-pw">Passwort</label><input class="lgs-in" id="lg-pw" name="password" type="password" autocomplete="current-password" placeholder="••••••••" required>'+
      '<div class="lgx-row"><label class="lgs-show"><input type="checkbox" data-a="pwToggle"> Passwort anzeigen</label><button type="button" class="lgx-link" data-a="lgMode" data-m="pw">Passwort vergessen?</button></div>'+
      '<div class="auth-err" id="auth-err" role="alert"></div>'+
      '<button class="nx-btn filled lgs-btn" type="submit" id="lg-btn">Anmelden</button>'+
      '<div class="lgx-or"><span>Noch keinen Zugang?</span></div><button type="button" class="nx-btn outlined lgs-btn" data-a="lgMode" data-m="access">'+mi('person_add','sm')+'Zugang anfordern</button></form>';
  if(m==='access'){ const r = S.ui.lgRole || 'student';
    f = '<form class="lgx-f" id="rqForm" novalidate><button type="button" class="lgx-back" data-a="lgMode" data-m="login">'+mi('arrow_back','sm')+'Zur Anmeldung</button><h1>Zugang anfordern</h1><p class="lgx-sub">Deine Anfrage geht direkt an die Lehrkraft. Sie legt deinen Zugang an und gibt dir die Daten persönlich.</p>'+
      '<div class="ios-seg lgx-seg"><label class="'+(r==='student'?'on':'')+'" data-a="lgRole" data-r="student">Ich bin Schüler/in</label><label class="'+(r==='teacher'?'on':'')+'" data-a="lgRole" data-r="teacher">Ich bin Lehrkraft</label></div>'+
      '<label class="lgs-lb" for="rq-name">Vor- und Nachname</label><input class="lgs-in" id="rq-name" maxlength="80" placeholder="z. B. Lea Müller" required>'+
      (r==='student'?'<div class="lgx-two"><div><label class="lgs-lb" for="rq-kl">Klasse</label><input class="lgs-in" id="rq-kl" maxlength="20" placeholder="z. B. 5"></div><div><label class="lgs-lb" for="rq-sch">Schule</label><input class="lgs-in" id="rq-sch" maxlength="120" placeholder="optional"></div></div>':'<label class="lgs-lb" for="rq-sch">Schule</label><input class="lgs-in" id="rq-sch" maxlength="120" placeholder="z. B. Heinrich-von-Bibra-Schule">')+
      '<label class="lgs-lb" for="rq-msg">Nachricht (optional)</label><textarea class="lgs-in lgx-ta" id="rq-msg" maxlength="500" placeholder="'+(r==='student'?'z. B. Ich bin in der Nachhilfe bei …':'z. B. Ich möchte teachIO für meine Klasse nutzen.')+'"></textarea>'+
      '<div class="auth-err" id="rq-err" role="alert"></div><button class="nx-btn filled lgs-btn" type="submit">Anfrage senden</button></form>'; }
  if(m==='pw') f = '<form class="lgx-f" id="pwForm" novalidate><button type="button" class="lgx-back" data-a="lgMode" data-m="login">'+mi('arrow_back','sm')+'Zur Anmeldung</button><h1>Passwort vergessen</h1><p class="lgx-sub">Trag deinen Namen und Benutzernamen ein. Deine Lehrkraft setzt ein neues Passwort und sagt es dir beim nächsten Treffen.</p>'+
      '<label class="lgs-lb" for="pq-name">Dein Name</label><input class="lgs-in" id="pq-name" maxlength="80" placeholder="z. B. Amira" required>'+
      '<label class="lgs-lb" for="pq-user">Benutzername</label><input class="lgs-in" id="pq-user" maxlength="40" autocapitalize="off" placeholder="z. B. amira">'+
      '<label class="lgs-lb" for="pq-msg">Nachricht (optional)</label><textarea class="lgs-in lgx-ta" id="pq-msg" maxlength="500" placeholder="z. B. Ich habe es auf dem Tablet vergessen."></textarea>'+
      '<div class="auth-err" id="pq-err" role="alert"></div><button class="nx-btn filled lgs-btn" type="submit">Anfrage senden</button></form>';
  if(m==='sent') f = '<div class="lgx-f lgx-sent"><div class="lgx-okbig">'+mi('check')+'</div><h1>Anfrage gesendet</h1><p class="lgx-sub">Deine Lehrkraft sieht die Anfrage in teachIO und meldet sich bei dir – meist beim nächsten Unterricht.</p><button class="nx-btn filled lgs-btn" data-a="lgMode" data-m="login">Zur Anmeldung</button></div>';
  return '<div class="lgs lgx">'+lgSide()+'<section class="lgx-l"><div class="lgx-top">'+logo(30)+'<span class="wm">teach<b>IO</b></span></div>'+f+'<div class="lgs-foot">© '+new Date().getFullYear()+' teachIO</div></section></div>'; }
A.lgMode = el => { S.ui.lgMode = el.dataset.m; document.getElementById('app').innerHTML = loginView(); document.querySelector('#app .lgx-f input')?.focus(); };
A.lgRole = el => { S.ui.lgRole = el.dataset.r; const keep = {}; ['rq-name','rq-sch','rq-msg'].forEach(id=>keep[id] = document.getElementById(id)?.value||''); document.getElementById('app').innerHTML = loginView(); Object.entries(keep).forEach(([id,v])=>{ const e = document.getElementById(id); if(e) e.value = v; }); };
document.addEventListener('submit', async e => { const f = e.target; if(f.id!=='rqForm' && f.id!=='pwForm') return; e.preventDefault(); const v = id => (document.getElementById(id)?.value||'').trim();
  const errEl = document.getElementById(f.id==='rqForm'?'rq-err':'pq-err'); const btn = f.querySelector('button[type=submit]');
  const body = f.id==='rqForm' ? {kind:'access', role:S.ui.lgRole||'student', name:v('rq-name'), klasse:v('rq-kl')||null, schule:v('rq-sch')||null, message:v('rq-msg')||null}
                               : {kind:'password', role:'student', name:v('pq-name'), username:v('pq-user').toLowerCase()||null, message:v('pq-msg')||null};
  if(body.name.length<2){ errEl.textContent = 'Bitte gib deinen Namen ein.'; return; }
  btn.disabled = true; btn.textContent = 'Wird gesendet …';
  try{ await KD.submitRequest(body); S.ui.lgMode = 'sent'; document.getElementById('app').innerHTML = loginView(); }
  catch(x){ errEl.textContent = 'Senden hat nicht geklappt. Bitte später noch einmal versuchen.'; btn.disabled = false; btn.textContent = 'Anfrage senden'; } });


/* ---------- nx73: Anfragen (Zugang / Passwort) für die Lehrkraft ---------- */
APPS.push({id:'anfragen', name:'Anfragen', d:'Zugangs- und Passwort-Anfragen', teacher:true});
SB_GROUPS[2][1].push('anfragen'); APP_TINT.anfragen = '#D29A2E'; UD_PAGE.anfragen = 'HighFive';
S.rq = []; let rqTimer = null;
async function rqLoad(){ if(!isTeacher() || !KD.listRequests) return; try{ S.rq = await KD.listRequests(); render(); }catch(e){} }
{ const _b = badges; badges = function(){ const b = _b(); if(isTeacher()) b.anfragen = rqAll().filter(r=>r.status==='open').length; return b; }; }
{ const _r4 = render; render = function(){ _r4.apply(this, arguments); if(S.session && isTeacher() && !rqTimer){ rqTimer = setInterval(rqLoad, 60000); rqLoad(); } }; }
function rqAll(){ const sk = (isTeacher() && typeof sklFor==='function' ? sklFor() : []).map(x=>({id:'skl:'+x.id, sid:x.id, kind:'skl', name:byId('students',x.studentId)?.name||'Schüler', status:x.ack?'done':'open', created_at:new Date(x.at||Date.now()).toISOString(), message:x.note||'', fach:x.fach, date:x.date, title:x.title}));
  return [...(S.rq||[]), ...sk].sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))); }
function vAnfragen(){ const f = S.ui.rqF || 'open'; const all = rqAll(); const list = all.filter(r=>f==='alle' || (f==='open' ? r.status==='open' : r.status!=='open'));
  const sel = list.find(r=>r.id===S.ui.rqSel) || list[0]; if(sel) S.ui.rqSel = sel.id;
  const lbl = r => r.kind==='skl' ? 'Klausur gemeldet · '+(r.fach||'') : r.kind==='password' ? 'Passwort vergessen' : (r.role==='teacher' ? 'Zugang · Lehrkraft' : 'Zugang · Schüler/in');
  const ic = r => r.kind==='skl' ? 'kalender' : r.kind==='password' ? 'sicherheit' : (r.role==='teacher' ? 'profil' : 'schueler');
  const left = '<aside class="gc-l"><div class="gc-lh"><h1>Anfragen</h1></div><div class="gc-ls">'+
    [['open','Offen'],['done','Erledigt'],['alle','Alle']].map(([k,l])=>'<button class="gc-i gdv-n'+(f===k?' on':'')+'" data-a="rqF" data-f="'+k+'">'+mi(k==='open'?'inbox' in MS?'inbox':'mail':k==='done'?'check':'list')+'<span class="gc-t"><span class="gc-n"><b>'+l+'</b><small>'+all.filter(r=>k==='alle'||(k==='open'?r.status==='open':r.status!=='open')).length+'</small></span></span></button>').join('')+
    '<div class="gc-sec">'+(f==='open'?'Neue Anfragen':'Anfragen')+'</div>'+
    (list.length ? list.map(r=>'<button class="gc-i'+(sel&&sel.id===r.id?' on':'')+'" data-a="rqSel" data-id="'+esc(r.id)+'">'+sxSvg(ic(r),'gc-sx')+'<span class="gc-t"><span class="gc-n"><b>'+esc(r.name)+'</b><small>'+agoSafe(new Date(r.created_at).getTime())+'</small></span><span class="gc-p">'+lbl(r)+(r.status!=='open'?' · '+(r.status==='done'?'erledigt':'abgelehnt'):'')+'</span></span>'+(r.status==='open'?'<span class="rq-dot"></span>':'')+'</button>').join('') : '<p class="ss-e">Keine Anfragen.</p>')+'</div></aside>';
  let main = '<div class="gc-empty">'+ill('empty')+'<b>Keine Anfrage ausgewählt</b><span>Neue Anfragen von der Anmeldeseite erscheinen hier – und als Zahl in der Seitenleiste.</span></div>';
  if(sel){ const match = sel.username ? students().find(s=>s.username===sel.username) : students().find(s=>s.name.toLowerCase()===sel.name.toLowerCase());
    const rows = [['Art', lbl(sel)], ['Name', esc(sel.name)], sel.kind==='skl'?['Klausurtermin', parse(sel.date).toLocaleDateString('de-DE',{weekday:'long', day:'numeric', month:'long', year:'numeric'})]:null, sel.title?['Thema', esc(sel.title)]:null, sel.username?['Benutzername', esc(sel.username)]:null, sel.klasse?['Klasse', esc(sel.klasse)]:null, sel.schule?['Schule', esc(sel.schule)]:null, ['Eingegangen', new Date(sel.created_at).toLocaleString('de-DE',{dateStyle:'medium', timeStyle:'short'})]].filter(Boolean);
    let acts = '';
    if(sel.kind==='skl'){ acts = sel.status==='open' ? '<button class="nx-btn filled" data-a="rqSklAck" data-id="'+esc(sel.sid)+'">'+mi('check','sm')+'Zur Kenntnis nehmen</button><button class="nx-btn outlined bad" data-a="sklDel" data-id="'+esc(sel.sid)+'">'+mi('delete','sm')+'Löschen</button>' : '<button class="nx-btn outlined" data-a="rqSklCal" data-d="'+esc(sel.date)+'">'+mi('event','sm')+'Im Kalender ansehen</button><button class="nx-btn outlined bad" data-a="sklDel" data-id="'+esc(sel.sid)+'">'+mi('delete','sm')+'Löschen</button>'; }
    else if(sel.status==='open'){
      if(sel.kind==='access' && sel.role==='student') acts = '<button class="nx-btn filled" data-a="rqCreate" data-id="'+esc(sel.id)+'">'+mi('person_add','sm')+'Schüler anlegen</button>';
      if(sel.kind==='password') acts = match ? '<button class="nx-btn filled" data-a="rqPw" data-id="'+esc(sel.id)+'" data-s="'+esc(match.id)+'">'+mi('key' in MS?'key':'lock','sm')+'Neues Passwort für '+esc(match.name)+'</button>' : '<span class="rq-warn">Kein passendes Konto gefunden – prüfe den Namen unter „Klassen“.</span>';
      if(sel.kind==='access' && sel.role==='teacher') acts = '<span class="rq-warn">Lehrkraft-Zugänge legst du außerhalb von teachIO an. Markiere die Anfrage danach als erledigt.</span>';
      acts += '<button class="nx-btn outlined" data-a="rqDone" data-id="'+esc(sel.id)+'">'+mi('check','sm')+'Als erledigt markieren</button><button class="nx-btn outlined bad" data-a="rqReject" data-id="'+esc(sel.id)+'">Ablehnen</button>'; }
    else acts = '<button class="nx-btn outlined" data-a="rqReopen" data-id="'+esc(sel.id)+'">Wieder öffnen</button><button class="nx-btn outlined bad" data-a="rqDel" data-id="'+esc(sel.id)+'">'+mi('delete','sm')+'Löschen</button>';
    main = '<div class="rq-card"><div class="rq-hd">'+sxSvg(ic(sel),'rq-ic')+'<div><h2>'+esc(sel.name)+'</h2><span class="rq-st '+sel.status+'">'+(sel.status==='open'?'Offen':sel.status==='done'?'Erledigt':'Abgelehnt')+'</span></div></div>'+
      '<div class="rq-kv">'+rows.map(([k,v])=>'<div><span>'+k+'</span><b>'+v+'</b></div>').join('')+'</div>'+
      (sel.message?'<div class="rq-msg"><span>Nachricht</span><p>'+esc(sel.message)+'</p></div>':'')+
      (sel.kind==='skl'?'<p class="rq-hint">'+(sel.status==='open'?'Sobald du die Klausur zur Kenntnis nimmst, steht sie als Termin in deinem Kalender und der Schüler wird benachrichtigt.':'Steht als Termin im Kalender.')+'</p>':'')+(sel.kind==='password'?'<p class="rq-hint">Es gibt keine E-Mail-Verknüpfung: Setze ein neues Passwort und sag es dem Schüler persönlich beim nächsten Treffen.</p>':'')+
      '<div class="rq-acts">'+acts+'</div></div>'; }
  return '<div class="chat gc grq">'+left+'<section class="gc-m"><div class="gc-h"><div class="gc-ht"><b>'+(sel?lbl(sel):'Anfragen')+'</b><small>'+(f==='open'?all.filter(r=>r.status==='open').length+' offen':'')+'</small></div><div class="gc-ha"><button class="nx-ib" data-a="rqReload" aria-label="Aktualisieren">'+mi('refresh' in MS?'refresh':'sync','sm')+'</button></div></div><div class="gx-b">'+main+'</div></section></div>'; }
{ const _v2 = view; view = function(){ return S.route==='anfragen' ? vAnfragen() : _v2(); }; }
A.rqF = el => { S.ui.rqF = el.dataset.f; S.ui.rqSel = null; render(); };
A.rqSel = el => { S.ui.rqSel = el.dataset.id; render(); };
A.rqReload = () => rqLoad();
A.rqSklAck = async el => { await A.sklAck(el); render(); };
A.rqSklCal = el => { S.ui.calDate = el.dataset.d; location.hash = 'kalender'; };
const rqSet = async (id, status) => { try{ await KD.updateRequest(id, {status, handled_at: status==='open'?null:new Date().toISOString()}); const r = S.rq.find(x=>x.id===id); if(r){ r.status = status; } render(); toast(status==='done'?'Als erledigt markiert':status==='rejected'?'Abgelehnt':'Wieder geöffnet'); }catch(e){ toast('Hat nicht geklappt.'); } };
A.rqDone = el => rqSet(el.dataset.id, 'done'); A.rqReject = el => rqSet(el.dataset.id, 'rejected'); A.rqReopen = el => rqSet(el.dataset.id, 'open');
A.rqDel = el => ask('Anfrage löschen?', 'Die Anfrage wird endgültig entfernt.', async () => { try{ await KD.deleteRequest(el.dataset.id); S.rq = S.rq.filter(r=>r.id!==el.dataset.id); render(); toast('Gelöscht'); }catch(e){ toast('Hat nicht geklappt.'); } }, 'Löschen');
A.rqCreate = el => { const r = S.rq.find(x=>x.id===el.dataset.id); if(!r) return; S.ui.rqPending = r.id; const pw = Math.random().toString(36).slice(2,6)+Math.floor(1000+Math.random()*9000);
  openM('stud', {name:r.name, klasse:r.klasse||'', schule:r.schule||'', groupId:'', faecher:[], username:'', pw, color:COLORS[0], eltern:'', kontakt:r.contact||''}); };
A.rqPw = el => { S.ui.rqPending = el.dataset.id; A.editStud({dataset:{id:el.dataset.s}}); if(S.m?.d){ S.m.d.pw = Math.random().toString(36).slice(2,6)+Math.floor(1000+Math.random()*9000); rerenderM(); } };
{ const _ss = A.saveStud; A.saveStud = async (...a) => { const pend = S.ui.rqPending; await _ss(...a); if(pend && (S.m?.type==='creds' || !S.m)){ S.ui.rqPending = null; await rqSet(pend, 'done'); } }; }


/* ---------- nx74: Klassenbücher verwalten (⋯-Menü, Rechtsklick, Farbe & Motiv) ---------- */
const kbGet = k => kbBooks().find(b=>b.key===k);
A.kbMenu = (el, ev) => { ev?.stopPropagation?.(); const r = el.getBoundingClientRect?.(); const host = el.closest?.('.kb-it,.kb-top') || el;
  host.dispatchEvent(new MouseEvent('contextmenu', {bubbles:true, cancelable:true, clientX:(r?r.right-8:100), clientY:(r?r.bottom+4:100)})); };
A.kbNew = () => A.newGroup();
A.kbEntry = el => { const b = kbGet(el.dataset.k); if(!b) return; A.newEntry({dataset:{ids:b.ids.join(',')}}); };
A.kbMembers = el => { const k = el.dataset.k; if(k.startsWith('g:')) A.editGroup({dataset:{id:k.slice(2)}}); else A.editStud({dataset:{id:k}}); };
A.kbDel = el => { const k = el.dataset.k; if(!k.startsWith('g:')) return; const g = byId('groups', k.slice(2)); if(!g) return;
  ask('Klassenbuch „'+g.name+'“ löschen?', 'Die Lerngruppe wird aufgelöst. Schüler, Stunden und Hausaufgaben bleiben erhalten.', async()=>{ if(await del('groups', g.id)){ for(const s of students().filter(x=>x.groupId===g.id)) await save('students', s.id, {...strip(s), groupId:''}); if(S.ui.kb===k){ S.ui.kb=null; S.ui.stud='alle'; } toast('Gelöscht'); render(); } }, 'Löschen'); };
A.kbEdit = el => { const b = kbGet(el.dataset.k); if(!b) return; openM('kbEdit', {key:b.key, name:b.name, c:FOLD_COL.indexOf(b.col), ill:b.ill, kind:b.kind, ids:b.ids}); };
M.kbEdit = d => { const isG = d.key.startsWith('g:'); const col = FOLD_COL[d.c] || FOLD_COL[0];
  const prev = kbCover({name:d.name||'Klassenbuch', col, ill:d.ill});
  return { title:'Klassenbuch bearbeiten', body:
    '<div class="kbe"><div class="kbe-pv">'+prev+'</div><div class="kbe-f">'+
    (isG?fld('Name', inp('name', d.name, 'maxlength="40"')):fld('Name', '<input class="inp" value="'+esc(d.name)+'" disabled>', 'Einzelunterricht heißt wie der Schüler – den Namen änderst du im Schülerprofil.'))+
    '<div class="fld"><span>Farbe</span><div class="kbe-cols">'+FOLD_COL.map((c,i)=>'<button class="kbe-c'+(i===d.c?' on':'')+'" data-a="kbeCol" data-i="'+i+'" title="'+c[2]+'" style="--a:'+c[0]+';--b:'+c[1]+'"></button>').join('')+'</div></div>'+
    '<div class="fld"><span>Motiv</span><div class="kbe-ills">'+Object.keys(window.NX_UD||{}).filter(n=>!/Dog|Alien|Workout|Trip|BackInTheDay/.test(n)).slice(0,24).map(n=>'<button class="kbe-i'+(n===d.ill?' on':'')+'" data-a="kbeIll" data-n="'+n+'" title="'+n+'" style="--a:'+col[0]+';--b:'+col[1]+'">'+udSvg(n,'kbe-svg')+'</button>').join('')+'</div></div>'+
    '</div></div>',
    foot:'<button class="btn ghost" data-a="closeM">Abbrechen</button><button class="btn primary" data-a="kbeSave">Speichern</button>' }; };
A.kbeCol = el => { S.m.d.c = +el.dataset.i; rerenderM(); };
A.kbeIll = el => { S.m.d.ill = el.dataset.n; rerenderM(); };
A.kbeSave = async () => { const d = S.m.d; const isG = d.key.startsWith('g:');
  if(isG && !String(d.name||'').trim()) return toast('Bitte einen Namen eingeben.');
  const ks = {...(set().kbStyle||{})}; ks[d.key] = {c:d.c, ill:d.ill};
  let ok = await save('settings','main',{...strip(set()), kbStyle:ks});
  if(ok && isG){ const g = byId('groups', d.key.slice(2)); if(g && g.name!==d.name.trim()) ok = await save('groups', g.id, {...strip(g), name:d.name.trim()}); }
  if(ok){ closeM(); toast('Klassenbuch gespeichert'); render(); } };
{ const _ci4 = ctxItems; ctxItems = function(el){ if(!isTeacher() || S.route!=='kursmappe' || el.closest?.('#nb-root,#modal,.nx-cm')) return _ci4(el);
    const it = []; const add = (icon, label, a, data={}, cls='') => it.push({icon, label, a, data, cls}); const sep = () => it.push({a:'-'});
    const card = el.closest?.('.kb-it,.kb-top'); const k = card?.querySelector('[data-k]')?.dataset.k || card?.dataset.k;
    if(card && k){ const isG = k.startsWith('g:');
      if(card.classList.contains('kb-it')) add('open_in_new','Öffnen','kbOpen',{k});
      add('edit','Stunde eintragen','kbEntry',{k});
      add('palette' in MS?'palette':'edit','Bearbeiten (Name, Farbe, Motiv)','kbEdit',{k});
      add('group' in MS?'group':'schueler','Mitglieder verwalten' ,'kbMembers',{k});
      sep(); add('add','Neues Klassenbuch','kbNew');
      if(isG){ sep(); add('delete','Klassenbuch löschen','kbDel',{k},'bad'); }
      return it; }
    if(el.closest?.('.kb-page') && !el.closest('button,[data-a]')){ add('add','Neues Klassenbuch','kbNew'); add('edit','Stunde eintragen','newEntry'); return it; }
    return _ci4(el); }; }


/* ---------- nx75: Dateien kontextbezogen (Erstellen, Hochladen, Ziehen – je nach Bereich) ---------- */
function dvCtx(){ const dv = S.ui.dv||{}; const f = dv.folder ? dItem(dv.folder) : null;
  const secName = {ablage:'Meine Ablage', freigegeben:isTeacher()?'Geteilt':'Für mich freigegeben', markiert:'Markiert'}[dv.sec];
  if(S.route!=='dateien') return {parent:null, shared:null, label:'Meine Ablage'};
  if(f) return {parent:f.id, shared:[...(f.shared||[])], label:f.name};
  if(dv.sec==='freigegeben') return {parent:null, shared:null, askShare:true, label:secName};
  if(dv.sec==='markiert') return {parent:null, shared:null, star:true, label:'Meine Ablage (markiert)'};
  if(dv.sec==='ablage') return {parent:null, shared:null, label:'Meine Ablage'};
  return {parent:null, shared:null, goAblage:true, label:'Meine Ablage'}; }
{ const _ds = dSave; dSave = async function(x){ if(x.id || S.route!=='dateien' || !x.kind || x._raw) return _ds(x);
    const c = dvCtx(); const y = {...x, parent:c.parent}; if(c.shared && c.shared.length && !(y.shared||[]).length) y.shared = c.shared; if(c.star) y.starredBy = [myUid()];
    const id = await _ds(y);
    if(id){ if(c.goAblage){ S.ui.dv = {...S.ui.dv, sec:'ablage', folder:null}; setTimeout(()=>{ render(); toast('In „Meine Ablage“ erstellt'); }, 50); }
      if(c.askShare && isTeacher()) setTimeout(()=>{ const n = dItem(id); if(n) A.dvShare({dataset:{id}}); }, 120); }
    return id; }; }
/* Ziehen auf die Bereiche links: Meine Ablage, Markiert, Geteilt, Papierkorb */
const dvSecTarget = t => isTeacher() && S.route==='dateien' ? t.closest?.('[data-a=dvSec]:not([data-s=ablage])') : null;
document.addEventListener('dragover', e => { if(!e.dataTransfer?.types?.includes('application/x-teachio-items')) return; const t = dvSecTarget(e.target); if(!t || !['markiert','papierkorb','freigegeben'].includes(t.dataset.s)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; document.querySelectorAll('.dv-dropon').forEach(n=>n!==t&&n.classList.remove('dv-dropon')); t.classList.add('dv-dropon'); }, true);
document.addEventListener('drop', async e => { if(!e.dataTransfer?.types?.includes('application/x-teachio-items')) return; const t = dvSecTarget(e.target); if(!t) return; const s = t.dataset.s; if(!['markiert','papierkorb','freigegeben'].includes(s)) return;
  e.preventDefault(); e.stopPropagation(); document.querySelectorAll('.dv-dropon').forEach(n=>n.classList.remove('dv-dropon'));
  let ids = []; try{ ids = JSON.parse(e.dataTransfer.getData('application/x-teachio-items')); }catch(_){}
  const items = ids.map(dItem).filter(Boolean); if(!items.length) return;
  if(s==='papierkorb'){ for(const x of items) await dSave({...x, trashed:true}); toast(items.length===1?'In den Papierkorb verschoben':items.length+' Elemente im Papierkorb'); }
  else if(s==='markiert'){ for(const x of items){ const sb = new Set(x.starredBy||[]); sb.add(myUid()); await dSave({...x, starredBy:[...sb]}); } toast(items.length===1?'Markiert':items.length+' Elemente markiert'); }
  else if(s==='freigegeben'){ A.dvShare({dataset:{id:items[0].id}}); }
  S.ui.dv.multi = []; render(); }, true);


/* ---------- nx76: Kalender – erst Info, dann „Öffnen“ ---------- */
let calPt = {x:innerWidth/2, y:innerHeight/2};
document.addEventListener('pointerdown', e => { calPt = {x:e.clientX, y:e.clientY}; }, true);
const calPopClose = () => document.getElementById('cal-pop')?.remove();
document.addEventListener('pointerdown', e => { if(!e.target.closest?.('#cal-pop,.fc-event,[data-a=calEv]')) calPopClose(); }, true);
window.addEventListener('hashchange', calPopClose);
{ const _ce2 = A.calEv; A.calEv = el => { if(el.dataset.go==='1' || S.route!=='kalender'){ calPopClose(); return _ce2(el); }
    const k = el.dataset.k, id = el.dataset.id, l = el.dataset.l; const t = isTeacher();
    const all = events(); const e = all.find(x=>x.kind===k && (id ? x.id===id : true) && (!el.dataset.ti || x.title===el.dataset.ti)) || all.find(x=>x.kind===k && x.id===id) || {kind:k, title:el.dataset.ti||'Termin', date:el.dataset.d};
    const lbl = {hw:'Hausaufgabe', exam:'Klausur', termin:'Termin', stunde:'Stunde', skl:'Schulklausur'}[k] || 'Eintrag';
    const go = {hw:t?'Zum Unterricht':'Zur Aufgabe', exam:'Klausur öffnen', termin:t?'Termin bearbeiten':'Details', stunde:'Zum Klassenbuch', skl:'Ansehen'}[k] || 'Öffnen';
    const canGo = !(k==='termin' && !t);
    const col = (typeof EV_COL!=='undefined' && EV_COL[k]) || e.color || '#4A5BC4';
    const dt = e.date ? parse(e.date).toLocaleDateString('de-DE',{weekday:'long', day:'numeric', month:'long', year:'numeric'}) : '';
    calPopClose(); const p = document.createElement('div'); p.id = 'cal-pop'; p.className = 'cal-pop'; p.setAttribute('role','dialog');
    p.innerHTML = '<div class="cp-h"><span class="cp-k" style="--c:'+col+'">'+lbl+'</span><button class="nx-ib sm cp-x" aria-label="Schließen">'+mi('close','sm')+'</button></div>'+
      '<b class="cp-t">'+esc(String(e.title||'').replace(/^(Abgabe|Stunde): /,''))+'</b>'+(dt?'<div class="cp-r">'+mi('event','sm')+'<span>'+dt+'</span></div>':'')+
      (e.sub?'<div class="cp-r">'+mi(t?'group':'subject' in MS?'subject':'notes','sm')+'<span>'+esc(short(String(e.sub),120))+'</span></div>':'')+
      (canGo?'<div class="cp-a"><button class="nx-btn filled cp-go">'+mi('arrow_forward' in MS?'arrow_forward':'open_in_new','sm')+go+'</button></div>':'');
    document.body.appendChild(p);
    p.querySelector('.cp-x').onclick = calPopClose;
    p.querySelector('.cp-go')?.addEventListener('click', () => { calPopClose(); A.calEv({dataset:{k, id:id||'', l:l||'', go:'1'}}); });
    if(innerWidth > 700){ const r = p.getBoundingClientRect(); let x = calPt.x + 12, y = calPt.y - 20; if(x + r.width > innerWidth - 12) x = calPt.x - r.width - 12; if(y + r.height > innerHeight - 12) y = innerHeight - r.height - 12; p.style.left = Math.max(12,x)+'px'; p.style.top = Math.max(12,y)+'px'; }
    else p.classList.add('sheet'); }; }


/* ---------- nx77: Anfragen im Seitenformat (wie Unterricht) ---------- */
function vAnfragen2(){ const f = S.ui.rqF || 'open', ty = S.ui.rqT || 'alle'; const all = rqAll();
  const byT = r => ty==='alle' || (ty==='zugang' ? r.kind==='access' : ty==='passwort' ? r.kind==='password' : r.kind==='skl');
  const byS = r => f==='alle' || (f==='open' ? r.status==='open' : r.status!=='open');
  const list = all.filter(r=>byT(r) && byS(r)); const nOpen = all.filter(r=>r.status==='open').length;
  const lbl = r => r.kind==='skl' ? 'Schulklausur gemeldet' : r.kind==='password' ? 'Passwort vergessen' : (r.role==='teacher' ? 'Zugang für Lehrkraft' : 'Zugang für Schüler');
  const ic = r => r.kind==='skl' ? 'kalender' : r.kind==='password' ? 'anfragen' : (r.role==='teacher' ? 'profil' : 'schueler');
  const chip = (i, t) => '<span class="rq-ch">'+mi(i,'sm')+esc(t)+'</span>';
  const card = r => { const match = r.kind==='password' ? (r.username ? students().find(s=>s.username===r.username) : students().find(s=>s.name.toLowerCase()===String(r.name).toLowerCase())) : null;
    let acts = '';
    if(r.kind==='skl') acts = r.status==='open' ? '<button class="nx-btn filled sm" data-a="rqSklAck" data-id="'+esc(r.sid)+'">'+mi('check','sm')+'Zur Kenntnis nehmen</button>' : '<button class="nx-btn outlined sm" data-a="rqSklCal" data-d="'+esc(r.date)+'">'+mi('event','sm')+'Im Kalender</button>';
    else if(r.status==='open'){
      if(r.kind==='access' && r.role==='student') acts = '<button class="nx-btn filled sm" data-a="rqCreate" data-id="'+esc(r.id)+'">'+mi('person_add','sm')+'Schüler anlegen</button>';
      else if(r.kind==='password' && match) acts = '<button class="nx-btn filled sm" data-a="rqPw" data-id="'+esc(r.id)+'" data-s="'+esc(match.id)+'">'+mi('key' in MS?'key':'lock','sm')+'Neues Passwort</button>';
      acts += '<button class="nx-btn outlined sm" data-a="rqDone" data-id="'+esc(r.id)+'">Erledigt</button>'; }
    else acts = '<button class="nx-btn outlined sm" data-a="rqReopen" data-id="'+esc(r.id)+'">Wieder öffnen</button>';
    const more = '<button class="nx-ib sm rq-more" data-a="rqMenu" data-id="'+esc(r.id)+'" aria-label="Mehr">'+mi('more_horiz' in MS?'more_horiz':'more_vert','sm')+'</button>';
    const chips = [r.kind==='skl' && r.date ? chip('event', parse(r.date).toLocaleDateString('de-DE',{weekday:'short', day:'numeric', month:'short', year:'numeric'})) : '', r.fach ? chip('school' in MS?'school':'book', r.fach) : '', r.title ? chip('label' in MS?'label':'edit', r.title) : '', r.username ? chip('alternate_email' in MS?'alternate_email':'person', r.username) : '', r.klasse ? chip('school' in MS?'school':'book', 'Klasse '+r.klasse) : '', r.schule ? chip('apartment' in MS?'apartment':'home', r.schule) : ''].join('');
    const warn = r.status==='open' && r.kind==='password' && !match ? '<p class="rq-note warn">Kein passendes Konto gefunden – prüfe den Namen unter „Klassen“.</p>' : r.status==='open' && r.kind==='access' && r.role==='teacher' ? '<p class="rq-note">Lehrkraft-Zugänge legst du außerhalb von teachIO an.</p>' : '';
    return '<article class="rq-it'+(r.status==='open'?' new':'')+'" data-rq="'+esc(r.id)+'">'+sxSvg(ic(r),'rq-ic')+
      '<div class="rq-b"><div class="rq-t"><b>'+esc(r.name)+'</b><span class="rq-k">'+lbl(r)+'</span><span class="rq-tm">'+agoSafe(new Date(r.created_at).getTime())+'</span>'+(r.status!=='open'?'<span class="rq-st '+r.status+'">'+(r.status==='done'?(r.kind==='skl'?'Zur Kenntnis genommen':'Erledigt'):'Abgelehnt')+'</span>':'')+'</div>'+
      (chips?'<div class="rq-chs">'+chips+'</div>':'')+(r.message?'<p class="rq-m">„'+esc(r.message)+'“</p>':'')+warn+'</div>'+
      '<div class="rq-a">'+acts+more+'</div></article>'; };
  const seg = [['open','Offen',nOpen],['done','Erledigt',all.filter(r=>r.status!=='open').length],['alle','Alle',all.length]].map(([k,l,n])=>'<button class="'+(f===k?'on':'')+'" data-a="rqF" data-f="'+k+'">'+l+'<small>'+n+'</small></button>').join('');
  const types = [['alle','Alle'],['skl','Schulklausuren'],['zugang','Zugang'],['passwort','Passwort']].map(([k,l])=>'<button class="dh-chip'+(ty===k?' on':'')+'" data-a="rqT" data-t="'+k+'">'+l+'</button>').join('');
  const body = list.length ? '<div class="rq-list">'+list.map(card).join('')+'</div>'
    : '<div class="rq-empty">'+udSvg('Welcome','rq-eill')+'<b>'+(f==='open'?'Alles erledigt':'Keine Anfragen')+'</b><span>Zugangs- und Passwort-Anfragen von der Anmeldeseite sowie gemeldete Schulklausuren erscheinen hier.</span></div>';
  return '<div class="kb-page rq-page"><header class="kb-hd"><div><h1>Anfragen</h1><p>'+(nOpen ? nOpen+' offene Anfrage'+(nOpen>1?'n':'')+' – bearbeite sie direkt hier.' : 'Keine offenen Anfragen.')+'</p></div><div class="kb-hda"><button class="nx-btn outlined" data-a="rqReload">'+mi('refresh' in MS?'refresh':'sync','sm')+'Aktualisieren</button></div></header>'+
    '<div class="rq-bar"><div class="rq-seg">'+seg+'</div><div class="rq-types">'+types+'</div></div>'+body+'</div>'; }
{ const _v3 = view; view = function(){ return S.route==='anfragen' ? vAnfragen2() : _v3(); }; }
A.rqT = el => { S.ui.rqT = el.dataset.t; render(); };
A.rqMenu = (el, ev) => { ev?.stopPropagation?.(); const r = el.getBoundingClientRect(); el.closest('.rq-it').dispatchEvent(new MouseEvent('contextmenu', {bubbles:true, cancelable:true, clientX:r.right-8, clientY:r.bottom+4})); };
{ const _ci5 = ctxItems; ctxItems = function(el){ const c = el.closest?.('.rq-it'); if(!c || !isTeacher()) return _ci5(el); const id = c.dataset.rq; const r = rqAll().find(x=>x.id===id); if(!r) return [];
    const it = []; const add = (icon, label, a, data={}, cls='') => it.push({icon, label, a, data, cls});
    if(r.kind==='skl'){ if(r.status==='open') add('check','Zur Kenntnis nehmen','rqSklAck',{id:r.sid}); add('event','Im Kalender ansehen','rqSklCal',{d:r.date}); add('open_in_new','Details','sklOpen',{id:r.sid}); it.push({a:'-'}); add('delete','Löschen','sklDel',{id:r.sid},'bad'); }
    else { if(r.status==='open'){ add('check','Als erledigt markieren','rqDone',{id}); add('block' in MS?'block':'close','Ablehnen','rqReject',{id}); } else add('history','Wieder öffnen','rqReopen',{id}); it.push({a:'-'}); add('delete','Löschen','rqDel',{id},'bad'); }
    return it; }; }


/* ---------- nx78: Startseite – Begrüßung ohne Motiv, Apps als klare Kacheln ---------- */
const APP_DESC = {kurse:'Lernen mit Arbeitsblättern', kursmappe:'Klassenbücher, Stunden, Material', aufgaben:'Hausaufgaben & Abgaben', klausuren:'Klausuren & Noten', fortschritt:'Lernstand & Statistiken', kalender:'Termine & Fristen', nachrichten:'Chats & Mitteilungen', dateien:'Ordner & Materialien', dokumente:'Texte & Arbeitsblätter', schueler:'Schüler, Gruppen, Zugänge', notizen:'Handschrift & Notizbücher', anfragen:'Zugänge, Passwörter, Klausuren'};
{ const _vs2 = vStart; vStart = function(){ const html = _vs2(); if(!html.includes('class="ss"')) return html; const tp = document.createElement('template'); tp.innerHTML = html;
    const g = tp.content.querySelector('.ss-greet'); if(g) g.classList.add('ss-greet3');
    const ap = tp.content.querySelector('.ss-apps');
    if(ap){ const items = [...ap.querySelectorAll('a.st-app')].map(a=>{ const id = (a.getAttribute('href')||'').slice(1); const cnt = a.querySelector('.st-cnt')?.textContent||''; const name = a.querySelector('.st-an')?.textContent||id;
        return '<a class="ip-app" href="#'+id+'" title="'+esc(APP_DESC[id]||name)+'"><span class="ip-ic">'+sxSvg(id)+(cnt?'<span class="ip-n">'+esc(cnt)+'</span>':'')+'</span><span class="ip-l">'+esc(name)+'</span></a>'; }).join('');
      ap.className = 'ss-ipad'; ap.innerHTML = '<div class="ip-grid">'+items+'</div>'; }
    return tp.innerHTML; }; }


/* ---------- nx79: Anfragen exakt im Chat-Aufbau ---------- */
function rqPerson(r){ if(r.kind==='skl'){ const x = byId('skl', r.sid); const st = x && byId('students', x.studentId); if(st) return st; } const st = students().find(s=>(r.username && s.username===r.username) || s.name.toLowerCase()===String(r.name).toLowerCase()); return st || {id:'rq-'+r.name, name:r.name}; }
function rqText(r){ const d = r.date ? parse(r.date).toLocaleDateString('de-DE',{weekday:'long', day:'numeric', month:'long'}) : '';
  if(r.kind==='skl') return 'Ich schreibe am '+d+' eine '+(r.fach||'')+'-Klausur in der Schule'+(r.title?' – Thema: '+r.title:'')+'.'+(r.message?'\n'+r.message:'');
  if(r.kind==='password') return 'Ich habe mein Passwort vergessen.'+(r.username?' Mein Benutzername ist „'+r.username+'“.':'')+(r.message?'\n'+r.message:'');
  return 'Ich möchte einen Zugang als '+(r.role==='teacher'?'Lehrkraft':'Schüler')+'.'+(r.klasse?' Klasse '+r.klasse+'.':'')+(r.schule?' Schule: '+r.schule+'.':'')+(r.message?'\n'+r.message:''); }
const rqLbl = r => r.kind==='skl' ? 'Schulklausur' : r.kind==='password' ? 'Passwort vergessen' : (r.role==='teacher' ? 'Zugang · Lehrkraft' : 'Zugang · Schüler');
function vAnfragen3(){ const t = isTeacher(); const q = (S.ui.rqQ||'').toLowerCase(); const all = rqAll().filter(r=>!q || (r.name+' '+rqLbl(r)+' '+(r.fach||'')+' '+(r.message||'')).toLowerCase().includes(q));
  const open = all.filter(r=>r.status==='open'), done = all.filter(r=>r.status!=='open');
  const sel = all.find(r=>r.id===S.ui.rqSel);
  const item = r => '<button class="gc-i'+(r.status==='open'?' un':'')+(sel&&sel.id===r.id?' on':'')+'" data-a="rqSel" data-id="'+esc(r.id)+'">'+ava(rqPerson(r))+'<span class="gc-t"><span class="gc-n"><b>'+esc(r.name)+'</b><small>'+agoSafe(new Date(r.created_at).getTime())+'</small></span><span class="gc-p">'+esc(rqLbl(r))+(r.kind==='skl'&&r.fach?' · '+esc(r.fach):'')+'</span></span>'+(r.status==='open'?'<span class="gc-b">1</span>':'')+'</button>';
  const left = '<aside class="gc-l"><div class="gc-lh"><h1>Anfragen</h1><button class="nx-ib" data-a="rqReload" aria-label="Aktualisieren" title="Aktualisieren">'+mi('refresh' in MS?'refresh':'sync')+'</button></div>'+
    '<label class="gc-s">'+mi('search','sm')+'<input id="rq-q" placeholder="In Anfragen suchen" value="'+esc(S.ui.rqQ||'')+'" autocomplete="off"></label><div class="gc-ls">'+
    '<div class="gc-sec">Offen</div>'+(open.length?open.map(item).join(''):'<p class="gc-hint">Keine offenen Anfragen.</p>')+
    (done.length?'<div class="gc-sec">Erledigt</div>'+done.map(item).join(''):'')+'</div></aside>';
  let mid;
  if(!sel) mid = '<section class="gc-m gc-none"><div class="gc-empty">'+ill('intro')+'<b>Wähle eine Anfrage</b><span>Zugangs- und Passwort-Anfragen von der Anmeldeseite und gemeldete Schulklausuren landen hier.</span><button class="nx-btn filled" data-a="rqReload">'+mi('refresh' in MS?'refresh':'sync','sm')+'Aktualisieren</button></div></section>';
  else { const p = rqPerson(sel); const at = new Date(sel.created_at).getTime(); const me = {id:'teacher', name:set().teacherName||'Lehrkraft'};
    const msg = (who, mine, time, html) => '<div class="gm sl'+(mine?' mine':'')+'">'+ava(who)+'<div class="gm-b"><div class="gm-h"><b>'+esc(mine?(set().teacherName||'Du'):who.name)+(mine?' <span class="gm-you">Du</span>':'')+'</b><small>'+timeOf(time)+'</small></div><div class="gm-t">'+html+'</div></div></div>';
    let body = '<div class="gc-day"><span>'+fmt(ymd(new Date(at)))+'</span></div>'+msg(p, false, at, esc(rqText(sel)).replace(/\n/g,'<br>'));
    if(sel.status!=='open'){ const ht = sel.handled_at ? new Date(sel.handled_at).getTime() : (byId('skl', sel.sid)?.ackAt || at);
      body += msg(me, true, ht, sel.kind==='skl' ? 'Zur Kenntnis genommen – der Termin steht im Kalender. ✓' : sel.status==='done' ? 'Erledigt. ✓' : 'Abgelehnt.'); }
    const match = sel.kind==='password' ? students().find(s=>(sel.username && s.username===sel.username) || s.name.toLowerCase()===String(sel.name).toLowerCase()) : null;
    let acts = '';
    if(sel.kind==='skl') acts = sel.status==='open' ? '<button class="nx-btn filled" data-a="rqSklAck" data-id="'+esc(sel.sid)+'">'+mi('check','sm')+'Zur Kenntnis nehmen</button>' : '<button class="nx-btn outlined" data-a="rqSklCal" data-d="'+esc(sel.date)+'">'+mi('event','sm')+'Im Kalender ansehen</button>';
    else if(sel.status==='open'){ if(sel.kind==='access' && sel.role==='student') acts += '<button class="nx-btn filled" data-a="rqCreate" data-id="'+esc(sel.id)+'">'+mi('person_add','sm')+'Schüler anlegen</button>';
      if(match) acts += '<button class="nx-btn filled" data-a="rqPw" data-id="'+esc(sel.id)+'" data-s="'+esc(match.id)+'">'+mi('key' in MS?'key':'lock','sm')+'Neues Passwort für '+esc(match.name)+'</button>';
      acts += '<button class="nx-btn outlined" data-a="rqDone" data-id="'+esc(sel.id)+'">'+mi('check','sm')+'Erledigt</button><button class="nx-btn outlined" data-a="rqReject" data-id="'+esc(sel.id)+'">Ablehnen</button>'; }
    else acts = '<button class="nx-btn outlined" data-a="rqReopen" data-id="'+esc(sel.id)+'">Wieder öffnen</button>';
    const hint = sel.kind==='password' && sel.status==='open' ? (match ? 'Kein E-Mail-Versand: Sag dem Schüler das neue Passwort persönlich.' : 'Kein passendes Konto gefunden – prüfe den Namen unter „Klassen“.') : sel.kind==='access' && sel.role==='teacher' && sel.status==='open' ? 'Lehrkraft-Zugänge legst du außerhalb von teachIO an.' : sel.kind==='skl' && sel.status==='open' ? 'Nach dem Bestätigen steht die Klausur im Kalender und der Schüler wird benachrichtigt.' : '';
    mid = '<section class="gc-m"><header class="gc-h"><button class="nx-ib gc-back" data-a="rqBack" aria-label="Zurück">'+mi('arrow_back')+'</button>'+ava(p)+'<div class="gc-ht"><b>'+esc(sel.name)+'</b><small>'+esc(rqLbl(sel))+'</small></div><div class="gc-ha"><button class="nx-ib" data-a="rqMenu2" data-id="'+esc(sel.id)+'" aria-label="Mehr" title="Mehr">'+mi('more_vert')+'</button></div></header>'+
      '<div class="gc-msgs">'+body+'</div><div class="gc-c rq-c">'+(hint?'<span class="rq-chint">'+hint+'</span>':'')+'<div class="rq-cacts">'+acts+'</div></div></section>'; }
  return '<div class="chat gc gch grq3'+(sel?' open':'')+'">'+left+mid+'</div>'; }
{ const _v4 = view; view = function(){ return S.route==='anfragen' ? vAnfragen3() : _v4(); }; }
A.rqBack = () => { S.ui.rqSel = null; render(); };
A.rqMenu2 = (el, ev) => { ev?.stopPropagation?.(); const r = el.getBoundingClientRect(); const host = document.querySelector('.grq3 .gc-i.on'); if(host) host.dispatchEvent(new MouseEvent('contextmenu', {bubbles:true, cancelable:true, clientX:r.right-8, clientY:r.bottom+4})); };
document.addEventListener('input', e => { if(e.target.id==='rq-q'){ S.ui.rqQ = e.target.value; clearTimeout(S.ui._rqt); S.ui._rqt = setTimeout(()=>{ render(); const q = $('#rq-q'); if(q){ q.focus(); q.setSelectionRange(q.value.length,q.value.length); } }, 200); } });
{ const _ci6 = ctxItems; ctxItems = function(el){ const b = el.closest?.('.grq3 [data-a=rqSel]'); if(!b || !isTeacher()) return _ci6(el); const id = b.dataset.id; const r = rqAll().find(x=>x.id===id); if(!r) return [];
    const it = []; const add = (icon, label, a, data={}, cls='') => it.push({icon, label, a, data, cls});
    add('open_in_new','Öffnen','rqSel',{id});
    if(r.kind==='skl'){ if(r.status==='open') add('check','Zur Kenntnis nehmen','rqSklAck',{id:r.sid}); add('event','Im Kalender ansehen','rqSklCal',{d:r.date}); it.push({a:'-'}); add('delete','Löschen','sklDel',{id:r.sid},'bad'); }
    else { if(r.status==='open'){ add('check','Als erledigt markieren','rqDone',{id}); add('block' in MS?'block':'close','Ablehnen','rqReject',{id}); } else add('history','Wieder öffnen','rqReopen',{id}); it.push({a:'-'}); add('delete','Löschen','rqDel',{id},'bad'); }
    return it; }; }


/* ---------- nx80: Seitenleisten der Apps ein- und ausklappen (pro Seite) ---------- */
const GL_IC = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M9.5 4.5v15"/></svg>';
{ const _r9 = render; render = function(){ _r9.apply(this, arguments); const g = document.querySelector('#app .chat.gc'); if(!g) return;
    const has = g.querySelector(':scope > .gc-l'); if(!has) return;
    const off = !isMob() && pref('gl-'+S.route)==='1'; g.classList.toggle('gl-off', off);
    const lh = has.querySelector('.gc-lh'); if(lh && !lh.querySelector('.gl-tg')) lh.insertAdjacentHTML('beforeend','<button class="nx-ib gl-tg" data-a="glToggle" aria-label="Leiste einklappen" title="Leiste einklappen">'+GL_IC+'</button>');
    const m = g.querySelector(':scope > .gc-m'); m?.querySelector('.gl-h')?.remove(); m?.querySelector('.gl-open')?.remove();
    if(off && m){ const h = m.querySelector(':scope > .gc-h, :scope > .gcal-h, :scope > header'); const btn = '<button class="nx-ib gl-open" data-a="glToggle" aria-label="Leiste ausklappen" title="Leiste ausklappen">'+GL_IC+'</button>';
      if(h) h.insertAdjacentHTML('afterbegin', btn); else { const ttl = has.querySelector('.gc-lh h1')?.textContent || ''; m.insertAdjacentHTML('afterbegin', '<header class="gc-h gl-h">'+btn+'<div class="gc-ht"><b>'+esc(ttl)+'</b></div></header>'); } } }; }
A.glToggle = () => { const k = 'gl-'+S.route; pref(k, pref(k)==='1' ? null : '1'); render(); };


/* ---------- nx82: Notes – Zwei-Finger-Zoom ohne Zeichnen, Strg+Mausrad ---------- */
NB.tp = new Map();
const nbScroll = () => document.getElementById('nb-scroll');
window.addEventListener('pointerdown', e => { if(e.pointerType!=='touch') return; const sc = nbScroll(); if(!sc || !sc.contains(e.target)) return;
  NB.tp.set(e.pointerId, {x:e.clientX, y:e.clientY});
  if(NB.tp.size===2 && !NB.penDown){ NB.liveCancel?.(); const [a,b] = [...NB.tp.values()]; const inner = sc.firstElementChild; const r = sc.getBoundingClientRect();
    NB.pinch = {d0:Math.hypot(a.x-b.x, a.y-b.y)||1, z0:NB.zoom||1, mx:(a.x+b.x)/2, my:(a.y+b.y)/2, sl:sc.scrollLeft, st:sc.scrollTop, ox:(a.x+b.x)/2 - r.left + sc.scrollLeft, oy:(a.y+b.y)/2 - r.top + sc.scrollTop, r:1, inner};
    if(inner){ inner.style.transformOrigin = NB.pinch.ox+'px '+NB.pinch.oy+'px'; inner.style.willChange = 'transform'; }
    e.preventDefault(); e.stopPropagation(); } }, {capture:true, passive:false});
window.addEventListener('pointermove', e => { if(!NB.tp.has(e.pointerId)) return; NB.tp.set(e.pointerId, {x:e.clientX, y:e.clientY}); const P = NB.pinch; if(!P || NB.tp.size<2) return;
  const [a,b] = [...NB.tp.values()]; const d = Math.hypot(a.x-b.x, a.y-b.y); const z = Math.max(.5, Math.min(3, P.z0*d/P.d0)); P.r = z/P.z0;
  const mx = (a.x+b.x)/2, my = (a.y+b.y)/2; P.dx = mx-P.mx; P.dy = my-P.my;
  if(P.inner) P.inner.style.transform = 'translate('+P.dx+'px,'+P.dy+'px) scale('+P.r+')'; e.preventDefault(); e.stopPropagation(); }, {capture:true, passive:false});
const nbTouchEnd = e => { if(!NB.tp.has(e.pointerId)) return; NB.tp.delete(e.pointerId); const P = NB.pinch; if(!P || NB.tp.size>=2) return;
  NB.pinch = null; const sc = nbScroll(); if(P.inner){ P.inner.style.transform = ''; P.inner.style.willChange = ''; }
  if(Math.abs(P.r-1) > .02){ NB.zoom = Math.round(P.z0*P.r*100)/100; nbRender(true); const sc2 = nbScroll(); if(sc2){ sc2.scrollLeft = P.ox*P.r - (P.mx - sc2.getBoundingClientRect().left) - (P.dx||0); sc2.scrollTop = P.oy*P.r - (P.my - sc2.getBoundingClientRect().top) - (P.dy||0); } }
  else if(sc){ sc.scrollLeft = P.sl - (P.dx||0); sc.scrollTop = P.st - (P.dy||0); }
  document.querySelectorAll('#nb-root .nb-zv,#nb-root [data-zoomlabel]').forEach(n=>n.textContent = Math.round(NB.zoom*100)+' %'); };
window.addEventListener('pointerup', nbTouchEnd, true); window.addEventListener('pointercancel', nbTouchEnd, true);
window.addEventListener('wheel', e => { const sc = nbScroll(); if(!sc || !sc.contains(e.target) || !(e.ctrlKey||e.metaKey)) return; e.preventDefault();
  NB.zoom = Math.max(.5, Math.min(3, Math.round((NB.zoom - Math.sign(e.deltaY)*.1)*100)/100)); nbRender(true); }, {passive:false});


/* ---------- nx83: Notes – schwebende Werkzeugleiste mit modernen Icons ---------- */
const NB_PH = {"pen": "<path d=\"M128,48,68.32,70.38a8,8,0,0,0-5.08,6.17L40,216l139.45-23.24a8,8,0,0,0,6.17-5.08L208,128Zm-4,104a20,20,0,1,1,20-20A20,20,0,0,1,124,152Z\" opacity=\"0.2\"/><path d=\"M248,92.68a15.86,15.86,0,0,0-4.69-11.31L174.63,12.68a16,16,0,0,0-22.63,0L123.57,41.11l-58,21.77A16.06,16.06,0,0,0,55.35,75.23L32.11,214.68A8,8,0,0,0,40,224a8.4,8.4,0,0,0,1.32-.11l139.44-23.24a16,16,0,0,0,12.35-10.17l21.77-58L243.31,104A15.87,15.87,0,0,0,248,92.68Zm-69.87,92.19L63.32,204l47.37-47.37a28,28,0,1,0-11.32-11.32L52,192.7,71.13,77.86,126,57.29,198.7,130ZM112,132a12,12,0,1,1,12,12A12,12,0,0,1,112,132Zm96-15.32L139.31,48l24-24L232,92.68Z\"/>", "pencil": "<path d=\"M221.66,90.34,192,120,136,64l29.66-29.66a8,8,0,0,1,11.31,0L221.66,79A8,8,0,0,1,221.66,90.34Z\" opacity=\"0.2\"/><path d=\"M227.31,73.37,182.63,28.68a16,16,0,0,0-22.63,0L36.69,152A15.86,15.86,0,0,0,32,163.31V208a16,16,0,0,0,16,16H92.69A15.86,15.86,0,0,0,104,219.31L227.31,96a16,16,0,0,0,0-22.63ZM92.69,208H48V163.31l88-88L180.69,120ZM192,108.68,147.31,64l24-24L216,84.68Z\"/>", "hl": "<path d=\"M136,176,96,216,24,192l64-64Z\" opacity=\"0.2\"/><path d=\"M253.66,106.34a8,8,0,0,0-11.32,0L192,156.69,109.66,74.34h0L107.31,72l50.35-50.34a8,8,0,1,0-11.32-11.32L96,60.69A16,16,0,0,0,93.18,79.5L72,100.69a16,16,0,0,0,0,22.62L76.69,128,18.34,186.34a8,8,0,0,0,3.13,13.25l72,24A7.88,7.88,0,0,0,96,224a8,8,0,0,0,5.66-2.34L136,187.31l4.69,4.69a16,16,0,0,0,22.62,0l21.18-21.18A16,16,0,0,0,203.31,168l50.35-50.34A8,8,0,0,0,253.66,106.34ZM93.84,206.85l-55-18.35L88,139.31,124.69,176ZM152,180.69l-10.34-10.35h0l-48-48h0L83.31,112,104,91.31,172.69,160Z\"/>", "er": "<path d=\"M160,168l-48,48H66.75L36.69,185.94a16,16,0,0,1,0-22.63L96,104Z\" opacity=\"0.2\"/><path d=\"M225,80.4,183.6,39a24,24,0,0,0-33.94,0L31,157.66a24,24,0,0,0,0,33.94l30.06,30.06A8,8,0,0,0,66.74,224H216a8,8,0,0,0,0-16h-84.7L225,114.34A24,24,0,0,0,225,80.4ZM108.68,208H70.05L42.33,180.28a8,8,0,0,1,0-11.31L96,115.31,148.69,168Zm105-105L160,156.69,107.31,104,161,50.34a8,8,0,0,1,11.32,0l41.38,41.38a8,8,0,0,1,0,11.31Z\"/>", "lasso": "<path d=\"M232,112c0,35.35-46.56,64-104,64S24,147.35,24,112,70.56,48,128,48,232,76.65,232,112Z\" opacity=\"0.2\"/><path d=\"M205.73,59.93C184.85,47.08,157.24,40,128,40S71.15,47.08,50.27,59.93C28.17,73.52,16,92,16,112S28.17,150.44,50.27,164c19,11.67,43.49,18.56,69.73,19.73v0a37.35,37.35,0,0,1-18.58,33c-14.64,8.86-34.62,9.52-49.72,1.64a8,8,0,1,0-7.4,14.18A66.4,66.4,0,0,0,75,240a67.31,67.31,0,0,0,34.74-9.5c17-10.27,26.29-26.86,26.29-46.7v0c26.24-1.17,50.76-8.06,69.73-19.73C227.83,150.44,240,132,240,112S227.83,73.52,205.73,59.93ZM67.41,155.18c5.24-9.55,15.45-12,23.53-11,10.9,1.42,21.86,9.13,26.61,23.42C99.11,166.45,81.85,162.16,67.41,155.18Zm129.94-4.77c-16.95,10.43-39.17,16.53-63.13,17.43a54.37,54.37,0,0,0-11.39-23.07A47.17,47.17,0,0,0,93,128.35c-17-2.2-31.72,5.11-39.38,18.7C39.64,137,32,124.73,32,112c0-14.21,9.47-27.86,26.65-38.43C77.05,62.23,101.68,56,128,56S179,62.23,197.35,73.55C214.53,84.12,224,97.77,224,112S214.53,139.84,197.35,150.41Z\"/>", "shape": "<path d=\"M64,64l40,120H24ZM200,76a44,44,0,1,0-44,44A44,44,0,0,0,200,76Zm-64,76v56h88V152Z\" opacity=\"0.2\"/><path d=\"M224,144H136a8,8,0,0,0-8,8v56a8,8,0,0,0,8,8h88a8,8,0,0,0,8-8V152A8,8,0,0,0,224,144Zm-8,56H144V160h72ZM71.59,61.47a8,8,0,0,0-15.18,0l-40,120A8,8,0,0,0,24,192h80a8,8,0,0,0,7.59-10.53ZM35.1,176,64,89.3,92.9,176ZM208,76a52,52,0,1,0-52,52A52.06,52.06,0,0,0,208,76Zm-88,0a36,36,0,1,1,36,36A36,36,0,0,1,120,76Z\"/>", "text": "<path d=\"M200,56V184a16,16,0,0,1-16,16H72a16,16,0,0,1-16-16V56Z\" opacity=\"0.2\"/><path d=\"M208,56V88a8,8,0,0,1-16,0V64H136V192h24a8,8,0,0,1,0,16H96a8,8,0,0,1,0-16h24V64H64V88a8,8,0,0,1-16,0V56a8,8,0,0,1,8-8H200A8,8,0,0,1,208,56Z\"/>", "note": "<path d=\"M216,160l-56,56V160Z\" opacity=\"0.2\"/><path d=\"M88,96a8,8,0,0,1,8-8h64a8,8,0,0,1,0,16H96A8,8,0,0,1,88,96Zm8,40h64a8,8,0,0,0,0-16H96a8,8,0,0,0,0,16Zm32,16H96a8,8,0,0,0,0,16h32a8,8,0,0,0,0-16ZM224,48V156.69A15.86,15.86,0,0,1,219.31,168L168,219.31A15.86,15.86,0,0,1,156.69,224H48a16,16,0,0,1-16-16V48A16,16,0,0,1,48,32H208A16,16,0,0,1,224,48ZM48,208H152V160a8,8,0,0,1,8-8h48V48H48Zm120-40v28.7L196.69,168Z\"/>", "tape": "<path d=\"M206.63,94.63,173.25,128,128,82.75l33.37-33.38a32,32,0,0,1,45.26,45.26ZM49.37,161.37a32,32,0,0,0,45.26,45.26L128,173.25,82.75,128ZM82.75,128,128,82.75,94.63,49.37A32,32,0,0,0,49.37,94.63Zm90.5,0L128,173.25l33.37,33.38a32,32,0,0,0,45.26-45.26Z\" opacity=\"0.2\"/><path d=\"M184.57,128l27.71-27.72a40,40,0,1,0-56.56-56.56L128,71.43,100.28,43.72a40,40,0,1,0-56.56,56.56L71.43,128,43.72,155.72a40,40,0,1,0,56.56,56.56L128,184.57l27.72,27.71a40,40,0,1,0,56.56-56.56ZM167,55A24,24,0,1,1,201,89l-27.72,27.72L139.31,82.75Zm-5.09,73L128,161.94,94.06,128,128,94.06ZM55,89h0A24,24,0,1,1,89,55l27.72,27.72L82.75,116.69ZM89,201A24,24,0,1,1,55,167l27.72-27.72,33.94,33.94Zm112,0A24,24,0,0,1,167,201l-27.72-27.72,33.94-33.94L201,167A24,24,0,0,1,201,201Zm-85-73a12,12,0,1,1,12,12A12,12,0,0,1,116,128Z\"/>", "laser": "<path d=\"M213.66,201,201,213.66a8,8,0,0,1-11.31,0l-51.31-51.31a8,8,0,0,0-13,2.46l-17.82,46.41a8,8,0,0,1-14.85-.71L40.41,50.44a8,8,0,0,1,10-10L210.51,92.68a8,8,0,0,1,.71,14.85l-46.41,17.82a8,8,0,0,0-2.46,13l51.31,51.31A8,8,0,0,1,213.66,201Z\" opacity=\"0.2\"/><path d=\"M88,24V16a8,8,0,0,1,16,0v8a8,8,0,0,1-16,0ZM16,104h8a8,8,0,0,0,0-16H16a8,8,0,0,0,0,16ZM124.42,39.16a8,8,0,0,0,10.74-3.58l8-16a8,8,0,0,0-14.31-7.16l-8,16A8,8,0,0,0,124.42,39.16Zm-96,81.69-16,8a8,8,0,0,0,7.16,14.31l16-8a8,8,0,1,0-7.16-14.31ZM219.31,184a16,16,0,0,1,0,22.63l-12.68,12.68a16,16,0,0,1-22.63,0L132.7,168,115,214.09c0,.1-.08.21-.13.32a15.83,15.83,0,0,1-14.6,9.59l-.79,0a15.83,15.83,0,0,1-14.41-11L32.8,52.92A16,16,0,0,1,52.92,32.8L213,85.07a16,16,0,0,1,1.41,29.8l-.32.13L168,132.69ZM208,195.31,156.69,144h0a16,16,0,0,1,4.93-26l.32-.14,45.95-17.64L48,48l52.2,159.86,17.65-46c0-.11.08-.22.13-.33a16,16,0,0,1,11.69-9.34,16.72,16.72,0,0,1,3-.28,16,16,0,0,1,11.3,4.69L195.31,208Z\"/>", "img": "<path d=\"M208,40H48a8,8,0,0,0-8,8V208a8,8,0,0,0,8,8h8.69L166.34,106.34a8,8,0,0,1,11.32,0L216,144.69V48A8,8,0,0,0,208,40ZM96,112a16,16,0,1,1,16-16A16,16,0,0,1,96,112Z\" opacity=\"0.2\"/><path d=\"M208,32H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM48,48H208v77.38l-24.69-24.7a16,16,0,0,0-22.62,0L53.37,208H48ZM208,208H76l96-96,36,36v60ZM96,120A24,24,0,1,0,72,96,24,24,0,0,0,96,120Zm0-32a8,8,0,1,1-8,8A8,8,0,0,1,96,88Z\"/>", "hand": "<path d=\"M208,76v76a80,80,0,0,1-80,80c-44.18,0-60.75-21.28-93.32-90a20,20,0,0,1,34.64-20L88,152V60a20,20,0,0,1,40,0V44a20,20,0,0,1,40,0V76a20,20,0,0,1,40,0Z\" opacity=\"0.2\"/><path d=\"M188,48a27.75,27.75,0,0,0-12,2.71V44a28,28,0,0,0-54.65-8.6A28,28,0,0,0,80,60v64l-3.82-6.13a28,28,0,0,0-48.6,27.82c16,33.77,28.93,57.72,43.72,72.69C86.24,233.54,103.2,240,128,240a88.1,88.1,0,0,0,88-88V76A28,28,0,0,0,188,48Zm12,104a72.08,72.08,0,0,1-72,72c-20.38,0-33.51-4.88-45.33-16.85C69.44,193.74,57.26,171,41.9,138.58a6.36,6.36,0,0,0-.3-.58,12,12,0,0,1,20.79-12,1.76,1.76,0,0,0,.14.23l18.67,30A8,8,0,0,0,96,152V60a12,12,0,0,1,24,0v60a8,8,0,0,0,16,0V44a12,12,0,0,1,24,0v76a8,8,0,0,0,16,0V76a12,12,0,0,1,24,0Z\"/>", "pages": "<path d=\"M112,56v48a8,8,0,0,1-8,8H56a8,8,0,0,1-8-8V56a8,8,0,0,1,8-8h48A8,8,0,0,1,112,56Zm88-8H152a8,8,0,0,0-8,8v48a8,8,0,0,0,8,8h48a8,8,0,0,0,8-8V56A8,8,0,0,0,200,48Zm-96,96H56a8,8,0,0,0-8,8v48a8,8,0,0,0,8,8h48a8,8,0,0,0,8-8V152A8,8,0,0,0,104,144Zm96,0H152a8,8,0,0,0-8,8v48a8,8,0,0,0,8,8h48a8,8,0,0,0,8-8V152A8,8,0,0,0,200,144Z\" opacity=\"0.2\"/><path d=\"M200,136H152a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V152A16,16,0,0,0,200,136Zm0,64H152V152h48v48ZM104,40H56A16,16,0,0,0,40,56v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V56A16,16,0,0,0,104,40Zm0,64H56V56h48v48Zm96-64H152a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V56A16,16,0,0,0,200,40Zm0,64H152V56h48v48Zm-96,32H56a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V152A16,16,0,0,0,104,136Zm0,64H56V152h48v48Z\"/>", "undo": "<path d=\"M80,40v96L32,88Z\" opacity=\"0.2\"/><path d=\"M168,80H88V40a8,8,0,0,0-13.66-5.66l-48,48a8,8,0,0,0,0,11.32l48,48A8,8,0,0,0,88,136V96h80a48,48,0,0,1,0,96H80a8,8,0,0,0,0,16h88a64,64,0,0,0,0-128ZM72,116.69,43.31,88,72,59.31Z\"/>", "redo": "<path d=\"M224,88l-48,48V40Z\" opacity=\"0.2\"/><path d=\"M172.94,143.39a8,8,0,0,0,8.72-1.73l48-48a8,8,0,0,0,0-11.32l-48-48A8,8,0,0,0,168,40V80H88a64,64,0,0,0,0,128h88a8,8,0,0,0,0-16H88a48,48,0,0,1,0-96h80v40A8,8,0,0,0,172.94,143.39ZM184,59.31,212.69,88,184,116.69Z\"/>", "more": "<path d=\"M152,128a24,24,0,1,1-24-24A24,24,0,0,1,152,128ZM48,104a24,24,0,1,0,24,24A24,24,0,0,0,48,104Zm160,0a24,24,0,1,0,24,24A24,24,0,0,0,208,104Z\" opacity=\"0.2\"/><path d=\"M128,96a32,32,0,1,0,32,32A32,32,0,0,0,128,96Zm0,48a16,16,0,1,1,16-16A16,16,0,0,1,128,144ZM48,96a32,32,0,1,0,32,32A32,32,0,0,0,48,96Zm0,48a16,16,0,1,1,16-16A16,16,0,0,1,48,144ZM208,96a32,32,0,1,0,32,32A32,32,0,0,0,208,96Zm0,48a16,16,0,1,1,16-16A16,16,0,0,1,208,144Z\"/>"};
const nbPh = k => '<svg viewBox="0 0 256 256" width="22" height="22" fill="currentColor" aria-hidden="true">'+(NB_PH[k]||'')+'</svg>';
{ const _nt = nbTopHtml; nbTopHtml = function(){ let h = _nt();
    h = h.replace(/<button class="nb-tool([^"]*)" data-a="nbTool" data-t="([a-z]+)"([^>]*)>[\s\S]*?<\/button>/g, (m0, cls, k, rest) => '<button class="nb-tool'+cls+'" data-a="nbTool" data-t="'+k+'"'+rest+'>'+nbPh(k)+'</button>');
    h = h.replace(/(<button class="nb-tb" data-a="nbPages"[^>]*>)[\s\S]*?(<\/button>)/, '$1'+nbPh('pages')+'$2');
    h = h.replace(/(<button class="nb-tb" data-a="nbUndo"[^>]*>)[\s\S]*?(<\/button>)/, '$1'+nbPh('undo')+'$2').replace(/(<button class="nb-tb" data-a="nbRedo"[^>]*>)[\s\S]*?(<\/button>)/, '$1'+nbPh('redo')+'$2');
    h = h.replace(/(<button class="nb-tb" data-a="nbMore"[^>]*>)[\s\S]*?(<\/button>)/, '$1'+nbPh('more')+'$2');
    return h; }; }


/* ---------- nx84: Logo im Stil der Profilbilder (zwei Menschen, Lavendel) ---------- */
const LOGO_AV = {};
const logoAv = (seed, x, y, w) => { if(!LOGO_AV[seed]){ try{ LOGO_AV[seed] = window.NX_AV(seed,'transparent').replace(/<metadata[\s\S]*?<\/metadata>/,''); }catch(e){ LOGO_AV[seed] = ''; } }
  const n = ++NX_LG; return LOGO_AV[seed].replace(/viewboxMask/g,'lgm'+n).replace('<svg','<svg x="'+x+'" y="'+y+'" width="'+w+'" height="'+w+'"'); };
NX_LOGO = (sz) => { const n = String(++NX_LG); return '<svg class="nx-logo" viewBox="0 0 64 64" width="'+(sz||32)+'" height="'+(sz||32)+'" role="img" aria-label="teachIO"><defs><clipPath id="lgc'+n+'"><rect x="2" y="2" width="60" height="60" rx="18"/></clipPath></defs>'+
  '<rect x="2" y="2" width="60" height="60" rx="18" fill="#DDE3FF"/><g clip-path="url(#lgc'+n+')"><circle cx="49" cy="15" r="6.5" fill="#FFD98A" stroke="#1C2024" stroke-width="2"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#1C2024" stroke-width="12"><path d="M29 7v17a8 8 0 0 0 8 8h4"/><path d="M21 15.5h17"/></g><g stroke="#fff" stroke-width="8"><path d="M29 7v17a8 8 0 0 0 8 8h4"/><path d="M21 15.5h17"/></g></g>'+logoAv('teachio-lehrerin-3',-8,24,42)+logoAv('teachio-kind-1',26,25,42)+'</g>'+
  '<rect x="2" y="2" width="60" height="60" rx="18" fill="none" stroke="#1C2024" stroke-width="2.4"/></svg>'; };

/* ---------- nx81: Anmeldung v5 ---------- */
const L5_ILL = {login:'BookLover', access:'BackToSchool', pw:'Thoughts', sent:'HighFive'};
const L5_BRAND = () => '<div class="l5-brand">'+logo(34)+'<span class="wm">teach<b>IO</b></span></div>';
function l5Paper(m){ return '<section class="l5-paper" aria-hidden="true">'+L5_BRAND()+
    '<div class="l5-copy"><h2>Alles aus dem Unterricht<br>an einem Ort.</h2><p>Stunden, Hausaufgaben, Klausuren und Nachrichten – für Lehrkräfte und ihre Schülerinnen und Schüler.</p></div>'+
    '<div class="l5-crowd">'+['teachio-a1','teachio-b2','teachio-c3','teachio-d4','teachio-e5','teachio-f6','teachio-g7'].map((sd,i)=>'<span class="l5-p" style="--i:'+i+'">'+AV_PASTEL.reduce((t,c)=>t.split(c).join(AV_PASTEL[(i*3)%8]), avNew({id:sd}))+'</span>').join('')+'</div>'+
    '<div class="l5-ill l5-trio"><span class="l5-side l5-s1">'+udSvg(m==='login'?'Hello':'Studying')+'</span><span class="l5-main">'+udSvg(L5_ILL[m]||'BookLover')+'</span><span class="l5-side l5-s2">'+udSvg(m==='login'?'TakingNotes':'Hello')+'</span></div></section>'; }
function l5Back(){ return '<button type="button" class="l5-back" data-a="lgMode" data-m="login">'+mi('arrow_back','sm')+'<span>Zur Anmeldung</span></button>'; }
function l5Field(id, label, attrs, ta){ return '<div class="l5-fd"><label for="'+id+'">'+label+'</label>'+(ta ? '<textarea class="l5-in l5-ta" id="'+id+'" '+attrs+'></textarea>' : '<input class="l5-in" id="'+id+'" '+attrs+'>')+'</div>'; }
function loginView(){ const m = S.ui.lgMode || 'login'; let f = '';
  if(m==='login') f = '<form id="loginForm" class="l5-f" autocomplete="on" novalidate>'+
      '<h1>Anmelden</h1><p class="l5-sub">Mit dem Zugang, den du von deiner Lehrkraft bekommen hast.</p>'+
      l5Field('lg-user','Benutzername','name="username" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="z. B. amira" required')+
      l5Field('lg-pw','Passwort','name="password" type="password" autocomplete="current-password" placeholder="Dein Passwort" required')+
      '<div class="l5-row"><label class="lgs-show l5-show"><input type="checkbox" data-a="pwToggle"><span>Passwort anzeigen</span></label><button type="button" class="l5-link" data-a="lgMode" data-m="pw">Passwort vergessen?</button></div>'+
      '<div class="auth-err l5-err" id="auth-err" role="alert"></div>'+
      '<button class="l5-btn" type="submit" id="lg-btn">Anmelden</button>'+
      '<div class="l5-alt"><span>Noch keinen Zugang?</span><button type="button" class="l5-link" data-a="lgMode" data-m="access">Zugang anfordern</button></div></form>';
  if(m==='access'){ const r = S.ui.lgRole || 'student';
    f = '<form class="l5-f" id="rqForm" novalidate>'+l5Back()+'<h1>Zugang anfordern</h1><p class="l5-sub">Die Anfrage geht direkt an die Lehrkraft. Sie legt deinen Zugang an und gibt dir die Daten persönlich.</p>'+
      '<div class="l5-seg" role="radiogroup" aria-label="Ich bin"><button type="button" role="radio" aria-checked="'+(r==='student')+'" class="'+(r==='student'?'on':'')+'" data-a="lgRole" data-r="student">Schüler/in</button><button type="button" role="radio" aria-checked="'+(r==='teacher')+'" class="'+(r==='teacher'?'on':'')+'" data-a="lgRole" data-r="teacher">Lehrkraft</button></div>'+
      l5Field('rq-name','Vor- und Nachname','maxlength="80" autocomplete="name" placeholder="z. B. Lea Müller" required')+
      (r==='student' ? '<div class="l5-two">'+l5Field('rq-kl','Klasse','maxlength="20" inputmode="text" placeholder="z. B. 5"')+l5Field('rq-sch','Schule','maxlength="120" placeholder="optional"')+'</div>'
                     : l5Field('rq-sch','Schule','maxlength="120" placeholder="Name der Schule"'))+
      l5Field('rq-msg','Nachricht <small>optional</small>','maxlength="500" rows="2" placeholder="'+(r==='student'?'z. B. Ich bin in der Nachhilfe bei …':'z. B. Ich möchte teachIO für meine Klasse nutzen.')+'"', true)+
      '<div class="auth-err l5-err" id="rq-err" role="alert"></div><button class="l5-btn" type="submit">Anfrage senden</button></form>'; }
  if(m==='pw') f = '<form class="l5-f" id="pwForm" novalidate>'+l5Back()+'<h1>Passwort vergessen</h1><p class="l5-sub">Trag deinen Namen und Benutzernamen ein. Deine Lehrkraft setzt ein neues Passwort und gibt es dir persönlich.</p>'+
      l5Field('pq-name','Dein Name','maxlength="80" autocomplete="name" placeholder="z. B. Amira" required')+
      l5Field('pq-user','Benutzername','maxlength="40" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="z. B. amira"')+
      l5Field('pq-msg','Nachricht <small>optional</small>','maxlength="500" rows="2" placeholder="z. B. Ich habe es auf dem Tablet vergessen."', true)+
      '<div class="auth-err l5-err" id="pq-err" role="alert"></div><button class="l5-btn" type="submit">Anfrage senden</button></form>';
  if(m==='sent') f = '<div class="l5-f l5-sent"><span class="l5-ok">'+mi('check')+'</span><h1>Anfrage gesendet</h1><p class="l5-sub">Deine Lehrkraft sieht die Anfrage in teachIO und meldet sich bei dir – meist beim nächsten Unterricht.</p><button type="button" class="l5-btn" data-a="lgMode" data-m="login">Zur Anmeldung</button></div>';
  return '<div class="lgs lg5" data-m="'+m+'">'+l5Paper(m)+'<section class="l5-sheet"><div class="l5-mtop">'+L5_BRAND()+'<div class="l5-mcrowd" aria-hidden="true">'+['teachio-a1','teachio-b2','teachio-c3','teachio-d4','teachio-e5','teachio-f6'].map((sd,i)=>'<span class="l5-p" style="--i:'+i+'">'+AV_PASTEL.reduce((t,c)=>t.split(c).join(AV_PASTEL[(i*3)%8]), avNew({id:sd}))+'</span>').join('')+'</div><div class="l5-mill l5-trio" aria-hidden="true"><span class="l5-side l5-s1">'+udSvg(m==='login'?'Hello':'Studying')+'</span><span class="l5-main">'+udSvg(L5_ILL[m]||'BookLover')+'</span><span class="l5-side l5-s2">'+udSvg(m==='login'?'TakingNotes':'Hello')+'</span></div></div><div class="l5-in-wrap">'+f+'</div><div class="l5-foot">© '+new Date().getFullYear()+' teachIO</div></section></div>'; }
A.lgMode = el => { S.ui.lgMode = el.dataset.m; const app = document.getElementById('app'); app.innerHTML = loginView(); app.scrollTop = 0; window.scrollTo(0,0);
  const first = app.querySelector('.l5-f input:not([type=checkbox])'); if(first && matchMedia('(min-width:901px)').matches) first.focus({preventScroll:true}); };
A.lgRole = el => { S.ui.lgRole = el.dataset.r; const keep = {}; ['rq-name','rq-sch','rq-msg'].forEach(id=>keep[id] = document.getElementById(id)?.value||''); document.getElementById('app').innerHTML = loginView(); Object.entries(keep).forEach(([id,v])=>{ const e = document.getElementById(id); if(e) e.value = v; }); document.querySelector('#app .l5-seg .on')?.focus({preventScroll:true}); };


/* ---------- nx85: App-Icons im Strich-Stil von Logo & Anmeldung ---------- */
const LX_IC = {"start": ["#E6E8EE", "<path d=\"M14 31 32 16l18 15v16a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3z\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><rect x=\"27\" y=\"36\" width=\"10\" height=\"14\" rx=\"2\" fill=\"#FFD98A\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"46\" cy=\"16\" r=\"5\" fill=\"#FFD98A\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>"], "kurse": ["#DDE3FF", "<path d=\"M8 25 32 15l24 10-24 10z\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M18 30v9c0 3 6 6 14 6s14-3 14-6v-9\" fill=\"#C3CCF7\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M52 27v11\" fill=\"none\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"52\" cy=\"40\" r=\"2.6\" fill=\"#FFD98A\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>"], "kursmappe": ["#FFE1D3", "<path d=\"M12 18c6-2.6 13-2.4 20 1.6v28c-7-4-14-4.2-20-1.6z\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M52 18c-6-2.6-13-2.4-20 1.6v28c7-4 14-4.2 20-1.6z\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M17 26c3-.8 6-.6 9 .6M17 32c3-.8 6-.6 9 .6M38 26.6c3-1.2 6-1.4 9-.6\" fill=\"none\" stroke=\"#1C2024\" stroke-width=\"1.8\" stroke-linecap=\"round\"/><path d=\"M40 33h6v12l-3-2-3 2z\" fill=\"#F28B6E\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>"], "klausuren": ["#C9EFE3", "<rect x=\"16\" y=\"11\" width=\"32\" height=\"42\" rx=\"4\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M22 22h14M22 29h20M22 36h12\" fill=\"none\" stroke=\"#1C2024\" stroke-width=\"2\" stroke-linecap=\"round\"/><circle cx=\"42\" cy=\"44\" r=\"8\" fill=\"#FFD98A\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M38.5 44l2.5 2.5 4.5-5\" fill=\"none\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>"], "fortschritt": ["#D6ECFB", "<rect x=\"13\" y=\"13\" width=\"38\" height=\"38\" rx=\"6\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><rect x=\"19\" y=\"34\" width=\"6\" height=\"11\" rx=\"1.5\" fill=\"#C3CCF7\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><rect x=\"29\" y=\"27\" width=\"6\" height=\"18\" rx=\"1.5\" fill=\"#9ED8C6\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><rect x=\"39\" y=\"20\" width=\"6\" height=\"25\" rx=\"1.5\" fill=\"#FFD98A\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>"], "kalender": ["#FFD6DE", "<rect x=\"13\" y=\"16\" width=\"38\" height=\"35\" rx=\"6\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M13 26h38\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M13 22a6 6 0 0 1 6-6h26a6 6 0 0 1 6 6v4H13z\" fill=\"#F28B9B\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M23 12v8M41 12v8\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"24\" cy=\"35\" r=\"2\" fill=\"#1C2024\"/><circle cx=\"32\" cy=\"35\" r=\"2\" fill=\"#1C2024\"/><circle cx=\"40\" cy=\"35\" r=\"2\" fill=\"#1C2024\"/><circle cx=\"24\" cy=\"43\" r=\"2\" fill=\"#1C2024\"/><rect x=\"29.5\" y=\"40.5\" width=\"5\" height=\"5\" rx=\"1.5\" fill=\"#FFD98A\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>"], "nachrichten": ["#E8DDFB", "<path d=\"M14 15h30a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6H28l-8 7v-7h-6a6 6 0 0 1-6-6V21a6 6 0 0 1 6-6z\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"21\" cy=\"28\" r=\"2.4\" fill=\"#1C2024\"/><circle cx=\"29\" cy=\"28\" r=\"2.4\" fill=\"#1C2024\"/><circle cx=\"37\" cy=\"28\" r=\"2.4\" fill=\"#1C2024\"/><circle cx=\"50\" cy=\"18\" r=\"4.5\" fill=\"#F28B6E\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>"], "dateien": ["#FFEDB8", "<path d=\"M10 20a4 4 0 0 1 4-4h11l4 5h21a4 4 0 0 1 4 4v21a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4z\" fill=\"#FFD98A\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M10 27h44v19a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4z\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M20 38h14\" fill=\"none\" stroke=\"#1C2024\" stroke-width=\"2\" stroke-linecap=\"round\"/>"], "dokumente": ["#DDE3FF", "<path d=\"M18 10h20l10 10v32a3 3 0 0 1-3 3H18a3 3 0 0 1-3-3V13a3 3 0 0 1 3-3z\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M38 10v10h10\" fill=\"#C3CCF7\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M22 30h18M22 37h18M22 44h11\" fill=\"none\" stroke=\"#1C2024\" stroke-width=\"2\" stroke-linecap=\"round\"/>"], "schueler": ["#C9EFE3", "<circle cx=\"24\" cy=\"25\" r=\"7\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"41\" cy=\"27\" r=\"6\" fill=\"#FFD98A\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M11 49c1-8 6-12 13-12s12 4 13 12\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M33 40c2-2 5-3 8-3 6 0 10 4 11 12H37\" fill=\"#9ED8C6\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>"], "notizen": ["#FFE1D3", "<rect x=\"14\" y=\"10\" width=\"30\" height=\"42\" rx=\"4\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M19 10v42\" stroke=\"#1C2024\" stroke-width=\"1.8\"/><path d=\"M24 22h14M24 29h14\" fill=\"none\" stroke=\"#1C2024\" stroke-width=\"1.8\" stroke-linecap=\"round\"/><g transform=\"rotate(35 46 36)\"><rect x=\"42\" y=\"20\" width=\"8\" height=\"24\" rx=\"1.5\" fill=\"#FFC94D\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M42 44l4 6 4-6z\" fill=\"#F7E2C6\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g>"], "anfragen": ["#FFEDB8", "<path d=\"M10 34l8-18h28l8 18v13a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M10 34h12l3 5h14l3-5h12\" fill=\"#FFD98A\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M26 22l6 5 6-5\" fill=\"none\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>"], "aufgaben": ["#C9EFE3", "<rect x=\"15\" y=\"12\" width=\"34\" height=\"42\" rx=\"5\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><rect x=\"25\" y=\"8\" width=\"14\" height=\"8\" rx=\"3\" fill=\"#9ED8C6\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M21 27l3 3 5-5M21 39l3 3 5-5\" fill=\"none\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M33 28h10M33 40h10\" fill=\"none\" stroke=\"#1C2024\" stroke-width=\"2\" stroke-linecap=\"round\"/>"], "profil": ["#DDE3FF", "<circle cx=\"32\" cy=\"25\" r=\"9\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M15 51c1.5-10 8-15 17-15s15.5 5 17 15\" fill=\"#C3CCF7\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"46\" cy=\"16\" r=\"4.5\" fill=\"#FFD98A\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>"], "sicherheit": ["#E6E8EE", "<rect x=\"16\" y=\"28\" width=\"32\" height=\"24\" rx=\"5\" fill=\"#FFD98A\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M22 28v-6a10 10 0 0 1 20 0v6\" fill=\"none\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"32\" cy=\"39\" r=\"3\" fill=\"#1C2024\"/><path d=\"M32 42v4\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>"], "darstellung": ["#FFE1D3", "<path d=\"M32 11c-12 0-21 9-21 20 0 9 6 14 12 14 4 0 4-4 7-4 4 0 3 9 9 9 8 0 14-8 14-18 0-12-9-21-21-21z\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"22\" cy=\"28\" r=\"3.4\" fill=\"#F28B6E\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"31\" cy=\"20\" r=\"3.4\" fill=\"#FFD98A\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"41\" cy=\"23\" r=\"3.4\" fill=\"#9ED8C6\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"43\" cy=\"33\" r=\"3.4\" fill=\"#C3CCF7\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>"], "bedienung": ["#D6ECFB", "<rect x=\"12\" y=\"14\" width=\"40\" height=\"28\" rx=\"5\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M24 50h16M32 42v8\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M33 24l12 5-5 2-2 5z\" fill=\"#FFD98A\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>"], "mitteilungen": ["#FFEDB8", "<path d=\"M20 40V29a12 12 0 0 1 24 0v11l4 5H16z\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M28 49a4 4 0 0 0 8 0\" fill=\"none\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"44\" cy=\"18\" r=\"5\" fill=\"#F28B6E\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>"], "daten": ["#C9EFE3", "<ellipse cx=\"32\" cy=\"17\" rx=\"15\" ry=\"5.5\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M17 17v28c0 3 7 5.5 15 5.5s15-2.5 15-5.5V17\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M17 26c0 3 7 5.5 15 5.5S47 29 47 26M17 36c0 3 7 5.5 15 5.5S47 39 47 36\" fill=\"none\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"40\" cy=\"46\" r=\"1\" fill=\"#1C2024\"/>"], "einstellungen": ["#E6E8EE", "<path d=\"M29 10h6l1.5 6 4.5 2 5.5-3 4 4-3 5.5 2 4.5 6 1.5v6l-6 1.5-2 4.5 3 5.5-4 4-5.5-3-4.5 2L35 54h-6l-1.5-6-4.5-2-5.5 3-4-4 3-5.5-2-4.5-6-1.5v-6l6-1.5 2-4.5-3-5.5 4-4 5.5 3 4.5-2z\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"32\" cy=\"32\" r=\"7\" fill=\"#FFD98A\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>"], "lernstand": ["#FFEDB8", "<path d=\"M32 10l6.2 12.6 13.8 2-10 9.8 2.4 13.8L32 41.7l-12.4 6.5 2.4-13.8-10-9.8 13.8-2z\" fill=\"#FFD98A\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>"], "benutzer": ["#C9EFE3", "<circle cx=\"24\" cy=\"25\" r=\"7\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"41\" cy=\"27\" r=\"6\" fill=\"#FFD98A\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M11 49c1-8 6-12 13-12s12 4 13 12\" fill=\"#FFFFFF\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M33 40c2-2 5-3 8-3 6 0 10 4 11 12H37\" fill=\"#9ED8C6\" stroke=\"#1C2024\" stroke-width=\"2.4\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>"]};
{ const _sx2 = sxSvg; sxSvg = function(k, cls=''){ const d = LX_IC[k]; if(!d) return _sx2(k, cls);
    return '<svg class="sx sxa sxl '+cls+'" viewBox="0 0 64 64" aria-hidden="true"><rect x="2" y="2" width="60" height="60" rx="18" fill="'+d[0]+'"/>'+d[1]+'<rect x="2" y="2" width="60" height="60" rx="18" fill="none" stroke="#1C2024" stroke-width="2.4"/></svg>'; }; }


/* ---------- nx86: Begrüßungsbild im neuen Strich-Stil (Menschen wie die Profilbilder) ---------- */
const greetScene = () => { const n = ++NX_LG; const pp = (seed, x, y, w, bg) => '<circle cx="'+(x+w/2)+'" cy="'+(y+w/2)+'" r="'+(w*0.42)+'" fill="'+bg+'" stroke="#1C2024" stroke-width="2.2"/>'+logoAv(seed, x, y, w);
  return '<svg class="gs-scene" viewBox="0 0 340 132" aria-hidden="true" preserveAspectRatio="xMidYMax meet">'+
    '<circle cx="292" cy="30" r="13" fill="#FFD98A" stroke="#1C2024" stroke-width="2.2"/>'+
    '<g fill="#fff" stroke="#1C2024" stroke-width="2.2" stroke-linejoin="round"><path d="M28 40c8-3.4 17-3.2 26 2v28c-9-5.2-18-5.4-26-2z"/><path d="M80 40c-8-3.4-17-3.2-26 2v28c9-5.2 18-5.4 26-2z"/></g>'+
    '<path d="M300 76l3.4 7 7.6 1-5.5 5.4 1.3 7.6-6.8-3.6-6.8 3.6 1.3-7.6-5.5-5.4 7.6-1z" fill="#C9EFE3" stroke="#1C2024" stroke-width="2" stroke-linejoin="round"/>'+
    '<path d="M18 128h304" stroke="#1C2024" stroke-width="2.2" stroke-linecap="round"/>'+
    pp('teachio-kind-1', 84, 44, 84, '#FFE1D3')+pp('teachio-lehrerin-3', 128, 6, 122, '#DDE3FF')+pp('teachio-c3', 214, 46, 82, '#C9EFE3')+'</svg>'; };
{ const _vs3 = vStart; vStart = function(){ const h = _vs3(); if(!h.includes('ss-greet3')) return h; return h.replace(/(<div class="ss-gi">)[\s\S]*?(<\/div><\/section>)/, '$1'+greetScene()+'$2'); }; }

boot();
})();
