"""主办方入口。test 只读官方历史材料，score 只接受与本届回执一致的封卷。"""
import argparse
import json
import zipfile

from baseline import (BASE, EXE, HERE, IMAGE, LOCAL, digest, official_files, originals,
                      require, run_offline, verified_engine)
from host import EXPECTED, GAME, SECONDS


def sealed():
    archive = GAME / 'sealed.zip'
    meta = json.loads((GAME / 'meta.json').read_bytes())
    require(meta['base'] == BASE and meta['engine'] == digest(verified_engine())
            and meta['image'] == IMAGE and meta['seconds'] == SECONDS, '赛场配置不符')
    with zipfile.ZipFile(archive) as z:
        receipt = json.loads(z.read('receipt.json'))
        hashes = receipt['files']
        require(receipt['cid'] == meta['cid'] and not z.testzip()
                and len(z.namelist()) == len(hashes) + 1
                and set(z.namelist()) == {'receipt.json', *hashes}, '回执或清单不符')
        for name, sha in hashes.items():
            require(digest(z.read(name)) == sha, f'文件哈希错误 {name}')
        pack = {name: z.read('submission/' + name) for name in EXPECTED if 'submission/' + name in hashes}
    require(receipt['missing'] == [n for n in EXPECTED if n not in pack], '缺交记录不符')
    events = receipt['events']
    require(len(events) == 3 and receipt['exit_code'] == 0 and not receipt['oom'],
            '异常停场，保留现场，先人工查验')
    _, clock, end = events
    require(clock['deadline'] - clock['start'] == SECONDS
            and clock['start'] <= end['stop'] <= clock['deadline'] + 2
            and (end['reason'] == 'submitted' or
                 (end['reason'] == 'deadline' and end['stop'] >= clock['deadline'])), '计时异常')
    print('封卷 SHA-256', digest(archive.read_bytes()), '缺交', receipt['missing'], '跳过', receipt['skipped'])
    return pack


def inputs(pack):
    files = official_files('tournament/score.py', 'tournament/replays.py', 'designs', 'reference', 'results')
    files.update(originals())
    files[EXE] = verified_engine()
    files['judge.py'] = (HERE / 'judge.py').read_bytes()
    # 永远不在主机解包或运行选手代码。只允许固定名称的 8 个数据文件进入独立裁判容器。
    files.update({f'designs/astra63/{name}': data for name, data in pack.items()
                  if name in EXPECTED and name.endswith('.json')})
    return files


def score(pack, mode):
    require(mode in ('score', 'test'), '无效模式')
    return run_offline(inputs(pack), f"""
sys.exit(subprocess.call([sys.executable, 'judge.py', '{mode}']))
""")


def main(action):
    if action == 'test':
        print(score({}, 'test').decode())
        return
    pack = sealed()
    result = json.loads(score(pack, 'score'))
    row = result['scores']['players']['astra63']
    for n, level in row['levels'].items():
        print(n, level)
    print(result['final'])
    for pid in result['ranking']:
        player = result['scores']['players'][pid]
        print(pid, *(player[k] for k in ('闯关', '桥守住', '车攻破', '攻防', '总分')))
    output = LOCAL / 'results.json'
    data = json.dumps(result, ensure_ascii=False, indent=1).encode() + b'\n'
    if output.exists():
        require(output.read_bytes() == data, '与上一次评分不一致，保留原结果')
    else:
        output.write_bytes(data)
    print('成绩 SHA-256', digest(data))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=['test', 'score'])
    main(parser.parse_args().action)
