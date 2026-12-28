/* ==========================================================================
   Progress store — everything about your attempts lives in ONE object:

   {
     app: "ugc-net-combo", version: 1, updated: "<ISO time>",
     tests: {
       "<slug>": { attempts: [ { id, date, correct, wrong, skipped, total, marks,
                                 maxMarks, timeTakenSec, answers: {Q1:"B",...},
                                 topics: { "<topic>": {correct,wrong,skipped,total} },
                                 paper, refs: ["p2:41",...], res: "cwsc...",       // question, c/w/s
                                 how: {Q3:"guess"|"noidea"}, notes: {Q3:"..."} } ] }
     },
     inProgress: {
       "<slug>": { answers, visited, current, remainingMs, savedAt }
     },
     photos: { "<id>": { p: paper, r: "p2:41", d: date, g: gist, x: deleted } }   // the pictures are in assets/photos.js
   }

   It is kept in the browser (localStorage) automatically, and can be
   exported to / imported from a single JSON file, so the same file works
   on phone and laptop. Importing MERGES: attempts are matched by id, so
   nothing is lost or duplicated when you combine files from two devices.
   ========================================================================== */
var Progress = (function () {
  var KEY = 'combo_progress_v1';
  var REPO_FILE = 'progress/progress.json';   // optional copy kept in the repo

  // Each person has their own copy in the browser. Without a name, the old single key is used.
  var USERS = ['Prathamesh', 'Mukesh', 'Kirti', 'Ruchi', 'Suraj'], USER_KEY = 'pyq_user';
  var TITLES = { Prathamesh: 'sir', Mukesh: 'sir', Kirti: 'ma’am', Ruchi: 'ma’am', Suraj: 'sir' };   // shown on the page only; saved data uses the plain name
  function label(u) { return u ? u + ' ' + TITLES[u] : ''; }
  function user() { try { var u = localStorage.getItem(USER_KEY); return USERS.indexOf(u) !== -1 ? u : null; } catch (e) { return null; } }
  function key() { var u = user(); return u ? KEY + ':' + u : KEY; }
  function setUser(u) {
    if (USERS.indexOf(u) === -1) return;
    var old = localStorage.getItem(KEY), mine = localStorage.getItem(KEY + ':' + u);
    localStorage.setItem(USER_KEY, u);
    if (old && !mine) { localStorage.setItem(KEY + ':' + u, old); localStorage.removeItem(KEY); }   // keep what was done before names
  }

  function empty() { return { app: 'ugc-net-combo', version: 1, updated: null, tests: {}, inProgress: {}, photos: {} }; }

  function load() {
    var data;
    try { data = JSON.parse(localStorage.getItem(key())) || empty(); } catch (e) { data = empty(); }
    data.tests = data.tests || {}; data.inProgress = data.inProgress || {}; data.photos = data.photos || {};
    // one-time migration of the old "last score only" record
    try {
      var old = JSON.parse(localStorage.getItem('combo_last') || 'null');
      if (old) {
        Object.keys(old).forEach(function (slug) {
          var r = old[slug], t = data.tests[slug] = data.tests[slug] || { attempts: [] };
          if (!t.attempts.length) t.attempts.push({ id: 'legacy-' + slug, date: null, correct: r.correct, wrong: r.wrong,
            skipped: r.total - r.correct - r.wrong, total: r.total, marks: r.marks });
        });
        localStorage.removeItem('combo_last');
        save(data);
      }
    } catch (e) {}
    return data;
  }

  function save(data) {
    data.updated = new Date().toISOString();
    try { localStorage.setItem(key(), JSON.stringify(data)); return true; } catch (e) { console.warn('could not save progress', e); return false; }
  }

  // photo records only; read again only when something was saved (a review asks for them 150 times)
  var seen = null, seenPhotos = {};
  function photos() { var raw = localStorage.getItem(key()); if (raw !== seen || raw === null) { seenPhotos = load().photos; seen = raw; } return seenPhotos; }

  function attempts(slug) { var t = load().tests[slug]; return t ? t.attempts : []; }

  function addAttempt(slug, rec) {
    var data = load();
    var t = data.tests[slug] = data.tests[slug] || { attempts: [] };
    rec.id = rec.id || (Date.now().toString(36) + Math.random().toString(36).slice(2, 7));
    rec.date = rec.date || new Date().toISOString();
    t.attempts.push(rec);
    delete data.inProgress[slug];
    save(data);
  }

  function getInProgress(slug) { return load().inProgress[slug] || null; }
  function setInProgress(slug, state) { var d = load(); state.savedAt = state.savedAt || new Date().toISOString(); d.inProgress[slug] = state; save(d); }
  function clearInProgress(slug) { var d = load(); delete d.inProgress[slug]; save(d); }

  // fills in fields that attempts saved by an older version don't have
  function upgradeAttempts(slug, fn) {
    var d = load(), t = d.tests[slug], changed = false;
    if (t) t.attempts.forEach(function (a) { if (a.answers && !a.res) { fn(a); changed = true; } });
    if (changed) save(d);
  }

  // the latest result of every question of a paper that you have had in any test
  function latest(paper) {
    var d = load(), all = [], last = {};
    Object.keys(d.tests).forEach(function (slug) { d.tests[slug].attempts.forEach(function (a) { if (a.paper === paper && a.refs && a.res) all.push(a); }); });
    all.sort(function (x, y) { return String(x.date || '').localeCompare(String(y.date || '')); });
    all.forEach(function (a, n) {
      a.refs.forEach(function (ref, i) {
        var q = 'Q' + (i + 1), was = last[ref];
        last[ref] = { ref: ref, n: n, i: i, result: a.res[i], given: (a.answers || {})[q] || null, how: (a.how || {})[q] || null,
                      note: (a.notes || {})[q] || (was && was.note) || '' };
      });
    });
    return Object.keys(last).map(function (r) { return last[r]; });
  }

  // Every question of a paper whose LATEST result is wrong, skipped, guessed or no idea.
  // Longest-ago first, so repeated redo sets work through all of them.
  function mistakes(paper) {
    return latest(paper).filter(function (m) { return m.result !== 'c' || m.how; })
      .sort(function (x, y) { return x.n - y.n || x.i - y.i; });
  }

  // numbers from a file or a gist end up in the page, so make sure they really are numbers
  function clean(a) {
    ['correct', 'wrong', 'skipped', 'total', 'marks', 'maxMarks', 'timeTakenSec'].forEach(function (k) { if (a[k] != null) a[k] = +a[k] || 0; });
    a.id = String(a.id);
    return a;
  }

  // ---- merge two progress objects (used by import and repo-load) ----
  function merge(base, incoming) {
    if (!incoming || !incoming.tests) throw new Error('Not a progress file');
    Object.keys(incoming.tests).forEach(function (slug) {
      var into = base.tests[slug] = base.tests[slug] || { attempts: [] };
      var have = {}; into.attempts.forEach(function (a) { have[a.id] = true; });
      (incoming.tests[slug].attempts || []).forEach(function (a) { if (!have[a.id]) { into.attempts.push(clean(a)); have[a.id] = true; } });
      into.attempts.sort(function (x, y) { return String(x.date || '').localeCompare(String(y.date || '')); });
    });
    // photo records: join both sides; once deleted, a photo stays deleted
    var ph = {}, mine = base.photos || {}, theirs = incoming.photos || {};
    Object.keys(mine).concat(Object.keys(theirs)).sort().forEach(function (id) {
      if (ph[id] || !/^[a-z0-9]{6,40}$/.test(id)) return;
      var a = mine[id] || {}, b = theirs[id] || {}, m = { p: String(a.p || b.p || ''), r: String(a.r || b.r || ''), d: String(a.d || b.d || '') };
      var g = [a.g, b.g].filter(function (x) { return /^[0-9a-f]+$/i.test(x || ''); }).sort()[0], x = Math.max(+a.x || 0, +b.x || 0);
      if (g) m.g = g; if (x) m.x = x;
      ph[id] = m;
    });
    base.photos = ph;
    // unfinished tests: keep whichever copy was saved most recently
    Object.keys(incoming.inProgress || {}).forEach(function (slug) {
      var a = base.inProgress[slug], b = incoming.inProgress[slug];
      if (!a || String(b.savedAt) > String(a.savedAt)) base.inProgress[slug] = b;
    });
    // ... but not one that was already submitted on another device
    Object.keys(base.inProgress).forEach(function (slug) {
      var at = (base.tests[slug] || { attempts: [] }).attempts, saved = String(base.inProgress[slug].savedAt || '');
      if (at.some(function (a) { return String(a.date || '') > saved; })) delete base.inProgress[slug];
    });
    return base;
  }

  function exportFile() {
    return (window.Photos ? Photos.dump() : Promise.resolve({})).then(function (pics) {
    var data = load();
    if (Object.keys(pics).length) data.photoData = pics;
    var blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'progress.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });
  }

  function importFile(file) {
    return file.text().then(function (txt) {
      var file = JSON.parse(txt), data = merge(load(), file);
      save(data);
      return window.Photos && file.photoData ? Photos.restore(file.photoData).then(function () { return data; }) : data;
    });
  }

  function loadFromRepo() {
    return fetch(REPO_FILE + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('No ' + REPO_FILE + ' in the repo yet'); return r.json(); })
      .then(function (incoming) { var data = merge(load(), incoming); save(data); return data; });
  }


  // ---- import a saved coaching-site report page (needs assets/report-map.js) ----
  // The report marks the answer key with "is_correct_ans" and your wrong pick with
  // "is_wrong_ans". A question you answered correctly is marked only by a trailing
  // space after "is_correct_ans" in the class attribute; no marker = not attempted.
  function readReport(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var picks = {};   // serial -> { given: 'A'|null, key: 'B' }
    doc.querySelectorAll('div.qus_ans_wrap').forEach(function (b) {
      var serial = parseInt(b.getAttribute('data-serial'), 10);
      var lis = b.querySelectorAll('.ans_wrapper_mock li.English');
      if (!lis.length) lis = b.querySelectorAll('.ans_wrapper_mock li');
      var key = null, given = null, attempted = false;
      Array.prototype.slice.call(lis, 0, 4).forEach(function (li, i) {
        var cls = li.getAttribute('class') || '', L = 'ABCD'[i];
        if (cls.indexOf('is_correct_ans') !== -1) { key = L; if (/is_correct_ans\s+$/.test(cls)) attempted = true; }
        if (cls.indexOf('is_wrong_ans') !== -1) given = L;
      });
      if (!given && attempted) given = key;
      picks[serial] = { given: given, key: key };
    });
    return picks;
  }

  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }

  // Adds the report as one attempt each for Paper 1, Paper 2 and the full mock of test N.
  function importReport(html, testNo) {
    if (!window.REPORT_MAP || !REPORT_MAP[testNo]) throw new Error('No question map for test ' + testNo);
    var picks = readReport(html);
    var n = Object.keys(picks).length;
    if (!n) throw new Error('No questions found — save the full report page (Ctrl+S) and try again');
    var data = load(), summary = {};
    ['p1', 'p2', 'full'].forEach(function (tag) {
      var m = REPORT_MAP[testNo][tag], slug = 'combo-' + (testNo < 10 ? '0' : '') + testNo + '-' + tag;
      var answers = {}, topics = {}, c = 0, w = 0, sk = 0;
      m.serials.forEach(function (serial, i) {
        var qid = 'Q' + (i + 1), p = picks[serial] || {}, key = m.key[i], topic = m.topics[i];
        var out = 'skipped';
        if (p.given) { answers[qid] = p.given; if (p.given === key) { out = 'correct'; c++; } else { out = 'wrong'; w++; } } else sk++;
        var ts = topics[topic] = topics[topic] || { correct: 0, wrong: 0, skipped: 0, total: 0 };
        ts[out]++; ts.total++;
      });
      var t = data.tests[slug] = data.tests[slug] || { attempts: [] };
      var id = 'report-' + slug + '-' + hash(JSON.stringify(answers));
      if (!t.attempts.some(function (a) { return a.id === id; })) {
        t.attempts.push({ id: id, date: new Date().toISOString(), source: 'coaching report', correct: c, wrong: w,
          skipped: sk, total: m.serials.length, marks: c * 2, maxMarks: m.serials.length * 2, answers: answers, topics: topics });
      }
      summary[tag] = c + ' correct, ' + w + ' wrong, ' + sk + ' skipped';
    });
    save(data);
    return summary;
  }


  // ---- whole progress as a copy-paste text code (compressed when the browser supports it) ----
  function b64url(bytes) { var s = ''; bytes.forEach(function (b) { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64url(t) { t = t.replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; var s = atob(t), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  function streamBytes(bytes, stream) { return new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }

  function exportCode() {
    var json = JSON.stringify(load()), bytes = new TextEncoder().encode(json);
    if (window.CompressionStream) return streamBytes(bytes, new CompressionStream('deflate-raw')).then(function (z) { return 'P1z.' + b64url(z); });
    return Promise.resolve('P1j.' + b64url(bytes));
  }

  function importCode(code) {
    code = String(code || '').trim();
    var kind = code.slice(0, 4), body = code.slice(4);
    var p = kind === 'P1z.' ? (window.DecompressionStream ? streamBytes(unb64url(body), new DecompressionStream('deflate-raw')) : Promise.reject(new Error('This browser cannot read compressed codes'))) :
            kind === 'P1j.' ? Promise.resolve(unb64url(body)) : Promise.reject(new Error('Not a progress code'));
    return p.then(function (bytes) { var data = merge(load(), JSON.parse(new TextDecoder().decode(bytes))); save(data); return data; });
  }

  function reset() { localStorage.removeItem(key()); }

  return { USERS: USERS, label: label, user: user, setUser: setUser, save: save, merge: merge, photos: photos, latest: latest, mistakes: mistakes, upgradeAttempts: upgradeAttempts,
           load: load, attempts: attempts, addAttempt: addAttempt, getInProgress: getInProgress,
           setInProgress: setInProgress, clearInProgress: clearInProgress,
           exportFile: exportFile, importFile: importFile, importReport: importReport, exportCode: exportCode, importCode: importCode, readReport: readReport, loadFromRepo: loadFromRepo, reset: reset };
})();
