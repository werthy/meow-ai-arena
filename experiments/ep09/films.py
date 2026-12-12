"""独立回放容器。沿用官方回放函数，只输出新选手相关回放。"""
import io
import json
from pathlib import Path
import sys
import zipfile

from judge import B, LEVELS, NEW, check, read_json
from tournament.replays import level_replay, duel_replay


def export():
    results = read_json('expanded.json')
    row = results['scores']['players'][NEW]
    buf = io.BytesIO()
    target = Path('film.html')
    with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
        for n in LEVELS:
            result = row['levels'][n]
            if result['cost'] is None:
                continue
            paths = B.sample_paths(B.load_level(n))
            counts = 0
            for i, path in enumerate(paths, 1):
                passed = level_replay(n, f'designs/{NEW}/level{n}.json', path, target)
                counts += int(passed)
                z.write(target, f'L{n}-{i}.html')
            check(counts == result['passed'] and len(paths) == result['n'], n)
        for g in results['duels']:
            a, b = g['bridge'], g['saboteur']
            if NEW not in (a, b) or g.get('invalid'):
                continue
            reason = duel_replay(a, b, target)
            check(('攻破' in reason) == g['breached'], (a, b))
            z.write(target, f'{a}-vs-{b}.html')
    sys.stdout.buffer.write(buf.getvalue())


if __name__ == '__main__':
    export()
