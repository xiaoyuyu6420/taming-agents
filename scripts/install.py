#!/usr/bin/env python3
"""把管家协议和 skills 装进你的 agent。只依赖标准库。

用法：
  python -I scripts/install.py status
  python -I scripts/install.py install --target codex          # codex / zcode / claude / antigravity / auto
  python -I scripts/install.py install --path 某个目录/AGENTS.md
  python -I scripts/install.py install --target codex --lang en --with-delegation
  python -I scripts/install.py skills --target codex [--lang en]   # 把 skills/ 装进 skills 目录
  python -I scripts/install.py skills --skills-dir 某个目录
  python -I scripts/install.py uninstall --target codex [--skills]
  python -I scripts/install.py print [--short] [--lang en]

install 做的事：把 persona/ 里的「协议正文」插到目标文件最前面，两端带标记。
重复执行会原地更新；每次改动之前先留一份 .bak-时间戳 备份。
uninstall 不会猜目标：必须用 --target 或 --path 明确指定。
"""

from __future__ import annotations

import argparse
import datetime as dt
import re
import shutil
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
START = "<!-- taming-agents:butler:start -->"
END = "<!-- taming-agents:butler:end -->"
MARKER = ".taming-agents"
SOURCE_URL = "https://github.com/xiaoyuyu6420/taming-agents"

SOURCES = {
    "zh": {
        "full": "butler.md",
        "short": "butler-short.md",
        "protocol": "## 协议正文",
        "delegation": "## 委派模块",
    },
    "en": {
        "full": "butler.en.md",
        "short": "butler-short.en.md",
        "protocol": "## The protocol",
        "delegation": "## Delegation module",
    },
}
TARGETS = {
    "codex": ("~/.codex/AGENTS.md", "Codex"),
    "zcode": ("~/.zcode/AGENTS.md", "ZCode"),
    "claude": ("~/.claude/CLAUDE.md", "Claude Code"),
    "antigravity": ("~/.gemini/GEMINI.md", "Antigravity / Gemini CLI"),
}
SKILL_DIRS = {
    "codex": "~/.agents/skills",
    "zcode": "~/.agents/skills",
    "claude": "~/.claude/skills",
    "antigravity": "~/.gemini/config/skills",
}
BLOCK_RE = re.compile(re.escape(START) + r".*?" + re.escape(END) + r"(?:\r?\n)?", re.S)
VERSION_RE = re.compile(r"(?:管家协议|Butler Protocol) (v[\w.\-]+)")
BOM = b"\xef\xbb\xbf"


def read_persona(name: str) -> str:
    path = REPO / "persona" / name
    if not path.exists():
        sys.exit(f"找不到 {path}")
    return path.read_text(encoding="utf-8")


def first_fenced(lines: list[str]) -> str:
    """取出一段行里的第一个围栏代码块的内容。"""
    opened = next((i for i, line in enumerate(lines) if line.startswith("```")), None)
    if opened is None:
        sys.exit("没有找到代码块")
    closed = next((i for i in range(opened + 1, len(lines)) if lines[i].startswith("```")), None)
    if closed is None:
        sys.exit("代码块没有闭合")
    return "\n".join(lines[opened + 1 : closed]).strip("\n")


def fenced_block(text: str, heading: str) -> str:
    """取出某个标题下面的第一个围栏代码块的内容。"""
    lines = text.splitlines()
    if heading not in lines:
        sys.exit(f"persona 文件里找不到标题行：{heading}")
    return first_fenced(lines[lines.index(heading) + 1 :])


def version() -> str:
    path = REPO / "persona" / "VERSION"
    return path.read_text(encoding="utf-8").strip() if path.exists() else "v?"


def build_block(lang: str, with_delegation: bool) -> str:
    src = SOURCES[lang]
    body = fenced_block(read_persona(src["full"]), src["protocol"])
    if with_delegation:
        body += "\n\n" + fenced_block(read_persona(src["full"]), src["delegation"])
    name = "管家协议" if lang == "zh" else "Butler Protocol"
    how = "更新" if lang == "zh" else "update"
    return "\n".join([
        START,
        f"<!-- {name} {version()} · {SOURCE_URL} · {how}: python -I scripts/install.py install -->",
        "",
        body,
        END,
    ])


def load(path: Path) -> tuple[str, bytes, bool, bool]:
    """返回（文本, 原始字节, 是否带 BOM, 是否用 CRLF）。文件不存在时原始字节为空。"""
    if not path.exists():
        return "", b"", False, False
    data = path.read_bytes()
    has_bom = data.startswith(BOM)
    body = data[len(BOM):] if has_bom else data
    return body.decode("utf-8"), data, has_bom, b"\r\n" in data


def render(text: str, crlf: bool, has_bom: bool) -> bytes:
    """按目标文件原来的换行符和 BOM 写回字节。"""
    if crlf:
        text = text.replace("\r\n", "\n").replace("\n", "\r\n")
    return (BOM if has_bom else b"") + text.encode("utf-8")


def save(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)


def backup(path: Path) -> Path:
    stamp = dt.datetime.now().strftime("%Y%m%d-%H%M%S")
    dest = path.with_name(f"{path.name}.bak-{stamp}")
    serial = 1
    while dest.exists():
        serial += 1
        dest = path.with_name(f"{path.name}.bak-{stamp}-{serial}")
    dest.write_bytes(path.read_bytes())
    return dest


def markers_ok(text: str) -> bool:
    has_start, has_end = START in text, END in text
    if has_start != has_end:
        sys.exit("标记不完整（只有 start 或只有 end），请手动检查目标文件里的 taming-agents 标记。")
    return has_start and text.index(END) > text.index(START)


def install_one(path: Path, lang: str, with_delegation: bool) -> str:
    text, raw, has_bom, crlf = load(path)
    block = build_block(lang, with_delegation)
    if markers_ok(text):
        new_text, count = BLOCK_RE.subn(lambda _m: block + "\n", text, count=1)
        if count != 1:
            sys.exit(f"{path}: 标记区域没有正确匹配，请手动检查。")
        action = "update"
    else:
        new_text = block + "\n" if not text.strip() else block + "\n\n" + text
        action = "install"
    data = render(new_text, crlf, has_bom)
    if raw and data == raw:
        return "unchanged"
    if raw:
        print(f"  备份：{backup(path)}")
    save(path, data)
    print(f"  写入：{path}  （{len(raw)} → {len(data)} 字节）")
    return action


def uninstall_one(path: Path) -> str:
    if not path.exists():
        return "missing"
    text, _raw, has_bom, crlf = load(path)
    if not markers_ok(text):
        return "not-installed"
    print(f"  备份：{backup(path)}")
    new_text = re.sub(r"^(?:\r?\n)+", "", BLOCK_RE.sub("", text, count=1))
    save(path, render(new_text, crlf, has_bom))
    print(f"  写入：{path}")
    return "uninstalled"


SKILL_SOURCE = {"zh": "skills-zh", "en": "skills"}


def repo_skills(lang: str = "zh") -> list[Path]:
    return sorted(p for p in (REPO / SKILL_SOURCE[lang]).iterdir() if (p / "SKILL.md").exists())


def skills_root(args: argparse.Namespace) -> Path:
    if args.skills_dir:
        return Path(args.skills_dir).expanduser()
    if args.target in SKILL_DIRS:
        return Path(SKILL_DIRS[args.target]).expanduser()
    sys.exit("--target 需要是 codex / zcode / claude / antigravity，或者用 --skills-dir 指定 skills 目录。")


def target_paths(args: argparse.Namespace) -> list[tuple[Path, str]]:
    if args.path:
        return [(Path(args.path).expanduser(), "custom")]
    if not args.target:
        sys.exit("请用 --target 或 --path 指定目标。")
    if args.target == "auto":
        found = [(Path(p).expanduser(), n) for p, n in TARGETS.values() if Path(p).expanduser().parent.exists()]
        if not found:
            sys.exit("没有找到任何已安装的 agent 配置目录。用 --path 指定文件，或用 --target 明确指定。")
        return found
    if args.target == "custom":
        sys.exit("--target custom 需要同时给 --path。")
    if args.target in TARGETS:
        return [(Path(TARGETS[args.target][0]).expanduser(), TARGETS[args.target][1])]
    sys.exit(f"不认识的目标：{args.target}")


def cmd_install(args: argparse.Namespace) -> int:
    for path, name in target_paths(args):
        print(f"[{name}]")
        result = install_one(path, args.lang, args.with_delegation)
        labels = {"install": "  已安装", "update": "  已更新", "unchanged": "  已是最新，没有改动"}
        print(labels[result] + f"（{version()}，{'英文' if args.lang == 'en' else '中文'}）")
    return 0


def cmd_skills(args: argparse.Namespace) -> int:
    root = skills_root(args)
    stamp = f"{SOURCE_URL} {version()}\n"
    for skill in repo_skills(args.lang):
        dest = root / skill.name
        if dest.exists() and not (dest / MARKER).exists():
            print(f"  跳过 {dest}：已有同名的别的 skill")
            continue
        if dest.exists():
            shutil.rmtree(dest)
        shutil.copytree(skill, dest, ignore=shutil.ignore_patterns("__pycache__"))
        (dest / MARKER).write_text(stamp, encoding="utf-8")
        print(f"  装好 {dest}")
    return 0


def remove_skills(args: argparse.Namespace) -> None:
    root = skills_root(args)
    for dest in sorted(root.iterdir()) if root.exists() else []:
        if dest.is_dir() and (dest / MARKER).exists():
            shutil.rmtree(dest)
            print(f"  移除 {dest}")


def cmd_uninstall(args: argparse.Namespace) -> int:
    if not (args.path or args.target or args.skills):
        sys.exit("请指定卸载什么：--target、--path，或加 --skills 卸载 skills。")
    if args.path or (args.target and args.target != "custom"):
        for path, name in target_paths(args):
            print(f"[{name}]")
            result = uninstall_one(path)
            print({"uninstalled": "  已卸载", "not-installed": "  没有安装过", "missing": "  文件不存在"}[result])
    if args.skills:
        print("[skills]")
        remove_skills(args)
    return 0


def cmd_status(_args: argparse.Namespace) -> int:
    latest = version()
    for key, (raw, name) in TARGETS.items():
        path = Path(raw).expanduser()
        if not path.exists():
            state = "文件不存在"
        else:
            text, _raw, _bom, _crlf = load(path)
            found = VERSION_RE.search(text)
            state = f"已装 {found.group(1)}" if found and markers_ok(text) else "未安装"
        print(f"[{key:<6}] {name:<12} {state:<12} {path}")
    seen: set[Path] = set()
    for raw in SKILL_DIRS.values():
        root = Path(raw).expanduser()
        if root in seen:
            continue
        seen.add(root)
        mine = sorted(p.name for p in root.iterdir() if (p / MARKER).exists()) if root.exists() else []
        detail = f"  {', '.join(mine)}" if mine else ""
        print(f"[skills] 已装 {len(mine)} 个  {root}{detail}")
    print(f"仓库里最新：{latest}，skills {len(repo_skills())} 个。安装或更新：python -I scripts/install.py install --target <名字>")
    return 0


def cmd_print(args: argparse.Namespace) -> int:
    src = SOURCES[args.lang]
    if args.short:
        print(first_fenced(read_persona(src["short"]).splitlines()))
    else:
        print(fenced_block(read_persona(src["full"]), src["protocol"]))
    return 0


def main(argv: list[str]) -> int:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")

    parser = argparse.ArgumentParser(description="把管家协议和 skills 装进你的 agent。")
    sub = parser.add_subparsers(dest="command", required=True)

    p_install = sub.add_parser("install", help="安装或更新人格")
    p_install.add_argument("--target", default="auto", help="codex / zcode / claude / auto（所有已存在的）")
    p_install.add_argument("--path", help="自定义目标文件的路径")
    p_install.add_argument("--lang", choices=sorted(SOURCES), default="zh", help="zh 或 en")
    p_install.add_argument("--with-delegation", action="store_true", help="同时装上委派模块")
    p_install.set_defaults(func=cmd_install)

    p_skills = sub.add_parser("skills", help="安装或更新 skills")
    p_skills.add_argument("--target", default=None, help="codex / zcode / claude")
    p_skills.add_argument("--skills-dir", help="自定义 skills 目录")
    p_skills.add_argument("--lang", choices=sorted(SOURCES), default="zh", help="zh 取 skills-zh/，en 取 skills/")
    p_skills.set_defaults(func=cmd_skills)

    p_uninstall = sub.add_parser("uninstall", help="卸载。必须明确指定目标")
    p_uninstall.add_argument("--target", default=None, help="codex / zcode / claude")
    p_uninstall.add_argument("--path", help="自定义目标文件的路径")
    p_uninstall.add_argument("--skills", action="store_true", help="连同本仓库装的 skills 一起卸载")
    p_uninstall.add_argument("--skills-dir", help="自定义 skills 目录")
    p_uninstall.set_defaults(func=cmd_uninstall)

    p_print = sub.add_parser("print", help="打印协议正文，方便手动粘贴")
    p_print.add_argument("--short", action="store_true", help="打印精简版")
    p_print.add_argument("--lang", choices=sorted(SOURCES), default="zh")
    p_print.set_defaults(func=cmd_print)

    p_status = sub.add_parser("status", help="查看各目标的安装情况")
    p_status.set_defaults(func=cmd_status)

    args = parser.parse_args(argv[1:])
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main(sys.argv))
