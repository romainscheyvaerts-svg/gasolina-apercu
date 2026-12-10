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
    t.oncomplete = () => ok(r && r.result); t.onerror = () => ko(t.error || new Error('stockage refusé')); t.onabort = () => ko(t.error || new Error('stockage annulé'));
  }));
  const lit = k => op('readonly', st => st.get(k)).then(v => (v && v.__fichier) ? new Blob([v.octets], { type: v.type }) : v);
  const ecrit = async (k, v) => {
    if (v instanceof Blob) v = { __fichier: true, type: v.type, octets: await v.arrayBuffer() };
    return op('readwrite', st => st.put(v, k));
  };
  const efface = k => op('readwrite', st => st.delete(k));
  const toutEfface = () => op('readwrite', st => st.clear());

  let reglages = { textes: {}, libres: {}, couleurs: {}, logoTexte: null, djs: null, prix: {}, xceed: null, date: null, ordre: null, masques: [] };
  const sauve = () => ecrit('reglages', reglages);
  const urls = {};
  const url = (cle, blob) => { if (urls[cle]) URL.revokeObjectURL(urls[cle]); return (urls[cle] = URL.createObjectURL(blob)); };

  /* ---------- styles de l'éditeur ---------- */
  const css = document.createElement('style');
  css.textContent = `
  .adm-barre{position:fixed;left:0;right:0;top:0;z-index:130;display:none;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 12px;background:#120606;border-bottom:2px solid var(--or);font:500 13px var(--texte);color:var(--creme)}
  body.adm-edition .adm-barre{display:flex}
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
  .logo img{height:34px;width:auto;display:block}`;
  document.head.appendChild(css);

  /* ---------- éléments de l'interface ---------- */
  const barre = document.createElement('div');
  barre.className = 'adm-barre';
  barre.innerHTML = `<b>Mode admin</b><span class="aide">Cliquez un élément pour le modifier</span>
    <button class="adm-b" data-action="soiree">Soirée</button>
    <button class="adm-b" data-action="theme">Thème</button>
    <button class="adm-b" data-action="video">Vidéo</button>
    <button class="adm-b" data-action="musique">Musique</button>
    <button class="adm-b" data-action="sections">Sections</button>
    <button class="adm-b danger" data-action="reinit">Tout annuler</button>
    <button class="adm-b plein" data-action="quitter">Quitter</button>`;
  const fond = document.createElement('div'); fond.className = 'adm-fond';
  const panneau = document.createElement('aside'); panneau.className = 'adm-panneau';
  const modale = document.createElement('div'); modale.className = 'adm-modale';
  const son = document.createElement('button'); son.className = 'son-site'; son.type = 'button';
  const audio = new Audio(); audio.loop = true; audio.preload = 'auto';
  document.body.append(barre, fond, panneau, modale, son);

  const echappe = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let selection = null;
  function ouvrePanneau(titre, corps, actions) {
    panneau.innerHTML = `<header><h4>${echappe(titre)}</h4><button class="adm-b" data-fermer>Fermer</button></header>
      <div class="adm-corps">${corps}</div><div class="adm-pied"></div>`;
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
    // tout autre texte « feuille » de la page devient modifiable
    document.querySelectorAll('main *, footer *, header .droite *').forEach(el => {
      if (el.dataset.edit || el.closest('[data-edit^="t:"],.defile,.rebours,script,style,svg,.adm-barre,.adm-panneau')) return;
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
    const t = sec.querySelector('h2,[data-t$=".title"],[data-t$=".kicker"]');
    return ({ defile: 'Défilé des DJs', bande: 'Bande « No hay perreo »' }[sec.dataset.section]) || (t ? t.textContent.trim() : sec.dataset.section);
  };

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
    marque(); appliqueTextes(); appliqueLibres(); appliqueCouleurs(); appliqueDjs(); appliquePrix(); appliqueSoiree(); appliqueSections();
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
        <button class="adm-b" data-masque="${i}">${sec.hidden ? 'Afficher' : 'Masquer'}</button></div>`).join('');
    ouvrePanneau('Sections de l\'accueil', `<p class="note">La vidéo d'accueil reste en haut. Montez, descendez ou masquez les autres blocs.</p><div id="adm-sec">${liste()}</div>`, [
      ['Remettre l\'ordre', async () => { reglages.ordre = null; reglages.masques = []; await sauve(); location.reload(); }],
      ['Terminé', async () => fermePanneau(), 'plein']]);
    champ('#adm-sec').onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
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
    if (e.target.closest('.adm-barre,.adm-panneau,.adm-modale,.langues,.btn-menu,.menu-plein .fermer')) return;
    const el = e.target.closest('[data-edit]');
    e.preventDefault(); e.stopPropagation();
    if (!el) return;
    if (selection) selection.classList.remove('adm-cible');
    selection = el; el.classList.add('adm-cible');
    const [type] = el.dataset.edit.split(':');
    ({ t: () => editeTexte(el.dataset.t), img: () => editeImage(el), logo: editeLogo, video: editeVideo,
       djs: editeDjs, cristal: editeTheme, prix: () => editePrix(el), libre: () => editeLibre(el) }[type] || (() => {}))();
  }, true);

  barre.addEventListener('click', async e => {
    const a = e.target.closest('[data-action]'); if (!a) return;
    const act = a.dataset.action;
    if (act === 'soiree') editeSoiree();
    if (act === 'theme') editeTheme();
    if (act === 'video') editeVideo();
    if (act === 'musique') editeMusique();
    if (act === 'sections') editeSections();
    if (act === 'quitter') { fermePanneau(); document.body.classList.remove('adm-edition'); }
    if (act === 'reinit' && confirm('Annuler toutes les modifications de la démo sur cet appareil ?')) {
      const compte = localStorage.getItem(CLE_ADMIN); await toutEfface(); if (compte) localStorage.setItem(CLE_ADMIN, compte); location.reload();
    }
  });
  new ResizeObserver(() => document.documentElement.style.setProperty('--adm-h', barre.offsetHeight + 'px')).observe(barre);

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
      ferme(); entreEdition();
    };
    setTimeout(() => modale.querySelector('#adm-mail').focus(), 50);
  }
  function entreEdition() {
    marque();
    document.body.classList.add('adm-edition');
    if (typeof ouvreMenu === 'function') ouvreMenu(false);
  }
  const lien = document.getElementById('lien-admin');
  if (lien) lien.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); ouvreConnexion(); }, true);

  /* ---------- démarrage ---------- */
  marque();
  appliqueTout().then(() => { marque(); if (location.hash === '#admin') ouvreConnexion(); })
    .catch(err => console.warn('Démo admin : réglages non chargés', err));
  audio.addEventListener('pause', majSon); audio.addEventListener('play', majSon);
})();
