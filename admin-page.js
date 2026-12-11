/* =====================================================================
   Tableau de bord de l'admin Gasolina (DÉMO, maquette).
   Lit et écrit les mêmes données que le site (IndexedDB « gasolina-demo » de ce navigateur).
   Sur le vrai site : Supabase (comptes Google, base partagée), Brevo pour les e-mails.
   ===================================================================== */
(() => {
  'use strict';
  const SITE = 'index.html';
  const XCEED_DEFAUT = 'https://xceed.me/en/brussels/event/gasolina-latino-boiler-club-last-of-the-year/253240/channel/running-mate-srl';
  const LIMITE_BREVO = 300;
  const app = document.getElementById('app');
  const e = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const date = d => d ? new Date(d).toLocaleString('fr-BE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  const id = () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const LIEN_OK = /^(https?:\/\/[^\s<>"]+|mailto:[^\s<>"]+|#[\w-]*)$/i;

  /* ---------- stockage partagé avec le site ---------- */
  const base = new Promise((ok, ko) => { const r = indexedDB.open('gasolina-demo', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  const op = (mode, f) => base.then(db => new Promise((ok, ko) => { const t = db.transaction('kv', mode), r = f(t.objectStore('kv')); t.oncomplete = () => ok(r && r.result); t.onerror = () => ko(t.error || new Error('stockage refusé')); }));
  const lit = k => op('readonly', st => st.get(k));
  const ecrit = (k, v) => op('readwrite', st => st.put(v, k));
  let R = {}, F = [], C = {}, CAMP = [], GL = { soirees: [] }, EQ = [], BOITE = [], ASS = {};
  async function charge() {
    R = (await lit('reglages')) || {};
    F = (await lit('formulaires')) || [];
    C = Object.assign({ membres: [], votes: {}, propositions: {}, posts: [], demandes: [], messages: [], bloques: [], signalements: [] }, (await lit('communaute')) || {});
    CAMP = (await lit('campagnes')) || [];
    GL = (await lit('guestlist')) || { soirees: [] };
    EQ = (await lit('equipe')) || [];
    BOITE = (await lit('boite')) || [];
    ASS = Object.assign({ dates: true, reponses: true, propositions: [], derniere: null, connecte: null }, (await lit('assistant')) || {});
    if (synchroBoite()) await ecrit('boite', BOITE);
  }

  /* ---------- accès ---------- */
  const compte = (() => { try { return JSON.parse(localStorage.getItem('gasolina-demo-admin') || 'null'); } catch (x) { return null; } })();
  let role = null, qui = null;
  function roleDe(mail) {
    if (compte && mail === compte.email) return 'admin';
    const m = EQ.find(x => x.email === mail); return m && ['admin', 'editeur', 'porte'].includes(m.role) ? m.role : null;
  }
  const PEUT = { admin: () => true, editeur: s => s !== 'equipe', porte: s => s === 'guestlist' };   // l'éditeur valide aussi les propositions de l'assistant

  /* ---------- données dérivées ---------- */
  const blocs = t => (R.blocs || []).filter(b => b.type === t);
  function prochaine() {
    const ag = blocs('agenda')[0], d = ag && ag.d.dates && ag.d.dates[0];
    const nom = d ? (d.nom && d.nom.en) || 'Gasolina' : 'Latino Boiler Club · Last of the year';
    return { nom, quand: d ? d.date : 'Sat 12 Dec 2026 · 23:00 – 06:00', lieu: d ? d.lieu : 'C12 · Rue du Marché aux Herbes 116, 1000 Brussels', lien: (d && LIEN_OK.test(d.lien || '') ? d.lien : null) || R.xceed || XCEED_DEFAUT, date: R.date || '2026-12-12T23:00:00+01:00' };
  }
  const membres = () => C.membres.filter(m => !m.supprime);
  function abonnes() {
    const out = new Map();
    for (const m of membres()) if (m.mails && m.mails.oui && !m.bloque) out.set(m.email, { email: m.email, prenom: m.prenom, langue: m.langue || 'en', origine: 'Compte Google', acheteur: !!m.acheteur, mid: m.id });
    for (const f of F) if (f.type === 'newsletter' && f.donnees && f.donnees.accord && !f.desinscrit) {
      const mail = String(f.donnees.email || '').toLowerCase();
      if (mail && !out.has(mail) && !membres().some(m => m.email === mail && m.mails && m.mails.oui === false)) out.set(mail, { email: mail, prenom: '', langue: 'en', origine: 'Newsletter', acheteur: false });
    }
    return [...out.values()];
  }
  function questionsVote() {
    const out = [];
    for (const b of blocs('vote')) for (const q of (b.d.questions || [])) {
      const cle = b.id + ':' + q._id, v = C.votes[cle] || {};
      const opts = [...new Set(String(q.options || '').split(',').map(s => s.trim()).filter(Boolean).concat((C.propositions[cle] || []).map(p => p.texte)))];
      const valides = Object.entries(v).filter(([mid]) => { const m = C.membres.find(x => x.id === mid); return m && !m.bloque && !m.supprime; });
      out.push({ cle, q: (q.q && q.q.en) || '', resultats: opts.map(o => ({ o, n: valides.filter(([, c]) => c === o).length })).sort((a, b) => b.n - a.n), total: valides.length });
    }
    return out;
  }
  function audience(aud) {
    const a = abonnes();
    if (aud === 'acheteurs') return a.filter(x => x.acheteur);
    if (aud === 'sans') return a.filter(x => !x.acheteur);
    if (aud && aud.startsWith('vote|')) { const [, cle, o] = aud.split('|'); const v = C.votes[cle] || {}; return a.filter(x => x.mid && v[x.mid] === o); }
    return a;
  }
  const commandes = () => F.filter(f => f.type === 'commande');
  const nouvellesDemandes = () => F.filter(f => (f.type === 'reservation' || f.type === 'contact') && !f.statut && !f.repondu).length;
  const signalementsOuverts = () => C.signalements.filter(s => !s.traite).length;

  /* ---------- boîte de réception triée ----------
     DÉMO : tri simulé par mots-clés, dans le navigateur.
     VRAI SITE : chaque e-mail reçu est lu par Claude Opus 5.5 côté serveur (voir docs/tri-mails.md),
     qui renvoie catégorie, résumé, raison, action et montant cité. Claude ne répond jamais seul. */
  const CATS = {
    opportunite: { nom: 'Opportunité', icone: '⭐', classe: 'or', rang: 0, action: 'Répondre vite : demander le budget, la date, le nombre de personnes et qui décide.' },
    important: { nom: 'Important', icone: '❗', classe: 'rouge', rang: 1, action: 'Traiter aujourd\'hui et garder une trace écrite de la réponse.' },
    collaboration: { nom: 'Collaboration', icone: '🤝', classe: 'vert', rang: 2, action: 'Regarder le profil (Instagram, références), puis proposer un appel.' },
    autre: { nom: 'À lire', icone: '📥', classe: '', rang: 3, action: 'À lire quand il y a le temps.' },
    pub: { nom: 'Pub / prospection', icone: '🗑️', classe: '', rang: 4, action: 'Rien à faire.' } };
  const MOTS = {
    pub: /unsubscribe|se désabonner|\bseo\b|backlinks?|crypto|bitcoin|promo code|webinar|marketing agency|agence marketing|growth hacking/gi,
    important: /urgent|plainte|complaint|rembours\w*|refund|police|sécurité|security|harc[eè]lement|harass\w*|avocat|lawyer|mise en demeure|impayée?|unpaid|sabam|assurance|insurance|annul\w*|cancel\w*|bless[ée]e?s?|injur\w*/gi,
    opportunite: /sponsor\w*|budget|devis|quote|cachet|\bfee\b|privatis\w*|private event|soirée privée|corporate|entreprise|team.?building|festival|marque|brand|tourn[ée]e|contrat|contract|investi\w*|franchise|rémunér\w*|\bpaid\b|tarif|\d[\d .,]*\s?(?:€|eur\b|euros?)/gi,
    collaboration: /collab\w*|partenariat|partnership|partner|\bdj\b|artiste|artist|line.?up|venue|\blieu\b|\bsalle\b|\bhost\b|co-?organi\w*|influenc\w*|photograph\w*|vidéaste|videograph\w*|content creator|résidence|residency/gi };
  function trieDemo(m) {
    const t = (m.objet || '') + '\n' + (m.texte || '');
    let cat = 'autre', trouves = [];
    for (const c of ['pub', 'important', 'opportunite', 'collaboration']) {
      const r = t.match(MOTS[c]);
      if (r) { cat = c; trouves = [...new Set(r.map(x => x.toLowerCase().trim()))].slice(0, 4); break; }
    }
    const montant = (t.match(/\d[\d .,]*\d\s?(?:€|eur\b|euros?)|\d\s?(?:€|eur\b|euros?)/i) || [''])[0];
    const net = String(m.texte || '').replace(/\s+/g, ' ').trim();
    return { categorie: cat, resume: net.slice(0, 180) + (net.length > 180 ? '…' : ''), pourquoi: trouves.length ? 'Mots repérés : ' + trouves.join(', ') : 'Aucun signal particulier.', action: CATS[cat].action, montant, par: 'démo (mots-clés)' };
  }
  function synchroBoite() {                       // les messages du formulaire de contact du site arrivent aussi ici
    let change = false;
    for (const f of F) if (f.type === 'contact' && !BOITE.some(m => m.ref === f.date)) {
      const d = f.donnees || {};
      const m = { id: id(), ref: f.date, source: 'Formulaire du site', de: String(d.email || '').toLowerCase(), nom: d.nom || '', objet: 'Message du site (booking / presse)', texte: String(d.message || ''), recu: f.date, statut: 'nouveau' };
      m.tri = trieDemo(m); BOITE.push(m); change = true;
    }
    return change;
  }
  const aMettreEnAvant = m => m.statut !== 'traite' && ['opportunite', 'important', 'collaboration'].includes(m.tri.categorie);
  let filtreBoite = 'avant';
  function boite() {
    const ouverts = c => BOITE.filter(m => m.statut !== 'traite' && m.tri.categorie === c).length;
    const FILTRES = [['avant', 'À mettre en avant', BOITE.filter(aMettreEnAvant).length]]
      .concat(Object.entries(CATS).map(([k, c]) => [k, c.icone + ' ' + c.nom, ouverts(k)]))
      .concat([['traite', 'Traités', BOITE.filter(m => m.statut === 'traite').length], ['tout', 'Tout', BOITE.length]]);
    const liste = BOITE.filter(m => filtreBoite === 'tout' || (filtreBoite === 'traite' ? m.statut === 'traite' : filtreBoite === 'avant' ? aMettreEnAvant(m) : m.statut !== 'traite' && m.tri.categorie === filtreBoite))
      .sort((a, b) => CATS[a.tri.categorie].rang - CATS[b.tri.categorie].rang || new Date(b.recu) - new Date(a.recu));
    return `${DEMO}<h1>Boîte de réception</h1><p class="intro">Les e-mails reçus sur fiesta@gasolina.brussels et les messages du site, triés : opportunités pour gagner de l'argent ou grandir, e-mails importants, collaborations. Les plus utiles passent en tête.</p>
      <div class="alerte" style="margin-bottom:16px">Démo : le tri est simulé par des mots-clés. Sur le vrai site, Claude Opus 5.5 lit chaque e-mail, le résume et explique pourquoi il le met en avant. Il ne répond jamais seul : la réponse reste la tienne.</div>
      <div class="actions" style="margin-bottom:14px">${FILTRES.map(([k, n, c]) => `<button class="btn petit${filtreBoite === k ? ' plein' : ''}" data-filtre-boite="${k}">${e(n)}${c ? ' · ' + c : ''}</button>`).join('')}</div>
      ${liste.length ? `<div class="courriers">${liste.map(carteMail).join('')}</div>` : '<p class="vide">Rien ici pour l\'instant.</p>'}
      <h2>Essayer avec un e-mail reçu</h2><div class="carte"><p class="note">Colle un e-mail (ou invente-en un) pour voir où il est rangé. Sur le vrai site, cette étape est automatique.</p>
        <div class="deux"><label>De (e-mail)<input type="email" data-bm-de maxlength="120"></label><label>Objet<input type="text" data-bm-objet maxlength="160"></label></div>
        <label>Texte de l'e-mail<textarea data-bm-texte maxlength="5000"></textarea></label><button class="btn plein" data-bm-ajoute style="align-self:flex-start">Trier cet e-mail</button><p class="note" data-bm-retour></p></div>`;
  }
  function carteMail(m) {
    const c = CATS[m.tri.categorie], mailOk = /^[^@\s<>"?&]+@[^@\s<>"?&]+\.[^@\s<>"?&]+$/.test(m.de || '');
    return `<article class="courrier${m.tri.categorie === 'opportunite' && m.statut !== 'traite' ? ' vedette' : ''}${m.statut === 'traite' ? ' fait' : ''}" data-mail="${e(m.id)}">
      <div class="actions" style="justify-content:space-between;align-items:center"><span class="badge ${c.classe}">${c.icone} ${e(c.nom)}</span><span class="note">${e(date(m.recu))} · ${e(m.source)}</span></div>
      <h3>${e(m.objet || '(sans objet)')}</h3><div class="note">De : ${m.nom ? e(m.nom) + ' · ' : ''}${e(m.de)}</div>
      <p>${e(m.tri.resume)}</p>${m.tri.montant ? `<div><span class="badge or">Montant cité : ${e(m.tri.montant)}</span></div>` : ''}
      <div class="note"><b>Pourquoi :</b> ${e(m.tri.pourquoi)}</div><div class="note"><b>À faire :</b> ${e(m.tri.action)}</div>
      <details><summary class="note">Voir l'e-mail complet</summary><div class="texte-mail">${e(m.texte).replace(/\n/g, '<br>')}</div></details>
      <div class="actions" style="align-items:center">${mailOk ? `<a class="btn petit plein" href="mailto:${e(m.de)}?subject=${encodeURIComponent('Re: ' + (m.objet || ''))}">Répondre</a>` : ''}
        ${m.statut === 'traite' ? `<button class="btn petit" data-rouvre="${e(m.id)}">Remettre à traiter</button>` : `<button class="btn petit" data-traite-mail="${e(m.id)}">Marquer traité</button>`}
        <select class="corrige" data-corrige="${e(m.id)}" aria-label="Corriger la catégorie">${Object.entries(CATS).map(([k, x]) => `<option value="${k}" ${k === m.tri.categorie ? 'selected' : ''}>${k === m.tri.categorie ? 'Catégorie : ' : 'Corriger → '}${e(x.nom)}</option>`).join('')}</select></div></article>`;
  }

  /* ---------- assistant Claude ----------
     DÉMO : des règles simples remplacent Claude (c'est écrit sur la page).
     VRAI SITE (docs/assistant-claude.md) : tâches planifiées sur le serveur, Claude Opus 5.5 propose, l'admin valide. */
  const MOIS = { jan: 0, janv: 0, ene: 0, feb: 1, fev: 1, 'fév': 1, mar: 2, apr: 3, avr: 3, abr: 3, may: 4, mai: 4, jun: 5, juin: 5, jul: 6, juil: 6, aug: 7, aou: 7, 'aoû': 7, ago: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11, 'déc': 11, dic: 11 };
  function dateAgenda(t) {                         // « Sat 12 Dec 2026 · 23:00 » -> Date (heure de Bruxelles, 23:00 par défaut)
    const m = String(t || '').toLowerCase().match(/(\d{1,2})\s+([a-zéû]{3,5})\.?\s+(\d{4})(?:\D+(\d{1,2})[:h](\d{2}))?/);
    if (!m || MOIS[m[2]] === undefined) return null;
    const hh = m[4] ? +m[4] : 23, mm = m[5] ? +m[5] : 0, mo = MOIS[m[2]] + 1;
    const d = new Date(`${m[3]}-${String(mo).padStart(2, '0')}-${String(+m[1]).padStart(2, '0')}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00+01:00`);
    return isNaN(d) ? null : d;
  }
  const SENSIBLE = new RegExp(MOTS.important.source, 'i');
  const TEXTES = {
    en: { bonjour: n => `Hi ${n || 'there'},`, merci: 'Thanks for your message.', resa: (t, p, d) => `Thanks for your ${t} request${p ? ' for ' + p + ' people' : ''}${d ? ' on ' + d : ''}.`,
      types: { table: 'table', birthday: 'birthday', guestlist: 'guestlist' }, age: 'Entry is 18+ with a valid ID.', fin: 'See you on the dancefloor,\nGasolina', soiree: (n, q, l) => `Our next night: ${n} · ${q} · ${l}.` },
    es: { bonjour: n => `¡Hola ${n || ''}!`.replace(' !', '!'), merci: 'Gracias por tu mensaje.', resa: (t, p, d) => `Gracias por tu solicitud de ${t}${p ? ' para ' + p + ' personas' : ''}${d ? ' el ' + d : ''}.`,
      types: { table: 'mesa', birthday: 'cumpleaños', guestlist: 'guestlist' }, age: 'Entrada +18 con documento de identidad.', fin: 'Nos vemos en la pista,\nGasolina', soiree: (n, q, l) => `Nuestra próxima fiesta: ${n} · ${q} · ${l}.` } };
  function brouillonReponse(f) {
    const d = f.donnees || {}, L = TEXTES[f.langue === 'es' ? 'es' : 'en'], p = prochaine();
    const lignes = [L.bonjour(d.nom), ''];
    if (f.type === 'reservation') {
      lignes.push(L.resa(L.types[d.type] || d.type || '', d.personnes, d.date), '');
      if (d.type === 'table') lignes.push('[À COMPLÉTER : prix et disponibilité de la table]');
      else if (d.type === 'birthday') lignes.push('[À COMPLÉTER : ce que Gasolina offre pour un anniversaire]');
      else lignes.push('[À COMPLÉTER : réponse pour la guestlist]');
      lignes.push(L.age, L.soiree(p.nom, p.quand, p.lieu));
    } else {
      lignes.push(L.merci, '', '[À COMPLÉTER : réponse]');
    }
    lignes.push('', L.fin);
    return lignes.join('\n');
  }
  async function lanceAssistant() {
    const avant = ASS.propositions.length, deja = cle => ASS.propositions.some(x => x.cle === cle), maintenant = Date.now();
    if (ASS.dates) {
      const cible = new Date(R.date || '2026-12-12T23:00:00+01:00');
      const dates = blocs('agenda').flatMap(b => (b.d.dates || []).map(x => ({ bloc: b.id, x, d: dateAgenda(x.date) }))).filter(o => o.d);
      if (maintenant > cible.getTime() + 7 * 36e5) {                 // la soirée annoncée est finie (fin vers 06:00)
        const suivante = dates.filter(o => o.d.getTime() > maintenant).sort((a, b) => a.d - b.d)[0];
        if (suivante) {
          const cle = 'date:' + suivante.d.toISOString();
          if (!deja(cle)) ASS.propositions.push({ id: id(), cle, type: 'date', statut: 'attente', cree: new Date().toISOString(), titre: 'Passer le compte à rebours à la soirée suivante',
            avant: date(cible), apres: date(suivante.d) + ' · ' + ((suivante.x.nom && suivante.x.nom.en) || ''), valeur: suivante.d.toISOString(), source: 'Bloc « Prochaines dates » du site' });
        } else {
          const cle = 'alerte:' + cible.toISOString();
          if (!deja(cle)) ASS.propositions.push({ id: id(), cle, type: 'alerte', statut: 'attente', cree: new Date().toISOString(), titre: 'La soirée annoncée est passée',
            texte: `La soirée du ${date(cible)} est finie et aucune date suivante n'est connue. Ajoute la prochaine date dans l'éditeur (bloc « Prochaines dates »). Le site affiche « Prochaine date bientôt annoncée » en attendant.`, source: 'Date du compte à rebours' });
        }
      }
      const passees = dates.filter(o => o.d.getTime() + 7 * 36e5 < maintenant);
      if (passees.length) {
        const cle = 'agenda:' + passees.map(o => o.x._id || o.x.date).sort().join(',');
        if (!deja(cle)) ASS.propositions.push({ id: id(), cle, type: 'agenda', statut: 'attente', cree: new Date().toISOString(), titre: 'Retirer de l\'agenda les dates passées',
          avant: passees.map(o => o.x.date).join(' · '), apres: 'retirées de « Prochaines dates »', valeur: passees.map(o => ({ bloc: o.bloc, id: o.x._id, date: o.x.date })), source: 'Bloc « Prochaines dates » du site' });
      }
    }
    if (ASS.reponses) {
      F.forEach(f => {
        if ((f.type !== 'reservation' && f.type !== 'contact') || f.statut || f.repondu) return;
        const d = f.donnees || {}, cle = 'rep:' + f.date;
        if (deja(cle) || !/^[^@\s<>"?&]+@[^@\s<>"?&]+\.[^@\s<>"?&]+$/.test(d.email || '')) return;
        if (SENSIBLE.test((d.message || '') + ' ' + (d.type || ''))) {
          ASS.propositions.push({ id: id(), cle, type: 'alerte', statut: 'attente', cree: new Date().toISOString(), titre: 'Demande sensible : à traiter en personne', texte: `${d.nom || '?'} (${d.email}) : « ${String(d.message || '').slice(0, 200)} ». Pas de brouillon automatique pour ce genre de demande.`, source: 'Demande du site' });
          return;
        }
        ASS.propositions.push({ id: id(), cle, type: 'reponse', statut: 'attente', cree: new Date().toISOString(), titre: 'Réponse à ' + (d.nom || d.email),
          a: d.email, objet: f.type === 'reservation' ? 'Gasolina · ' + ({ table: 'Table', birthday: 'Birthday', guestlist: 'Guestlist' }[d.type] || 'Request') : 'Gasolina', texte: brouillonReponse(f), ref: f.date, langue: f.langue === 'es' ? 'es' : 'en', source: 'Demande du site du ' + date(f.date) });
      });
    }
    ASS.derniere = new Date().toISOString();
    await ecrit('assistant', ASS);
    return ASS.propositions.length - avant;
  }
  const enAttente = () => ASS.propositions.filter(x => x.statut === 'attente');
  let retourAssistant = '';
  function assistant() {
    const att = enAttente(), hist = ASS.propositions.filter(x => x.statut !== 'attente').slice(-8).reverse();
    return `${DEMO}<h1>Assistant Claude</h1><p class="intro">Claude garde les dates du site à jour et prépare les réponses aux demandes de contact. Il propose, tu valides : rien n'est publié et aucun e-mail ne part sans ton clic.</p>
      <div class="grille2"><div class="carte"><span class="note">COMPTE CLAUDE DU PROPRIÉTAIRE</span>
        <div>${ASS.connecte ? `<span class="badge vert">Connecté (simulation) depuis le ${e(date(ASS.connecte))}</span>` : '<span class="badge">Non connecté</span>'}</div>
        <p class="note">Sur le vrai site, le propriétaire colle ici la clé d'API de SON compte Claude Console (console Anthropic, pas l'abonnement claude.ai). Elle part au serveur, qui la garde chiffrée et ne la réaffiche jamais ; il peut la remplacer ou la déconnecter lui-même. Coût du mois et plafond affichés ici [À CONFIRMER].</p>
        <p class="note"><b>Démo : ne colle aucune vraie clé.</b> Le bouton simule seulement la connexion.</p>
        <div class="actions">${ASS.connecte ? '<button class="btn petit danger" data-deconnecte>Déconnecter</button>' : '<button class="btn petit plein" data-connecte-claude>Simuler la connexion</button>'}</div>
        <p class="note">Dernière exécution : ${ASS.derniere ? e(date(ASS.derniere)) : 'jamais'}</p></div>
      <div class="carte"><span class="note">TÂCHES</span>
        <label class="porte" style="text-transform:none;letter-spacing:0;color:var(--creme);font-size:15px"><input type="checkbox" data-ass="dates" ${ASS.dates ? 'checked' : ''}> Garder les dates à jour</label>
        <label class="porte" style="text-transform:none;letter-spacing:0;color:var(--creme);font-size:15px"><input type="checkbox" data-ass="reponses" ${ASS.reponses ? 'checked' : ''}> Préparer les réponses aux demandes</label>
        <button class="btn plein" data-lance style="align-self:flex-start">▶ Lancer l'assistant maintenant</button><p class="note" data-ass-retour>${e(retourAssistant)}</p>
        <p class="note">Démo : des règles simples remplacent Claude (date passée → date suivante de l'agenda ; brouillon d'après un modèle). Sur le vrai site, l'assistant passe chaque nuit et à chaque nouvelle demande.</p></div></div>
      <h2>À valider (${att.length})</h2>${att.length ? `<div class="courriers">${att.map(carteProp).join('')}</div>` : '<p class="vide">Aucune proposition en attente.</p>'}
      ${hist.length ? `<h2>Historique</h2><div class="tableau"><table class="repli"><tbody>${hist.map(x => `<tr><td>${e(date(x.fait || x.cree))}</td><td>${e(x.titre)}</td><td><span class="badge ${x.statut === 'validee' ? 'vert' : ''}">${x.statut === 'validee' ? 'validée' : 'refusée'}</span>${x.statut === 'validee' && x.type === 'reponse' ? ` <a class="btn petit" data-mailto href="${e(mailtoProp(x))}">✉ Ouvrir dans ma messagerie</a>` : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
  }
  const mailtoProp = x => `mailto:${x.a}?subject=${encodeURIComponent(x.objet)}&body=${encodeURIComponent(x.texte)}`;
  function carteProp(x) {
    const ETI = { date: '📅 Date', agenda: '📅 Agenda', reponse: '✉ Réponse', alerte: '⚠ À savoir' };
    return `<article class="courrier${x.type === 'alerte' ? '' : ' vedette'}" data-prop-id="${e(x.id)}"><div class="actions" style="justify-content:space-between;align-items:center"><span class="badge ${x.type === 'alerte' ? 'rouge' : 'or'}">${ETI[x.type]}</span><span class="note">${e(x.source)}</span></div>
      <h3>${e(x.titre)}</h3>
      ${x.type === 'date' || x.type === 'agenda' ? `<div class="deux"><div><span class="note">AVANT</span><div>${e(x.avant)}</div></div><div><span class="note">APRÈS</span><div><b>${e(x.apres)}</b></div></div></div>` : ''}
      ${x.type === 'alerte' ? `<p>${e(x.texte)}</p>` : ''}
      ${x.type === 'reponse' ? `<div class="note">À : ${e(x.a)} · Objet : ${e(x.objet)} · ${x.langue === 'es' ? 'espagnol' : 'anglais'}</div><textarea data-prop-texte="${e(x.id)}" rows="9">${e(x.texte)}</textarea>` : ''}
      <div class="actions">${x.type === 'alerte' ? `<button class="btn petit" data-prop-ok="${e(x.id)}">C'est noté</button>` : `<button class="btn petit plein" data-prop-ok="${e(x.id)}">${x.type === 'reponse' ? 'Valider la réponse' : 'Valider'}</button><button class="btn petit" data-prop-non="${e(x.id)}">Refuser</button>`}</div>
      <p class="note" data-prop-err="${e(x.id)}"></p></article>`;
  }
  async function valideProp(x) {
    if (x.type === 'reponse') {
      const ta = document.querySelector(`[data-prop-texte="${CSS.escape(x.id)}"]`); if (ta) x.texte = ta.value.slice(0, 5000);
      if (/\[À COMPLÉTER/i.test(x.texte)) return 'Complète d\'abord les passages [À COMPLÉTER] : Claude ne devine jamais un prix ni une disponibilité.';
      const f = F.find(y => y.date === x.ref); if (f) { f.repondu = new Date().toISOString(); await ecrit('formulaires', F); }
    }
    if (x.type === 'date') {
      const reg = (await lit('reglages')) || {}; reg.date = x.valeur; await ecrit('reglages', reg); R = reg;
    }
    if (x.type === 'agenda') {
      const reg = (await lit('reglages')) || {};
      for (const v of x.valeur) { const b = (reg.blocs || []).find(y => y.id === v.bloc); if (b && b.d.dates) b.d.dates = b.d.dates.filter(d => (v.id ? d._id !== v.id : d.date !== v.date)); }
      await ecrit('reglages', reg); R = reg;
    }
    x.statut = 'validee'; x.fait = new Date().toISOString();
    await ecrit('assistant', ASS); return '';
  }

  /* ---------- rendu ---------- */
  const SECTIONS = [
    ['apercu', 'Vue d\'ensemble'], ['boite', 'Boîte de réception'], ['assistant', 'Assistant Claude'], ['emails', 'E-mails'], ['audience', 'Membres & abonnés'], ['demandes', 'Demandes'], ['boutique', 'Boutique'],
    ['guestlist', 'Guestlist'], ['votes', 'Votes'], ['communaute', 'Modération'], ['equipe', 'Équipe'], ['outils', 'Outils & légal']];
  let section = (location.hash || '#apercu').slice(1);
  let brouillon = null;                         // campagne en cours d'écriture

  function coquille(contenu) {
    const pastille = { boite: BOITE.filter(aMettreEnAvant).length, assistant: enAttente().length, demandes: nouvellesDemandes(), communaute: signalementsOuverts(), boutique: commandes().filter(c => !c.statut || c.statut === 'a-preparer').length };
    app.innerHTML = `<div class="appli"><nav class="cote" aria-label="Sections">
      <div class="logo">GASOLINA</div><div class="sous-logo">Tableau de bord</div>
      ${SECTIONS.filter(([k]) => PEUT[role](k)).map(([k, n]) => `<a class="nav${k === section ? ' actif' : ''}" href="#${k}">${e(n)}${pastille[k] ? `<span class="n">${pastille[k]}</span>` : ''}</a>`).join('')}
      <div class="bas"><a href="${SITE}#admin">← Éditer le site</a><a href="${SITE}">Voir le site</a><a href="#" data-sortir>Se déconnecter (${e(qui)})</a></div></nav>
      <main>${contenu}</main></div>`;
  }
  function affiche() {
    if (!role || !PEUT[role]) return ecranAcces();   // pas (ou plus) connecté : écran de connexion, jamais de plantage
    if (!PEUT[role](section)) section = SECTIONS.find(([k]) => PEUT[role](k))[0];
    const f = { apercu, boite, assistant, emails, audiencePage, demandes, boutique, guestlist, votes, communaute, equipe, outils }[section === 'audience' ? 'audiencePage' : section];
    coquille(f ? f() : '');
    document.title = 'Gasolina · ' + (SECTIONS.find(([k]) => k === section) || ['', ''])[1];
  }
  window.addEventListener('hashchange', () => { section = location.hash.slice(1) || 'apercu'; affiche(); window.scrollTo(0, 0); });

  const DEMO = '<span class="demo">Démo · données de ce navigateur</span>';

  function apercu() {
    const p = prochaine(), a = abonnes(), j = Math.ceil((new Date(p.date) - Date.now()) / 864e5);
    const prio = BOITE.filter(aMettreEnAvant).sort((a, b) => CATS[a.tri.categorie].rang - CATS[b.tri.categorie].rang || new Date(b.recu) - new Date(a.recu));
    const top = questionsVote().map(q => q.resultats[0] && q.resultats[0].n ? `${e(q.q)} <b>${e(q.resultats[0].o)}</b>` : '').filter(Boolean);
    return `${DEMO}<h1>Vue d'ensemble</h1><p class="intro">Tout ce qu'il faut pour gérer Gasolina : la prochaine soirée, la communauté, les demandes et la boutique.</p>
      <div class="carte"><span class="note">PROCHAINE SOIRÉE${j >= 0 ? ' · dans ' + j + ' jour' + (j > 1 ? 's' : '') : ''}</span><h2 style="margin:0">${e(p.nom)}</h2><div>${e(p.quand)} · ${e(p.lieu)}</div>
        <div class="actions"><a class="btn plein" href="#emails" data-annonce>✉ Annoncer la soirée à ${a.length} abonné${a.length > 1 ? 's' : ''}</a><a class="btn" href="${e(p.lien)}" target="_blank" rel="noopener">Billetterie Xceed ↗</a><a class="btn" href="#guestlist">Guestlist</a></div></div>
      ${prio.length ? `<h2>À mettre en avant</h2><div class="carte">${prio.slice(0, 3).map(m => `<div><span class="badge ${CATS[m.tri.categorie].classe}">${CATS[m.tri.categorie].icone} ${e(CATS[m.tri.categorie].nom)}</span> ${e(m.objet || '(sans objet)')} <span class="note">· ${e(m.de)}</span></div>`).join('')}<a class="btn petit" href="#boite" style="align-self:flex-start">Ouvrir la boîte de réception (${prio.length})</a></div>` : ''}
      <h2>En chiffres</h2><div class="chiffres">
        <div class="chiffre"><b>${membres().length}</b><small>Membres (Google)</small></div>
        <div class="chiffre"><b>${membres().filter(m => m.acheteur).length}</b><small>Acheteurs reconnus</small></div>
        <div class="chiffre"><b>${a.length}</b><small>Abonnés e-mail</small></div>
        <div class="chiffre"><b>${nouvellesDemandes()}</b><small>Demandes à traiter</small></div>
        <div class="chiffre"><b>${commandes().length}</b><small>Commandes boutique</small></div>
        <div class="chiffre"><b>${signalementsOuverts()}</b><small>Signalements ouverts</small></div>
        <div class="chiffre"><b>${CAMP.length}</b><small>E-mails envoyés</small></div>
        <div class="chiffre"><b>${(GL.soirees || []).reduce((s, x) => s + x.invites.length, 0)}</b><small>Invités en guestlist</small></div></div>
      ${top.length ? `<h2>Ce que veut la communauté</h2><div class="carte">${top.map(t => `<div>${t}</div>`).join('')}<a class="btn petit" href="#votes" style="align-self:flex-start">Voir les votes</a></div>` : ''}
      <p class="note" style="margin-top:22px">Les ventes de tickets et leurs statistiques restent dans XCEED Pro. Les visites du site demanderont un outil de mesure (à décider plus tard, sans cookies de préférence).</p>`;
  }

  /* ---------- e-mails ---------- */
  function modeleProchaine() {
    const p = prochaine();
    return { objet: { en: `${p.nom} · ${p.quand}`, es: `${p.nom} · ${p.quand}` },
      titre: { en: p.nom, es: p.nom },
      texte: { en: `${p.quand}\n${p.lieu}\n\nTickets are on Xceed. See you on the dancefloor.`, es: `${p.quand}\n${p.lieu}\n\nLas entradas están en Xceed. Nos vemos en la pista.` },
      bouton: { en: 'Get tickets', es: 'Comprar entradas' }, lien: p.lien, audience: 'tous' };
  }
  function emails() {
    brouillon = brouillon || modeleProchaine();
    const b = brouillon, dest = audience(b.audience), qv = questionsVote();
    const opts = [['tous', 'Tous les abonnés'], ['acheteurs', 'Acheteurs reconnus'], ['sans', 'Abonnés sans ticket']]
      .concat(qv.flatMap(q => q.resultats.filter(r => r.n).map(r => ['vote|' + q.cle + '|' + r.o, `Ont voté « ${r.o} » (${q.q})`])));
    const champs2 = (k, n, long) => `<div class="deux">${['en', 'es'].map(l => `<label>${n} · ${l === 'en' ? 'anglais' : 'espagnol'}${long ? `<textarea data-b="${k}" data-l="${l}">${e(b[k][l])}</textarea>` : `<input type="text" data-b="${k}" data-l="${l}" value="${e(b[k][l])}">`}</label>`).join('')}</div>`;
    const langueApercu = b.langueApercu || 'en';
    return `${DEMO}<h1>E-mails</h1><p class="intro">Annonce les prochaines soirées aux membres qui ont accepté de recevoir des e-mails (case cochée à l'inscription ou newsletter). Chacun reçoit la version de sa langue, avec un lien de désinscription.</p>
      <div class="grille2"><div class="carte">
        <div class="actions"><button class="btn petit" data-modele>Remplir avec la prochaine soirée</button></div>
        <label>Destinataires<select data-b="audience">${opts.map(([k, n]) => `<option value="${e(k)}" ${b.audience === k ? 'selected' : ''}>${e(n)}</option>`).join('')}</select></label>
        ${champs2('objet', 'Objet')}${champs2('titre', 'Titre')}${champs2('texte', 'Texte', true)}${champs2('bouton', 'Bouton')}
        <label>Lien du bouton<input type="url" data-b="lien" value="${e(b.lien)}"></label>
        ${dest.length > LIMITE_BREVO ? `<div class="alerte">${dest.length} destinataires : l'offre gratuite de Brevo envoie ${LIMITE_BREVO} e-mails par jour. L'envoi serait étalé sur ${Math.ceil(dest.length / LIMITE_BREVO)} jours, ou il faudrait un plan payant [À CONFIRMER : prix Brevo].</div>` : ''}
        <button class="btn plein" data-envoie ${dest.length ? '' : 'disabled'}>✉ Envoyer à ${dest.length} personne${dest.length > 1 ? 's' : ''}</button>
        <p class="note" data-retour></p>
      </div><div class="carte"><div class="actions"><span class="note">APERÇU</span><button class="btn petit" data-langue-apercu="en" ${langueApercu === 'en' ? 'disabled' : ''}>EN</button><button class="btn petit" data-langue-apercu="es" ${langueApercu === 'es' ? 'disabled' : ''}>ES</button></div>
        <div class="note">Objet : <b style="color:var(--creme)">${e(b.objet[langueApercu])}</b></div>
        <div class="mail"><div class="haut"><div class="l">GASOLINA</div></div><div class="corps"><h3>${e(b.titre[langueApercu])}</h3><div>${e(b.texte[langueApercu]).replace(/\n/g, '<br>')}</div>
          ${LIEN_OK.test(b.lien || '') ? `<a class="bouton" href="${e(b.lien)}" target="_blank" rel="noopener">${e(b.bouton[langueApercu])}</a>` : ''}</div>
          <div class="pied">Gasolina · RUNNING MATE SRL · BE 0757.921.277<br>${langueApercu === 'es' ? 'Recibes este email porque aceptaste las novedades de Gasolina. <u>Darse de baja</u>' : 'You get this email because you opted in to Gasolina news. <u>Unsubscribe</u>'}</div></div>
      </div></div>
      <h2>Envois précédents</h2>${CAMP.length ? `<div class="tableau"><table class="repli"><thead><tr><th>Date</th><th>Objet</th><th>Destinataires</th><th>État</th></tr></thead><tbody>${CAMP.map(c => `<tr><td>${e(date(c.date))}</td><td>${e(c.objet.en)}</td><td>${c.nb} (${e(c.audienceNom)})</td><td><span class="badge or">Démo : non envoyé</span></td></tr>`).join('')}</tbody></table></div>` : '<p class="vide">Aucun envoi pour l\'instant.</p>'}`;
  }

  /* ---------- membres & abonnés ---------- */
  let recherche = '';
  function audiencePage() {
    const nl = F.filter(f => f.type === 'newsletter' && f.donnees && f.donnees.accord);
    const lignes = membres().map(m => ({ type: 'm', ref: m.id, prenom: m.prenom, email: m.email, origine: 'Compte Google', acheteur: m.acheteur, mails: m.mails, cree: m.cree, bloque: m.bloque }))
      .concat(nl.filter(f => !membres().some(m => m.email === String(f.donnees.email).toLowerCase())).map(f => ({ type: 'n', ref: f.date, prenom: '', email: String(f.donnees.email).toLowerCase(), origine: 'Newsletter', acheteur: false, mails: { oui: !f.desinscrit, date: f.date }, cree: f.date })))
      .filter(l => !recherche || (l.prenom + ' ' + l.email).toLowerCase().includes(recherche.toLowerCase()));
    return `${DEMO}<h1>Membres & abonnés</h1><p class="intro">Les personnes connectées avec Google et les inscrits à la newsletter. Les e-mails ne partent qu'à ceux qui ont dit oui. Une personne peut demander l'effacement de ses données : « Supprimer » le fait.</p>
      <div class="actions" style="margin-bottom:14px"><input type="search" data-recherche placeholder="Chercher un nom ou un e-mail" value="${e(recherche)}" style="max-width:340px"><button class="btn" data-csv>Exporter (CSV)</button></div>
      ${lignes.length ? `<div class="tableau"><table class="repli"><thead><tr><th>Nom</th><th>E-mail</th><th>Origine</th><th>Ticket</th><th>E-mails</th><th>Inscrit le</th><th></th></tr></thead><tbody>
      ${lignes.map(l => `<tr><td>${e(l.prenom || '—')}${l.bloque ? ' <span class="badge rouge">bloqué</span>' : ''}</td><td>${e(l.email)}</td><td>${e(l.origine)}</td>
        <td>${l.acheteur ? '<span class="badge vert">acheteur</span>' : '<span class="badge">—</span>'}</td>
        <td>${l.mails && l.mails.oui ? '<span class="badge vert">oui</span>' : '<span class="badge">non</span>'}</td><td>${e(date(l.cree))}</td>
        <td><div class="actions">${l.mails && l.mails.oui ? `<button class="btn petit" data-desinscrit="${e(l.type + '|' + l.ref)}">Désinscrire</button>` : ''}<button class="btn petit danger" data-supprime="${e(l.type + '|' + l.ref)}">Supprimer</button></div></td></tr>`).join('')}</tbody></table></div>` : '<p class="vide">Personne pour l\'instant.</p>'}`;
  }

  /* ---------- demandes ---------- */
  const ETATS_RES = [['', 'Nouvelle'], ['confirmee', 'Confirmée'], ['refusee', 'Refusée']];
  function demandes() {
    const res = F.map((f, i) => [f, i]).filter(([f]) => f.type === 'reservation'), con = F.map((f, i) => [f, i]).filter(([f]) => f.type === 'contact');
    const TYPES = { table: 'Table', birthday: 'Anniversaire', guestlist: 'Guestlist' };
    return `${DEMO}<h1>Demandes</h1><p class="intro">Tables, anniversaires, guestlist et messages de booking / presse envoyés depuis le site. Sur le vrai site, chaque demande arrive aussi par e-mail.</p>
      <h2>Tables & anniversaires (${res.length})</h2>${res.length ? `<div class="tableau"><table class="repli"><thead><tr><th>Reçue</th><th>Nom</th><th>Contact</th><th>Type</th><th>Personnes</th><th>Date</th><th>Message</th><th>État</th></tr></thead><tbody>
      ${res.map(([f, i]) => { const d = f.donnees || {}; return `<tr><td>${e(date(f.date))}</td><td>${e(d.nom)}</td><td>${e(d.email)}<br>${e(d.telephone)}</td><td>${e(TYPES[d.type] || d.type)}</td><td>${e(d.personnes)}</td><td>${e(d.date)}</td><td>${e(d.message)}</td>
        <td><select data-statut="${i}">${ETATS_RES.map(([k, n]) => `<option value="${k}" ${(f.statut || '') === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
        ${d.type === 'guestlist' || d.type === 'birthday' ? `<button class="btn petit" data-vers-guestlist="${i}" style="margin-top:6px">→ Guestlist</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="vide">Aucune demande.</p>'}
      <h2>Booking & presse (${con.length})</h2>${con.length ? `<div class="tableau"><table class="repli"><thead><tr><th>Reçu</th><th>Nom</th><th>E-mail</th><th>Message</th><th></th></tr></thead><tbody>
      ${con.map(([f, i]) => { const d = f.donnees || {}; return `<tr><td>${e(date(f.date))}</td><td>${e(d.nom)}</td><td><a href="mailto:${e(d.email)}">${e(d.email)}</a></td><td>${e(d.message)}</td><td>${f.statut ? '<span class="badge vert">traité</span>' : `<button class="btn petit" data-traite="${i}">Marquer traité</button>`}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="vide">Aucun message.</p>'}`;
  }

  /* ---------- boutique ---------- */
  const ETATS_CMD = [['a-preparer', 'À préparer'], ['prete', 'Prête'], ['remise', 'Remise / envoyée'], ['annulee', 'Annulée']];
  function boutique() {
    const prods = blocs('boutique').flatMap(b => b.d.produits || []);
    const cmd = F.map((f, i) => [f, i]).filter(([f]) => f.type === 'commande');
    const total = cmd.filter(([f]) => f.statut !== 'annulee').reduce((s, [f]) => s + (+f.donnees.total || 0), 0);
    const CAT = { vetement: 'Vêtement', accessoire: 'Accessoire', pack: 'Pack Xceed' };
    return `${DEMO}<h1>Boutique</h1><p class="intro">Les produits se modifient dans l'éditeur du site (bloc Boutique). Ici : stock et commandes. Paiement réel par Stripe sur le vrai site ; les packs « place + article » se vendent comme options dans XCEED Pro.</p>
      <div class="chiffres"><div class="chiffre"><b>${cmd.length}</b><small>Commandes</small></div><div class="chiffre"><b>${total.toFixed(2)} €</b><small>Montant (démo, non payé)</small></div><div class="chiffre"><b>${prods.length}</b><small>Produits</small></div></div>
      <h2>Produits</h2>${prods.length ? `<div class="tableau"><table class="repli"><thead><tr><th>Produit</th><th>Catégorie</th><th>Prix</th><th>Tailles</th><th>Stock</th></tr></thead><tbody>${prods.map(p => `<tr><td>${e(p.nom && p.nom.en)}</td><td>${e(CAT[p.categorie] || '')}</td><td>${p.prix === null || p.prix === undefined || p.prix === '' ? '<span class="badge or">à fixer</span>' : (+p.prix).toFixed(2) + ' €'}</td><td>${e(p.tailles || 'unique')}</td><td>${p.stock === null || p.stock === '' || p.stock === undefined ? '∞' : (+p.stock <= 0 ? '<span class="badge rouge">épuisé</span>' : e(p.stock))}</td></tr>`).join('')}</tbody></table></div>` : `<p class="vide">Pas encore de bloc Boutique. <a href="${SITE}#admin">Ajoute-le depuis l'éditeur (＋ Bloc → Boutique)</a>.</p>`}
      <h2>Commandes</h2>${cmd.length ? `<div class="tableau"><table class="repli"><thead><tr><th>Date</th><th>Articles</th><th>Total</th><th>État</th></tr></thead><tbody>${cmd.map(([f, i]) => `<tr><td>${e(date(f.date))}</td><td>${(f.donnees.articles || []).map(a => `${a.qte} × ${e(a.nom)}${a.taille ? ' (' + e(a.taille) + ')' : ''}`).join('<br>')}</td><td>${(+f.donnees.total || 0).toFixed(2)} €</td>
        <td><select data-statut-cmd="${i}">${ETATS_CMD.map(([k, n]) => `<option value="${k}" ${(f.statut || 'a-preparer') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>` : '<p class="vide">Aucune commande.</p>'}`;
  }

  /* ---------- guestlist (liste d'invités à la porte) ---------- */
  let soireeGL = null, filtreGL = '';
  function guestlist() {
    if (!GL.soirees.length) { const p = prochaine(); GL.soirees.push({ id: id(), nom: p.nom + ' · ' + p.quand, invites: [] }); }
    const s = GL.soirees.find(x => x.id === soireeGL) || GL.soirees[0]; soireeGL = s.id;
    const arrives = s.invites.filter(i => i.arrive).reduce((n, i) => n + 1 + (+i.plus || 0), 0), total = s.invites.reduce((n, i) => n + 1 + (+i.plus || 0), 0);
    const liste = s.invites.filter(i => !filtreGL || i.nom.toLowerCase().includes(filtreGL.toLowerCase())).sort((a, b) => a.nom.localeCompare(b.nom));
    return `${DEMO}<h1>Guestlist</h1><p class="intro">Les invités de chaque soirée (DJs, partenaires, anniversaires). À la porte, l'équipe coche les arrivées depuis son téléphone (rôle « Porte »).</p>
      <label style="margin-bottom:10px;max-width:520px">Soirée<select data-soiree-gl>${GL.soirees.map(x => `<option value="${e(x.id)}" ${x.id === s.id ? 'selected' : ''}>${e(x.nom)}</option>`).join('')}</select></label>
      <div class="actions" style="margin-bottom:14px">${role !== 'porte' ? '<button class="btn petit" data-nouvelle-soiree>＋ Autre soirée</button>' : ''}<button class="btn petit" data-imprime>Imprimer</button><button class="btn petit" data-csv-gl>CSV</button></div>
      <div class="chiffres" style="margin-bottom:16px"><div class="chiffre"><b>${arrives} / ${total}</b><small>Arrivés (avec +1)</small></div></div>
      ${role !== 'porte' ? `<div class="carte" style="margin-bottom:16px"><div class="deux"><label>Nom de l'invité<input type="text" data-gl-nom maxlength="80"></label><label>Personnes en plus (+1)<input type="number" data-gl-plus min="0" max="20" value="0"></label></div>
        <label>Note (DJ, partenaire, anniversaire…)<input type="text" data-gl-note maxlength="80"></label><button class="btn plein" data-gl-ajoute style="align-self:flex-start">Ajouter à la liste</button></div>` : ''}
      <input type="search" data-gl-filtre placeholder="Chercher un nom à la porte" value="${e(filtreGL)}" style="margin-bottom:12px">
      ${liste.length ? `<div class="tableau"><table><tbody>${liste.map(i => `<tr><td><label class="porte" style="text-transform:none;letter-spacing:0;color:var(--creme);font-size:16px"><input type="checkbox" data-arrive="${e(i.id)}" ${i.arrive ? 'checked' : ''}> ${e(i.nom)}${+i.plus ? ' <span class="badge">+' + (+i.plus) + '</span>' : ''}</label>${i.note ? `<div class="note">${e(i.note)}</div>` : ''}</td>
        <td style="text-align:right">${role !== 'porte' ? `<button class="btn petit danger" data-gl-retire="${e(i.id)}">Retirer</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="vide">Personne sur la liste.</p>'}`;
  }

  /* ---------- votes ---------- */
  function votes() {
    const qv = questionsVote();
    return `${DEMO}<h1>Votes</h1><p class="intro">Ce que la communauté veut pour les prochaines soirées : salle, ville, pays. Les membres bloqués ne comptent pas.</p>
      ${qv.length ? `<div class="grille2">${qv.map(q => `<div class="carte"><h2 style="margin:0">${e(q.q)}</h2><span class="note">${q.total} vote${q.total > 1 ? 's' : ''}</span><div class="barres">
        ${q.resultats.map(r => { const pc = q.total ? Math.round(r.n * 100 / q.total) : 0; return `<div class="barre"><i style="width:${pc}%"></i><span>${e(r.o)}</span><b>${r.n} · ${pc} %</b></div>`; }).join('')}</div>
        ${q.resultats[0] && q.resultats[0].n ? `<a class="btn petit" href="#emails" data-cible-vote="${e('vote|' + q.cle + '|' + q.resultats[0].o)}" style="align-self:flex-start">✉ Écrire aux votants « ${e(q.resultats[0].o)} »</a>` : ''}</div>`).join('')}</div>`
        : `<p class="vide">Pas encore de bloc Vote. <a href="${SITE}#admin">Ajoute-le depuis l'éditeur (＋ Bloc → Vote)</a>.</p>`}`;
  }

  /* ---------- modération ---------- */
  function communaute() {
    const nom = i => (C.membres.find(m => m.id === i) || { prenom: '?' }).prenom;
    const sig = C.signalements.filter(s => !s.traite);
    return `${DEMO}<h1>Modération</h1><p class="intro">Signalements, messages du mur des rencontres et membres bloqués. Les conversations privées ne sont pas lisibles ici : seul ce qui est signalé remonte.</p>
      <div class="chiffres"><div class="chiffre"><b>${C.posts.length}</b><small>Messages sur le mur</small></div><div class="chiffre"><b>${C.demandes.filter(d => d.etat === 'acceptee').length}</b><small>Conversations ouvertes</small></div><div class="chiffre"><b>${sig.length}</b><small>Signalements ouverts</small></div></div>
      <h2>Signalements</h2>${sig.length ? `<div class="tableau"><table class="repli"><tbody>${sig.map(s => { const p = s.type === 'post' ? C.posts.find(x => x.id === s.ref) : null;
        return `<tr><td>${e(date(s.date))}<div class="note">par ${e(nom(s.par))}</div></td><td>${s.type === 'post' ? 'Message : « ' + e(p ? p.texte : '(effacé)') + ' »' : 'Membre : ' + e(nom(s.ref))}</td>
        <td><div class="actions">${p ? `<button class="btn petit" data-masque="${e(p.id)}" data-sig="${e(s.id)}">Masquer</button>` : ''}${s.type === 'membre' ? `<button class="btn petit danger" data-bloque="${e(s.ref)}" data-sig="${e(s.id)}">Bloquer</button>` : ''}<button class="btn petit" data-ignore="${e(s.id)}">Ignorer</button></div></td></tr>`; }).join('')}</tbody></table></div>` : '<p class="vide">Aucun signalement.</p>'}
      <h2>Mur des rencontres</h2>${C.posts.length ? `<div class="tableau"><table class="repli"><tbody>${C.posts.map(p => `<tr><td>${e(date(p.date))}<div class="note">${e(p.soiree)} · ${e(nom(p.auteur))}</div></td><td>${e(p.texte)}</td><td>${p.masque ? '<span class="badge rouge">masqué</span>' : ''}<button class="btn petit" data-bascule-post="${e(p.id)}">${p.masque ? 'Réafficher' : 'Masquer'}</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="vide">Aucun message.</p>'}`;
  }

  /* ---------- équipe ---------- */
  const ROLES = { admin: 'Admin (tout)', editeur: 'Éditeur (tout sauf l\'équipe)', porte: 'Porte (guestlist seulement)' };
  function equipe() {
    return `${DEMO}<h1>Équipe</h1><p class="intro">Les personnes de Gasolina qui peuvent se connecter ici. Sur le vrai site, chacun se connecte avec son compte Google ; le rôle limite ce qu'il voit.</p>
      <div class="tableau"><table class="repli"><thead><tr><th>E-mail</th><th>Rôle</th><th></th></tr></thead><tbody>
        <tr><td>${e(compte.email)}</td><td><span class="badge or">Admin principal</span></td><td></td></tr>
        ${EQ.map((m, i) => `<tr><td>${e(m.email)}</td><td>${e(ROLES[m.role])}</td><td><button class="btn petit danger" data-retire-eq="${i}">Retirer</button></td></tr>`).join('')}</tbody></table></div>
      <div class="carte" style="margin-top:16px"><div class="deux"><label>E-mail<input type="email" data-eq-mail></label><label>Rôle<select data-eq-role>${Object.entries(ROLES).map(([k, n]) => `<option value="${k}">${e(n)}</option>`).join('')}</select></label></div>
        <button class="btn plein" data-eq-ajoute style="align-self:flex-start">Ajouter</button><p class="note" data-eq-err></p></div>`;
  }

  /* ---------- outils & légal ---------- */
  function outils() {
    const t = [['XCEED Pro', 'Tickets, options « place + article », ventes, codes promo', 'https://xceed.me/en/organizer/gasolina', 'Page publique ; l\'adresse de l\'espace pro [À CONFIRMER]'],
      ['Instagram', '@gasolina.brussels', 'https://www.instagram.com/gasolina.brussels/', ''],
      ['Brevo', 'Envoi des e-mails (gratuit : 300 par jour)', 'https://app.brevo.com', 'Compte à créer au nom de Gasolina'],
      ['Stripe', 'Paiements de la boutique (Bancontact, cartes)', 'https://dashboard.stripe.com', 'Compte à créer au nom de RUNNING MATE SRL'],
      ['Supabase', 'Comptes Google, base de données, fichiers', 'https://supabase.com/dashboard', 'Projet gratuit à vérifier sur le compte de Romain']];
    const legal = ['Mentions légales (RUNNING MATE SRL, BCE, adresse, e-mail)', 'Conditions générales de vente de la boutique', 'Droit de rétractation de 14 jours et formulaire de rétractation', 'Politique de confidentialité (comptes Google, e-mails, messages)', 'Bandeau cookies (seulement si un outil en dépose)', 'Charte du mur des rencontres + signalement (safe space)', 'Référent harcèlement et safe zone à chaque soirée (Ville de Bruxelles)'];
    return `${DEMO}<h1>Outils & légal</h1><p class="intro">Les services reliés au site et ce qu'il faut avoir en ordre avant d'ouvrir la boutique et les comptes.</p>
      <div class="tableau"><table class="repli"><tbody>${t.map(([n, r, u, note]) => `<tr><td><b>${e(n)}</b><div class="note">${e(r)}</div></td><td>${note ? `<span class="note">${e(note)}</span>` : ''}</td><td style="text-align:right"><a class="btn petit" href="${e(u)}" target="_blank" rel="noopener">Ouvrir ↗</a></td></tr>`).join('')}</tbody></table></div>
      <h2>À mettre en ordre</h2><div class="carte">${legal.map(l => `<div><span class="badge or">[À CONFIRMER]</span> ${e(l)}</div>`).join('')}</div>
      <h2>Sauvegarde</h2><p class="note">La copie complète (textes, photos, réglages, communauté, demandes) se télécharge depuis l'éditeur du site : <a href="${SITE}#admin">bouton « Sauvegarde »</a>.</p>`;
  }

  /* ---------- actions ---------- */
  function telecharge(nom, texte) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + texte], { type: 'text/csv;charset=utf-8' })); a.download = nom;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  const csv = lignes => lignes.map(l => l.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(';')).join('\r\n');
  function litBrouillon() {
    document.querySelectorAll('[data-b]').forEach(i => { if (i.dataset.l) brouillon[i.dataset.b][i.dataset.l] = i.value; else brouillon[i.dataset.b] = i.value; });
  }
  app.addEventListener('input', ev => {
    if (ev.target.matches('[data-recherche]')) { recherche = ev.target.value; const pos = ev.target.selectionStart; affiche(); const n = document.querySelector('[data-recherche]'); n.focus(); n.setSelectionRange(pos, pos); }
    if (ev.target.matches('[data-gl-filtre]')) { filtreGL = ev.target.value; const pos = ev.target.selectionStart; affiche(); const n = document.querySelector('[data-gl-filtre]'); n.focus(); n.setSelectionRange(pos, pos); }
  });
  app.addEventListener('change', async ev => {
    const t = ev.target;
    if (t.matches('[data-b]')) { litBrouillon(); affiche(); }
    if (t.matches('[data-statut]')) { F[+t.dataset.statut].statut = t.value; await ecrit('formulaires', F); affiche(); }
    if (t.matches('[data-statut-cmd]')) { F[+t.dataset.statutCmd].statut = t.value; await ecrit('formulaires', F); affiche(); }
    if (t.matches('[data-ass]')) { ASS[t.dataset.ass] = t.checked; await ecrit('assistant', ASS); }
    if (t.matches('[data-corrige]')) {
      const m = BOITE.find(x => x.id === t.dataset.corrige);
      if (m && CATS[t.value]) { m.tri = Object.assign({}, m.tri, { categorie: t.value, action: CATS[t.value].action, pourquoi: 'Corrigé par l\'admin (était : ' + CATS[m.tri.categorie].nom + ').', corrige: true }); await ecrit('boite', BOITE); affiche(); }
    }
    if (t.matches('[data-soiree-gl]')) { soireeGL = t.value; affiche(); }
    if (t.matches('[data-arrive]')) { const s = GL.soirees.find(x => x.id === soireeGL); const i = s.invites.find(x => x.id === t.dataset.arrive); if (i) { i.arrive = t.checked; i.heure = t.checked ? new Date().toISOString() : null; } await ecrit('guestlist', GL); affiche(); }
  });
  app.addEventListener('click', async ev => {
    const b = ev.target.closest('button, a[data-annonce], a[data-cible-vote], a[data-sortir]'); if (!b) return;
    const d = b.dataset;
    if (d.sortir !== undefined) { ev.preventDefault(); sessionStorage.removeItem('gasolina-admin-ok'); location.reload(); return; }
    if (d.annonce !== undefined) { brouillon = modeleProchaine(); }
    if (d.cibleVote) { brouillon = modeleProchaine(); brouillon.audience = d.cibleVote; }
    if (d.modele !== undefined) { const aud = brouillon.audience; brouillon = modeleProchaine(); brouillon.audience = aud; affiche(); }
    if (d.langueApercu) { litBrouillon(); brouillon.langueApercu = d.langueApercu; affiche(); }
    if (d.envoie !== undefined) {
      litBrouillon();
      if (brouillon.lien && !LIEN_OK.test(brouillon.lien)) { document.querySelector('[data-retour]').textContent = 'Lien du bouton refusé : il doit commencer par https://'; return; }
      const dest = audience(brouillon.audience), opt = document.querySelector('[data-b="audience"]');
      CAMP.unshift({ id: id(), date: new Date().toISOString(), objet: { ...brouillon.objet }, nb: dest.length, audience: brouillon.audience, audienceNom: opt ? opt.selectedOptions[0].textContent : '', langues: { en: dest.filter(x => x.langue !== 'es').length, es: dest.filter(x => x.langue === 'es').length } });
      await ecrit('campagnes', CAMP); affiche();
      document.querySelector('[data-retour]').textContent = `Démo : rien n'est parti. Sur le vrai site, Brevo enverrait ${dest.length} e-mail${dest.length > 1 ? 's' : ''} (${CAMP[0].langues.en} en anglais, ${CAMP[0].langues.es} en espagnol), chacun avec son lien de désinscription.`;
      return;
    }
    if (d.csv !== undefined) {
      const l = [['Nom', 'E-mail', 'Origine', 'Acheteur', 'Accord e-mails', 'Inscrit le']];
      membres().forEach(m => l.push([m.prenom, m.email, 'Compte Google', m.acheteur ? 'oui' : 'non', m.mails && m.mails.oui ? 'oui' : 'non', m.cree]));
      F.filter(f => f.type === 'newsletter' && f.donnees && f.donnees.accord).forEach(f => l.push(['', f.donnees.email, 'Newsletter', 'non', f.desinscrit ? 'non' : 'oui', f.date]));
      telecharge('gasolina-membres.csv', csv(l)); return;
    }
    if (d.desinscrit || d.supprime) {
      const [ty, ref] = (d.desinscrit || d.supprime).split('|');
      if (d.supprime && !b.dataset.confirme) { b.dataset.confirme = '1'; b.textContent = 'Confirmer la suppression'; return; }
      if (ty === 'm') {
        const m = C.membres.find(x => x.id === ref);
        if (m && d.desinscrit) m.mails = { oui: false, date: new Date().toISOString(), source: 'admin' };
        if (m && d.supprime) { Object.assign(m, { supprime: true, prenom: 'Supprimé', email: 'supprime-' + m.id, mails: null }); C.posts.forEach(p => { if (p.auteur === m.id) p.masque = true; }); }
        await ecrit('communaute', C);
      } else {
        F.forEach(f => { if (f.type === 'newsletter' && f.date === ref) { if (d.desinscrit) f.desinscrit = true; if (d.supprime) f.supprime = true; } });
        if (d.supprime) F = F.filter(f => !f.supprime);
        await ecrit('formulaires', F);
      }
      affiche(); return;
    }
    if (d.traite) { F[+d.traite].statut = 'traite'; await ecrit('formulaires', F); affiche(); return; }
    if (d.versGuestlist) {
      const f = F[+d.versGuestlist], s = GL.soirees[0] || null; if (!s) { guestlist(); }
      const cible = GL.soirees.find(x => x.id === soireeGL) || GL.soirees[0];
      cible.invites.push({ id: id(), nom: f.donnees.nom || '?', plus: Math.max(0, (+f.donnees.personnes || 1) - 1), note: 'Demande du site · ' + (f.donnees.type || ''), arrive: false });
      f.statut = 'confirmee'; await ecrit('guestlist', GL); await ecrit('formulaires', F); location.hash = '#guestlist'; return;
    }
    if (d.nouvelleSoiree !== undefined) { const nom = 'Nouvelle soirée ' + (GL.soirees.length + 1); GL.soirees.unshift({ id: id(), nom, invites: [] }); soireeGL = GL.soirees[0].id; await ecrit('guestlist', GL); affiche(); return; }
    if (d.glAjoute !== undefined) {
      const nom = document.querySelector('[data-gl-nom]').value.trim(); if (!nom) return;
      const s = GL.soirees.find(x => x.id === soireeGL);
      s.invites.push({ id: id(), nom: nom.slice(0, 80), plus: Math.min(20, Math.max(0, +document.querySelector('[data-gl-plus]').value || 0)), note: document.querySelector('[data-gl-note]').value.trim().slice(0, 80), arrive: false });
      await ecrit('guestlist', GL); affiche(); document.querySelector('[data-gl-nom]').focus(); return;
    }
    if (d.glRetire) { const s = GL.soirees.find(x => x.id === soireeGL); s.invites = s.invites.filter(i => i.id !== d.glRetire); await ecrit('guestlist', GL); affiche(); return; }
    if (d.imprime !== undefined) { window.print(); return; }
    if (d.csvGl !== undefined) { const s = GL.soirees.find(x => x.id === soireeGL); telecharge('guestlist.csv', csv([['Nom', '+1', 'Note', 'Arrivé']].concat(s.invites.map(i => [i.nom, i.plus, i.note, i.arrive ? 'oui' : 'non'])))); return; }
    if (d.masque || d.bloque || d.ignore || d.basculePost) {
      if (d.masque) { const p = C.posts.find(x => x.id === d.masque); if (p) p.masque = true; }
      if (d.basculePost) { const p = C.posts.find(x => x.id === d.basculePost); if (p) p.masque = !p.masque; }
      if (d.bloque) { const m = C.membres.find(x => x.id === d.bloque); if (m) m.bloque = true; }
      const s = C.signalements.find(x => x.id === (d.sig || d.ignore)); if (s) s.traite = true;
      await ecrit('communaute', C); affiche(); return;
    }
    if (d.eqAjoute !== undefined) {
      const mail = document.querySelector('[data-eq-mail]').value.trim().toLowerCase(), r = document.querySelector('[data-eq-role]').value;
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail) || mail === compte.email || EQ.some(x => x.email === mail)) { document.querySelector('[data-eq-err]').textContent = 'E-mail invalide ou déjà dans l\'équipe.'; return; }
      EQ.push({ email: mail, role: ROLES[r] ? r : 'porte' }); await ecrit('equipe', EQ); affiche(); return;
    }
    if (d.connecteClaude !== undefined || d.deconnecte !== undefined) { ASS.connecte = d.deconnecte !== undefined ? null : new Date().toISOString(); await ecrit('assistant', ASS); affiche(); return; }
    if (d.lance !== undefined) { const n = await lanceAssistant(); retourAssistant = n ? n + ' nouvelle' + (n > 1 ? 's' : '') + ' proposition' + (n > 1 ? 's' : '') + '.' : 'Rien de nouveau à proposer.'; affiche(); return; }
    if (d.propOk || d.propNon) {
      const x = ASS.propositions.find(y => y.id === (d.propOk || d.propNon)); if (!x) return;
      if (d.propNon) { x.statut = 'refusee'; x.fait = new Date().toISOString(); await ecrit('assistant', ASS); affiche(); return; }
      const err = await valideProp(x);
      if (err) { document.querySelector(`[data-prop-err="${CSS.escape(x.id)}"]`).textContent = err; return; }
      affiche(); return;
    }
    if (d.filtreBoite) { filtreBoite = d.filtreBoite; affiche(); return; }
    if (d.traiteMail || d.rouvre) { const m = BOITE.find(x => x.id === (d.traiteMail || d.rouvre)); if (m) m.statut = d.traiteMail ? 'traite' : 'nouveau'; await ecrit('boite', BOITE); affiche(); return; }
    if (d.bmAjoute !== undefined) {
      const de = document.querySelector('[data-bm-de]').value.trim().toLowerCase(), objet = document.querySelector('[data-bm-objet]').value.trim().slice(0, 160), texte = document.querySelector('[data-bm-texte]').value.trim().slice(0, 5000);
      if (!texte) { document.querySelector('[data-bm-retour]').textContent = 'Colle au moins le texte de l\'e-mail.'; return; }
      const m = { id: id(), source: 'Essai (collé)', de: de.slice(0, 120), nom: '', objet, texte, recu: new Date().toISOString(), statut: 'nouveau' };
      m.tri = trieDemo(m); BOITE.push(m); await ecrit('boite', BOITE);
      filtreBoite = 'tout'; affiche();
      document.querySelector('[data-bm-retour]').textContent = 'Rangé dans : ' + CATS[m.tri.categorie].icone + ' ' + CATS[m.tri.categorie].nom + '.';
      return;
    }
    if (d.retireEq) { EQ.splice(+d.retireEq, 1); await ecrit('equipe', EQ); affiche(); return; }
  });

  /* ---------- connexion ---------- */
  function ecranAcces() {
    if (!compte) {
      app.innerHTML = `<div class="acces"><div class="logo" style="padding:0">GASOLINA</div><h1 style="font-size:22px">Tableau de bord</h1>
        <p class="note">Aucun compte administrateur sur cet appareil. Crée-le d'abord depuis le site : lien « Admin » en bas de page, avec le code secret.</p><a class="btn plein" href="${SITE}#admin">Créer le compte admin</a></div>`;
      return;
    }
    app.innerHTML = `<div class="acces"><div class="logo" style="padding:0">GASOLINA</div><h1 style="font-size:22px">Tableau de bord</h1>
      <p class="note">Démo : connexion avec l'e-mail de l'admin ou d'un membre de l'équipe. Sur le vrai site : bouton Google.</p>
      <label>E-mail<input type="email" id="acces-mail" autocomplete="username"></label><p class="note" id="acces-err" style="color:#ff8a80"></p>
      <button class="btn plein" id="acces-ok">Entrer</button><a class="note" href="${SITE}">← Retour au site</a></div>`;
    const go = () => {
      const mail = document.getElementById('acces-mail').value.trim().toLowerCase(), r = roleDe(mail);
      if (!r) { document.getElementById('acces-err').textContent = 'Cet e-mail n\'a pas accès au tableau de bord.'; return; }
      sessionStorage.setItem('gasolina-admin-ok', mail); demarre();
    };
    document.getElementById('acces-ok').onclick = go;
    document.getElementById('acces-mail').onkeydown = ev => { if (ev.key === 'Enter') go(); };
    document.getElementById('acces-mail').focus();
  }
  async function demarre() {
    await charge();
    qui = sessionStorage.getItem('gasolina-admin-ok'); role = qui ? roleDe(qui) : null;
    if (!role) return ecranAcces();
    affiche();
  }
  demarre().catch(err => { app.innerHTML = `<div class="acces"><p>Erreur de lecture des données : ${e(err && err.message)}</p></div>`; });
})();
