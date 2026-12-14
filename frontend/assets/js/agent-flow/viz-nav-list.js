/**
 * Muter le HTML de liste visualisation (ajouter / retirer un élément).
 * EXPOSE : window.AgentVizNavList
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.AgentVizNavList = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function attrSel(value) {
    return String(value || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  }

  function escapeRe(value) {
    return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function listKindOf(html, host) {
    if (host && host.querySelector) {
      if (host.querySelector('.viz-tabs, [data-viz-list="tabs"]')) return 'tabs';
      if (host.querySelector('.viz-table, [data-viz-list="items"]')) return 'items';
    }
    var s = String(html || '');
    if (/data-viz-list="tabs"/.test(s) || /class="viz-tabs"/.test(s)) return 'tabs';
    if (/data-viz-list="items"/.test(s) || /class="viz-table"/.test(s)) return 'items';
    return 'cards';
  }

  function looksLikeAgentNodesPack(value) {
    var s = String(value == null ? '' : value).trim();
    if (!s) return false;
    return s.indexOf('"gdri-agent-nodes"') >= 0 || s.indexOf('{"type":"gdri-agent-nodes"') === 0;
  }

  function stripAgentNodesPack(html) {
    var s = String(html || '');
    if (!s || s.indexOf('gdri-agent-nodes') < 0) return s;
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
      return looksLikeAgentNodesPack(s) ? '' : s;
    }
    var wrap = document.createElement('div');
    wrap.innerHTML = s;
    function scrub(el) {
      if (!el || !el.childNodes) return;
      var nodes = Array.prototype.slice.call(el.childNodes);
      nodes.forEach(function (child) {
        if (child.nodeType === 3) {
          if (looksLikeAgentNodesPack(child.nodeValue)) child.parentNode.removeChild(child);
          return;
        }
        if (child.nodeType !== 1) return;
        var tag = String(child.tagName || '').toLowerCase();
        if (tag === 'script' && /\bviz-nav-state\b/.test(child.className || '')) return;
        if (tag === 'input' || tag === 'textarea') {
          if (looksLikeAgentNodesPack(child.value)) child.value = '';
          return;
        }
        if (looksLikeAgentNodesPack(child.textContent) && !child.querySelector('input, textarea, select, button')) {
          child.parentNode.removeChild(child);
          return;
        }
        scrub(child);
      });
    }
    scrub(wrap);
    return wrap.innerHTML;
  }

  function stripItemMarkup(html, id) {
    var v = escapeRe(id);
    var s = String(html || '');
    if (!id) return s;
    s = s.replace(new RegExp('<template\\b[^>]*\\bdata-viz-item-view="' + v + '"[^>]*>[\\s\\S]*?<\\/template>', 'gi'), '');
    s = s.replace(new RegExp('<button\\b[^>]*\\bdata-viz-item-id="' + v + '"[^>]*>[\\s\\S]*?<\\/button>', 'gi'), '');
    s = s.replace(new RegExp('<tr\\b[^>]*\\bdata-viz-item-id="' + v + '"[^>]*>[\\s\\S]*?<\\/tr>', 'gi'), '');
    return s;
  }

  function templateHtml(tpl) {
    if (!tpl) return '';
    if (tpl.content && typeof document !== 'undefined' && document.createElement) {
      var box = document.createElement('div');
      box.appendChild(tpl.content.cloneNode(true));
      return box.innerHTML;
    }
    return tpl.innerHTML || '';
  }

  function putEmpty(wrap, after) {
    if (wrap.querySelector('.viz-empty')) return;
    var empty = document.createElement('p');
    empty.className = 'viz-empty';
    empty.textContent = 'Aucun élément.';
    if (after && after.parentNode) after.parentNode.insertBefore(empty, after.nextSibling);
    else wrap.appendChild(empty);
  }

  function withoutDeletedItem(listHtml, spec) {
    var html = String(listHtml || '');
    var id = String((spec && spec.id) || '').trim();
    var hook = String((spec && spec.hook) || 'data').trim() || 'data';
    if (!id) return html;
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
      return stripItemMarkup(html, id);
    }
    var wrap = document.createElement('div');
    wrap.innerHTML = html;
    var sel = attrSel(id);
    wrap.querySelectorAll('[data-viz-item-id="' + sel + '"]').forEach(function (el) {
      el.remove();
    });
    wrap.querySelectorAll('template[data-viz-item-view="' + sel + '"]').forEach(function (el) {
      el.remove();
    });

    var nav = wrap.querySelector('.viz-tabs');
    if (nav) {
      var tabs = nav.querySelectorAll('.viz-tab');
      var panel = wrap.querySelector('[data-viz-panel]');
      if (!tabs.length) {
        if (panel) panel.innerHTML = '';
        putEmpty(wrap, nav);
      } else if (!nav.querySelector('.viz-tab.is-active')) {
        var next = tabs[0];
        next.classList.add('is-active');
        var nextId = next.getAttribute('data-viz-item-id') || '';
        if (panel) {
          var tpl = nextId
            ? wrap.querySelector('template[data-viz-item-view="' + attrSel(nextId) + '"]')
            : null;
          panel.innerHTML = templateHtml(tpl);
        }
      }
    }

    var cards = wrap.querySelector('.viz-cards');
    if (cards && !cards.querySelector('.viz-card-hit, [data-viz-nav]')) {
      var emptyC = document.createElement('p');
      emptyC.className = 'viz-empty';
      emptyC.textContent = 'Aucun élément.';
      if (cards.parentNode) cards.parentNode.replaceChild(emptyC, cards);
    }
    var tableWrap = wrap.querySelector('.viz-table-wrap');
    var tbody = wrap.querySelector('.viz-table tbody');
    if (tableWrap && tbody && !tbody.querySelector('tr')) {
      var emptyT = document.createElement('p');
      emptyT.className = 'viz-empty';
      emptyT.textContent = 'Aucun élément.';
      if (tableWrap.parentNode) tableWrap.parentNode.replaceChild(emptyT, tableWrap);
    }
    return stripAgentNodesPack(wrap.innerHTML);
  }

  function withCreatedItem(listHtml, spec) {
    var html = String(listHtml || '');
    var id = String((spec && spec.id) || '').trim();
    var title = String((spec && spec.title) || 'Nouvel élément').trim() || 'Nouvel élément';
    if (looksLikeAgentNodesPack(title)) title = 'Nouvel élément';
    var hook = String((spec && spec.hook) || 'data').trim() || 'data';
    var formHtml = String((spec && spec.formHtml) || '');
    var src = (spec && spec.values) || {};
    var logo = String(src.logo || src.logoUrl || src.image || '').trim();
    var kind = listKindOf(html, null);
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') return html;
    var wrap = document.createElement('div');
    wrap.innerHTML = html;

    if (kind === 'tabs' || wrap.querySelector('.viz-tabs, [data-viz-list="tabs"]')) {
      wrap.querySelectorAll('.viz-tab').forEach(function (tab) {
        tab.classList.remove('is-active');
      });
      var nav = wrap.querySelector('.viz-tabs');
      if (!nav) {
        nav = document.createElement('nav');
        nav.className = 'viz-tabs';
        nav.setAttribute('aria-label', 'Éléments');
        wrap.appendChild(nav);
      }
      var tabBtn = document.createElement('button');
      tabBtn.type = 'button';
      tabBtn.className = 'viz-tab viz-tab-new is-active';
      tabBtn.setAttribute('data-viz-nav', 'tab');
      tabBtn.setAttribute('data-viz-hook', hook);
      if (id) tabBtn.setAttribute('data-viz-item-id', id);
      tabBtn.textContent = title;
      nav.appendChild(tabBtn);
      var panel = wrap.querySelector('[data-viz-panel]');
      if (!panel) {
        panel = document.createElement('div');
        panel.className = 'viz-tab-panel';
        panel.setAttribute('data-viz-panel', hook);
        wrap.appendChild(panel);
      }
      if (formHtml) panel.innerHTML = formHtml;
      if (id && formHtml) {
        var tpl = document.createElement('template');
        tpl.setAttribute('data-viz-item-view', id);
        tpl.innerHTML = formHtml;
        wrap.appendChild(tpl);
      }
      return wrap.innerHTML;
    }

    var cards = wrap.querySelector('.viz-cards');
    if (kind === 'items' || wrap.querySelector('.viz-table')) {
      var tbody = wrap.querySelector('.viz-table tbody');
      if (tbody) {
        var tr = document.createElement('tr');
        tr.className = 'viz-row-hit viz-row-hit-new';
        tr.setAttribute('data-viz-nav', 'item');
        tr.setAttribute('data-viz-hook', hook);
        if (id) tr.setAttribute('data-viz-item-id', id);
        var heads = wrap.querySelectorAll('.viz-table thead th');
        var n = heads.length || 1;
        for (var i = 0; i < n; i += 1) {
          var td = document.createElement('td');
          td.textContent = i === 0 ? title : '';
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      }
      return wrap.innerHTML;
    }

    if (!cards) {
      var empty = wrap.querySelector('.viz-empty');
      cards = document.createElement('div');
      cards.className = 'viz-cards';
      if (empty && empty.parentNode) empty.parentNode.replaceChild(cards, empty);
      else wrap.appendChild(cards);
    }
    var card = document.createElement('button');
    card.type = 'button';
    card.className = 'viz-card-hit viz-card-hit-new';
    card.setAttribute('data-viz-nav', 'item');
    card.setAttribute('data-viz-hook', hook);
    if (id) card.setAttribute('data-viz-item-id', id);
    card.innerHTML = (logo
      ? '<img class="viz-card-logo" src="' + escapeHtml(logo) + '" alt="">'
      : '<span class="viz-card-mark">' + escapeHtml((title.slice(0, 1) || '?').toUpperCase()) + '</span>')
      + '<span class="viz-card-title">' + escapeHtml(title) + '</span>';
    cards.appendChild(card);
    return wrap.innerHTML;
  }

  function withUpdatedItem(listHtml, spec) {
    var html = String(listHtml || '');
    var id = String((spec && spec.id) || '').trim();
    var title = String((spec && spec.title) || '').trim();
    var formHtml = String((spec && spec.formHtml) || '');
    if (!id) return html;
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
      return html;
    }
    var wrap = document.createElement('div');
    wrap.innerHTML = html;
    var sel = attrSel(id);
    wrap.querySelectorAll('.viz-tab[data-viz-item-id="' + sel + '"]').forEach(function (tab) {
      if (title) tab.textContent = title;
    });
    if (title && !wrap.querySelector('.viz-tab[data-viz-item-id="' + sel + '"]')) {
      var activeTab = wrap.querySelector('.viz-tab.is-active');
      if (activeTab) activeTab.textContent = title;
    }
    wrap.querySelectorAll('.viz-card-hit[data-viz-item-id="' + sel + '"] .viz-card-title').forEach(function (el) {
      if (title) el.textContent = title;
    });
    wrap.querySelectorAll('.viz-card-hit[data-viz-item-id="' + sel + '"] .viz-card-mark').forEach(function (el) {
      if (title) el.textContent = (title.slice(0, 1) || '?').toUpperCase();
    });
    var tr = wrap.querySelector('tr[data-viz-item-id="' + sel + '"]');
    if (tr && title) {
      var td = tr.querySelector('td');
      if (td) td.textContent = title;
    }
    var tpl = wrap.querySelector('template[data-viz-item-view="' + sel + '"]');
    if (tpl && formHtml) tpl.innerHTML = formHtml;
    var panel = wrap.querySelector('[data-viz-panel]');
    var active = wrap.querySelector('.viz-tab.is-active');
    if (panel && formHtml && active && active.getAttribute('data-viz-item-id') === id) {
      panel.innerHTML = formHtml;
    }
    return wrap.innerHTML;
  }

  function retitleItem(scope, spec) {
    if (!scope || !scope.querySelectorAll) return;
    var id = String((spec && spec.id) || '').trim();
    var title = String((spec && spec.title) || '').trim();
    if (!title) return;
    var matched = false;
    scope.querySelectorAll('.viz-tab, [data-viz-nav="tab"]').forEach(function (tab) {
      if (id && String(tab.getAttribute('data-viz-item-id') || '') === id) {
        tab.textContent = title;
        matched = true;
      }
    });
    if (!matched) {
      var active = scope.querySelector('.viz-tab.is-active');
      if (active) active.textContent = title;
    }
    if (id) {
      scope.querySelectorAll('.viz-card-hit[data-viz-item-id="' + attrSel(id) + '"] .viz-card-title').forEach(function (el) {
        el.textContent = title;
      });
    }
  }

  return {
    listKindOf: listKindOf,
    looksLikeAgentNodesPack: looksLikeAgentNodesPack,
    stripAgentNodesPack: stripAgentNodesPack,
    stripItemMarkup: stripItemMarkup,
    withCreatedItem: withCreatedItem,
    withUpdatedItem: withUpdatedItem,
    retitleItem: retitleItem,
    withoutDeletedItem: withoutDeletedItem
  };
});
