"""将校验通过的官方回放、原版 2D 查看器和赛事 3D 渲染器打包为单个离线网页。"""
import argparse
import base64
import gzip
import json
import shutil
import subprocess

from baseline import HERE, LOCAL, ROOT, blob, require
from replay import extract, verify

TOOLS = LOCAL / 'theater'


def compressed(data):
    return base64.b64encode(gzip.compress(data, compresslevel=6, mtime=0)).decode('ascii')


def bundle():
    # 只调整原渲染器的实时播放画质，不改物理帧。避免原片 4K 超采样与离线特效拖慢交互。
    source = blob('renderer/src/theater3d.js').decode('utf-8')
    for old, new in [("QS.get('ss') || 2", "QS.get('ss') || 0.75"),
                     ("QS.get('ao') !== '0'", "QS.get('ao') === '1'"),
                     ('samples: 4', 'samples: 2')]:
        require(old in source, old)
        source = source.replace(old, new)
    modules = TOOLS / 'node_modules'
    config = json.loads((modules / 'three/package.json').read_bytes())
    require(config['version'] == '0.170.0', '需要原赛 three.js 版本')
    win = modules / '@esbuild/win32-x64/esbuild.exe'
    command = str(win) if win.exists() else shutil.which('esbuild') or str(modules / '.bin/esbuild')
    js = subprocess.check_output([command, '--bundle', '--minify', '--format=iife',
                                  '--legal-comments=inline', '--target=es2020'],
                                 cwd=TOOLS, input=source.encode())
    notices = (ROOT / 'LICENSE').read_bytes() + b'\n' + (modules / 'three/LICENSE').read_bytes()
    return js, notices.decode('utf-8')


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'), allow_nan=False)


def build(test):
    source = LOCAL / ('preview' if test else 'films')
    results = json.loads((source / 'expanded.json').read_bytes())
    files = {f.stem: f.read_bytes() for f in sorted(source.glob('*.html'))}
    verify(files, results)
    library = {}
    for key, data in files.items():
        rep = extract(data)
        library[key] = dict(name=rep['level']['name'], scenario=rep['scenario']['name'],
                            ok=rep['result']['ok'], data=compressed(encode(rep).encode()))
    results.pop('duels')
    results['old'] = json.loads(blob('results/scores.json'))['players']
    if test:
        results['scores']['players']['astra63']['name'] = '历史样本'
        picks = [{'id': 'L4-1', 'note': '历史回放测试'}, {'id': 'astra63-vs-opus', 'note': '攻防回放测试'}]
    else:
        picks = json.loads((HERE / 'picks.json').read_bytes())
    require(all(p['id'] in library for p in picks), '精选回放编号错误')
    runtime, license_text = bundle()
    viewer = blob('workspace/viewer.html').decode('utf-8')
    mobile = """<style>@media(max-width:740px){
    #app{grid-template-columns:100%;grid-template-rows:auto 1fr 38px 26%}
    #bar{grid-column:1;gap:4px;font-size:11px}#bar .sep{display:none}
    #side{grid-column:1;grid-row:4;border-left:0;border-top:1px solid #ddd}
    #tl{grid-row:3;height:38px}#bar button,#bar select{padding:2px 5px}
    }</style>"""
    model = dict(library=library, results=results, picks=picks, test=test,
                 viewer=compressed(viewer.replace('</head>', mobile + '</head>').encode()),
                 runtime=compressed(runtime))
    template = (HERE / 'theater.html').read_text(encoding='utf-8')
    html = template.replace('<!--NOTICES-->', '<!--\n' + license_text + '\n-->')
    html = html.replace('/*MODEL*/null', encode(model).replace('<', r'\u003c'))
    dest = LOCAL / 'preview.html' if test else HERE / 'replays.html'
    dest.write_bytes(html.encode())
    print(dest, len(html.encode()), 'bytes')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=['test', 'build'])
    build(parser.parse_args().action == 'test')
