/**
 * RÔLE : zoom indépendant par zone (canevas / aperçu app).
 * EXPOSE : window.AgentFlowZoom
 * NE PAS : déplacer des blocs, appeler l’API, gonfler agent-canvas.js.
 */
(function (global) {
  var MIN = 0.4;
  var MAX = 2;
  var STEP = 0.1;
  var DEFAULT = 1;
  var zones = {};

  function clamp(scale) {
    var n = Number(scale);
    if (!(n > 0)) n = DEFAULT;
    n = Math.round(n * 100) / 100;
    if (n < MIN) return MIN;
    if (n > MAX) return MAX;
    return n;
  }

  function nextScale(scale, dir) {
    var step = dir < 0 ? -STEP : STEP;
    return clamp((Number(scale) || DEFAULT) + step);
  }

  function scaleFromWheel(scale, deltaY) {
    var factor = Number(deltaY) < 0 ? 1.1 : 1 / 1.1;
    return clamp(Math.round((Number(scale) || DEFAULT) * factor * 20) / 20);
  }

  function formatPercent(scale) {
    return Math.round(clamp(scale) * 100) + '%';
  }

  function elementScale(el) {
    if (!el) return DEFAULT;
    var layout = el.offsetWidth;
    if (layout > 0) {
      var visual = el.getBoundingClientRect().width;
      var s = visual / layout;
      if (s > 0.01) return s;
    }
    var z = parseFloat((el.style && el.style.zoom) || '');
    return z > 0.01 ? z : DEFAULT;
  }

  function clientToLocal(el, clientX, clientY) {
    var rect = el.getBoundingClientRect();
    var s = elementScale(el);
    return {
      x: (clientX - rect.left) / s,
      y: (clientY - rect.top) / s
    };
  }

  function screenToLocalDelta(el, dx, dy) {
    var s = elementScale(el);
    return { x: dx / s, y: dy / s };
  }

  function readStored(key) {
    if (!key) return DEFAULT;
    try {
      var raw = localStorage.getItem(key);
      if (raw == null || raw === '') return DEFAULT;
      return clamp(raw);
    } catch (e) {
      return DEFAULT;
    }
  }

  function writeStored(key, scale) {
    if (!key) return;
    try { localStorage.setItem(key, String(clamp(scale))); } catch (e) { /* ignore */ }
  }

  function zoomSupported() {
    return typeof CSS !== 'undefined' && CSS.supports && CSS.supports('zoom', '1');
  }

  function applyVisual(content, scale) {
    var s = clamp(scale);
    content.style.setProperty('--agent-zone-zoom', String(s));
    if (zoomSupported()) {
      content.style.zoom = String(s);
      content.style.transform = '';
      content.style.marginRight = '';
      content.style.marginBottom = '';
      return;
    }
    content.style.zoom = '';
    content.style.transformOrigin = '0 0';
    content.style.transform = s === 1 ? '' : 'scale(' + s + ')';
    var w = content.offsetWidth;
    var h = content.offsetHeight;
    content.style.marginRight = s === 1 ? '' : (w * (s - 1)) + 'px';
    content.style.marginBottom = s === 1 ? '' : (h * (s - 1)) + 'px';
  }

  function keepPoint(viewport, content, clientX, clientY, oldScale, newScale) {
    if (!viewport || !content || oldScale === newScale) return;
    var before = content.getBoundingClientRect();
    var worldX = (clientX - before.left) / oldScale;
    var worldY = (clientY - before.top) / oldScale;
    applyVisual(content, newScale);
    var after = content.getBoundingClientRect();
    var visualX = after.left + worldX * newScale;
    var visualY = after.top + worldY * newScale;
    viewport.scrollLeft += visualX - clientX;
    viewport.scrollTop += visualY - clientY;
  }

  function toolbarHtml(zoneId) {
    return '<button type="button" data-zoom-act="out" title="Zoom arrière (Ctrl + molette)" aria-label="Zoom arrière">−</button>'
      + '<button type="button" data-zoom-act="reset" data-zoom-label="1" title="Réinitialiser le zoom">100%</button>'
      + '<button type="button" data-zoom-act="in" title="Zoom avant (Ctrl + molette)" aria-label="Zoom avant">+</button>';
  }

  function syncToolbar(zone) {
    if (!zone || !zone.toolbar) return;
    var label = zone.toolbar.querySelector('[data-zoom-label]');
    if (label) label.textContent = formatPercent(zone.scale);
  }

  function setZoneScale(zone, scale, origin) {
    var next = clamp(scale);
    var prev = zone.scale;
    zone.scale = next;
    if (origin && zone.viewport) {
      keepPoint(zone.viewport, zone.content, origin.clientX, origin.clientY, prev, next);
    } else {
      applyVisual(zone.content, next);
    }
    writeStored(zone.persistKey, next);
    syncToolbar(zone);
    return next;
  }

  function ensureToolbar(host, zoneId, label) {
    var existing = host.querySelector('[data-zoom-zone="' + zoneId + '"]');
    if (existing) return existing;
    var bar = document.createElement('div');
    bar.className = 'agent-zoom-ctrl';
    bar.setAttribute('data-zoom-zone', zoneId);
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', label || 'Zoom');
    bar.innerHTML = toolbarHtml(zoneId);
    host.appendChild(bar);
    return bar;
  }

  function bindZone(opts) {
    var id = String(opts && opts.id || '').trim();
    var content = opts && opts.content;
    var viewport = (opts && opts.viewport) || content;
    if (!id || !content || !viewport) return null;
    if (zones[id]) return zones[id];
    var persistKey = opts.persistKey || ('gdri.agentZoom.' + id);
    var scale = readStored(persistKey);
    var toolbarHost = opts.toolbarHost || viewport;
    var toolbar = ensureToolbar(toolbarHost, id, opts.label);
    var zone = {
      id: id,
      content: content,
      viewport: viewport,
      toolbar: toolbar,
      persistKey: persistKey,
      scale: scale
    };
    zones[id] = zone;
    applyVisual(content, scale);
    syncToolbar(zone);

    toolbar.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-zoom-act]');
      if (!btn) return;
      var act = btn.getAttribute('data-zoom-act');
      if (act === 'in') setZoneScale(zone, nextScale(zone.scale, 1));
      else if (act === 'out') setZoneScale(zone, nextScale(zone.scale, -1));
      else setZoneScale(zone, DEFAULT);
    });
    toolbar.addEventListener('mousedown', function (e) { e.preventDefault(); });

    if (opts.hideWhenEmpty) {
      var syncHidden = function () {
        var hidden = content.hidden || content.style.display === 'none' || !String(content.innerHTML || '').trim();
        toolbar.hidden = hidden;
      };
      try {
        new MutationObserver(syncHidden).observe(content, {
          attributes: true,
          childList: true,
          attributeFilter: ['style', 'hidden']
        });
      } catch (err) { /* ignore */ }
      syncHidden();
    }
    return zone;
  }

  function zoneFromEvent(e) {
    var t = e.target;
    if (!t || !t.closest) return null;
    var bar = t.closest('[data-zoom-zone]');
    if (bar) return zones[bar.getAttribute('data-zoom-zone')] || null;
    if (t.closest('.agent-view-toggle, .agent-canvas-lane-switch, .agent-canvas-tabs, .agent-live-preview-head')) {
      return null;
    }
    var ids = Object.keys(zones);
    for (var i = 0; i < ids.length; i++) {
      var z = zones[ids[i]];
      if ((z.viewport && z.viewport.contains(t)) || (z.content && z.content.contains(t))) return z;
    }
    return null;
  }

  function onWheel(e) {
    if (!(e.ctrlKey || e.metaKey)) return;
    var root = e.currentTarget;
    if (root && root.contains && !root.contains(e.target)) return;
    e.preventDefault();
    var zone = zoneFromEvent(e);
    if (!zone) return;
    var next = scaleFromWheel(zone.scale, e.deltaY);
    setZoneScale(zone, next, { clientX: e.clientX, clientY: e.clientY });
  }

  function onKey(e) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    var key = String(e.key || '');
    var code = String(e.code || '');
    var zone = lastHoverZone;
    if (!zone) return;
    var tag = e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]');
    if (tag) return;
    if (key === '+' || key === '=' || code === 'NumpadAdd' || code === 'Equal') {
      e.preventDefault();
      setZoneScale(zone, nextScale(zone.scale, 1));
    } else if (key === '-' || key === '_' || code === 'NumpadSubtract' || code === 'Minus') {
      e.preventDefault();
      setZoneScale(zone, nextScale(zone.scale, -1));
    } else if (key === '0' || code === 'Digit0' || code === 'Numpad0') {
      e.preventDefault();
      setZoneScale(zone, DEFAULT);
    }
  }

  var lastHoverZone = null;

  function trackHover(e) {
    var zone = zoneFromEvent(e);
    if (zone) lastHoverZone = zone;
  }

  function bindRoot(root) {
    if (!root || root._agentZoomBound) return;
    root._agentZoomBound = true;
    root.addEventListener('wheel', onWheel, { passive: false });
    root.addEventListener('pointermove', trackHover);
  }

  function initEditor() {
    var canvas = document.getElementById('agentCanvas');
    var wrap = document.querySelector('.agent-canvas-wrap');
    var scroll = document.getElementById('agentCanvasScroll') || wrap;
    if (canvas && wrap) {
      bindZone({
        id: 'canvas',
        content: canvas,
        viewport: scroll,
        toolbarHost: wrap,
        persistKey: 'gdri.agentCanvas.zoom.canvas',
        label: 'Zoom du canvas'
      });
    }
    var previewHost = document.getElementById('agentLivePreviewHost');
    var previewScroll = document.getElementById('agentLivePreviewScroll')
      || document.querySelector('.agent-live-preview-body');
    var previewHead = document.querySelector('.agent-live-preview-actions')
      || document.querySelector('.agent-live-preview-head');
    if (previewHost && previewScroll) {
      bindZone({
        id: 'app',
        content: previewHost,
        viewport: previewScroll,
        toolbarHost: previewHead || previewScroll,
        persistKey: 'gdri.agentCanvas.zoom.app',
        label: 'Zoom de l’aperçu app'
      });
    }
    var editor = document.querySelector('.agent-editor-app');
    if (editor) bindRoot(editor);
  }

  function initRun() {
    var host = document.getElementById('runVizHost');
    if (!host) return;
    var frame = document.getElementById('runVizFrame') || host.parentElement || host;
    bindZone({
      id: 'app',
      content: host,
      viewport: frame,
      toolbarHost: frame,
      persistKey: 'gdri.agentRun.zoom.app',
      label: 'Zoom de l’app',
      hideWhenEmpty: true
    });
    var root = document.querySelector('.agent-run') || frame;
    bindRoot(root);
  }

  function autoInit() {
    initEditor();
    initRun();
    if (typeof document !== 'undefined' && !document._agentZoomKeys) {
      document._agentZoomKeys = true;
      document.addEventListener('keydown', onKey);
    }
  }

  var api = {
    MIN: MIN,
    MAX: MAX,
    STEP: STEP,
    clamp: clamp,
    nextScale: nextScale,
    scaleFromWheel: scaleFromWheel,
    formatPercent: formatPercent,
    elementScale: elementScale,
    clientToLocal: clientToLocal,
    screenToLocalDelta: screenToLocalDelta,
    bindZone: bindZone,
    initEditor: initEditor,
    initRun: initRun,
    get: function (id) { return zones[id] || null; }
  };
  global.AgentFlowZoom = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoInit);
    else autoInit();
  }
})(typeof window !== 'undefined' ? window : globalThis);
