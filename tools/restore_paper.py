#!/usr/bin/env python3
"""Bring one PYQ paper back from this repo's Git history into pyq-papers/.

    python3 tools/restore_paper.py 2026-jun-22-s2

For every question it keeps the text, options, answer and topic, and
  - removes the source site's explanation and puts ours in its place, from tools/fixes/<paper>-why.md
    (one "# n" heading per question: Paper 1 first, then "## Paper 2"),
  - escapes * and $ in options, so formulas are not shown as italics or maths,
  - applies the hand-checked corrections and notes in tools/fixes/<paper>.json.
It then checks the result and lists every problem. It never guesses an answer.
"""
import json, os, re, subprocess, sys

OLD = '6ce81b8^:pyq/papers/%s-%s.md'          # last commit that still had all 15 papers
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXPECT = {'p1': 50, 'p2': 100}

def esc_option(s):
    s = re.sub(r'(?<!\\)\*', r'\\*', s)
    return s.replace('$', '<span>$</span>')    # one $ per element can't pair up as KaTeX maths

def money(s):                                    # a plain $ in our own text must not start KaTeX maths; code is left alone
    return re.sub(r'(```.*?```|`[^`\n]*`)|\$', lambda m: m[1] or '<span>$</span>', s, flags=re.S)

def main(paper):
    fx_path = os.path.join(ROOT, 'tools', 'fixes', paper + '.json')
    fx = json.load(open(fx_path, encoding='utf-8'))
    problems = []
    why_text = open(os.path.join(ROOT, 'tools', 'fixes', paper + '-why.md'), encoding='utf-8').read()
    why = {}
    for tag, part in zip(('p1', 'p2'), re.split(r'^## Paper 2\s*$', why_text, flags=re.M)):
        bits = re.split(r'^# (\d+)\s*$', part, flags=re.M)
        why[tag] = {'Q' + n: t.strip() for n, t in zip(bits[1::2], bits[2::2])}
    for tag in ('p1', 'p2'):
        old = subprocess.run(['git', 'show', OLD % (paper, tag)], cwd=ROOT, check=True, capture_output=True).stdout.decode()
        parts = re.split(r'^## (Q\d+(?: - (?:Options|Hint))?)\s*$', old, flags=re.M)
        q = {}
        for label, body in zip(parts[1::2], parts[2::2]):
            qid, _, kind = label.partition(' - ')
            q.setdefault(qid, {})[kind or 'stem'] = body.strip()
        for n in fx.get('missing', {}).get(tag, []): q.pop('Q%d' % n, None)      # left out on purpose: text or figure is not readable
        out = ['<!-- %s · Paper %s. Made by tools/restore_paper.py -->\n' % (fx['name'], tag[1])]
        fixes = fx.get(tag, {})
        for qid, d in q.items():
            where = '%s %s' % (tag, qid)
            f = fixes.get(qid, {})
            stem = f.get('stem', d.get('stem', ''))
            for old_s, new_s in f.get('sub', []):
                if old_s not in stem: problems.append(where + ': correction text not found: ' + old_s)
                stem = stem.replace(old_s, new_s)
            opts = re.findall(r'^\(([A-E])\)\s*(.*)$', d.get('Options', ''), flags=re.M)
            if 'options' in f: opts = list(zip('ABCD', f['options']))
            ans = re.search(r'\*\*Answer:\*\*[ \t]*(.*)', d.get('Hint', ''))
            if 'answer' in f: ans = ['', f['answer']]     # only when the source's key can't be used; the note says why
            topic = re.search(r'\*\*Topic:\*\*[ \t]*(.*)', d.get('Hint', ''))
            if [o[0] for o in opts] != list('ABCD') or not all(o[1].strip() for o in opts): problems.append(where + ': options are not A-D')
            if not ans or not re.fullmatch(r'[A-D](, [A-D])*', ans[1].strip()): problems.append(where + ': no valid answer')
            if not topic: problems.append(where + ': no topic')
            if not stem: problems.append(where + ': no question text')
            if '](http' in stem: problems.append(where + ': figure still loads from another site')
            if re.search(r'(?<![\\*])\*(?!\*)', re.sub(r'```.*?```|`[^`\n]*`', '', stem, flags=re.S)): problems.append(where + ': unescaped * in the question text')
            if not why[tag].get(qid): problems.append(where + ': no explanation')
            if f.get('plain_dollar'): stem = money(stem)
            if '$' in stem.replace('<span>$</span>', ''): problems.append(where + ': $ in the question text, check how it shows')
            if len({o[1].strip() for o in opts}) < 4 and not f.get('note'): problems.append(where + ': two options are identical')
            out += ['## ' + qid, stem, '', '## %s - Options' % qid]
            out += ['(%s) %s' % (a, esc_option(t)) for a, t in opts]
            out += ['', '## %s - Hint' % qid, '**Answer:** ' + (ans[1].strip() if ans else ''),
                    '**Topic:** ' + (topic[1].strip() if topic else ''),
                    '**Source:** %s · Paper %s · %s' % (fx['name'], tag[1], qid), '']
            if f.get('note'): out += ['> **⚠ Note:** ' + money(f['note']), '']
            out += [money(why[tag].get(qid, '')), '']
        gone = sorted(set(range(1, EXPECT[tag] + 1)) - {int(k[1:]) for k in q})
        if gone != fx.get('missing', {}).get(tag, []): problems.append('%s: question numbers missing: %s' % (tag, gone))
        if len(q) + len(gone) != EXPECT[tag]: problems.append('%s: %d questions, expected %d' % (tag, len(q), EXPECT[tag] - len(gone)))
        for k in set(fixes) - set(q): problems.append('%s: fix for missing %s' % (tag, k))
        path = os.path.join(ROOT, 'pyq-papers', '%s-%s.md' % (paper, tag))
        open(path, 'w', encoding='utf-8').write('\n'.join(out))
        print('%s: %d questions -> %s' % (tag, len(q), os.path.relpath(path, ROOT)))
    print('\n'.join(['PROBLEMS:'] + problems) if problems else 'No problems found.')

main(sys.argv[1])
