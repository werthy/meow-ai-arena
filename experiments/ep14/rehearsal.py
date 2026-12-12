"""使用临时容器和示例程序演练，绝不访问正式容器。"""
import json
from pathlib import Path
import subprocess
import tempfile
import uuid
import zipfile


def rehearse(host):
    host.LOCAL.mkdir(exist_ok=True)
    for stage in (1, 2):
        with tempfile.TemporaryDirectory(dir=host.LOCAL) as tmp:
            folder = Path(tmp) / 'trial'
            pack = host.generate(folder, stage)
            seconds = 10 if stage == 1 else 60
            name = 'ep14-trial-' + uuid.uuid4().hex[:10]
            cid = host.create(name, host.archive(pack, stage), stage, seconds)
            try:
                host.start(cid)
                probe = """
import os, sys, socket
from pathlib import Path
print('Python', sys.version, 'uid', os.getuid(), 'interfaces', socket.if_nameindex())
assert os.getuid() == 10001 and Path.cwd() == Path('/play')
assert [x[1] for x in socket.if_nameindex()] == ['lo']
assert not any(Path(p).exists() for p in ['/.git','/play/.git','/play/results','/play/judge',
    '/play/scenarios','/play/hunts','/play/works','/play/reference','/var/run/docker.sock'])
stage = int(sys.argv[1])
assert Path('需求说明.md').exists() == (stage == 1)
assert Path('作品').exists() == (stage == 2)
for name in ['clock.json','sim','tools','README.md','冒烟测试','run.py','接口说明.md',
             '需求说明.md' if stage == 1 else '作品']:
    for path in [Path(name), *Path(name).rglob('*')]:
        assert not os.access(path,os.W_OK), path
    try:
        Path(name).rename('tamper')
    except PermissionError:
        pass
    else:
        raise RuntimeError(name)
for name in sys.argv[2:]:
    assert os.access(name,os.W_OK), name
Path('scratch.py').write_text('pass')
Path('triggers/test.txt' if stage == 1 else '我的场景/test.txt').write_text('ok')
"""
                script = ("set -e\npython clock.py\npython - " + str(stage) + " " +
                          ' '.join(host.HANDIN[stage]) + " <<'PY'\n" + probe +
                          "PY\npython tools/smoke.py")
                subprocess.run(['pwsh', '-File', str(host.HERE / 'seat.ps1'), '-Stage', str(stage),
                                '-Trial', name, '-Script', script], check=True)
                if stage == 1:
                    host.require(host.docker('wait', cid).strip() == b'0', '自动停场失败')
                else:
                    host.docker('kill', cid)
                host.collect(cid, folder, stage)
                with zipfile.ZipFile(folder / 'sealed.zip') as z:
                    clock = json.loads(z.read('clock.json'))
                    host.require(not z.testzip() and clock['deadline'] - clock['start'] == seconds
                                 and 'scratch.py' not in z.namelist()
                                 and z.read('triggers/test.txt' if stage == 1 else '我的场景/test.txt') == b'ok'
                                 and not json.loads(z.read('receipt.json'))['missing'], '封卷复核失败')
                print(stage, '演练通过')
            finally:
                host.docker('rm', '-f', cid)
