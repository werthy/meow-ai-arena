"""无需本地封卷的公开复核。十人版临时裁判只替换攻防分母，完整重跑 90 局。"""
import json

from audit import inputs
from baseline import HERE, require, run_offline
from host import EXPECTED


def main():
    results = json.loads((HERE / 'expanded.json').read_bytes())
    pack = {n: (HERE / 'submission' / n).read_bytes() for n in EXPECTED if n.endswith('.json')}
    files = inputs(pack)
    scores = results['scores']
    games = results['duels']
    original = json.loads(files['results/duels.json'])
    require(games[:72] == original and len(games) == 90, '原 72 局或总局数有误')
    require({(g['bridge'], g['saboteur']) for g in games} ==
            {(a, b) for a in scores['players'] for b in scores['players'] if a != b}, '配对错误')
    require(results['ranking'] == sorted(scores['players'], key=lambda k: -scores['players'][k]['总分']),
            '名次错误')
    roster = json.loads(files['designs/roster.json'])
    roster.append(dict(id='astra63', name='GPT-6.3 Astra'))
    files['designs/roster.json'] = json.dumps(roster).encode()
    files['results/scores.json'] = json.dumps(scores).encode()
    files['results/duels.json'] = json.dumps(games).encode()
    # 仅在打包到临时容器的内存副本中扩展分母。官方命令的固定输出仍写着九人。
    script = 'tournament/score.py'
    old = b'50 * held / 8 + 50 * hit / 8'
    require(files[script].count(old) == 1, '裁判源码版本不符')
    files[script] = files[script].replace(old, b'50 * held / 9 + 50 * hit / 9')
    log = run_offline(files, """
sys.exit(subprocess.call([sys.executable, 'tournament/score.py', '--workers', '6']))
""").decode()
    require('核对通过' in log, '复核未通过')
    print(log.split('核对通过')[0].replace('/8', '/9'))
    print('完整复核通过，十人六关、90 局逐车状态与时刻、攻防及总分均一致。')


if __name__ == '__main__':
    main()
