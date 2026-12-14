/**
 * FICHIER : modules/gderpi/frontend/assets/js/shared/renderSuiviContact.js
 * RÔLE : Nom du contact et bouton Détail (téléphone, e-mail) sur devis, commandes et BL.
 */

(function initGderpiRenderSuiviContact(global) {
  'use strict';

  function esc(value) {
    return global.GderpiEscape.escapeHtml(value);
  }

  function telHref(raw) {
    const compact = String(raw || '').replace(/[^\d+]/g, '');
    return compact ? 'tel:' + compact : '';
  }

  function readContact(doc) {
    return {
      nom: String(doc?.contactNom || '').trim(),
      fonction: String(doc?.contactFonction || '').trim(),
      service: String(doc?.contactService || '').trim(),
      tel: String(doc?.contactTelephone || doc?.telephone || '').trim(),
      email: String(doc?.contactEmail || doc?.email || '').trim()
    };
  }

  function hasContact(contact) {
    return Boolean(contact.nom || contact.fonction || contact.service || contact.tel || contact.email);
  }

  function buttonAttrs(contact) {
    return ' data-contact-nom="' + esc(contact.nom) + '"' +
      ' data-contact-fonction="' + esc(contact.fonction) + '"' +
      ' data-contact-service="' + esc(contact.service) + '"' +
      ' data-contact-tel="' + esc(contact.tel) + '"' +
      ' data-contact-email="' + esc(contact.email) + '"';
  }

  function renderDetailButton(contact) {
    return '<button type="button" class="btn btn-outline btn-sm gderpi-contact-detail-btn"' +
      buttonAttrs(contact) + '>Détail</button>';
  }

  function renderSuiviContact(doc, opts) {
    const contact = readContact(doc);
    const buttonOnly = Boolean(opts && opts.buttonOnly);
    if (!hasContact(contact)) {
      return buttonOnly ? '' : '<span class="text-muted">—</span>';
    }
    const name = !buttonOnly && contact.nom
      ? '<span class="gderpi-suivi-contact__name">' + esc(contact.nom) + '</span>'
      : '';
    return '<div class="gderpi-suivi-contact">' + name + renderDetailButton(contact) + '</div>';
  }

  function renderSuiviContactCell(doc) {
    return '<td class="gderpi-suivi-contact-cell" onclick="event.stopPropagation()" ondblclick="event.stopPropagation()">' +
      renderSuiviContact(doc) + '</td>';
  }

  let pop = null;
  let openBtn = null;

  function closeDetail() {
    if (pop) pop.hidden = true;
    openBtn = null;
  }

  function detailBody(btn) {
    const nom = btn.getAttribute('data-contact-nom') || '';
    const fonction = btn.getAttribute('data-contact-fonction') || '';
    const service = btn.getAttribute('data-contact-service') || '';
    const tel = btn.getAttribute('data-contact-tel') || '';
    const email = btn.getAttribute('data-contact-email') || '';
    const role = [fonction, service].filter(Boolean).join(' · ');
    const lines = [];
    if (nom) lines.push('<strong class="gderpi-contact-detail-pop__name">' + esc(nom) + '</strong>');
    if (role) lines.push('<span class="gderpi-contact-detail-pop__role">' + esc(role) + '</span>');
    if (tel) {
      lines.push('<div>Tél. <a href="' + esc(telHref(tel)) + '">' + esc(tel) + '</a></div>');
    }
    if (email) {
      lines.push('<div>E-mail <a href="mailto:' + esc(email) + '">' + esc(email) + '</a></div>');
    }
    if (!tel && !email) {
      lines.push('<div class="text-muted">Aucun téléphone ni e-mail enregistré.</div>');
    }
    return lines.join('');
  }

  function placePop(btn) {
    const rect = btn.getBoundingClientRect();
    const width = pop.offsetWidth || 240;
    const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - width - 8));
    let top = rect.bottom + 6;
    if (top + pop.offsetHeight > window.innerHeight - 8) {
      top = Math.max(8, rect.top - pop.offsetHeight - 6);
    }
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
  }

  function openDetail(btn) {
    if (!pop) return;
    pop.innerHTML = detailBody(btn);
    pop.hidden = false;
    placePop(btn);
    openBtn = btn;
  }

  function onDocumentClick(ev) {
    const btn = ev.target.closest && ev.target.closest('.gderpi-contact-detail-btn');
    if (btn) {
      ev.preventDefault();
      ev.stopPropagation();
      if (openBtn === btn) closeDetail();
      else openDetail(btn);
      return;
    }
    if (pop && !pop.hidden && ev.target.closest && ev.target.closest('.gderpi-contact-detail-pop')) return;
    closeDetail();
  }

  function bindDetailPopover() {
    if (pop) return;
    pop = document.createElement('div');
    pop.className = 'gderpi-contact-detail-pop';
    pop.hidden = true;
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Détail du contact');
    document.body.appendChild(pop);
    document.addEventListener('click', onDocumentClick, true);
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') closeDetail();
    });
    window.addEventListener('scroll', closeDetail, true);
    window.addEventListener('resize', closeDetail);
  }

  bindDetailPopover();

  function syncDetailButton(btn, doc) {
    if (!btn) return;
    const contact = readContact(doc);
    if (!hasContact(contact)) {
      btn.hidden = true;
      return;
    }
    btn.hidden = false;
    btn.setAttribute('data-contact-nom', contact.nom);
    btn.setAttribute('data-contact-fonction', contact.fonction);
    btn.setAttribute('data-contact-service', contact.service);
    btn.setAttribute('data-contact-tel', contact.tel);
    btn.setAttribute('data-contact-email', contact.email);
  }

  global.GderpiSuiviContact = { renderSuiviContact, renderSuiviContactCell, syncDetailButton };
})(window);
