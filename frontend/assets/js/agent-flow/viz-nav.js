/**
 * Navigation visualisation : clic card / onglet, formulaire vide (créer),
 * valider Créer = insert, Sauver = update, Supprimer. Pas d’API collection ici.
 */
(function (global) {
  function parseState(root) {
    if (!root) return null;
    if (root._vizNavState && typeof root._vizNavState === 'object') return root._vizNavState;
    var el = root.querySelector && root.querySelector('.viz-nav-state');
    if (!el) return null;
    try {
      var state = JSON.parse(el.textContent || '{}');
      root._vizNavState = state;
      return state;
    } catch (_) {
      return null;
    }
  }

  function hookHost(root, hook) {
    if (!root) return null;
    var name = String(hook || 'data').trim();
    return root.querySelector('[data-hook="' + name + '"]') || root;
  }

  function navFor(state, hook) {
    if (!state) return null;
    if (state.hooks && hook && state.hooks[hook]) return state.hooks[hook];
    if (state.hook && (!hook || state.hook === hook)) return state;
    if (state.views) return state;
    return null;
  }

  function itemViewHtml(root, host, views, itemId) {
    var id = String(itemId || '');
    if (views && views.items && views.items[id]) return views.items[id];
    var scope = host || root;
    if (!scope || !scope.querySelectorAll) return '';
    var found = '';
    scope.querySelectorAll('template[data-viz-item-view]').forEach(function (tpl) {
      if (!found && tpl.getAttribute('data-viz-item-view') === id) found = tpl.innerHTML || '';
    });
    return found;
  }

  function setHookHtml(host, html) {
    if (!host) return;
    var stateEl = host.querySelector(':scope > .viz-nav-state');
    var styleEl = host.querySelector(':scope > style');
    var next = html || '';
    if (typeof listApi().stripAgentNodesPack === 'function') next = listApi().stripAgentNodesPack(next);
    host.innerHTML = next;
    if (styleEl && !host.querySelector(':scope > style')) host.insertBefore(styleEl, host.firstChild);
    if (stateEl && !host.querySelector('.viz-nav-state')) host.appendChild(stateEl);
  }

  function collectForm(form) {
    if (!form) return {};
    var values = {};
    var pack = typeof listApi().looksLikeAgentNodesPack === 'function'
      ? listApi().looksLikeAgentNodesPack
      : function () { return false; };
    var els = form.querySelectorAll('[name], [data-setting], [data-atelier-field]');
    els.forEach(function (el) {
      var key = el.getAttribute('data-setting') || el.getAttribute('data-atelier-field') || el.getAttribute('name');
      if (!key) return;
      if (el.type === 'checkbox') {
        if (el.getAttribute('data-multiple') === '1') {
          if (!Array.isArray(values[key])) values[key] = [];
          if (el.checked) values[key].push(el.value);
          return;
        }
        values[key] = !!el.checked;
        return;
      }
      if (el.getAttribute('data-table') === '1') {
        if (!Array.isArray(values[key])) values[key] = [];
        var cell = String(el.value || '').trim();
        if (cell && !pack(cell)) values[key].push(cell);
        return;
      }
      if (pack(el.value)) return;
      values[key] = el.value;
    });
    return values;
  }

  function markLive(root) {
    if (root && root.setAttribute) root.setAttribute('data-viz-live', '1');
  }

  function flash(host, text, kind) {
    if (!host || !text) return;
    if (typeof listApi().looksLikeAgentNodesPack === 'function'
      && listApi().looksLikeAgentNodesPack(text)) return;
    var old = host.querySelector('.viz-crud-msg');
    if (old) old.remove();
    var el = document.createElement('p');
    el.className = 'viz-crud-msg' + (kind === 'err' ? ' is-err' : '');
    el.textContent = text;
    var slot = host.querySelector('.viz-form-flash');
    if (slot) {
      slot.appendChild(el);
      return;
    }
    var bar = host.querySelector('.viz-crud-bar');
    if (bar && bar.parentNode) bar.parentNode.insertBefore(el, bar.nextSibling);
    else host.insertBefore(el, host.firstChild);
  }

  function setBusy(btn, on) {
    if (!btn) return;
    if (on) {
      btn.classList.add('is-busy');
      btn.setAttribute('disabled', 'disabled');
      return;
    }
    btn.classList.remove('is-busy');
    btn.removeAttribute('disabled');
  }

  function collectionWriteOf(res) {
    var steps = (res && res.run && res.run.steps) || [];
    for (var i = steps.length - 1; i >= 0; i -= 1) {
      var o = steps[i] && steps[i].output;
      if (o && o.provider === 'collection' && o.success && o.elementId) return o;
    }
    var items = (res && res.progress && res.progress.items) || [];
    for (var j = items.length - 1; j >= 0; j -= 1) {
      var p = items[j] && items[j].preview;
      if (!p || !p.elementId || !(p.writeMode || p.provider === 'collection')) continue;
      return {
        provider: 'collection',
        success: p.success !== false,
        elementId: p.elementId,
        id: p.elementId,
        values: p.values || null,
        items: p.items || [],
        writeMode: p.writeMode || null
      };
    }
    return null;
  }

  function fillApi() {
    return global.AgentVizNavFill || {};
  }

  function pagesApi() {
    return global.AgentVizNavPages || {};
  }

  function listApi() {
    return global.AgentVizNavList || {};
  }

  function persistNavState(root, state) {
    if (root) root._vizNavState = state;
    var stateEl = root && root.querySelector && root.querySelector('.viz-nav-state');
    if (!stateEl) return;
    try { stateEl.textContent = JSON.stringify(state); } catch (err) { /* ignore */ }
  }

  function itemViewFromCreate(createHtml, values, itemId, title, hook) {
    var wrap = document.createElement('div');
    wrap.innerHTML = String(createHtml || '');
    var sheet = wrap.querySelector('.viz-item') || wrap;
    if (sheet.setAttribute) {
      sheet.setAttribute('data-viz-mode', 'edit');
      sheet.setAttribute('data-viz-item', itemId || '');
    }
    var form = wrap.querySelector('[data-viz-form="item"]');
    if (form) form.setAttribute('data-viz-item-id', itemId || '');
    var h2 = wrap.querySelector('.viz-item-title');
    if (h2) h2.textContent = title || 'Nouvel élément';
    var kicker = wrap.querySelector('.viz-form-kicker');
    if (kicker) kicker.textContent = 'Fiche';
    if (form && typeof fillApi().fillForm === 'function') fillApi().fillForm(form, values);
    var createBtn = wrap.querySelector('[data-viz-crud="create"]');
    if (createBtn) {
      createBtn.setAttribute('data-viz-crud', 'save');
      createBtn.setAttribute('data-viz-item-id', itemId || '');
      createBtn.textContent = 'Sauver';
    }
    var end = wrap.querySelector('.viz-crud-end');
    if (end && itemId && !wrap.querySelector('[data-viz-crud="delete"]')) {
      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'viz-btn viz-btn-danger';
      del.setAttribute('data-viz-crud', 'delete');
      del.setAttribute('data-viz-hook', hook || 'data');
      del.setAttribute('data-viz-item-id', itemId);
      del.textContent = 'Supprimer';
      end.insertBefore(del, createBtn || end.firstChild);
    }
    return wrap.innerHTML;
  }

  function bind(root, opts) {
    if (!root || root._vizNavBound) return;
    root._vizNavBound = true;
    var options = opts || {};
    var busy = false;

    root.addEventListener('submit', function (ev) {
      var form = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-viz-form')
        ? ev.target
        : (ev.target && ev.target.closest && ev.target.closest('[data-viz-form]'));
      if (!form) return;
      ev.preventDefault();
      var scope = form.closest('.viz-item') || form.parentNode || root;
      var modeEl = form.closest && form.closest('[data-viz-mode]');
      var mode = (modeEl && modeEl.getAttribute('data-viz-mode')) || '';
      var goBtn = scope && scope.querySelector && (
        (mode === 'create'
          ? scope.querySelector('[data-viz-crud="create"]')
          : scope.querySelector('[data-viz-crud="save"]'))
        || scope.querySelector('[data-viz-crud="create"]')
        || scope.querySelector('[data-viz-crud="save"]')
      );
      if (goBtn && !busy) goBtn.click();
    }, true);

    root.addEventListener('click', function (ev) {
      var addBtn = ev.target.closest && ev.target.closest('[data-table-add]');
      if (addBtn) {
        ev.preventDefault();
        if (typeof fillApi().addTableRow === 'function') fillApi().addTableRow(addBtn);
        return;
      }
      var rmBtn = ev.target.closest && ev.target.closest('[data-table-remove]');
      if (rmBtn) {
        ev.preventDefault();
        var row = rmBtn.closest('.viz-table-row');
        if (row && row.parentNode) row.parentNode.removeChild(row);
        return;
      }
      var crudBtn = ev.target.closest('[data-viz-crud]');
      var navBtn = ev.target.closest('[data-viz-nav]');
      if (!crudBtn && !navBtn) return;
      ev.preventDefault();
      markLive(root);
      var state = parseState(root);
      var hook = (crudBtn || navBtn).getAttribute('data-viz-hook') || 'data';
      var host = hookHost(root, hook);
      var bag = navFor(state, hook);
      var views = bag && bag.views ? bag.views : null;
      var ops = (bag && bag.ops) || (state && state.ops) || {};

      if (navBtn) {
        var kind = navBtn.getAttribute('data-viz-nav');
        var itemId = navBtn.getAttribute('data-viz-item-id') || '';
        var viewHtml = itemViewHtml(root, host, views, itemId);
        if (kind === 'page') {
          var pageId = navBtn.getAttribute('data-viz-page') || 'accueil';
          if (state) {
            state.page = pageId;
            persistNavState(root, state);
          }
          if (typeof pagesApi().showPage === 'function') {
            pagesApi().showPage(
              root,
              host,
              views,
              pageId,
              (state && state.itemId) || '',
              setHookHtml,
              navBtn.getAttribute('data-viz-view')
            );
          }
          return;
        }
        if (kind === 'tab' || kind === 'item') {
          if (state) {
            state.page = 'focus';
            state.itemId = itemId;
            persistNavState(root, state);
          }
          if (typeof pagesApi().showPage === 'function') {
            pagesApi().showPage(root, host, views, 'focus', itemId, setHookHtml);
            return;
          }
        }
        if (kind === 'tab') {
          host.querySelectorAll('.viz-tab').forEach(function (tab) {
            tab.classList.toggle('is-active', tab.getAttribute('data-viz-item-id') === itemId);
          });
          var panel = host.querySelector('[data-viz-panel]');
          if (panel && viewHtml) panel.innerHTML = viewHtml;
          return;
        }
        if ((kind === 'item') && viewHtml) {
          setHookHtml(host, viewHtml);
          return;
        }
        if (kind === 'list' && views && views.list) {
          if (state) {
            state.page = 'accueil';
            persistNavState(root, state);
          }
          if (typeof pagesApi().setActivePage === 'function') pagesApi().setActivePage(root, 'accueil');
          setHookHtml(host, views.list);
        }
        return;
      }

      var thenPageOf = function (btn, fallback) {
        var page = btn && btn.getAttribute && btn.getAttribute('data-viz-then-page');
        return String(page || fallback || '');
      };
      var thenViewOf = function (btn) {
        return (btn && btn.getAttribute && btn.getAttribute('data-viz-then-view')) || '';
      };

      var op = crudBtn.getAttribute('data-viz-crud');
      var sheet = crudBtn.closest && crudBtn.closest('.viz-item');
      var form = (sheet && sheet.querySelector && sheet.querySelector('[data-viz-form="item"]'))
        || (sheet && sheet.getAttribute && sheet.getAttribute('data-viz-form') === 'item' ? sheet : null)
        || (host && host.querySelector && host.querySelector('[data-viz-form="item"]'))
        || (root.querySelector && root.querySelector('[data-viz-form="item"]'));
      if (op === 'create' && !form) {
        flash(host, 'Ouvrez la page Créer pour enregistrer un élément.', 'err');
        return;
      }
      if (op === 'save' && !form) {
        var focusId = String((state && state.itemId) || '').trim();
        if (focusId && views && typeof pagesApi().showPage === 'function') {
          if (state) {
            state.page = 'focus';
            persistNavState(root, state);
          }
          pagesApi().showPage(root, host, views, 'focus', focusId, setHookHtml);
          form = host && host.querySelector && host.querySelector('[data-viz-form="item"]');
        }
        if (!form) {
          flash(host, 'Ouvrez une fiche pour sauver.', 'err');
          return;
        }
      }
      if ((op === 'save' || op === 'delete') && !ops[op]) {
        flash(host, 'Câblez « ' + (op === 'save' ? 'Modifier' : 'Supprimer') + ' » : déclencheur bouton (ou port d’action).', 'err');
        return;
      }
      if (op === 'delete' && !global.confirm('Supprimer cet élément ?')) return;

      var values = collectForm(form);
      var id = crudBtn.getAttribute('data-viz-item-id') || (form && form.getAttribute('data-viz-item-id')) || '';
      if (!id && state) id = String(state.itemId || '').trim();
      if (!id && values) id = String(values.id || values._id || '').trim();
      if (op === 'delete' && !id) {
        flash(host, 'Ouvrez une fiche pour supprimer.', 'err');
        return;
      }
      if (op === 'create') id = '';
      if (typeof options.onOp !== 'function') {
        flash(host, 'Câblez ce bouton dans l’agent.', 'err');
        return;
      }
      if (busy) return;
      busy = true;
      setBusy(crudBtn, true);
      Promise.resolve(options.onOp(op, {
        values: values,
        itemId: id,
        hook: hook,
        nodeId: (bag && bag.nodeId) || (state && state.nodeId) || ''
      })).then(function (res) {
        busy = false;
        setBusy(crudBtn, false);
        if (res && res.success === false) {
          if (op === 'create' && views && views.create) setHookHtml(host, views.create);
          flash(host, res.error || 'Échec', 'err');
          if (options.onError) options.onError(res.error || 'Échec');
          return;
        }
        if (res && res.localCreate) {
          if (views && views.create) setHookHtml(host, views.create);
          else flash(host, 'Formulaire de création introuvable.', 'err');
          return;
        }
        var failed = res && res.run && (res.run.status === 'failed' || res.run.status === 'rejected');
        if (failed) {
          flash(host, (res.run && res.run.error) || 'Échec', 'err');
          return;
        }
        var written = collectionWriteOf(res);
        if ((op === 'save' || op === 'delete' || op === 'create') && !written) {
          flash(host, 'Rien n’a été enregistré dans la collection. Vérifiez la sortie insert / la collection.', 'err');
          return;
        }
        var created = op === 'create' || (op === 'save' && !id);
        var msg = op === 'delete'
          ? 'Élément supprimé.'
          : (created ? 'Élément créé.' : 'Modifications enregistrées.');
        if ((op === 'save' || op === 'delete' || op === 'create') && views && views.list) {
          if (created) {
            var newId = String((written && (written.elementId || written.id)) || '').trim();
            var row = (written && written.items && written.items[0]) || {};
            var merged = typeof fillApi().mergeCreatedValues === 'function'
              ? fillApi().mergeCreatedValues(values, written, row)
              : Object.assign({}, values || {}, (written && written.values) || {}, row);
            if (newId) merged.id = newId;
            var title = String(merged.name || merged.title || merged.label || 'Nouvel élément').trim()
              || 'Nouvel élément';
            var formHtml = itemViewFromCreate(views.create, merged, newId, title, hook);
            if (!views.items) views.items = {};
            if (newId) views.items[newId] = formHtml;
            if (typeof listApi().withCreatedItem === 'function') {
              views.list = listApi().withCreatedItem(views.list, {
                id: newId,
                title: title,
                hook: hook,
                formHtml: formHtml,
                values: merged
              });
            }
            persistNavState(root, state);
            if (state) state.itemId = newId;
            if (typeof pagesApi().showPage === 'function') {
              pagesApi().showPage(
                root, host, views,
                thenPageOf(crudBtn, 'accueil'),
                newId,
                setHookHtml,
                thenViewOf(crudBtn)
              );
            } else {
              setHookHtml(host, views.list);
            }
          } else if (op === 'delete') {
            var delId = String(id || '').trim();
            if (views.items && delId) delete views.items[delId];
            if (typeof listApi().withoutDeletedItem === 'function') {
              views.list = listApi().withoutDeletedItem(views.list, { id: delId, hook: hook });
            }
            persistNavState(root, state);
            if (state) state.itemId = '';
            if (typeof pagesApi().showPage === 'function') {
              pagesApi().showPage(
                root, host, views,
                thenPageOf(crudBtn, 'accueil'),
                '',
                setHookHtml,
                thenViewOf(crudBtn)
              );
            } else {
              setHookHtml(host, views.list);
            }
          } else if (op === 'save') {
            var saveId = String(id || (written && (written.elementId || written.id)) || '').trim();
            var saveRow = (written && written.items && written.items[0]) || {};
            var saved = typeof fillApi().mergeCreatedValues === 'function'
              ? fillApi().mergeCreatedValues(values, written, saveRow)
              : Object.assign({}, values || {}, (written && written.values) || {}, saveRow);
            if (saveId) saved.id = saveId;
            var saveTitle = String(saved.name || saved.title || saved.label || 'Élément').trim() || 'Élément';
            var savedHtml = itemViewFromCreate(views.create, saved, saveId, saveTitle, hook);
            if (!views.items) views.items = {};
            if (saveId) views.items[saveId] = savedHtml;
            if (typeof listApi().withUpdatedItem === 'function') {
              views.list = listApi().withUpdatedItem(views.list, {
                id: saveId,
                title: saveTitle,
                hook: hook,
                formHtml: savedHtml,
                values: saved
              });
            }
            persistNavState(root, state);
            if (state) {
              state.page = thenPageOf(crudBtn, 'focus');
              state.itemId = saveId;
            }
            if (typeof pagesApi().showPage === 'function') {
              pagesApi().showPage(
                root, host, views,
                thenPageOf(crudBtn, 'focus'),
                saveId,
                setHookHtml,
                thenViewOf(crudBtn)
              );
            } else {
              var panel = host.querySelector && host.querySelector('[data-viz-panel]');
              if (panel) {
                panel.innerHTML = savedHtml;
                var tpl = saveId
                  ? host.querySelector('template[data-viz-item-view="' + saveId.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"]')
                  : null;
                if (tpl) tpl.innerHTML = savedHtml;
              } else {
                setHookHtml(host, savedHtml);
              }
            }
            if (typeof listApi().retitleItem === 'function') {
              listApi().retitleItem(host, { id: saveId, title: saveTitle });
              listApi().retitleItem(root, { id: saveId, title: saveTitle });
            }
          }
        }
        flash(host, msg);
      }).catch(function (err) {
        busy = false;
        setBusy(crudBtn, false);
        flash(host, (err && err.message) || 'Échec', 'err');
      });
    });
  }

  global.AgentVizNav = { bind: bind, parseState: parseState };
})(window);
