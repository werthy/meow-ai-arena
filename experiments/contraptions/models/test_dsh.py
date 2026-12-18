"""Synthetic headless requests. No account, command execution or network access."""
import importlib.util
import os
from pathlib import Path
import subprocess
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("local_dsh", Path(__file__).with_name("dsh.py"))
app = importlib.util.module_from_spec(spec)
spec.loader.exec_module(app)


class AccountOnly(unittest.TestCase):
    def test_only_account_and_text(self):
        def run(args, **kw):
            self.assertFalse(kw["shell"])
            self.assertNotIn("DEEPSEEK_API_KEY", kw["env"])
            self.assertNotIn("DSH_HOME", kw["env"])
            self.assertEqual(kw["input"], "参赛文本")
            self.assertNotIn("参赛文本", args)
            self.assertEqual(list(kw["cwd"].iterdir()), [])
            self.assertIn("headless", args)
            self.assertIn("read-only", args)
            self.assertIn("never", args)
            overlay = args[args.index("--patch") + 1].read_text(encoding="utf-8")
            self.assertIn("provider: deepseek-account", overlay)
            self.assertIn("model: deepseek-flash", overlay)
            for key in ["llm-deepseek", "llm-pi-ai", "tool-fs", "tool-web", "tool-pwsh", "tool-bash"]:
                self.assertIn(f"- id: {key}\n  disabled: true", overlay)
            return subprocess.CompletedProcess(args, 0, "交稿\n", "private")
        with patch.object(Path, "is_file", return_value=True), \
                patch.dict(os.environ, {"DEEPSEEK_API_KEY": "test", "DSH_HOME": "other"}), \
                patch.object(subprocess, "run", side_effect=run) as runner:
            self.assertEqual(app.ask("参赛文本"), "交稿")
            runner.assert_called_once()

    def test_utf8_file_and_help(self):
        with app.tempfile.TemporaryDirectory() as td, patch.object(app, "ask") as ask, patch("builtins.print"):
            src = Path(td) / "task.txt"
            src.write_text("本地假题", encoding="utf-8-sig")
            app.main(["--help"])
            with self.assertRaises(app.Unavailable):
                app.main(["--api-key", "fake"])
            ask.assert_not_called()
            app.main(["--file", str(src)])
            ask.assert_called_once_with("本地假题")

    def test_bad_inputs_make_no_requests(self):
        with patch.object(subprocess, "run") as runner:
            for text in [" ", "-h", "/run", "\0", "x"*12001]:
                with self.assertRaises(app.Unavailable):
                    app.ask(text)
            runner.assert_not_called()

    def test_no_retry_or_provider_logs(self):
        for msg in ["ACCOUNT_SIGN_IN_REQUIRED", "ACCOUNT_QUOTA", "unexpected"]:
            r = subprocess.CompletedProcess([], 1, "private", msg+" private")
            with patch.object(Path, "is_file", return_value=True), \
                    patch.object(subprocess, "run", return_value=r) as runner:
                with self.assertRaises(app.Unavailable) as caught:
                    app.ask("test")
                self.assertNotIn("private", str(caught.exception))
                runner.assert_called_once()


if __name__ == "__main__":
    unittest.main()
