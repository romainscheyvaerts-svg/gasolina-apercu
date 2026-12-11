/* =====================================================================
   Comptes membres et communauté (DÉMO, maquette).
   - « Continuer avec Google » : sur le vrai site, connexion Google (Supabase Auth). Ici, la démo
     demande un prénom et un e-mail, sans mot de passe, et rien ne quitte l'appareil.
   - Acheteur reconnu : sur le vrai site, l'e-mail du compte doit correspondre à un achat Xceed
     [À CONFIRMER : accès aux ventes Xceed]. Ici, une case simule cet achat.
   - Votes (salle, ville, pays) ouverts aux membres connectés.
   - Mur des rencontres : réservé aux acheteurs ; un message privé ne s'ouvre que si les deux
     acceptent ; bloquer et signaler à tout moment ; modération par l'admin.
   Plusieurs comptes peuvent être créés sur le même appareil pour tester les deux côtés.
   ===================================================================== */
(() => {
  'use strict';
  const D = window.GasolinaDemo, B = window.GasolinaBlocs;
  if (!D || !B) return;
  const e = D.echappe;
  const CLE_MOI = 'gasolina-membre';
  const vide = () => ({ membres: [], votes: {}, propositions: {}, posts: [], demandes: [], messages: [], bloques: [], signalements: [] });
  let C = vide();
  const charge = async () => { const v = await D.lit('communaute'); C = Object.assign(vide(), v && typeof v === 'object' ? v : {}); };
  const sauve = () => D.ecrit('communaute', C);
  const id = () => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const moi = () => C.membres.find(m => m.id === localStorage.getItem(CLE_MOI) && !m.supprime) || null;
  const membre = i => C.membres.find(m => m.id === i);
  const bloque = (a, b) => C.bloques.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  const es = () => B.langue() === 'es';
  const W = k => (es() ? ES : EN)[k];
  const EN = { compte: 'Account', google: 'Continue with Google', demoLogin: 'Demo: on the real site this opens Google sign-in. Here, pick a first name and an email to test — nothing leaves this device.',
    prenom: 'First name', email: 'Email', achat: 'Simulate a ticket bought on Xceed with this email', entrer: 'Sign in', annuler: 'Cancel', deco: 'Sign out', changer: 'Switch account (demo)',
    acheteur: 'Ticket holder ✓', pasAcheteur: 'No ticket found for this email yet', connecteVote: 'Sign in to vote', proposer: 'Suggest', propPh: 'Your idea…', votes: 'votes', vote1: 'vote',
    reserve: 'Only for people who bought a ticket.', connecteMur: 'Sign in to post or answer', soiree: 'Party', postPh: 'Red jacket, near the booth around 2am, we danced to Gasolina…', publier: 'Post',
    cEtaitMoi: "It was me · write", signaler: 'Report', signale: 'Reported. The team will review it.', demandeEnvoyee: 'Request sent. Chat opens if they accept.', aucunPost: 'No message yet for this party.',
    messages: 'Messages', demandesRecues: 'Requests', accepter: 'Accept', refuser: 'Decline', attente: 'Waiting for an answer', ecrire: 'Write a message…', envoyer: 'Send', bloquer: 'Block',
    bloqueOk: 'Blocked. You will no longer see each other.', aucuneConv: 'No conversation yet.', court: 'Write at least a few words.', idem: 'Same email as an existing account: signed in to it.', motDemande: 'Your message (optional)', mails: 'Email me about the next parties (unsubscribe anytime).' };
  const ES = { compte: 'Cuenta', google: 'Continuar con Google', demoLogin: 'Demo: en la web real esto abre el acceso con Google. Aquí, elige un nombre y un email para probar — nada sale de este dispositivo.',
    prenom: 'Nombre', email: 'Email', achat: 'Simular una entrada comprada en Xceed con este email', entrer: 'Entrar', annuler: 'Cancelar', deco: 'Cerrar sesión', changer: 'Cambiar de cuenta (demo)',
    acheteur: 'Con entrada ✓', pasAcheteur: 'Aún no hay entrada con este email', connecteVote: 'Entra para votar', proposer: 'Proponer', propPh: 'Tu idea…', votes: 'votos', vote1: 'voto',
    reserve: 'Solo para quienes compraron entrada.', connecteMur: 'Entra para publicar o responder', soiree: 'Fiesta', postPh: 'Chaqueta roja, cerca de la cabina sobre las 2, bailamos Gasolina…', publier: 'Publicar',
    cEtaitMoi: 'Era yo · escribir', signaler: 'Denunciar', signale: 'Denunciado. El equipo lo revisará.', demandeEnvoyee: 'Solicitud enviada. El chat se abre si acepta.', aucunPost: 'Aún no hay mensajes para esta fiesta.',
    messages: 'Mensajes', demandesRecues: 'Solicitudes', accepter: 'Aceptar', refuser: 'Rechazar', attente: 'Esperando respuesta', ecrire: 'Escribe un mensaje…', envoyer: 'Enviar', bloquer: 'Bloquear',
    bloqueOk: 'Bloqueado. Ya no os veréis.', aucuneConv: 'Aún no hay conversaciones.', court: 'Escribe al menos unas palabras.', idem: 'Mismo email que una cuenta existente: has entrado en ella.', motDemande: 'Tu mensaje (opcional)', mails: 'Avísame por email de las próximas fiestas (baja cuando quieras).' };

  /* ---------- styles ---------- */
  const css = document.createElement('style');
  css.textContent = `
  .cm-compte{min-width:44px;height:40px;padding:0 12px;border-radius:999px;border:1px solid rgba(255,234,219,.3);background:rgba(255,234,219,.06);color:var(--creme);font:700 12px var(--texte);letter-spacing:.1em;text-transform:uppercase;cursor:pointer;position:relative}
  .cm-compte .pastille{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;border-radius:9px;background:var(--rouge);color:#fff;font-size:11px;display:none;place-items:center;padding:0 4px}
  .cm-compte .pastille.visible{display:grid}
  .cm-fond{position:fixed;inset:0;z-index:125;background:rgba(0,0,0,.6);display:none}.cm-fond.ouvert{display:block}
  .cm-modale{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:127;width:min(420px,calc(100vw - 32px));background:#120606;border:1px solid rgba(255,234,219,.2);border-radius:20px;padding:24px;display:none;flex-direction:column;gap:12px;color:var(--creme)}
  .cm-modale.ouvert{display:flex}
  .cm-modale h4,.cm-tiroir h4{font:900 18px var(--titre);text-transform:uppercase}
  .cm-modale p,.cm-tiroir p.note{font-size:13px;color:var(--gris);line-height:1.5}
  .cm-modale input[type=text],.cm-modale input[type=email],.cm-champ{font:400 16px var(--texte);color:var(--creme);background:#1d0b0b;border:1px solid rgba(255,234,219,.22);border-radius:12px;padding:12px 14px;min-height:46px;width:100%}
  .cm-google{display:flex;align-items:center;justify-content:center;gap:10px;min-height:50px;border-radius:999px;background:#fff;color:#1f1f1f;font:600 15px var(--texte);border:0;cursor:pointer}
  .cm-google svg{width:20px;height:20px}
  .cm-case{display:flex;gap:10px;align-items:flex-start;font-size:14px;color:var(--gris)}.cm-case input{width:20px;height:20px;flex:none}
  .cm-btn{min-height:44px;padding:0 18px;border-radius:999px;border:1px solid rgba(255,234,219,.3);background:rgba(255,234,219,.06);color:var(--creme);font:600 13px var(--texte);cursor:pointer}
  .cm-btn.plein{background:var(--or);border-color:var(--or);color:#1a0503}
  .cm-btn.petit{min-height:32px;padding:0 12px;font-size:12px}
  .cm-tiroir{position:fixed;top:0;right:0;bottom:0;width:min(420px,100vw);z-index:126;background:#120606;border-left:1px solid rgba(255,234,219,.15);transform:translateX(105%);transition:transform .35s cubic-bezier(.2,.7,.1,1);display:flex;flex-direction:column;color:var(--creme)}
  .cm-tiroir.ouvert{transform:none}
  .cm-tiroir header{position:static;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:18px;border-bottom:1px solid rgba(255,234,219,.1);background:none}
  .cm-tiroir .corps{flex:1;overflow:auto;padding:18px;display:flex;flex-direction:column;gap:16px}
  .cm-carte{border:1px solid rgba(255,234,219,.14);border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:10px}
  .cm-carte small{color:var(--gris);font-size:12px}
  .cm-bulles{display:flex;flex-direction:column;gap:6px;max-height:260px;overflow:auto}
  .cm-bulle{max-width:85%;padding:8px 12px;border-radius:14px;background:rgba(255,234,219,.08);font-size:14px;line-height:1.4;align-self:flex-start}
  .cm-bulle.moi{align-self:flex-end;background:var(--rouge);color:#fff}
  .cm-ligne{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  .cm-statut{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--or)}
  .cm-vote{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px}
  .cm-q{border:1px solid rgba(255,234,219,.14);border-radius:20px;padding:18px;display:flex;flex-direction:column;gap:10px;background:#140707}
  .cm-q h3{font:900 18px var(--titre);text-transform:uppercase;margin-bottom:4px}
  .cm-opt{position:relative;display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:46px;padding:0 14px;border-radius:12px;border:1px solid rgba(255,234,219,.18);background:none;color:var(--creme);font:500 15px var(--texte);cursor:pointer;overflow:hidden;text-align:left}
  .cm-opt i{position:absolute;left:0;top:0;bottom:0;background:rgba(255,42,31,.28);z-index:0;transition:width .5s}
  .cm-opt span,.cm-opt b{position:relative;z-index:1}.cm-opt b{font-size:13px;color:var(--gris)}
  .cm-opt.choisi{border-color:var(--or)}.cm-opt.choisi b{color:var(--or)}
  .cm-mur{display:flex;flex-direction:column;gap:16px;max-width:860px}
  .cm-form{display:flex;flex-direction:column;gap:10px;border:1px solid rgba(255,234,219,.14);border-radius:20px;padding:18px;background:#140707}
  .cm-form textarea{min-height:90px;font:400 16px var(--texte);color:var(--creme);background:#1d0b0b;border:1px solid rgba(255,234,219,.22);border-radius:12px;padding:12px 14px;resize:vertical}
  .cm-form select{font:400 16px var(--texte);color:var(--creme);background:#1d0b0b;border:1px solid rgba(255,234,219,.22);border-radius:12px;padding:12px 14px;min-height:46px}
  .cm-post{border-bottom:1px solid rgba(255,234,219,.12);padding:16px 0;display:flex;flex-direction:column;gap:8px}
  .cm-post p{font-size:17px;line-height:1.5}
  .cm-post small{color:var(--gris)}
  .cm-retour{font-size:14px;color:var(--or);min-height:1em}
  .cm-invite{display:flex;flex-direction:column;align-items:flex-start;gap:12px;padding:20px;border-radius:20px;border:1px dashed rgba(255,234,219,.3)}
  .cm-compte svg{width:18px;height:18px;vertical-align:middle}.cm-compte .txt{margin-left:6px}
  @media (max-width:960px){.cm-compte{width:40px;min-width:40px;padding:0;display:grid;place-items:center}.cm-compte .txt{display:none}}`;
  document.head.appendChild(css);

  const G_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M45 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.8-2 5.1-4.4 6.7v5.5h7.1C42.6 36.9 45 31.2 45 24.5z"/><path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.2-9H4.5v5.7C8.1 41.1 15.5 46 24 46z"/><path fill="#FBBC05" d="M11.8 28.3c-.4-1.3-.7-2.8-.7-4.3s.3-3 .7-4.3V14H4.5C3 17 2 20.4 2 24s1 7 2.5 10l7.3-5.7z"/><path fill="#EA4335" d="M24 10.8c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.2 29.9 2 24 2 15.5 2 8.1 6.9 4.5 14l7.3 5.7c1.7-5.2 6.5-8.9 12.2-8.9z"/></svg>';

  /* ---------- interface : bouton Compte, fenêtre de connexion, tiroir du compte ---------- */
  const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'cm-compte' });
  const droite = document.querySelector('header .droite');
  if (droite) droite.insertBefore(btn, droite.querySelector('.langues') || droite.firstChild);
  const fond = Object.assign(document.createElement('div'), { className: 'cm-fond' });
  const modale = Object.assign(document.createElement('div'), { className: 'cm-modale' });
  modale.setAttribute('role', 'dialog'); modale.setAttribute('aria-modal', 'true');
  const tiroir = Object.assign(document.createElement('aside'), { className: 'cm-tiroir' });
  document.body.append(fond, modale, tiroir);
  const fermeTout = () => { modale.classList.remove('ouvert'); tiroir.classList.remove('ouvert'); fond.classList.remove('ouvert'); };
  fond.onclick = fermeTout;

  function majBouton() {
    const m = moi(), n = m ? enAttentePour(m.id).length + nonLus(m.id) : 0;
    const icone = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>';
    btn.innerHTML = `${m ? `<b style="font:900 15px var(--titre)">${e(m.prenom.slice(0, 1).toUpperCase())}</b>` : icone + `<span class="txt">${e(W('compte'))}</span>`}<span class="pastille${n ? ' visible' : ''}">${n}</span>`;
    btn.setAttribute('aria-label', m ? W('compte') + ' · ' + m.prenom : W('compte'));
  }
  const enAttentePour = mid => C.demandes.filter(d => d.a === mid && d.etat === 'attente' && !bloque(d.de, d.a));
  const nonLus = mid => C.messages.filter(x => x.pour === mid && !x.lu).length;
  btn.onclick = () => { if (moi()) ouvreCompte(); else ouvreConnexion(); };

  function ouvreConnexion(retour) {
    modale.innerHTML = `<h4>${e(W('compte'))}</h4>
      <button type="button" class="cm-google" data-google>${G_SVG}${e(W('google'))}</button>
      <div data-demo hidden style="display:flex;flex-direction:column;gap:10px">
        <p>${e(W('demoLogin'))}</p>
        <input type="text" id="cm-prenom" placeholder="${e(W('prenom'))}" autocomplete="given-name" maxlength="40">
        <input type="email" id="cm-email" placeholder="${e(W('email'))}" autocomplete="email" maxlength="120">
        <label class="cm-case"><input type="checkbox" id="cm-mails"> <span>${e(W('mails'))}</span></label>
        <label class="cm-case"><input type="checkbox" id="cm-achat"> <span>${e(W('achat'))}</span></label>
        <p class="cm-retour" id="cm-err" style="color:#ff8a80"></p>
        <div class="cm-ligne"><button type="button" class="cm-btn" data-annule>${e(W('annuler'))}</button><button type="button" class="cm-btn plein" data-entre style="flex:1">${e(W('entrer'))}</button></div>
      </div>`;
    modale.classList.add('ouvert'); fond.classList.add('ouvert');
    modale.querySelector('[data-google]').onclick = () => { modale.querySelector('[data-demo]').hidden = false; modale.querySelector('[data-demo]').style.display = 'flex'; modale.querySelector('#cm-prenom').focus(); };
    modale.querySelector('[data-annule]').onclick = fermeTout;
    modale.querySelector('[data-entre]').onclick = async () => {
      const prenom = modale.querySelector('#cm-prenom').value.trim(), email = modale.querySelector('#cm-email').value.trim().toLowerCase();
      const err = modale.querySelector('#cm-err');
      if (!prenom || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { err.textContent = W('prenom') + ' + ' + W('email'); return; }
      await charge();
      let m = C.membres.find(x => x.email === email && !x.supprime);
      if (m) { err.style.color = ''; }
      else { m = { id: id(), prenom: prenom.slice(0, 40), email, acheteur: false, bloque: false, cree: new Date().toISOString() }; C.membres.push(m); }
      if (modale.querySelector('#cm-achat').checked) m.acheteur = true;
      if (modale.querySelector('#cm-mails').checked) m.mails = { oui: true, date: new Date().toISOString(), source: 'inscription' };
      m.langue = B.langue();
      localStorage.setItem(CLE_MOI, m.id);
      await sauve(); fermeTout(); toutMaj();
      if (retour) retour();
    };
  }

  function ouvreCompte() {
    const m = moi(); if (!m) return ouvreConnexion();
    const convs = C.demandes.filter(d => (d.de === m.id || d.a === m.id) && !bloque(d.de, d.a));
    const autre = d => membre(d.de === m.id ? d.a : d.de);
    tiroir.innerHTML = `<header><h4>${e(m.prenom)}</h4><button type="button" class="cm-btn petit" data-ferme>✕</button></header>
      <div class="corps">
        <div class="cm-carte"><span class="cm-statut">${e(m.acheteur ? W('acheteur') : W('pasAcheteur'))}</span><small>${e(m.email)}</small>
          <label class="cm-case"><input type="checkbox" data-mails ${m.mails && m.mails.oui ? 'checked' : ''}> <span>${e(W('mails'))}</span></label>
          <div class="cm-ligne"><button type="button" class="cm-btn petit" data-deco>${e(W('deco'))}</button><button type="button" class="cm-btn petit" data-changer>${e(W('changer'))}</button></div></div>
        <h4>${e(W('messages'))}</h4>
        ${convs.length ? convs.map(d => {
          const o = autre(d); if (!o) return '';
          const post = C.posts.find(p => p.id === d.post);
          const msgs = C.messages.filter(x => x.conv === d.id);
          let corps = '';
          if (d.etat === 'attente' && d.a === m.id) corps = `<div class="cm-ligne"><button type="button" class="cm-btn petit plein" data-accepte="${d.id}">${e(W('accepter'))}</button><button type="button" class="cm-btn petit" data-refuse="${d.id}">${e(W('refuser'))}</button></div>`;
          else if (d.etat === 'attente') corps = `<small>${e(W('attente'))}</small>`;
          else if (d.etat === 'acceptee') corps = `<div class="cm-bulles">${msgs.map(x => `<div class="cm-bulle${x.de === m.id ? ' moi' : ''}">${e(x.texte)}</div>`).join('')}</div>
            <div class="cm-ligne"><input class="cm-champ" data-msg="${d.id}" placeholder="${e(W('ecrire'))}" maxlength="500" style="flex:1"><button type="button" class="cm-btn petit plein" data-envoie="${d.id}">${e(W('envoyer'))}</button></div>`;
          else return '';
          return `<div class="cm-carte"><div class="cm-ligne" style="justify-content:space-between"><strong>${e(o.prenom)}</strong>
              <span class="cm-ligne"><button type="button" class="cm-btn petit" data-signale-membre="${o.id}">${e(W('signaler'))}</button><button type="button" class="cm-btn petit" data-bloque="${o.id}">${e(W('bloquer'))}</button></span></div>
            ${post ? `<small>« ${e(post.texte.slice(0, 120))} » · ${e(post.soiree)}</small>` : ''}${d.mot ? `<small>${e(d.mot)}</small>` : ''}${corps}</div>`;
        }).join('') : `<p class="note">${e(W('aucuneConv'))}</p>`}
      </div>`;
    C.messages.forEach(x => { if (x.pour === m.id) x.lu = true; });
    sauve(); majBouton();
    tiroir.classList.add('ouvert'); fond.classList.add('ouvert');
  }
  tiroir.addEventListener('click', async ev => {
    const b = ev.target.closest('button'); if (!b) return;
    const m = moi();
    if (b.dataset.ferme !== undefined) return fermeTout();
    if (b.dataset.deco !== undefined) { localStorage.removeItem(CLE_MOI); fermeTout(); return toutMaj(); }
    if (b.dataset.changer !== undefined) { localStorage.removeItem(CLE_MOI); fermeTout(); toutMaj(); return ouvreConnexion(); }
    if (!m || m.bloque) return;
    if (b.dataset.accepte || b.dataset.refuse) { const d = C.demandes.find(x => x.id === (b.dataset.accepte || b.dataset.refuse) && x.a === m.id); if (d) d.etat = b.dataset.accepte ? 'acceptee' : 'refusee'; }
    if (b.dataset.envoie) {
      const champ = tiroir.querySelector(`[data-msg="${CSS.escape(b.dataset.envoie)}"]`), t = champ.value.trim();
      const d = C.demandes.find(x => x.id === b.dataset.envoie && x.etat === 'acceptee' && (x.de === m.id || x.a === m.id));
      if (!t || !d || bloque(d.de, d.a)) return;
      C.messages.push({ id: id(), conv: d.id, de: m.id, pour: d.de === m.id ? d.a : d.de, texte: t.slice(0, 500), date: new Date().toISOString(), lu: false });
    }
    if (b.dataset.bloque) { C.bloques.push([m.id, b.dataset.bloque]); }
    if (b.dataset.signaleMembre) { C.signalements.push({ id: id(), par: m.id, type: 'membre', ref: b.dataset.signaleMembre, date: new Date().toISOString() }); b.textContent = '✓'; b.disabled = true; await sauve(); return; }
    await sauve(); ouvreCompte(); toutMaj(true);
  });
  tiroir.addEventListener('change', async ev => {
    const c = ev.target.closest('[data-mails]'); const m = moi(); if (!c || !m) return;
    m.mails = { oui: c.checked, date: new Date().toISOString(), source: c.checked ? 'compte' : 'désinscription' };
    await sauve();
  });
  tiroir.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.dataset.msg) { const b = tiroir.querySelector(`[data-envoie="${CSS.escape(ev.target.dataset.msg)}"]`); if (b) b.click(); } });

  /* ---------- blocs « vote » et « mur des rencontres » ---------- */
  // Un redessin (après un enregistrement, un changement de langue…) ne doit jamais effacer ce que le visiteur est en train d'écrire.
  const cleChamp = c => {
    const z = c.closest('[data-commu]'); if (!z) return null;
    const n = c.dataset.prop !== undefined ? 'prop:' + c.dataset.prop : c.dataset.mot !== undefined ? 'mot:' + c.dataset.mot
      : c.hasAttribute('data-texte') ? 'texte' : c.hasAttribute('data-soiree') ? 'soiree' : null;
    return n ? (z.dataset.bloc || '') + '|' + n : null;
  };
  function hydrate() {
    const valeurs = {}; let focus = null;
    document.querySelectorAll('[data-commu] input, [data-commu] textarea, [data-commu] select').forEach(c => {
      const k = cleChamp(c); if (!k) return;
      valeurs[k] = c.value;
      if (c === document.activeElement) { focus = { k }; try { focus.deb = c.selectionStart; focus.fin = c.selectionEnd; } catch (x) { /* select */ } }
    });
    dessine();
    document.querySelectorAll('[data-commu] input, [data-commu] textarea, [data-commu] select').forEach(c => {
      const k = cleChamp(c); if (!k || valeurs[k] === undefined) return;
      if (c.tagName === 'SELECT') { if ([...c.options].some(o => o.value === valeurs[k])) c.value = valeurs[k]; } else c.value = valeurs[k];
      if (focus && focus.k === k) { c.focus({ preventScroll: true }); try { if (focus.deb != null) c.setSelectionRange(focus.deb, focus.fin); } catch (x) { /* select */ } }
    });
  }
  function dessine() {
    const m = moi();
    document.querySelectorAll('[data-commu="vote"]').forEach(z => {
      const bloc = trouveBloc(z.dataset.bloc); if (!bloc) return;
      z.innerHTML = `<div class="cm-vote">${(bloc.d.questions || []).map(q => {
        const cle = bloc.id + ':' + q._id;
        const opts = [...new Set(String(q.options || '').split(',').map(s => s.trim()).filter(Boolean).concat((C.propositions[cle] || []).filter(p => !p.masque).map(p => p.texte)))];
        const v = C.votes[cle] || {}, valides = Object.entries(v).filter(([mid]) => { const x = membre(mid); return x && !x.bloque && !x.supprime; });
        const total = valides.length, compte = o => valides.filter(([, c]) => c === o).length, mien = m ? v[m.id] : null;
        return `<div class="cm-q"><h3>${e(q.q ? (es() ? q.q.es || q.q.en : q.q.en) : '')}</h3>
          ${opts.map(o => { const n = compte(o), pc = total ? Math.round(n * 100 / total) : 0;
            return `<button type="button" class="cm-opt${mien === o ? ' choisi' : ''}" data-vote="${e(cle)}" data-option="${e(o)}"><i style="width:${m ? pc : 0}%"></i><span>${e(o)}</span><b>${m ? pc + ' %' : ''}</b></button>`; }).join('')}
          <small style="color:var(--gris)">${total} ${e(total === 1 ? W('vote1') : W('votes'))}</small>
          ${m && q.propositions === 'oui' ? `<div class="cm-ligne"><input class="cm-champ" data-prop="${e(cle)}" placeholder="${e(W('propPh'))}" maxlength="40" style="flex:1"><button type="button" class="cm-btn petit" data-propose="${e(cle)}">${e(W('proposer'))}</button></div>` : ''}
          ${!m ? `<button type="button" class="cm-btn plein" data-connecte>${e(W('connecteVote'))}</button>` : ''}</div>`; }).join('')}</div>`;
    });
    document.querySelectorAll('[data-commu="rencontres"]').forEach(z => {
      const bloc = trouveBloc(z.dataset.bloc); if (!bloc) return;
      const soirees = String(bloc.d.soirees || '').split(',').map(s => s.trim()).filter(Boolean);
      const posts = C.posts.filter(p => p.bloc === bloc.id && !p.masque && !(m && bloque(m.id, p.auteur)) && !(membre(p.auteur) || {}).bloque).sort((a, b) => b.date.localeCompare(a.date));
      let haut;
      if (!m) haut = `<div class="cm-invite"><p>${e(W('reserve'))}</p><button type="button" class="cm-btn plein" data-connecte>${e(W('connecteMur'))}</button></div>`;
      else if (!m.acheteur) haut = `<div class="cm-invite"><p>${e(W('reserve'))}</p><span class="cm-statut">${e(W('pasAcheteur'))}</span></div>`;
      else haut = `<div class="cm-form"><select data-soiree aria-label="${e(W('soiree'))}">${soirees.map(s => `<option>${e(s)}</option>`).join('')}</select>
        <textarea data-texte maxlength="280" placeholder="${e(W('postPh'))}"></textarea>
        <div class="cm-ligne"><button type="button" class="cm-btn plein" data-publie="${e(bloc.id)}">${e(W('publier'))}</button><span class="cm-retour" data-retour></span></div></div>`;
      z.innerHTML = `<div class="cm-mur">${haut}<div>${posts.length ? posts.map(p => {
        const a = membre(p.auteur) || { prenom: '?' }, dejaDemande = m && C.demandes.some(d => d.post === p.id && d.de === m.id);
        return `<div class="cm-post"><small>${e(p.soiree)} · ${e(a.prenom)}</small><p>${e(p.texte)}</p>
          ${m && m.acheteur && p.auteur !== m.id ? `<div class="cm-ligne">${dejaDemande ? `<small>${e(W('demandeEnvoyee'))}</small>` : `<input class="cm-champ" data-mot="${e(p.id)}" placeholder="${e(W('motDemande'))}" maxlength="200" style="flex:1;min-width:180px"><button type="button" class="cm-btn petit plein" data-repond="${e(p.id)}">${e(W('cEtaitMoi'))}</button>`}
            <button type="button" class="cm-btn petit" data-signale-post="${e(p.id)}">${e(W('signaler'))}</button></div>` : ''}</div>`; }).join('') : `<p style="color:var(--gris)">${e(W('aucunPost'))}</p>`}</div></div>`;
    });
  }
  const trouveBloc = bid => (D.blocs ? D.blocs() : []).find(b => b.id === bid);
  document.addEventListener('click', async ev => {
    if (document.body.classList.contains('adm-edition')) return;
    const b = ev.target.closest('[data-commu] button'); if (!b) return;
    if (b.dataset.connecte !== undefined) return ouvreConnexion();
    if (!moi()) return ouvreConnexion();
    await charge();
    const m = moi(); if (!m || m.bloque) return;
    if (b.dataset.vote) { (C.votes[b.dataset.vote] = C.votes[b.dataset.vote] || {})[m.id] = b.dataset.option; }
    if (b.dataset.propose) {
      const ch = b.parentElement.querySelector('[data-prop]'), t = ch.value.trim().slice(0, 40);
      if (!t) return;
      const l = C.propositions[b.dataset.propose] = C.propositions[b.dataset.propose] || [];
      if (!l.some(p => p.texte.toLowerCase() === t.toLowerCase())) l.push({ texte: t, par: m.id, date: new Date().toISOString() });
      (C.votes[b.dataset.propose] = C.votes[b.dataset.propose] || {})[m.id] = t;
      ch.value = '';
    }
    if (b.dataset.publie && m.acheteur) {
      const z = b.closest('.cm-form'), t = z.querySelector('[data-texte]').value.trim();
      if (t.length < 10) { z.querySelector('[data-retour]').textContent = W('court'); return; }
      C.posts.push({ id: id(), bloc: b.dataset.publie, auteur: m.id, soiree: z.querySelector('[data-soiree]').value.slice(0, 120), texte: t.slice(0, 280), date: new Date().toISOString() });
      z.querySelector('[data-texte]').value = '';
    }
    if (b.dataset.repond && m.acheteur) {
      const p = C.posts.find(x => x.id === b.dataset.repond);
      if (p && p.auteur !== m.id && !C.demandes.some(d => d.post === p.id && d.de === m.id)) {
        const mot = (b.parentElement.querySelector('[data-mot]') || {}).value || '';
        C.demandes.push({ id: id(), post: p.id, de: m.id, a: p.auteur, mot: mot.trim().slice(0, 200), etat: 'attente', date: new Date().toISOString() });
      }
    }
    if (b.dataset.signalePost) { C.signalements.push({ id: id(), par: m.id, type: 'post', ref: b.dataset.signalePost, date: new Date().toISOString() }); }
    await sauve(); toutMaj(true);
    if (b.dataset.signalePost) { const nb = document.querySelector(`[data-signale-post="${CSS.escape(b.dataset.signalePost)}"]`); if (nb) { nb.textContent = W('signale'); nb.disabled = true; } }
  });

  /* ---------- modération (admin) ---------- */
  const barre = document.querySelector('.adm-barre');
  if (barre) {
    const bb = Object.assign(document.createElement('button'), { className: 'adm-b', textContent: 'Communauté' });
    bb.dataset.action = 'communaute';
    barre.insertBefore(bb, barre.querySelector('[data-action="sauvegarde"]'));
    bb.addEventListener('click', () => moderation());
  }
  async function moderation() {
    await charge();
    const nomM = i => (membre(i) || { prenom: '?' }).prenom;
    const sig = C.signalements.filter(s => !s.traite);
    D.ouvrePanneau('Communauté', `<p class="note">Démo : seuls les comptes créés sur CET appareil apparaissent. Sur le vrai site : comptes Google, acheteurs reconnus par leur e-mail Xceed, signalements envoyés à l'admin par e-mail.</p>
      <h5 style="font:700 12px var(--texte);letter-spacing:.14em;color:var(--or)">SIGNALEMENTS (${sig.length})</h5>
      ${sig.length ? sig.map(s => { const p = s.type === 'post' ? C.posts.find(x => x.id === s.ref) : null;
        return `<div class="adm-demande"><small>${e(new Date(s.date).toLocaleString('fr-BE'))} · par ${e(nomM(s.par))}</small>${s.type === 'post' ? 'Message : « ' + e(p ? p.texte : '(effacé)') + ' »' : 'Membre : ' + e(nomM(s.ref))}
          <div style="display:flex;gap:6px;margin-top:6px">${p ? `<button class="adm-b" data-masque-post="${e(p.id)}" data-sig="${e(s.id)}">Masquer le message</button>` : ''}${s.type === 'membre' ? `<button class="adm-b" data-bloque-membre="${e(s.ref)}" data-sig="${e(s.id)}">Bloquer le membre</button>` : ''}<button class="adm-b" data-ignore="${e(s.id)}">Ignorer</button></div></div>`; }).join('') : '<p class="note">Aucun signalement.</p>'}
      <h5 style="font:700 12px var(--texte);letter-spacing:.14em;color:var(--or)">MEMBRES (${C.membres.filter(x => !x.supprime).length})</h5>
      ${C.membres.filter(x => !x.supprime).map(x => `<div class="adm-demande"><small>${e(x.email)} · ${x.acheteur ? 'acheteur' : 'sans ticket'}${x.bloque ? ' · BLOQUÉ' : ''}</small>${e(x.prenom)}
        <div style="display:flex;gap:6px;margin-top:6px"><button class="adm-b" data-acheteur="${e(x.id)}">${x.acheteur ? 'Retirer « acheteur »' : 'Marquer acheteur'}</button><button class="adm-b" data-bloque-membre="${e(x.id)}">${x.bloque ? 'Débloquer' : 'Bloquer'}</button></div></div>`).join('') || '<p class="note">Aucun membre.</p>'}
      <h5 style="font:700 12px var(--texte);letter-spacing:.14em;color:var(--or)">MESSAGES DU MUR (${C.posts.length})</h5>
      ${C.posts.map(p => `<div class="adm-demande"><small>${e(p.soiree)} · ${e(nomM(p.auteur))}${p.masque ? ' · MASQUÉ' : ''}</small>${e(p.texte)}
        <div style="margin-top:6px"><button class="adm-b" data-masque-post="${e(p.id)}">${p.masque ? 'Réafficher' : 'Masquer'}</button></div></div>`).join('') || '<p class="note">Aucun message.</p>'}`,
      [['Fermer', async () => D.fermePanneau(), 'plein']]);
    D.panneau.querySelector('.adm-corps').onclick = async ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.masquePost) { const p = C.posts.find(x => x.id === b.dataset.masquePost); if (p) p.masque = b.dataset.sig ? true : !p.masque; }
      if (b.dataset.bloqueMembre) { const x = membre(b.dataset.bloqueMembre); if (x) x.bloque = b.dataset.sig ? true : !x.bloque; }
      if (b.dataset.acheteur) { const x = membre(b.dataset.acheteur); if (x) x.acheteur = !x.acheteur; }
      const s = C.signalements.find(x => x.id === (b.dataset.sig || b.dataset.ignore)); if (s) s.traite = true;
      await sauve(); toutMaj(true); moderation();
    };
  }

  function toutMaj() { majBouton(); hydrate(); }
  window.GasolinaCommu = { hydrate: () => { majBouton(); hydrate(); } };
  charge().then(toutMaj).catch(err => console.warn('Communauté (démo) :', err));
})();
