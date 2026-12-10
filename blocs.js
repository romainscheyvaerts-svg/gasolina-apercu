/* =====================================================================
   Bibliothèque de blocs que l'admin peut ajouter à l'accueil (DÉMO, maquette).
   Chaque type décrit ses champs (le formulaire d'édition est construit à partir d'eux)
   et sa façon de s'afficher. Tout texte vient de l'admin : il est échappé à l'affichage.
   Côté visiteur : panier de la boutique, formulaires (newsletter, réservation, contact).
   Le stockage et l'édition sont dans admin-demo.js.
   ===================================================================== */
(() => {
  'use strict';
  const XCEED_ORGA = 'https://xceed.me/en/organizer/gasolina';
  const XCEED_SOIREE = 'https://xceed.me/en/brussels/event/gasolina-latino-boiler-club-last-of-the-year/253240/channel/running-mate-srl';
  const t2 = (en, es) => ({ en, es: es ?? en });
  const AC = '[À CONFIRMER]';

  /* types de champs : t2 (texte court EN/ES), l2 (texte long EN/ES), txt, lien, img, video, prix, nb, choix, liste */
  const TYPES = {
    lineup: {
      nom: 'Line-up', aide: 'Les DJs de la soirée : photo, nom, rôle, horaire, lien Instagram.',
      champs: [
        { k: 'kicker', t: 't2', label: 'Sur-titre', def: t2('Line-up', 'Line-up') },
        { k: 'titre', t: 't2', label: 'Titre', def: t2("Who's playing", 'Quién pincha') },
        { k: 'artistes', t: 'liste', label: 'Artistes', ajout: 'Ajouter un artiste', champs: [
          { k: 'nom', t: 'txt', label: 'Nom' }, { k: 'role', t: 't2', label: 'Rôle (Resident, Guest, B2B…)' },
          { k: 'horaire', t: 'txt', label: 'Horaire (ex. 01:00 – 02:30)' }, { k: 'photo', t: 'img', label: 'Photo' },
          { k: 'lien', t: 'lien', label: 'Lien (Instagram, SoundCloud…)' }],
          def: ['DJ Smith', 'DJ Shann', 'Niki August', 'Ana Caballero', 'Ivan Diaz', 'Triciaa'].map(nom => ({ nom, role: t2(''), horaire: '', lien: '' })) }],
    },
    agenda: {
      nom: 'Prochaines dates', aide: 'Les soirées à venir, avec leur état de vente et leur lien Xceed.',
      champs: [
        { k: 'titre', t: 't2', label: 'Titre', def: t2('Upcoming nights', 'Próximas fiestas') },
        { k: 'dates', t: 'liste', label: 'Soirées', ajout: 'Ajouter une date', champs: [
          { k: 'date', t: 'txt', label: 'Date (ex. Sat 12 Dec 2026)' }, { k: 'nom', t: 't2', label: 'Nom de la soirée' },
          { k: 'lieu', t: 'txt', label: 'Lieu' }, { k: 'lien', t: 'lien', label: 'Lien billetterie (Xceed)' },
          { k: 'etat', t: 'choix', label: 'État', options: [['vente', 'En vente'], ['last', 'Derniers tickets'], ['complet', 'Complet'], ['bientot', 'Bientôt']] }],
          def: [{ date: 'Sat 12 Dec 2026', nom: t2('Latino Boiler Club · Last of the year'), lieu: 'C12 · Brussels', lien: XCEED_SOIREE, etat: 'last' }] }],
    },
    boutique: {
      nom: 'Boutique', aide: 'Vêtements, accessoires et packs « place + vêtement ». Les packs renvoient vers Xceed (option ajoutée au ticket) ; le reste passe par le panier (paiement Stripe sur le vrai site).',
      champs: [
        { k: 'kicker', t: 't2', label: 'Sur-titre', def: t2('Shop', 'Tienda') },
        { k: 'titre', t: 't2', label: 'Titre', def: t2('Wear the fuel', 'Viste la gasolina') },
        { k: 'intro', t: 'l2', label: 'Introduction', def: t2('Official Gasolina clothing and accessories.', 'Ropa y accesorios oficiales de Gasolina.') },
        { k: 'produits', t: 'liste', label: 'Produits', ajout: 'Ajouter un produit', champs: [
          { k: 'nom', t: 't2', label: 'Nom' }, { k: 'prix', t: 'prix', label: 'Prix (€)' }, { k: 'photo', t: 'img', label: 'Photo' },
          { k: 'categorie', t: 'choix', label: 'Catégorie', options: [['vetement', 'Vêtement'], ['accessoire', 'Accessoire'], ['pack', 'Pack place + article (Xceed)']] },
          { k: 'tailles', t: 'txt', label: 'Tailles, séparées par des virgules (vide = taille unique)' },
          { k: 'stock', t: 'nb', label: 'Stock (vide = illimité, 0 = épuisé)' },
          { k: 'lien', t: 'lien', label: 'Lien du pack sur Xceed (packs seulement)' }],
          def: [
            { nom: t2('Gasolina T-shirt', 'Camiseta Gasolina'), prix: null, categorie: 'vetement', tailles: 'S, M, L, XL', stock: null, lien: '' },
            { nom: t2('Gasolina cap', 'Gorra Gasolina'), prix: null, categorie: 'accessoire', tailles: '', stock: null, lien: '' },
            { nom: t2('Ticket + T-shirt pack', 'Pack entrada + camiseta'), prix: null, categorie: 'pack', tailles: '', stock: null, lien: XCEED_SOIREE }] },
        { k: 'conditions', t: 'l2', label: 'Livraison, retrait et retours', def: t2(AC + ' Delivery or pick-up at the next party · returns within 14 days', AC + ' Envío o recogida en la próxima fiesta · devoluciones en 14 días') }],
    },
    faq: {
      nom: 'Infos pratiques', aide: 'Questions fréquentes : âge, dress code, vestiaire, remboursement, objets perdus…',
      champs: [
        { k: 'titre', t: 't2', label: 'Titre', def: t2('Good to know', 'Info práctica') },
        { k: 'questions', t: 'liste', label: 'Questions', ajout: 'Ajouter une question', champs: [
          { k: 'q', t: 't2', label: 'Question' }, { k: 'r', t: 'l2', label: 'Réponse' }],
          def: [
            { q: t2('Minimum age?', '¿Edad mínima?'), r: t2('18+. Bring an ID.', '18+. Trae tu documento de identidad.') },
            { q: t2('Can I get a refund?', '¿Me pueden devolver el dinero?'), r: t2('Tickets are non-refundable unless the organiser cancels the event.', 'Las entradas no son reembolsables salvo si el organizador cancela el evento.') },
            { q: t2('Where is it?', '¿Dónde es?'), r: t2('C12 · Rue du Marché aux Herbes 116, 1000 Brussels.', 'C12 · Rue du Marché aux Herbes 116, 1000 Bruselas.') },
            { q: t2('Dress code?', '¿Código de vestimenta?'), r: t2(AC, AC) },
            { q: t2('Is there a cloakroom?', '¿Hay guardarropa?'), r: t2(AC, AC) },
            { q: t2('I lost something', 'He perdido algo'), r: t2(AC + ' Write to fiesta@gasolina.brussels', AC + ' Escribe a fiesta@gasolina.brussels') }] }],
    },
    safe: {
      nom: 'Safe space', aide: 'Charte contre le harcèlement et contact de l\'équipe de soin. À Bruxelles, le plan « Rien sans mon consentement » prévoit une safe zone et un référent harcèlement par soirée.',
      champs: [
        { k: 'titre', t: 't2', label: 'Titre', def: t2('Safe space', 'Espacio seguro') },
        { k: 'texte', t: 'l2', label: 'Charte', def: t2(AC + " Gasolina's charter: respect, consent, zero tolerance for harassment.", AC + ' La carta de Gasolina: respeto, consentimiento, tolerancia cero con el acoso.') },
        { k: 'contact', t: 't2', label: 'Qui contacter pendant la soirée', def: t2(AC + ' Care team / safe zone', AC + ' Equipo de cuidado / zona segura') }],
    },
    newsletter: {
      nom: 'Newsletter', aide: 'Inscription par e-mail aux annonces (dates, line-ups, préventes), avec consentement RGPD.',
      champs: [
        { k: 'titre', t: 't2', label: 'Titre', def: t2('Be the first to know', 'Entérate antes que nadie') },
        { k: 'texte', t: 'l2', label: 'Texte', def: t2('Dates, line-ups and presales straight to your inbox.', 'Fechas, line-ups y preventas directo a tu correo.') },
        { k: 'consentement', t: 't2', label: 'Case de consentement', def: t2('I agree to receive Gasolina emails. Unsubscribe anytime.', 'Acepto recibir correos de Gasolina. Baja en cualquier momento.') }],
    },
    reservation: {
      nom: 'Tables & anniversaires', aide: 'Demande de table, d\'anniversaire ou de liste (guestlist).',
      champs: [
        { k: 'titre', t: 't2', label: 'Titre', def: t2('Tables & birthdays', 'Mesas y cumpleaños') },
        { k: 'texte', t: 'l2', label: 'Texte', def: t2('Celebrating with your crew? Ask for a table or a birthday spot.', '¿Celebras con tu gente? Pide una mesa o un plan de cumpleaños.') }],
    },
    galerie: {
      nom: 'Galerie', aide: 'Photos d\'une soirée, avec légende.',
      champs: [
        { k: 'titre', t: 't2', label: 'Titre', def: t2('Gallery', 'Galería') },
        { k: 'photos', t: 'liste', label: 'Photos', ajout: 'Ajouter une photo', champs: [
          { k: 'photo', t: 'img', label: 'Photo' }, { k: 'legende', t: 't2', label: 'Légende' }],
          def: ['_A7V6046.webp', 'bourse_A7V5319.webp', 'bourse_A7V5277.webp', '_A7V5557.webp'].map(f => ({ photo: { src: f }, legende: t2('') })) }],
    },
    video: {
      nom: 'Aftermovie', aide: 'Une vidéo envoyée, ou un lien YouTube / Instagram (ouvert à part, sans cookies sur le site).',
      champs: [
        { k: 'titre', t: 't2', label: 'Titre', def: t2('Aftermovie', 'Aftermovie') },
        { k: 'fichier', t: 'video', label: 'Vidéo', def: { src: 'hero-ordi.mp4' } },
        { k: 'lien', t: 'lien', label: 'Ou lien vers la vidéo (YouTube, Instagram…)' }],
    },
    partenaires: {
      nom: 'Partenaires', aide: 'Lieux, sponsors et partenaires, avec logo et lien.',
      champs: [
        { k: 'titre', t: 't2', label: 'Titre', def: t2('With', 'Con') },
        { k: 'logos', t: 'liste', label: 'Partenaires', ajout: 'Ajouter un partenaire', champs: [
          { k: 'nom', t: 'txt', label: 'Nom' }, { k: 'logo', t: 'img', label: 'Logo' }, { k: 'lien', t: 'lien', label: 'Lien' }],
          def: [{ nom: 'C12', lien: 'https://www.instagram.com/c12brussels/' }, { nom: 'Xceed', lien: XCEED_ORGA }] }],
    },
    annonce: {
      nom: 'Bandeau d\'annonce', aide: 'Une bande voyante : derniers tickets, line-up annoncé, changement d\'horaire…',
      champs: [
        { k: 'texte', t: 't2', label: 'Texte', def: t2('Last tickets · Sat 12 Dec · C12', 'Últimas entradas · Sáb 12 dic · C12') },
        { k: 'lien', t: 'lien', label: 'Lien', def: XCEED_SOIREE }],
    },
    acces: {
      nom: 'Accès', aide: 'Adresse, transports et lien vers la carte.',
      champs: [
        { k: 'titre', t: 't2', label: 'Titre', def: t2('Getting there', 'Cómo llegar') },
        { k: 'adresse', t: 'txt', label: 'Adresse', def: 'C12 · Rue du Marché aux Herbes 116, 1000 Brussels' },
        { k: 'transports', t: 'l2', label: 'Transports', def: t2(AC + ' Metro, tram, parking', AC + ' Metro, tranvía, parking') }],
    },
    contact: {
      nom: 'Contact & booking', aide: 'Formulaire pour le booking, la presse et les partenariats.',
      champs: [
        { k: 'titre', t: 't2', label: 'Titre', def: t2('Booking & press', 'Booking y prensa') },
        { k: 'texte', t: 'l2', label: 'Texte', def: t2('Bookings, press, partnerships: write to us.', 'Booking, prensa, colaboraciones: escríbenos.') },
        { k: 'email', t: 'txt', label: 'E-mail affiché', def: 'fiesta@gasolina.brussels' }],
    },
    vote: {
      nom: 'Vote : prochaine soirée', aide: 'Les membres connectés votent pour la salle, la ville et le pays de la prochaine soirée, et peuvent proposer d\'autres choix.',
      champs: [
        { k: 'titre', t: 't2', label: 'Titre', def: t2('Where should we go next?', '¿Dónde vamos la próxima?') },
        { k: 'texte', t: 'l2', label: 'Texte', def: t2('Vote for the venue, the city and the country of a future Gasolina.', 'Vota la sala, la ciudad y el país de una próxima Gasolina.') },
        { k: 'questions', t: 'liste', label: 'Questions', ajout: 'Ajouter une question', champs: [
          { k: 'q', t: 't2', label: 'Question' }, { k: 'options', t: 'txt', label: 'Choix, séparés par des virgules' },
          { k: 'propositions', t: 'choix', label: 'Les membres peuvent proposer un choix', options: [['oui', 'Oui'], ['non', 'Non']] }],
          def: [
            { q: t2('Which venue?', '¿Qué sala?'), options: 'C12, Bourse Rooftop', propositions: 'oui' },
            { q: t2('Which city?', '¿Qué ciudad?'), options: 'Brussels, Antwerp, Ghent, Liège', propositions: 'oui' },
            { q: t2('Which country?', '¿Qué país?'), options: 'Belgium, France, Netherlands, Spain', propositions: 'oui' }] }],
    },
    rencontres: {
      nom: 'Mur des rencontres', aide: 'Les acheteurs de tickets retrouvent les personnes croisées en soirée. Un message privé ne s\'ouvre que si les deux acceptent ; bloquer et signaler sont toujours possibles.',
      champs: [
        { k: 'titre', t: 't2', label: 'Titre', def: t2('Missed connections', 'Encuentros perdidos') },
        { k: 'texte', t: 'l2', label: 'Texte', def: t2('Met someone on the dancefloor? Leave a message. Private chat opens only if both of you agree.', '¿Conociste a alguien en la pista? Deja un mensaje. El chat privado solo se abre si los dos aceptáis.') },
        { k: 'soirees', t: 'txt', label: 'Soirées proposées, séparées par des virgules', def: 'Last of the year · 12 Dec 2026, Social Club x Bourse Rooftop · 28 Nov 2026, Latino Boiler Club · 14 Nov 2026' }],
    },
    texte: {
      nom: 'Bloc libre', aide: 'Titre, texte, image et bouton : pour tout le reste (concours, recrutement, annonce…).',
      champs: [
        { k: 'kicker', t: 't2', label: 'Sur-titre', def: t2('News', 'Novedades') },
        { k: 'titre', t: 't2', label: 'Titre', def: t2('Your title', 'Tu título') },
        { k: 'texte', t: 'l2', label: 'Texte', def: t2('Your text.', 'Tu texto.') },
        { k: 'image', t: 'img', label: 'Image' },
        { k: 'bouton', t: 't2', label: 'Texte du bouton (vide = pas de bouton)', def: t2('') },
        { k: 'lien', t: 'lien', label: 'Lien du bouton' }],
    },
  };

  /* ---------- outils ---------- */
  const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LIEN_OK = /^(https?:\/\/[^\s<>"]+|mailto:[^\s<>"]+|tel:[+0-9 ().-]+|#[\w-]*)$/i;
  const lienSur = u => (typeof u === 'string' && LIEN_OK.test(u.trim())) ? u.trim() : '';
  const ext = u => /^https?:/i.test(u) ? ' target="_blank" rel="noopener"' : '';
  const lang = () => (typeof langue !== 'undefined' && langue === 'es') ? 'es' : 'en';
  const L = v => v && typeof v === 'object' ? (v[lang()] || v.en || '') : (v || '');
  const nl = s => e(s).replace(/\n/g, '<br>');
  const prixTxt = p => (p === null || p === undefined || p === '' || isNaN(+p)) ? '' : new Intl.NumberFormat(lang() === 'es' ? 'es-ES' : 'en-IE', { style: 'currency', currency: 'EUR' }).format(+p);
  const MOTS = {
    en: { soon: 'Price to be confirmed', add: 'Add to cart', soldout: 'Sold out', pack: 'Get the pack on Xceed', size: 'Size', cart: 'Cart', empty: 'Your cart is empty.', total: 'Total', pay: 'Checkout', remove: 'Remove',
      tickets: 'Tickets', etat: { vente: 'On sale', last: 'Last tickets', complet: 'Sold out', bientot: 'Soon' }, email: 'Email', name: 'Name', phone: 'Phone', date: 'Date', people: 'People', type: 'Type', message: 'Message', send: 'Send',
      kinds: { table: 'Table', birthday: 'Birthday', guestlist: 'Guestlist' }, subscribe: 'Subscribe', map: 'Open in Maps', watch: 'Watch the video', thanks: 'Thank you! (demo: nothing is sent yet)', needed: 'Please fill in the required fields.',
      payDemo: 'Demo: payment (Stripe · Bancontact, cards) will be active on the real site. Your order was not charged.', contact: 'If you need help during the night' },
    es: { soon: 'Precio por confirmar', add: 'Añadir al carrito', soldout: 'Agotado', pack: 'Consigue el pack en Xceed', size: 'Talla', cart: 'Carrito', empty: 'Tu carrito está vacío.', total: 'Total', pay: 'Pagar', remove: 'Quitar',
      tickets: 'Entradas', etat: { vente: 'A la venta', last: 'Últimas entradas', complet: 'Agotado', bientot: 'Pronto' }, email: 'Email', name: 'Nombre', phone: 'Teléfono', date: 'Fecha', people: 'Personas', type: 'Tipo', message: 'Mensaje', send: 'Enviar',
      kinds: { table: 'Mesa', birthday: 'Cumpleaños', guestlist: 'Lista' }, subscribe: 'Suscribirme', map: 'Abrir en Maps', watch: 'Ver el vídeo', thanks: '¡Gracias! (demo: todavía no se envía nada)', needed: 'Rellena los campos obligatorios.',
      payDemo: 'Demo: el pago (Stripe · Bancontact, tarjetas) estará activo en la web real. Tu pedido no se ha cobrado.', contact: 'Si necesitas ayuda durante la noche' },
  };
  const M = () => MOTS[lang()];
  const initiales = n => e(String(n || '?').split(/\s+/).map(m => m[0]).join('').slice(0, 2).toUpperCase());

  /* ---------- valeurs par défaut d'un nouveau bloc ---------- */
  let compteur = 0;
  const nouvelId = () => 'b' + Date.now().toString(36) + (compteur++).toString(36);
  function defaut(champs) {
    const d = {};
    for (const c of champs) {
      if (c.t === 'liste') d[c.k] = (c.def || []).map(it => ({ _id: nouvelId(), ...JSON.parse(JSON.stringify(it)) }));
      else d[c.k] = c.def !== undefined ? JSON.parse(JSON.stringify(c.def)) : (c.t === 't2' || c.t === 'l2' ? t2('') : (c.t === 'prix' || c.t === 'nb' ? null : (c.t === 'choix' ? c.options[0][0] : '')));
    }
    return d;
  }
  const nouveau = type => ({ id: nouvelId(), type, d: defaut(TYPES[type].champs) });

  /* ---------- affichage d'un bloc ; img(chemin, valeur) rend une adresse d'image ou '' ---------- */
  const tete = (d, defKicker) => `${L(d.kicker) || defKicker ? `<p class="sur-titre">${e(L(d.kicker) || defKicker)}</p>` : ''}${L(d.titre) ? `<h2>${e(L(d.titre))}</h2>` : ''}`;
  const RENDU = {
    lineup: (d, img) => `${tete(d)}<div class="bl-artistes">${(d.artistes || []).map(a => { const p = img('artistes.' + a._id + '.photo', a.photo), l = lienSur(a.lien);
      return `<${l ? `a href="${e(l)}"${ext(l)}` : 'div'} class="bl-artiste">${p ? `<img src="${e(p)}" alt="" loading="lazy">` : `<span class="bl-init">${initiales(a.nom)}</span>`}
        <span class="bl-art-txt"><strong>${e(a.nom)}</strong>${L(a.role) ? `<em>${e(L(a.role))}</em>` : ''}${a.horaire ? `<small>${e(a.horaire)}</small>` : ''}</span>${l ? '<i aria-hidden="true">↗</i>' : ''}</${l ? 'a' : 'div'}>`; }).join('')}</div>`,
    agenda: d => `${tete(d)}<div class="bl-dates">${(d.dates || []).map(x => { const l = lienSur(x.lien), et = M().etat[x.etat] || '';
      return `<div class="bl-date"><span class="bl-quand">${e(x.date)}</span><span class="bl-quoi"><strong>${e(L(x.nom))}</strong><small>${e(x.lieu)}</small></span>
        <span class="bl-etat bl-${e(x.etat)}">${e(et)}</span>${l && x.etat !== 'complet' ? `<a class="btn-tickets" href="${e(l)}"${ext(l)}>${e(M().tickets)}</a>` : ''}</div>`; }).join('')}</div>`,
    boutique: (d, img) => `${tete(d)}${L(d.intro) ? `<p class="bl-intro">${nl(L(d.intro))}</p>` : ''}<div class="bl-produits">${(d.produits || []).map(p => {
      const ph = img('produits.' + p._id + '.photo', p.photo), px = prixTxt(p.prix), epuise = p.stock !== null && p.stock !== '' && +p.stock <= 0, l = lienSur(p.lien);
      const tailles = String(p.tailles || '').split(',').map(s => s.trim()).filter(Boolean);
      let action;
      if (p.categorie === 'pack') action = l ? `<a class="btn-tickets" href="${e(l)}"${ext(l)}>${e(M().pack)}</a>` : '';
      else if (epuise) action = `<span class="bl-etat bl-complet">${e(M().soldout)}</span>`;
      else if (!px) action = `<span class="bl-etat">${e(M().soon)}</span>`;
      else action = `${tailles.length ? `<select class="bl-taille" aria-label="${e(M().size)}">${tailles.map(t => `<option>${e(t)}</option>`).join('')}</select>` : ''}<button type="button" class="btn-tickets bl-ajoute" data-produit="${e(p._id)}" data-nom="${e(L(p.nom))}" data-prix="${e(+p.prix)}">${e(M().add)}</button>`;
      return `<article class="bl-produit">${ph ? `<img src="${e(ph)}" alt="" loading="lazy">` : `<span class="bl-init">${initiales(L(p.nom))}</span>`}
        <div class="bl-prod-txt"><strong>${e(L(p.nom))}</strong><span>${e(px || (p.categorie === 'pack' ? '' : M().soon))}</span></div><div class="bl-prod-act">${action}</div></article>`; }).join('')}</div>
      ${L(d.conditions) ? `<p class="bl-note">${nl(L(d.conditions))}</p>` : ''}`,
    faq: d => `${tete(d)}<div class="bl-faq">${(d.questions || []).map(q => `<details><summary>${e(L(q.q))}</summary><p>${nl(L(q.r))}</p></details>`).join('')}</div>`,
    safe: d => `${tete(d)}<p class="bl-intro">${nl(L(d.texte))}</p>${L(d.contact) ? `<p class="bl-contact-safe"><small>${e(M().contact)}</small><strong>${e(L(d.contact))}</strong></p>` : ''}`,
    newsletter: d => `${tete(d)}<p class="bl-intro">${nl(L(d.texte))}</p><form class="bl-form" data-formulaire="newsletter" novalidate>
      <input type="email" name="email" required placeholder="${e(M().email)}" autocomplete="email" aria-label="${e(M().email)}">
      <label class="bl-case"><input type="checkbox" name="accord" required> <span>${e(L(d.consentement))}</span></label>
      <button class="btn-tickets" type="submit">${e(M().subscribe)}</button><p class="bl-retour" role="status"></p></form>`,
    reservation: d => `${tete(d)}<p class="bl-intro">${nl(L(d.texte))}</p><form class="bl-form bl-grille" data-formulaire="reservation" novalidate>
      <input name="nom" required placeholder="${e(M().name)} *" autocomplete="name"><input type="email" name="email" required placeholder="${e(M().email)} *" autocomplete="email">
      <input type="tel" name="telephone" placeholder="${e(M().phone)}" autocomplete="tel"><input type="date" name="date" aria-label="${e(M().date)}">
      <input type="number" name="personnes" min="1" max="100" placeholder="${e(M().people)}">
      <select name="type" aria-label="${e(M().type)}">${Object.entries(M().kinds).map(([k, v]) => `<option value="${k}">${e(v)}</option>`).join('')}</select>
      <textarea name="message" placeholder="${e(M().message)}"></textarea>
      <button class="btn-tickets" type="submit">${e(M().send)}</button><p class="bl-retour" role="status"></p></form>`,
    galerie: (d, img) => `${tete(d)}<div class="bl-galerie">${(d.photos || []).map(p => { const s = img('photos.' + p._id + '.photo', p.photo);
      return s ? `<figure><img src="${e(s)}" alt="${e(L(p.legende))}" loading="lazy">${L(p.legende) ? `<figcaption>${e(L(p.legende))}</figcaption>` : ''}</figure>` : ''; }).join('')}</div>`,
    video: (d, img) => { const s = img('fichier', d.fichier), l = lienSur(d.lien);
      return `${tete(d)}${s ? `<video class="bl-video" src="${e(s)}" controls playsinline preload="metadata"></video>` : ''}${l ? `<a class="bouton-pose" href="${e(l)}"${ext(l)}>${e(M().watch)} ↗</a>` : ''}`; },
    partenaires: (d, img) => `${tete(d)}<div class="bl-logos">${(d.logos || []).map(p => { const s = img('logos.' + p._id + '.logo', p.logo), l = lienSur(p.lien), c = s ? `<img src="${e(s)}" alt="${e(p.nom)}">` : `<span>${e(p.nom)}</span>`;
      return l ? `<a href="${e(l)}"${ext(l)}>${c}</a>` : `<div>${c}</div>`; }).join('')}</div>`,
    annonce: d => { const l = lienSur(d.lien), t = e(L(d.texte)); const tour = `<span>${t}</span><em>✦</em>`.repeat(6);
      return `<${l ? `a href="${e(l)}"${ext(l)}` : 'div'} class="bl-bandeau"><span class="bl-piste">${tour}${tour}</span></${l ? 'a' : 'div'}>`; },
    acces: d => `${tete(d)}<p class="bl-adresse">${e(d.adresse)}</p><p class="bl-intro">${nl(L(d.transports))}</p>${d.adresse ? `<a class="bouton-pose" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(d.adresse)}" target="_blank" rel="noopener">${e(M().map)} ↗</a>` : ''}`,
    contact: d => `${tete(d)}<p class="bl-intro">${nl(L(d.texte))}${/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email || '') ? ` <a href="mailto:${e(d.email)}">${e(d.email)}</a>` : ''}</p>
      <form class="bl-form bl-grille" data-formulaire="contact" novalidate><input name="nom" required placeholder="${e(M().name)} *" autocomplete="name"><input type="email" name="email" required placeholder="${e(M().email)} *" autocomplete="email">
      <textarea name="message" required placeholder="${e(M().message)} *"></textarea><button class="btn-tickets" type="submit">${e(M().send)}</button><p class="bl-retour" role="status"></p></form>`,
    vote: (d, img, b) => `${tete(d)}<p class="bl-intro">${nl(L(d.texte))}</p><div data-commu="vote" data-bloc="${e(b.id)}"></div>`,
    rencontres: (d, img, b) => `${tete(d)}<p class="bl-intro">${nl(L(d.texte))}</p><div data-commu="rencontres" data-bloc="${e(b.id)}"></div>`,
    texte: (d, img) => { const s = img('image', d.image), l = lienSur(d.lien);
      return `<div class="bl-libre${s ? ' avec-image' : ''}"><div>${tete(d)}<p class="bl-intro">${nl(L(d.texte))}</p>${L(d.bouton) && l ? `<a class="btn-tickets" href="${e(l)}"${ext(l)}>${e(L(d.bouton))}</a>` : ''}</div>${s ? `<img src="${e(s)}" alt="" loading="lazy">` : ''}</div>`; },
  };
  function rendu(bloc, img) {
    const f = RENDU[bloc.type];
    if (!f) return '';
    try { return f(bloc.d || {}, img, bloc); } catch (err) { console.warn('Bloc illisible', bloc.type, err); return ''; }
  }

  /* ---------- styles des blocs ---------- */
  const css = document.createElement('style');
  css.textContent = `
  .bloc h2{margin-bottom:28px}
  .bloc .bl-intro{max-width:720px;font-size:clamp(16px,1.6vw,19px);line-height:1.6;color:var(--creme);margin-bottom:22px}
  .bloc .bl-note{font-size:13px;color:var(--gris);margin-top:22px;line-height:1.5}
  .bl-artistes{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px}
  .bl-artiste{position:relative;display:flex;flex-direction:column;border-radius:20px;overflow:hidden;background:#140707;border:1px solid rgba(255,234,219,.1);color:inherit;text-decoration:none;transition:transform .4s,border-color .4s}
  .bl-artiste:hover{transform:translateY(-4px);border-color:var(--rouge)}
  .bl-artiste img,.bl-artiste .bl-init{width:100%;aspect-ratio:4/5;object-fit:cover;display:grid;place-items:center;background:radial-gradient(circle at 30% 20%,var(--rouge),#2a0606 70%);font:900 54px var(--titre);color:var(--creme)}
  .bl-art-txt{display:flex;flex-direction:column;gap:4px;padding:14px 16px 18px}
  .bl-art-txt strong{font:900 20px var(--titre);text-transform:uppercase}
  .bl-art-txt em{font-style:normal;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:var(--or)}
  .bl-art-txt small{color:var(--gris);font-size:14px}
  .bl-artiste i{position:absolute;top:12px;right:14px;font-style:normal;font-size:18px;background:rgba(7,4,4,.7);border-radius:50%;width:34px;height:34px;display:grid;place-items:center}
  .bl-dates{display:flex;flex-direction:column;border-top:1px solid rgba(255,234,219,.14)}
  .bl-date{display:grid;grid-template-columns:200px 1fr auto auto;gap:18px;align-items:center;padding:20px 0;border-bottom:1px solid rgba(255,234,219,.14)}
  .bl-quand{font:900 18px var(--titre);text-transform:uppercase;color:var(--or)}
  .bl-quoi{display:flex;flex-direction:column;gap:4px}.bl-quoi strong{font-size:18px}.bl-quoi small{color:var(--gris)}
  .bl-etat{font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:var(--gris);border:1px solid rgba(255,234,219,.25);border-radius:999px;padding:6px 12px;white-space:nowrap}
  .bl-etat.bl-last{color:var(--or);border-color:var(--or)}.bl-etat.bl-complet{color:#ff8a80;border-color:#ff8a80}
  .bl-produits{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:18px}
  .bl-produit{display:flex;flex-direction:column;border-radius:20px;overflow:hidden;background:#140707;border:1px solid rgba(255,234,219,.1)}
  .bl-produit img,.bl-produit .bl-init{width:100%;aspect-ratio:1;object-fit:cover;display:grid;place-items:center;background:radial-gradient(circle at 70% 20%,var(--or),var(--rouge) 45%,#2a0606 80%);font:900 48px var(--titre);color:var(--creme)}
  .bl-prod-txt{display:flex;justify-content:space-between;gap:10px;padding:16px 16px 0;font-size:16px}.bl-prod-txt strong{font-weight:700}.bl-prod-txt span{color:var(--or);white-space:nowrap}
  .bl-prod-act{display:flex;gap:8px;padding:14px 16px 16px;margin-top:auto;align-items:center;flex-wrap:wrap}
  .bl-prod-act .btn-tickets{flex:1;min-height:46px;font-size:14px}
  .bl-taille,.bl-form input,.bl-form select,.bl-form textarea{font:400 16px var(--texte);color:var(--creme);background:#1d0b0b;border:1px solid rgba(255,234,219,.22);border-radius:12px;padding:12px 14px;min-height:46px}
  .bl-form{display:flex;flex-wrap:wrap;gap:12px;max-width:760px}
  .bl-form input[type=email]{flex:1 1 260px}
  .bl-form .btn-tickets{min-height:50px;padding:0 26px}
  .bl-grille{display:grid;grid-template-columns:1fr 1fr}.bl-grille textarea,.bl-grille .btn-tickets,.bl-grille .bl-retour{grid-column:1/-1}.bl-grille textarea{min-height:110px}
  .bl-case{display:flex;gap:10px;align-items:flex-start;flex-basis:100%;font-size:14px;color:var(--gris);line-height:1.4}.bl-case input{min-height:0;width:20px;height:20px;flex:none;margin-top:1px}
  .bl-retour{flex-basis:100%;font-size:14px;color:var(--or);min-height:1em}
  .bl-faq{max-width:860px;border-top:1px solid rgba(255,234,219,.14)}
  .bl-faq details{border-bottom:1px solid rgba(255,234,219,.14)}
  .bl-faq summary{cursor:pointer;list-style:none;padding:20px 40px 20px 0;font-size:clamp(17px,1.8vw,21px);font-weight:700;position:relative}
  .bl-faq summary::-webkit-details-marker{display:none}
  .bl-faq summary::after{content:"+";position:absolute;right:6px;top:50%;transform:translateY(-50%);font:900 24px var(--titre);color:var(--or);transition:transform .3s}
  .bl-faq details[open] summary::after{transform:translateY(-50%) rotate(45deg)}
  .bl-faq p{padding:0 0 20px;color:var(--gris);line-height:1.6}
  .bl-contact-safe{display:inline-flex;flex-direction:column;gap:6px;padding:18px 22px;border-radius:16px;border:1px solid var(--rouge);background:rgba(255,42,31,.08)}.bl-contact-safe small{font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:var(--gris)}.bl-contact-safe strong{font-size:18px}
  .bl-galerie{columns:3 260px;column-gap:14px}.bl-galerie figure{break-inside:avoid;margin:0 0 14px;border-radius:16px;overflow:hidden;position:relative}
  .bl-galerie img{width:100%;display:block}.bl-galerie figcaption{position:absolute;left:0;right:0;bottom:0;padding:24px 14px 12px;background:linear-gradient(transparent,rgba(7,4,4,.85));font-size:13px}
  .bl-video{width:100%;max-height:80vh;border-radius:20px;background:#000;display:block;margin-bottom:18px}
  .bl-logos{display:flex;flex-wrap:wrap;gap:14px}.bl-logos>a,.bl-logos>div{display:grid;place-items:center;min-width:150px;min-height:90px;padding:16px 24px;border-radius:16px;border:1px solid rgba(255,234,219,.14);color:var(--creme);text-decoration:none;font:900 22px var(--titre);text-transform:uppercase}
  .bl-logos img{max-height:56px;max-width:160px;object-fit:contain}
  .bloc.bloc-annonce{padding:0}
  .bl-bandeau{display:block;overflow:hidden;background:var(--or);color:#1a0503;text-decoration:none;padding:16px 0;font:900 clamp(18px,2.4vw,30px) var(--titre);text-transform:uppercase;white-space:nowrap}
  .bl-piste{display:inline-flex;gap:28px;animation:bl-defile 26s linear infinite}.bl-piste em{font-style:normal}
  @keyframes bl-defile{to{transform:translateX(-50%)}}
  @media (prefers-reduced-motion:reduce){.bl-piste{animation-duration:80s}}
  .bl-adresse{font:900 clamp(20px,2.6vw,30px) var(--titre);text-transform:uppercase;margin-bottom:14px}
  .bl-libre{display:grid;gap:32px;align-items:center}.bl-libre.avec-image{grid-template-columns:1.1fr 1fr}.bl-libre img{width:100%;border-radius:22px;object-fit:cover;max-height:560px}
  .bl-panier-btn{position:fixed;right:16px;top:96px;z-index:60;display:none;align-items:center;gap:8px;min-height:46px;padding:0 18px;border-radius:999px;background:var(--or);color:#1a0503;font:900 14px var(--titre);letter-spacing:.08em;text-transform:uppercase;border:0;cursor:pointer;box-shadow:0 10px 30px rgba(0,0,0,.45)}
  .bl-panier-btn.visible{display:inline-flex}
  .bl-panier{position:fixed;top:0;right:0;bottom:0;width:min(400px,100vw);z-index:120;background:#120606;border-left:1px solid rgba(255,234,219,.15);transform:translateX(105%);transition:transform .35s cubic-bezier(.2,.7,.1,1);display:flex;flex-direction:column;color:var(--creme)}
  .bl-panier.ouvert{transform:none}
  .bl-panier header{position:static;display:flex;justify-content:space-between;align-items:center;padding:18px;border-bottom:1px solid rgba(255,234,219,.1);background:none}
  .bl-panier h4{font:900 18px var(--titre);text-transform:uppercase}
  .bl-panier .lignes{flex:1;overflow:auto;padding:8px 18px}
  .bl-panier .ligne-p{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:14px 0;border-bottom:1px solid rgba(255,234,219,.08)}
  .bl-panier .ligne-p small{display:block;color:var(--gris)}
  .bl-panier .pied-p{padding:18px 18px calc(18px + env(safe-area-inset-bottom));border-top:1px solid rgba(255,234,219,.1);display:flex;flex-direction:column;gap:12px}
  .bl-panier .tot{display:flex;justify-content:space-between;font-size:18px;font-weight:700}
  .bl-panier button.petit{background:none;border:1px solid rgba(255,234,219,.3);color:var(--creme);border-radius:999px;padding:6px 12px;cursor:pointer;font:600 12px var(--texte)}
  @media (max-width:960px){
    .bl-date{grid-template-columns:1fr auto;gap:8px 12px}.bl-date .bl-quoi{grid-column:1/-1;order:-1}.bl-date .btn-tickets{grid-column:1/-1}
    .bl-grille{grid-template-columns:1fr}.bl-libre.avec-image{grid-template-columns:1fr}
    .bl-artistes{grid-template-columns:repeat(2,1fr);gap:10px}.bl-art-txt strong{font-size:15px}
    .bl-produits{grid-template-columns:repeat(2,1fr);gap:10px}.bl-prod-txt{flex-direction:column;gap:4px;padding:12px 12px 0;font-size:14px}.bl-prod-act{padding:10px 12px 12px;flex-direction:column;align-items:stretch}.bl-prod-act .btn-tickets{font-size:12px;min-height:42px;padding:0 8px}.bl-taille{min-height:40px;padding:8px}.bl-produit img,.bl-produit .bl-init{font-size:32px}
    .bl-panier-btn{top:auto;bottom:calc(84px + env(safe-area-inset-bottom));right:auto;left:16px}}`;
  document.head.appendChild(css);

  /* ---------- panier (visiteur) ---------- */
  const CLE_PANIER = 'gasolina-panier';
  const lirePanier = () => { try { const p = JSON.parse(localStorage.getItem(CLE_PANIER) || '[]'); return Array.isArray(p) ? p : []; } catch (x) { return []; } };
  const ecrirePanier = p => { localStorage.setItem(CLE_PANIER, JSON.stringify(p)); majPanier(); };
  const btnPanier = Object.assign(document.createElement('button'), { type: 'button', className: 'bl-panier-btn' });
  const tiroir = Object.assign(document.createElement('aside'), { className: 'bl-panier' });
  tiroir.setAttribute('aria-label', 'Cart');
  document.body.append(btnPanier, tiroir);
  function majPanier() {
    const p = lirePanier(), n = p.reduce((s, x) => s + x.qte, 0), tot = p.reduce((s, x) => s + x.qte * x.prix, 0);
    btnPanier.textContent = `${M().cart} · ${n}`; btnPanier.classList.toggle('visible', n > 0);
    tiroir.innerHTML = `<header><h4>${e(M().cart)}</h4><button type="button" class="petit" data-ferme-panier>✕</button></header>
      <div class="lignes">${p.length ? p.map((x, i) => `<div class="ligne-p"><span>${e(x.nom)}${x.taille ? ` <small>${e(M().size)} ${e(x.taille)}</small>` : ''}<small>${x.qte} × ${e(prixTxt(x.prix))}</small></span><button type="button" class="petit" data-retire="${i}">${e(M().remove)}</button></div>`).join('') : `<p style="color:var(--gris);padding:18px 0">${e(M().empty)}</p>`}</div>
      <div class="pied-p"><div class="tot"><span>${e(M().total)}</span><span>${e(prixTxt(tot) || prixTxt(0))}</span></div>
      <button type="button" class="btn-tickets" data-paye ${p.length ? '' : 'disabled'}>${e(M().pay)}</button><p class="bl-retour" role="status"></p></div>`;
  }
  btnPanier.onclick = () => tiroir.classList.add('ouvert');
  tiroir.addEventListener('click', ev => {
    if (ev.target.closest('[data-ferme-panier]')) tiroir.classList.remove('ouvert');
    const r = ev.target.closest('[data-retire]'); if (r) { const p = lirePanier(); p.splice(+r.dataset.retire, 1); ecrirePanier(p); tiroir.classList.add('ouvert'); }
    if (ev.target.closest('[data-paye]')) {
      const p = lirePanier(); if (!p.length) return;
      if (G.recoit) G.recoit('commande', { articles: p, total: p.reduce((s, x) => s + x.qte * x.prix, 0) });
      ecrirePanier([]); tiroir.classList.add('ouvert');
      tiroir.querySelector('.pied-p .bl-retour').textContent = M().payDemo;
    }
  });
  document.addEventListener('click', ev => {
    const b = ev.target.closest('.bl-ajoute'); if (!b || document.body.classList.contains('adm-edition')) return;
    const sel = b.parentElement.querySelector('.bl-taille'), taille = sel ? sel.value : '';
    const p = lirePanier(), deja = p.find(x => x.id === b.dataset.produit && x.taille === taille);
    if (deja) deja.qte++; else p.push({ id: b.dataset.produit, nom: b.dataset.nom, prix: +b.dataset.prix || 0, taille, qte: 1 });
    ecrirePanier(p); tiroir.classList.add('ouvert');
  });
  /* ---------- formulaires (visiteur) ---------- */
  document.addEventListener('submit', ev => {
    const f = ev.target.closest('form[data-formulaire]'); if (!f) return;
    ev.preventDefault();
    const retour = f.querySelector('.bl-retour');
    const manque = [...f.querySelectorAll('[required]')].some(i => i.type === 'checkbox' ? !i.checked : !i.value.trim() || (i.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(i.value.trim())));
    if (manque) { retour.style.color = '#ff8a80'; retour.textContent = M().needed; return; }
    const donnees = {}; new FormData(f).forEach((v, k) => donnees[k] = String(v).slice(0, 2000));
    if (G.recoit) G.recoit(f.dataset.formulaire, donnees);
    f.reset(); retour.style.color = ''; retour.textContent = M().thanks;
  });

  const G = window.GasolinaBlocs = { TYPES, nouveau, nouvelId, defaut, rendu, majPanier, lienSur, recoit: null, langue: lang, echappe: e };
  majPanier();
})();
