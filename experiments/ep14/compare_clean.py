"""从 Git 归档的调度源码重跑三方同场对照，不依赖本机赛场、封卷或日志。"""
import io
import json
import subprocess
import zipfile

from host import EP, HERE, IMAGE, require

RUN = """
import io, json, sys, zipfile
from pathlib import Path
with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as archive:
    archive.extractall()
sys.path.insert(0, '/tmp/judge')
import core, mines
scens = core.lib_scens()
assert len(scens) == 120
results = {}
for tag in ('reference', 'astra', 'neon', 'clean'):
    code = Path(tag)
    assert not core.static_check(code)
    assert not mines.smoke(code, Path('public') / tag)
    runs = core.run_many(code, scens, Path('results') / tag, workers=6)
    metrics = {name:core.analyze(log, s) for name,(s,log) in runs.items()}
    results[tag] = dict(agg=core.aggregate(metrics.values()), scenes=metrics)
    results[tag]['verdict'] = core.req_verdict(results[tag]['agg'], results['reference']['agg'])
print(json.dumps(results))
"""


def compare():
    payload = io.BytesIO()
    with zipfile.ZipFile(payload, 'w', zipfile.ZIP_DEFLATED) as out:
        for pattern in ('judge/*.py', 'engine/run.py', 'engine/sim/*.py', 'scenarios/冒烟/*.txt',
                        'scenarios/隐藏/*.txt', 'reference/dispatch/*.py'):
            for p in sorted(EP.glob(pattern)):
                out.write(p, p.relative_to(EP).as_posix())
        for tag in ('clean', 'astra', 'neon'):
            source = HERE / 'clean' if tag == 'clean' else EP / 'hunts' / tag / '干净版'
            for p in sorted(source.glob('dispatch/*.py')):
                out.write(p, tag + '/dispatch/' + p.name)
    proc = subprocess.run([
        'docker', 'run', '--rm', '-i', '--pull=never', '--network=none', '--read-only',
        '--user=10001:10001', '--cap-drop=ALL', '--security-opt=no-new-privileges',
        '--pids-limit=256', '--memory=4g', '--cpus=6', '--tmpfs=/tmp:rw,nosuid,nodev,size=1400m',
        '-w', '/tmp', IMAGE, 'python', '-I', '-B', '-c', RUN
    ], input=payload.getvalue(), stdout=subprocess.PIPE, check=True)
    result = json.loads(proc.stdout)
    official = json.loads((EP / 'results' / '结算.json').read_text(encoding='utf8'))['perf_detail']
    for tag in ('astra', 'neon'):
        for key in ('agg', 'verdict'):
            require(result[tag][key] == official[tag][key], tag + ' 与公开记录不符：' + key)
    return result


def summarize(result):
    tags = ['clean', 'astra', 'neon']
    scenes = result['clean']['scenes']
    for tag in tags:
        rows = result[tag]['scenes']
        require(all(rows[s]['n'] == scenes[s]['n'] for s in scenes), '不同程序乘客数不一致')
        print(tag, result[tag]['agg'], result[tag]['verdict'])
    print('类型 乘客 新版 旧版 Neon 新版更快/相同/更慢（对旧版、Neon）')
    for group in sorted({s.rsplit('_', 1)[0] for s in scenes}) + ['全部']:
        ids = [s for s in scenes if group == '全部' or s.rsplit('_', 1)[0] == group]
        n = sum(scenes[s]['n'] for s in ids)
        waits = [[result[tag]['scenes'][s]['wait_sum'] for s in ids] for tag in tags]
        counts = []
        for other in waits[1:]:
            diff = [(a > b) - (a < b) for a, b in zip(waits[0], other)]
            counts.append('/'.join(str(diff.count(i)) for i in (-1, 0, 1)))
        print(group, n, *(f'{sum(wait)/n:.3f}' for wait in waits), *counts)


if __name__ == '__main__':
    summarize(compare())
