/* NeoSPHERE : petits comportements. Rien ici n'est indispensable : sans ce script, la page reste complète. */
(function () {
  'use strict';
  var h = document.documentElement;

  /* Menus (panneau Prestations, menu du téléphone) : ce sont des popovers natifs.
     Échap, clic à côté et ouverture au clavier sont gérés par le navigateur, sans ce script. */
  var natif = Object.prototype.hasOwnProperty.call(HTMLElement.prototype, 'popover');
  var ouvert = function (p) { try { return p.matches(':popover-open'); } catch (e) { return p.classList.contains('ouvert'); } };
  var etat = function (p, b, o) { if (b) b.setAttribute('aria-expanded', o ? 'true' : 'false'); };
  var declencheur = function (p) { return document.querySelector('[popovertarget="' + p.id + '"]'); };
  Array.prototype.forEach.call(document.querySelectorAll('[popovertarget]'), function (b) { b.setAttribute('aria-expanded', 'false'); });

  if (natif) {
    /* L'état annoncé aux lecteurs d'écran suit l'ouverture réelle */
    document.addEventListener('toggle', function (e) {
      if (e.target && e.target.hasAttribute && e.target.hasAttribute('popover')) etat(e.target, declencheur(e.target), e.newState === 'open');
    }, true);
  } else {
    /* Navigateur ancien sans popover : même comportement à la main, en peu de lignes */
    var fermerTout = function () {
      Array.prototype.forEach.call(document.querySelectorAll('[popover].ouvert'), function (p) {
        p.classList.remove('ouvert'); etat(p, declencheur(p), false);
      });
    };
    Array.prototype.forEach.call(document.querySelectorAll('[popovertarget]'), function (b) {
      var p = document.getElementById(b.getAttribute('popovertarget'));
      if (!p) return;
      b.addEventListener('click', function () {
        var o = !p.classList.contains('ouvert');
        fermerTout();
        if (o) { p.classList.add('ouvert'); etat(p, b, true); }
      });
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fermerTout(); });
    document.addEventListener('click', function (e) { if (!e.target.closest('[popover],[popovertarget]')) fermerTout(); });
  }

  /* Un lien d'ancre de la même page referme le panneau. Un lien vers une autre page le laisse tel quel :
     la transition entre pages se charge de le faire disparaître avec l'ancienne page. */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[popover] a');
    if (!a || (a.getAttribute('href') || '').charAt(0) !== '#') return;
    var p = a.closest('[popover]');
    if (natif) { try { p.hidePopover(); } catch (x) { /* déjà fermé */ } }
    else { p.classList.remove('ouvert'); etat(p, declencheur(p), false); }
  });

  /* Retour en arrière : une page restaurée depuis la mémoire du navigateur ne rouvre pas de panneau */
  addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    Array.prototype.forEach.call(document.querySelectorAll('[popover]'), function (p) {
      if (natif) { try { p.hidePopover(); } catch (x) { /* déjà fermé */ } } else { p.classList.remove('ouvert'); }
      etat(p, declencheur(p), false);
    });
  });

  /* Panneau Prestations : aperçu au survol, à la souris seulement. Un clic le fixe ouvert, Échap le ferme. */
  var li = document.querySelector('.nav__presta');
  var panneau = document.getElementById('prestations');
  var bouton = li && li.querySelector('.nav__declencheur');
  if (natif && li && panneau && bouton && window.matchMedia) {
    var souris = matchMedia('(hover: hover) and (pointer: fine)');
    var apercu = false, minuteur = 0;
    li.addEventListener('pointerenter', function (e) {
      if (e.pointerType === 'touch' || !souris.matches) return;
      clearTimeout(minuteur);
      if (ouvert(panneau)) return;
      minuteur = setTimeout(function () {
        try { panneau.showPopover(); apercu = true; } catch (x) { /* non disponible */ }
      }, 90);
    });
    li.addEventListener('pointerleave', function () {
      clearTimeout(minuteur);
      if (!apercu) return;
      minuteur = setTimeout(function () {
        if (apercu && ouvert(panneau)) { try { panneau.hidePopover(); } catch (x) { /* déjà fermé */ } }
        apercu = false;
      }, 160);
    });
    bouton.addEventListener('click', function (e) {
      if (apercu) { apercu = false; clearTimeout(minuteur); e.preventDefault(); }
    });
    panneau.addEventListener('toggle', function (e) { if (e.newState === 'closed') apercu = false; });
    /* Un clic dans le panneau (le « + » d'une prestation, par exemple) le garde ouvert, même si la souris en sort */
    panneau.addEventListener('click', function () { apercu = false; clearTimeout(minuteur); });
    /* Le focus quitte l'élément de liste : on referme, pour qu'un Tab ne laisse pas le panneau ouvert derrière soi */
    li.addEventListener('focusout', function (e) {
      if (e.relatedTarget && !li.contains(e.relatedTarget) && ouvert(panneau)) { try { panneau.hidePopover(); } catch (x) { /* déjà fermé */ } }
    });
  }

  /* Un lien vers une prestation ou une question ouvre aussi son panneau */
  var ouvrirCible = function (hash) {
    if (!hash || hash.length < 2) return;
    var el = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (el && el.tagName === 'DETAILS') el.open = true;
  };
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (a) ouvrirCible(a.getAttribute('href'));
  });
  addEventListener('hashchange', function () { ouvrirCible(location.hash); });
  ouvrirCible(location.hash);

  /* Repli du parcours : un navigateur sans défilement natif reçoit --p (0 à 1), même formule que .parcours en CSS */
  var parcours = document.querySelector('.parcours');
  var scene = document.querySelector('.scene');
  /* Les scènes des pages de service (.demontage) suivent la même règle : leur propre --p, de 0 à 1 sur leur hauteur */
  var suivis = [];
  if (parcours && scene) suivis.push({ section: parcours, cible: scene, cle: '__progression' });
  var demontage = document.querySelector('.demontage');
  var cadre = document.querySelector('.demontage__scene');
  if (demontage && cadre) suivis.push({ section: demontage, cible: cadre, cle: '__progressionScene' });
  if (h.classList.contains('scrub') && suivis.length) {
    var ticking = false;
    var progression = function () {
      ticking = false;
      suivis.forEach(function (s) {
        var total = s.section.offsetHeight - window.innerHeight;
        var p = total > 0 ? Math.min(1, Math.max(0, -s.section.getBoundingClientRect().top / total)) : 0;
        s.cible.style.setProperty('--p', p.toFixed(4));
        window[s.cle] = p;
      });
    };
    var demander = function () { if (!ticking) { ticking = true; requestAnimationFrame(progression); } };
    addEventListener('scroll', demander, { passive: true });
    addEventListener('resize', demander);
    progression();
  }

  /* Barre d'appel du téléphone : visible une fois le parcours passé, cachée devant le dernier appel */
  var barre = document.querySelector('.barre');
  var contact = document.getElementById('contact');
  if (barre && parcours && 'IntersectionObserver' in window) {
    var passe = false, finale = false;
    var maj = function () { barre.classList.toggle('visible', passe && !finale); };
    new IntersectionObserver(function (es) {
      var r = es[0].boundingClientRect;
      passe = !es[0].isIntersecting && r.bottom < 0;
      maj();
    }).observe(parcours);
    if (contact) {
      new IntersectionObserver(function (es) { finale = es[0].isIntersecting; maj(); }, { threshold: 0.35 }).observe(contact);
    }
  } else if (barre) {
    barre.classList.add('visible');
  }

  /* Assistant : le script (la base de réponses et le moteur) ne se télécharge qu'au premier clic sur le lanceur.
     Il ne fait aucune requête, ne garde rien : la conversation disparaît avec la page. */
  var lanceur = document.querySelector('.bot-lanceur');
  var bot = document.getElementById('bot');
  if (lanceur && bot) {
    var demande = false;
    lanceur.addEventListener('click', function () {
      if (demande) return;
      demande = true;
      bot.hidden = false;
      lanceur.setAttribute('aria-expanded', 'true');
      var s = document.createElement('script');
      s.src = 'assistant.js';
      s.onload = function () { if (window.NeoAssistant) window.NeoAssistant.init(bot, lanceur); };
      s.onerror = function () {
        var m = bot.querySelector('.bot__charge span');
        if (m) m.textContent = 'L’assistant n’a pas pu se charger.';
        demande = false;
      };
      document.head.appendChild(s);
    });
    var fermerChargement = bot.querySelector('.bot__fermer');
    if (fermerChargement) fermerChargement.addEventListener('click', function () {
      if (!window.NeoAssistant || !bot.querySelector('.bot-msg')) { bot.hidden = true; lanceur.setAttribute('aria-expanded', 'false'); demande = false; lanceur.focus(); }
    });
  }

  /* Composeur de message : le cas choisi complète le texte du lien WhatsApp.
     Tout reste dans la page : rien n'est envoyé au site, ni enregistré, ni mémorisé. */
  var cta = document.getElementById('ecrire');
  var composeur = document.querySelector('.composeur');
  if (cta && composeur) {
    var debutMessage = "Bonjour NeoSPHERE, je vous écris depuis votre site. Voici mon besoin : ";
    composeur.addEventListener('change', function (e) {
      var choix = e.target;
      if (!choix || choix.name !== 'cas') return;
      var suite = choix.getAttribute('data-message') || 'Voici mon besoin : ';
      cta.href = 'https://wa.me/24174939052?text=' + encodeURIComponent(debutMessage + suite);
    });
  }
})();
