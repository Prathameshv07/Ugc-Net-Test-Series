/* ==========================================================================
   Weak topics (home page). For every question you have answered in any test of
   any paper, takes the LATEST result and groups what was lost by unit and topic.
   Topics are read from the paper files, so nothing has to be typed in here for a
   new paper. A topic that fits no unit is shown under "Other".
   ========================================================================== */
var Weak = (function () {
  var UNITS = {
    p2: [
      ['OS', /^(Memory Management|Disk Scheduling|Process Management|CPU Scheduling|OS:|Deadlock|System Software)/],
      ['DBMS', /^(SQL|Normalization|Transactions|ER Model|Data Warehousing|Big Data|DBMS)/],
      ['TOC & Compiler', /^(Finite Automata|Parsing|Turing|Chomsky|CFL|Compilers)/],
      ['SE', /^(Software Testing|SE:|SDLC|COCOMO)/],
      ['CN', /^(TCP|Subnetting|Network Security|OSI|Propagation|Flow Control|Cloud|MAC Layer|Data Communication|Application Layer|Hamming)/],
      ['COA & DL', /^(Combinational|Interrupts|Memory Hierarchy|K-Map|COA|Pipelining)/],
      ['DAA & DS', /^(Trees|Hashing|Time Complexity|BFS|Greedy|Algorithms|Sorting)/],
      ['DM', /^(Propositional|Graph Theory|Sets|Discrete|Probability|Groups|Linear Programming|Optimization)/],
      ['AI', /^(NLP|ANN|AI:)/],
      ['Prog & CG', /^(Programming|2D Trans|Computer Graphics|Web Programming|Language Design)/]
    ],
    p1: [
      ['Teaching Aptitude', /^Teaching/], ['Research Aptitude', /^Research/], ['Comprehension', /^Comprehension/], ['Communication', /^Communication/],
      ['Mathematics', /^Mathematical/], ['Logical Reasoning', /^Logical/], ['Data Interpretation', /^Data Interp/], ['ICT', /^ICT/],
      ['Environment', /^(Environment|People)/], ['Higher Education', /^Higher/]
    ]
  };
  function unitOf(tag, topic) { var u = UNITS[tag].find(function (x) { return x[1].test(topic); }); return u ? u[0] : 'Other'; }

  var cache = {};
  function topics(paper, tag) {      // question number -> topic
    var f = 'pyq-papers/' + paper + '-' + tag + '.md';
    return cache[f] = cache[f] || fetch(f).then(function (r) { if (!r.ok) throw new Error(f); return r.text(); }).then(function (t) {
      var out = {};
      t.split(/^## Q(?=\d+ - Hint\s*$)/m).slice(1).forEach(function (b) { var m = b.match(/^\*\*Topic:\*\*\s*(.+?)\s*$/m); out[parseInt(b, 10)] = m ? m[1] : 'Other'; });
      return out;
    }).catch(function (e) { delete cache[f]; throw e; });
  }

  // { p1: [{name, tot, wrong, noidea, skipped, guess, lost, topics: {name: {...}}}], p2: [...] }
  function compute() {
    var jobs = [];
    window.PYQ_PAPERS.forEach(function (p) {
      var all = Progress.latest(p.id);
      ['p1', 'p2'].forEach(function (tag) {
        var qs = all.filter(function (m) { return m.ref.indexOf(tag + ':') === 0; });
        if (qs.length) jobs.push(topics(p.id, tag).then(function (t) { return { tag: tag, qs: qs, t: t }; }));
      });
    });
    return Promise.all(jobs).then(function (parts) {
      var blank = function (name) { return { name: name, tot: 0, wrong: 0, noidea: 0, skipped: 0, guess: 0, lost: 0 }; }, D = { n: 0 };
      ['p1', 'p2'].forEach(function (tag) { D[tag] = UNITS[tag].map(function (u) { return u[0]; }).concat('Other').map(function (n) { var u = blank(n); u.topics = {}; return u; }); });
      parts.forEach(function (x) {
        x.qs.forEach(function (m) {
          var topic = x.t[+m.ref.slice(3)] || 'Other', name = unitOf(x.tag, topic), u = D[x.tag].find(function (y) { return y.name === name; });
          var tp = u.topics[topic] = u.topics[topic] || blank(topic);
          var st = m.how === 'noidea' ? 'noidea' : m.result === 'w' ? 'wrong' : m.result === 's' ? 'skipped' : m.how === 'guess' ? 'guess' : '';
          D.n++; [u, tp].forEach(function (y) { y.tot++; if (st) { y[st]++; y.lost++; } });
        });
      });
      ['p1', 'p2'].forEach(function (tag) { D[tag] = D[tag].filter(function (u) { return u.tot; }); });
      return D;
    });
  }

  var KINDS = [['wrong', 'Wrong', 'var(--wrong)'], ['noidea', 'No idea', 'var(--accent)'], ['skipped', 'Skipped', 'var(--muted)'], ['guess', 'Guessed', 'var(--warn)']];
  var paper = 'p2', run = 0;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function counts(x) { return KINDS.filter(function (k) { return x[k[0]]; }).map(function (k) { return k[1] + ' ' + x[k[0]]; }).join(' · ') || 'nothing lost'; }

  function draw(box) {
    var me = ++run;
    return compute().then(function (D) {
      if (me !== run) return;
      box.innerHTML = '';
      box.hidden = !D.n;
      if (!D.n) return;
      if (!D[paper].length) paper = paper === 'p2' ? 'p1' : 'p2';
      var head = el('div', 'weak-head'), l = el('div');
      l.append(el('b', '', 'Weak topics'), el('div', 'meta', 'Latest result of all ' + D.n + ' questions you have tried. Tap a unit for its topics.'));
      var tabs = el('div', 'weak-tabs');
      [['p2', 'Paper 2'], ['p1', 'Paper 1']].forEach(function (t) {
        var b = el('button', 'btn' + (paper === t[0] ? ' btn-primary' : ''), t[1]); b.type = 'button'; b.setAttribute('aria-pressed', paper === t[0]);
        b.disabled = !D[t[0]].length; b.onclick = function () { paper = t[0]; draw(box); }; tabs.append(b);
      });
      head.append(l, tabs); box.append(head);
      var key = el('div', 'weak-key meta');
      KINDS.forEach(function (k) { var s = el('span'), i = el('i'); i.style.background = k[2]; s.append(i, k[1]); key.append(s); });
      box.append(key);
      D[paper].slice().sort(function (a, b) { return b.lost / b.tot - a.lost / a.tot || b.lost - a.lost; }).forEach(function (u) {
        var d = el('details', 'weak-unit'), s = el('summary'), bar = el('span', 'weak-bar');
        KINDS.forEach(function (k) { var i = el('i'); i.style.width = 100 * u[k[0]] / u.tot + '%'; i.style.background = k[2]; bar.append(i); });
        s.append(el('span', 'weak-name', u.name), bar, el('span', 'meta', u.lost + ' of ' + u.tot + ' lost'));
        d.append(s);
        Object.keys(u.topics).map(function (t) { return u.topics[t]; }).sort(function (a, b) { return b.lost - a.lost || b.tot - a.tot; }).forEach(function (t) {
          var r = el('div', 'weak-topic'); r.append(el('span', '', t.name), el('span', 'meta', t.lost + ' of ' + t.tot + (t.lost ? ' · ' + counts(t) : ''))); d.append(r);
        });
        box.append(d);
      });
    }).catch(function () { if (me === run) { box.hidden = false; box.textContent = 'Weak topics could not be loaded. Reload the page to try again.'; } });
  }
  return { draw: draw, compute: compute, unitOf: unitOf };
})();
