/* ==========================================================================
   Photos of your written working, kept per question (paper + "p2:41") and name.

   - The picture itself is in this browser's IndexedDB, shrunk to a small JPEG.
   - Progress keeps only a short record of it: photos[id] = { p: paper, r: ref, d: date,
     g: gist id once uploaded, x: 1 once deleted }. Records merge like attempts do.
   - With sync on, pictures go to a secret gist in your own GitHub account, one gist
     per paper, separate from the progress gist. They are downloaded only when missing.
   ========================================================================== */
var Photos = (function () {
  var MAX = 3, SIDE = 1400, LIMIT = 380000;                 // pictures per question, longest side, characters per picture
  var GOOD = /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/, ID = /^[a-z0-9]{6,40}$/;
  var dbp = null;
  function db() {
    return dbp = dbp || new Promise(function (ok, bad) {
      var r = indexedDB.open('pyq_photos', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('pics'); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { dbp = null; bad(r.error); };
    });
  }
  function store(mode, fn) {
    return db().then(function (d) { return new Promise(function (ok, bad) {
      var t = d.transaction('pics', mode), q = fn(t.objectStore('pics'));
      t.oncomplete = function () { ok(q && q.result); }; t.onerror = t.onabort = function () { bad(t.error || new Error('The browser could not save the picture.')); };
    }); });
  }
  function get(id) { return store('readonly', function (s) { return s.get(id); }).catch(function () { return null; }); }
  function put(id, data) { return store('readwrite', function (s) { return s.put(data, id); }); }
  function drop(id) { return store('readwrite', function (s) { return s.delete(id); }).catch(function () {}); }

  function shrink(file) {
    return new Promise(function (ok, bad) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onerror = function () { URL.revokeObjectURL(url); bad(new Error('This file is not a picture the browser can open.')); };
      im.onload = function () {
        var side = SIDE, out;
        for (var i = 0; i < 6; i++) {
          var k = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
          var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
          out = c.toDataURL('image/jpeg', 0.72);
          if (out.length <= LIMIT) break;
          side = Math.round(side * 0.8);
        }
        URL.revokeObjectURL(url);
        if (GOOD.test(out)) ok(out); else bad(new Error('The picture could not be read.'));
      };
      im.src = url;
    });
  }

  function records() { return Progress.photos(); }
  function list(paper, ref, since) {
    var all = records();
    return Object.keys(all).filter(function (id) { var m = all[id]; return ID.test(id) && !m.x && m.p === paper && m.r === ref && (!since || String(m.d) >= since); })
      .sort(function (a, b) { return String(all[a].d).localeCompare(String(all[b].d)); }).map(function (id) { return { id: id, date: all[id].d, gist: all[id].g }; });
  }
  function mark(id, fields) { var d = Progress.load(); d.photos[id] = Object.assign(d.photos[id] || {}, fields); if (!Progress.save(d)) throw new Error('This browser\'s storage is full.'); }

  function add(paper, ref, file) {
    if (list(paper, ref).length >= MAX) return Promise.reject(new Error('This question already has ' + MAX + ' pictures. Delete one first.'));
    var user = Progress.user();
    return shrink(file).then(function (data) {
      if (Progress.user() !== user) throw new Error('The name was changed.');
      var id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      return put(id, data).then(function () { mark(id, { p: paper, r: ref, d: new Date().toISOString() }); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); return id; });
    });
  }
  function remove(id) { mark(id, { x: 1 }); return drop(id); }

  // ---- your own GitHub gists (token handling is in sync.js) ----
  // sends new pictures, removes deleted ones. call(method, path, body) talks to api.github.com
  function push(call, user) {
    function same() { if (Progress.user() !== user) throw new Error('The name was changed during the sync.'); }
    var all = records(), up = {}, chain = Promise.resolve();
    Object.keys(all).forEach(function (id) { var m = all[id]; if (!m.x && !m.g && ID.test(id)) (up[m.p] = up[m.p] || []).push(id); });
    Object.keys(up).forEach(function (paper) {
      while (up[paper].length) (function (ids) {                        // small batches
        chain = chain.then(function () { return Promise.all(ids.map(get)); }).then(function (pics) {
          same();
          var files = {}, sent = ids.filter(function (id, i) { if (pics[i]) files[id + '.txt'] = { content: pics[i] }; return pics[i]; });
          if (!sent.length) return;
          var now = records(), count = {};
          Object.keys(now).forEach(function (id) { var m = now[id]; if (m.g && m.p === paper && !m.x) count[m.g] = (count[m.g] || 0) + 1; });
          var home = Object.keys(count).sort().find(function (g) { return count[g] < 250; });     // GitHub returns at most 300 files of a gist
          var make = function () { return call('POST', '/gists', { description: 'UGC NET practice photos (' + user + ', ' + paper + ')', public: false, files: files }); };
          return (home ? call('PATCH', '/gists/' + home, { files: files }).catch(function (e) { if (e.status === 404) return make(); throw e; }) : make())
            .then(function (g) { same(); sent.forEach(function (id) { mark(id, { g: g.id }); }); });
        });
      })(up[paper].splice(0, 5));
    });
    Object.keys(all).forEach(function (id) {
      var m = all[id]; if (!m.x || !m.g || m.x === 2) return;
      chain = chain.then(function () {
        same(); var f = {}; f[id + '.txt'] = null;
        return call('PATCH', '/gists/' + m.g, { files: f }).catch(function (e) { if (e.status !== 404 && e.status !== 422) throw e; });     // already gone
      }).then(function () { same(); mark(id, { x: 2 }); });
    });
    return chain;
  }
  var pulls = {};
  // the picture from this browser, or from the gist when it was taken on another device
  function fetchOne(p) {
    return get(p.id).then(function (data) {
      if (data || !p.gist || !window.Sync || !Sync.on()) return data || null;
      pulls[p.gist] = pulls[p.gist] || Sync.gist(p.gist).then(function (g) {
        return Promise.all(Object.keys(g.files || {}).map(function (n) {
          var id = n.replace(/\.txt$/, ''), f = g.files[n]; if (!ID.test(id)) return;
          return get(id).then(function (have) {
            if (have) return;
            return (f.truncated ? fetch(f.raw_url, { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }) : Promise.resolve(f.content)).then(function (t) { if (GOOD.test(t)) return put(id, t); });
          });
        }));
      }).finally(function () { delete pulls[p.gist]; });
      return pulls[p.gist].then(function () { return get(p.id); });
    });
  }

  // for Export file / Import file
  function dump() {
    var all = records(), out = {};
    return Promise.all(Object.keys(all).filter(function (id) { return !all[id].x; }).map(function (id) { return get(id).then(function (t) { if (t) out[id] = t; }); })).then(function () { return out; });
  }
  function restore(pics) { return Promise.all(Object.keys(pics || {}).filter(function (id) { return ID.test(id) && GOOD.test(pics[id]); }).map(function (id) { return put(id, pics[id]); })); }

  // ---- the row of pictures under a note ----
  // opts: paper, ref, since (hide older pictures during a test: they can give the answer away), canAdd, onChange
  function row(opts) {
    var box = document.createElement('div'); box.className = 'photo-row';
    var msg = document.createElement('span'); msg.className = 'meta'; msg.setAttribute('role', 'status');
    function pick(label, camera) {
      var l = document.createElement('label'), i = document.createElement('input');
      l.className = 'btn btn-small photo-add'; l.textContent = label;
      i.type = 'file'; i.accept = 'image/*'; i.className = 'photo-input'; if (camera) i.setAttribute('capture', 'environment');
      i.onchange = function () { var f = i.files[0]; i.value = ''; if (f) take(f); };
      l.append(i); return l;
    }
    function take(f) {
      msg.textContent = 'Saving picture…';
      return add(opts.paper, opts.ref, f).then(function () { msg.textContent = ''; draw(); if (opts.onChange) opts.onChange(); }).catch(function (e) { msg.textContent = e.message || 'The picture could not be saved.'; });
    }
    function draw() {
      var pics = list(opts.paper, opts.ref, opts.since);
      box.textContent = '';
      pics.forEach(function (p, n) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'photo-thumb'; b.textContent = '…'; b.setAttribute('aria-label', 'Open picture ' + (n + 1) + ' of your working');
        fetchOne(p).then(function (data) {
          if (!data) { b.textContent = p.gist && !(window.Sync && Sync.on()) ? 'On your other device. Turn on sync.' : 'Not on this device yet'; b.classList.add('none'); b.onclick = function () { view(p, null, draw, opts); }; return; }
          var im = new Image(); im.alt = ''; im.src = data; b.textContent = ''; b.append(im); b.onclick = function () { view(p, data, draw, opts); };
        }).catch(function () { b.textContent = 'Could not load'; b.classList.add('none'); });
        box.append(b);
      });
      if (opts.canAdd !== false && pics.length < MAX) {
        if (window.matchMedia('(pointer:coarse)').matches) box.append(pick('📷 Take photo', true));
        box.append(pick('🖼 Add picture', false));
      }
      box.append(msg);
    }
    draw(); box.take = take;
    return box;
  }
  function view(p, data, redraw, opts) {
    var o = document.createElement('div'); o.className = 'modal-overlay photo-view';
    var b = document.createElement('div'); b.className = 'modal-box'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', 'Your working');
    if (data) { var im = new Image(); im.alt = 'Photo of your working'; im.src = data; b.append(im); }
    else { var t = document.createElement('p'); t.textContent = 'This picture is not on this device yet. If it was taken on another device, sync there first, then here.'; b.append(t); }
    var info = document.createElement('div'); info.className = 'meta'; info.textContent = new Date(p.date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
    var act = document.createElement('div'); act.className = 'modal-actions';
    function btn(text, fn) { var x = document.createElement('button'); x.type = 'button'; x.className = 'btn'; x.textContent = text; x.onclick = fn; act.append(x); return x; }
    if (data) { var s = document.createElement('a'); s.className = 'btn'; s.textContent = '⬇ Save picture'; s.href = data; s.download = 'working-' + opts.paper + '-' + opts.ref.replace(':', '-q') + '.jpg'; act.append(s); }
    btn('Delete', function () { if (confirm('Delete this picture from all your devices?')) remove(p.id).then(function () { o.remove(); redraw(); if (opts.onChange) opts.onChange(); }); });
    btn('Close', function () { o.remove(); }).classList.add('btn-primary');
    b.append(info, act); o.append(b); o.onclick = function (e) { if (e.target === o) o.remove(); };
    document.body.append(o);
  }
  return { list: list, add: add, remove: remove, row: row, push: push, dump: dump, restore: restore };
})();
