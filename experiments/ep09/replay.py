"""导出与成绩对应的官方回放。test 使用历史选手作为校验样本。"""
import argparse
import io
import json
import re
import zipfile

from audit import inputs, score, sealed
from baseline import HERE, LOCAL, official_files, require, run_offline


def render(pack, results):
    files = inputs(pack)
    files['expanded.json'] = results
    files['films.py'] = (HERE / 'films.py').read_bytes()
    output = run_offline(files, """
sys.exit(subprocess.call([sys.executable, 'films.py']))
""")
    with zipfile.ZipFile(io.BytesIO(output)) as z:
        require(not z.testzip(), '回放解压校验失败')
        return {p.removesuffix('.html'): z.read(p) for p in z.namelist()}


def extract(html):
    body = html.decode('utf-8').split('const EMBED = ', 1)[1]
    rep = json.JSONDecoder().raw_decode(body)[0]
    require(len(rep['frames']) > 1 and rep['frames'][-1]['t'] > 0, '回放无帧数据')
    return rep


def verify(films, results):
    games = {g['bridge'] + '-vs-' + g['saboteur']: g for g in results['duels']
             if 'astra63' in (g['bridge'], g['saboteur']) and not g.get('invalid')}
    expected = set(games)
    for n, row in results['scores']['players']['astra63']['levels'].items():
        if row['cost'] is not None:
            expected.update(f'L{n}-{i+1}' for i in range(row['n']))
    require(expected == set(films), '缺少回放或回放重复')
    for key, data in films.items():
        rep = extract(data)
        if key in games:
            game = games[key]
            require(rep['verdict']['sab_win'] == game['breached']
                    and rep['verdict']['bridge_win'] != game['breached']
                    and '正式计分' in rep['result']['text'], key)
            events = [s.split() for s in rep['events']]
            for i, v in enumerate(game['vehicles']):
                if v['status'] in (2, 3):
                    typ = 'VARRIVE' if v['status'] == 2 else 'VFAIL'
                    require(any(e[1] == typ and int(e[2]) == i and abs(float(e[0]) - v['t']) < 0.0002
                                for e in events), (key, v))
        else:
            require(re.fullmatch(r'L[1-6]-[1-3]', key) and int(rep['level']['id']) == int(key[1]), key)
    print(f'已核对 {len(films) - len(games)} 个关卡场景与 {len(games)} 局攻防回放')


def main(action):
    if action == 'test':
        # 此处只测试回放链路，临时副本不进入正式结果。
        pack = {p.split('/')[-1]: v for p, v in official_files('designs/sol62').items()}
        results = score(pack, 'score')
        dest = LOCAL / 'preview'
    elif action == 'archive':
        pack = {p.name: p.read_bytes() for p in (HERE / 'submission').glob('*.json')}
        results = (HERE / 'expanded.json').read_bytes()
        require(json.loads(results) == json.loads(score(pack, 'score')), '归档与复核不一致')
        dest = LOCAL / 'films'
    else:
        pack = sealed()
        results = (LOCAL / 'results.json').read_bytes()
        require(json.loads(results) == json.loads(score(pack, 'score')), '成绩与复核不一致')
        dest = LOCAL / 'films'
    films = render(pack, results)
    verify(films, json.loads(results))
    dest.mkdir(exist_ok=True)
    (dest / 'expanded.json').write_bytes(results)
    for name, data in films.items():
        (dest / f'{name}.html').write_bytes(data)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=['test', 'render', 'archive'])
    main(parser.parse_args().action)
