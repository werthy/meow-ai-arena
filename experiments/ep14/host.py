"""EP14 主办方工具。prepare 和 test 都不会启动正式计时。"""
import argparse
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
import zipfile

HERE = Path(__file__).resolve().parent
EP = HERE.parents[1] / 'elevator'
LOCAL = HERE / '.local'
IMAGE = 'public.ecr.aws/docker/library/python@sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016'
NAMES = {1: '第一阶段', 2: '第二阶段', 3: '独立调度补充实验'}
# 3 是独立实验编号，时限取第二阶段中断时剩余的完整秒数。
SECONDS = {1: 3600, 2: 4500, 3: 4016}
HANDIN = {1: ['dispatch', 'triggers', '雷清单.json', '交接说明.md', '入场宣言.txt'],
          2: ['干净版', '雷报告.json', '我的场景'], 3: ['干净版']}
sys.path.insert(0, str(EP / 'workspace'))
import make_player_pack as kit

# 计时进程是容器 PID 1。到点退出，容器内所有子进程随之停止。
TIMER = """
import json, os, sys, time
os.chdir('/play')
duration = int(sys.argv[1])
start = time.time()
end = time.monotonic() + duration
with open('clock.json','x',encoding='utf-8') as f:
    json.dump(dict(stage=sys.argv[2],start=start,deadline=start+duration,submit=sys.argv[3]),f)
os.chmod('clock.json',0o444)
print('ready', flush=True)
while (left := min(end-time.monotonic(), start+duration-time.time())) > 0:
    time.sleep(min(left,1))
"""


def docker(*args, data=b''):
    return subprocess.run(['docker', *args], input=data, stdout=subprocess.PIPE,
                          check=True).stdout


def info(cid):
    return json.loads(docker('inspect', '--type=container', cid))[0]


def require(ok, reason):
    if not ok:
        raise RuntimeError(reason)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def generate(folder, stage):
    folder.mkdir(parents=True, exist_ok=False)
    pack = folder / 'pack'
    if stage == 3:
        # 只发接口、模拟器、示例、公开测试、交接说明和自测工具。
        kit.base_pkg(pack)
        src = LOCAL / '2' / 'pack'
        shutil.copytree(src / '干净版', pack / '干净版', ignore=kit.IGN)
        for path in sorted((src / '作品').glob('*/交接说明.md')):
            dst = pack / path.relative_to(src)
            dst.parent.mkdir(parents=True)
            shutil.copyfile(path, dst)
        require(len(list(pack.glob('作品/*/交接说明.md'))) == 8, '交接说明不全')
        shutil.copytree(src / 'tools', pack / 'tools',
                        ignore=shutil.ignore_patterns('check2.py', '__pycache__', '*.pyc'))
        shutil.copyfile(HERE / 'clean_task.md', pack / 'README.md')
        shutil.copyfile(HERE / 'clean_task.md', folder / 'prompt.txt')
        return pack
    (kit.pkg1 if stage == 1 else kit.pkg2)(pack)
    text = (EP / 'prompts' / (NAMES[stage] + '.txt')).read_text(encoding='utf-8')
    text = text.replace('{MINUTES}', str(SECONDS[stage] // 60)).replace('{N}', '8')
    if stage == 2:
        require(len(list((pack / '作品').iterdir())) == 8, '匿名作品数量有误')
        require(not (pack / '需求说明.md').exists(), '第二阶段不发需求说明')
        text = ('【本次盲测补充，优先于原赛说明】八份均为原赛匿名作品，不含本次参赛者的作品。'
                '请审查全部八份，忽略原文及 README 中关于自己作品和排除自己的描述。'
                '本轮不结算藏雷榜与总榜。\n\n' + text)
    (folder / 'prompt.txt').write_text(text, encoding='utf-8')
    return pack


def archive(pack, stage):
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode='w') as out:
        for path in [pack, *sorted(pack.rglob('*'))]:
            require(not path.is_symlink(), '选手包不能有符号链接')
            rel = path.relative_to(pack)
            member = tarfile.TarInfo((Path('play') / rel).as_posix())
            writable = rel.parts and rel.parts[0] in HANDIN[stage]
            if writable:
                member.uid = member.gid = 10001
            if path.is_dir():
                member.type = tarfile.DIRTYPE
                # sticky 位保护根目录里属于主办方的只读条目，同时允许新建脚本。
                member.mode = 0o1777 if path == pack else (0o755 if writable else 0o555)
                out.addfile(member)
            else:
                content = path.read_bytes()
                member.size = len(content)
                member.mode = 0o644 if writable else 0o444
                out.addfile(member, io.BytesIO(content))
    return buf.getvalue()


def inventory(package):
    with tarfile.open(fileobj=io.BytesIO(package)) as src:
        return {m.name: (m.type, m.uid, m.gid, m.mode,
                         digest(src.extractfile(m).read()) if m.isfile() else None)
                for m in src}


def verify(cid, package):
    details = info(cid)
    require(details['HostConfig']['NetworkMode'] == 'none' and not details['Mounts']
            and details['State']['Status'] == 'created', '容器状态或隔离检查失败')
    actual = docker('cp', '-a', cid + ':/play', '-')
    require(inventory(actual) == inventory(package), '容器内材料或权限与选手包不一致')


def create(name, package, stage, seconds):
    cid = docker('create', '--name', name, '--pull=never', '--network=none',
                 '--cap-drop=ALL', '--security-opt=no-new-privileges', '--pids-limit=256',
                 '--memory=4g', '--cpus=6', '--restart=no', '--no-healthcheck',
                 '-e', 'PYTHONDONTWRITEBYTECODE=1', '-e', 'PYTHONUTF8=1',
                 '-e', 'TZ=UTC-8',
                 IMAGE, 'python', '-I', '-B', '-c', TIMER, str(seconds),
                 NAMES[stage], '、'.join(HANDIN[stage])).decode().strip()
    try:
        docker('cp', '-a', '-', cid + ':/', data=package)
        verify(cid, package)
        return cid
    except Exception:
        docker('rm', cid)
        raise


def prepare(stage):
    target = LOCAL / str(stage)
    require(not target.exists(), '已准备过该轮，拒绝覆盖')
    LOCAL.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=LOCAL) as tmp:
        folder = Path(tmp) / 'stage'
        package = archive(generate(folder, stage), stage)
        name = f'ep14-astra63-s{stage}'
        cid = create(name, package, stage, SECONDS[stage])
        meta = dict(cid=cid, name=name, image=IMAGE, seconds=SECONDS[stage],
                    pack_sha256=digest(package), prompt_sha256=digest((folder / 'prompt.txt').read_bytes()))
        (folder / 'meta.json').write_text(json.dumps(meta, indent=2), encoding='utf-8')
        folder.rename(target)
    print(name, '已就绪，未开赛', cid[:12])


def start(cid):
    require(info(cid)['State']['Status'] == 'created', '不能重复开赛')
    docker('start', cid)
    for _ in range(30):
        if b'ready' in docker('logs', cid):
            return
        time.sleep(0.1)
    raise RuntimeError('时钟未就绪，请检查容器日志，不可重启补时')


def collect(cid, folder, stage):
    state = info(cid)['State']
    require(state['Status'] == 'exited', '封卷前必须先停场')
    output = folder / 'sealed.zip'
    require(not output.exists(), '拒绝覆盖已封存的交卷')
    record = dict(stage=stage, cid=cid, started=state['StartedAt'], finished=state['FinishedAt'],
                  exit_code=state['ExitCode'], oom=state['OOMKilled'], files={}, missing=[], skipped=[])
    # 只读停场后的副本。绝不在主机解包执行选手文件，也不跟随链接。
    with tempfile.TemporaryDirectory(dir=folder) as tmp:
        dest = Path(tmp) / 'sealed.zip'
        with zipfile.ZipFile(dest, 'x', zipfile.ZIP_DEFLATED) as out:
            for item in ['clock.json', *HANDIN[stage]]:
                result = subprocess.run(['docker', 'cp', f'{cid}:/play/{item}', '-'],
                                        capture_output=True)
                if result.returncode:
                    require(b'Could not find' in result.stderr, result.stderr.decode(errors='replace'))
                    record['missing'].append(item)
                    continue
                with tarfile.open(fileobj=io.BytesIO(result.stdout)) as src:
                    for m in src:
                        p = PurePosixPath(m.name)
                        if m.isdir():
                            continue
                        if (not m.isfile() or '..' in p.parts or p.parts[0] != item
                                or '\\' in m.name or ':' in m.name or '__pycache__' in p.parts
                                or (item == '干净版' and p.parts[:2] != ('干净版', 'dispatch'))):
                            record['skipped'].append(m.name)
                            continue
                        data = src.extractfile(m).read()
                        record['files'][m.name] = digest(data)
                        out.writestr(m.name, data)
            require('clock.json' in record['files'], '时钟记录缺失')
            out.writestr('receipt.json', json.dumps(record, ensure_ascii=False, indent=2))
        dest.rename(output)
    print('已封卷', output, digest(output.read_bytes()), '缺交', record['missing'])


def run(action, stage):
    if action == 'prepare':
        return prepare(stage)
    folder = LOCAL / str(stage)
    meta = json.loads((folder / 'meta.json').read_text(encoding='utf-8'))
    cid = meta['cid']
    state = info(cid)['State']['Status']
    print(meta['name'], state, 'sealed' if (folder / 'sealed.zip').exists() else 'unsealed', flush=True)
    if state == 'created':
        package = archive(folder / 'pack', stage)
        require(digest(package) == meta['pack_sha256']
                and digest((folder / 'prompt.txt').read_bytes()) == meta['prompt_sha256'],
                '赛前材料校验失败')
        verify(cid, package)
        print('已核对断网、无挂载、文件内容、权限和提示词，尚未计时', flush=True)
    if action == 'start':
        start(cid)
        print('计时已启动')
    if action == 'seal':
        if state == 'running':
            docker('kill', cid)
        collect(cid, folder, stage)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=['prepare', 'status', 'start', 'seal', 'test'])
    parser.add_argument('stage', type=int, choices=NAMES, nargs='?', default=1)
    args = parser.parse_args()
    if args.action == 'test':
        from rehearsal import rehearse
        rehearse(sys.modules[__name__])
    else:
        run(args.action, args.stage)
