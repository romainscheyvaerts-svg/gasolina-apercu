/* =====================================================================
   DÉMO de l'éditeur admin Gasolina (maquette).
   - Première connexion : le compte créé devient administrateur, protégé par un code secret.
   - Mode édition : on clique un élément (texte, photo, logo, vidéo, fond, line-up, prix) pour le changer.
   - Thème de la prochaine soirée : couleurs, fond, vidéo, lien Xceed, date.
   - Musique : aucune par défaut ; l'admin l'ajoute, le visiteur l'active avec le bouton « Son ».
   DÉMO : tout reste dans CE navigateur (IndexedDB). Rien n'est envoyé. Le vrai admin
   (comptes, base, fichiers partagés) se fera avec Supabase pendant la construction du site.
   ===================================================================== */
(() => {
  'use strict';
  const CODE_DEMO = 'gasolina-demo';           // dans le vrai site : variable d'environnement secrète
  const CLE_ADMIN = 'gasolina-demo-admin';

  /* ---------- petit stockage IndexedDB (gros fichiers compris) ---------- */
  const ouvreBase = () => new Promise((ok, ko) => {
    const r = indexedDB.open('gasolina-demo', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
  });
  const base = ouvreBase();
  const op = (mode, f) => base.then(db => new Promise((ok, ko) => {
    const t = db.transaction('kv', mode), st = t.objectStore('kv'), r = f(st);
    t.oncomplete = () => { ok(r && r.result); if (mode === 'readwrite') signale(); }; t.onerror = () => ko(t.error || new Error('stockage refusé')); t.onabort = () => ko(t.error || new Error('stockage annulé'));
  }));
  const lit = k => op('readonly', st => st.get(k)).then(v => (v && v.__fichier) ? new Blob([v.octets], { type: v.type }) : v);
  const ecrit = async (k, v) => {
    if (v instanceof Blob) v = { __fichier: true, type: v.type, octets: await v.arrayBuffer() };
    return op('readwrite', st => st.put(v, k));
  };
  const efface = k => op('readwrite', st => st.delete(k));
  const toutEfface = () => op('readwrite', st => st.clear());
  const toutesCles = () => op('readonly', st => st.getAllKeys());
  const toutLit = () => op('readonly', st => st.getAllKeys()).then(cles => Promise.all(cles.map(async k => [k, await op('readonly', st => st.get(k))])));
  let minuteur;
  function signale() {
    if (!document.body.classList.contains('adm-edition')) return;
    const t = document.querySelector('.adm-enregistre'); if (!t) return;
    t.classList.add('ouvert'); clearTimeout(minuteur); minuteur = setTimeout(() => t.classList.remove('ouvert'), 1800);
  }

  let reglages = { textes: {}, libres: {}, couleurs: {}, logoTexte: null, djs: null, prix: {}, xceed: null, date: null, ordre: null, masques: [], styles: {}, liens: {}, blocs: [] };
  const sauve = () => ecrit('reglages', reglages);
  const urls = {};
  const url = (cle, blob) => { if (urls[cle]) URL.revokeObjectURL(urls[cle]); return (urls[cle] = URL.createObjectURL(blob)); };

  /* ---------- styles de l'éditeur ---------- */
  const css = document.createElement('style');
  css.textContent = `
  .adm-barre{position:fixed;left:0;right:0;top:0;z-index:130;display:none;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 12px;background:#120606;border-bottom:2px solid var(--or);font:500 13px var(--texte);color:var(--creme)}
  body.adm-edition .adm-barre{display:flex}
  .adm-style{margin-top:6px;border-top:1px solid rgba(255,234,219,.12);padding-top:14px;display:flex;flex-direction:column;gap:14px}
  .adm-style h5{font:700 12px var(--texte);letter-spacing:.14em;text-transform:uppercase;color:var(--or);margin:0}
  .adm-style .ligne-reg{display:flex;align-items:center;gap:8px}
  .adm-style .ligne-reg input[type=range]{flex:1;accent-color:var(--or)}
  .adm-style .ligne-reg input[type=color]{width:52px;flex:none}
  .adm-corps select{-webkit-appearance:none;appearance:none;font:400 15px var(--texte);color:#ffeadb;background:#1d0b0b url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%23ffb43c' stroke-width='2'/%3E%3C/svg%3E") no-repeat right 14px center;border:1px solid rgba(255,234,219,.2);border-radius:10px;padding:10px 36px 10px 12px;text-transform:none;letter-spacing:0}
  .adm-corps select option{background:#1d0b0b;color:#ffeadb}
  .adm-style input[type=color]{-webkit-appearance:none;appearance:none;height:42px;border:1px solid rgba(255,234,219,.25)!important;border-radius:10px;background:#1d0b0b!important;color:#ffeadb;padding:3px!important;cursor:pointer}
  .adm-style input[type=color]::-webkit-color-swatch-wrapper{padding:0}
  .adm-style input[type=color]::-webkit-color-swatch{border:0;border-radius:7px}
  .adm-style .val{min-width:48px;text-align:right;color:var(--creme);letter-spacing:0}
  .adm-bloc-champ{display:flex;flex-direction:column;gap:6px}
  .adm-bloc-champ .deux{display:grid;grid-template-columns:1fr 1fr;gap:6px}
  .adm-bloc-champ .deux span{font-size:10px;color:var(--gris);letter-spacing:.1em}
  .adm-item{border:1px solid rgba(255,234,219,.14);border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:10px;background:rgba(255,234,219,.03)}
  .adm-item-tete{display:flex;align-items:center;gap:6px}.adm-item-tete b{flex:1;font-size:13px;color:var(--creme);letter-spacing:0;text-transform:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .adm-item-tete .adm-b{min-height:30px;padding:0 10px}
  .adm-mini{width:64px;height:64px;object-fit:cover;border-radius:10px;background:#000}
  .adm-biblio{display:grid;grid-template-columns:1fr;gap:8px}
  .adm-biblio button{text-align:left;padding:12px 14px;border-radius:14px;border:1px solid rgba(255,234,219,.16);background:rgba(255,234,219,.04);color:var(--creme);cursor:pointer;font:400 13px var(--texte);line-height:1.4}
  .adm-biblio button:hover{border-color:var(--or)}.adm-biblio b{display:block;font:800 14px var(--titre);text-transform:uppercase;margin-bottom:3px}
  .adm-demande{border-bottom:1px solid rgba(255,234,219,.1);padding:10px 0;font-size:13px;line-height:1.5;text-transform:none;letter-spacing:0;color:var(--creme)}
  .adm-demande small{color:var(--gris);display:block}
  .adm-enregistre{position:fixed;left:50%;bottom:24px;z-index:160;transform:translate(-50%,20px);opacity:0;pointer-events:none;padding:10px 18px;border-radius:999px;background:#1e8a4c;color:#fff;font:600 14px var(--texte);transition:opacity .25s,transform .25s;box-shadow:0 8px 30px rgba(0,0,0,.4)}
  .adm-enregistre.ouvert{opacity:1;transform:translate(-50%,0)}
  @media (max-width:960px){.adm-enregistre{bottom:96px}}
  body.adm-edition header{top:var(--adm-h,52px)}
  .adm-barre b{color:var(--or);letter-spacing:.12em;text-transform:uppercase;font-size:12px}
  .adm-barre .aide{color:var(--gris);margin-right:auto}
  .adm-b{min-height:36px;padding:0 14px;border-radius:999px;border:1px solid rgba(255,234,219,.35);background:rgba(255,234,219,.06);color:var(--creme);font:600 12px var(--texte);letter-spacing:.06em;cursor:pointer}
  .adm-b:hover{background:rgba(255,234,219,.16)}
  .adm-b.plein{background:var(--or);color:#1a0503;border-color:var(--or)}
  .adm-b.danger{border-color:#ff6b5e;color:#ffb3ab}
  body.adm-edition [data-edit]{cursor:pointer}
  body.adm-edition [data-edit]:hover{outline:2px dashed var(--or);outline-offset:3px}
  body.adm-edition .adm-cible{outline:3px solid var(--or)!important;outline-offset:3px}
  .adm-panneau{position:fixed;top:var(--adm-h,52px);right:0;bottom:0;width:min(380px,100vw);z-index:140;background:#120606;border-left:1px solid rgba(255,234,219,.15);box-shadow:-20px 0 60px rgba(0,0,0,.6);transform:translateX(105%);transition:transform .35s cubic-bezier(.2,.7,.1,1);display:flex;flex-direction:column;font:400 14px var(--texte);color:var(--creme)}
  .adm-panneau.ouvert{transform:none}
  .adm-panneau header{position:static;display:flex;justify-content:space-between;align-items:center;padding:16px 18px;border-bottom:1px solid rgba(255,234,219,.1);background:none}
  .adm-panneau h4{font:800 15px var(--titre);text-transform:uppercase;letter-spacing:.04em}
  .adm-corps{padding:18px;overflow:auto;display:flex;flex-direction:column;gap:14px;flex:1}
  .adm-corps label{display:flex;flex-direction:column;gap:6px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--gris)}
  .adm-corps textarea,.adm-corps input[type=text],.adm-corps input[type=email],.adm-corps input[type=url],.adm-corps input[type=number],.adm-corps input[type=datetime-local],.adm-corps input[type=password]{font:400 15px var(--texte);color:var(--creme);background:#1d0b0b;border:1px solid rgba(255,234,219,.2);border-radius:10px;padding:10px 12px;text-transform:none;letter-spacing:0}
  .adm-corps textarea{min-height:84px;resize:vertical}
  .adm-corps input[type=color]{width:100%;height:42px;border:0;background:none;padding:0}
  .adm-corps .apercu{width:100%;max-height:220px;object-fit:cover;border-radius:12px;background:#000}
  .adm-corps .note{font-size:12px;color:var(--gris);line-height:1.5;text-transform:none;letter-spacing:0}
  .adm-pied{display:flex;gap:8px;padding:14px 18px calc(14px + env(safe-area-inset-bottom));border-top:1px solid rgba(255,234,219,.1)}
  .adm-pied .adm-b{flex:1;min-height:44px}
  .adm-fond{position:fixed;inset:0;z-index:135;background:rgba(0,0,0,.55);display:none}
  .adm-fond.ouvert{display:block}
  .adm-modale{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:150;width:min(420px,calc(100vw - 32px));background:#120606;border:1px solid rgba(255,234,219,.2);border-radius:18px;display:none}
  .adm-modale.ouvert{display:block}
  .son-site{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:46;display:none;align-items:center;gap:8px;min-height:44px;padding:0 16px;border-radius:999px;background:rgba(7,4,4,.8);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,234,219,.3);color:var(--creme);font:700 12px var(--texte);letter-spacing:.14em;text-transform:uppercase;cursor:pointer}
  .son-site.actif{border-color:var(--rouge);box-shadow:0 0 22px rgba(255,42,31,.5)}
  .son-site.visible{display:inline-flex}
  @media (max-width:960px){.son-site{bottom:calc(84px + env(safe-area-inset-bottom))}
    .adm-panneau{top:auto;width:100vw;height:min(78vh,640px);border-left:0;border-top:1px solid rgba(255,234,219,.15);border-radius:18px 18px 0 0;transform:translateY(105%)}
    .adm-barre .aide{display:none}}
  .logo img{height:34px;width:auto;display:block}
  .adm-aller{position:fixed;left:12px;bottom:calc(56px + env(safe-area-inset-bottom));z-index:96;display:none;align-items:center;gap:8px;min-height:44px;padding:0 18px;border-radius:999px;background:var(--or,#f5b342);color:#1a0503;font:800 13px var(--texte);letter-spacing:.06em;text-decoration:none;box-shadow:0 0 22px rgba(245,179,66,.45);transition:transform .2s}
  .adm-aller:hover{transform:translateY(-2px)}
  .adm-aller.visible{display:inline-flex}
  @media (max-width:960px){.adm-aller{bottom:calc(84px + env(safe-area-inset-bottom))}}`;
  document.head.appendChild(css);

  /* ---------- éléments de l'interface ---------- */
  const barre = document.createElement('div');
  barre.className = 'adm-barre';
  barre.innerHTML = `<b>Mode admin</b><span class="aide">Cliquez un élément pour le modifier</span>
    <button class="adm-b" data-action="soiree">Soirée</button>
    <button class="adm-b" data-action="theme">Thème</button>
    <button class="adm-b" data-action="video">Vidéo</button>
    <button class="adm-b" data-action="musique">Musique</button>
    <button class="adm-b plein" data-action="ajout">＋ Bloc</button>
    <button class="adm-b" data-action="sections">Sections</button>
    <button class="adm-b" data-action="demandes">Demandes</button>
    <a class="adm-b" href="admin.html" style="display:inline-flex;align-items:center;text-decoration:none">Tableau de bord</a>
    <button class="adm-b" data-action="sauvegarde">Sauvegarde</button>
    <button class="adm-b danger" data-action="reinit">Tout annuler</button>
    <button class="adm-b plein" data-action="quitter">Quitter</button>`;
  const fond = document.createElement('div'); fond.className = 'adm-fond';
  const panneau = document.createElement('aside'); panneau.className = 'adm-panneau';
  const modale = document.createElement('div'); modale.className = 'adm-modale';
  const son = document.createElement('button'); son.className = 'son-site'; son.type = 'button';
  const audio = new Audio(); audio.loop = true; audio.preload = 'auto';
  // admin connecté : bouton toujours visible vers le tableau de bord (en édition comme après « Quitter »)
  const aller = document.createElement('a'); aller.className = 'adm-aller'; aller.href = 'admin.html';
  aller.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>Tableau de bord';
  function majAller() {
    let c = null; try { c = JSON.parse(localStorage.getItem(CLE_ADMIN) || 'null'); } catch (e) {}
    const ok = sessionStorage.getItem('gasolina-admin-ok');
    aller.classList.toggle('visible', !!(c && ok && ok === c.email));
  }
  document.body.append(barre, fond, panneau, modale, son, aller);

  const echappe = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let selection = null;
  function ouvrePanneau(titre, corps, actions) {
    panneau.innerHTML = `<header><h4>${echappe(titre)}</h4><button class="adm-b" data-fermer>Fermer</button></header>
      <div class="adm-corps">${corps}${courant ? sectionStyle(courant) : ''}</div><div class="adm-pied"></div>`;
    if (courant) brancheStyle(courant);
    const pied = panneau.querySelector('.adm-pied');
    (actions || []).forEach(([nom, f, classe]) => {
      const b = document.createElement('button'); b.className = 'adm-b ' + (classe || ''); b.textContent = nom;
      b.onclick = async () => {
        b.disabled = true;
        try { await f(); }
        catch (err) { console.warn('Démo admin :', err); const n = panneau.querySelector('.adm-erreur') || panneau.querySelector('.adm-corps').appendChild(Object.assign(document.createElement('p'), { className: 'note adm-erreur' })); n.style.color = '#ffb3ab'; n.textContent = 'Échec de l\'enregistrement : ' + (err && err.message || err); }
        finally { b.disabled = false; }
      }; pied.appendChild(b);
    });
    panneau.querySelector('[data-fermer]').onclick = fermePanneau;
    panneau.classList.add('ouvert');
  }
  function fermePanneau() {
    panneau.classList.remove('ouvert');
    if (selection) { selection.classList.remove('adm-cible'); selection = null; }
  }
  const champ = sel => panneau.querySelector(sel);

  /* ---------- repérage des éléments modifiables ---------- */
  function marque() {
    document.querySelectorAll('[data-t]').forEach(el => el.dataset.edit = 't:' + el.dataset.t);
    const vus = {};
    document.querySelectorAll('main img').forEach(img => {
      if (img.closest('.mur,.carte,.passee,.interieur')) {
        const nom = (img.getAttribute('src') || '').split('/').pop();
        vus[nom] = (vus[nom] || 0) + 1;
        img.dataset.edit = 'img:' + nom + '#' + vus[nom];
      }
    });
    document.querySelectorAll('.logo').forEach(el => el.dataset.edit = 'logo');
    const vh = document.querySelector('.voile-hero'); if (vh) vh.dataset.edit = 'video';
    const dj = document.querySelector('.defile'); if (dj) dj.dataset.edit = 'djs';
    document.querySelectorAll('.cristal').forEach(el => el.dataset.edit = 'cristal');
    document.querySelectorAll('[data-prix]').forEach((el, i) => el.dataset.edit = 'prix:' + i);
    sections().forEach(sec => sec.dataset.section = sec.dataset.section || cleSection(sec));
    document.querySelectorAll('#page-home > .bloc').forEach(sec => sec.dataset.edit = 'bloc:' + sec.dataset.bloc);
    // tout autre texte « feuille » de la page devient modifiable
    document.querySelectorAll('main *, footer *, header .droite *').forEach(el => {
      if (el.dataset.edit || el.closest('[data-edit^="t:"],.defile,.rebours,.bloc,.bl-panier,.bl-panier-btn,script,style,svg,.adm-barre,.adm-panneau')) return;
      if (el.children.length === 0 && el.textContent.trim() && !/^(IMG|VIDEO|CANVAS|INPUT|TEXTAREA|BUTTON)$/.test(el.tagName))
        el.dataset.edit = 'libre:' + chemin(el);
    });
  }
  function chemin(el) {
    const parts = [];
    while (el && el !== document.body) {
      let i = 1, f = el; while ((f = f.previousElementSibling)) if (f.tagName === el.tagName) i++;
      parts.unshift(el.tagName.toLowerCase() + ':nth-of-type(' + i + ')');
      if (el.id) { parts[0] = '#' + CSS.escape(el.id); break; }
      if (el.dataset.section) { parts[0] = '[data-section="' + CSS.escape(el.dataset.section) + '"]'; break; }
      el = el.parentElement;
    }
    return parts.join('>');
  }
  const sections = () => [...document.querySelectorAll('#page-home > *')].filter(el => !el.classList.contains('hero'));
  function cleSection(sec) {
    const t = sec.querySelector('[data-t]');
    return sec.id || (t ? t.dataset.t.split('.')[0] : sec.className.split(' ')[0]) || 'section';
  }
  const nomSection = sec => {
    if (sec.classList.contains('bloc')) { const b = reglages.blocs.find(x => x.id === sec.dataset.bloc); const ty = b && GB.TYPES[b.type]; const ti = b && b.d && (b.d.titre || b.d.texte); return (ty ? ty.nom : 'Bloc') + (ti && (ti.en || ti.fr) ? ' : ' + (ti.en || ti.fr) : ''); }
    const t = sec.querySelector('h2,[data-t$=".title"],[data-t$=".kicker"]');
    return ({ defile: 'Défilé des DJs', bande: 'Bande « No hay perreo »' }[sec.dataset.section]) || (t ? t.textContent.trim() : sec.dataset.section);
  };

  /* ---------- blocs ajoutés par l'admin (bibliothèque : blocs.js) ---------- */
  const GB = window.GasolinaBlocs;
  const BASE_MEDIAS = (() => { const i = document.querySelector('.mur img'); return new URL('.', new URL(i ? i.getAttribute('src') : 'medias-web/accueil/x', location.href)).href; })();
  const mediasBlocs = {};               // id -> { chemin -> adresse blob }
  const cleMedia = (id, chemin) => 'media:bloc:' + id + ':' + chemin;
  // chemins des images / vidéos d'un bloc : "photo" ou "artistes.<idItem>.photo"
  function cheminsMedias(bloc) {
    const t = GB.TYPES[bloc.type], out = [];
    if (!t) return out;
    for (const c of t.champs) {
      if (c.t === 'img' || c.t === 'video') out.push([c.k, bloc.d[c.k]]);
      if (c.t === 'liste') for (const it of (bloc.d[c.k] || [])) for (const sc of c.champs) if (sc.t === 'img' || sc.t === 'video') out.push([c.k + '.' + it._id + '.' + sc.k, it[sc.k]]);
    }
    return out;
  }
  async function prepareMedias(bloc) {
    const m = mediasBlocs[bloc.id] = mediasBlocs[bloc.id] || {};
    for (const [ch, v] of cheminsMedias(bloc)) {
      if (v && v.idb) { if (!m[ch] || m[ch].n !== v.n) { const b = await lit(cleMedia(bloc.id, ch)); if (b) m[ch] = { u: url('bloc:' + bloc.id + ':' + ch, b), n: v.n }; else delete m[ch]; } }
      else delete m[ch];
    }
  }
  const imgDe = bloc => (ch, v) => (mediasBlocs[bloc.id] && mediasBlocs[bloc.id][ch] && v && v.idb) ? mediasBlocs[bloc.id][ch].u : (v && typeof v.src === 'string' && /^[\w.-]+$/.test(v.src) ? BASE_MEDIAS + v.src : '');
  function rendBlocs() {
    if (!GB) return;
    const home = document.getElementById('page-home'), fin = home.querySelector(':scope > .appel');
    const ids = new Set(reglages.blocs.map(b => b.id));
    home.querySelectorAll(':scope > .bloc').forEach(sec => { if (!ids.has(sec.dataset.bloc)) sec.remove(); });
    for (const b of reglages.blocs) {
      if (!GB.TYPES[b.type]) continue;
      let sec = home.querySelector(`:scope > .bloc[data-bloc="${CSS.escape(b.id)}"]`);
      if (!sec) {
        sec = document.createElement('section');
        sec.className = 'bloc bloc-' + b.type; sec.dataset.bloc = b.id; sec.dataset.section = 'bloc-' + b.id; sec.dataset.edit = 'bloc:' + b.id;
        home.insertBefore(sec, fin || null);
      }
      sec.innerHTML = GB.rendu(b, imgDe(b));
    }
    if (window.GasolinaCommu) window.GasolinaCommu.hydrate();
  }
  async function appliqueBlocs() {
    if (!GB) return;
    reglages.blocs = (Array.isArray(reglages.blocs) ? reglages.blocs : []).filter(b => b && typeof b.id === 'string' && /^[\w-]+$/.test(b.id) && GB.TYPES[b.type] && b.d && typeof b.d === 'object');
    for (const b of reglages.blocs) await prepareMedias(b);
    rendBlocs();
  }
  // lecture / écriture d'une valeur par chemin
  const valeurA = (d, ch) => { const [k, id, sk] = ch.split('.'); if (!id) return d[k]; const it = (d[k] || []).find(x => x._id === id); return it ? it[sk] : undefined; };
  const metA = (d, ch, v) => { const [k, id, sk] = ch.split('.'); if (!id) { d[k] = v; return; } const it = (d[k] || []).find(x => x._id === id); if (it) it[sk] = v; };

  function editeAjout() {
    const types = Object.entries(GB.TYPES);
    ouvrePanneau('Ajouter un bloc', `<p class="note">Le bloc s'ajoute à l'accueil, avant le dernier appel aux tickets. Ensuite, « Sections » permet de le déplacer ou de le masquer.</p>
      <div class="adm-biblio">${types.map(([k, t]) => `<button type="button" data-type="${k}"><b>${echappe(t.nom)}</b>${echappe(t.aide)}</button>`).join('')}</div>`, []);
    champ('.adm-biblio').onclick = async e => {
      const b = e.target.closest('[data-type]'); if (!b) return;
      const bloc = GB.nouveau(b.dataset.type);
      reglages.blocs.push(bloc);
      if (reglages.ordre) { const i = reglages.ordre.indexOf('end'); reglages.ordre.splice(i < 0 ? reglages.ordre.length : i, 0, 'bloc-' + bloc.id); }
      await sauve(); await appliqueBlocs(); appliqueSections(); appliqueStyles();
      const sec = document.querySelector(`.bloc[data-bloc="${bloc.id}"]`);
      if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      courant = sec; editeBloc(bloc.id);
    };
  }

  function editeBloc(id) {
    const bloc = reglages.blocs.find(b => b.id === id); if (!bloc) return;
    const type = GB.TYPES[bloc.type];
    const brouillon = JSON.parse(JSON.stringify(bloc.d));
    const fichiers = {};                       // chemin -> File choisi
    const apercus = {};                        // chemin -> adresse d'aperçu
    const imgB = imgDe(bloc);
    const html2 = (c, v, ch, long) => `<div class="adm-bloc-champ"><label>${echappe(c.label)}</label><div class="deux">
        ${['en', 'es'].map(l => `<div><span>${l === 'en' ? 'ANGLAIS' : 'ESPAGNOL'}</span>${long ? `<textarea data-ch="${ch}" data-l="${l}">${echappe(v && v[l])}</textarea>` : `<input type="text" data-ch="${ch}" data-l="${l}" value="${echappe(v && v[l])}">`}</div>`).join('')}</div></div>`;
    function champHtml(c, v, ch) {
      if (c.t === 't2') return html2(c, v, ch, false);
      if (c.t === 'l2') return html2(c, v, ch, true);
      if (c.t === 'txt') return `<label>${echappe(c.label)}<input type="text" data-ch="${ch}" value="${echappe(v)}"></label>`;
      if (c.t === 'lien') return `<label>${echappe(c.label)}<input type="url" data-ch="${ch}" data-lien value="${echappe(v)}" placeholder="https://…"></label>`;
      if (c.t === 'prix' || c.t === 'nb') return `<label>${echappe(c.label)}<input type="number" data-ch="${ch}" data-nombre min="0" step="${c.t === 'prix' ? '0.5' : '1'}" value="${v === null || v === undefined ? '' : echappe(v)}"></label>`;
      if (c.t === 'choix') return `<label>${echappe(c.label)}<select data-ch="${ch}" class="adm-select">${c.options.map(([k, n]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${echappe(n)}</option>`).join('')}</select></label>`;
      if (c.t === 'img' || c.t === 'video') {
        const src = apercus[ch] || (fichiers[ch] === null ? '' : imgB(ch, v));
        const mini = src ? (c.t === 'img' ? `<img class="adm-mini" src="${echappe(src)}" alt="">` : `<video class="adm-mini" src="${echappe(src)}" muted></video>`) : '<span class="note">Aucun fichier</span>';
        return `<div class="adm-bloc-champ"><label>${echappe(c.label)}</label><div style="display:flex;gap:10px;align-items:center">${mini}
          <input type="file" data-fichier="${ch}" data-genre="${c.t}" accept="${c.t === 'img' ? 'image/*' : 'video/mp4,video/webm,video/quicktime'}" style="flex:1;min-width:0">
          ${src ? `<button type="button" class="adm-b" data-retire-fichier="${ch}">Retirer</button>` : ''}</div></div>`;
      }
      return '';
    }
    function formulaire() {
      return type.champs.map(c => {
        if (c.t !== 'liste') return champHtml(c, brouillon[c.k], c.k);
        const items = brouillon[c.k] || [];
        return `<div class="adm-bloc-champ"><label>${echappe(c.label)} (${items.length})</label>${items.map((it, i) => {
          const titre = it.nom ? (typeof it.nom === 'object' ? it.nom.en : it.nom) : (it.q ? it.q.en : (it.date || 'Élément ' + (i + 1)));
          return `<div class="adm-item"><div class="adm-item-tete"><b>${echappe(titre || 'Élément ' + (i + 1))}</b>
            <button type="button" class="adm-b" data-item-monte="${c.k}.${it._id}" ${i === 0 ? 'disabled' : ''} aria-label="Monter">↑</button>
            <button type="button" class="adm-b" data-item-descend="${c.k}.${it._id}" ${i === items.length - 1 ? 'disabled' : ''} aria-label="Descendre">↓</button>
            <button type="button" class="adm-b danger" data-item-retire="${c.k}.${it._id}" aria-label="Retirer">✕</button></div>
            ${c.champs.map(sc => champHtml(sc, it[sc.k], c.k + '.' + it._id + '.' + sc.k)).join('')}</div>`; }).join('')}
          <button type="button" class="adm-b" data-item-ajoute="${c.k}">＋ ${echappe(c.ajout || 'Ajouter')}</button></div>`;
      }).join('') + '<p class="note adm-bloc-err" style="color:#ffb3ab"></p>';
    }
    function collecte() {
      panneau.querySelectorAll('[data-ch]').forEach(i => {
        const ch = i.dataset.ch;
        if (i.dataset.l) { const v = valeurA(brouillon, ch); const o = v && typeof v === 'object' ? v : { en: '', es: '' }; o[i.dataset.l] = i.value; metA(brouillon, ch, o); }
        else if (i.dataset.nombre !== undefined) metA(brouillon, ch, i.value === '' ? null : Math.max(0, +i.value));
        else metA(brouillon, ch, i.value.trim ? (i.dataset.lien !== undefined ? i.value.trim() : i.value) : i.value);
      });
    }
    function dessine() {
      const corps = panneau.querySelector('#adm-bloc'); const y = panneau.querySelector('.adm-corps').scrollTop;
      corps.innerHTML = formulaire(); panneau.querySelector('.adm-corps').scrollTop = y;
    }
    let confirmeSuppr = false;
    ouvrePanneau(type.nom, `<p class="note">${echappe(type.aide)}</p><div id="adm-bloc" style="display:flex;flex-direction:column;gap:14px">${formulaire()}</div>`, [
      ['Supprimer le bloc', async () => {
        const b = [...panneau.querySelectorAll('.adm-pied .adm-b')].find(x => /Supprimer|Confirmer/.test(x.textContent));
        if (!confirmeSuppr) { confirmeSuppr = true; if (b) { b.textContent = 'Confirmer la suppression'; b.classList.add('danger'); } return; }
        reglages.blocs = reglages.blocs.filter(x => x.id !== id);
        if (reglages.ordre) reglages.ordre = reglages.ordre.filter(k => k !== 'bloc-' + id);
        for (const k of await toutesCles()) if (String(k).startsWith('media:bloc:' + id + ':')) await efface(k);
        delete mediasBlocs[id];
        fermePanneau(); await sauve(); rendBlocs();
      }],
      ['Enregistrer', async () => {
        collecte();
        const err = panneau.querySelector('.adm-bloc-err');
        const mauvais = [...panneau.querySelectorAll('[data-lien]')].find(i => i.value.trim() && !GB.lienSur(i.value));
        if (mauvais) { err.textContent = 'Lien refusé : « ' + mauvais.value + ' ». Il doit commencer par https://, mailto:, tel: ou #.'; mauvais.focus(); return; }
        for (const [ch, f] of Object.entries(fichiers)) {
          if (f === null) { await efface(cleMedia(id, ch)); metA(brouillon, ch, null); continue; }
          const genre = panneau.querySelector(`[data-fichier="${CSS.escape(ch)}"]`)?.dataset.genre === 'video' ? 'video' : 'image';
          if (tropGros(f, genre)) return;
          await ecrit(cleMedia(id, ch), f); metA(brouillon, ch, { idb: true, n: Date.now() });
        }
        // médias d'éléments retirés de la liste
        const valides = new Set(cheminsMedias({ ...bloc, d: brouillon }).map(([ch]) => cleMedia(id, ch)));
        for (const k of await toutesCles()) if (String(k).startsWith('media:bloc:' + id + ':') && !valides.has(k)) await efface(k);
        bloc.d = brouillon;
        await prepareMedias(bloc); rendBlocs(); fermePanneau(); await sauve();
      }, 'plein']]);
    const zone = panneau.querySelector('#adm-bloc');
    zone.addEventListener('change', e => {
      const f = e.target.closest('[data-fichier]'); if (!f || !f.files[0]) return;
      collecte(); fichiers[f.dataset.fichier] = f.files[0]; apercus[f.dataset.fichier] = URL.createObjectURL(f.files[0]); dessine();
    });
    zone.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      collecte();
      if (b.dataset.retireFichier) { fichiers[b.dataset.retireFichier] = null; delete apercus[b.dataset.retireFichier]; }
      const liste = (k) => (brouillon[k] = brouillon[k] || []);
      if (b.dataset.itemAjoute) { const c = type.champs.find(x => x.k === b.dataset.itemAjoute); liste(c.k).push({ _id: GB.nouvelId(), ...GB.defaut(c.champs) }); }
      for (const act of ['itemMonte', 'itemDescend', 'itemRetire']) if (b.dataset[act]) {
        const [k, iid] = b.dataset[act].split('.'), l = liste(k), i = l.findIndex(x => x._id === iid);
        if (act === 'itemRetire') l.splice(i, 1);
        if (act === 'itemMonte' && i > 0) [l[i - 1], l[i]] = [l[i], l[i - 1]];
        if (act === 'itemDescend' && i < l.length - 1) [l[i + 1], l[i]] = [l[i], l[i + 1]];
      }
      dessine();
    });
  }

  // demandes envoyées par les visiteurs (démo : gardées sur cet appareil)
  const NOMS_DEMANDES = { newsletter: 'Inscription newsletter', reservation: 'Demande de table / anniversaire', contact: 'Message booking / presse', commande: 'Commande boutique (non payée, démo)' };
  if (GB) GB.recoit = async (type, donnees) => {
    const l = (await lit('formulaires')) || [];
    l.unshift({ type, donnees, date: new Date().toISOString(), langue: typeof GB.langue === 'function' ? GB.langue() : 'en' });
    await ecrit('formulaires', l.slice(0, 500));
  };
  async function editeDemandes() {
    const l = (await lit('formulaires')) || [];
    const ligne = (x, i) => {
      const d = x.donnees || {};
      const detail = x.type === 'commande'
        ? (d.articles || []).map(a => `${a.qte} × ${a.nom}${a.taille ? ' (' + a.taille + ')' : ''}`).join(', ') + ' · total ' + (+d.total || 0).toFixed(2) + ' €'
        : Object.entries(d).filter(([k]) => k !== 'accord').map(([k, v]) => k + ' : ' + v).join(' · ');
      return `<div class="adm-demande"><small>${echappe(new Date(x.date).toLocaleString('fr-BE'))} · ${echappe(NOMS_DEMANDES[x.type] || x.type)}</small>${echappe(detail)}
        <button type="button" class="adm-b" data-efface-demande="${i}" style="margin-top:6px;min-height:30px">Effacer</button></div>`;
    };
    ouvrePanneau('Demandes reçues', `<p class="note">Newsletter, tables, contact et commandes envoyés par les visiteurs. Démo : seules les demandes faites sur CET appareil apparaissent ; sur le vrai site, elles arrivent ici et par e-mail.</p>
      <div id="adm-dem">${l.length ? l.map(ligne).join('') : '<p class="note">Aucune demande pour l\'instant.</p>'}</div>`, [['Fermer', async () => fermePanneau(), 'plein']]);
    champ('#adm-dem').onclick = async e => {
      const b = e.target.closest('[data-efface-demande]'); if (!b) return;
      l.splice(+b.dataset.effaceDemande, 1); await ecrit('formulaires', l); editeDemandes();
    };
  }

  /* ---------- application des réglages enregistrés ---------- */
  function appliqueTextes() {
    for (const [k, v] of Object.entries(reglages.textes)) {
      if (v.en !== undefined) T.en[k] = v.en;
      if (v.es !== undefined) T.es[k] = v.es;
    }
    traduit();
  }
  function appliqueCouleurs() {
    const r = document.documentElement.style;
    for (const [k, v] of Object.entries(reglages.couleurs)) r.setProperty('--' + k, v);
  }
  function appliqueDjs() {
    if (!reglages.djs) return;
    const tour = reglages.djs.map(d => `<span>${echappe(d)}</span><em>✦</em>`).join('');
    document.getElementById('piste-dj').innerHTML = tour + tour;
  }
  function appliquePrix() {
    document.querySelectorAll('[data-prix]').forEach((el, i) => {
      if (reglages.prix[i] !== undefined) el.dataset.prix = reglages.prix[i];
    });
    traduit();
  }
  function appliqueSoiree() {
    if (reglages.xceed) { XCEED_EVENT = reglages.xceed; traduit(); }
    if (reglages.date) { cible = new Date(reglages.date).getTime(); rebours(); }
  }
  function appliqueLibres() {
    for (const [ch, v] of Object.entries(reglages.libres)) {
      const el = document.querySelector(ch); if (el) el.textContent = v;
    }
  }
  function appliqueSections() {
    const home = document.getElementById('page-home');
    sections().forEach(sec => sec.dataset.section = sec.dataset.section || cleSection(sec));
    if (reglages.ordre) reglages.ordre.forEach(k => { const s = home.querySelector(`:scope > [data-section="${CSS.escape(k)}"]`); if (s) home.appendChild(s); });
    sections().forEach(sec => sec.hidden = reglages.masques.includes(sec.dataset.section));
  }
  async function appliqueLogo() {
    const blob = await lit('media:logo');
    document.querySelectorAll('.logo').forEach(el => {
      if (blob) el.innerHTML = `<img src="${url('logo', blob)}" alt="Gasolina">`;
      else el.textContent = reglages.logoTexte || 'GASOLINA';
    });
  }
  async function appliqueImages() {
    for (const img of document.querySelectorAll('img[data-edit^="img:"]')) {
      if (!img.dataset.origine) img.dataset.origine = img.getAttribute('src');
      const blob = await lit('media:' + img.dataset.edit);
      img.src = blob ? url(img.dataset.edit, blob) : img.dataset.origine;
    }
  }
  let styleFond = null;
  async function appliqueCristal() {
    const blob = await lit('media:cristal');
    if (!styleFond) { styleFond = document.createElement('style'); document.head.appendChild(styleFond); }
    styleFond.textContent = blob ? `.cristal,.voile i:nth-child(1){background-image:url("${url('cristal', blob)}")!important}` : '';
  }
  async function appliqueVideo() {
    const blob = await lit('media:video');
    const vh = document.getElementById('video-hero'), vb = document.getElementById('video-bande');
    if (!blob) return;
    const u = url('video', blob);
    [vh, vb].forEach(v => {
      if (v._anim) { v._anim.remove(); v._anim = null; }
      v.removeAttribute('poster'); v.src = u; const p = v.play(); if (p && p.catch) p.catch(() => {});
    });
  }
  async function appliqueMusique() {
    const blob = await lit('media:musique');
    if (blob) { audio.src = url('musique', blob); son.classList.add('visible'); majSon(); }
    else { audio.pause(); audio.removeAttribute('src'); son.classList.remove('visible'); }
  }
  function majSon() {
    const actif = !audio.paused;
    son.classList.toggle('actif', actif);
    son.textContent = actif ? '♪ Son activé' : '♪ Son coupé';
    son.setAttribute('aria-pressed', actif);
  }
  son.onclick = () => { if (audio.paused) { audio.play().then(majSon).catch(majSon); } else { audio.pause(); majSon(); } };

  async function appliqueTout() {
    const r = await lit('reglages');
    if (r) reglages = Object.assign(reglages, r);
    marque(); appliqueTextes(); appliqueLibres(); appliqueCouleurs(); appliqueDjs(); appliquePrix(); appliqueSoiree();
    await appliqueBlocs(); marque(); appliqueSections(); appliqueStyles(); appliqueLiens();
    await Promise.all([appliqueLogo(), appliqueImages(), appliqueCristal(), appliqueVideo(), appliqueMusique()]);
  }

  /* ---------- panneaux d'édition ---------- */
  const lisFichier = (sel) => { const f = champ(sel).files[0]; return f || null; };
  const LIMITE = { image: 15e6, video: 80e6, audio: 30e6 };
  const tropGros = (f, type) => f.size > LIMITE[type] && (alert(`Fichier trop lourd (${(f.size / 1e6).toFixed(1)} Mo). Limite de la démo : ${LIMITE[type] / 1e6} Mo.`), true);

  function editeTexte(cle) {
    const nb = document.querySelectorAll(`[data-t="${CSS.escape(cle)}"]`).length;
    ouvrePanneau('Texte', `
      <label>Anglais<textarea id="adm-en">${echappe(T.en[cle])}</textarea></label>
      <label>Espagnol<textarea id="adm-es">${echappe(T.es[cle])}</textarea></label>
      <p class="note">${nb > 1 ? `Ce texte apparaît à ${nb} endroits : tous seront modifiés.` : 'Les deux langues sont enregistrées ensemble.'}</p>`, [
      ['Enregistrer', async () => {
        reglages.textes[cle] = { en: champ('#adm-en').value, es: champ('#adm-es').value };
        appliqueTextes(); fermePanneau(); await sauve();
      }, 'plein']]);
  }
  function editeLibre(el) {
    const ch = el.dataset.edit.slice(6);
    ouvrePanneau('Texte', `<label>Texte<textarea id="adm-l">${echappe(el.textContent)}</textarea></label>
      <p class="note">Ce texte n'a pas de traduction séparée : il s'affiche tel quel en anglais et en espagnol.</p>`, [
      ['Enregistrer', async () => { reglages.libres[ch] = champ('#adm-l').value; appliqueLibres(); fermePanneau(); await sauve(); }, 'plein']]);
  }
  function editeSections() {
    const liste = () => sections().map((sec, i, t) => `<div style="display:flex;align-items:center;gap:6px;padding:8px 0;border-bottom:1px solid rgba(255,234,219,.08)">
        <span style="flex:1;${sec.hidden ? 'opacity:.4;text-decoration:line-through' : ''}">${echappe(nomSection(sec))}</span>
        <button class="adm-b" data-monte="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Monter">↑</button>
        <button class="adm-b" data-descend="${i}" ${i === t.length - 1 ? 'disabled' : ''} aria-label="Descendre">↓</button>
        <button class="adm-b" data-masque="${i}">${sec.hidden ? 'Afficher' : 'Masquer'}</button>${sec.classList.contains('bloc') ? `<button class="adm-b" data-modifie="${echappe(sec.dataset.bloc)}">Modifier</button>` : ''}</div>`).join('');
    ouvrePanneau('Sections de l\'accueil', `<p class="note">La vidéo d'accueil reste en haut. Montez, descendez ou masquez les autres blocs.</p><div id="adm-sec">${liste()}</div>`, [
      ['Remettre l\'ordre', async () => { reglages.ordre = null; reglages.masques = []; await sauve(); location.reload(); }],
      ['＋ Ajouter un bloc', async () => editeAjout()],
      ['Terminé', async () => fermePanneau(), 'plein']]);
    champ('#adm-sec').onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.modifie) { const sec = document.querySelector(`.bloc[data-bloc="${CSS.escape(b.dataset.modifie)}"]`); courant = sec; if (sec) sec.scrollIntoView({ block: 'start' }); editeBloc(b.dataset.modifie); return; }
      const t = sections(), home = document.getElementById('page-home');
      if (b.dataset.monte) { const i = +b.dataset.monte; home.insertBefore(t[i], t[i - 1]); }
      if (b.dataset.descend) { const i = +b.dataset.descend; home.insertBefore(t[i + 1], t[i]); }
      if (b.dataset.masque) { const sec = t[+b.dataset.masque]; sec.hidden = !sec.hidden; }
      reglages.ordre = sections().map(s => s.dataset.section);
      reglages.masques = sections().filter(s => s.hidden).map(s => s.dataset.section);
      await sauve(); champ('#adm-sec').innerHTML = liste();
    };
  }
  function editeImage(img) {
    const cle = img.dataset.edit;
    ouvrePanneau('Photo', `
      <img class="apercu" src="${img.currentSrc || img.src}" alt="">
      <label>Nouvelle photo<input type="file" id="adm-f" accept="image/*"></label>
      <p class="note">JPG, PNG ou WebP. Dans le vrai site, la photo sera redimensionnée et compressée automatiquement.</p>`, [
      ['Remettre l\'originale', async () => { await efface('media:' + cle); await appliqueImages(); fermePanneau(); }],
      ['Enregistrer', async () => {
        const f = lisFichier('#adm-f'); if (!f || tropGros(f, 'image')) return;
        await ecrit('media:' + cle, f); await appliqueImages(); fermePanneau();
      }, 'plein']]);
  }
  function editeLogo() {
    ouvrePanneau('Logo', `
      <label>Texte du logo<input type="text" id="adm-lt" value="${echappe(reglages.logoTexte || 'GASOLINA')}"></label>
      <label>Ou une image (PNG ou SVG, fond transparent)<input type="file" id="adm-lf" accept="image/png,image/svg+xml,image/webp"></label>`, [
      ['Remettre l\'original', async () => { reglages.logoTexte = null; await sauve(); await efface('media:logo'); await appliqueLogo(); fermePanneau(); }],
      ['Enregistrer', async () => {
        const f = lisFichier('#adm-lf');
        if (f) { if (tropGros(f, 'image')) return; await ecrit('media:logo', f); }
        reglages.logoTexte = champ('#adm-lt').value.trim() || null; await sauve(); await appliqueLogo(); fermePanneau();
      }, 'plein']]);
  }
  function editeVideo() {
    ouvrePanneau('Vidéo d\'accueil', `
      <label>Nouvelle vidéo (MP4)<input type="file" id="adm-vf" accept="video/mp4,video/quicktime,video/webm"></label>
      <p class="note">Sans son, en boucle. Conseillé : 10 à 20 secondes, moins de 20 Mo. Dans le vrai site, la vidéo sera compressée et déclinée en version téléphone et ordinateur.</p>`, [
      ['Remettre l\'originale', async () => { await efface('media:video'); location.reload(); }],
      ['Enregistrer', async () => {
        const f = lisFichier('#adm-vf'); if (!f || tropGros(f, 'video')) return;
        await ecrit('media:video', f); await appliqueVideo(); fermePanneau();
      }, 'plein']]);
  }
  function editeMusique() {
    const a = !!audio.src;
    ouvrePanneau('Musique', `
      <p class="note">Aucune musique par défaut. Si vous en ajoutez une, un bouton « ♪ Son » apparaît en bas à droite : la musique reste coupée tant que le visiteur ne le touche pas (les navigateurs interdisent le son automatique).</p>
      <label>Morceau (MP3)<input type="file" id="adm-mf" accept="audio/*"></label>
      <p class="note">${a ? 'Une musique est en place.' : 'Pas de musique pour l\'instant.'} Vérifiez d'avoir les droits du morceau.</p>`, [
      ['Retirer la musique', async () => { await efface('media:musique'); await appliqueMusique(); fermePanneau(); }],
      ['Enregistrer', async () => {
        const f = lisFichier('#adm-mf'); if (!f || tropGros(f, 'audio')) return;
        await ecrit('media:musique', f); await appliqueMusique(); fermePanneau();
      }, 'plein']]);
  }
  function editeTheme() {
    const st = getComputedStyle(document.documentElement);
    const val = k => (reglages.couleurs[k] || st.getPropertyValue('--' + k)).trim();
    ouvrePanneau('Thème de la soirée', `
      <label>Couleur principale<input type="color" id="adm-c-rouge" value="${val('rouge')}"></label>
      <label>Couleur d'accent<input type="color" id="adm-c-or" value="${val('or')}"></label>
      <label>Couleur du texte<input type="color" id="adm-c-creme" value="${val('creme')}"></label>
      <label>Fond de l'affiche (cristaux…)<input type="file" id="adm-cf" accept="image/*"></label>
      <p class="note">Le fond sert derrière la soirée, l'appel final et la transition entre les pages.</p>`, [
      ['Remettre le thème', async () => { reglages.couleurs = {}; await sauve(); await efface('media:cristal'); ['rouge', 'or', 'creme'].forEach(k => document.documentElement.style.removeProperty('--' + k)); await appliqueCristal(); fermePanneau(); }],
      ['Enregistrer', async () => {
        ['rouge', 'or', 'creme'].forEach(k => reglages.couleurs[k] = champ('#adm-c-' + k).value);
        const f = lisFichier('#adm-cf'); if (f) { if (tropGros(f, 'image')) return; await ecrit('media:cristal', f); }
        await sauve(); appliqueCouleurs(); await appliqueCristal(); fermePanneau();
      }, 'plein']]);
  }
  function editeSoiree() {
    const d = new Date(cible), loc = new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
    ouvrePanneau('Prochaine soirée', `
      <label>Lien des billets (Xceed)<input type="url" id="adm-x" value="${echappe(XCEED_EVENT)}"></label>
      <label>Début (compte à rebours)<input type="datetime-local" id="adm-d" value="${loc}"></label>
      <p class="note">Titre, date affichée, lieu, prix et line-up : cliquez-les directement sur la page.</p>`, [
      ['Enregistrer', async () => {
        const x = champ('#adm-x').value.trim();
        if (x && !/^https:\/\/(www\.)?xceed\.me\//.test(x)) { alert('Le lien doit commencer par https://xceed.me/'); return; }
        reglages.xceed = x || null; reglages.date = champ('#adm-d').value || null;
        appliqueSoiree(); fermePanneau(); await sauve();
      }, 'plein']]);
  }
  function editeDjs() {
    const actuels = reglages.djs || [...new Set([...document.querySelectorAll('#piste-dj span')].map(s => s.textContent))];
    ouvrePanneau('Line-up', `
      <label>Un DJ par ligne<textarea id="adm-dj" style="min-height:180px">${echappe(actuels.join('\n'))}</textarea></label>`, [
      ['Enregistrer', async () => {
        reglages.djs = champ('#adm-dj').value.split('\n').map(s => s.trim()).filter(Boolean);
        appliqueDjs(); fermePanneau(); await sauve();
      }, 'plein']]);
  }
  function editePrix(el) {
    const i = +el.dataset.edit.split(':')[1];
    ouvrePanneau('Prix', `<label>Prix en euros<input type="number" id="adm-p" min="0" step="0.5" value="${echappe(el.dataset.prix)}"></label>`, [
      ['Enregistrer', async () => { reglages.prix[i] = champ('#adm-p').value; appliquePrix(); fermePanneau(); await sauve(); }, 'plein']]);
  }

  /* ---------- clic en mode édition : on modifie au lieu de naviguer ---------- */
  document.addEventListener('click', e => {
    if (!document.body.classList.contains('adm-edition')) return;
    if (e.target.closest('.adm-aller,.adm-barre,.adm-panneau,.adm-modale,.adm-dl,.langues,.btn-menu,.menu-plein .fermer,.bl-panier,.bl-panier-btn,.cm-compte,.cm-tiroir,.cm-modale')) return;
    e.preventDefault(); e.stopPropagation();
    const el = e.target.closest('[data-edit]') || (e.target !== document.body && e.target !== document.documentElement ? e.target : null);
    if (el) ouvreElement(el, false);
  }, true);

  barre.addEventListener('click', async e => {
    const a = e.target.closest('[data-action]'); if (!a) return;
    const act = a.dataset.action;
    if (act !== 'quitter') courant = null;
    if (act === 'soiree') editeSoiree();
    if (act === 'theme') editeTheme();
    if (act === 'video') editeVideo();
    if (act === 'musique') editeMusique();
    if (act === 'sections') editeSections();
    if (act === 'sauvegarde') editeSauvegarde();
    if (act === 'ajout') editeAjout();
    if (act === 'demandes') editeDemandes();
    if (act === 'quitter') { fermePanneau(); document.body.classList.remove('adm-edition'); }
    if (act === 'reinit' && confirm('Annuler toutes les modifications de la démo sur cet appareil ?')) {
      const compte = localStorage.getItem(CLE_ADMIN); await toutEfface(); if (compte) localStorage.setItem(CLE_ADMIN, compte); location.reload();
    }
  });
  new ResizeObserver(() => document.documentElement.style.setProperty('--adm-h', barre.offsetHeight + 'px')).observe(barre);

  /* ---------- style et lien de n'importe quel élément ---------- */
  let courant = null;
  const POLICES = {
    unbounded: ['Unbounded (titres)', '"Unbounded"', 900], rye: ['Rye (western)', '"Rye"', 400],
    grotesk: ['Space Grotesk (texte)', '"Space Grotesk"', 500], anton: ['Anton', '"Anton"', 400],
    bebas: ['Bebas Neue', '"Bebas Neue"', 400], playfair: ['Playfair Display', '"Playfair Display"', 700],
    marker: ['Permanent Marker', '"Permanent Marker"', 400], pacifico: ['Pacifico', '"Pacifico"', 400],
    georgia: ['Georgia', 'Georgia,serif', 700], courier: ['Courier', '"Courier New",monospace', 700],
  };
  const COULEUR = /^#[0-9a-f]{6}$/i;
  const selecteur = el => el.dataset.edit ? '[data-edit="' + el.dataset.edit.replace(/["\\]/g, '\\$&') + '"]' : chemin(el);
  const selecteurSur = sel => { if (typeof sel !== 'string' || /[{}<>;]/.test(sel)) return false; try { document.querySelector(sel); return true; } catch (e) { return false; } };
  function regle(sel, st) {
    if (!selecteurSur(sel) || !st) return '';
    const d = [];
    const op = Number(st.opacite), ta = Number(st.taille);
    if (st.opacite != null && op >= 0 && op <= 100) d.push(`opacity:${op / 100}!important`);
    if (st.taille != null && ta >= 30 && ta <= 300 && ta !== 100) d.push(`zoom:${ta / 100}`);
    const po = POLICES[st.police];
    if (po) d.push(`font-family:${po[1]}!important;font-weight:${po[2]}!important;font-synthesis:none`);
    if (COULEUR.test(st.couleur || '')) d.push(`color:${st.couleur}!important;-webkit-text-fill-color:${st.couleur}!important` + (st.degrade ? ';background:none!important' : ''));
    if (COULEUR.test(st.fond || '')) d.push(`background:${st.fond}!important`);
    return d.length ? `${sel}{${d.join(';')}}` : '';
  }
  const feuille = document.head.appendChild(Object.assign(document.createElement('style'), { id: 'adm-styles' }));
  function appliqueStyles() { feuille.textContent = Object.entries(reglages.styles).map(([sel, st]) => regle(sel, st)).join('\n'); }
  const LIEN_OK = /^(https?:\/\/[^\s<>"]+|mailto:[^\s<>"]+|tel:[+0-9 ().-]+|#[\w-]*)$/i;
  function appliqueLiens() {
    for (const [sel, href] of Object.entries(reglages.liens)) {
      if (!selecteurSur(sel) || !LIEN_OK.test(href)) continue;
      document.querySelectorAll(sel).forEach(a => {
        if (a.tagName !== 'A') return;
        a.href = href;
        if (/^https?:/i.test(href) && new URL(href).origin !== location.origin) { a.target = '_blank'; a.rel = 'noopener'; }
      });
    }
  }
  // la traduction réécrit les liens Xceed : on remet ensuite ceux choisis par l'admin
  if (typeof traduit === 'function') { const t0 = traduit; traduit = function () { const r = t0.apply(this, arguments); appliqueLiens(); if (GB) { rendBlocs(); GB.majPanier(); } return r; }; }
  const enHex = c => { const m = String(c).match(/\d+(\.\d+)?/g); return m && m.length >= 3 ? '#' + m.slice(0, 3).map(n => (+n | 0).toString(16).padStart(2, '0')).join('') : '#ffffff'; };
  function sectionStyle(el) {
    const st = reglages.styles[selecteur(el)] || {}, cs = getComputedStyle(el), lien = el.closest('a');
    const opts = '<option value="">Par défaut</option>' + Object.entries(POLICES).map(([k, [nom, fam]]) => `<option value="${k}" ${st.police === k ? 'selected' : ''} style="font-family:${echappe(fam)}">${echappe(nom)}</option>`).join('');
    return `<div class="adm-style">
      <h5>Apparence de l'élément</h5>
      <label>Opacité<span class="ligne-reg"><input type="range" id="adm-op" min="0" max="100" step="5" value="${st.opacite ?? 100}"><span class="val" id="adm-op-v">${st.opacite ?? 100} %</span></span></label>
      <label>Taille<span class="ligne-reg"><input type="range" id="adm-ta" min="30" max="300" step="5" value="${st.taille ?? 100}"><span class="val" id="adm-ta-v">${st.taille ?? 100} %</span></span></label>
      <label>Typographie<select id="adm-po">${opts}</select></label>
      <label>Couleur du texte<span class="ligne-reg"><input type="color" id="adm-co" value="${st.couleur || enHex(cs.color)}"><button class="adm-b" data-raz="couleur">Par défaut</button></span></label>
      <label>Couleur de fond<span class="ligne-reg"><input type="color" id="adm-fo" value="${st.fond || '#7a1010'}"><button class="adm-b" data-raz="fond">Aucune</button></span></label>
      ${lien ? `<label>Lien (adresse ouverte au clic)<input type="url" id="adm-li" value="${echappe(lien.getAttribute('href') || '')}" placeholder="https://…"></label><p class="note" id="adm-li-err"></p>` : ''}
      <div class="ligne-reg">${el.parentElement && el.parentElement !== document.body ? '<button class="adm-b" id="adm-parent">↑ Bloc qui le contient</button>' : ''}<button class="adm-b" id="adm-raz-style">Apparence d'origine</button></div>
    </div>`;
  }
  let delai;
  const sauveBientot = () => { clearTimeout(delai); delai = setTimeout(() => sauve().catch(err => console.warn('Démo admin :', err)), 350); };
  function brancheStyle(el) {
    const sel = selecteur(el), st = () => (reglages.styles[sel] = reglages.styles[sel] || {});
    const maj = () => { appliqueStyles(); sauveBientot(); };
    champ('#adm-op').oninput = e => { st().opacite = +e.target.value; champ('#adm-op-v').textContent = e.target.value + ' %'; maj(); };
    champ('#adm-ta').oninput = e => { st().taille = +e.target.value; champ('#adm-ta-v').textContent = e.target.value + ' %'; maj(); };
    champ('#adm-po').onchange = e => { st().police = e.target.value || undefined; maj(); };
    champ('#adm-co').oninput = e => { const cs = getComputedStyle(el); st().couleur = e.target.value; st().degrade = /text/.test(cs.webkitBackgroundClip || cs.backgroundClip || ''); maj(); };
    champ('#adm-fo').oninput = e => { st().fond = e.target.value; maj(); };
    panneau.querySelectorAll('[data-raz]').forEach(b => b.onclick = e => { e.preventDefault(); delete st()[b.dataset.raz]; if (b.dataset.raz === 'couleur') delete st().degrade; maj(); });
    champ('#adm-raz-style').onclick = () => { delete reglages.styles[sel]; maj(); ouvreElement(el); };
    const p = champ('#adm-parent'); if (p) p.onclick = () => ouvreElement(el.parentElement, true);
    const li = champ('#adm-li');
    if (li) li.onchange = () => {
      const v = li.value.trim(), err = champ('#adm-li-err'), a = el.closest('a');
      if (!LIEN_OK.test(v)) { err.style.color = '#ffb3ab'; err.textContent = 'Adresse refusée : elle doit commencer par https://, mailto:, tel: ou #.'; return; }
      err.textContent = ''; reglages.liens[selecteur(a)] = v; appliqueLiens(); sauveBientot();
    };
  }
  const nomElement = el => ({ A: 'Lien', BUTTON: 'Bouton', IMG: 'Image', VIDEO: 'Vidéo', SECTION: 'Section', P: 'Paragraphe', H1: 'Titre', H2: 'Titre', H3: 'Titre', LI: 'Élément de liste', NAV: 'Menu', FOOTER: 'Pied de page', HEADER: 'En-tête' }[el.tagName] || 'Bloc');
  function ouvreElement(el, bloc) {
    if (selection) selection.classList.remove('adm-cible');
    selection = el; el.classList.add('adm-cible'); courant = el;
    const type = !bloc && el.dataset.edit ? el.dataset.edit.split(':')[0] : null;
    const f = type && ({ t: () => editeTexte(el.dataset.t), img: () => editeImage(el), logo: editeLogo, video: editeVideo,
       djs: editeDjs, cristal: editeTheme, prix: () => editePrix(el), libre: () => editeLibre(el), bloc: () => editeBloc(el.dataset.bloc) }[type]);
    if (f) f();
    else ouvrePanneau(nomElement(el), '<p class="note">Réglez l\'apparence de ce bloc. « ↑ Bloc qui le contient » remonte d\'un niveau pour agir sur un ensemble plus grand.</p>', [['Terminé', async () => fermePanneau(), 'plein']]);
  }

  /* ---------- sauvegarde : copie complète dans un fichier ---------- */
  const FORMAT = 'gasolina-sauvegarde';
  function en64(buf) {
    const o = new Uint8Array(buf); let t = '';
    for (let i = 0; i < o.length; i += 0x8000) t += String.fromCharCode.apply(null, o.subarray(i, i + 0x8000));
    return btoa(t);
  }
  function de64(t) {
    const b = atob(t), o = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i);
    return o.buffer;
  }
  async function telechargeCopie() {
    const brut = await Promise.all((await toutLit()).map(async ([k, v]) => [k, v instanceof Blob ? { __fichier: true, type: v.type, octets: await v.arrayBuffer() } : v]));
    const entrees = brut.map(([k, v]) => (v && v.__fichier) ? [k, { __fichier: true, type: v.type, b64: en64(v.octets) }] : [k, v]);
    const compte = JSON.parse(localStorage.getItem(CLE_ADMIN) || 'null');
    const donnees = { format: FORMAT, version: 1, date: new Date().toISOString(), admin: compte && compte.email, entrees };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(donnees)], { type: 'application/json' }));
    const h = new Date(), z = n => String(n).padStart(2, '0');
    a.download = `gasolina-sauvegarde-${h.getFullYear()}-${z(h.getMonth() + 1)}-${z(h.getDate())}-${z(h.getHours())}h${z(h.getMinutes())}.json`;
    a.className = 'adm-dl'; a.hidden = true; panneau.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    localStorage.setItem('gasolina-demo-derniere-copie', donnees.date);
    return entrees.length;
  }
  async function chargeCopie(fichier) {
    let d;
    try { d = JSON.parse(await fichier.text()); } catch (e) { throw new Error('ce fichier n\'est pas une sauvegarde Gasolina'); }
    if (!d || d.format !== FORMAT || d.version !== 1 || !Array.isArray(d.entrees)) throw new Error('ce fichier n\'est pas une sauvegarde Gasolina');
    const propres = d.entrees.filter(e => Array.isArray(e) && (e[0] === 'reglages' || ['formulaires', 'communaute', 'campagnes', 'guestlist', 'equipe', 'boite', 'assistant'].includes(e[0]) || /^media:[\w:#.-]+$/.test(e[0])));
    const regl = propres.find(e => e[0] === 'reglages');
    if (regl && (typeof regl[1] !== 'object' || regl[1] === null)) throw new Error('réglages illisibles');
    const prets = propres.map(([k, v]) => (v && v.__fichier) ? [k, { __fichier: true, type: String(v.type || ''), octets: de64(v.b64) }] : [k, v]);
    await toutEfface();
    for (const [k, v] of prets) await op('readwrite', st => st.put(v, k));
    location.reload();
  }
  async function editeSauvegarde() {
    const n = (await toutLit()).length, der = localStorage.getItem('gasolina-demo-derniere-copie');
    ouvrePanneau('Sauvegarde', `<p class="note">Chaque modification s'enregistre <b>toute seule</b> sur cet appareil : un « ✓ Enregistré » vert le confirme. Elle reste après la fermeture du navigateur.</p>
      <p class="note">Pour ne rien perdre (Safari peut effacer les données d'un site après plusieurs semaines sans visite, ou si on vide l'historique) et pour passer vos réglages sur un autre appareil, téléchargez une copie complète : textes, photos, vidéo et musique compris.</p>
      <p class="note">Éléments enregistrés : <b>${n}</b>${der ? ' · dernière copie : ' + new Date(der).toLocaleString('fr-BE') : ' · aucune copie téléchargée'}</p>
      <label>Recharger une copie<input type="file" id="adm-copie" accept=".json,application/json"></label>
      <p class="note">Recharger une copie remplace toutes les modifications actuelles de cet appareil.</p>`, [
      ['Recharger la copie', async () => {
        const f = lisFichier('#adm-copie'); if (!f) throw new Error('choisissez d\'abord le fichier de sauvegarde');
        await chargeCopie(f);
      }],
      ['Télécharger une copie', async () => { await telechargeCopie(); await editeSauvegarde(); }, 'plein']]);
  }

  /* ---------- connexion : la première devient admin ---------- */
  function ouvreConnexion() {
    const compte = JSON.parse(localStorage.getItem(CLE_ADMIN) || 'null');
    const premiere = !compte;
    modale.innerHTML = `<div class="adm-corps" style="padding:24px">
      <h4 style="font:800 18px var(--titre);text-transform:uppercase">${premiere ? 'Première connexion' : 'Connexion admin'}</h4>
      <p class="note">${premiere ? 'Ce compte deviendra l\'administrateur du site. Il faut le code secret transmis par l\'équipe.' : 'Connectez-vous avec l\'e-mail administrateur.'}</p>
      <label>E-mail<input type="email" id="adm-mail" autocomplete="username" value=""></label>
      ${premiere ? '<label>Code secret<input type="password" id="adm-code" autocomplete="off"></label><p class="note">Démo : le code est <b>gasolina-demo</b>. Rien n\'est envoyé, tout reste sur cet appareil.</p>' : '<p class="note">Démo : pas de mot de passe. Le vrai site enverra un lien de connexion par e-mail.</p>'}
      <p class="note" id="adm-err" style="color:#ffb3ab"></p>
      <div style="display:flex;gap:8px"><button class="adm-b" id="adm-annule" style="flex:1;min-height:44px">Annuler</button><button class="adm-b plein" id="adm-ok" style="flex:1;min-height:44px">${premiere ? 'Créer le compte admin' : 'Se connecter'}</button></div></div>`;
    modale.classList.add('ouvert'); fond.classList.add('ouvert');
    const ferme = () => { modale.classList.remove('ouvert'); fond.classList.remove('ouvert'); };
    modale.querySelector('#adm-annule').onclick = ferme; fond.onclick = ferme;
    modale.querySelector('#adm-ok').onclick = () => {
      const mail = modale.querySelector('#adm-mail').value.trim().toLowerCase();
      const err = modale.querySelector('#adm-err');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) { err.textContent = 'E-mail invalide.'; return; }
      if (premiere) {
        if (modale.querySelector('#adm-code').value !== CODE_DEMO) { err.textContent = 'Code secret incorrect.'; return; }
        localStorage.setItem(CLE_ADMIN, JSON.stringify({ email: mail, cree: new Date().toISOString() }));
      } else if (mail !== compte.email) { err.textContent = 'Cet e-mail n\'est pas administrateur.'; return; }
      sessionStorage.setItem('gasolina-admin-ok', premiere ? mail : compte.email); ferme(); entreEdition();
    };
    // curseur dans l'e-mail, sauf si la saisie a déjà commencé (sinon un remplissage rapide perdait le code)
    setTimeout(() => { const m = modale.querySelector('#adm-mail'); if (m && !modale.contains(document.activeElement)) m.focus(); }, 50);
  }
  function entreEdition() {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    marque();
    document.body.classList.add('adm-edition');
    majAller();
    if (typeof ouvreMenu === 'function') ouvreMenu(false);
  }
  const lien = document.getElementById('lien-admin');
  if (lien) lien.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); ouvreConnexion(); }, true);

  window.GasolinaDemo = { lit, ecrit, echappe, ouvrePanneau: (...a) => { courant = null; ouvrePanneau(...a); }, fermePanneau, panneau, estAdmin: () => document.body.classList.contains('adm-edition'), rendBlocs: () => rendBlocs(), blocs: () => reglages.blocs };
  document.body.appendChild(Object.assign(document.createElement('div'), { className: 'adm-enregistre', textContent: '✓ Enregistré', role: 'status' }));

  /* ---------- démarrage ---------- */
  marque(); majAller();
  appliqueTout().then(() => { marque(); if (location.hash === '#admin') { if (aller.classList.contains('visible')) entreEdition(); else ouvreConnexion(); } })
    .catch(err => console.warn('Démo admin : réglages non chargés', err));
  audio.addEventListener('pause', majSon); audio.addEventListener('play', majSon);
})();
