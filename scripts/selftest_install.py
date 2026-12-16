#!/usr/bin/env python3
"""install.py 的自测。在临时目录里走一遍安装、重复安装、切换、卸载。CI 会跑。

用法：python -I scripts/selftest_install.py
"""

from __future__ import annotations

import subprocess
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
INSTALL = REPO / "scripts" / "install.py"
MARKER = ".taming-agents"
SAMPLES = {
    "lf": b"# title\n\nline\n",
    "crlf": b"# title\r\n\r\nline\r\n",
    "bom": b"\xef\xbb\xbf# title\r\n",
    "empty": b"",
}
failed: list[str] = []


def invoke(*args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, "-I", str(INSTALL), *args], capture_output=True, text=True,
        encoding="utf-8", errors="replace",
    )


def run(*args: str) -> str:
    proc = invoke(*args)
    if proc.returncode != 0:
        sys.exit(f"install.py {' '.join(args)} 失败：\n{proc.stdout}\n{proc.stderr}")
    return proc.stdout


def check(label: str, ok: bool) -> None:
    print(("  ok    " if ok else "  FAIL  ") + label)
    if not ok:
        failed.append(label)


def test_persona() -> None:
    print("人格：安装、重复安装、切换、卸载")
    with tempfile.TemporaryDirectory() as tmp:
        for name, sample in SAMPLES.items():
            target = Path(tmp) / name / "AGENTS.md"
            target.parent.mkdir()
            target.write_bytes(sample)
            run("install", "--path", str(target))
            check(f"{name}: 装上了", target.read_bytes() != sample)
            before = target.read_bytes()
            out = run("install", "--path", str(target))
            check(f"{name}: 重复安装不改动", target.read_bytes() == before and "已是最新" in out)
            run("install", "--path", str(target), "--lang", "en", "--with-delegation")
            check(f"{name}: 切换英文并加委派", b"### Delegation" in target.read_bytes())
            before = target.read_bytes()
            run("install", "--path", str(target), "--lang", "en", "--with-delegation")
            check(f"{name}: 再跑一次不改动", target.read_bytes() == before)
            run("uninstall", "--path", str(target))
            check(f"{name}: 卸载后逐字节还原", target.read_bytes() == sample)
            out = run("uninstall", "--path", str(target))
            check(f"{name}: 没装过时卸载不报错", "没有安装过" in out)


def test_skills() -> None:
    print("skills：安装、两种语言、不碰别人的、只卸自己的")
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp) / "skills"
        run("skills", "--skills-dir", str(root), "--lang", "en")
        expected = sorted(p.name for p in (REPO / "skills").iterdir() if (p / "SKILL.md").exists())
        check("英文版全部装上，带标记", sorted(p.name for p in root.iterdir()) == expected and all((root / n / MARKER).exists() for n in expected))
        check("英文版内容和仓库一致", all((root / n / "SKILL.md").read_bytes() == (REPO / "skills" / n / "SKILL.md").read_bytes() for n in expected))
        run("skills", "--skills-dir", str(root), "--lang", "zh")
        check("切到中文版后内容和仓库一致", all((root / n / "SKILL.md").read_bytes() == (REPO / "skills-zh" / n / "SKILL.md").read_bytes() for n in expected))
        mine = root / "mine"
        mine.mkdir()
        (mine / "SKILL.md").write_text("---\nname: mine\n---\n", encoding="utf-8")
        run("skills", "--skills-dir", str(root))
        check("不动别人的同名 skill", (mine / "SKILL.md").exists() and not (mine / MARKER).exists())
        run("uninstall", "--skills", "--skills-dir", str(root))
        check("只卸自己的", sorted(p.name for p in root.iterdir()) == ["mine"])


def test_guard() -> None:
    print("保护：卸载必须指明目标")
    with tempfile.TemporaryDirectory() as tmp:
        target = Path(tmp) / "AGENTS.md"
        run("install", "--path", str(target))
        proc = invoke("uninstall")
        check("不带目标的卸载被拒绝", proc.returncode != 0 and "请指定卸载什么" in proc.stderr)
        check("拒绝后文件没动", target.read_bytes().startswith(b"<!-- taming-agents:butler:start -->"))


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    test_persona()
    test_skills()
    test_guard()
    if failed:
        print(f"\n{len(failed)} 项失败：")
        for item in failed:
            print(f"  - {item}")
        sys.exit(1)
    print("\n全部通过。")
