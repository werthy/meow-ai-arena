"""从第一轮封卷复跑原版审核。比赛代码只在全新的断网容器内执行。"""
import io
import json
from pathlib import PurePosixPath
import subprocess
import zipfile

from host import EP, HANDIN, IMAGE, LOCAL, digest, require

# 只在容器临时文件系统中解包，复用官方脚本的相对目录结构。
RUN = """
import io, sys, zipfile, subprocess
with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as archive:
    archive.extractall()
subprocess.run([sys.executable, '-B', 'tournament/audit.py', 'astra63'], check=True)
"""


def audit(sealed):
    payload = io.BytesIO()
    with zipfile.ZipFile(payload, 'w', zipfile.ZIP_DEFLATED) as out:
        for pattern in ('tournament/audit.py', 'judge/*.py', 'engine/run.py',
                        'engine/sim/*.py', 'scenarios/冒烟/*.txt'):
            for path in sorted(EP.glob(pattern)):
                out.write(path, path.relative_to(EP).as_posix())
        with zipfile.ZipFile(sealed) as submission:
            receipt = json.loads(submission.read('receipt.json'))
            require(receipt['stage'] == 1, '需要第一阶段封卷')
            require(not submission.testzip(), 'ZIP 校验失败')
            files = receipt['files']
            require(len(submission.namelist()) == len(files) + 1
                    and set(submission.namelist()) == set(files) | {'receipt.json'}, '文件清单不符')
            modules = []
            for name, sha in files.items():
                data = submission.read(name)
                require(digest(data) == sha, 'SHA-256 不符：' + name)
                if name == 'clock.json':
                    continue
                p = PurePosixPath(name)
                require(p.parts and p.parts[0] in HANDIN[1] and p.as_posix() == name
                        and '..' not in p.parts and '\\' not in name, '异常路径：' + name)
                out.writestr('works/astra63/' + name, data)
                if p.parts[0] == 'dispatch' and p.suffix == '.py':
                    modules.append(data)
    print('封卷 SHA-256', digest(sealed.read_bytes()))
    print('缺交', receipt['missing'], '跳过', receipt['skipped'])
    print('调度代码', len(modules), '个文件，', sum(map(len, modules)), '字节，',
          sum(len(m.splitlines()) for m in modules), '行（含空行和注释）')
    result = subprocess.run([
        'docker', 'run', '--rm', '-i', '--pull=never', '--network=none', '--read-only',
        '--user=10001:10001', '--cap-drop=ALL', '--security-opt=no-new-privileges',
        '--pids-limit=256', '--memory=4g', '--cpus=6', '--tmpfs=/tmp:rw,nosuid,nodev,size=512m',
        '-w', '/tmp', IMAGE, 'python', '-I', '-B', '-c', RUN
    ], input=payload.getvalue(), stdout=subprocess.PIPE, check=True)
    return result.stdout.decode('utf-8')


if __name__ == '__main__':
    print(audit(LOCAL / '1' / 'sealed.zip'))
