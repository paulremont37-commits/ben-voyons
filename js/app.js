(() => {
'use strict';
const D = window.BV, app = document.getElementById('app');
const KEY = 'bv-ben-voyons-v1';
const ADMIN = /[?&]admin\b/.test(location.search);
const def = () => ({cine:false,d:0,frags:[],stars:{},secrets:[],q:{},visited:[],lastWin:0,gauge:100,daily:'',name:'',ar:true,cur:null,hideInstall:false,badges:[],test:false,testPos:null,coords:{},onboard:false,perm:{cam:null,geo:null,mot:null}});
let S; try { S = {...def(), ...JSON.parse(localStorage.getItem(KEY) || '{}')}; } catch { S = def(); }
if (!ADMIN) { S.test = false; S.coords = {}; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
let timers = [], cleanups = [], stream = null, deferredInstall = null, cur = {name:null,arg:null};
const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
const every = (fn, ms) => { const t = setInterval(fn, ms); timers.push(t); return t; };
const clearAll = () => { timers.forEach(t => { clearTimeout(t); clearInterval(t); }); timers = []; cleanups.forEach(f => f()); cleanups = []; };
const $ = (s, r = document) => r.querySelector(s);
const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };


/* ---------- GPS / boussole ---------- */
const GPS = {pos:null, acc:null, err:null, id:null}, HEAD = {v:null}, gpsL = new Set();
const onGPS = fn => { gpsL.add(fn); cleanups.push(() => gpsL.delete(fn)); };
const emitGPS = () => gpsL.forEach(f => { try { f(); } catch {} });
const PL = p => (S.coords && S.coords[p.id]) || {lat:p.lat, lng:p.lng};
const curPos = () => (S.test && ADMIN) ? (S.testPos || {lat:D.gare.lat, lng:D.gare.lng}) : GPS.pos;
function startGPS() {
  if ((S.test && ADMIN) || GPS.id != null) return;
  if (!navigator.geolocation) { GPS.err = 0; emitGPS(); return; }
  GPS.id = navigator.geolocation.watchPosition(p => { GPS.pos = {lat:p.coords.latitude, lng:p.coords.longitude}; GPS.acc = p.coords.accuracy; GPS.err = null; emitGPS(); }, e => { GPS.err = e.code; emitGPS(); }, {enableHighAccuracy:true, maximumAge:2000, timeout:20000});
}
const toRad = x => x * Math.PI / 180;
const distM = (a, b) => { const R = 6371000, dLa = toRad(b.lat - a.lat), dLo = toRad(b.lng - a.lng), s = Math.sin(dLa / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(s)); };
const bearingTo = (a, b) => { const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat)), x = Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) - Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng)); return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360; };
const fmtD = m => m == null ? '—' : m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km';
const distTo = p => { const c = curPos(); return c ? distM(c, PL(p)) : null; };
const radiusOf = p => (p.radius || 15) + (S.test ? 0 : Math.min(10, (GPS.acc || 0) / 2));
const canScan = p => S.test || (distTo(p) != null && distTo(p) <= radiusOf(p));
function startCompass() {
  const h = e => { let v = null;
    if (e.webkitCompassHeading != null) v = e.webkitCompassHeading;
    else if (e.alpha != null && e.beta != null && e.gamma != null && (e.absolute || e.type === 'deviceorientationabsolute')) {
      const r = Math.PI / 180, a = e.alpha * r, b = e.beta * r, g = e.gamma * r;
      const x = -Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g), y = -Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g);
      v = (Math.atan2(x, y) / r + 360) % 360; }
    if (v != null) { if (HEAD.v != null) { const dl = ((v - HEAD.v + 540) % 360) - 180; v = (HEAD.v + dl * 0.35 + 360) % 360; } HEAD.v = v; emitGPS(); } };
  window.addEventListener('deviceorientationabsolute', h, true); window.addEventListener('deviceorientation', h, true);
  cleanups.push(() => { window.removeEventListener('deviceorientationabsolute', h, true); window.removeEventListener('deviceorientation', h, true); });
}

const FOV = 62;
const relDeg = br => HEAD.v == null ? 0 : ((br - HEAD.v + 540) % 360) - 180;
const scrX = rel => app.clientWidth / 2 + rel / (FOV / 2) * (app.clientWidth / 2);
async function reqCam() { const ok = await startCam(); S.perm.cam = ok ? 'ok' : 'no'; save(); return ok; }
function reqGeo() { return new Promise(res => { if (!navigator.geolocation) { S.perm.geo = 'no'; save(); return res(false); } navigator.geolocation.getCurrentPosition(p => { GPS.pos = {lat:p.coords.latitude, lng:p.coords.longitude}; GPS.acc = p.coords.accuracy; S.perm.geo = 'ok'; save(); startGPS(); res(true); }, () => { S.perm.geo = 'no'; save(); res(false); }, {enableHighAccuracy:true, timeout:15000}); }); }
async function reqMot() { try { if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) { const r = await DeviceOrientationEvent.requestPermission(); S.perm.mot = r === 'granted' ? 'ok' : 'no'; } else S.perm.mot = 'ok'; if (window.DeviceMotionEvent && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission(); } catch { S.perm.mot = 'no'; } save(); return S.perm.mot === 'ok'; }
const permChip = k => S.perm[k] === 'ok' ? '<span class="pill" style="background:var(--vert);font-size:12px">Activé ✓</span>' : S.perm[k] === 'no' ? '<span class="pill r" style="font-size:12px">Refusé</span>' : '<span class="pill" style="font-size:12px">À activer</span>';
const gpsMsg = () => (S.test && ADMIN) ? 'Mode test : position simulée' : GPS.err === 1 ? 'Position refusée : autorise-la dans les réglages' : GPS.err != null ? 'Position indisponible' : GPS.pos ? 'GPS ±' + Math.round(GPS.acc) + ' m' : 'Recherche de ta position…';

/* ---------- characters ---------- */
const peut = (w = 120, q = true) => `<svg width="${w}" viewBox="0 0 120 ${q ? 152 : 132}" style="overflow:visible">${q ? '<text x="62" y="34" text-anchor="middle" font-family="Bricolage Grotesque" font-weight="800" font-size="58" fill="#D8432C" transform="rotate(8 62 20)">?</text>' : ''}<g transform="translate(0 ${q ? 0 : -20})"><ellipse cx="38" cy="142" rx="16" ry="9" fill="#2A2831"/><ellipse cx="84" cy="142" rx="16" ry="9" fill="#2A2831"/><circle cx="60" cy="90" r="56" fill="#fff" stroke="#2A2831" stroke-width="6"/><ellipse cx="46" cy="86" rx="6.5" ry="10" fill="#2A2831"/><ellipse cx="76" cy="84" rx="6.5" ry="10" fill="#2A2831"/><circle cx="44" cy="82" r="2" fill="#fff"/><circle cx="74" cy="80" r="2" fill="#fff"/><path d="M32 66 L56 71 M66 69 L90 61" stroke="#2A2831" stroke-width="5" stroke-linecap="round"/><ellipse cx="29" cy="102" rx="8" ry="5" fill="#D8432C"/><ellipse cx="93" cy="100" rx="8" ry="5" fill="#D8432C"/><path d="M50 112 L68 109" stroke="#2A2831" stroke-width="5" stroke-linecap="round"/></g></svg>`;
const cert = (w = 64) => `<svg width="${w}" viewBox="0 0 64 104" style="overflow:visible"><rect x="3" y="3" width="58" height="74" rx="8" fill="#2A2831" stroke="#fff" stroke-width="3"/><rect x="12" y="28" width="16" height="9" fill="#fff"/><rect x="36" y="28" width="16" height="9" fill="#fff"/><path d="M10 22 L30 27 M54 22 L36 27" stroke="#fff" stroke-width="4"/><rect x="18" y="55" width="28" height="4" fill="#fff"/><rect x="10" y="84" width="18" height="12" rx="3" fill="#2A2831" stroke="#fff" stroke-width="2"/><rect x="36" y="84" width="18" height="12" rx="3" fill="#2A2831" stroke="#fff" stroke-width="2"/></svg>`;
const joueur = (w = 70, txt = 'TOI') => `<svg width="${w}" viewBox="0 0 70 130" style="overflow:visible"><circle cx="35" cy="20" r="18" fill="#8A8578" stroke="#fff" stroke-width="3"/><rect x="5" y="46" width="60" height="82" rx="30" fill="#8A8578" stroke="#fff" stroke-width="3"/><text x="35" y="92" text-anchor="middle" font-family="Bricolage Grotesque" font-weight="800" font-size="13" fill="#fff">${txt}</text></svg>`;
const ic = {
  pin:'<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.1-7-11a7 7 0 0114 0c0 4.9-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  list:'<svg viewBox="0 0 24 24"><path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6.5h9M11 12.5h9M11 18.5h9"/></svg>',
  scan:'<svg viewBox="0 0 24 24"><path d="M4 8V5h3M17 4h3v3M20 16v3h-3M7 20H4v-3"/><circle cx="12" cy="12" r="3"/></svg>',
  col:'<svg viewBox="0 0 24 24"><rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/></svg>',
  user:'<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4.5 20c.8-4 3.8-6 7.5-6s6.7 2 7.5 6"/></svg>'
};

/* ---------- game state helpers ---------- */
const rankIdx = d => { let i = 0; D.ranks.forEach((r, k) => { if (d >= r[0]) i = k; }); return i; };
const rankName = () => D.ranks[rankIdx(S.d)][1];
const xpPct = () => { const i = rankIdx(S.d), a = D.ranks[i][0], b = D.ranks[i + 1]; return b ? Math.round((S.d - a) / (b[0] - a) * 100) : 100; };
const addDoutes = n => { const before = rankIdx(S.d); S.d = Math.max(0, S.d + n); save(); if (rankIdx(S.d) > before) toast('Nouveau rang : ' + rankName() + ' !'); };
const derive = () => Date.now() - S.lastWin < 20 * 60 * 1000 && S.lastWin > 0;
const doneCount = () => S.frags.length;
function toast(t, ms = 2600) { const e = document.createElement('div'); e.className = 'toast'; e.textContent = t; app.appendChild(e); setTimeout(() => e.remove(), ms); vib(30); }
function unlock(id) {
  if (S.secrets.includes(id)) return false;
  S.secrets.push(id); addDoutes(150); save(); go('secret', id); return true;
}
function quest(id, pts, label) {
  if (S.q[id]) return; S.q[id] = true; addDoutes(pts); save(); toast('Quête « ' + label + ' » réussie : +' + pts + ' doutes');
}
const mmss = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');

/* ---------- common UI ---------- */
const hud = (over = false) => `<div class="hud ${over ? 'over' : ''}"><div class="avatar">?</div><div><div class="lvl">Niv. ${rankIdx(S.d) + 1} · ${rankName()}</div><div class="xp"><i style="width:${xpPct()}%"></i></div></div><div class="sp"></div><div class="pill"><span class="dia"></span>${S.d}</div>${derive() ? '<div class="pill r">×2</div>' : ''}</div>`;
const nav = on => `<div class="nav">
 <button data-go="carte" class="${on === 'carte' ? 'on' : ''}">${ic.pin}Carte</button>
 <button data-go="quetes" class="${on === 'quetes' ? 'on' : ''}">${ic.list}Quêtes</button>
 <button class="scan" data-act="scan" aria-label="Scanner">${ic.scan}</button>
 <button data-go="collection" class="${on === 'collection' ? 'on' : ''}">${ic.col}Collection</button>
 <button data-go="profil" class="${on === 'profil' ? 'on' : ''}">${ic.user}Profil</button></div>`;
const back = (to, label = '← Retour') => `<button data-go="${to}" style="display:block;font-weight:700;color:#b8b8bf;margin-bottom:14px">${label}</button>`;

/* ---------- camera ---------- */
async function startCam() {
  if (stream) return true;
  try { stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}, audio:false}); return true; }
  catch { return false; }
}
const camLayer = () => `<div class="cam" id="cam"><div class="b" style="left:0;top:0;width:28%;height:48%"></div><div class="b" style="right:0;top:6%;width:26%;height:44%;opacity:.7"></div><div class="b" style="left:32%;top:18%;width:22%;height:30%;opacity:.5"></div><div class="stairs">${Array.from({length:8},(_, i) => `<i style="bottom:${i * 12}%;left:${i * 2}%;right:${i * 2}%"></i>`).join('')}</div><div class="fog"></div></div>`;
function attachCam() {
  const c = $('#cam'); if (!c || !stream || !S.ar) return;
  const v = document.createElement('video'); v.autoplay = true; v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.srcObject = stream;
  c.prepend(v); c.classList.add('live'); v.play().catch(() => {});
}

/* ---------- router ---------- */
function go(name, arg) {
  clearAll(); cur = {name, arg};
  const r = screens[name]; if (!r) return;
  const out = r(arg);
  const el = document.createElement('div'); el.className = 'screen'; el.innerHTML = out.html;
  app.querySelectorAll('.screen').forEach(s => s.remove()); app.appendChild(el);
  attachCam(); out.after && out.after(el);
}
app.addEventListener('click', e => {
  const t = e.target.closest('[data-go],[data-act]'); if (!t) return;
  if (t.dataset.go) { const [n, a] = t.dataset.go.split(':'); go(n, a); }
  else if (acts[t.dataset.act]) acts[t.dataset.act](t.dataset.arg, t);
});

/* ---------- cinematic ---------- */
const wall = gaps => `<div style="background:var(--rouge);padding:20px;display:grid;grid-template-columns:repeat(6,1fr);gap:8px;border-bottom:4px solid #555">${D.words.map((w, i) => `<div style="height:36px;border-radius:3px;display:grid;place-items:center;font:700 13px Caveat,cursive;${gaps.includes(i) ? 'background:#B73A27' : 'background:var(--noir);color:#fff'}">${gaps.includes(i) ? '' : w}</div>`).join('')}</div>`;
const cines = [
  {loc:'BLOIS · 22 H 47', txt:'Blois, la nuit. Tu rentres avec Peut-Être, ta mascotte. Sur le mur de la Fondation du Doute, les mots de Ben brillent comme chaque soir : ce sont ses questions.',
   art:() => `<div class="abs" style="top:26px;right:36px;width:44px;height:44px;border-radius:50%;background:#e4e4e8"></div><div class="abs" style="left:0;right:0;top:90px">${wall([])}</div><div class="abs" style="left:100px;bottom:70px">${joueur(52)}</div><div class="abs" style="left:190px;bottom:50px">${peut(68, false)}</div><div class="abs bubble" style="right:6px;top:285px;font-size:21px">Belle soirée. Je crois.</div>`},
  {loc:'BLOIS · 22 H 49', txt:'Soudain, les Certitudes débarquent. Ces créatures détestent les questions : elles volent tous les mots de Ben.',
   art:() => `<div class="abs" style="top:26px;right:36px;width:44px;height:44px;border-radius:50%;background:#e4e4e8"></div><div class="abs" style="left:0;right:0;top:90px">${wall([1,2,4,5,7,8,10,11,13,14,16,17,19,20,22,23,3,6,9,12,15,18,21])}</div><div class="abs" style="left:34px;bottom:70px">${joueur(52)}</div><div class="abs" style="left:100px;bottom:50px">${peut(68, false)}</div><div class="abs bubble" style="left:110px;top:240px;font-size:21px">Hé ! Nos mots !</div><div class="abs float" style="right:90px;bottom:50px">${cert(56)}</div><div class="abs" style="right:20px;bottom:70px">${cert(52)}</div><div class="abs plaque" style="right:30px;top:215px;transform:rotate(-12deg);font-size:15px;padding:5px 9px">art ?</div><div class="abs plaque" style="right:70px;top:300px;transform:rotate(8deg);font-size:15px;padding:5px 9px">moi</div>`},
  {loc:'BLOIS · 22 H 51', txt:'Le mur est vide. Plus un mot, plus une question. Sans eux, plus personne ne doute.',
   art:() => `<div class="abs" style="inset:0;display:grid;place-items:center"><div style="width:96px;height:96px;border-radius:50%;border:5px solid #383542"></div></div>`},
  {loc:'GARE DE BLOIS · 6 H 12', txt:'Le lendemain matin, tu te réveilles sur un banc de la gare de Blois. Les mots de Ben sont cachés quelque part en ville. C’est à toi de les retrouver.',
   art:() => `<div class="abs" style="inset:0;background:#E4E4E8"></div><div class="abs" style="left:0;right:0;bottom:0;height:42%;background:#b9b9bf"></div><div class="abs" style="left:16px;top:140px;background:var(--noir);color:#fff;font-weight:800;font-size:25px;padding:16px 26px;border-radius:4px">BLOIS</div><div class="abs" style="right:24px;top:120px;width:96px;height:96px;border-radius:50%;background:#fff;border:5px solid var(--noir)"><div style="position:absolute;left:46px;top:20px;width:4px;height:30px;background:var(--noir)"></div><div style="position:absolute;left:46px;top:46px;width:26px;height:4px;background:var(--noir)"></div></div><div class="abs" style="left:0;right:0;top:0;height:110px;background:var(--noir);border-radius:0 0 50% 50%/0 0 60px 60px"></div><div class="abs" style="left:0;right:0;bottom:0;height:80px;background:var(--noir);border-radius:50% 50% 0 0/60px 60px 0 0"></div><div class="abs bubble" style="left:16px;top:210px;font-size:20px;z-index:2">Réveille-toi. Enfin… si tu veux.</div><div class="abs" style="left:100px;top:230px;z-index:1">${peut(150)}</div>`}
];
function cine(i) {
  i = +i || 0;
  if (i >= 4) return mission();
  const c = cines[i];
  return {html: `<div class="cine" style="background:${i === 3 ? '#2A2831' : '#2A2831'}"><div class="loc">${c.loc}</div><button class="skip" data-act="cineSkip">Passer</button><div class="stage" data-go="cine:${i + 1}" style="${i === 0 || i === 1 ? 'background:#383542;margin-top:96px' : ''}">${c.art()}</div><div class="cap" data-go="cine:${i + 1}"><p>${c.txt}</p><div class="dots">${[0,1,2,3].map(k => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div></div></div>`};
}
function mission() {
  return {html: `<div class="scroll pad-top" style="display:flex;flex-direction:column;padding-top:70px"><span class="tag" style="align-self:flex-start">Nouvelle mission</span><h1 style="margin:16px 0 12px;font-size:36px">Retrouve les mots de Ben</h1><p class="hand red" style="font-size:25px;line-height:1.05;margin-bottom:16px">Les Certitudes ont caché six fragments de sa phrase dans six lieux de Blois.</p><div class="card" style="display:grid;gap:14px"><div class="row"><div class="num">6</div><div>fragments à retrouver : un par lieu, en réussissant un défi sur place</div></div><div class="row"><div class="num">1</div><div>phrase de Ben à reconstituer avec tes fragments</div></div><div class="row"><div class="num">0</div><div>Certitude : reste curieux, ne réponds pas trop vite, sinon ta jauge de doute baisse</div></div></div><div class="row" style="margin-top:22px;align-items:flex-end"><div style="width:62px">${peut(62)}</div><div class="bubble" style="flex:1;font-size:19px">On y va ? Ou pas. Si, on y va.</div></div><div style="flex:1"></div><button class="btn" data-act="cineDone">Commencer l’aventure</button></div>`};
}

/* ---------- accueil ---------- */
const greet = () => { const h = new Date().getHours(); return h < 5 || h >= 22 ? 'Tu ne dors pas non plus ? Je crois.' : h < 12 ? 'Bien dormi ? Ou pas. Peut-être.' : h < 18 ? 'Belle journée pour douter. Je crois.' : 'Belle soirée. Je crois.'; };
const installCard = () => {
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (standalone || S.hideInstall) return '';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return `<div class="card" style="margin-top:14px;border:2px dashed var(--jaune)"><div class="row"><div style="font-size:26px">📲</div><div style="flex:1"><h3>Installe l’app</h3><div class="muted" style="font-size:13px;margin-top:3px">${ios ? 'Dans Safari : <b>Partager</b> puis <b>Sur l’écran d’accueil</b>.' : 'Ajoute le jeu à ton écran d’accueil pour jouer en plein écran.'}</div></div></div><div class="row" style="margin-top:10px">${!ios && deferredInstall ? '<button class="btn gold" style="padding:9px;font-size:15px" data-act="install">Installer</button>' : ''}<button class="link" style="margin:0 0 0 auto" data-act="hideInstall">Masquer</button></div></div>`;
};
function accueil() {
  const n = doneCount();
  const html = `${hud()}<div class="scroll"><div class="row" style="align-items:flex-end;margin:6px 0 18px"><div id="mascot" style="width:96px;flex:none">${peut(96)}</div><div class="bubble" style="font-size:21px">${greet()}</div></div>
  <div class="card"><div class="row" style="justify-content:space-between"><h3>Les mots de Ben</h3><span class="yellow" style="font-weight:800">${n}/6</span></div><div class="grid g3" style="margin-top:12px">${D.sentence.map((w, i) => `<div class="frag ${S.frags.includes(D.places[i].id) ? '' : 'off'}">${S.frags.includes(D.places[i].id) ? w : '?'}</div>`).join('')}</div></div>
  <button class="btn" style="margin-top:20px" data-go="carte">${n ? 'Reprendre l’enquête' : 'Aller à la gare de Blois'}</button>
  <div class="card" style="margin-top:20px" data-go="devinette"><div class="row"><div style="font-size:28px">🧩</div><div style="flex:1"><h3>Question du jour</h3><div class="muted" style="font-size:13px">${S.daily === new Date().toDateString() ? 'Déjà relevée. Reviens demain.' : '+30 doutes à gagner'}</div></div><span class="yellow" style="font-size:22px">›</span></div></div>
  <div class="grid g2" style="margin-top:12px"><button class="card" data-go="classement" style="font-weight:700">🏆 Classement</button><button class="card" data-go="infos" style="font-weight:700">ℹ️ Infos pratiques</button><button class="card" data-go="faq" style="font-weight:700">❓ FAQ</button><button class="card" data-go="partenaires" style="font-weight:700">🤝 Partenaires</button></div>
  ${installCard()}</div>${nav('')}`;
  return {html, after: el => {
    const h = new Date().getHours(); if (h >= 22 || h < 5) later(() => unlock('nuit'), 900);
    let taps = 0, t0 = 0; $('#mascot', el).addEventListener('click', () => { const n = Date.now(); taps = n - t0 < 1200 ? taps + 1 : 1; t0 = n; vib(10); if (taps >= 7) unlock('peut'); });
    let last = 0, hits = 0; const mh = e => { const a = e.accelerationIncludingGravity; if (!a) return; const m = Math.abs(a.x) + Math.abs(a.y) + Math.abs(a.z); if (m > 38) { const n = Date.now(); if (n - last < 700) hits++; else hits = 1; last = n; if (hits >= 3) unlock('shake'); } };
    window.addEventListener('devicemotion', mh); cleanups.push(() => window.removeEventListener('devicemotion', mh));
  }};
}

/* ---------- carte ---------- */
function carte(sel) {
  sel = +sel || S.cur || 0;
  const p = D.places.find(x => x.id === sel);
  const sheet = `<div class="sheet" style="position:relative;border-radius:24px 24px 0 0;padding-top:16px">${p ? `<div class="row"><div class="num" style="width:44px;height:44px;font-size:22px;${S.frags.includes(p.id) ? 'background:var(--vert)' : ''}">${p.id}</div><div style="flex:1"><h3 style="font-size:19px">${p.name}</h3><div class="muted" style="font-size:13px"><span id="dst">${fmtD(distTo(p))}</span> · ${S.frags.includes(p.id) ? 'Fragment « ' + p.frag + ' » récupéré' : 'Fragment à trouver'}${S.stars[p.id] ? ' · ' + '★'.repeat(S.stars[p.id]) : ''}</div></div><button class="pill" data-act="guide" data-arg="${p.id}" style="font-size:13px;background:var(--jaune);color:var(--noir)">Me guider ➜</button></div><button class="btn" style="margin-top:12px;padding:13px" data-go="defi:${p.id}">${S.frags.includes(p.id) ? 'Rejouer le défi' : 'Voir le défi'}</button>` : `<h3>Choisis un lieu</h3><div class="muted" style="font-size:14px;margin-top:4px">Touche un repère sur la carte.</div>`}<div class="muted" id="gst" style="font-size:12px;margin-top:8px">${gpsMsg()}${!S.test && !GPS.pos ? ' · <button data-act="locate" style="color:var(--jaune);font-weight:700">Activer</button>' : ''}</div></div>`;
  return {html: `${hud()}<div class="map" id="lmap"></div>${sheet}${nav('carte')}`, after: () => {
    startGPS();
    const map = L.map('lmap', {zoomControl:false}).setView([47.5868, 1.3325], 16);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {maxZoom:19, subdomains:'abcd', attribution:'© OpenStreetMap · © CARTO'}).addTo(map);
    cleanups.push(() => map.remove());
    const mk = (cls, txt) => L.divIcon({className:'', html:`<div class="lp ${cls}"><span>${txt}</span></div>`, iconSize:[40, 52], iconAnchor:[20, 50]});
    L.marker([D.gare.lat, D.gare.lng], {icon:mk('gare', '🚉')}).addTo(map);
    D.places.forEach(q => { const c = PL(q); L.marker([c.lat, c.lng], {icon:mk((S.frags.includes(q.id) ? 'done ' : '') + (q.id === sel ? 'sel' : ''), S.frags.includes(q.id) ? '✓' : q.id)}).on('click', () => go('carte', q.id)).addTo(map); });
    if (S.frags.length >= 3) { const hc = {lat:47.5884, lng:1.3340}; L.marker([hc.lat, hc.lng], {icon:mk('gare', '?')}).on('click', () => acts.readymade()).addTo(map); }
    const me = L.circleMarker([0, 0], {radius:8, color:'#fff', weight:3, fillColor:'#2f6fed', fillOpacity:1}), acc = L.circle([0, 0], {radius:0, color:'#2f6fed', weight:1, fillOpacity:.12});
    let first = true;
    const upd = () => { const c = curPos(); const g = $('#gst'); if (g) g.innerHTML = gpsMsg() + (!S.test && !GPS.pos ? ' · <button data-act="locate" style="color:var(--jaune);font-weight:700">Activer</button>' : ''); if (c) { me.setLatLng([c.lat, c.lng]).addTo(map); acc.setLatLng([c.lat, c.lng]).setRadius(S.test ? 0 : GPS.acc || 0).addTo(map); if (first) { first = false; if (p) map.fitBounds([[c.lat, c.lng], [PL(p).lat, PL(p).lng]], {padding:[50, 50], maxZoom:17}); } } const dd = $('#dst'); if (dd && p) dd.textContent = fmtD(distTo(p)); };
    onGPS(upd); upd();
    if (!p) map.fitBounds(D.places.map(q => [PL(q).lat, PL(q).lng]), {padding:[40, 40]});
    else if (!curPos()) map.setView([PL(p).lat, PL(p).lng], 17);
    if (S.test) map.on('click', e => { S.testPos = {lat:e.latlng.lat, lng:e.latlng.lng}; save(); upd(); toast('Position simulée déplacée', 1200); });
    later(() => map.invalidateSize(), 150);
  }};
}

/* ---------- quêtes ---------- */
function quetes() {
  const slots = D.sentence.map((w, i) => `<span class="plaque" style="font-size:16px;padding:4px 8px;${S.frags.includes(D.places[i].id) ? '' : 'opacity:.25'}">${S.frags.includes(D.places[i].id) ? w : '···'}</span>`).join(' ');
  const sec = [['flaneur','Le Flâneur','Ouvre 3 lieux différents sur la carte.',80,S.visited.length + '/3'],['cage','L’oreille de Cage','Tiens 4′33″ sans toucher l’écran.',150,S.q.cage ? '✓' : '—'],['contrepied','Contre-pied','Réponds « Peut-être… » à la question du jour.',60,S.q.contrepied ? '✓' : '—']];
  return {html: `${hud()}<div class="scroll"><h1 style="font-size:30px;margin-bottom:14px">Quêtes</h1><div class="card"><span class="tag">Principale</span><h2 style="margin:10px 0 6px;font-size:21px">Retrouve les mots de Ben</h2><div style="display:flex;flex-wrap:wrap;gap:6px;margin:12px 0">${slots}</div><div class="bar"><i style="width:${doneCount() / 6 * 100}%"></i></div><div class="muted" style="font-size:13px;margin-top:6px">${doneCount()}/6 fragments</div></div><h3 style="margin:22px 0 10px">Secondaires</h3>${sec.map(q => `<div class="card row" style="margin-bottom:10px;${S.q[q[0]] ? 'opacity:.6' : ''}"><div style="flex:1"><h3>${q[1]}</h3><div class="muted" style="font-size:13px;margin-top:2px">${q[2]}</div></div><div style="text-align:right"><div class="yellow" style="font-weight:800">+${q[3]}</div><div style="font-size:13px;color:var(--gris)">${q[4]}</div></div></div>`).join('')}<div class="card row" data-go="devinette" style="margin-top:6px"><div style="flex:1"><h3>Question du jour</h3><div class="muted" style="font-size:13px">Renouvelée toutes les 24 h</div></div><div class="yellow" style="font-weight:800">+30</div></div></div>${nav('quetes')}`};
}

/* ---------- défi ---------- */
function defi(id) {
  const p = D.places.find(x => x.id === +id); if (!p) return carte();
  S.cur = p.id; if (!S.visited.includes(p.id)) { S.visited.push(p.id); if (S.visited.length >= 3) later(() => quest('flaneur', 80, 'Le Flâneur'), 400); } save();
  const locked = p.game === 'assemble' && S.frags.filter(f => f !== 6).length < 5;
  return {html: `<div class="scroll pad-top">${back('carte:' + p.id)}<span class="tag">Défi ${p.id} · ${p.name}</span><h1 style="margin:14px 0 10px;font-size:32px">${p.name}</h1><div class="row" style="align-items:flex-end"><div style="width:70px;flex:none">${peut(70)}</div><div class="bubble" style="font-size:19px;flex:1">${p.q}</div></div><div class="card" style="margin-top:18px"><h3>Ce qui t’attend</h3><p class="muted" style="margin-top:6px;font-size:15px;line-height:1.4">${p.ar}</p></div><div class="card" style="margin-top:10px"><div class="row"><div style="font-size:24px">📍</div><div style="flex:1"><div id="dd" style="font-weight:800;font-size:17px">—</div><div class="muted" id="dm" style="font-size:13px"></div></div></div></div><div class="card" style="margin-top:10px"><div class="row"><div style="font-size:24px">⭐</div><div class="muted" style="font-size:14px">1 étoile : terminé · 2 : en moins de 90 s · 3 : en moins de 90 s sans indice</div></div></div><div style="height:20px"></div>${locked ? '<div class="card" style="text-align:center;margin-bottom:14px"><div class="hand yellow" style="font-size:24px">Il te manque des fragments.</div><div class="muted" style="font-size:14px">Termine les 5 autres défis avant de venir ici.</div></div>' : ''}<button class="btn" id="cta" ${locked ? 'disabled' : ''} data-act="arOrGuide" data-arg="${p.id}">Me guider vers le lieu</button><button class="link" id="plain" style="display:none" data-act="playPlain" data-arg="${p.id}">Sans caméra (mode accessible)</button></div>${nav('carte')}`, after: () => {
    startGPS();
    const upd = () => { const d = distTo(p), near = canScan(p); const dd = $('#dd'); if (!dd) return;
      dd.textContent = d == null ? gpsMsg() : near ? 'Tu es sur place !' : 'À ' + fmtD(d) + ' du lieu';
      $('#dm').textContent = near ? 'La réalité augmentée est débloquée.' : 'Rends-toi à moins de ' + p.radius + ' m pour débloquer la réalité augmentée.';
      $('#cta').textContent = near ? 'Lancer la réalité augmentée' : 'Me guider vers le lieu'; $('#plain').style.display = near ? 'block' : 'none'; };
    onGPS(upd); upd();
  }};
}

/* ---------- AR ---------- */
function guide(id) {
  const p = D.places.find(x => x.id === +id); S.cur = p.id; save();
  return {html: `${hud()}<div class="scroll" style="display:flex;flex-direction:column;align-items:center;text-align:center">${back('defi:' + p.id).replace('<button','<button style="align-self:flex-start"').replace('style="display:block;','style="')}<span class="tag">Défi ${p.id}</span><h2 style="margin:12px 0 4px">${p.name}</h2><div class="muted" id="gs" style="font-size:13px">${gpsMsg()}</div><div id="garr" style="margin:26px 0 10px;transition:transform .35s;width:150px;height:150px"><svg viewBox="0 0 72 72" width="150" height="150"><path d="M36 4 L64 62 L36 48 L8 62Z" fill="#FFD400" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/></svg></div><div id="gd" style="font-weight:800;font-size:54px;line-height:1">—</div><p class="hand" id="gm" style="font-size:26px;margin:12px 20px 0;line-height:1.05">Je cherche où aller…</p><div style="flex:1;min-height:20px"></div><button class="btn" id="gcta" style="display:none" data-act="arOrGuide" data-arg="${p.id}">Lancer la réalité augmentée</button><button class="btn ghost" id="gcomp" style="display:none;margin-bottom:8px" data-act="compass">Activer la boussole</button><button class="btn ghost" style="margin-bottom:6px" data-act="route" data-arg="${p.id}">Itinéraire dans ${/iphone|ipad|ipod/i.test(navigator.userAgent) ? 'Plans' : 'Maps'}</button><button class="link" data-go="carte:${p.id}">Voir la carte</button></div>${nav('carte')}`, after: () => {
    startGPS(); startCompass();
    const upd = () => { const c = curPos(); $('#gs').textContent = gpsMsg(); if (!c) { $('#gm').textContent = 'Active ta position pour que je te guide.'; return; }
      const t = PL(p), d = distM(c, t), rel = (bearingTo(c, t) - (HEAD.v || 0) + 360) % 360, near = canScan(p);
      $('#garr').style.transform = `rotate(${rel}deg)`; $('#gd').textContent = fmtD(d);
      $('#gm').textContent = near ? 'Tu y es ! Je crois.' : d < 40 ? 'Tout près. Cherche autour de toi.' : d < 150 ? 'On approche. Ou pas.' : HEAD.v == null ? 'Marche : la flèche s’oriente quand tu bouges.' : 'C’est par là. Je crois.';
      $('#gcta').style.display = near ? 'block' : 'none'; $('#gcomp').style.display = HEAD.v == null ? 'block' : 'none'; };
    onGPS(upd); upd();
  }};
}
function arActivate(id) {
  return {html: `<div class="scroll pad-top" style="padding-top:60px;display:flex;flex-direction:column"><div class="row" style="align-items:flex-end"><div style="width:72px;flex:none">${peut(72)}</div><div class="bubble" style="font-size:19px;margin-bottom:20px">Sans caméra, je suis invisible.</div></div><h1 style="font-size:29px;margin:8px 0 8px">Ce jeu se joue dans la vraie ville</h1><p class="hand red" style="font-size:24px;line-height:1.05;margin-bottom:18px">Ta caméra révèle ce que les Certitudes ont caché</p>${[['Caméra','Pour faire apparaître les œuvres et les personnages dans la rue.','Indispensable','y'],['Position','Pour savoir de quel lieu tu t’approches.','Indispensable','y'],['Mouvement','Pour les défis où ton corps joue : reculer, tourner, rester immobile.','Recommandé','n']].map(r => `<div class="card row" style="margin-bottom:12px"><div style="flex:1"><h3>${r[0]}</h3><div class="muted" style="font-size:13px;margin-top:3px">${r[1]}</div></div><span class="pill" style="font-size:12px;${r[3] === 'y' ? 'background:var(--jaune);color:var(--noir)' : 'background:var(--noir)'}">${r[2]}</span></div>`).join('')}<div class="muted" style="font-size:13px">Aucune image n’est enregistrée sans ton accord.</div><div style="flex:1;min-height:20px"></div><button class="btn" data-act="enableCam" data-arg="${id}">Activer la caméra</button><button class="link" data-act="playPlain" data-arg="${id}">Jouer sans AR (mode accessible)</button></div>`};
}
function explore(id) {
  const p = D.places.find(x => x.id === +id);
  if (!canScan(p)) { later(() => { toast('La réalité augmentée se lance à moins de ' + p.radius + ' m du lieu.', 3200); go('guide', p.id); }, 0); return {html: '<div class="screen"></div>'}; }
  return {html: `<div class="screen" style="animation:none">${camLayer()}${hud(true)}<div class="abs camtag" style="left:16px;top:calc(env(safe-area-inset-top) + 82px)">CAMÉRA</div><div class="abs" style="left:0;right:0;top:calc(env(safe-area-inset-top) + 130px);display:flex;justify-content:center"><div class="hint-chip" id="chip">Tu y es ! Tourne-toi vers ${p.target}</div></div><div class="abs" id="tg" style="left:0;top:250px;width:90px;display:flex;flex-direction:column;align-items:center;transition:left .12s linear"><div style="width:54px;height:54px;border-radius:50%;background:var(--jaune);border:4px solid #fff;display:grid;place-items:center;font-weight:800;font-size:26px;color:var(--noir)" class="float">${p.id}</div><div style="width:4px;height:80px;background:var(--jaune)"></div><div class="chip-r" style="margin-top:6px;white-space:nowrap">${p.short}</div></div><div class="abs" id="cts" style="left:0;top:340px;width:60px;display:flex;flex-direction:column;align-items:center;transition:left .12s linear"><div class="chip-r">Certitude en vue</div><div class="float" style="margin-top:8px">${cert(44)}</div></div><div class="abs" id="eL" style="left:10px;top:330px;font-size:44px;color:var(--jaune);display:none;text-shadow:0 2px 8px #000">◀</div><div class="abs" id="eR" style="right:10px;top:330px;font-size:44px;color:var(--jaune);display:none;text-shadow:0 2px 8px #000">▶</div><div class="abs bubble" style="left:20px;bottom:290px;font-size:21px" id="bub">Tourne-toi. Je crois.</div><div class="abs float" style="left:24px;bottom:176px">${peut(100)}</div><button class="abs btn gold" style="left:140px;right:20px;bottom:196px;width:auto;padding:13px;font-size:17px" data-act="toScan" data-arg="${p.id}">Scanner le lieu</button><div class="abs" style="left:0;right:0;bottom:0">${nav('')}</div></div>`,
    after: () => {
      startGPS(); startCompass();
      const upd = () => {
        const c = curPos(); if (!c) return; const t = PL(p), d = distM(c, t);
        if (!canScan(p) && d > radiusOf(p) + 25) { toast('Tu t’es éloigné du lieu.', 2500); go('guide', p.id); return; }
        const rel = relDeg(bearingTo(c, t)), tg = $('#tg'), ct = $('#cts'), half = FOV / 2, inV = Math.abs(rel) < half;
        tg.style.display = inV ? 'flex' : 'none'; tg.style.left = (scrX(rel) - 45) + 'px';
        const rc = rel + 22; ct.style.display = Math.abs(rc) < half ? 'flex' : 'none'; ct.style.left = (scrX(rc) - 30) + 'px';
        $('#eL').style.display = !inV && rel < 0 ? 'block' : 'none'; $('#eR').style.display = !inV && rel > 0 ? 'block' : 'none';
        $('#chip').textContent = inV ? p.name + ' · ' + fmtD(d) : 'Tourne-toi ' + (rel < 0 ? 'à gauche' : 'à droite');
        $('#bub').textContent = inV ? 'C’est ici. Je crois.' : 'Pas par là… tourne-toi.';
      };
      onGPS(upd); upd();
    }};
}
function scan(id) {
  const p = D.places.find(x => x.id === +id); let prog = 0;
  if (!canScan(p)) { later(() => { toast(distTo(p) == null ? 'Position introuvable : active le GPS.' : 'Tu es à ' + fmtD(distTo(p)) + ' du lieu. Rapproche-toi (' + p.radius + ' m).', 3500); go('guide', p.id); }, 0); return {html: '<div class="screen"></div>'}; }
  return {html: `<div class="screen" style="animation:none">${camLayer()}<div class="abs camtag" style="left:16px;top:calc(env(safe-area-inset-top) + 18px)">CAMÉRA</div><button class="abs skip" style="top:calc(env(safe-area-inset-top) + 14px)" data-go="explore:${p.id}">Quitter</button><div class="abs hand" style="left:0;right:0;top:calc(env(safe-area-inset-top) + 82px);text-align:center;font-size:32px;color:#fff;text-shadow:0 2px 8px #0008">Vise ${p.target}</div><div class="bracket tl"></div><div class="bracket tr"></div><div class="bracket bl"></div><div class="bracket br"></div><div class="scanline"></div><div class="sheet"><div class="tag" style="background:none;padding:0;color:var(--jaune)">Défi ${p.id} · ${p.name}</div><div class="row" style="justify-content:space-between;margin:8px 0 12px"><h2 style="font-size:20px">Reconnaissance du lieu</h2><b class="yellow" id="pc" style="font-size:20px">0 %</b></div><div class="bar"><i id="pb" style="width:0"></i></div><p class="muted" id="ptxt" style="margin:12px 0 18px;font-size:15px">Vise le lieu et tiens ton téléphone droit.</p></div></div>`,
    after: () => { startGPS(); startCompass(); every(() => {
      const c = curPos(), rel = c ? relDeg(bearingTo(c, PL(p))) : 0, ok = Math.abs(rel) <= 22;
      prog = ok ? Math.min(100, prog + 5 + Math.random() * 3) : Math.max(0, prog - 4);
      $('#pc').textContent = Math.round(prog) + ' %'; $('#pb').style.width = prog + '%';
      $('#ptxt').textContent = !ok ? 'Tourne-toi vers ' + (rel < 0 ? 'la gauche' : 'la droite') + ' pour viser le lieu.' : prog > 80 ? 'Presque… ne bouge plus.' : 'Bien. Garde le lieu au centre.';
      if (prog >= 100) { clearAll(); vib([40, 40, 40]); go('game', p.id); } }, 220); }};
}

/* ---------- mini-games ---------- */
const gameShell = (p, inner, extra = '') => `<div class="screen" style="animation:none">${S.ar ? camLayer() : '<div class="cam" style="background:linear-gradient(#26262e,#2A2831)"></div>'}${hud(true)}<div class="abs" style="left:16px;top:calc(env(safe-area-inset-top) + 82px)">${S.ar ? '<span class="camtag">CAMÉRA</span>' : '<span class="tag">Mode accessible</span>'}</div><div class="abs timer" id="tm" style="right:16px;top:calc(env(safe-area-inset-top) + 80px)">00:00</div><div class="abs" style="left:16px;right:16px;top:calc(env(safe-area-inset-top) + 122px)"><div class="yellow" style="font-size:11px;font-weight:800;letter-spacing:.4px;margin-bottom:5px">JAUGE DE DOUTE</div><div class="bar"><i id="jg" style="width:${S.gauge}%"></i></div></div>${inner}<div class="abs" style="left:0;right:0;bottom:0;background:var(--noir);padding:16px 16px calc(env(safe-area-inset-bottom) + 20px);display:flex;gap:12px;align-items:center"><button class="btn ghost" style="width:auto;flex:none" data-act="hint">Indice −15</button>${extra}</div></div>`;
let G = null;
function game(id) {
  const p = D.places.find(x => x.id === +id); G = {p, t0: Date.now(), hints: 0, gaugeBefore: S.gauge, done: false};
  const tick = every(() => { const e = $('#tm'); if (e) e.textContent = mmss(Math.floor((Date.now() - G.t0) / 1000)); }, 500);
  const g = games[p.game](p);
  return {html: gameShell(p, g.html, g.extra || ''), after: el => { g.after && g.after(el); }};
}
const bubbleAt = (txt, top = 520) => `<div class="abs bubble" style="left:20px;right:60px;bottom:${Math.round(150 + (844 - top - 140) * 0.0)}px;font-size:20px;z-index:3">${txt}</div>`;
const gaugeHit = n => { S.gauge = Math.max(0, Math.min(100, S.gauge + n)); save(); const j = $('#jg'); if (j) j.style.width = S.gauge + '%'; };
const win = () => { if (!G || G.done) return; G.done = true; vib([60, 40, 60]); later(() => go('reward', G.p.id), 500); };
const games = {
  catch: p => ({
    html: `<div class="abs" style="left:0;right:0;top:calc(env(safe-area-inset-top) + 160px);text-align:center"><div class="hint-chip" style="display:inline-block">Touche la plaque avant qu’elle ne s’enfuie</div></div><div class="abs float" style="left:50%;top:310px;transform:translateX(-50%)">${cert(120)}</div><button class="abs plaque" id="pl" style="left:90px;top:300px;transition:all .45s;transform:rotate(-12deg);z-index:3;font-size:26px">${p.frag.toLowerCase()}</button><div class="abs" style="left:24px;bottom:150px">${peut(86)}</div>${bubbleAt('Vite ! Enfin… sans te presser.', 560).replace('left:20px;right:60px', 'left:110px;right:10px').replace(/bottom:\d+px/, 'bottom:120px')}`,
    extra: `<button class="btn" style="flex:1;padding:14px" data-act="catchBtn">Attraper</button>`,
    after: () => { const pl = $('#pl'); startCompass(); if (HEAD.v != null || true) { const t0 = Date.now(), c0 = curPos(), br0 = c0 ? bearingTo(c0, PL(p)) : 0; const ct = document.querySelector('.float'); every(() => { if (HEAD.v == null) return; const e = Date.now() - t0, rel = relDeg(br0 + 32 * Math.sin(e / 1600)), x = scrX(rel); pl.style.transition = 'left .12s linear'; pl.style.left = (x - 50) + 'px'; pl.style.top = (290 + 40 * Math.sin(e / 900)) + 'px'; pl.style.opacity = Math.abs(rel) < FOV / 2 ? 1 : .25; if (ct) { ct.style.left = (x) + 'px'; } const ch = document.querySelector('.hint-chip'); if (ch) ch.textContent = Math.abs(rel) < FOV / 2 ? 'Touche la plaque avant qu’elle ne s’enfuie' : 'Tourne-toi ' + (rel < 0 ? 'à gauche ◀' : 'à droite ▶'); }, 100); } const mv = () => { if (HEAD.v != null) return; pl.style.left = (20 + Math.random() * 200) + 'px'; pl.style.top = (250 + Math.random() * 200) + 'px'; pl.style.transform = `rotate(${Math.random() * 30 - 15}deg)`; }; G.mv = mv; every(mv, 1300); pl.addEventListener('click', win); }
  }),
  order: p => {
    const letters = ['C','R','É','E','R'], pos = [[40,300],[210,350],[100,430],[270,280],[180,230]]; let n = 0;
    return {html: `<div class="abs" style="left:0;right:0;top:calc(env(safe-area-inset-top) + 160px);text-align:center"><div class="hint-chip" style="display:inline-block">Touche les lettres dans l’ordre</div></div>${letters.map((l, i) => `<button class="abs plaque float" data-l="${i}" style="left:${pos[i][0]}px;top:${pos[i][1]}px;font-size:34px;animation-delay:${i * .3}s">${l}</button>`).join('')}${bubbleAt('Dans l’ordre. Enfin, ton ordre.', 600)}`,
      after: el => { el.querySelectorAll('[data-l]').forEach(b => b.addEventListener('click', () => { if (+b.dataset.l === n) { n++; b.style.background = 'var(--vert)'; b.style.borderColor = '#fff'; if (n === 5) win(); } else { gaugeHit(-10); toast('Pas dans cet ordre…', 1200); } })); }};
  },
  vf: p => {
    let i = 0, ok = 0;
    const render = () => { const q = D.vf[i]; $('#vfq').innerHTML = q[0]; $('#vfc').textContent = (i + 1) + '/3'; };
    return {html: `<div class="abs card" style="left:16px;right:16px;top:calc(env(safe-area-inset-top) + 190px);background:#2A2831dd;text-align:center"><div class="muted" id="vfc" style="font-size:13px;font-weight:800">1/3</div><div class="hand" id="vfq" style="font-size:28px;line-height:1.05;margin-top:6px">${D.vf[0][0]}</div></div><div class="abs float" style="left:50%;top:430px;transform:translateX(-50%)">${peut(90)}</div>`,
      extra: `<button class="btn gold" style="flex:1;padding:14px" data-act="vf" data-arg="1">VRAI</button><button class="btn" style="flex:1;padding:14px" data-act="vf" data-arg="0">FAUX</button>`,
      after: () => { G.vf = a => { const q = D.vf[i]; if (!!+a === q[1]) { ok++; toast('✓ ' + q[2], 1800); } else { gaugeHit(-10); toast('✗ ' + q[2], 1800); } i++; if (i >= 3) { ok >= 2 ? win() : (toast('Presque. On recommence, sans presse.'), i = 0, ok = 0, render()); } else render(); }; }};
  },
  rhythm: p => ({
    html: `<div class="abs" style="left:0;right:0;top:clamp(190px,32%,300px)"><div class="ring" id="rg"></div><div class="hand" id="rtx" style="text-align:center;font-size:30px;margin-top:26px">Frappe quand l’anneau se ferme</div><div id="rc" style="text-align:center;font-weight:800;font-size:22px;margin-top:8px" class="yellow">0/4</div></div>`,
    extra: `<button class="btn" style="flex:1;padding:14px" data-act="beat">Frappe</button>`,
    after: () => { const rg = $('#rg'); G.hits = 0; G.phase = 'beat'; G.beat0 = Date.now(); const P = 1000;
      every(() => { if (G.phase !== 'beat') return; const ph = ((Date.now() - G.beat0) % P) / P; const s = 1.5 - ph * .5; rg.style.transform = `scale(${s})`; rg.style.opacity = .4 + ph * .6; }, 30);
      G.beat = () => { if (G.phase === 'beat') { const ph = ((Date.now() - G.beat0) % P) / P; const err = Math.min(ph, 1 - ph) * P; if (err < 260) { G.hits++; $('#rc').textContent = G.hits + '/4'; vib(20); if (G.hits >= 4) startSilence(); } else { G.hits = Math.max(0, G.hits - 1); $('#rc').textContent = G.hits + '/4'; gaugeHit(-5); } } else { G.s0 = Date.now(); $('#rtx').textContent = 'Chut. Ne touche à rien.'; } };
      function startSilence() { G.phase = 'silence'; rg.style.transform = 'scale(1)'; rg.style.opacity = '.25'; $('#rtx').textContent = 'Maintenant, le silence… 3 secondes.'; G.s0 = Date.now(); const t = every(() => { if (G.phase === 'silence' && Date.now() - G.s0 > 3000) { clearInterval(t); win(); } }, 100); }
    }}),
  silence: p => {
    const total = G_SHORT ? 30 : 273;
    return {html: `<div class="abs" style="left:0;right:0;top:280px;text-align:center"><div class="hand yellow" style="font-size:30px">Ne touche plus rien</div><div id="sl" style="font:800 74px Bricolage Grotesque;margin:10px 0">${mmss(total).replace(/^0/, '')}</div><div class="muted" id="sm">Pose ton téléphone. Écoute.</div></div>`,
      extra: `<button class="btn ghost" style="flex:1" data-act="shortSil">Version courte (30 s)</button>`,
      after: el => { let left = total, touched = false; G.sil = n => { left = n; };
        const reset = () => { if (G.done) return; left = G_SHORT ? 30 : 273; $('#sm').textContent = 'Tu as touché. Le silence recommence.'; vib(60); };
        const tp = e => { if (e.target.closest('[data-act="hint"],[data-act="shortSil"]')) return; reset(); };
        el.addEventListener('pointerdown', tp);
        every(() => { if (G.done) return; left--; $('#sl').textContent = mmss(Math.max(0, left)).replace(/^0/, ''); if (left <= 0) { if (!G_SHORT) { quest('cage', 150, 'L\u2019oreille de Cage'); if (!S.secrets.includes('silence')) { S.pend = 'silence'; save(); } } win(); } }, 1000); }};
  },
  assemble: p => {
    let n = 0; const order = D.sentence.map((w, i) => i).sort(() => Math.random() - .5);
    return {html: `<div class="abs" style="left:16px;right:16px;top:calc(env(safe-area-inset-top) + 170px)"><div class="hand" style="font-size:26px;text-align:center;margin-bottom:12px">Remets la phrase dans l’ordre</div><div class="card" id="built" style="min-height:96px;background:#2A2831dd;display:flex;flex-wrap:wrap;gap:8px;align-content:flex-start"></div><div class="grid g2" style="margin-top:18px">${order.map(i => `<button class="plaque" data-w="${i}" style="font-size:22px">${D.sentence[i]}</button>`).join('')}</div></div>`,
      after: el => { el.querySelectorAll('[data-w]').forEach(b => b.addEventListener('click', () => { if (+b.dataset.w === n) { $('#built').insertAdjacentHTML('beforeend', `<span class="plaque" style="border-color:var(--vert)">${D.sentence[n]}</span>`); b.style.visibility = 'hidden'; n++; vib(15); if (n === 6) win(); } else { gaugeHit(-10); toast('Pas celui-là…', 1000); } })); }};
  }
};
let G_SHORT = false;
G = null;

/* ---------- reward ---------- */
function reward(id) {
  const p = D.places.find(x => x.id === +id), t = Math.floor((Date.now() - (G ? G.t0 : Date.now())) / 1000), hints = G ? G.hints : 0;
  const first = !S.frags.includes(p.id); const lines = []; let pts = 0;
  const quick = p.game === 'silence' ? true : t < 90; let stars = 1 + (quick ? 1 : 0) + (quick && !hints ? 1 : 0);
  if (first) {
    let base = 100; const dv = derive(); if (S.gauge === 0 || (G && G.gaugeBefore === 0)) { base = 50; lines.push(['Jauge à zéro : gains divisés par 2', 0]); }
    lines.push(['Défi réussi', base]); pts += base;
    if (dv) { lines.push(['Dérive ×2 (2 défis en moins de 20 min)', base]); pts += base; if (!S.badges.includes('derive')) S.badges.push('derive'); }
    if (!hints) { lines.push(['Sans indice', 30]); pts += 30; }
    if (hints) { lines.push(['Indices utilisés', -15 * hints]); }
    if (t < 6 && p.game !== 'silence') { lines.push(['Certitude (trop vite)', -20]); pts -= 20; }
    S.frags.push(p.id);
  } else lines.push(['Défi déjà réussi : pas de nouveaux doutes', 0]);
  S.stars[p.id] = Math.max(S.stars[p.id] || 0, stars); S.lastWin = Date.now(); S.gauge = Math.min(100, S.gauge + 15);
  if (pts > 0) addDoutes(pts); save();
  if (S.frags.length === 6 && !S.badges.includes('finish')) S.badges.push('finish'); save();
  const conf = Array.from({length: 24}, (_, i) => `<i class="confetti" style="left:${Math.random() * 100}%;background:${['#ffd400', '#D8432C', '#fff'][i % 3]};animation-delay:${Math.random() * .8}s"></i>`).join('');
  return {html: `${conf}<div class="scroll pad-top" style="text-align:center;padding-top:50px"><span class="tag">Fragment trouvé</span><div style="margin:24px 0"><div class="plaque float" style="display:inline-block;font-size:42px;padding:16px 28px;transform:rotate(-4deg)">${p.frag}</div></div><div class="stars">${[1, 2, 3].map(k => `<span class="${k <= stars ? 'on' : ''}">★</span>`).join('')}</div><div class="hand" style="font-size:30px;margin:14px 0 18px">${mmss(t)}${hints ? ' · ' + hints + ' indice' + (hints > 1 ? 's' : '') : ''}</div><div class="card" style="text-align:left">${lines.map(l => `<div class="row" style="justify-content:space-between;padding:6px 0;font-weight:600"><span>${l[0]}</span><b class="${l[1] > 0 ? 'yellow' : l[1] < 0 ? 'red' : ''}">${l[1] > 0 ? '+' : ''}${l[1] || ''}</b></div>`).join('')}<div class="row" style="justify-content:space-between;border-top:1px solid #4a4756;margin-top:8px;padding-top:12px;font-weight:800;font-size:19px"><span>Total</span><span class="yellow">${pts >= 0 ? '+' : ''}${pts} doutes</span></div></div><div class="row" style="margin:20px 0 6px;align-items:flex-end"><div style="width:60px;flex:none">${peut(60)}</div><div class="bubble" style="font-size:19px">${S.frags.length === 6 ? 'Tu as tout. Enfin, je crois.' : 'Encore ' + (6 - S.frags.length) + '. Ou pas.'}</div></div><div style="height:12px"></div><button class="btn gold" data-act="afterReward">${S.frags.length === 6 ? 'Voir la phrase' : 'Continuer'}</button></div>`};
}

/* ---------- profil / collection ---------- */
function collection() {
  const bd = [['derive','🌀','Dérive'],['finish','🏁','Enquêteur'],['cage','🤫','Cage'],['flaneur','🚶','Flâneur']];
  const has = k => S.badges.includes(k) || S.q[k];
  return {html: `${hud()}<div class="scroll"><h1 style="font-size:30px;margin-bottom:14px">Collection</h1><h3 style="margin-bottom:10px">Fragments</h3><div class="grid g3">${D.places.map(p => `<div class="frag ${S.frags.includes(p.id) ? '' : 'off'}">${S.frags.includes(p.id) ? p.frag : '?'}</div>`).join('')}</div><h3 style="margin:22px 0 10px">Badges</h3><div class="grid g3">${bd.map(b => `<div class="badge ${has(b[0]) ? '' : 'off'}"><span class="g">${b[1]}</span>${b[2]}</div>`).join('')}</div><h3 style="margin:22px 0 10px">Secrets <span class="muted" style="font-size:14px">${S.secrets.length}/5</span></h3><div class="grid g3">${Object.entries(D.secrets).map(([k, s]) => `<div class="badge ${S.secrets.includes(k) ? '' : 'off'}"><span class="g">${S.secrets.includes(k) ? s.g : '🔒'}</span>${S.secrets.includes(k) ? s.n : '???'}</div>`).join('')}</div></div>${nav('collection')}`};
}
function perms(arg) {
  const first = arg === 'first';
  const row = (ic, t, d, k, ind) => `<div class="card row" style="margin-bottom:12px"><div style="font-size:26px">${ic}</div><div style="flex:1"><h3>${t}</h3><div class="muted" style="font-size:13px;margin-top:3px">${d}</div></div>${permChip(k)}</div>`;
  return {html: `<div class="scroll pad-top" style="display:flex;flex-direction:column;padding-top:40px;padding-bottom:30px">${first ? '<div class="row" style="align-items:flex-end"><div style="width:72px;flex:none">' + peut(72) + '</div><div class="bubble" style="font-size:19px;margin-bottom:20px">Aide-moi à retrouver les mots de Ben.</div></div>' : back('params')}<h1 style="font-size:29px;margin:8px 0 8px;line-height:1.05">Ce jeu se joue dans la vraie ville</h1><p class="hand red" style="font-size:24px;line-height:1.05;margin-bottom:18px">Trois autorisations pour jouer.</p>${row('📷', 'Caméra', 'Pour voir les objets et les Certitudes apparaître dans la vraie rue.', 'cam')}${row('📍', 'Position', 'Pour savoir où tu es. Un défi ne se débloque que quand tu es à moins de 15 m du lieu.', 'geo')}${row('🧭', 'Mouvement et boussole', 'Pour savoir où tu regardes et placer les objets dans la bonne direction.', 'mot')}<div class="muted" style="font-size:13px">Aucune image n’est enregistrée ni envoyée. Ta position reste sur ton téléphone.</div><div style="flex:1;min-height:20px"></div><button class="btn" data-act="allPerms" data-arg="${first ? 'first' : ''}">Tout autoriser</button><button class="link" data-act="permsNext" data-arg="${first ? 'first' : ''}">${first ? 'Continuer' : 'Fermer'}</button></div>`};
}
function howto() {
  const st = [['1', '📍', 'Va sur le lieu', 'Ouvre la carte, choisis un lieu et marche jusqu’à lui en vrai. Une flèche et la distance te guident.'], ['2', '📷', 'Lance la réalité augmentée', 'Une fois à moins de 15 mètres, le bouton se débloque. Ta caméra s’ouvre et fait apparaître les objets dans la rue : tourne-toi pour les trouver.'], ['3', '⭐', 'Gagne le fragment', 'Réussis le mini-défi pour gagner un fragment. Avec les six, tu recomposes la phrase de Ben.']];
  return {html: `<div class="scroll pad-top" style="display:flex;flex-direction:column;padding-top:60px"><span class="tag" style="align-self:flex-start">Comment jouer</span><h1 style="margin:14px 0 18px;font-size:32px">Six lieux. Six fragments.</h1>${st.map(s => `<div class="card row" style="margin-bottom:12px;align-items:flex-start"><div class="num">${s[0]}</div><div><h3>${s[1]} ${s[2]}</h3><div class="muted" style="font-size:14px;margin-top:4px;line-height:1.35">${s[3]}</div></div></div>`).join('')}<div style="flex:1;min-height:20px"></div><button class="btn" data-act="howtoDone">C’est parti</button></div>`};
}
function params() {
  const ci = (t, d, k) => `<div class="card row" style="margin-bottom:10px"><div style="flex:1"><h3>${t}</h3><div class="muted" style="font-size:12.5px">${d}</div></div>${permChip(k)}</div>`;
  return {html: `<div class="scroll pad-top">${back('profil')}<h1 style="font-size:30px;margin-bottom:16px">Paramètres</h1><h3 style="margin-bottom:10px">Accès</h3>${ci('Caméra', 'Réalité augmentée', 'cam')}${ci('Position', 'GPS, déblocage des lieux', 'geo')}${ci('Mouvement et boussole', 'Viser les lieux', 'mot')}<button class="btn ghost" data-act="allPerms" data-arg="p" style="margin:4px 0 18px">Autoriser / revérifier</button><h3 style="margin-bottom:10px">Jeu</h3><button class="card" style="width:100%;text-align:left;margin-bottom:10px;font-weight:700" data-act="replay">📖 Relire l’histoire</button><div class="card row" style="margin-bottom:10px"><div style="flex:1"><h3>Réalité augmentée</h3><div class="muted" style="font-size:12.5px">${S.ar ? 'Caméra activée' : 'Mode accessible (sans caméra)'}</div></div><button class="pill ${S.ar ? 'r' : ''}" data-act="toggleAR">${S.ar ? 'ON' : 'OFF'}</button></div>${ADMIN ? `<h3 style="margin:18px 0 10px">Avancé</h3><div class="card row" style="margin-bottom:10px"><div style="flex:1"><h3>Mode test</h3><div class="muted" style="font-size:12.5px">${S.test ? 'Position simulée (démo hors de Blois)' : 'GPS réel'}</div></div><button class="pill ${S.test ? 'r' : ''}" data-act="toggleTest">${S.test ? 'ON' : 'OFF'}</button></div><button class="btn ghost" data-go="calibrage" style="margin-bottom:10px">Calibrer les lieux (GPS)</button>` : ''}${installCard()}<button class="btn" data-act="reset" style="margin-top:18px;background:var(--rouge)">Tout remettre à zéro</button><div class="muted" style="font-size:12px;text-align:center;margin-top:6px">Efface ta progression, tes fragments et ton nom.</div><div class="muted" style="font-size:11px;text-align:center;margin-top:18px">Ben Voyons ! · version 1.0 (build 12) · P&H Industries</div></div>${nav('profil')}`};
}
function profil() {
  return {html: `${hud()}<div class="scroll"><div style="text-align:center;margin:6px 0 20px"><div class="avatar" style="width:84px;height:84px;font-size:46px;margin:0 auto 10px">?</div><h2>${S.name || 'Douteur anonyme'}</h2><div class="yellow" style="font-weight:700">${rankName()} · ${S.d} doutes</div></div><div class="grid g3" style="margin-bottom:18px"><div class="card" style="text-align:center"><b style="font-size:24px">${doneCount()}</b><div class="muted" style="font-size:12px">fragments</div></div><div class="card" style="text-align:center"><b style="font-size:24px">${S.secrets.length}</b><div class="muted" style="font-size:12px">secrets</div></div><div class="card" style="text-align:center"><b style="font-size:24px">${Object.values(S.stars).reduce((a, b) => a + b, 0)}</b><div class="muted" style="font-size:12px">étoiles</div></div></div><button class="btn ghost" data-act="rename" style="margin-bottom:10px">Choisir mon prénom</button><div class="grid g2" style="margin-bottom:10px"><button class="card" data-go="classement" style="font-weight:700">🏆 Classement</button><button class="card" data-go="infos" style="font-weight:700">ℹ️ Infos</button><button class="card" data-go="faq" style="font-weight:700">❓ FAQ</button><button class="card" data-go="partenaires" style="font-weight:700">🤝 Partenaires</button></div><button class="btn" data-go="params" style="margin-top:10px;padding:13px">⚙️ Paramètres</button></div>${nav('profil')}`};
}
function calibrage(sel) {
  sel = +sel || 1;
  return {html: `<div class="scroll pad-top" style="flex:none;padding-bottom:8px">${back('profil')}<h2>Calibrer les lieux</h2><div class="muted" style="font-size:13px;margin:4px 0 8px">Glisse chaque repère sur sa vraie position, ou place-toi sur le lieu et touche « Je suis ici ».</div><div class="tab-row" style="flex-wrap:wrap">${D.places.map(q => `<button class="${q.id === sel ? 'on' : ''}" style="min-width:44px" data-go="calibrage:${q.id}">${q.id}</button>`).join('')}</div></div><div class="map" id="lmap" style="min-height:150px"></div><div class="sheet" style="position:relative;padding-top:14px"><div class="muted" id="cc" style="font-size:13px;margin-bottom:10px"></div><div class="row"><button class="btn gold" style="padding:12px;font-size:15px" data-act="calibHere" data-arg="${sel}">Je suis ici</button><button class="btn ghost" style="padding:12px;font-size:15px" data-act="calibCopy">Copier</button></div><button class="link" data-act="calibReset">Réinitialiser</button></div>`, after: () => {
    startGPS();
    const q0 = D.places.find(x => x.id === sel), c0 = PL(q0);
    const map = L.map('lmap', {zoomControl:false}).setView([c0.lat, c0.lng], 18);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {maxZoom:19, subdomains:'abcd', attribution:'© OpenStreetMap · © CARTO'}).addTo(map); cleanups.push(() => map.remove());
    const show = q => { const c = PL(q); $('#cc').textContent = `${q.name} : ${c.lat.toFixed(6)}, ${c.lng.toFixed(6)}${S.coords[q.id] ? ' (modifié)' : ''}`; };
    D.places.forEach(q => { const c = PL(q); const m = L.marker([c.lat, c.lng], {draggable:true, opacity:q.id === sel ? 1 : .55, icon:L.divIcon({className:'', html:`<div class="lp ${q.id === sel ? 'sel' : ''}"><span>${q.id}</span></div>`, iconSize:[40, 52], iconAnchor:[20, 50]})}).addTo(map); m.on('dragend', () => { const ll = m.getLatLng(); S.coords[q.id] = {lat:ll.lat, lng:ll.lng}; save(); show(q); }); m.on('click', () => go('calibrage', q.id)); });
    show(q0); later(() => map.invalidateSize(), 150);
  }};
}
function secret(id) {
  const s = D.secrets[id];
  return {html: `<div class="scroll pad-top" style="text-align:center;padding-top:60px"><span class="tag">Secret trouvé</span><div style="font-size:90px;margin:30px 0 10px" class="float">${s.g}</div><h1 style="font-size:34px">${s.n}</h1><p class="hand yellow" style="font-size:28px;line-height:1.05;margin:14px 10px 20px">${s.t}</p><div class="pill" style="font-size:20px"><span class="dia"></span>+150 doutes</div><div class="row" style="margin:26px 0 10px;justify-content:center;align-items:flex-end"><div style="width:62px">${peut(62)}</div><div class="bubble" style="font-size:19px">Tu me surprends. Je crois.</div></div><div style="height:16px"></div><button class="btn gold" data-go="${S.frags.length === 6 ? 'finale' : S.frags.length ? 'carte' : 'accueil'}">Continuer</button></div>`};
}
function finale() {
  const conf = Array.from({length: 40}, (_, i) => `<i class="confetti" style="left:${Math.random() * 100}%;background:${['#ffd400', '#D8432C', '#fff', '#2E9E68'][i % 4]};animation-delay:${Math.random() * 1.4}s"></i>`).join('');
  return {html: `${conf}<div class="scroll pad-top" style="text-align:center;padding-top:50px"><span class="tag">Enquête terminée</span><div style="margin:20px 0 6px" class="float">${peut(130)}</div><h1 style="font-size:32px;margin:8px 0">Créer c’est douter<br>et douter c’est créer</h1><p class="hand red" style="font-size:26px;margin-bottom:18px">Les mots de Ben sont revenus.</p><div class="grid g3" style="margin-bottom:18px"><div class="card"><b class="yellow" style="font-size:22px">${S.d}</b><div class="muted" style="font-size:12px">doutes</div></div><div class="card"><b style="font-size:22px">${rankName().split(' ')[0]}</b><div class="muted" style="font-size:12px">rang</div></div><div class="card"><b style="font-size:22px">${Object.values(S.stars).reduce((a, b) => a + b, 0)}/18</b><div class="muted" style="font-size:12px">étoiles</div></div></div><button class="btn gold" data-act="diplome">Télécharger mon diplôme du doute</button><button class="link" data-go="accueil">Retour à l’accueil</button></div>`};
}

/* ---------- info screens ---------- */
const info = (title, body, to = 'accueil') => ({html: `<div class="scroll pad-top">${back(to)}<h1 style="font-size:32px;margin-bottom:16px">${title}</h1>${body}</div>`});
const infos = () => info('Infos pratiques', `<div class="grid" style="gap:12px">${[['🚶','À pied','Le parcours se fait à pied dans le centre de Blois, autour du Château royal.'],['⏱️','Durée','Compte environ une heure, selon ton rythme.'],['📱','Ton téléphone','Batterie chargée et connexion recommandées. Caméra, position et mouvement pour la réalité augmentée.'],['♿','Accessibilité','« Jouer sans AR » permet de faire tous les défis sans caméra.'],['🔒','Vie privée','Aucune image n’est enregistrée. Ta progression reste sur ton téléphone.']].map(r => `<div class="card row"><div style="font-size:26px">${r[0]}</div><div><h3>${r[1]}</h3><div class="muted" style="font-size:14px;margin-top:3px">${r[2]}</div></div></div>`).join('')}</div>`);
const partenaires = () => info('Partenaires', `<p class="hand red" style="font-size:26px;margin-bottom:14px">Ben Voyons ! n’existe que grâce à eux.</p>${[['Fondation du Doute','Lieu et univers artistique qui inspirent le jeu.'],['IUT de Blois · BUT MMI','Formation et projet SAE 501.'],['P&H Industries','Paulo & Hugo, conception et développement.']].map(r => `<div class="card" style="margin-bottom:10px"><h3>${r[0]}</h3><div class="muted" style="font-size:14px;margin-top:3px">${r[1]}</div></div>`).join('')}`);
const faq = () => info('FAQ', D.faq.map(f => `<details><summary>${f[0]}</summary><p>${f[1]}</p></details>`).join(''));
const classement = () => {
  const rows = [...D.board, ['Toi', S.d]].sort((a, b) => b[1] - a[1]);
  return info('Classement', `<p class="muted" style="margin-bottom:12px;font-size:14px">Classement local de démonstration.</p>${rows.map((r, i) => `<div class="lb ${r[0] === 'Toi' ? 'me2' : ''}"><span class="rk" ${r[0] === 'Toi' ? 'style="color:#fff"' : ''}>${i + 1}</span>${r[0] === 'Toi' ? (S.name || 'Toi') : r[0]}<span class="sc">${r[1]}</span></div>`).join('')}`);
};
function devinette() {
  const today = new Date().toDateString(), dq = D.devinettes[Math.floor(Date.now() / 864e5) % D.devinettes.length], done = S.daily === today;
  return {html: `<div class="scroll pad-top">${back('accueil')}<span class="tag">Question du jour</span><h1 style="font-size:30px;margin:14px 0 20px">${dq.q}</h1><div id="ans">${dq.a.map((a, i) => `<button class="ans" data-act="answer" data-arg="${i}">${'ABC'[i]}. ${a}</button>`).join('')}<button class="ans" style="border-style:dashed" data-act="answer" data-arg="-1">Peut-être…</button></div><div class="muted" id="res" style="margin-top:8px">${done ? 'Tu as déjà relevé la question du jour. Reviens demain.' : ''}</div></div>`, after: () => { G = {dq}; }};
}

/* ---------- actions ---------- */
const acts = {
  arOrGuide: async id => { const p = D.places.find(x => x.id === +id); if (!canScan(p)) return go('guide', id); S.ar = true; save(); if (!stream && !(await reqCam())) { S.ar = false; toast('Caméra indisponible : mode accessible.', 2800); return go('game', id); } go('explore', id); },
  compass: async () => { await reqMot(); startCompass(); toast(HEAD.v == null ? 'Bouge ton téléphone en 8 pour calibrer la boussole.' : 'Boussole activée.', 2500); },
  toScan: id => go('scan', id),
  allPerms: async arg => { await reqMot(); await reqCam(); await reqGeo(); startGPS(); if (arg === 'p') go('params'); else go('perms', arg || undefined); },
  permsNext: arg => { if (arg === 'first') { S.onboard = true; save(); go('cine', 0); } else go('params'); },
  howtoDone: () => { S.cine = true; save(); go('accueil'); },
  replay: () => go('cine', 0),
  cineSkip: () => go('cine', 4),
  cineDone: () => go('howto'),
  hideInstall: () => { S.hideInstall = true; save(); go(cur.name, cur.arg); },
  install: async () => { if (deferredInstall) { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; go(cur.name, cur.arg); } },
  readymade: () => unlock('readymade'),
  scan: () => { if (cur.name === 'scan' || cur.name === 'game') return; if (cur.name === 'explore') return go('scan', cur.arg); if (S.cur) return go('defi', S.cur); S.cur ? go(S.ar && stream ? 'explore' : S.ar ? 'arActivate' : 'defi', S.cur) : (go('carte'), toast('Choisis d’abord un lieu sur la carte.')); },
  playAR: id => { S.ar = true; save(); stream ? go('explore', id) : go('arActivate', id); },
  playPlain: id => { const p = D.places.find(x => x.id === +id); if (!canScan(p)) return go('guide', id); S.ar = false; save(); go('game', id); },
  enableCam: async id => { S.ar = true; const ok = await startCam(); try { if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission(); } catch {} startGPS(); try { navigator.geolocation && navigator.geolocation.getCurrentPosition(() => {}, () => {}, {timeout: 3000}); } catch {} try { if (window.DeviceMotionEvent && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission(); } catch {} if (!ok) { S.ar = false; toast('Caméra indisponible : mode accessible activé.', 3200); } save(); go(ok ? 'explore' : 'game', id); },
  locate: () => { GPS.id != null && (navigator.geolocation.clearWatch(GPS.id), GPS.id = null); startGPS(); toast('Recherche de ta position…', 1500); },
  tp: id => { const p = D.places.find(x => x.id === +id), t = PL(p); S.testPos = {lat:t.lat + 0.00008, lng:t.lng}; save(); emitGPS(); },
  guide: id => go('guide', id),
  route: id => { const p = D.places.find(x => x.id === +id), t = PL(p), ios = /iphone|ipad|ipod/i.test(navigator.userAgent); window.open(ios ? `https://maps.apple.com/?daddr=${t.lat},${t.lng}&dirflg=w` : `https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lng}&travelmode=walking`, '_blank'); },
  toggleTest: () => { S.test = !S.test; if (S.test && !S.testPos) S.testPos = {lat:D.gare.lat, lng:D.gare.lng}; save(); go('profil'); },
  calibCopy: async () => { const o = {}; D.places.forEach(q => { const c = PL(q); o[q.id] = {lat:+c.lat.toFixed(6), lng:+c.lng.toFixed(6)}; }); const s = JSON.stringify(o); try { await navigator.clipboard.writeText(s); toast('Coordonnées copiées', 1800); } catch { prompt('Copie ces coordonnées :', s); } },
  calibReset: () => { if (confirm('Remettre les coordonnées d\u2019origine ?')) { S.coords = {}; save(); go('calibrage'); } },
  calibHere: id => { const c = curPos(); if (!c) return toast('Pas de position GPS', 1800); S.coords[id] = {lat:c.lat, lng:c.lng}; save(); toast('Lieu ' + id + ' placé sur ta position', 1800); go('calibrage', id); },
  qr: id => { toast('QR code reconnu : lieu validé.', 1800); later(() => go('game', id), 900); },
  hint: () => { if (!G || G.done) return; G.hints++; addDoutes(-15); gaugeHit(-10); toast('Indice : ' + G.p.tip, 4000); },
  catchBtn: () => { const pl = $('#pl'); if (!pl) return; const r = pl.getBoundingClientRect(), a = app.getBoundingClientRect(), cx = r.left + r.width / 2 - a.left, cy = r.top + r.height / 2 - a.top; if (Math.abs(cx - a.width / 2) < 90 && Math.abs(cy - 380) < 110) win(); else { gaugeHit(-10); toast('Raté ! Vise la plaque.', 1000); } },
  vf: a => G.vf(a), beat: () => G.beat(), shortSil: () => { G_SHORT = true; go('game', G.p.id); },
  afterReward: () => { if (S.pend) { const k = S.pend; S.pend = null; save(); unlock(k); } else go(S.frags.length === 6 ? 'finale' : 'carte'); },
  answer: (a, t) => {
    const dq = G.dq, today = new Date().toDateString(); a = +a; const done = S.daily === today;
    document.querySelectorAll('#ans .ans').forEach((b, i) => { b.disabled = true; if (i === dq.ok) b.classList.add('ok'); else if (i === +a) b.classList.add('ko'); });
    let msg;
    if (a === -1) { quest('contrepied', 60, 'Contre-pied'); msg = 'Peut-être. C’est la bonne attitude. Je crois.'; }
    else if (a === dq.ok) { msg = done ? 'Bonne réponse ! (déjà validée aujourd’hui)' : 'Bonne réponse ! +30 doutes'; if (!done) { addDoutes(30); S.daily = today; save(); } }
    else { msg = 'Raté… mais douter, c’est déjà bien.'; }
    $('#res').textContent = msg;
  },
  rename: () => { const n = prompt('Ton prénom ?', S.name || ''); if (n !== null) { S.name = n.trim().slice(0, 18); save(); go('profil'); } },
  toggleAR: () => { S.ar = !S.ar; save(); go('profil'); },
  reset: () => { if (confirm('Tout remettre à zéro ? Ta progression sera perdue.')) { try { localStorage.removeItem(KEY); } catch {} S = def(); if (!ADMIN) S.test = false; save(); go('perms', 'first'); } },
  diplome: async () => {
    try { await document.fonts.load('800 60px "Bricolage Grotesque"'); await document.fonts.load('700 50px Caveat'); } catch {}
    const c = document.createElement('canvas'); c.width = 1400; c.height = 990; const g = c.getContext('2d');
    g.fillStyle = '#2A2831'; g.fillRect(0, 0, 1400, 990); g.strokeStyle = '#D8432C'; g.lineWidth = 14; g.strokeRect(34, 34, 1332, 922); g.strokeStyle = '#ffd400'; g.lineWidth = 3; g.strokeRect(60, 60, 1280, 870);
    g.textAlign = 'center'; g.fillStyle = '#ffd400'; g.font = '700 44px Caveat'; g.fillText('Ben Voyons ! · Fondation du Doute · Blois', 700, 160);
    g.fillStyle = '#fff'; g.font = '800 96px "Bricolage Grotesque"'; g.fillText('DIPLÔME DU DOUTE', 700, 320);
    g.font = '700 54px Caveat'; g.fillStyle = '#ccc'; g.fillText('décerné à', 700, 420);
    g.fillStyle = '#D8432C'; g.font = '800 120px "Bricolage Grotesque"'; g.fillText(S.name || 'Douteur anonyme', 700, 560);
    g.fillStyle = '#fff'; g.font = '700 58px Caveat'; g.fillText('Créer c’est douter et douter c’est créer.', 700, 690);
    g.fillStyle = '#ffd400'; g.font = '700 40px "Bricolage Grotesque"'; g.fillText(S.d + ' doutes · ' + rankName(), 700, 790);
    g.fillStyle = '#888'; g.font = '500 28px "Bricolage Grotesque"'; g.fillText('P&H Industries · ' + new Date().toLocaleDateString('fr-FR'), 700, 880);
    const a = document.createElement('a'); a.download = 'diplome-du-doute.png'; a.href = c.toDataURL('image/png'); document.body.appendChild(a); a.click(); a.remove();
  }
};

const screens = {guide, perms, howto, params, calibrage, cine, accueil, carte, quetes, defi, arActivate, explore, scan, game, reward, collection, profil, secret, finale, infos, partenaires, faq, classement, devinette};
// aliases for ids passed via data-go
['arActivate'].forEach(k => {});
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./service-worker.js').catch(() => {}));
const q = new URLSearchParams(location.search).get('s');
if (q) { const [n, a] = q.split(':'); S.cine = true; go(n, a); } else go(S.onboard ? (S.cine ? 'accueil' : 'cine') : 'perms', S.onboard ? 0 : 'first');
})();
