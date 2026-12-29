/* The PYQ papers. To add a paper, put its two files in pyq-papers/ and add one line to PYQ_PAPERS.
   Everything else is worked out from that line: 5 daily sets (10 Paper 1 + 20 Paper 2, in the
   paper's own order), Paper 1, Paper 2 and the full mock. No question is stored twice. */
var PYQ_PAPERS = [   // this week's paper goes on top
  { id: '2018-dec-20-s1', name: 'December 2018', session: '20 December 2018, Shift 1' },
  { id: '2019-jun-24-s1', name: 'June 2019', session: '24 June 2019, Shift 1' },
  { id: '2019-dec-04-s1', name: 'December 2019', session: '4 December 2019, Shift 1' },
  { id: '2023-jun-17-s1', name: 'June 2023', session: '17 June 2023, Shift 1', sets: false }   // Sunday mock, 10 January
];

var TESTS_MANIFEST = [];
PYQ_PAPERS.forEach(function (p) {
  var p1 = 'pyq-papers/' + p.id + '-p1.md', p2 = 'pyq-papers/' + p.id + '-p2.md';
  function add(tag, title, minutes, parts) {
    TESTS_MANIFEST.push({
      slug: 'pyq-' + p.id + '-' + tag, title: p.name + ' · ' + title, category: p.name + ' (' + p.session + ')',
      paper: p.id, parts: parts,                                             // [{ file, from, to }] question numbers, inclusive
      questions: parts.reduce(function (n, x) { return n + x.to - x.from + 1; }, 0),
      minutes: minutes, marksPerQuestion: 2, negativeMarking: 0
    });
  }
  for (var d = 1; d <= 5 && p.sets !== false; d++) {   // sets: false = whole paper only, no daily sets
    add('d' + d, 'Day ' + d, 36, [{ file: p1, from: d * 10 - 9, to: d * 10 }, { file: p2, from: d * 20 - 19, to: d * 20 }]);
  }
  add('p1', 'Paper 1', 60, [{ file: p1, from: 1, to: 50 }]);
  add('p2', 'Paper 2', 120, [{ file: p2, from: 1, to: 100 }]);
  add('full', 'Full mock (Paper 1 + 2)', 180, [{ file: p1, from: 1, to: 50 }, { file: p2, from: 1, to: 100 }]);
});
