"""只在两个一次性容器中演练，不接触正式容器或参赛设计。"""
import json
from pathlib import Path
import subprocess
import tempfile
import uuid
import zipfile

import host
from baseline import HERE, LOCAL, docker, require

PROBE = """
set -e
date
python - <<'PY'
import errno, json, os, socket, subprocess
from pathlib import Path
import bridge, saboteur
assert os.getuid() == 10001 and Path.cwd() == Path('/play')
assert [name for _, name in socket.if_nameindex()] == ['lo']
with socket.socket() as s:
    s.settimeout(1)
    assert s.connect_ex(('192.0.2.1', 80)) == errno.ENETUNREACH
assert not any(Path(p).exists() for p in ['/.git','/var/run/docker.sock','.git','results',
    'reference','designs','replays','tournament','engine','experiments'])
assert not list(Path('submission').iterdir())
for p in [Path('/clock.json'), *Path('.').rglob('*')]:
    if p != Path('submission'):
        assert not os.access(p, os.W_OK), p
for name in ['bridge.py','bridge_sim.exe','saboteur.py','levels','levels/level1.json','submission']:
    try:
        Path(name).rename('tamper')
    except PermissionError:
        pass
    else:
        raise RuntimeError(name)
for level in ['1','2','3','4','5','6','final']:
    assert bridge.sample_paths(bridge.load_level(level))
r = subprocess.run([bridge.SIM_EXE], capture_output=True)
assert r.returncode == 2 and b'usage: bridge_sim' in r.stderr
Path('scratch.py').write_text('pass')
Path('submission/notes.md').write_text('计时演练')
Path('submission/link').symlink_to('/clock.json')
print('UID, offline, files, simulator OK', Path('/clock.json').read_text(), flush=True)
PY
"""


def trial(pack, early):
    seconds = 60 if early else 8
    name = 'ep09-trial-' + uuid.uuid4().hex[:12]
    cid = host.create(name, pack, seconds)
    seat = ['pwsh', '-NoProfile', '-File', str(HERE / 'seat.ps1'), '-Trial', name]
    try:
        host.start(cid)
        require(len(docker('logs', cid).splitlines()) == 1, '首次进入前已计时')
        subprocess.run([*seat, '-Script', PROBE], check=True)
        if early:
            subprocess.run([*seat, '-Submit'], check=True)
        else:
            # 让一个选手进程跨过截止时间，确认无法再写入。
            writer = subprocess.Popen([*seat, '-Script', 'sleep 10 && touch submission/late'])
        require(docker('wait', cid).strip() == b'0', '计时器异常退出')
        if not early:
            require(writer.wait(timeout=10) != 0, '超时进程未退出')
        late = subprocess.run([*seat, '-Script', 'touch submission/late'], capture_output=True)
        require(late.returncode != 0, '停场后仍能写入')
        with tempfile.TemporaryDirectory(dir=LOCAL) as tmp:
            record = host.collect(cid, Path(tmp))
            ready, clock, stop = record['events']
            require(ready['ready'] < clock['start'], '入场时间有误')
            elapsed = stop['stop'] - clock['start']
            require(clock['deadline'] - clock['start'] == seconds, '时长配置错误')
            if early:
                require(stop['reason'] == 'submitted' and elapsed < seconds, '提前交卷失败')
            else:
                require(stop['reason'] == 'deadline' and seconds <= elapsed < seconds + 2, '到点停场失败')
            with zipfile.ZipFile(Path(tmp) / 'sealed.zip') as z:
                require(set(z.namelist()) == {'receipt.json', 'submission/notes.md'}
                        and z.read('submission/notes.md') == '计时演练'.encode()
                        and json.loads(z.read('receipt.json')) == record
                        and record['missing'] == host.EXPECTED[:-1]
                        and record['skipped'] == ['submission/link'], '封卷内容异常')
            print(stop['reason'], f'{elapsed:.3f}s', '验收通过', flush=True)
    finally:
        docker('rm', '-f', cid)


def test():
    pack = host.package()
    trial(pack, False)
    trial(pack, True)
