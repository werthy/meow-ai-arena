"""Local tests only. All prompts, credentials and transports are synthetic."""
import importlib.util
from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
import json
import os
from pathlib import Path
import secrets
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

SCRIPT = Path(__file__).with_name("ask.py")
spec = importlib.util.spec_from_file_location("local_ask", SCRIPT)
app = importlib.util.module_from_spec(spec)
spec.loader.exec_module(app)
FAKE = secrets.token_hex(24)


def config(name="deepseek", calls=3):
    profile = app.define(name, "https://api.example.org/v1" if name != "deepseek" else None,
                         "test-model" if name != "deepseek" else None, calls, 2048)
    return {**profile, "key": FAKE}


def reply(content):
    return json.dumps({"choices": [{"message": {"content": content, "reasoning_content": "ignored"},
                                    "finish_reason": "stop"}]}).encode()


class Isolated(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.enterContext(patch.object(app, "HOME", Path(folder.name)))
        self.enterContext(patch.object(app.http.client, "HTTPSConnection", autospec=True))
        self.transport = app.http.client.HTTPSConnection
        self.conn = self.transport.return_value
        self.response = self.conn.getresponse.return_value
        self.response.status = 200
        self.response.read.return_value = reply("合格")


class Offline(Isolated):
    def test_no_key_or_budget_operation_for_unauthorized_calls(self):
        with patch.object(app, "reserve") as reserve:
            for alias, text, paid in [
                    ("deepseek", "answer", False), ("kimi", "test", True),
                    ("deepseek", "a" * 12001, True), ("agy", "/test", False)]:
                with self.assertRaises(app.Unavailable):
                    app.ask(alias, text, paid=paid)
            reserve.assert_not_called()
        self.transport.assert_not_called()
        with patch.object(app.sys.stdin, "isatty", return_value=False), patch.object(app.getpass, "getpass") as read:
            with self.assertRaises(app.Unavailable):
                app.setup(config())
            read.assert_not_called()

    def test_alias_and_url_and_model_restrictions(self):
        for name in ["../outside", "C:foo", "kimi", ".test", "agy", "é", "a/b", "a\\b", "x:bad"]:
            with self.assertRaises(app.Unavailable):
                app.location(name)
        for url in ["http://a.test", "https://a.test@b.test", "https://a.test/a?q=1",
                    "https://a.test/b#frag", "https://a.test/../bad", "https://a.test:88/ok"]:
            with self.assertRaises(app.Unavailable):
                app.endpoint("other", url)
        with self.assertRaises(app.Unavailable):
            app.endpoint("deepseek", "https://a.test")
        with self.assertRaises(app.Unavailable):
            app.valid_model("--config")
        self.assertEqual(app.endpoint("other", "https://svc.example.org/v1"),
                         ("svc.example.org", "/v1/chat/completions"))

    def test_sends_one_request_and_only_returns_content(self):
        self.assertEqual(app.completion(config(), "test"), "合格")
        self.transport.assert_called_once()
        self.assertEqual(self.transport.call_args.args[0], "api.deepseek.com")
        args = self.conn.request.call_args.args
        self.assertEqual(args[:2], ("POST", "/chat/completions"))
        self.assertNotIn(FAKE.encode(), args[2])
        self.assertEqual(args[3]["Authorization"], "Bearer " + FAKE)
        self.assertEqual(json.loads(args[2]), {"messages": [{"role": "user", "content": "test"}],
                                             "stream": False, "model": "deepseek-flash", "max_tokens": 2048})
        self.conn.close.assert_called_once()

    def test_no_redirect_or_retry_or_raw_error_body(self):
        with self.assertRaises(app.Unavailable):
            app.completion(config(), "test " + FAKE)
        self.transport.assert_not_called()
        for code in [301, 307, 401, 429, 500]:
            self.response.status = code
            self.response.read.return_value = reply(FAKE)
            with self.assertRaises(app.Unavailable) as ctx:
                app.completion(config(), "test")
            self.assertNotIn(FAKE, str(ctx.exception))
        self.assertEqual(self.conn.request.call_count, 5)
        self.response.read.assert_not_called()
        self.response.status = 200
        with self.assertRaises(app.Unavailable):
            app.completion(config(), "test")
        self.response.read.return_value = b'{"choices":[{"finish_reason":"length"}]}'
        with self.assertRaises(app.Unavailable):
            app.completion(config(), "test")

    def test_kimi_json_display_envelope(self):
        self.assertEqual(app.kimi_text('• {"name":"• {inside}"}'), '{"name":"• {inside}"}')
        for text in ['{"name":"test"}', '• hello', '• {"a":', 'leading {"a":1}']:
            self.assertEqual(app.kimi_text(text), text)

    def test_kimi_requires_managed_subscription_and_no_other_keys(self):
        with patch.object(app, "command") as call, patch.object(Path, "is_file", return_value=True):
            call.return_value = "custom type=kimi source=api\nDefault model: kimi-code/example"
            with self.assertRaises(app.Unavailable):
                app.kimi("q")
            self.assertEqual(call.call_count, 1)
            def fake(args, *_):
                if "provider" in args:
                    return "managed:kimi-code type=kimi models=1 source=oauth\nDefault model: kimi-code/test"
                self.assertEqual(args[-2:], ["-p", "text"])
                self.assertNotIn("--auto", args)
                self.assertNotIn("--yolo", args)
                self.assertIn("tools: []", args[args.index("--agent-file") + 1].read_text(encoding="utf8"))
                self.assertFalse(list(args[args.index("--skills-dir") + 1].iterdir()))
                return "yes"
            call.side_effect = fake
            self.assertEqual(app.kimi("text"), "yes")
            self.assertEqual(call.call_args.args[-1], 300)
            self.assertEqual(app.ask("kimi", "text", cli_timeout=900), "yes")
            self.assertEqual(call.call_args.args[-1], 900)
        with patch.dict(os.environ, {"MY_API_KEY": FAKE, "GEMINI_API_KEY": FAKE, "KIMI_CODE_HOME": FAKE}):
            self.assertNotIn(FAKE, app.cli_env().values())

    def test_agy_checks_catalog_uses_strict_and_disables_overages(self):
        with patch.object(app, "agy_exe", return_value="agy.exe"), patch.object(app, "command") as call:
            call.return_value = "gemini-test-low"
            with self.assertRaises(app.Unavailable):
                app.agy("query", "other")
            self.assertEqual(call.call_count, 1)
            call.side_effect = ["gemini-test-low", '{"status":"SUCCESS","response":"yes"}']
            self.assertEqual(app.agy("query", "gemini-test-low"), "yes")
            args = call.call_args.args[0]
            settings = json.loads(args[args.index("--settings") + 1])
            self.assertEqual(settings["toolPermission"], "strict")
            self.assertFalse(settings["useG1Credits"])
            self.assertFalse(settings["allowNonWorkspaceAccess"])
            self.assertEqual(settings["modelProvider"], "")
            self.assertIn("--disable-slash-commands", args)
            self.assertIn("290s", args)
            call.side_effect = ["gemini-test-low", '{"status":"SUCCESS","response":"yes"}']
            app.ask("agy", "q", model="gemini-test-low", cli_timeout=900)
            self.assertIn("890s", call.call_args.args[0])
            self.assertEqual(call.call_args.args[-1], 900)
            with self.assertRaises(app.Unavailable):
                app.ask("agy", "q", model="gemini-test-low", cli_timeout=0)

    def test_install_does_not_replace_an_existing_file(self):
        with redirect_stdout(StringIO()):
            app.install()
            app.install()
            target = app.HOME / "ask.py"
            self.assertEqual(SCRIPT.read_bytes(), target.read_bytes())
            target.write_bytes(b"personal")
            with self.assertRaises(app.Unavailable):
                app.install()
            self.assertEqual(target.read_bytes(), b"personal")

    def test_parser_rejects_paid_abbreviation_and_omits_unknown_input(self):
        for extra in ["--allow", "--key=" + FAKE]:
            with patch.object(sys, "argv", ["ask.py", "ask", "deepseek", extra]), \
                    redirect_stderr(StringIO()) as log, self.assertRaises(SystemExit):
                app.main()
            self.assertNotIn(FAKE, log.getvalue())
        self.transport.assert_not_called()


@unittest.skipUnless(os.name == "nt", "DPAPI and byte-range locks require Windows")
class Native(Isolated):
    def test_profile_scope_and_synthetic_key_round_trip(self):
        output = StringIO()
        with patch.object(app.sys.stdin, "isatty", return_value=True), \
                patch.object(app.getpass, "getpass", return_value=FAKE), \
                redirect_stdout(output), redirect_stderr(output), \
                patch.object(output, "isatty", return_value=True):
            app.setup({k: v for k, v in config().items() if k != "key"})
            print(app.status("deepseek"))
            self.assertEqual(app.ask("deepseek", "query", paid=True), "合格")
            self.assertEqual(app.load("deepseek")["left"], 2)
            self.assertNotIn(FAKE, output.getvalue())
        path = app.location("deepseek")
        sealed = path.read_bytes()
        self.assertNotIn(FAKE.encode(), sealed)
        self.assertNotIn(b"api.deepseek.com", sealed)
        app.location("other").write_bytes(sealed)
        with self.assertRaises(app.Unavailable):
            app.load("other")
        path.write_bytes(sealed[:10])
        with self.assertRaises(app.Unavailable):
            app.load("deepseek")

    def test_failures_count_once_and_no_paid_overflow(self):
        app.save(config(calls=1))
        self.response.status = 503
        with redirect_stderr(StringIO()):
            with self.assertRaises(app.Unavailable):
                app.ask("deepseek", "test", paid=True, model="other")
            self.assertEqual(app.load("deepseek")["left"], 1)
            for _ in range(2):
                with self.assertRaises(app.Unavailable):
                    app.ask("deepseek", "test", paid=True)
        self.assertEqual(app.load("deepseek")["left"], 0)
        self.conn.request.assert_called_once()

    def test_only_three_of_eight_processes_can_reserve(self):
        app.save(config())
        script = """import runpy,sys,pathlib
ns=runpy.run_path(sys.argv[1])
ns['reserve'].__globals__['HOME']=pathlib.Path(sys.argv[2])
try: ns['reserve']('deepseek')
except ns['Unavailable']: sys.exit(3)
"""
        jobs = [subprocess.Popen([sys.executable, "-I", "-B", "-c", script, SCRIPT, str(app.HOME)],
                                 stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) for _ in range(8)]
        self.assertEqual(sorted(j.wait(timeout=25) for j in jobs), [0]*3 + [3]*5)
        self.assertEqual(app.load("deepseek")["left"], 0)


if __name__ == "__main__":
    unittest.main()
