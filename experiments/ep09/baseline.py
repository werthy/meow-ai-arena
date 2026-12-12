"""从固定 Git 对象取材。编译、复算均不挂载工作区。"""
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tarfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
LOCAL = HERE / '.local'
BASE = 'f5791c6dfa145299e1c71272772716cc22f40561'
ORIGINAL = '4218610837ed2747fe313faff2e510d50e352391'
IMAGE = 'public.ecr.aws/docker/library/python@sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016'
BUILDER = 'ghcr.io/modeltc/lightllm@sha256:c11ad662b666e6e494ce4dba97b45955ef1fb58a886b1af48e9f8331bbc1c3e8'
LIMITS = ['--pull=never', '--network=none', '--cap-drop=ALL', '--security-opt=no-new-privileges',
          '--pids-limit=256', '--memory=4g', '--cpus=6', '--no-healthcheck']
EXE = 'workspace/bridge_sim.exe'


def require(ok, reason):
    if not ok:
        raise RuntimeError(reason)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def git(*args):
    return subprocess.check_output(['git', '-c', f'safe.directory={ROOT.as_posix()}', *args], cwd=ROOT)


def blob(path, rev=BASE):
    return git('show', f'{rev}:bridge/{path}')


def originals():
    manifest = json.loads(blob('source_manifest.json'))['files']
    pack = {}
    for path, entry in manifest.items():
        if entry['source'] != 'player_pack':
            continue
        require(path.startswith('workspace/'), path)
        data = blob(path, ORIGINAL if entry['modified'] else BASE)
        require(digest(data) == entry['original_sha256'], path)
        pack[path] = data
    require(len(pack) == 29, '赛时选手包数量有误')
    return pack


def official_files(*paths):
    # 从仓库根导出才能应用根 .gitattributes 中的 * -text。
    data = git('archive', '--format=tar', BASE, *(f'bridge/{p}' for p in paths))
    with tarfile.open(fileobj=io.BytesIO(data)) as src:
        return {m.name.removeprefix('bridge/'): src.extractfile(m).read() for m in src if m.isfile()}


def docker(*args, data=b''):
    result = subprocess.run(['docker', *args], input=data, stdout=subprocess.PIPE)
    if result.returncode:
        print(result.stdout.decode(errors='replace'), flush=True)
        raise RuntimeError(f'docker {args[0]} exit {result.returncode}')
    return result.stdout


# 只从内存中打包指定文件，受信任的文件名由主办方选定。
def run_offline(files, code, image=IMAGE):
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode='w') as out:
        for name, data in files.items():
            item = tarfile.TarInfo(name)
            item.size = len(data)
            item.mode = 0o755 if name == EXE else 0o644
            out.addfile(item, io.BytesIO(data))
    unpack = """
import os, sys, subprocess, tarfile, tempfile
from pathlib import Path
os.chdir(tempfile.mkdtemp())
with tarfile.open(fileobj=sys.stdin.buffer,mode='r|') as src:
    for item in src:
        p = Path(item.name)
        if not item.isfile() or p.is_absolute() or '..' in p.parts:
            raise ValueError(item.name)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(src.extractfile(item).read())
        p.chmod(item.mode)
"""
    return docker('run', '--rm', '-i', *LIMITS, '--user=10001:10001', '--entrypoint=python3',
                  '-e', 'PYTHONDONTWRITEBYTECODE=1', image, '-I', '-c', unpack + code,
                  data=buf.getvalue())


def verified_engine():
    data = (LOCAL / 'bridge_sim.exe').read_bytes()
    record = json.loads((LOCAL / 'verified.json').read_bytes())
    require(record == dict(base=BASE, image=IMAGE, builder=BUILDER, engine=digest(data)),
            '引擎与核对通过的版本不同')
    return data


def main():
    LOCAL.mkdir(exist_ok=True)
    pack = originals()
    src = official_files('engine', 'build_engine.py')
    published = official_files('workspace')
    judge = official_files('tournament/score.py', 'designs', 'reference', 'results')
    inputs = {**src, **judge, **published}
    for path, entry in json.loads(blob('source_manifest.json'))['files'].items():
        require(digest(inputs[path]) == entry['sha256'], path)
    engine = run_offline(src, """
Path('workspace').mkdir()
subprocess.run(['g++','--version'], stdout=sys.stderr, check=True)
subprocess.run([sys.executable, 'build_engine.py'], stdout=sys.stderr, check=True)
sys.stdout.buffer.write(Path('workspace/bridge_sim.exe').read_bytes())
""", BUILDER)
    require(engine.startswith(b'\x7fELF'), '编译输出异常')
    for label, ws in [('published', published), ('original', pack)]:
        print(label, digest(engine), flush=True)
        log = run_offline({**judge, **ws, EXE: engine}, """
import hashlib
print(sys.version, hashlib.sha256(Path('workspace/bridge_sim.exe').read_bytes()).hexdigest(), flush=True)
sys.exit(subprocess.call([sys.executable, 'tournament/score.py', '--workers', '6']))
""")
        (LOCAL / f'{label}.log').write_bytes(log)
        print(log.decode(), flush=True)
        require(digest(engine).encode() in log and '核对通过'.encode() in log, '复算未通过')
    require((LOCAL / 'published.log').read_bytes() == (LOCAL / 'original.log').read_bytes(),
            '两版输出不一致')
    record = dict(base=BASE, image=IMAGE, builder=BUILDER, engine=digest(engine))
    (LOCAL / 'bridge_sim.exe').write_bytes(engine)
    (LOCAL / 'verified.json').write_text(json.dumps(record, indent=2), encoding='utf-8')


if __name__ == '__main__':
    main()
