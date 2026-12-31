/* The PYQ papers. To add a paper, put its two files in pyq-papers/ and add one line to PYQ_PAPERS.
   Everything else is worked out from that line: 5 daily sets (10 Paper 1 + 20 Paper 2, in the
   paper's own order), Paper 1, Paper 2 and the full mock. No question is stored twice. */
var PYQ_PAPERS = [   // this week's paper goes on top
  { id: '2018-dec-20-s1', name: 'December 2018', session: '20 December 2018, Shift 1' },
  { id: '2019-jun-24-s1', name: 'June 2019', session: '24 June 2019, Shift 1' },
  { id: '2019-dec-04-s1', name: 'December 2019', session: '4 December 2019, Shift 1' },
  { id: '2020-nov-11-s2', name: 'November 2020', session: '11 November 2020, Shift 2',
    missing: [61, 62, 63, 64, 65, 66, 67, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 81, 83, 85, 87, 89, 90] },
  { id: '2021-nov-26-s2', name: 'November 2021', session: '26 November 2021, Shift 2', missing: [27, 36] },   // figures not usable
  { id: '2022-oct-08-s1', name: 'October 2022', session: '8 October 2022, Shift 1' },
  { id: '2023-mar-11-s2', name: 'March 2023 (11 March)', session: '11 March 2023, Shift 2', missing: [82] },   // graph has no weights in our source
  { id: '2023-mar-15-s1', name: 'March 2023 (15 March)', session: '15 March 2023, Shift 1', missing: [81, 100] },   // 81: no figure, 100: no text
  { id: '2023-jun-17-s1', name: 'June 2023', session: '17 June 2023, Shift 1', sets: false },   // Sunday mock, 10 January
  { id: '2023-dec-07-s2', name: 'December 2023', session: '7 December 2023, Shift 2', sets: false,   // Sunday mock, 24 January
    missing: [4, 18, 58, 66, 67, 74, 92, 93, 94, 96, 97, 98, 99, 100] },   // 4, 18 dropped by NTA; the rest not readable
  { id: '2024-aug-23-s1', name: 'August 2024', session: '23 August 2024, Shift 1', sets: false },   // Sunday mock, 7 February
  { id: '2025-jan-06-s1', name: 'January 2025', session: '6 January 2025, Shift 1', missing: [91] },   // optional practice after 25 April, not a mock; 91 dropped by NTA
  { id: '2025-jun-26-s1', name: 'June 2025', session: '26 June 2025, Shift 1', sets: false },   // Sunday mock, 21 February
  { id: '2026-jan-02-s1', name: 'January 2026', session: '2 January 2026, Shift 1', sets: false },   // Sunday mock, 2 May
  { id: '2026-jun-22-s2', name: 'June 2026', session: '22 June 2026, Shift 2', sets: false },   // Sunday mock, 9 May
];

var TESTS_MANIFEST = [];
PYQ_PAPERS.forEach(function (p) {
  // p.missing: Paper 2 question numbers that our source could not read. They are left out, never made up.
  function part(tag, i, n) {                             // the i-th of n equal parts of one paper
    var nums = [], total = tag === 'p1' ? 50 : 100;
    for (var q = 1; q <= total; q++) if (tag === 'p1' || (p.missing || []).indexOf(q) < 0) nums.push(q);
    var size = Math.ceil(nums.length / n), mine = nums.slice(i * size, (i + 1) * size);
    return { file: 'pyq-papers/' + p.id + '-' + tag + '.md', from: mine[0], to: mine[mine.length - 1], count: mine.length };
  }
  function add(tag, title, minutes, parts) {
    var count = parts.reduce(function (n, x) { return n + x.count; }, 0);
    TESTS_MANIFEST.push({
      slug: 'pyq-' + p.id + '-' + tag, title: p.name + ' · ' + title, category: p.name + ' (' + p.session + ')',
      paper: p.id, parts: parts,                         // [{ file, from, to, count }] question numbers, inclusive
      questions: count,
      minutes: p.missing ? Math.round(count * 1.2) : minutes, marksPerQuestion: 2, negativeMarking: 0
    });
  }
  for (var d = 0; d < 5 && p.sets !== false; d++) {      // sets: false = whole paper only, no daily sets
    add('d' + (d + 1), 'Day ' + (d + 1), 36, [part('p1', d, 5), part('p2', d, 5)]);
  }
  add('p1', 'Paper 1', 60, [part('p1', 0, 1)]);
  add('p2', 'Paper 2', 120, [part('p2', 0, 1)]);
  add('full', 'Full mock (Paper 1 + 2)', 180, [part('p1', 0, 1), part('p2', 0, 1)]);
});
