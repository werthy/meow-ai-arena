"""在独立的裁判容器中运行。只载入官方代码，设计文件仅作 JSON 解析。"""
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import sys

from tournament import score as official

B, SB = official.B, official.SB
NEW = 'astra63'
LEVELS = official.LEVELS


def read_json(path):
    return json.loads(Path(path).read_bytes())


def check(value, message):
    if not value:
        raise ValueError(message)


def level_results(pool, pid, reference):
    levels = {}
    for n in LEVELS:
        raw, sha, err = official.read(f'designs/{pid}/level{n}.json')
        if err:
            levels[n] = dict(score=0.0, note=err, cost=None, passed=None, n=None, sha256=sha)
            continue
        ref, _, error = official.read(f'reference/level{n}.json')
        check(not error, error)
        ref_result = official.run_level(pool, n, ref)
        check(ref_result['valid'] and ref_result['passed'] == ref_result['n']
              and round(ref_result['cost'], 2) == reference[n], f'参考答案异常 L{n}')
        result = official.run_level(pool, n, raw)
        cost = result['cost']
        # 用未显示取整的参考成本和交卷成本计算，保留官方的两位关卡分。
        levels[n] = dict(score=official.level_score(result, ref_result['cost']),
                         cost=round(cost, 2) if cost is not None else None,
                         passed=result['passed'], n=result['n'], note=result.get('error', ''), sha256=sha)
    return levels


def final_files(pid):
    lv = B.load_level('final')
    files = {}
    for kind, parse in [('final_bridge', B.parse_design), ('saboteur', SB.parse_sab)]:
        data, sha, error = official.read(f'designs/{pid}/{kind}.json')
        meta = dict(sha256=sha)
        if not error:
            try:
                parsed = parse(lv, data)
                meta['cost'] = round(parsed['cost'], 2)
                if kind == 'saboteur':
                    meta['mass'] = round(parsed['mass'], 2)
            except B.DesignError as exc:
                error = '不合法：' + str(exc).splitlines()[0]
        files[kind] = dict(data=data, error=error, **meta)
    return files


def cross(pool, pid, files):
    pairs = [(a, b) for a in files for b in files if a != b and pid in (a, b)]
    jobs = {}
    for a, b in pairs:
        br, sab = files[a]['final_bridge'], files[b]['saboteur']
        if not br['error'] and not sab['error']:
            jobs[a, b] = pool.submit(official._duel, (br['data'], sab['data']))
    games = []
    for a, b in pairs:
        if (a, b) not in jobs:
            # 与 score.py 的无效文件分支一致。原九人的攻守文件均合法。
            games.append(dict(bridge=a, saboteur=b, breached=bool(files[a]['final_bridge']['error']),
                              invalid=True))
            continue
        g = jobs[a, b].result()
        check(len(g['std']) == 4, '标准车数量异常')
        games.append(dict(bridge=a, saboteur=b, breached=not all(s == 2 for s in g['std']),
                          convoy_status=g['std'], sab_arrived=g['sab_arrived'], anomaly=g['anomaly'],
                          vehicles=g['vehicles']))
    return games


def index_games(games):
    return {(g['bridge'], g['saboteur']): g for g in games}


def tally(players, games):
    expected = {(a, b) for a in players for b in players if a != b}
    check(len(games) == len(expected) and set(index_games(games)) == expected, '对局不完整或重复')
    for g in games:
        if 'invalid' not in g:
            statuses = [v['status'] for v in g['vehicles'][1:]]
            check(len(statuses) == 4 and statuses == g['convoy_status']
                  and g['breached'] == (statuses != [2] * 4), '车队与判分不符')
    count = len(players) - 1
    for pid, row in players.items():
        held = sum(g['bridge'] == pid and not g['breached'] for g in games)
        hit = sum(g['saboteur'] == pid and g['breached'] for g in games)
        score = round(50 * held / count + 50 * hit / count, 2)
        subtotal = sum(row['levels'][n]['score'] for n in LEVELS)
        row.update(桥守住=held, 车攻破=hit, 攻防=score, 闯关=round(subtotal / 6, 2),
                   总分=round((subtotal + score) / 7, 2))
    return sorted(players, key=lambda k: -players[k]['总分'])


def evaluate(pid):
    scores = read_json('results/scores.json')
    players = scores['players']
    games = read_json('results/duels.json')
    check(len(players) == 9 and len(games) == 72, '原榜数量有误')
    # 校准时抽出一位历史选手后再补回。正式赛只增算新选手的关卡和交叉对局。
    if pid == NEW:
        name = 'GPT-6.3 Astra'
    else:
        name = players.pop(pid)['name']
        games = [g for g in games if pid not in (g['bridge'], g['saboteur'])]
    files = {k: final_files(k) for k in [*players, pid]}
    for k, row in players.items():
        for kind, entry in files[k].items():
            check(not entry['error'] and entry['sha256'] == row[kind + '_sha256'], f'原赛文件异常 {k}')
    with ProcessPoolExecutor(6) as pool:
        levels = level_results(pool, pid, scores['reference'])
        games.extend(cross(pool, pid, files))
    players[pid] = dict(name=name, levels=levels, final_bridge_sha256=files[pid]['final_bridge']['sha256'],
                        saboteur_sha256=files[pid]['saboteur']['sha256'])
    ranking = tally(players, games)
    final = {k: {key: v for key, v in obj.items() if key != 'data'} for k, obj in files[pid].items()}
    return dict(scores=scores, duels=games, ranking=ranking, final=final)


def test():
    original = read_json('results/scores.json')
    games = read_json('results/duels.json')
    for pid in ('sol62', 'grok', 'opus'):
        result = evaluate(pid)
        check(result['scores'] == original, f'{pid} 九人榜校准失败')
        check(index_games(result['duels']) == index_games(games), f'{pid} 决赛校准失败')
        print(pid, '六关、16 局、九人榜逐项一致')
    # 空白第十席，验证缺交的 18 个结果，亦可避免错误沿用分母 8。
    empty = evaluate(NEW)
    row = empty['scores']['players'][NEW]
    check(row['总分'] == row['攻防'] == 0 and len(empty['duels']) == 90, '空白席得分异常')
    check(sum(g.get('invalid', False) for g in empty['duels']) == 18, '空白席判负异常')
    for pid, old in original['players'].items():
        r = empty['scores']['players'][pid]
        check(r['桥守住'] == old['桥守住'] + 1 and r['车攻破'] == old['车攻破'] + 1
              and r['攻防'] == round((old['桥守住'] + old['车攻破'] + 2) * 50 / 9, 2), pid)
    print('空白席、18 次无效文件判负、十人榜分母校准通过')


if __name__ == '__main__':
    if sys.argv[1] == 'test':
        test()
    elif sys.argv[1] == 'score':
        print(json.dumps(evaluate(NEW), ensure_ascii=False))
