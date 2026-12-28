/* ==========================================================================
   Optional private sync between your own devices, through a secret gist in
   YOUR OWN GitHub account. The token stays in this browser and is sent only
   to api.github.com. It is never written to the repo, the gist, an export
   file or a sync code.

   Photos of your working go to separate secret gists, one per paper (assets/photos.js).

   run(): send new photos -> read the gist -> merge it into this device -> write the result back.
   Both sides are always merged (Progress.merge), so no attempt is overwritten.
   ========================================================================== */
var Sync = (function () {
  var API = 'https://api.github.com';
  function k() { return 'pyq_sync:' + (Progress.user() || ''); }
  function conf() { try { return JSON.parse(localStorage.getItem(k())) || {}; } catch (e) { return {}; } }
  function setConf(c) { localStorage.setItem(k(), JSON.stringify(c)); }
  function on() { return !!(Progress.user() && conf().token); }
  function fileName(u) { return 'ugc-net-progress-' + u.toLowerCase() + '.json'; }

  function call(token, method, path, body) {
    return fetch(API + path, {
      method: method, cache: 'no-store', body: body ? JSON.stringify(body) : undefined,
      headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json' }
    }).then(function (r) {
      if (r.ok) return r.json();
      var e = new Error(r.status === 401 ? 'GitHub did not accept the token. It may be wrong or expired.'
        : r.status === 403 ? 'The token is not allowed to do this. Give it the "Gists" permission: Read and write.'
        : 'GitHub answered with error ' + r.status + '.');
      e.status = r.status; throw e;
    });
  }

  function find(token, name, page) {
    return call(token, 'GET', '/gists?per_page=100&page=' + page).then(function (list) {
      var hit = list.find(function (g) { return g.files && g.files[name]; });
      if (hit) return hit.id;
      return list.length === 100 && page < 10 ? find(token, name, page + 1) : null;
    });
  }

  function read(token, id, name) {
    return call(token, 'GET', '/gists/' + id).then(function (g) {
      if (g.public) throw new Error('The progress gist is public. Delete it on GitHub and sync again to get a secret one.');
      var f = g.files[name];
      if (!f) return null;
      return f.truncated ? fetch(f.raw_url, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('Could not read the full gist.'); return r.text(); }) : f.content;
    });
  }

  var running = null;
  function run() {
    if (running) return running;
    var user = Progress.user(), c = conf(), name = user && fileName(user);
    if (!user || !c.token) return Promise.reject(new Error('Sync is not set up.'));
    function same() { if (Progress.user() !== user) throw new Error('The name was changed during the sync.'); }
    var photoError = null;
    running = (window.Photos ? Photos.push(function (m, p, b) { return call(c.token, m, p, b); }, user).catch(function (e) { photoError = e; }) : Promise.resolve()).then(function () {
      return c.gist || find(c.token, name, 1);
    }).then(function (id) {
      if (!id) {
        same();
        return call(c.token, 'POST', '/gists', { description: 'UGC NET practice progress (' + user + ')', public: false,
          files: (function (f) { f[name] = { content: JSON.stringify(Progress.load()) }; return f; })({}) }).then(function (g) { return g.id; });
      }
      return read(c.token, id, name).then(function (text) {
        var remote = null;
        // a gist that can't be read is left alone, never replaced
        if (text) { try { remote = JSON.parse(text); } catch (e) { throw new Error('The saved copy on GitHub could not be read, so nothing was changed.'); } }
        same();
        var data = Progress.load();
        if (remote) { data = Progress.merge(data, remote); Progress.save(data); }
        if (remote && JSON.stringify([remote.tests, remote.inProgress, remote.photos || {}]) === JSON.stringify([data.tests, data.inProgress, data.photos])) return id;
        return call(c.token, 'PATCH', '/gists/' + id, { files: (function (f) { f[name] = { content: JSON.stringify(data) }; return f; })({}) }).then(function () { return id; });
      });
    }).then(function (id) {
      var now = conf();
      if (Progress.user() === user && now.token) { now.gist = id; now.last = new Date().toISOString(); setConf(now); }
      if (photoError && photoError.status !== 401 && photoError.status !== 403) throw new Error('Scores and notes are synced, but the photos are not: ' + photoError.message);
      return id;
    }).catch(function (e) {
      if (e.status === 404 && c.gist && Progress.user() === user) { var n = conf(); delete n.gist; setConf(n); e.message = 'The saved copy was not found on GitHub. Press Sync now to look again.'; }
      throw e;
    });
    var done = function () { running = null; };
    running.then(done, done);
    return running;
  }

  function start(token) { setConf({ token: token.trim() }); return run().catch(function (e) { if (e.status === 401 || e.status === 403) stop(); throw e; }); }
  function stop() { localStorage.removeItem(k()); }

  function gist(id) { return call(conf().token, 'GET', '/gists/' + encodeURIComponent(id)); }

  return { on: on, run: run, gist: gist, start: start, stop: stop, last: function () { return conf().last || null; } };
})();
