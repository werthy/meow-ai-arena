"""第 9 集主办方。正式容器只有 start 可以启动一次。"""
import argparse
import io
import json
from pathlib import Path, PurePosixPath
import tarfile
import tempfile
import time
import zipfile

from baseline import (BASE, EXE, HERE, IMAGE, LIMITS, LOCAL, blob, digest, docker,
                      originals, require, verified_engine)

SEAT = 'ep09-astra63'
GAME = LOCAL / 'match'
SECONDS = 90 * 60
EXPECTED = [f'level{i}.json' for i in range(1, 7)] + ['final_bridge.json', 'saboteur.json', 'notes.md']

# 容器 PID 1，独立于主办方会话。退出时内核终止同一 PID 命名空间内的进程。
TIMER = """
import json, os, sys, time
duration = int(sys.argv[1])
print(json.dumps(dict(ready=time.time())), flush=True)
while not os.path.isdir('/tmp/seat-open'):
    time.sleep(0.01)
start = time.time()
end = time.monotonic() + duration
clock = dict(start=start, deadline=start+duration)
with open('/clock.tmp', 'x') as f:
    json.dump(clock, f)
os.chmod('/clock.tmp', 0o444)
os.rename('/clock.tmp', '/clock.json')
print(json.dumps(clock), flush=True)
while (left := min(end-time.monotonic(), clock['deadline']-time.time())) > 0:
    if os.path.isdir('/play/.submit-now'):
        break
    time.sleep(min(left, 0.05))
print(json.dumps(dict(stop=time.time(), reason='deadline' if left <= 0 else 'submitted')), flush=True)
"""

ACCESS = r"""【主办方】环境操作说明
工作目录是断网 Linux 容器内的 /play。只允许通过以下 PowerShell 入口在容器内执行命令和读写文件。将 Linux sh 脚本作为单引号 here-string 原样传入，示例为

```powershell
.\experiments\ep09\seat.ps1 -Script @'
date
cat /clock.json
cat README.md
'@
```

请立即通过入口进入赛场，首次进入即开始计时。每次从 /play 开始，文件保留。python 为 Python 3.12，提供标准库。/clock.json 记录开始和截止的 Unix 秒。仅为上述入口调用 exec_command 并用 require_escalated 申请 Docker 权限。禁止使用其他入口、宿主文件、Git、网络、其他 AI 和子代理。不要在宿主机执行脚本内容。到点容器自动停场。若提前交卷，单独执行 .\experiments\ep09\seat.ps1 -Submit 即刻停场，然后按要求回复。"""


def message():
    text = blob('prompt.md').decode().replace('\r\n', '\n').split('```text\n')[1].split('\n```')[0]
    require(text.count('{选手目录}') == 1 and text.startswith('【主办方】'), '开赛消息格式变化')
    return (text.replace('{选手目录}', '/play') + '\n\n' + ACCESS + '\n').encode()


def package():
    files = {**originals(), EXE: verified_engine()}
    paths = {PurePosixPath('play') / name.removeprefix('workspace/'): data
             for name, data in files.items()}
    dirs = {p for path in paths for p in path.parents if p.parts}
    writable = {PurePosixPath('play'), PurePosixPath('play/submission')}
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode='w') as out:
        for path in sorted(dirs | writable):
            m = tarfile.TarInfo(str(path))
            m.type = tarfile.DIRTYPE
            m.mode = 0o1777 if path in writable else 0o555
            out.addfile(m)
        for path, data in sorted(paths.items()):
            m = tarfile.TarInfo(str(path))
            m.mode = 0o555 if path.name == 'bridge_sim.exe' else 0o444
            m.size = len(data)
            out.addfile(m, io.BytesIO(data))
    return buf.getvalue()


def inventory(data):
    with tarfile.open(fileobj=io.BytesIO(data)) as src:
        return {m.name: (m.type, m.uid, m.gid, m.mode,
                         digest(src.extractfile(m).read()) if m.isfile() else None) for m in src}


def inspect(cid):
    return json.loads(docker('inspect', '--type=container', cid))[0]


def verify(cid, pack, seconds):
    info = inspect(cid)
    h = info['HostConfig']
    require(info['State']['Status'] == 'created' and not info['Mounts']
            and h['NetworkMode'] == 'none' and not h['Privileged'] and 'ALL' in h['CapDrop']
            and 'no-new-privileges' in h['SecurityOpt'] and h['RestartPolicy']['Name'] == 'no'
            and info['Config']['Image'] == IMAGE and info['Config']['Cmd'] == command(seconds),
            '容器隔离或时钟配置有误')
    require(inventory(docker('cp', '-a', cid + ':/play', '-')) == inventory(pack),
            '选手包内容或权限有误')


def command(seconds):
    return ['python', '-I', '-B', '-c', TIMER, str(seconds)]


def create(name, pack, seconds):
    cid = docker('create', '--name', name, *LIMITS, '--restart=no',
                 '-e', 'PYTHONDONTWRITEBYTECODE=1', '-e', 'PYTHONUTF8=1', '-e', 'TZ=SGT-8',
                 IMAGE, *command(seconds)).decode().strip()
    try:
        docker('cp', '-a', '-', cid + ':/', data=pack)
        verify(cid, pack, seconds)
    except Exception:
        docker('rm', cid)
        raise
    return cid


def prepare():
    require(not GAME.exists(), '拒绝覆盖赛场')
    pack, prompt = package(), message()
    with tempfile.TemporaryDirectory(dir=LOCAL) as temp:
        folder = Path(temp) / 'match'
        folder.mkdir()
        (folder / 'prompt.txt').write_bytes(prompt)
        cid = create(SEAT, pack, SECONDS)
        meta = dict(base=BASE, cid=cid, image=IMAGE, seconds=SECONDS, pack=digest(pack),
                    seat=digest((HERE / 'seat.ps1').read_bytes()),
                    engine=digest(verified_engine()), prompt=digest(prompt))
        (folder / 'meta.json').write_text(json.dumps(meta, indent=2), encoding='utf-8')
        folder.rename(GAME)
    print(SEAT, cid[:12], '已建场，未启动')


def start(cid):
    require(inspect(cid)['State']['Status'] == 'created', '禁止重复开赛')
    docker('start', cid)
    for _ in range(30):
        log = docker('logs', cid).splitlines()
        if log:
            require('ready' in json.loads(log[0]), '入口未就绪')
            print('入口已开放，首次进入开始计时', flush=True)
            return
        time.sleep(0.1)
    raise RuntimeError('时钟未就绪，请保留现场，不可重启')


def collect(cid, folder):
    state = inspect(cid)['State']
    require(state['Status'] == 'exited', '停场后才能封卷')
    output = folder / 'sealed.zip'
    require(not output.exists(), '拒绝覆盖封卷')
    events = [json.loads(line) for line in docker('logs', cid).splitlines()]
    record = dict(cid=cid, started=state['StartedAt'], finished=state['FinishedAt'],
                  exit_code=state['ExitCode'], oom=state['OOMKilled'], events=events,
                  files={}, skipped=[])
    data = docker('cp', cid + ':/play/submission', '-')
    with tempfile.TemporaryDirectory(dir=folder) as temp:
        dest = Path(temp) / 'sealed.zip'
        with zipfile.ZipFile(dest, 'x', zipfile.ZIP_DEFLATED) as out, tarfile.open(fileobj=io.BytesIO(data)) as src:
            for m in src:
                if m.isdir():
                    continue
                p = PurePosixPath(m.name)
                if (not m.isfile() or not p.parts or p.parts[0] != 'submission'
                        or '..' in p.parts or '\\' in m.name or ':' in m.name):
                    record['skipped'].append(m.name)
                    continue
                content = src.extractfile(m).read()
                record['files'][m.name] = digest(content)
                out.writestr(m.name, content)
            record['missing'] = [n for n in EXPECTED if 'submission/' + n not in record['files']]
            out.writestr('receipt.json', json.dumps(record, ensure_ascii=False, indent=2))
        with zipfile.ZipFile(dest) as check:
            require(check.testzip() is None and all(digest(check.read(n)) == sha
                    for n, sha in record['files'].items()), '封卷复核失败')
        dest.rename(output)
    print('已封卷', digest(output.read_bytes()), '缺交', record['missing'], '跳过', record['skipped'])
    if state['ExitCode'] or len(events) != 3:
        print('停场异常或由主办方手动停场，请查验回执')
    return record


def run(action):
    if action == 'prepare':
        return prepare()
    if action == 'test':
        import rehearsal
        return rehearsal.test()
    meta = json.loads((GAME / 'meta.json').read_bytes())
    cid = meta['cid']
    info = inspect(cid)
    state = info['State']['Status']
    require(info['Name'] == '/' + SEAT and info['Id'] == cid, '赛场标识不匹配')
    print(SEAT, state, info['State']['StartedAt'], flush=True)
    if state == 'created':
        pack = package()
        require(meta['pack'] == digest(pack) and meta['prompt'] == digest(message())
                and meta['seat'] == digest((HERE / 'seat.ps1').read_bytes())
                and meta['engine'] == digest(verified_engine()) and meta['seconds'] == SECONDS
                and (GAME / 'prompt.txt').read_bytes() == message(), '赛前材料校验失败')
        verify(cid, pack, SECONDS)
        print('断网、无挂载、权限、材料、发题消息、5400 秒配置已核对，尚未计时', flush=True)
    if action == 'start':
        start(cid)
        docker('wait', cid)
        collect(cid, GAME)
    elif action == 'stop':
        require(state == 'running', '赛场未运行')
        docker('kill', cid)
    elif action == 'collect':
        collect(cid, GAME)
    elif action == 'status' and state != 'created':
        print(docker('logs', cid).decode(), '已封卷' if (GAME / 'sealed.zip').exists() else '未封卷')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=['test', 'prepare', 'status', 'start', 'stop', 'collect'])
    run(parser.parse_args().action)
