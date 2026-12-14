/**
 * FICHIER : modules/voice/frontend/assets/js/voice-app.js
 * RÔLE : Mémo dicté et réunion avec les voix déjà enregistrées.
 */
(function initVoiceApp(global) {
  'use strict';

  var openId = '';
  var audioUrl = '';
  var polls = {};

  function el(id) { return document.getElementById(id); }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function when(value) {
    if (!value) return '';
    var date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function stateLabel(note) {
    if (!note) return '';
    if (note.status === 'transcribing') return 'Transcription…';
    if (note.status === 'error') return 'Échec';
    return when(note.createdAt);
  }

  function setStatus(id, message, isError) {
    var node = el(id);
    if (!node) return;
    node.textContent = message || '';
    node.classList.toggle('is-error', !!isError);
  }

  function fileOf(blob, fallback) {
    var type = blob.type || 'audio/webm';
    var ext = type.indexOf('mp4') !== -1 ? 'm4a' : (type.indexOf('ogg') !== -1 ? 'ogg' : 'webm');
    return new File([blob], fallback + '.' + ext, { type: type });
  }

  function bindRecord(recordId, stopId, timerId, onBlob, before) {
    var record = el(recordId);
    var stop = el(stopId);
    var timer = el(timerId);
    record.addEventListener('click', function () {
      if (before && before() === false) return;
      setStatus(recordId.replace('-record', '-status'), '');
      global.VoiceRecorder.start(function (text) {
        if (timer) timer.textContent = text;
      }).then(function () {
        record.hidden = true;
        stop.hidden = false;
      }).catch(function (error) {
        setStatus(recordId.replace('-record', '-status'), error.message, true);
      });
    });
    stop.addEventListener('click', function () {
      stop.disabled = true;
      global.VoiceRecorder.stop().then(function (blob) {
        record.hidden = false;
        stop.hidden = true;
        stop.disabled = false;
        if (timer) timer.textContent = '00:00';
        if (!blob || blob.size < 1000) {
          setStatus(recordId.replace('-record', '-status'), 'Enregistrement trop court.', true);
          return;
        }
        onBlob(blob);
      }).catch(function (error) {
        stop.disabled = false;
        setStatus(recordId.replace('-record', '-status'), error.message, true);
      });
    });
  }

  function poll(id) {
    if (polls[id]) return;
    function tick() {
      global.VoiceRequest('/notes/' + encodeURIComponent(id)).then(function (body) {
        if (openId === id) showDetail(body.note);
        if (body.note.status === 'transcribing') {
          polls[id] = setTimeout(tick, 800);
          return;
        }
        delete polls[id];
        loadLists();
      }).catch(function () {
        delete polls[id];
      });
    }
    tick();
  }

  var audioFor = '';

  function markOpen(id) {
    document.querySelectorAll('[data-note-row]').forEach(function (row) {
      row.classList.toggle('is-selected', row.getAttribute('data-note-row') === id);
    });
  }

  function removeNote(id, statusId) {
    if (!id || !global.confirm('Supprimer cet enregistrement ?')) return;
    global.VoiceRequest('/notes/' + encodeURIComponent(id), { method: 'DELETE' }).then(function () {
      if (openId === id) {
        openId = '';
        audioFor = '';
        el('voice-detail').hidden = true;
      }
      loadLists();
    }).catch(function (error) {
      setStatus(statusId || 'voice-detail-status', error.message, true);
    });
  }

  function showDetail(note) {
    var opening = openId !== note.id;
    openId = note.id;
    var box = el('voice-detail');
    box.hidden = false;
    el('voice-detail-heading').textContent = note.title || 'Sans titre';
    el('voice-detail-title').value = note.title || '';
    var area = el('voice-detail-text');
    var live = note.status === 'transcribing';
    if (area.value !== (note.text || '')) {
      area.value = note.text || '';
      if (live) area.scrollTop = area.scrollHeight;
    }
    area.readOnly = live;
    el('voice-detail-retry').hidden = live;
    var meta = stateLabel(note);
    if (note.durationSec) meta += (meta ? ' · ' : '') + Math.round(note.durationSec) + ' s';
    if (!live && note.error) meta += (meta ? ' — ' : '') + note.error;
    el('voice-detail-meta').textContent = meta;
    if (live) {
      setStatus('voice-detail-status', note.text
        ? 'Le texte continue d\'arriver…'
        : (note.error || 'Démarrage de la transcription…'));
    } else {
      setStatus('voice-detail-status', '');
    }
    markOpen(note.id);
    if (opening) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    if (audioFor === note.id) return;
    audioFor = note.id;
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    audioUrl = '';
    el('voice-detail-audio').removeAttribute('src');
    if (!note.hasAudio) return;
    global.VoiceAudio('/notes/' + encodeURIComponent(note.id) + '/audio').then(function (blob) {
      if (openId !== note.id) return;
      audioUrl = URL.createObjectURL(blob);
      el('voice-detail-audio').src = audioUrl;
    }).catch(function () {});
  }

  function renderNotes(targetId, rows) {
    var target = el(targetId);
    if (!rows.length) {
      target.innerHTML = '<p class="voice-hint">Aucune note pour le moment.</p>';
      return;
    }
    target.innerHTML = rows.map(function (note) {
      var selected = note.id === openId ? ' is-selected' : '';
      return '<div class="voice-item' + selected + '" data-note-row="' + escapeHtml(note.id) + '">'
        + '<button type="button" class="voice-item-open" data-note="' + escapeHtml(note.id) + '">'
        + '<span>' + escapeHtml(note.title || 'Sans titre') + '</span>'
        + '<small>' + escapeHtml(stateLabel(note)) + '</small></button>'
        + '<button type="button" class="btn btn-outline btn-sm" data-drop-note="' + escapeHtml(note.id) + '">Supprimer</button>'
        + '</div>';
    }).join('');
    target.querySelectorAll('[data-note]').forEach(function (button) {
      button.addEventListener('click', function () {
        var id = button.getAttribute('data-note');
        global.VoiceRequest('/notes/' + encodeURIComponent(id)).then(function (body) {
          showDetail(body.note);
          if (body.note.status === 'transcribing') poll(body.note.id);
        }).catch(function (error) {
          setStatus('voice-detail-status', error.message, true);
        });
      });
    });
    target.querySelectorAll('[data-drop-note]').forEach(function (button) {
      button.addEventListener('click', function () {
        removeNote(button.getAttribute('data-drop-note'), targetId === 'memo-list' ? 'memo-status' : 'meeting-status');
      });
    });
  }

  function loadLists() {
    global.VoiceRequest('/notes?kind=memo').then(function (body) {
      renderNotes('memo-list', body.notes || []);
    }).catch(function (error) {
      el('memo-list').innerHTML = '<p class="voice-status is-error">' + escapeHtml(error.message) + '</p>';
    });
    global.VoiceRequest('/notes?kind=meeting').then(function (body) {
      renderNotes('meeting-list', body.notes || []);
    }).catch(function () {});
  }

  function sendNote(kind, blobOrFile, title, speakerIds) {
    var form = new FormData();
    var file = blobOrFile instanceof File ? blobOrFile : fileOf(blobOrFile, kind);
    form.append('audio', file);
    form.append('kind', kind);
    form.append('title', title || '');
    if (speakerIds) form.append('speakerIds', JSON.stringify(speakerIds));
    return global.VoiceRequest('/notes', { method: 'POST', body: form });
  }

  function selectedPeople() {
    return Array.prototype.map.call(document.querySelectorAll('[data-present]:checked'), function (box) {
      return box.value;
    });
  }

  function renderPeople(speakers) {
    var list = el('speaker-list');
    var pick = el('meeting-people');
    if (!speakers.length) {
      list.innerHTML = '<p class="voice-hint">Aucune voix enregistrée.</p>';
      pick.innerHTML = '<p class="voice-hint">Ajoutez les personnes avant la réunion.</p>';
      return;
    }
    list.innerHTML = speakers.map(function (speaker) {
      var label = speaker.status === 'ready' ? 'voix prête' : (speaker.status === 'error' ? 'voix en échec' : 'calcul…');
      var title = speaker.error ? ' title="' + escapeHtml(speaker.error) + '"' : '';
      return '<div class="voice-person"><span>' + escapeHtml(speaker.name) + '</span>'
        + '<span><small' + title + '>' + escapeHtml(label) + '</small> '
        + '<button type="button" class="btn btn-outline btn-sm" data-drop-speaker="' + escapeHtml(speaker.id) + '">Retirer</button></span></div>';
    }).join('');
    pick.innerHTML = speakers.map(function (speaker) {
      var disabled = speaker.status === 'ready' ? '' : ' disabled';
      return '<label><input type="checkbox" data-present value="' + escapeHtml(speaker.id) + '"' + disabled + '> '
        + escapeHtml(speaker.name) + (speaker.status === 'ready' ? '' : ' (voix pas prête)') + '</label>';
    }).join('');
    list.querySelectorAll('[data-drop-speaker]').forEach(function (button) {
      button.addEventListener('click', function () {
        var id = button.getAttribute('data-drop-speaker');
        global.VoiceRequest('/speakers/' + encodeURIComponent(id), { method: 'DELETE' }).then(loadSpeakers).catch(function (error) {
          setStatus('speaker-status', error.message, true);
        });
      });
    });
  }

  var speakerPoll = null;

  function loadSpeakers() {
    return global.VoiceRequest('/speakers').then(function (body) {
      var rows = body.speakers || [];
      renderPeople(rows);
      clearTimeout(speakerPoll);
      if (rows.some(function (speaker) { return speaker.status === 'pending'; })) {
        speakerPoll = setTimeout(loadSpeakers, 2000);
      }
    }).catch(function (error) {
      setStatus('speaker-status', error.message, true);
    });
  }

  function bootModes() {
    document.querySelectorAll('[data-voice-mode]').forEach(function (button) {
      button.addEventListener('click', function () {
        var mode = button.getAttribute('data-voice-mode');
        document.querySelectorAll('[data-voice-mode]').forEach(function (item) {
          item.classList.toggle('is-active', item === button);
        });
        el('voice-panel-memo').hidden = mode !== 'memo';
        el('voice-panel-meeting').hidden = mode !== 'meeting';
      });
    });
  }

  function bootEngine() {
    var node = el('voice-engine');
    var timed = new Promise(function (_, reject) {
      setTimeout(function () {
        reject(new Error('Le moteur de transcription ne répond pas. Le serveur IA (port 8000) est injoignable ou occupé.'));
      }, 12000);
    });
    Promise.race([global.VoiceRequest('/engine'), timed]).then(function (body) {
      var engine = body.engine || {};
      node.textContent = engine.message || 'Moteur vocal prêt.';
      node.classList.toggle('is-error', !engine.ok);
    }).catch(function (error) {
      node.textContent = error.message;
      node.classList.add('is-error');
    });
  }

  function bootMemo() {
    bindRecord('memo-record', 'memo-stop', 'memo-timer', function (blob) {
      setStatus('memo-status', 'Envoi et transcription…');
      sendNote('memo', blob, el('memo-title').value, null).then(function (body) {
        el('memo-title').value = '';
        setStatus('memo-status', 'Note créée. La transcription continue.');
        showDetail(body.note);
        loadLists();
        poll(body.note.id);
      }).catch(function (error) {
        setStatus('memo-status', error.message, true);
      });
    });
    el('memo-file').addEventListener('change', function () {
      var file = el('memo-file').files && el('memo-file').files[0];
      el('memo-file').value = '';
      if (!file) return;
      setStatus('memo-status', 'Envoi et transcription…');
      sendNote('memo', file, el('memo-title').value, null).then(function (body) {
        showDetail(body.note);
        loadLists();
        poll(body.note.id);
        setStatus('memo-status', '');
      }).catch(function (error) {
        setStatus('memo-status', error.message, true);
      });
    });
  }

  function bootMeeting() {
    bindRecord('speaker-record', 'speaker-stop', 'speaker-timer', function (blob) {
      var name = el('speaker-name').value.trim();
      if (global.VoiceRecorder.elapsed() < 6000) {
        setStatus('speaker-status', 'Parlez au moins 8 secondes, pour que la voix soit reconnaissable.', true);
        return;
      }
      var form = new FormData();
      form.append('name', name);
      form.append('audio', fileOf(blob, 'voix'));
      setStatus('speaker-status', 'Enregistrement de la voix…');
      global.VoiceRequest('/speakers', { method: 'POST', body: form }).then(function () {
        el('speaker-name').value = '';
        setStatus('speaker-status', 'Voix enregistrée. Calcul de l\'empreinte…');
        loadSpeakers();
      }).catch(function (error) {
        setStatus('speaker-status', error.message, true);
      });
    }, function () {
      if (!el('speaker-name').value.trim()) {
        setStatus('speaker-status', 'Indiquez le nom avant d\'enregistrer la voix.', true);
        return false;
      }
      return true;
    });
    bindRecord('meeting-record', 'meeting-stop', 'meeting-timer', function (blob) {
      var ids = selectedPeople();
      if (!ids.length) {
        setStatus('meeting-status', 'Cochez les personnes présentes.', true);
        return;
      }
      setStatus('meeting-status', 'Envoi de la réunion…');
      sendNote('meeting', blob, el('meeting-title').value, ids).then(function (body) {
        el('meeting-title').value = '';
        setStatus('meeting-status', 'Réunion enregistrée. Transcription en cours.');
        showDetail(body.note);
        loadLists();
        poll(body.note.id);
      }).catch(function (error) {
        setStatus('meeting-status', error.message, true);
      });
    });
    el('meeting-file').addEventListener('change', function () {
      var file = el('meeting-file').files && el('meeting-file').files[0];
      el('meeting-file').value = '';
      if (!file) return;
      var ids = selectedPeople();
      if (!ids.length) {
        setStatus('meeting-status', 'Cochez les personnes présentes.', true);
        return;
      }
      sendNote('meeting', file, el('meeting-title').value, ids).then(function (body) {
        showDetail(body.note);
        loadLists();
        poll(body.note.id);
        setStatus('meeting-status', '');
      }).catch(function (error) {
        setStatus('meeting-status', error.message, true);
      });
    });
  }

  function bootDetail() {
    el('voice-detail-save').addEventListener('click', function () {
      if (!openId) return;
      global.VoiceRequest('/notes/' + encodeURIComponent(openId), {
        method: 'PUT',
        body: {
          title: el('voice-detail-title').value,
          text: el('voice-detail-text').value
        }
      }).then(function (body) {
        showDetail(body.note);
        setStatus('voice-detail-status', 'Texte enregistré.');
        loadLists();
      }).catch(function (error) {
        setStatus('voice-detail-status', error.message, true);
      });
    });
    el('voice-detail-retry').addEventListener('click', function () {
      if (!openId) return;
      global.VoiceRequest('/notes/' + encodeURIComponent(openId) + '/retry', { method: 'POST' }).then(function (body) {
        showDetail(body.note);
        poll(body.note.id);
      }).catch(function (error) {
        setStatus('voice-detail-status', error.message, true);
      });
    });
    el('voice-detail-delete').addEventListener('click', function () {
      removeNote(openId, 'voice-detail-status');
    });
  }

  bootModes();
  bootEngine();
  bootMemo();
  bootMeeting();
  bootDetail();
  loadLists();
  loadSpeakers();
})(window);
