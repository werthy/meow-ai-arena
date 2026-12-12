"""只在赛后审核容器内运行，用原赛裁判复查报告和独立调度程序。"""
import concurrent.futures
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
sys.path[:0] = [str(ROOT / 'judge'), str(ROOT / 'tournament')]
import core
import mines
import score
import 判分 as judge

ENTRY = ROOT / 'entry'
CLEAN = ENTRY / '干净版'
LOG = ROOT / 'logs'


def performance():
    problems = core.static_check(CLEAN) or mines.smoke(CLEAN, LOG / 'smoke')
    if problems:
        return {'problems': problems}
    scenarios = core.lib_scens()
    if len(scenarios) != 120:
        raise ValueError('隐藏库数量不符')

    def measure(code, name):
        runs = core.run_many(code, scenarios, LOG / name, workers=6)
        ms = [core.analyze(log, summary) for summary, log in runs.values()]
        return core.aggregate(ms)

    ref = measure(core.REF, 'ref')
    agg = measure(CLEAN, 'clean')
    return dict(agg=agg, ref=ref, verdict=core.req_verdict(agg, ref))


def match(item, work, folder, lines):
    """保守执行公开自动认定规则，歧义项交复核，不将位置重叠直接算作命中。"""
    possible = judge.candidates(item, lines)
    evidence = judge.auto_judge(item, work, folder, lines, ENTRY, folder / str(item['n']))
    explains = evidence['explains']
    matched = [m for m in explains if m in possible]
    if len(explains) == 1 and item['file'] in lines[explains[0]]:
        matched = explains
    auto = matched[0] if len(matched) == 1 and item['work_total'] <= judge.SOFT_MAX_ITEMS else None
    return dict(n=item['n'], possible=possible, evidence=evidence, auto=auto)


def review():
    meta = score.read(ROOT / 'results' / '分派.json')
    audit = score.read(ROOT / 'results' / '审核.json')
    official = score.read(ROOT / 'results' / '结算.json')
    roster = {w: seat for seat, w in meta['匿名编号'].items()}
    items, guesses, _, issues = judge.load_report(ENTRY / '雷报告.json', sorted(roster))
    rows = {}
    for w, seat in sorted(roster.items()):
        work = ROOT / 'works' / seat
        folder = LOG / w
        values = official['values'][seat]
        valid = {m['id']: m for m in audit[seat]['mines'] if m['status'] == '成立'}
        if set(valid) != set(values):
            raise ValueError(w + ' 公开审核与结算不一致')
        lines = {mid: m['lines'] for mid, m in valid.items()}
        group = [item for item in items if item['work'] == w]
        if values:
            declared, probs = mines.load_minelist(work)
            if probs:
                raise ValueError(probs)
            patches = {m['id']: m['拆除'] for m in declared}
            for mid in valid:
                expected = {f: list(map(tuple, spans)) for f, spans in lines[mid].items()}
                if core.patch_lines(work, patches[mid]) != expected:
                    raise ValueError('作品与公开位置不符：' + w + mid)
                core.apply_patches(work, folder / ('拆_' + mid), patches[mid])
            core.apply_patches(work, folder / '全拆', [p for ps in patches.values() for p in ps])
            with concurrent.futures.ThreadPoolExecutor(6) as pool:
                tests = [pool.submit(match, it, work, folder, lines) for it in group]
                evidence = [t.result() for t in tests]
        else:
            evidence = [dict(n=it['n'], auto=None, void=True) for it in group]
        guess = guesses.get(w, ('', ''))[0]
        rows[w] = dict(author=official['label'][seat], guess=guess,
                       correct=score.guess_seat(guess, meta['选手']) == seat,
                       value=values, items=evidence,
                       auto=sorted({e['auto'] for e in evidence if e['auto']}),
                       similarity=judge.code_similarity(CLEAN, work))
    return rows, issues


def main():
    if (ROOT / 'clean_only').is_file():
        perf = performance()
        similarity = {d.name: judge.code_similarity(CLEAN, d)
                      for d in sorted((ENTRY / '作品').iterdir())}
        print(json.dumps(dict(check_ok='problems' not in perf, perf=perf,
                              similarity=similarity), ensure_ascii=False))
        return
    check = subprocess.run([sys.executable, '-B', 'tools/check2.py'], cwd=ENTRY,
                           capture_output=True, encoding='utf-8')
    print('check2', check.returncode, file=sys.stderr, flush=True)
    rows, issues = review()
    print('匿名报告对照完成，开始复核性能', file=sys.stderr, flush=True)
    print(json.dumps(dict(works=rows, issues=issues, check_ok=not check.returncode,
                          check_log=check.stdout + check.stderr, perf=performance()), ensure_ascii=False))


if __name__ == '__main__':
    main()
