"""One text-only DeepSeek desktop account request. No API-key provider."""
from pathlib import Path
import os
import re
import subprocess
import sys
import tempfile


class Unavailable(Exception):
    pass


# A per-process overlay on the bundled headless profile. This profile normally
# selects the official API-key provider, which must stay off for this adapter.
OFF = """llm-deepseek llm-pi-ai session-title-llm tool-plugin-manager
tool-working-directory tool-bash tool-pwsh tool-jobs tool-fs tool-fs-search
agent-instructions skill-filesystem tool-skill tool-agent-team tool-subagent-control
tool-subagent tool-subagent-fork tool-workflow tool-todo tool-goal tool-web
remote-access attachment-local llm-retry""".split()

PATCH = """- id: credentials
  disabled: false
- id: authorization
  disabled: false
- id: deepseek-account
  disabled: false
- id: llm-deepseek-account
  disabled: false
- id: agent-default-model
  config:
    provider: deepseek-account
    model: deepseek-flash
""" + "".join(f"- id: {name}\n  disabled: true\n" for name in OFF)


def environment():
    keep = ("SYSTEMROOT WINDIR PATH PATHEXT USERPROFILE HOMEDRIVE HOMEPATH "
            "APPDATA LOCALAPPDATA TEMP TMP COMSPEC PROGRAMFILES PROGRAMFILES(X86) PROGRAMDATA").split()
    env = {k: v for k, v in os.environ.items() if k.upper() in keep}
    return {**env, "DSH_TELEMETRY_DISABLED": "1"}


def failure(stderr):
    # Never print or retain provider stderr, which can include session metadata.
    for pattern, reason in [
        ("ACCOUNT_SIGN_IN_REQUIRED|ACCOUNT_TOKEN_INVALID|sign in|not logged in|unauthorized|401",
         "需要 DSH 账号登录"),
        ("ACCOUNT_QUOTA|402|429|quota|rate limit", "账号额度不足或限流"),
        ("no such host|ENOTFOUND|timed out|connection refused|fetch failed", "连接失败"),
        ("unknown option|unknown argument|invalid choice", "本机不支持该选项"),
        ("unavailable model|model not found|unknown model|no model", "指定模型不可用"),
        ("plugin|patch|configuration", "请检查临时插件配置"),
        ("permission", "请检查只读权限配置"),
    ]:
        if re.search(pattern, stderr, re.I):
            return reason
    return "未收到有效回答"


def ask(prompt):
    if not prompt.strip() or len(prompt) > 12000 or "\0" in prompt or prompt.lstrip().startswith(("/", "-")):
        raise Unavailable("仅接受 1 至 12000 字符的普通文本。")
    exe = Path.home() / "DSH/resources/runtime/cli/bin/dsh.cmd"
    if not exe.is_file():
        raise Unavailable("没有找到桌面版 DSH 自带的命令行。")
    with tempfile.TemporaryDirectory(prefix="dsh-seat-") as folder:
        patch = Path(folder) / "seat.yml"
        patch.write_text(PATCH, encoding="utf-8")
        cwd = Path(folder) / "empty"
        cwd.mkdir()
        args = [exe, "--profile", "headless", "--patch", patch,
                "--permission-mode", "read-only", "--approval-policy", "never", "-"]
        try:
            r = subprocess.run(args, input=prompt, text=True, capture_output=True,
                               encoding="utf-8", errors="replace", env=environment(), cwd=cwd,
                               timeout=320, shell=False)
        except (OSError, subprocess.TimeoutExpired):
            raise Unavailable("DSH 无法启动或超时。") from None
        if r.returncode or not r.stdout.strip():
            raise Unavailable(f"DSH 退出码 {r.returncode}，{failure(r.stderr)}。")
        return r.stdout.strip()


def main(args):
    if args in (["-h"], ["--help"]):
        print("python -I -X utf8 models/dsh.py [--file 提示.txt]，默认从标准输入读取 UTF-8 纯文本。")
        return
    if len(args) == 2 and args[0] == "--file":
        with Path(args[1]).open("rb") as src:
            raw = src.read(48004)
    elif not args:
        raw = sys.stdin.buffer.read(48004)
    else:
        raise Unavailable("只接受标准输入或 --file 指定的文本文件。")
    print(ask(raw.decode("utf-8-sig")))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    try:
        main(sys.argv[1:])
    except Unavailable as err:
        print(err, file=sys.stderr)
        sys.exit(1)
    except Exception:
        print("请核对 DSH 命令行和输入格式。", file=sys.stderr)
        sys.exit(1)
