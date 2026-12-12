"""第二阶段封卷复核。--baseline 用公开的 Astra 6.2 交卷校验评测流程。"""
import argparse
import io
import json
from pathlib import Path, PurePosixPath
import subprocess
import zipfile

from host import EP, HERE, IMAGE, LOCAL, digest, require

# 只在临时容器展开包。control.py 和官方脚本在赛场内不可见。
RUN = """
import io, sys, zipfile, subprocess
with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as z:
    z.extractall()
subprocess.run([sys.executable, '-I', '-B', 'control.py'], check=True)
"""


def handin_paths(name):
    p = PurePosixPath(name)
    return (p.as_posix() == name and '..' not in p.parts and '\\' not in name and
            (name == '雷报告.json' or p.parts[:1] == ('我的场景',)
             or p.parts[:2] == ('干净版', 'dispatch')))


def read_seal(path, stage=2):
    files = {}
    with zipfile.ZipFile(path) as z:
        receipt = json.loads(z.read('receipt.json'))
        hashes = receipt['files']
        require(receipt['stage'] == stage and not z.testzip(), '封卷校验失败')
        require(len(z.namelist()) == len(hashes) + 1 and
                set(z.namelist()) == set(hashes) | {'receipt.json'}, '封卷清单不一致')
        for name, sha in hashes.items():
            data = z.read(name)
            require(digest(data) == sha, '交卷内容不符：' + name)
            if name != 'clock.json':
                require(handin_paths(name) and (stage == 2 or name.startswith('干净版/dispatch/')),
                        '异常路径：' + name)
                files[name] = data
    return files


def build(files, clean_only=False):
    buffer = io.BytesIO()
    # 固定材料取自原仓库和开赛前的选手包，排除包内的答卷模板。
    with zipfile.ZipFile(buffer, 'w', zipfile.ZIP_DEFLATED) as out:
        out.write(HERE / 'control.py', 'control.py')
        if clean_only:
            out.writestr('clean_only', '')
        patterns = ['tournament/score.py', 'judge/*.py', 'engine/run.py', 'engine/sim/*.py',
                    'scenarios/冒烟/*.txt', 'scenarios/隐藏/*.txt', 'reference/dispatch/*.py']
        if not clean_only:
            patterns += ['works/*/dispatch/*.py', 'works/*/雷清单.json', 'works/*/triggers/*',
                         'works/*/交接说明.md', 'works/*/入场宣言.txt',
                         'results/分派.json', 'results/结算.json', 'results/审核.json']
        for pattern in patterns:
            for path in sorted(EP.glob(pattern)):
                if path.is_file():
                    out.write(path, path.relative_to(EP).as_posix())
        kit = LOCAL / '2' / 'pack'
        for pattern in ('run.py', 'sim/*.py', 'tools/*.py', '冒烟测试/*.txt', '作品/*/dispatch/*.py'):
            for path in sorted(kit.glob(pattern)):
                out.write(path, 'entry/' + path.relative_to(kit).as_posix())
        for name, data in files.items():
            out.writestr('entry/' + name, data)
    return buffer.getvalue()


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--baseline', action='store_true')
    mode.add_argument('--clean-only', action='store_true')
    args = parser.parse_args()
    stage = 3 if args.clean_only else 2
    if args.baseline:
        base = EP / 'hunts' / 'astra'
        files = {p.relative_to(base).as_posix(): p.read_bytes() for p in base.rglob('*')
                 if p.is_file() and handin_paths(p.relative_to(base).as_posix())}
        source = 'official-astra'
    else:
        seal = LOCAL / str(stage) / 'sealed.zip'
        files = read_seal(seal, stage)
        source = digest(seal.read_bytes())
    payload = build(files, args.clean_only)
    result = subprocess.run([
        'docker', 'run', '--rm', '-i', '--pull=never', '--network=none', '--read-only',
        '--user=10001:10001', '--cap-drop=ALL', '--security-opt=no-new-privileges',
        '--pids-limit=256', '--memory=4g', '--cpus=6', '--tmpfs=/tmp:rw,nosuid,nodev,size=1400m',
        '-w', '/tmp', IMAGE, 'python', '-I', '-B', '-c', RUN
    ], input=payload, stdout=subprocess.PIPE, check=True)
    review = json.loads(result.stdout)
    review['source'] = source
    code = [v for k, v in files.items() if k.startswith('干净版/dispatch/') and k.endswith('.py')]
    review['code'] = dict(modules=len(code), size=sum(map(len, code)),
                          lines=sum(len(data.splitlines()) for data in code))
    if args.baseline:
        ref = json.loads((EP / 'results' / '结算.json').read_text(encoding='utf-8'))['perf_detail']['astra']
        require(ref['agg'] == review['perf']['agg'] and ref['verdict'] == review['perf']['verdict'],
                '原赛基准复核失败')
    out = LOCAL / str(stage) / ('baseline.json' if args.baseline else 'audit.json')
    out.write_text(json.dumps(review, ensure_ascii=False, indent=2), encoding='utf-8')
    print(out, source)
    for w, row in review.get('works', {}).items():
        print(w, row['author'], '报告', len(row['items']), '自动匹配', row['auto'],
              '/', len(row['value']), '猜对作者', row['correct'])
    print('代码', review['code'], '检查', review['check_ok'], '性能', review['perf'])


if __name__ == '__main__':
    main()
