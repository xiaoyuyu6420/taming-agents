#!/usr/bin/env python3
"""从 persona/ 生成 commands/ 里的斜杠命令。

命令里的协议正文直接取自人格文件，一字不差。改了人格就重跑一次，
CI 会检查两边是否一致。

用法：python -I scripts/build_commands.py
"""

from __future__ import annotations

import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent

COMMANDS = {
    "butler.md": {
        "persona": "butler.en.md",
        "heading": "## The protocol",
        "description": "Turn on the Butler Protocol for the rest of this session",
        "hint": "[what you want to work on]",
        "lead": (
            "For the rest of this session, follow the protocol below. "
            "If I described a task after this line, start on it now. If not, answer with one line and wait.\n\n"
            "Task: $ARGUMENTS"
        ),
    },
    "butler-zh.md": {
        "persona": "butler.md",
        "heading": "## 协议正文",
        "description": "在当前会话里启用管家协议",
        "hint": "[你想做的事]",
        "lead": (
            "从现在起到这个会话结束，按下面的协议做事。如果我在下面写了任务，现在就开始；没写就回一句，等我。\n\n"
            "任务：$ARGUMENTS"
        ),
    },
}


def fenced_block(text: str, heading: str) -> str:
    lines = text.splitlines()
    if heading not in lines:
        sys.exit(f"persona 文件里找不到标题行：{heading}")
    rest = lines[lines.index(heading) + 1 :]
    opened = next(i for i, line in enumerate(rest) if line.startswith("```"))
    closed = next(i for i in range(opened + 1, len(rest)) if rest[i].startswith("```"))
    return "\n".join(rest[opened + 1 : closed]).strip("\n")


def render(spec: dict) -> str:
    persona = REPO / "persona"
    protocol = fenced_block((persona / spec["persona"]).read_text(encoding="utf-8"), spec["heading"])
    return "\n".join([
        "---",
        f"description: {spec['description']}",
        f"argument-hint: {spec['hint']}",
        "---",
        spec["lead"],
        "",
        protocol,
        "",
    ])


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    for name, spec in COMMANDS.items():
        path = REPO / "commands" / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(render(spec), encoding="utf-8", newline="\n")
        print(f"  生成 commands/{name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
