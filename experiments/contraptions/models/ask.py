"""Local, explicit text calls. Python 3.11+ on Windows, standard library only."""
import argparse
from contextlib import contextmanager
import ctypes as ct
import getpass
import http.client
import json
import os
from pathlib import Path
import re
import ssl
import subprocess
import sys
import tempfile
import warnings
from urllib.parse import urlsplit

HOME = Path.home() / ".agent-models"
DEEPSEEK = "https://api.deepseek.com"
SUBSCRIPTIONS = ("kimi", "agy")
PROMPT_LIMIT = 12000


class Unavailable(Exception):
    pass


KIMI_AGENT = """---
name: isolated-designer
description: Respond to a standalone software design or data task with no tools.
tools: []
subagents: []
---
Only answer the supplied programming task. No tools or files. Respect its output format.
"""


def cli_env():
    # No API key environment overrides or workspace-provided settings.
    keep = "SYSTEMROOT WINDIR PATH PATHEXT USERPROFILE HOMEDRIVE HOMEPATH APPDATA LOCALAPPDATA TEMP TMP COMSPEC PROGRAMFILES PROGRAMFILES(X86) PROGRAMDATA".split()
    return {k: v for k, v in os.environ.items() if k.upper() in keep}


def command(args, cwd, timeout=20):
    try:
        result = subprocess.run(args, shell=False, env=cli_env(), cwd=cwd,
                                stdin=subprocess.DEVNULL, capture_output=True,
                                text=True, encoding="utf-8", errors="replace", timeout=timeout)
    except (OSError, subprocess.TimeoutExpired):
        raise Unavailable("CLI 无法启动或已超时，不自动重试。") from None
    if result.returncode:
        log = result.stderr + result.stdout
        for pattern, msg in [
            ("TIMEOUT|DEADLINE_EXCEEDED|timed out", "CLI 等待超时，未收到完整回复。"),
            ("no such host|ENOTFOUND|connection refused", "请检查网络连接。"),
            ("429|quota|rate limit", "请在原服务检查可用额度。"),
            ("401|403|oauth|login|sign in", "请在本机检查订阅登录。"),
            ("connect|network|fetch failed|resolve", "请检查网络连接。"),
        ]:
            if re.search(pattern, log, re.I):
                raise Unavailable(msg)
        raise Unavailable(f"CLI 退出码 {result.returncode}。请在原服务检查状态。")
    return result.stdout.strip()


def kimi(prompt=None, model=None, *, timeout=300):
    exe = Path.home() / ".kimi-code" / "bin" / "kimi.exe"
    if not exe.is_file():
        raise Unavailable("未找到用户目录中的 Kimi Code CLI。")
    with tempfile.TemporaryDirectory(prefix="model-seat-") as folder:
        base = Path(folder)
        info = command([exe, "provider", "list"], base)
        match = re.search(r"^Default model:\s*(kimi-code/[\w.-]+)\s*$", info, re.M)
        if not match or not re.search(r"^managed:kimi-code\s+type=kimi\s+models=\d+\s+source=oauth\s*$", info, re.M):
            raise Unavailable("没有确认 Kimi Code 默认模型使用订阅登录。请在本机运行 kimi login 并选定订阅模型。")
        if model and model != match[1]:
            raise Unavailable("Kimi 订阅模型与指定型号不一致。")
        if prompt is None:
            return match[1]
        profile = base / "designer.md"
        profile.write_text(KIMI_AGENT, encoding="utf-8")
        (base / "empty").mkdir()
        result = command([exe, "--agent-file", profile, "--skills-dir", base / "empty",
                          "-m", match[1], "--output-format", "text", "-p", prompt], base, timeout)
        return kimi_text(result)


def kimi_text(result):
    # Kimi Code text mode adds a display bullet and hangs subsequent
    # lines by two spaces. Remove only that envelope around a JSON object.
    if result.startswith("• {") and result.endswith("}"):
        return result[2:]
    return result


def valid_model(model):
    if not model or not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,127}", model):
        raise Unavailable("请指定命令行或服务提供方列出的准确模型 ID。")
    return model


def agy_exe():
    # WinGet symlinks can be missing from Get-Command in an app container.
    home = Path.home()
    paths = [home / ".local/bin/agy.exe", home / "AppData/Local/Microsoft/WinGet/Links/agy.exe"]
    exe = next((p for p in paths if p.is_file()), None)
    if exe is None:
        raise Unavailable("未找到 Antigravity CLI。安装后先启动 agy 登录，再执行 agy models。")
    return exe


def agy_models():
    with tempfile.TemporaryDirectory(prefix="model-seat-") as folder:
        text = command([agy_exe(), "models"], folder, 45)
    names = sorted(set(re.findall(r"\b(?:gemini|claude|gpt)-[a-z0-9.-]+\b", text)))
    if not names:
        raise Unavailable("没有识别到可用的 Google 订阅模型，请在终端检查 agy models。")
    return names


def agy(prompt=None, model=None, *, timeout=300):
    exe = agy_exe()
    with tempfile.TemporaryDirectory(prefix="model-seat-") as folder:
        if prompt is None:
            version = command([exe, "--version"], folder)
            label = version if re.fullmatch(r"\d+\.\d+\.\d+", version) else "已安装"
            return label + "，用 models agy 在线查型号，另用 agy usage 查额度。"
        if valid_model(model) not in agy_models():
            raise Unavailable("型号不在当前订阅的模型列表中。")
        settings = {"modelProvider": "", "useG1Credits": False, "agentMode": "",
                    "toolPermission": "strict", "allowNonWorkspaceAccess": False,
                    "enableTerminalSandbox": True}
        result = command([exe, "--settings", json.dumps(settings), "--disable-slash-commands",
                          "--model", model, "--output-format", "json",
                          "--print-timeout", f"{timeout-10}s", "-p", prompt], folder, timeout)
        reply = json.loads(result)
        if not isinstance(reply, dict) or reply.get("status") != "SUCCESS":
            raise Unavailable("Antigravity 未正常完成。请核对登录、模型和额度。")
        return reply.get("response")


def protect(data, *, decrypt=False):
    """DPAPI CurrentUser, no prompts. Never fall back to plaintext."""
    if os.name != "nt":
        raise Unavailable("API 配置需要 Windows 当前用户的 DPAPI。")

    class Blob(ct.Structure):
        _fields_ = [("size", ct.c_uint32), ("data", ct.c_void_p)]

    crypt = ct.WinDLL("crypt32", use_last_error=True)
    transform = crypt.CryptUnprotectData if decrypt else crypt.CryptProtectData
    transform.argtypes = [ct.POINTER(Blob), ct.c_void_p, ct.c_void_p, ct.c_void_p,
                          ct.c_void_p, ct.c_uint32, ct.POINTER(Blob)]
    transform.restype = ct.c_int
    release = ct.WinDLL("kernel32").LocalFree
    release.argtypes = [ct.c_void_p]
    release.restype = ct.c_void_p
    source = ct.create_string_buffer(data)
    src, dest = Blob(len(data), ct.addressof(source)), Blob()
    try:
        # CRYPTPROTECT_UI_FORBIDDEN; intentionally no machine-wide flag.
        if not transform(ct.byref(src), None, None, None, None, 1, ct.byref(dest)):
            raise Unavailable("Windows 用户加密操作失败，请检查当前账户和配置。")
        return ct.string_at(dest.data, dest.size)
    finally:
        ct.memset(src.data, 0, src.size)
        if dest.data:
            ct.memset(dest.data, 0, dest.size)
            release(dest.data)


def location(alias):
    if not re.fullmatch(r"[a-z][a-z0-9_-]{0,31}", alias) or alias in SUBSCRIPTIONS:
        raise Unavailable("API 别名只允许小写字母、数字、短横线或下划线，须以字母开头，且不能与订阅重名。")
    return HOME / ("api-" + alias + ".bin")


def endpoint(alias, url):
    if alias == "deepseek" and url != DEEPSEEK:
        raise Unavailable("deepseek 只允许官方地址。")
    # No userinfo, ports, query parameters, fragments, encoded separators or redirects.
    if not re.fullmatch(r"https://(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,63}(?:/[a-zA-Z0-9_-]+)*", url):
        raise Unavailable("请使用 HTTPS 服务根地址，可含 /v1 等路径，不含密码、查询参数或端口。")
    parts = urlsplit(url)
    return parts.hostname, parts.path + "/chat/completions"


@contextmanager
def locked():
    """Serialize local changes, including reservations by independent agents."""
    import msvcrt
    HOME.mkdir(exist_ok=True)
    with (HOME / "usage.lock").open("a+b") as handle:
        if not handle.tell():
            handle.write(b"0")
            handle.flush()
        handle.seek(0)
        msvcrt.locking(handle.fileno(), msvcrt.LK_LOCK, 1)
        try:
            yield
        finally:
            handle.seek(0)
            msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)


def save(profile):
    path = location(profile["alias"])
    # Seal the key and its destination together. A project can't override either.
    encoded = protect(json.dumps(profile).encode())
    with tempfile.NamedTemporaryFile(dir=HOME, delete=False) as handle:
        handle.write(encoded)
        handle.flush()
        os.fsync(handle.fileno())
    os.replace(handle.name, path)


def load(alias):
    path = location(alias)
    if not path.is_file():
        raise Unavailable("尚未设置。")
    profile = json.loads(protect(path.read_bytes(), decrypt=True))
    if profile["alias"] != alias:
        raise Unavailable("配置与别名不匹配。")
    endpoint(alias, profile["base"])
    valid_model(profile["model"])
    return profile


def define(alias, base, model, calls, maximum):
    location(alias)
    if alias == "deepseek":
        base = base or DEEPSEEK
        model = model or "deepseek-flash"
    base = (base or "").rstrip("/")
    endpoint(alias, base)
    valid_model(model)
    if not 128 <= maximum <= 16384 or not 0 <= calls <= 1000:
        raise Unavailable("可设置 0 至 1000 次，单次最大输出 128 至 16384 tokens。")
    return {"alias": alias, "base": base, "model": model, "left": calls, "max": maximum}


def describe(profile):
    return (f"{profile['model']}  {profile['base']}  剩余 {profile['left']} 次"
            f"  单次 max_tokens={profile['max']}")


def setup(profile):
    if not sys.stdin.isatty() or not sys.stderr.isatty():
        raise Unavailable("请本人在交互终端录入，不能用管道提交密钥。")
    print("将保存或替换此别名，请核实目标服务。", describe(profile))
    with warnings.catch_warnings():
        warnings.simplefilter("error", getpass.GetPassWarning)
        key = getpass.getpass("在本机粘贴 Key 后回车，输入不回显，留空取消 > ")
    if not re.fullmatch(r"[!-~]{1,4096}", key):
        raise Unavailable("已取消或密钥格式不正确，配置未变。")
    with locked():
        save({**profile, "key": key})
    print("已加密保存，未发出请求。")


def reserve(alias, model=None):
    with locked():
        profile = load(alias)
        if model is not None and model != profile["model"]:
            raise Unavailable("请求模型与本机配置不一致。")
        if profile["left"] <= 0:
            raise Unavailable("该别名的本地调用次数已用完，未发出请求。")
        profile["left"] -= 1
        save(profile)
        return profile


def completion(profile, prompt):
    host, path = endpoint(profile["alias"], profile["base"])
    if profile["key"] in prompt:
        raise Unavailable("提示里疑似包含当前服务的密钥，已中止。")
    body = {"messages": [{"role": "user", "content": prompt}], "model": profile["model"],
            "stream": False, "max_tokens": profile["max"]}
    # One HTTPS call. No redirects, retries, proxy from the environment, or raw errors.
    conn = http.client.HTTPSConnection(host, timeout=180, context=ssl.create_default_context())
    try:
        conn.request("POST", path, json.dumps(body).encode(), {
            "Authorization": "Bearer " + profile["key"], "Content-Type": "application/json",
            "User-Agent": "agent-models/1.0",
        })
        response = conn.getresponse()
        if response.status != 200:
            raise Unavailable(f"模型接口 HTTP {response.status}，不重试，不转发响应内容。")
        data = response.read(2_000_001)
        if len(data) > 2_000_000:
            raise Unavailable("模型响应过大。")
        choice = json.loads(data)["choices"][0]
        if choice.get("finish_reason") not in (None, "stop"):
            raise Unavailable("模型回答没有正常结束，可能达到长度限制。")
        answer = choice["message"]["content"]
        if not isinstance(answer, str) or profile["key"] in answer:
            raise Unavailable("已阻止异常返回内容。")
        return answer
    finally:
        conn.close()


def install():
    """An opt-in single-file installation. Never change PATH or agent profiles."""
    HOME.mkdir(exist_ok=True)
    target = HOME / "ask.py"
    source = Path(__file__).read_bytes()
    if target.exists():
        if target.read_bytes() != source:
            raise Unavailable("目标路径已有不同版本，未覆盖。请先核对版本。")
    else:
        with target.open("xb") as handle:
            handle.write(source)
    print(target)


def status(alias):
    if alias == "kimi":
        return kimi()
    if alias == "agy":
        return agy()
    return describe(load(alias))


def manage(action, alias, calls):
    path = location(alias)
    if not sys.stdin.isatty() or not sys.stderr.isatty():
        raise Unavailable("请本人在交互终端管理 API 配置。")
    if action == "grant" and (calls is None or not 0 <= calls <= 1000):
        raise Unavailable("请用 --calls 设置新的剩余次数，范围为 0 至 1000。")
    confirm = "移除本机的加密配置" if action == "forget" else f"重设剩余次数为 {calls}"
    if input(f"{alias} · {confirm}，输入别名确认 > ") != alias:
        raise Unavailable("已取消。")
    with locked():
        if action == "forget":
            path.unlink()
            print("已移除本机配置。需要吊销时仍要去服务方操作。")
        else:
            profile = {**load(alias), "left": calls}
            save(profile)
            print(describe(profile))


def ask(alias, prompt, *, model=None, paid=False, cli_timeout=300):
    if (not prompt.strip() or len(prompt) > PROMPT_LIMIT or "\0" in prompt
            or prompt.lstrip().startswith(("-", "/"))):
        raise Unavailable("题面应为 1 至 12000 个字符的普通文本，不以横杠或斜杠开头。")
    if alias in SUBSCRIPTIONS:
        if paid:
            raise Unavailable("订阅 CLI 不接受 --allow-paid。")
        if not 30 <= cli_timeout <= 1200:
            raise Unavailable("等待时间必须介于 30 和 1200 秒之间。")
        answer = (kimi if alias == "kimi" else agy)(prompt, model, timeout=cli_timeout)
    else:
        if not paid:
            raise Unavailable("付费 API 需要先获授权，再显式传入 --allow-paid。未发出请求。")
        profile = reserve(alias, model)
        print(describe(profile), file=sys.stderr)
        answer = completion(profile, prompt)
    if not isinstance(answer, str) or not answer.strip():
        raise Unavailable("服务没有返回正文。")
    return answer


class Parser(argparse.ArgumentParser):
    def error(self, message):
        # Unknown command arguments might themselves be secrets.
        self.exit(2, "命令参数无效。请用 --help 查看格式，密钥只能由 setup 交互录入。\n")


def main():
    parser = Parser(description=__doc__, allow_abbrev=False)
    actions = parser.add_subparsers(dest="action", required=True)
    actions.add_parser("install", help="将脚本复制到当前用户的 .agent-models 目录")
    actions.add_parser("status", help="本机状态，不发推理请求").add_argument("alias", nargs="?")
    actions.add_parser("models", help="在线查询 Antigravity 型号").add_argument("alias", choices=["agy"])
    setup_cmd = actions.add_parser("setup", help="交互式存入 API Key", allow_abbrev=False)
    setup_cmd.add_argument("alias")
    setup_cmd.add_argument("--base-url")
    setup_cmd.add_argument("--model")
    setup_cmd.add_argument("--calls", type=int, default=0)
    setup_cmd.add_argument("--max-tokens", type=int, default=4096)
    grant = actions.add_parser("grant", help="本人重设本机剩余次数")
    grant.add_argument("alias")
    grant.add_argument("--calls", type=int, required=True)
    actions.add_parser("forget", help="本人移除本机加密配置").add_argument("alias")
    query = actions.add_parser("ask", help="向单个服务发出一条提示，默认读标准输入", allow_abbrev=False)
    query.add_argument("alias")
    query.add_argument("--model")
    query.add_argument("--cli-timeout", "--agy-timeout", type=int, default=300)
    query.add_argument("--file", type=Path)
    query.add_argument("--allow-paid", action="store_true")
    args = parser.parse_args()
    if args.action == "install":
        install()
    elif args.action == "models":
        print("\n".join(agy_models()))
    elif args.action == "status":
        if args.alias:
            print(status(args.alias))
            return
        custom = sorted(p.stem[4:] for p in HOME.glob("api-*.bin") if p.stem != "api-deepseek")
        for alias in (*SUBSCRIPTIONS, "deepseek", *custom):
            try:
                print(alias, status(alias))
            except Unavailable as e:
                print(alias, e)
    elif args.action == "setup":
        setup(define(args.alias, args.base_url, args.model, args.calls, args.max_tokens))
    elif args.action in ("forget", "grant"):
        manage(args.action, args.alias, getattr(args, "calls", None))
    else:
        if args.file:
            with args.file.open("rb") as source:
                data = source.read(4 * PROMPT_LIMIT + 4)
        else:
            data = sys.stdin.buffer.read(4 * PROMPT_LIMIT + 4)
        prompt = data.decode("utf-8-sig")
        print(ask(args.alias, prompt, model=args.model, paid=args.allow_paid, cli_timeout=args.cli_timeout))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    try:
        main()
    except Exception as error:
        # Refuse to print untrusted response bodies or exception arguments.
        print(str(error) if isinstance(error, Unavailable) else "操作失败。请检查本机输入、配置或服务状态。", file=sys.stderr)
        sys.exit(1)
