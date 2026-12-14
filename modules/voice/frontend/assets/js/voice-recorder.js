/**
 * FICHIER : modules/voice/frontend/assets/js/voice-recorder.js
 * RÔLE : Micro du navigateur, un enregistrement à la fois.
 */
(function initVoiceRecorder(global) {
  'use strict';

  var rec = null;
  var chunks = [];
  var stream = null;
  var timer = null;
  var startedAt = 0;
  var lastMs = 0;

  function pad(value) {
    return (value < 10 ? '0' : '') + value;
  }

  function clock(ms) {
    var seconds = Math.floor(ms / 1000);
    return pad(Math.floor(seconds / 60)) + ':' + pad(seconds % 60);
  }

  function stopTracks() {
    if (!stream) return;
    stream.getTracks().forEach(function (track) { track.stop(); });
    stream = null;
  }

  function start(onTick) {
    if (rec) return Promise.reject(new Error('Un enregistrement est déjà en cours.'));
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return Promise.reject(new Error('Ce navigateur ne donne pas accès au micro.'));
    }
    return navigator.mediaDevices.getUserMedia({ audio: true }).then(function (mic) {
      stream = mic;
      var options = {};
      if (global.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('audio/webm')) {
        options.mimeType = 'audio/webm';
      }
      rec = new MediaRecorder(stream, options);
      chunks = [];
      startedAt = Date.now();
      lastMs = 0;
      rec.ondataavailable = function (event) {
        if (event.data && event.data.size) chunks.push(event.data);
      };
      timer = setInterval(function () {
        lastMs = Date.now() - startedAt;
        if (onTick) onTick(clock(lastMs), lastMs);
      }, 250);
      rec.start();
    });
  }

  function finish(discard) {
    if (startedAt) lastMs = Date.now() - startedAt;
    clearInterval(timer);
    timer = null;
    startedAt = 0;
    return new Promise(function (resolve) {
      if (!rec) {
        stopTracks();
        resolve(null);
        return;
      }
      var current = rec;
      current.onstop = function () {
        var blob = discard ? null : new Blob(chunks, { type: current.mimeType || 'audio/webm' });
        rec = null;
        chunks = [];
        stopTracks();
        resolve(blob);
      };
      if (current.state === 'inactive') current.onstop();
      else current.stop();
    });
  }

  global.VoiceRecorder = {
    start: start,
    stop: function () { return finish(false); },
    cancel: function () { return finish(true); },
    active: function () { return !!rec; },
    elapsed: function () { return lastMs; }
  };
})(window);
