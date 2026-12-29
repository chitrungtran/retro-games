/* ==========================================================================
   HUYEN CO CAC — Xin Xam Quan Am Linh Xam (100 Que)
   Zero-dependency IIFE. Auto-resolves assets/sfx/data relative to script URL.
   ========================================================================== */
(function () {
  'use strict';

  var SCRIPT_BASE = (function () {
    try {
      var cur = document.currentScript;
      if (cur && cur.src) return cur.src.replace(/[^/]+(?:\?.*)?$/, '');
      var scripts = document.getElementsByTagName('script');
      for (var i = scripts.length - 1; i >= 0; i--) {
        if (scripts[i].src && /xinxam(\.min)?\.js/.test(scripts[i].src)) {
          return scripts[i].src.replace(/[^/]+(?:\?.*)?$/, '');
        }
      }
    } catch (e) {}
    return 'https://chitrungtran.github.io/retro-games/huyencocac/xinxam/';
  })();

  var BASE = SCRIPT_BASE;
  var DATA_URL = BASE + 'data/quansam100.min.json?v=b0c18328';
  var ASSET_BASE = BASE + 'assets/';
  var SFX_BASE = BASE + 'sfx/';
  var CANONICAL_PAGE = 'https://huyencocac.blogspot.com/p/xin-xam.html';

  var TOPICS = [
    { id: 'chung',      label: 'Tổng quan (tất cả lĩnh vực)', keys: [] },
    { id: 'gia-dao',    label: 'Gia đạo & Bản thân',          keys: ['Gia đạo', 'Tự thân', 'Phong thủy'] },
    { id: 'cong-danh',  label: 'Công danh & Giao dịch',       keys: ['Giao dịch', 'Tự thân', 'Điền vụ', 'Di dời'] },
    { id: 'tai-loc',    label: 'Tài lộc & Cầu tài',           keys: ['Cầu tài', 'Giao dịch', 'Điền vụ', 'Lục súc'] },
    { id: 'tinh-duyen', label: 'Tình duyên & Hôn nhân',       keys: ['Hôn nhân', 'Gia đạo'] },
    { id: 'suc-khoe',   label: 'Sức khỏe & Bệnh tật',         keys: ['Bệnh tật', 'Tự thân'] },
    { id: 'xuat-hanh',  label: 'Xuất hành & Di chuyển',       keys: ['Người đi', 'Di dời'] },
    { id: 'kien-tung',  label: 'Kiện tụng & Tranh chấp',      keys: ['Kiện tụng'] },
    { id: 'tim-kiem',   label: 'Tìm người & Tìm vật',         keys: ['Tìm người', 'Vật thất'] }
  ];

  // ---------- Audio Engine ----------
  function createXinXamSfx(baseUrl) {
    var SFX_KEY = 'hcc_xinxam_sfx';
    var AMB_KEY = 'hcc_xinxam_amb';
    var FILES = ['shake', 'stick', 'keo', 'unfold', 'bell', 'ambient'];
    var SILENT = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

    var muted = false;
    var ambOn = false;
    try {
      if (localStorage.getItem(SFX_KEY) === 'off') muted = true;
      if (localStorage.getItem(AMB_KEY) === 'on') ambOn = true;
    } catch (e) {}

    var ext = 'mp3';
    try {
      var probe = document.createElement('audio');
      if (probe.canPlayType && /probably|maybe/.test(probe.canPlayType('audio/ogg; codecs="vorbis"'))) ext = 'ogg';
    } catch (e) {}

    var ctx = null, buffers = {}, loading = false, active = {}, unlocked = false;
    var ambHandle = null;

    function url(name) { return baseUrl + name + '.' + ext; }

    function getCtx() {
      if (ctx) return ctx;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
      return ctx;
    }

    function preload() {
      if (loading) return;
      loading = true;
      FILES.forEach(function (name) {
        if (buffers[name] != null) return;
        try {
          if (!window.fetch) { buffers[name] = false; return; }
          fetch(url(name), { mode: 'cors' }).then(function (r) {
            if (!r.ok) throw new Error('sfx');
            return r.arrayBuffer();
          }).then(function (ab) {
            var c = getCtx();
            if (!c) { buffers[name] = false; return; }
            return new Promise(function (res, rej) {
              var ret = c.decodeAudioData(ab, res, rej);
              if (ret && ret.then) ret.then(res, rej);
            }).then(function (buf) {
              buffers[name] = buf;
              if (name === 'ambient' && ambOn && !muted && !ambHandle) startAmbient();
            }, function () { buffers[name] = false; });
          }).catch(function () { buffers[name] = false; });
        } catch (e) { buffers[name] = false; }
      });
    }

    function unlock() {
      if (!unlocked) {
        unlocked = true;
        try {
          var a = new Audio(SILENT);
          a.volume = 0.01;
          var p = a.play();
          if (p && p.catch) p.catch(function () {});
        } catch (e) {}
      }
      var c = getCtx();
      if (c && c.state === 'suspended') {
        var rp = c.resume();
        if (rp && rp.catch) rp.catch(function () {});
      }
      preload();
    }

    function forget(name, handle) {
      var arr = active[name];
      if (!arr) return;
      var i = arr.indexOf(handle);
      if (i >= 0) arr.splice(i, 1);
    }

    function play(name, opts) {
      if (muted || FILES.indexOf(name) < 0) return null;
      var o = opts || {};
      var vol = o.volume == null ? 0.6 : o.volume;
      var loop = !!o.loop;
      try {
        unlock();
        var c = getCtx();
        var buf = buffers[name];
        if (c && buf && buf !== false) {
          var src = c.createBufferSource();
          src.buffer = buf;
          src.loop = loop;
          var g = c.createGain();
          g.gain.value = vol;
          src.connect(g);
          g.connect(c.destination);
          var handle = { src: src };
          if (!active[name]) active[name] = [];
          active[name].push(handle);
          src.onended = function () { forget(name, handle); };
          src.start(0);
          return handle;
        }
        var a = new Audio(url(name));
        a.volume = vol;
        a.loop = loop;
        var handleA = { audio: a };
        if (!active[name]) active[name] = [];
        active[name].push(handleA);
        a.addEventListener('ended', function () { forget(name, handleA); });
        var p = a.play();
        if (p && p.catch) p.catch(function () { forget(name, handleA); });
        return handleA;
      } catch (e) { return null; }
    }

    function stop(name) {
      try {
        var arr = (active[name] || []).slice();
        active[name] = [];
        arr.forEach(function (x) {
          try { if (x.src) x.src.stop(0); } catch (e) {}
          try { if (x.audio) { x.audio.pause(); x.audio.currentTime = 0; } } catch (e) {}
        });
      } catch (e) {}
    }

    function startAmbient() {
      stopAmbient();
      if (muted || !ambOn) return;
      ambHandle = play('ambient', { loop: true, volume: 0.25 });
    }

    function stopAmbient() {
      stop('ambient');
      ambHandle = null;
    }

    function setMuted(v) {
      muted = !!v;
      try { localStorage.setItem(SFX_KEY, muted ? 'off' : 'on'); } catch (e) {}
      if (muted) {
        FILES.forEach(stop);
        ambHandle = null;
      } else {
        unlock();
        if (ambOn) startAmbient();
      }
    }

    function setAmbient(v) {
      ambOn = !!v;
      try { localStorage.setItem(AMB_KEY, ambOn ? 'on' : 'off'); } catch (e) {}
      if (ambOn && !muted) {
        unlock();
        startAmbient();
      } else {
        stopAmbient();
      }
    }

    return {
      unlock: unlock,
      play: play,
      stop: stop,
      isMuted: function () { return muted; },
      isAmbient: function () { return ambOn; },
      setMuted: setMuted,
      setAmbient: setAmbient
    };
  }

  // ---------- Crypto-uniform RNG ----------
  function randInt(n) {
    var TWO32 = 4294967296;
    var lim = Math.floor(TWO32 / n) * n;
    var x;
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      var a = new Uint32Array(1);
      do { crypto.getRandomValues(a); x = a[0]; } while (x >= lim);
      return x % n;
    }
    return Math.floor(Math.random() * n);
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ---------- SVG Fallbacks (if an image fails to load) ----------
  var SVG_TUBE_FALLBACK =
    '<svg viewBox="0 0 200 280" width="180" height="260" aria-hidden="true">' +
    '<defs><linearGradient id="xxt" x1="0" y1="0" x2="1" y2="0">' +
    '<stop offset="0%" stop-color="#6c1914"/><stop offset="50%" stop-color="#a8322b"/><stop offset="100%" stop-color="#5d1410"/></linearGradient></defs>' +
    '<g stroke="#e6c989" stroke-width="1.2">' +
    '<rect x="64" y="18" width="9" height="95" rx="3" fill="#dfbe7e" transform="rotate(-12 68 100)"/>' +
    '<rect x="82" y="10" width="9" height="100" rx="3" fill="#ebd09a" transform="rotate(-4 86 100)"/>' +
    '<rect x="97" y="8" width="9" height="104" rx="3" fill="#dfbe7e"/>' +
    '<rect x="112" y="12" width="9" height="100" rx="3" fill="#ebd09a" transform="rotate(6 116 100)"/>' +
    '<rect x="128" y="20" width="9" height="95" rx="3" fill="#dfbe7e" transform="rotate(14 132 100)"/>' +
    '</g>' +
    '<rect x="44" y="96" width="112" height="162" rx="14" fill="url(#xxt)" stroke="#c9a45c" stroke-width="2.5"/>' +
    '<ellipse cx="100" cy="98" rx="56" ry="12" fill="#3b0e0b" stroke="#e6c989" stroke-width="2"/>' +
    '<circle cx="100" cy="176" r="28" fill="none" stroke="#e6c989" stroke-width="1.6"/>' +
    '<text x="100" y="183" text-anchor="middle" fill="#e6c989" font-size="20" font-family="serif">靈籤</text>' +
    '</svg>';

  var SVG_STICK_FALLBACK =
    '<svg viewBox="0 0 60 260" width="60" height="260" aria-hidden="true">' +
    '<rect x="14" y="6" width="32" height="248" rx="14" fill="#e8c888" stroke="#9f7539" stroke-width="2"/>' +
    '<path d="M14 20 a14 14 0 0 1 32 0 v32 h-32 z" fill="#a8322b"/>' +
    '</svg>';

  var SVG_KEO_FALLBACK =
    '<svg viewBox="0 0 80 110" width="74" height="96" aria-hidden="true">' +
    '<path d="M62 12 C20 18 10 55 24 94 C36 104 54 102 62 94 C44 74 44 36 62 12 Z" fill="#a8322b" stroke="#e6c989" stroke-width="2"/>' +
    '</svg>';

  // ---------- Main Init ----------
  function init() {
    var root = document.getElementById('hcc-root');
    if (!root) return;

    var sfx = createXinXamSfx(SFX_BASE);
    var lots = null;
    var state = {
      busy: false,
      currentLot: null,
      name: '',
      question: '',
      topic: 'chung',
      keoTries: 0,
      shakeEnabled: false,
      lastShakeTs: 0
    };

    // Build UI inside #hcc-root
    root.innerHTML = renderShell();

    var els = {
      sfxBtn: root.querySelector('#xx-sfx-btn'),
      ambBtn: root.querySelector('#xx-amb-btn'),
      lastBtn: root.querySelector('#xx-last-btn'),
      nameInput: root.querySelector('#xx-name'),
      topicSelect: root.querySelector('#xx-topic'),
      qInput: root.querySelector('#xx-question'),
      qCount: root.querySelector('#xx-count'),
      stageBg: root.querySelector('#xx-stage-bg'),
      tubeWrap: root.querySelector('#xx-tube-wrap'),
      tubeImg: root.querySelector('#xx-tube-img'),
      stickLayer: root.querySelector('#xx-stick-layer'),
      stickImg: root.querySelector('#xx-stick-img'),
      stickNum: root.querySelector('#xx-stick-num'),
      stageStatus: root.querySelector('#xx-stage-status'),
      drawBtn: root.querySelector('#xx-draw-btn'),
      motionBtn: root.querySelector('#xx-motion-btn'),
      shakeHint: root.querySelector('#xx-shake-hint'),
      keoPanel: root.querySelector('#xx-keo-panel'),
      keoBadge: root.querySelector('#xx-keo-badge'),
      keoLeft: root.querySelector('#xx-keo-left'),
      keoRight: root.querySelector('#xx-keo-right'),
      keoLeftFace: root.querySelector('#xx-keo-left-face'),
      keoRightFace: root.querySelector('#xx-keo-right-face'),
      keoResult: root.querySelector('#xx-keo-result'),
      keoTossBtn: root.querySelector('#xx-keo-toss'),
      keoOpenBtn: root.querySelector('#xx-keo-open'),
      keoRedrawBtn: root.querySelector('#xx-keo-redraw'),
      slipWrap: root.querySelector('#xx-slip-wrap'),
      slipMount: root.querySelector('#xx-slip-mount')
    };

    // Set background image & graceful image fallbacks
    els.stageBg.style.backgroundImage = 'url("' + ASSET_BASE + 'nen-dien.webp")';
    els.tubeImg.onerror = function () {
      els.tubeImg.style.display = 'none';
      els.tubeWrap.insertAdjacentHTML('beforeend', SVG_TUBE_FALLBACK);
    };
    els.stickImg.onerror = function () {
      els.stickImg.style.display = 'none';
      els.stickLayer.querySelector('.hcc-xx-stick-card').insertAdjacentHTML('afterbegin', SVG_STICK_FALLBACK);
    };
    Array.prototype.slice.call(els.keoLeft.querySelectorAll('img')).concat(Array.prototype.slice.call(els.keoRight.querySelectorAll('img'))).forEach(function (img) {
      img.onerror = function () {
        img.style.display = 'none';
        img.parentNode.insertAdjacentHTML('afterbegin', SVG_KEO_FALLBACK);
      };
    });

    // Unlock audio on first user interaction anywhere in widget
    root.addEventListener('pointerdown', function () { sfx.unlock(); }, { passive: true });

    // Sync audio toggle buttons
    function syncAudioUI() {
      var on = !sfx.isMuted();
      els.sfxBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      els.sfxBtn.querySelector('.xx-lbl').textContent = on ? 'Âm thanh: Bật' : 'Âm thanh: Tắt';
      var amb = sfx.isAmbient() && on;
      els.ambBtn.setAttribute('aria-pressed', amb ? 'true' : 'false');
      els.ambBtn.querySelector('.xx-lbl').textContent = amb ? 'Nhạc thiền: Bật' : 'Nhạc thiền: Tắt';
    }
    syncAudioUI();

    els.sfxBtn.addEventListener('click', function () {
      sfx.setMuted(!sfx.isMuted());
      syncAudioUI();
    });
    els.ambBtn.addEventListener('click', function () {
      if (sfx.isMuted()) sfx.setMuted(false);
      sfx.setAmbient(!sfx.isAmbient());
      syncAudioUI();
    });

    // Question character counter
    els.qInput.addEventListener('input', function () {
      els.qCount.textContent = els.qInput.value.length + ' / 200';
    });

    // Check saved last result
    function refreshLastBtn() {
      try {
        var saved = JSON.parse(localStorage.getItem('hcc_xinxam_last') || 'null');
        if (saved && saved.id >= 1 && saved.id <= 100) {
          els.lastBtn.textContent = 'Xem lại quẻ gần nhất (Số ' + saved.id + ')';
          els.lastBtn.classList.remove('hcc-xx-hidden');
        } else {
          els.lastBtn.classList.add('hcc-xx-hidden');
        }
      } catch (e) {
        els.lastBtn.classList.add('hcc-xx-hidden');
      }
    }
    refreshLastBtn();

    els.lastBtn.addEventListener('click', function () {
      ensureData().then(function (data) {
        try {
          var saved = JSON.parse(localStorage.getItem('hcc_xinxam_last') || 'null');
          if (!saved) return;
          var q = data[saved.id - 1];
          if (!q) return;
          state.name = saved.name || '';
          state.question = saved.question || '';
          state.topic = saved.topic || 'chung';
          els.nameInput.value = state.name;
          els.qInput.value = state.question;
          els.qCount.textContent = state.question.length + ' / 200';
          els.topicSelect.value = state.topic;
          openSlip(q, false);
        } catch (e) {}
      });
    });

    // Mobile DeviceMotion shake button
    if (typeof window.DeviceMotionEvent !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0)) {
      els.motionBtn.classList.remove('hcc-xx-hidden');
      els.motionBtn.addEventListener('click', function () {
        sfx.unlock();
        if (typeof DeviceMotionEvent.requestPermission === 'function') {
          DeviceMotionEvent.requestPermission().then(function (perm) {
            if (perm === 'granted') enableDeviceShake();
            else els.shakeHint.textContent = 'Chưa cấp quyền cảm biến lắc — bạn có thể bấm nút "Lắc ống xăm" bên trên.';
          }).catch(function () {
            els.shakeHint.textContent = 'Thiết bị không hỗ trợ cảm biến lắc — bấm "Lắc ống xăm" để rút quẻ.';
          });
        } else {
          enableDeviceShake();
        }
      });
    }

    function enableDeviceShake() {
      if (state.shakeEnabled) return;
      state.shakeEnabled = true;
      els.motionBtn.textContent = 'Đã bật lắc máy · Lắc điện thoại ngay';
      els.motionBtn.disabled = true;
      els.shakeHint.textContent = 'Hãy cầm chắc điện thoại và lắc nhẹ để rút xăm.';
      window.addEventListener('devicemotion', function (ev) {
        if (state.busy) return;
        var acc = ev.accelerationIncludingGravity || ev.acceleration;
        if (!acc) return;
        var mag = Math.sqrt((acc.x || 0) * (acc.x || 0) + (acc.y || 0) * (acc.y || 0) + (acc.z || 0) * (acc.z || 0));
        var now = Date.now();
        if (mag > 22 && now - state.lastShakeTs > 3200) {
          state.lastShakeTs = now;
          startDraw();
        }
      });
    }

    // Load 100 lots JSON
    function ensureData() {
      if (lots) return Promise.resolve(lots);
      return fetch(DATA_URL, { mode: 'cors' }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (json) {
        lots = json;
        return lots;
      });
    }
    // Preload data quietly
    ensureData().catch(function () {});

    // Draw trigger (button or tapping bamboo tube)
    els.drawBtn.addEventListener('click', startDraw);
    els.tubeWrap.addEventListener('click', function () {
      if (!state.busy) startDraw();
    });

    function startDraw() {
      if (state.busy) return;
      sfx.unlock();
      state.busy = true;
      state.name = (els.nameInput.value || '').trim();
      state.question = (els.qInput.value || '').trim();
      state.topic = els.topicSelect.value || 'chung';
      state.keoTries = 0;

      els.drawBtn.disabled = true;
      els.keoPanel.classList.add('hcc-xx-hidden');
      els.slipWrap.classList.add('hcc-xx-hidden');
      els.stickLayer.classList.remove('is-shown', 'is-rising');
      els.stageStatus.textContent = 'Đang lắc ống xăm… xin giữ tâm thanh tịnh';
      els.tubeWrap.classList.add('is-shaking');
      sfx.play('shake', { loop: true, volume: 0.65 });

      var dataPromise = ensureData();

      setTimeout(function () {
        sfx.stop('shake');
        els.tubeWrap.classList.remove('is-shaking');

        dataPromise.then(function (data) {
          var lot = data[randInt(data.length)];
          state.currentLot = lot;
          els.stickNum.textContent = String(lot.id);
          els.stickLayer.classList.add('is-shown', 'is-rising');
          sfx.play('stick', { volume: 0.72 });
          els.stageStatus.textContent = 'Đã rơi ra Xăm số ' + lot.id + ' · ' + lot.tich;

          setTimeout(function () {
            showKeoStep(lot);
            state.busy = false;
            els.drawBtn.disabled = false;
            els.drawBtn.textContent = 'Lắc ống xăm lại';
          }, 1100);
        }).catch(function () {
          state.busy = false;
          els.drawBtn.disabled = false;
          els.stageStatus.textContent = 'Không tải được dữ liệu 100 quẻ. Vui lòng thử lại.';
        });
      }, 2100);
    }

    // Step 3: Xin keo am duong (optional, smooth, skippable)
    function showKeoStep(lot) {
      els.keoBadge.textContent = 'Xăm số ' + lot.id;
      els.keoLeft.className = 'hcc-xx-keo-piece is-ngura';
      els.keoRight.className = 'hcc-xx-keo-piece is-right is-up';
      els.keoLeftFace.textContent = 'Ngửa (Âm)';
      els.keoRightFace.textContent = 'Úp (Dương)';
      els.keoResult.className = 'hcc-xx-keo-result hcc-xx-hidden';
      els.keoResult.textContent = '';
      els.keoTossBtn.textContent = 'Gieo keo xin xác nhận';
      els.keoTossBtn.classList.remove('hcc-xx-hidden');
      els.keoOpenBtn.textContent = 'Mở lá xăm ngay';
      els.keoOpenBtn.className = 'hcc-xx-btn is-ghost hcc-xx-btn-sm';
      els.keoRedrawBtn.classList.add('hcc-xx-hidden');
      els.keoPanel.classList.remove('hcc-xx-hidden');
      els.keoPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    els.keoTossBtn.addEventListener('click', function () {
      if (state.busy || !state.currentLot) return;
      state.busy = true;
      state.keoTries++;
      els.keoTossBtn.disabled = true;

      var f1 = randInt(2); // 0 = Ngửa (Âm), 1 = Úp (Dương)
      var f2 = randInt(2);

      // Reset classes to re-trigger animation
      els.keoLeft.className = 'hcc-xx-keo-piece';
      els.keoRight.className = 'hcc-xx-keo-piece is-right';
      void els.keoLeft.offsetWidth;
      els.keoLeft.classList.add('is-tossing');
      els.keoRight.classList.add('is-tossing');
      if (f1 === 0) els.keoLeft.classList.add('is-land-ngura');
      if (f2 === 0) els.keoRight.classList.add('is-land-ngura');
      els.keoLeftFace.textContent = 'Đang gieo…';
      els.keoRightFace.textContent = 'Đang gieo…';
      sfx.play('keo', { volume: 0.72 });

      setTimeout(function () {
        els.keoLeft.className = 'hcc-xx-keo-piece ' + (f1 === 0 ? 'is-ngura' : 'is-up');
        els.keoRight.className = 'hcc-xx-keo-piece is-right ' + (f2 === 0 ? 'is-ngura' : 'is-up');
        els.keoLeftFace.textContent = f1 === 0 ? 'Ngửa (Âm)' : 'Úp (Dương)';
        els.keoRightFace.textContent = f2 === 0 ? 'Ngửa (Âm)' : 'Úp (Dương)';

        els.keoResult.classList.remove('hcc-xx-hidden');
        if (f1 !== f2) {
          els.keoResult.className = 'hcc-xx-keo-result is-ok';
          els.keoResult.innerHTML = '<strong>Thánh keo (1 ngửa · 1 úp)</strong> — Âm Dương hòa hợp, quẻ số ' + state.currentLot.id + ' đã được chứng giám.';
          els.keoTossBtn.classList.add('hcc-xx-hidden');
          els.keoOpenBtn.textContent = 'Mở lá xăm số ' + state.currentLot.id;
          els.keoOpenBtn.className = 'hcc-xx-btn is-gold';
          els.keoRedrawBtn.classList.add('hcc-xx-hidden');
          sfx.play('bell', { volume: 0.45 });
        } else if (f1 === 0 && f2 === 0) {
          els.keoResult.className = 'hcc-xx-keo-result is-retry';
          els.keoResult.innerHTML = '<strong>Tiếu keo (2 ngửa)</strong> — Ý nguyện chưa rõ hoặc cần tĩnh tâm hơn. Bạn có thể gieo keo lại, xin quẻ khác hoặc vẫn xem lá xăm này.';
          els.keoTossBtn.textContent = 'Gieo keo lại';
          els.keoRedrawBtn.classList.remove('hcc-xx-hidden');
        } else {
          els.keoResult.className = 'hcc-xx-keo-result is-retry';
          els.keoResult.innerHTML = '<strong>Âm keo (2 úp)</strong> — Quẻ này chưa ứng với điều đang hỏi. Bạn có thể xin lại quẻ khác, gieo keo lại hoặc vẫn mở xem.';
          els.keoTossBtn.textContent = 'Gieo keo lại';
          els.keoRedrawBtn.classList.remove('hcc-xx-hidden');
        }

        state.busy = false;
        els.keoTossBtn.disabled = false;
      }, 1220);
    });

    els.keoOpenBtn.addEventListener('click', function () {
      if (state.currentLot) openSlip(state.currentLot, true);
    });
    els.keoRedrawBtn.addEventListener('click', function () {
      startDraw();
    });

    // Step 4: Unfold & display La Xam
    function openSlip(lot, playSound) {
      state.currentLot = lot;
      els.keoPanel.classList.add('hcc-xx-hidden');

      // Save to localStorage
      try {
        localStorage.setItem('hcc_xinxam_last', JSON.stringify({
          id: lot.id,
          name: state.name,
          question: state.question,
          topic: state.topic,
          at: Date.now()
        }));
      } catch (e) {}
      refreshLastBtn();

      els.slipMount.innerHTML = renderSlipHtml(lot, state);
      els.slipWrap.classList.remove('hcc-xx-hidden', 'is-unfolding');
      void els.slipWrap.offsetWidth;
      els.slipWrap.classList.add('is-unfolding');

      if (playSound) {
        sfx.play('unfold', { volume: 0.7 });
        setTimeout(function () { sfx.play('bell', { volume: 0.58 }); }, 280);
      }

      // Wire slip action buttons
      var printBtn = els.slipMount.querySelector('#xx-print-slip');
      var shareBtn = els.slipMount.querySelector('#xx-share-link');
      var againBtn = els.slipMount.querySelector('#xx-again-btn');
      var toast = els.slipMount.querySelector('#xx-toast');

      if (printBtn) {
        printBtn.addEventListener('click', function () {
          window.print();
        });
      }

      if (shareBtn) {
        shareBtn.addEventListener('click', function () {
          var shareUrl = buildShareUrl(lot.id, state.topic);
          copyText(shareUrl).then(function () {
            toast.textContent = 'Đã sao chép link Quẻ số ' + lot.id + ': ' + shareUrl;
          }).catch(function () {
            toast.textContent = 'Link chia sẻ: ' + shareUrl;
          });
        });
      }

      if (againBtn) {
        againBtn.addEventListener('click', function () {
          els.slipWrap.classList.add('hcc-xx-hidden');
          els.stickLayer.classList.remove('is-shown', 'is-rising');
          els.stageStatus.textContent = 'Mỗi việc nên thành tâm xin một lần. Chạm ống xăm hoặc bấm nút khi sẵn sàng.';
          els.drawBtn.textContent = 'Lắc ống xăm';
          els.tubeWrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      }

      els.slipWrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // Handle direct ?que=37 URL parameter on load
    try {
      var params = new URLSearchParams(window.location.search);
      var qParam = parseInt(params.get('que') || '', 10);
      var lvParam = params.get('lv') || '';
      if (lvParam && TOPICS.some(function (t) { return t.id === lvParam; })) {
        state.topic = lvParam;
        els.topicSelect.value = lvParam;
      }
      if (qParam >= 1 && qParam <= 100) {
        ensureData().then(function (data) {
          var found = data[qParam - 1];
          if (found) openSlip(found, false);
        });
      }
    } catch (e) {}
  }

  function buildShareUrl(lotId, topicId) {
    var base = CANONICAL_PAGE;
    try {
      if (window.location && /^https?:/.test(window.location.protocol)) {
        base = window.location.origin + window.location.pathname;
      }
    } catch (e) {}
    var qs = '?que=' + lotId;
    if (topicId && topicId !== 'chung') qs += '&lv=' + encodeURIComponent(topicId);
    return base + qs;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        resolve();
      } catch (e) { reject(e); }
    });
  }


  function keoVisual(label) {
    return '<div class="hcc-xx-keo-toss">' +
      '<div class="hcc-xx-keo-flip">' +
        '<div class="hcc-xx-keo-side hcc-xx-keo-convex">' +
          '<img src="' + ASSET_BASE + 'keo-up.webp?v=3c8a3223" alt="' + label + ', mặt úp" width="360" height="169">' +
        '</div>' +
        '<div class="hcc-xx-keo-side hcc-xx-keo-flat">' +
          '<img src="' + ASSET_BASE + 'keo-ngua.webp?v=b4920404" alt="' + label + ', mặt ngửa" width="360" height="172">' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function renderShell() {
    var topicOpts = TOPICS.map(function (t) {
      return '<option value="' + esc(t.id) + '">' + esc(t.label) + '</option>';
    }).join('');

    var motes = '';
    var xs = [12, 24, 38, 52, 66, 78, 88];
    var ds = [0, 1.4, 2.8, 0.7, 3.6, 2.1, 4.3];
    for (var i = 0; i < xs.length; i++) {
      motes += '<span style="left:' + xs[i] + '%;animation-delay:' + ds[i] + 's"></span>';
    }

    return '' +
      '<div class="hcc-xx">' +
        '<div class="hcc-xx-intro">' +
          '<h1>Huyền Cơ Các</h1>' +
          '<p class="hcc-xx-tagline">Xin Xăm Quan Âm · 100 Quẻ Linh Xăm</p>' +
          '<p class="hcc-xx-lead">Tĩnh tâm, hít thở sâu và nghĩ rõ về việc đang bận lòng, sau đó lắc ống xăm để thỉnh một quẻ ứng với duyên hiện tại.</p>' +
          '<p class="hcc-xx-note">Mỗi sự việc nên thành tâm xin một lần.</p>' +
        '</div>' +

        '<div class="hcc-xx-topbar">' +
          '<button type="button" class="hcc-xx-last-btn hcc-xx-hidden" id="xx-last-btn"></button>' +
          '<div class="hcc-xx-audio-grp">' +
            '<button type="button" class="hcc-xx-chip" id="xx-sfx-btn" aria-pressed="true">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>' +
              '<span class="xx-lbl">Âm thanh: Bật</span>' +
            '</button>' +
            '<button type="button" class="hcc-xx-chip" id="xx-amb-btn" aria-pressed="false">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>' +
              '<span class="xx-lbl">Nhạc thiền: Tắt</span>' +
            '</button>' +
          '</div>' +
        '</div>' +

        '<div class="hcc-xx-form">' +
          '<div class="hcc-xx-row cols-2">' +
            '<div>' +
              '<label for="xx-name">Họ tên (không bắt buộc)</label>' +
              '<input type="text" id="xx-name" maxlength="60" placeholder="Ví dụ: Nguyễn Minh An">' +
            '</div>' +
            '<div>' +
              '<label for="xx-topic">Lĩnh vực muốn hỏi</label>' +
              '<select id="xx-topic">' + topicOpts + '</select>' +
            '</div>' +
          '</div>' +
          '<div>' +
            '<label for="xx-question"><span class="hcc-xx-question-label">Điều&nbsp;muốn khấn&nbsp;hỏi <span>(không&nbsp;bắt&nbsp;buộc)</span></span> <span class="hcc-xx-count" id="xx-count">0 / 200</span></label>' +
            '<textarea id="xx-question" maxlength="200" placeholder="Ví dụ: Công việc và tài lộc quý tới có thuận lợi không?"></textarea>' +
          '</div>' +
        '</div>' +

        '<div class="hcc-xx-stage">' +
          '<div class="hcc-xx-stage-bg" id="xx-stage-bg" aria-hidden="true"></div>' +
          '<div class="hcc-xx-stage-vignette" aria-hidden="true"></div>' +
          '<div class="hcc-xx-motes" aria-hidden="true">' + motes + '</div>' +
          '<div class="hcc-xx-stage-inner">' +
            '<div class="hcc-xx-tube-wrap" id="xx-tube-wrap" role="button" tabindex="0" aria-label="Lắc ống xăm">' +
              '<div class="hcc-xx-halo" aria-hidden="true"></div>' +
              '<div class="hcc-xx-tube-motion" id="xx-tube-motion">' +
                '<div class="hcc-xx-sticks-in hcc-xx-sticks-a" aria-hidden="true"><img src="' + ASSET_BASE + 'sticks-in.webp" alt=""></div>' +
                '<div class="hcc-xx-sticks-in hcc-xx-sticks-b" aria-hidden="true"><img src="' + ASSET_BASE + 'sticks-in.webp" alt=""></div>' +
                '<div class="hcc-xx-sticks-in hcc-xx-sticks-c" aria-hidden="true"><img src="' + ASSET_BASE + 'sticks-in.webp" alt=""></div>' +
                '<img class="hcc-xx-tube-img" id="xx-tube-img" src="' + ASSET_BASE + 'cup-body.webp" alt="Ống xăm Quan Âm" width="224" height="326">' +
              '</div>' +
              '<div class="hcc-xx-stick-layer" id="xx-stick-layer" aria-live="polite">' +
                '<div class="hcc-xx-stick-card">' +
                  '<img class="hcc-xx-stick-img" id="xx-stick-img" src="' + ASSET_BASE + 'que-xam.webp" alt="Que xăm">' +
                  '<span class="hcc-xx-stick-num" id="xx-stick-num"></span>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<p class="hcc-xx-stage-status" id="xx-stage-status">Chạm vào ống xăm hoặc bấm nút bên dưới để bắt đầu</p>' +
            '<div class="hcc-xx-actions">' +
              '<button type="button" class="hcc-xx-btn" id="xx-draw-btn">Lắc ống xăm</button>' +
              '<button type="button" class="hcc-xx-btn is-ghost hcc-xx-btn-sm hcc-xx-hidden" id="xx-motion-btn">Bật lắc điện thoại</button>' +
            '</div>' +
            '<p class="hcc-xx-shake-hint" id="xx-shake-hint"></p>' +
          '</div>' +
        '</div>' +

        '<div class="hcc-xx-keo-panel hcc-xx-hidden" id="xx-keo-panel">' +
          '<span class="hcc-xx-keo-badge" id="xx-keo-badge">Xăm số 1</span>' +
          '<h2 class="hcc-xx-keo-title">Xin Keo Âm Dương</h2>' +
          '<p class="hcc-xx-keo-desc">Theo lệ chùa, bạn có thể gieo 2 keo âm dương để xin xác nhận quẻ (1 ngửa 1 úp là Thánh keo), hoặc mở xem lá xăm ngay.</p>' +
          '<div class="hcc-xx-keo-arena">' +
            '<div class="hcc-xx-keo-piece is-ngura" id="xx-keo-left">' +
              keoVisual('Keo trái') +
              '<span class="hcc-xx-keo-face" id="xx-keo-left-face">Ngửa (Âm)</span>' +
            '</div>' +
            '<div class="hcc-xx-keo-piece is-right is-up" id="xx-keo-right">' +
              keoVisual('Keo phải') +
              '<span class="hcc-xx-keo-face" id="xx-keo-right-face">Úp (Dương)</span>' +
            '</div>' +
          '</div>' +
          '<div class="hcc-xx-keo-result hcc-xx-hidden" id="xx-keo-result"></div>' +
          '<div class="hcc-xx-actions">' +
            '<button type="button" class="hcc-xx-btn" id="xx-keo-toss">Gieo keo xin xác nhận</button>' +
            '<button type="button" class="hcc-xx-btn is-ghost hcc-xx-btn-sm" id="xx-keo-open">Mở lá xăm ngay</button>' +
            '<button type="button" class="hcc-xx-btn is-ghost hcc-xx-btn-sm hcc-xx-hidden" id="xx-keo-redraw">Xin lại quẻ khác</button>' +
          '</div>' +
        '</div>' +

        '<div class="hcc-xx-slip-wrap hcc-xx-hidden" id="xx-slip-wrap">' +
          '<div id="xx-slip-mount"></div>' +
        '</div>' +
      '</div>';
  }

  // Keep each phrase intact so labels wrap only at the middle dot.
  function phrases(text) {
    return String(text == null ? '' : text).split(' · ').map(function (part) {
      return esc(part);
    }).map(function (part, i, arr) {
      if (i < arr.length - 1) {
        return '<span class="hcc-xx-part">' + part + '</span><span class="hcc-xx-sep"> · </span>';
      }
      return '<span class="hcc-xx-part">' + part + '</span>';
    }).join('');
  }

  function renderSlipHtml(lot, st) {
    var gradeCls = lot.hang === 'Thượng' ? 'is-thuong' : (lot.hang === 'Hạ' ? 'is-ha' : 'is-trung');
    var topicObj = TOPICS.filter(function (t) { return t.id === st.topic; })[0] || TOPICS[0];

    var askerHtml = '';
    if (st.name || st.question) {
      var parts = [];
      if (st.name) parts.push('<strong>Người thỉnh:</strong> ' + esc(st.name));
      if (st.question) parts.push('<strong>Điều cầu hỏi:</strong> ' + esc(st.question));
      askerHtml = '<div class="hcc-xx-asker">' + parts.join(' &nbsp;·&nbsp; ') + '</div>';
    }

    var hanHtml = (lot.hanViet || []).map(function (l) { return '<span>' + esc(l) + '</span>'; }).join('');
    var dichHtml = (lot.dichTho || []).map(function (l) { return '<span>' + esc(l) + '</span>'; }).join('');

    // Split topics into highlighted (chosen lĩnh vực) & collapsible others
    var topicsHtml = '';
    if (lot.giai && lot.giai.length) {
      if (topicObj.keys.length > 0) {
        var focused = lot.giai.filter(function (r) { return topicObj.keys.indexOf(r.k) >= 0; });
        var others = lot.giai.filter(function (r) { return topicObj.keys.indexOf(r.k) < 0; });
        if (focused.length) {
          topicsHtml += '<div class="hcc-xx-focus">' +
            '<span class="hcc-xx-focus-tag">' + phrases('Trọng tâm · ' + topicObj.label) + '</span>' +
            '<div class="hcc-xx-ledger">' +
            focused.map(function (r) {
              return '<div class="hcc-xx-row-item"><span class="hcc-xx-row-k">' + esc(r.k) + '</span><span class="hcc-xx-row-v">' + esc(r.v) + '</span></div>';
            }).join('') +
            '</div></div>';
        }
        if (others.length) {
          topicsHtml += '<details class="hcc-xx-details"' + (focused.length ? '' : ' open') + '>' +
            '<summary>Xem thêm các lĩnh vực khác (' + others.length + ' mục)</summary>' +
            '<div class="hcc-xx-details-inner"><div class="hcc-xx-ledger">' +
            others.map(function (r) {
              return '<div class="hcc-xx-row-item"><span class="hcc-xx-row-k">' + esc(r.k) + '</span><span class="hcc-xx-row-v">' + esc(r.v) + '</span></div>';
            }).join('') +
            '</div></div></details>';
        }
      } else {
        topicsHtml = '<div class="hcc-xx-ledger">' +
          lot.giai.map(function (r) {
            return '<div class="hcc-xx-row-item"><span class="hcc-xx-row-k">' + esc(r.k) + '</span><span class="hcc-xx-row-v">' + esc(r.v) + '</span></div>';
          }).join('') +
          '</div>';
      }
    } else if (lot.giaiChung) {
      topicsHtml = '<div class="hcc-xx-focus"><span class="hcc-xx-focus-tag">Lời giải tổng quát</span><p class="hcc-xx-story">' + esc(lot.giaiChung) + '</p></div>';
    }

    // Luận giải: general interpretation + chosen lĩnh vực
    var luanHtml = '';
    if (lot.luanGiai) {
      var lvChosen = topicObj.id !== 'chung';
      var lvText = (lvChosen && lot.luanLinhVuc && lot.luanLinhVuc[topicObj.id]) ? lot.luanLinhVuc[topicObj.id] : '';
      var qText = String(st.question || '').trim();
      var lvBox = '';
      if (lvText || qText) {
        lvBox = '<div class="hcc-xx-luan-lv">' +
          (lvText ? '<span class="hcc-xx-luan-lv-tag">Với điều anh/chị hỏi về ' + esc(topicObj.label) + '</span>' : '') +
          (qText ? '<p class="hcc-xx-luan-q"><strong>Điều cầu hỏi:</strong> “' + esc(qText) + '”</p>' : '') +
          (lvText ? '<p class="hcc-xx-luan-lv-text">' + esc(lvText) + '</p>' : '') +
        '</div>';
      }
      luanHtml = '<div class="hcc-xx-sec hcc-xx-luan">' +
        '<h3 class="hcc-xx-sec-h">Luận giải</h3>' +
        '<p class="hcc-xx-luan-text">' + esc(lot.luanGiai) + '</p>' +
        lvBox +
      '</div>';
    }

    var tichHtml = lot.tichCo
      ? '<div class="hcc-xx-sec"><h3 class="hcc-xx-sec-h">Điển tích · ' + esc(lot.tich) + '</h3><p class="hcc-xx-story">' + esc(lot.tichCo) + '</p></div>'
      : '';

    return '' +
      '<article class="hcc-xx-slip">' +
        '<div class="hcc-xx-slip-tex" style="background-image:url(&quot;' + ASSET_BASE + 'la-xam-bg.webp&quot;)" aria-hidden="true"></div>' +
        '<div class="hcc-xx-slip-body">' +
          '<header class="hcc-xx-slip-head">' +
            '<div class="hcc-xx-seal"><span class="hcc-xx-seal-n">' + lot.id + '</span><span class="hcc-xx-seal-l">Quẻ</span></div>' +
            '<div class="hcc-xx-head-meta">' +
              '<p class="hcc-xx-eyebrow">' + phrases('Quan Âm Linh Xăm · Huyền Cơ Các') + '</p>' +
              '<h2 class="hcc-xx-slip-title">' + esc(lot.tich) + '</h2>' +
              '<div class="hcc-xx-badges">' +
                '<span class="hcc-xx-grade ' + gradeCls + '">' + phrases(lot.hangNhan || lot.hang) + '</span>' +
                (lot.cung ? '<span class="hcc-xx-cung">' + esc(lot.cung) + '</span>' : '') +
              '</div>' +
            '</div>' +
          '</header>' +
          askerHtml +
          '<div class="hcc-xx-sec">' +
            '<h3 class="hcc-xx-sec-h">Bài thơ quẻ</h3>' +
            '<div class="hcc-xx-poem-grid">' +
              '<div class="hcc-xx-poem-col"><h4>Âm Hán Việt</h4><p class="hcc-xx-poem-lines">' + hanHtml + '</p></div>' +
              '<div class="hcc-xx-poem-col"><h4>Dịch thơ</h4><p class="hcc-xx-poem-lines is-italic">' + dichHtml + '</p></div>' +
            '</div>' +
            luanHtml +
            '<div class="hcc-xx-box-grid">' +
              '<div class="hcc-xx-mini"><h4>Lời bàn</h4><p>' + esc(lot.loiBan) + '</p></div>' +
              '<div class="hcc-xx-mini"><h4>Điềm quẻ ứng</h4><p>' + esc(lot.diemUng) + '</p></div>' +
            '</div>' +
          '</div>' +
          tichHtml +
          '<div class="hcc-xx-sec">' +
            '<h3 class="hcc-xx-sec-h">Giải theo từng việc</h3>' +
            topicsHtml +
          '</div>' +
          '<div class="hcc-xx-slip-actions">' +
            '<button type="button" class="hcc-xx-btn hcc-xx-btn-sm" id="xx-print-slip">In / Lưu PDF</button>' +
            '<button type="button" class="hcc-xx-btn is-ghost hcc-xx-btn-sm" id="xx-share-link">Chia sẻ link</button>' +
            '<button type="button" class="hcc-xx-btn is-ghost hcc-xx-btn-sm" id="xx-again-btn">Xin quẻ khác</button>' +
          '</div>' +
          '<p class="hcc-xx-toast" id="xx-toast" aria-live="polite"></p>' +
        '</div>' +
      '</article>';
  }

  // ---------- 1080x1620 PNG Fortune Card Export ----------
  function loadImg(url) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = url;
    });
  }

  function wrapLines(ctx, text, maxW) {
    var words = String(text || '').split(/\s+/);
    var lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var test = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = words[i];
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    // Move words down when the final line would contain only one word.
    if (lines.length > 1) {
      var lastIndex = lines.length - 1;
      var lastWords = lines[lastIndex].split(' ');
      var prevWords = lines[lastIndex - 1].split(' ');
      while (lastWords.length < 2 && prevWords.length > 2) {
        lastWords.unshift(prevWords.pop());
      }
      while (lastWords.length < 3 && prevWords.length > 3 &&
             /(^|\s)[·—]$/.test(prevWords.join(' '))) {
        lastWords.unshift(prevWords.pop());
      }
      if (prevWords.length && prevWords[prevWords.length - 1] === '·') {
        lastWords.unshift(prevWords.pop());
        if (lastWords[0] === '·') lastWords.shift();
      }
      var candidate = lastWords.join(' ');
      if (ctx.measureText(candidate).width <= maxW) {
        lines[lastIndex] = candidate;
        lines[lastIndex - 1] = prevWords.join(' ');
      }
    }
    return lines;
  }

  function downloadSlipPng(lot, st) {
    var ready = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    if (document.fonts && document.fonts.load) {
      var sample = 'Huyền Cơ Các Quẻ số Âm Hán Việt Lành dữ xen kẽ 0123456789 ' + JSON.stringify(lot) + ' ' + (st.name || '');
      var fontSpecs = [
        '700 26px "Cormorant Garamond"',
        '600 34px "Cormorant Garamond"',
        'italic 600 34px "Cormorant Garamond"',
        '500 27px "Lora"',
        'italic 500 24px "Lora"'
      ];
      ready = Promise.all([ready].concat(fontSpecs.map(function (spec) {
        return document.fonts.load(spec, sample).catch(function () { return []; });
      })));
    }
    return Promise.all([ready, loadImg(ASSET_BASE + 'la-xam-bg.webp')]).then(function (res) {
      var bgImg = res[1];
      var W = 1080, H = 1620;
      var canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      var ctx = canvas.getContext('2d');

      // Background parchment
      if (bgImg) {
        ctx.drawImage(bgImg, 0, 0, W, H);
        // Subtle light veil in center for ultra-clean text contrast
        ctx.fillStyle = 'rgba(247, 237, 214, 0.34)';
        ctx.fillRect(108, 108, W - 216, H - 216);
      } else {
        ctx.fillStyle = '#f5ead2';
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = '#9f7539';
        ctx.lineWidth = 8;
        ctx.strokeRect(42, 42, W - 84, H - 84);
        ctx.strokeStyle = '#a53429';
        ctx.lineWidth = 4;
        ctx.strokeRect(60, 60, W - 120, H - 120);
      }

      var cx = W / 2;
      var y = 178;

      // Top Eyebrow
      ctx.textAlign = 'center';
      ctx.fillStyle = '#8c271f';
      ctx.font = '700 30px "Cormorant Garamond", Georgia, serif';
      ctx.fillText('Quan Âm Linh Xăm · Huyền Cơ Các', cx, y);
      y += 42;

      // Cinnabar Seal Box
      var sealW = 112, sealH = 112;
      ctx.fillStyle = '#9c251d';
      ctx.fillRect(cx - sealW / 2, y, sealW, sealH);
      ctx.strokeStyle = '#e7c278';
      ctx.lineWidth = 4;
      ctx.strokeRect(cx - sealW / 2 + 5, y + 5, sealW - 10, sealH - 10);
      ctx.fillStyle = '#fff5e0';
      ctx.font = '700 54px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(String(lot.id), cx, y + 66);
      ctx.font = '700 21px "Cormorant Garamond", Georgia, serif';
      ctx.fillText('Quẻ số', cx, y + 93);
      y += sealH + 46;

      // Title
      ctx.fillStyle = '#24150c';
      ctx.font = '700 52px "Cormorant Garamond", Georgia, serif';
      var titleLines = wrapLines(ctx, lot.tich, 780);
      titleLines.slice(0, 2).forEach(function (l) {
        ctx.fillText(l, cx, y);
        y += 58;
      });

      // Grade & Cung pill
      var badgeText = (lot.hangNhan || lot.hang) + (lot.cung ? '  ·  ' + lot.cung : '');
      ctx.font = '700 26px "Cormorant Garamond", Georgia, serif';
      var bw = ctx.measureText(badgeText).width + 56;
      ctx.fillStyle = lot.hang === 'Thượng' ? '#8f221b' : (lot.hang === 'Hạ' ? '#5a4636' : '#9b6b21');
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(cx - bw / 2, y - 28, bw, 44, 22) : ctx.rect(cx - bw / 2, y - 28, bw, 44);
      ctx.fill();
      ctx.fillStyle = '#fff7e6';
      ctx.fillText(badgeText, cx, y + 3);
      y += 44;

      // Divider
      ctx.strokeStyle = 'rgba(155, 38, 30, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(190, y); ctx.lineTo(W - 190, y); ctx.stroke();
      y += 42;

      // Han Viet poem
      ctx.fillStyle = '#7a5828';
      ctx.font = '700 32px "Cormorant Garamond", Georgia, serif';
      ctx.fillText('Âm Hán Việt', cx, y);
      y += 38;
      ctx.fillStyle = '#2a1a10';
      ctx.font = '500 42px "Lora", Georgia, serif';
      (lot.hanViet || []).forEach(function (l) {
        ctx.fillText(l, cx, y);
        y += 52;
      });
      y += 16;

      // Dich tho poem
      ctx.fillStyle = '#7a5828';
      ctx.font = '700 32px "Cormorant Garamond", Georgia, serif';
      ctx.fillText('Dịch thơ', cx, y);
      y += 38;
      ctx.fillStyle = '#2a1a10';
      ctx.font = 'italic 500 42px "Lora", Georgia, serif';
      (lot.dichTho || []).forEach(function (l) {
        ctx.fillText(l, cx, y);
        y += 52;
      });
      y += 22;

      // Divider
      ctx.strokeStyle = 'rgba(159, 117, 57, 0.45)';
      ctx.beginPath(); ctx.moveTo(190, y); ctx.lineTo(W - 190, y); ctx.stroke();
      y += 40;

      // Loi ban & Diem ung
      ctx.fillStyle = '#8c271f';
      ctx.font = '700 32px "Cormorant Garamond", Georgia, serif';
      ctx.fillText('Lời bàn & Điềm quẻ ứng', cx, y);
      y += 36;
      ctx.fillStyle = '#2a1a10';
      ctx.font = '500 32px "Lora", Georgia, serif';
      var summaryLines = wrapLines(ctx, lot.loiBan + ' — ' + lot.diemUng, 780);
      summaryLines.slice(0, 4).forEach(function (l) {
        ctx.fillText(l, cx, y);
        y += 38;
      });
      y += 18;

      // Key topic lines (up to 6 compact items or giaiChung)
      var topicObj = TOPICS.filter(function (t) { return t.id === st.topic; })[0] || TOPICS[0];
      var picked = [];
      if (lot.giai && lot.giai.length) {
        if (topicObj.keys.length) {
          picked = lot.giai.filter(function (r) { return topicObj.keys.indexOf(r.k) >= 0; });
        }
        if (!picked.length) picked = lot.giai.slice(0, 6);
        var lineStr = picked.slice(0, 6).map(function (r) { return r.k + ': ' + r.v; }).join('  ·  ');
        ctx.fillStyle = '#4e3420';
        ctx.font = '500 28px "Lora", Georgia, serif';
        wrapLines(ctx, lineStr, 780).slice(0, 4).forEach(function (l) {
          ctx.fillText(l, cx, y);
          y += 34;
        });
      } else if (lot.giaiChung) {
        ctx.fillStyle = '#4e3420';
        ctx.font = '500 30px "Lora", Georgia, serif';
        wrapLines(ctx, lot.giaiChung, 780).slice(0, 3).forEach(function (l) {
          ctx.fillText(l, cx, y);
          y += 36;
        });
      }

      // Optional user name at bottom above signature
      if (st.name) {
        ctx.fillStyle = '#6c4b1e';
        ctx.font = 'italic 500 24px "Lora", Georgia, serif';
        ctx.fillText('Người thỉnh: ' + st.name, cx, H - 186);
      }

      // Footer signature
      ctx.fillStyle = '#8c271f';
      ctx.font = '700 26px "Cormorant Garamond", Georgia, serif';
      ctx.fillText('Huyền Cơ Các · huyencocac.blogspot.com', cx, H - 138);

      var dataUrl = canvas.toDataURL('image/png');
      var a = document.createElement('a');
      a.href = dataUrl;
      a.download = 'huyencocac-xam-so-' + lot.id + '.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    });
  }



/* Isolate the open fortune card for printing, including Ctrl+P. */
(function () {
  var active = false;
  var hidden = [];
  var path = [];
  var detailsState = [];
  var expanded = [];
  var regroupUndo = null;

  function restore() {
    if (!active) return;
    if (regroupUndo) { regroupUndo(); regroupUndo = null; }
    hidden.forEach(function (el) { el.classList.remove('xx-print-hide'); });
    path.forEach(function (el) { el.classList.remove('xx-print-path'); });
    expanded.forEach(function (item) {
      item.el.classList.remove('xx-print-measure', 'xx-print-duplicate');
      if (item.style === null) item.el.removeAttribute('style');
      else item.el.setAttribute('style', item.style);
    });
    detailsState.forEach(function (item) { item.el.open = item.open; });
    document.documentElement.classList.remove('xx-print-active');
    hidden = []; path = []; detailsState = []; expanded = [];
    active = false;
  }

  // Group related headings and text for even spacing, preserving every node.
  function regroup(card) {
    var body = card.querySelector('.hcc-xx-slip-body');
    if (!body) return;
    var sections = Array.prototype.slice.call(body.children);
    var original = [];
    function remember(el) { original.push({el: el, parent: el.parentNode, children: Array.prototype.slice.call(el.childNodes)}); }
    remember(body);
    sections.forEach(function (el) {
      if (el.classList.contains('hcc-xx-sec')) remember(el);
    });
    var luan = body.querySelector('.hcc-xx-luan');
    if (luan) remember(luan);
    // Restore from the deepest original containers back to the body.
    regroupUndo = function () {
      for (var i = original.length - 1; i >= 0; i--) {
        var item = original[i];
        Array.prototype.slice.call(item.el.childNodes).forEach(function (child) {
          item.el.removeChild(child);
        });
        item.children.forEach(function (child) { item.el.appendChild(child); });
      }
    };
    var flat = [];
    sections.forEach(function (el) {
      if (el.classList.contains('hcc-xx-sec')) {
        Array.prototype.slice.call(el.children).forEach(function (child) {
          if (child.classList.contains('hcc-xx-luan')) {
            flat.push.apply(flat, Array.prototype.slice.call(child.children));
          } else flat.push(child);
        });
      } else flat.push(el);
    });

    var groups = [];
    var current = null;
    flat.forEach(function (el) {
      if (el.classList.contains('hcc-xx-slip-actions') || el.classList.contains('hcc-xx-toast')) {
        // Keep interactive nodes available on screen after printing.
        groups.push(el);
        current = null;
        return;
      }
      if (el.classList.contains('hcc-xx-slip-head') || el.classList.contains('hcc-xx-asker')) {
        groups.push(el); current = null; return;
      }
      if (el.classList.contains('hcc-xx-box-grid')) {
        groups.push(el); current = null; return;
      }
      if (el.classList.contains('hcc-xx-luan-lv')) {
        groups.push(el); current = null; return;
      }
      var heading = el.matches('h3.hcc-xx-sec-h');
      if (!current || current.closed || heading) {
        current = document.createElement('div');
        current.className = 'xx-print-group';
        groups.push(current);
      }
      current.appendChild(el);
      if (el.classList.contains('hcc-xx-poem-grid')) current.closed = true;
    });

    var box = flat.filter(function (el) { return el.classList.contains('hcc-xx-box-grid'); })[0];
    var story = flat.filter(function (el) { return el.classList.contains('hcc-xx-story') && el.parentNode && el.parentNode.classList.contains('xx-print-group') && el.previousElementSibling && el.previousElementSibling.matches('h3'); })[0];
    if (box && story) {
      var pair = document.createElement('div');
      pair.className = 'xx-print-group xx-print-pair';
      var sg = story.parentNode;
      sg.classList.add('xx-print-story');
      groups[groups.indexOf(box)] = pair;
      groups.splice(groups.indexOf(sg), 1);
      pair.appendChild(sg);
      pair.appendChild(box);
    }
    flat.forEach(function (el) {
      el.classList.remove('xx-print-duplicate');
    });
    var asker = card.querySelector('.hcc-xx-asker');
    if (asker && card.querySelector('.hcc-xx-luan-q') &&
        asker.textContent.indexOf('Người thỉnh:') === -1) {
      asker.classList.add('xx-print-duplicate');
    }
    groups.forEach(function (g) { body.appendChild(g); });
    sections.forEach(function (el) {
      if (el.classList.contains('hcc-xx-sec') && el.parentNode === body) body.removeChild(el);
    });
  }

  function prepare() {
    restore();
    var wrap = document.querySelector('#hcc-root .hcc-xx-slip-wrap:not(.hcc-xx-hidden)');
    var card = wrap && wrap.querySelector('.hcc-xx-slip');
    if (!card) return;

    active = true;
    var node = card;
    while (node && node !== document.documentElement) {
      var parent = node.parentElement;
      if (!parent) break;
      Array.prototype.forEach.call(parent.children, function (sibling) {
        if (sibling !== node && !/^(STYLE|LINK|SCRIPT)$/.test(sibling.tagName)) {
          sibling.classList.add('xx-print-hide');
          hidden.push(sibling);
        }
      });
      parent.classList.add('xx-print-path');
      path.push(parent);
      node = parent;
    }
    card.querySelectorAll('details').forEach(function (d) {
      detailsState.push({ el: d, open: d.open });
      d.open = true;
    });
    document.documentElement.classList.add('xx-print-active');
    regroup(card);

    // Measure under print rules before the browser paginates the document.
    var savedMedia = [];
    Array.prototype.forEach.call(document.styleSheets, function (sheet) {
      var rules;
      try { rules = sheet.cssRules; } catch (e) { return; }
      if (!rules) return;
      Array.prototype.forEach.call(rules, function (rule) {
        if (rule.type === CSSRule.MEDIA_RULE &&
            rule.cssText.indexOf('xx-print-active') !== -1) {
          savedMedia.push({ rule: rule, media: rule.media.mediaText });
          rule.media.mediaText = 'all';
        } else if (rule.type === CSSRule.MEDIA_RULE &&
            rule.cssText.indexOf('--xx-screen-inset') !== -1) {
          savedMedia.push({ rule: rule, media: rule.media.mediaText });
          rule.media.mediaText = 'not all';
        } else if (rule.type === CSSRule.MEDIA_RULE && sheet.ownerNode &&
            sheet.ownerNode.id === 'xx-current-styles') {
          // Evaluate responsive rules at the printable A4 width (about 703px).
          var mt = rule.media.mediaText;
          var match = /^\((min|max)-width:\s*(\d+)px\)$/.exec(mt);
          if (match) {
            var applies = match[1] === 'min' ? 703 >= Number(match[2]) : 703 <= Number(match[2]);
            savedMedia.push({ rule: rule, media: mt });
            rule.media.mediaText = applies ? 'all' : 'not all';
          }
        }
      });
    });
    expanded.push({ el: card, style: card.getAttribute('style') });
    var askerEl = card.querySelector('.hcc-xx-asker');
    if (askerEl) expanded.push({ el: askerEl, style: askerEl.getAttribute('style') });

    try {
      var pxPerMm = 96 / 25.4;
      var width = 186 * pxPerMm;
      var height = 272.5 * pxPerMm;
      card.style.setProperty('width', width + 'px', 'important');
      card.style.setProperty('max-width', width + 'px', 'important');
      card.classList.add('xx-print-measure');

      // Limit verse size independently so each line stays intact where possible.
      var lines = Array.prototype.slice.call(card.querySelectorAll('.hcc-xx-poem-lines span'));
      var poemLimit = 1.3;
      lines.forEach(function (line) {
        card.style.setProperty('--xx-print-poem', '1');
        var range = document.createRange();
        range.selectNodeContents(line);
        var rects = range.getClientRects();
        var longest = 0;
        for (var j = 0; j < rects.length; j++) longest = Math.max(longest, rects[j].width);
        if (rects.length > 1 && line.clientWidth > 0) {
          var total = 0;
          for (var k = 0; k < rects.length; k++) total += rects[k].width;
          longest = total;
        }
        if (longest > 0) poemLimit = Math.min(poemLimit, (line.clientWidth - 2) / longest);
      });

      function setScale(scale) {
        card.style.setProperty('--xx-print-scale', scale.toFixed(3));
        card.style.setProperty('--xx-print-poem', Math.min(scale, Math.max(.45, poemLimit)).toFixed(3));
      }
      function fits(scale) {
        setScale(scale);
        return card.getBoundingClientRect().height <= height - 2;
      }

      var low = .45, high = 1.3;
      if (fits(high)) low = high;
      else {
        for (var i = 0; i < 11; i++) {
          var mid = (low + high) / 2;
          if (fits(mid)) low = mid;
          else high = mid;
        }
      }
      // Floor to the CSS variable's precision to avoid rounding into overflow.
      setScale(Math.floor(low * 1000) / 1000);
    } finally {
      card.classList.remove('xx-print-measure');
      card.style.removeProperty('width');
      card.style.removeProperty('max-width');
      savedMedia.forEach(function (item) { item.rule.media.mediaText = item.media; });
    }
  }

  window.addEventListener('beforeprint', prepare);
  window.addEventListener('afterprint', restore);
})();

/* Keep separators only between phrases on the same line. */
(function () {
  function tidySeparators() {
    document.querySelectorAll('#hcc-root .hcc-xx-sep').forEach(function (sep) {
      var before = sep.previousElementSibling, after = sep.nextElementSibling;
      if (!before || !after) return;
      sep.classList.remove('is-hidden');
      var parent = sep.parentElement;
      var available = parent.getBoundingClientRect().width;
      var ps = getComputedStyle(parent);
      available -= parseFloat(ps.paddingLeft) + parseFloat(ps.paddingRight);
      var need = before.getBoundingClientRect().width + after.getBoundingClientRect().width +
        sep.getBoundingClientRect().width + 2 * (parseFloat(ps.columnGap) || 0);
      if (available > 0 && need > available + .5) sep.classList.add('is-hidden');
    });
  }
  function begin() {
    var mount = document.getElementById('xx-slip-mount');
    if (mount && window.MutationObserver) {
      new MutationObserver(tidySeparators).observe(mount, { childList: true, subtree: true });
    }
    window.addEventListener('resize', tidySeparators);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(tidySeparators);
    tidySeparators();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', begin);
  else begin();

  // Load the matching stylesheet while preserving the existing Blogger embed URLs.
  // An inline copy remains readable, so printing can measure the actual print layout.
  var cssVersion = '19dd28ed';
  document.querySelectorAll('link[rel="stylesheet"]').forEach(function (link) {
    var href = link.getAttribute('href') || '';
    if (!/\/huyencocac\/xinxam\/xinxam\.css(?:\?|$)/.test(href)) return;
    var fresh = BASE + 'xinxam.css?v=' + cssVersion;

    function fallback() {
      var next = link.cloneNode(false);
      next.href = fresh;
      next.crossOrigin = 'anonymous';
      next.id = 'xx-current-styles';
      next.onload = function () {
        if (link.parentNode) link.parentNode.removeChild(link);
      };
      next.onerror = function () {
        if (next.parentNode) next.parentNode.removeChild(next);
      };
      if (link.parentNode) link.parentNode.insertBefore(next, link.nextSibling);
    }
    if (!window.fetch) { fallback(); return; }
    fetch(fresh, { mode: 'cors' }).then(function (res) {
      if (!res.ok) throw new Error('CSS ' + res.status);
      return res.text();
    }).then(function (text) {
      if (!link.parentNode) return;
      var style = document.createElement('style');
      style.id = 'xx-current-styles';
      style.setAttribute('data-version', cssVersion);
      style.textContent = text;
      link.parentNode.insertBefore(style, link.nextSibling);
      link.parentNode.removeChild(link);
    }).catch(fallback);
  });
})();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
