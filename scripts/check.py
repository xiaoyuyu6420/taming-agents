#!/usr/bin/env python3
"""taming-agents 的结构校验。只依赖标准库。

用法：python -I scripts/check.py [仓库根目录]

检查项：
  1. cases/*.md 的 front-matter 必填字段齐全且不为空
  2. journal/*.md 必须有 date 和 title
  3. skills/<name>/SKILL.md 必须有 name 和 description，且 name 与目录名一致
  4. 各目录的 README 索引必须覆盖该目录下的条目
  5. 全仓库 Markdown 的相对链接必须能解析
  6. persona/VERSION 和人格文件的版本列表一致
  7. 文本文件里没有疑似密钥的字符串
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

CASE_REQUIRED = ("title", "date", "type", "models", "status", "evidence")
JOURNAL_REQUIRED = ("date", "title")
SKILL_REQUIRED = ("name", "description")

DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
FRONT_RE = re.compile(r"\A---\n(.*?)\n---\n?", re.S)
LINK_RE = re.compile(r"\[[^\]]*\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
SECRET_PATTERNS = (
    re.compile(r"\bsk-[A-Za-z0-9]{20,}"),
    re.compile(r"\bgh[pousr]_[A-Za-z0-9]{30,}"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"(?i)(api[_-]?key|secret|token|password)\s*[:=]\s*['\"][A-Za-z0-9_\-]{16,}['\"]"),
)
TEXT_SUFFIXES = {".md", ".yml", ".yaml", ".py", ".txt"}


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def front_matter(path: Path) -> dict[str, str]:
    """只认最简单的 `key: value` 行。嵌套结构不进这里。"""
    match = FRONT_RE.match(read(path))
    if not match:
        return {}
    data: dict[str, str] = {}
    for line in match.group(1).splitlines():
        if line.startswith((" ", "\t", "-", "#")) or ":" not in line:
            continue
        key, value = line.split(":", 1)
        data[key.strip()] = value.strip()
    return data


def strip_fences(text: str) -> str:
    """去掉围栏代码块，里面的链接不参与检查。"""
    kept: list[str] = []
    in_fence = False
    for line in text.splitlines():
        if line.lstrip().startswith(("```", "~~~")):
            in_fence = not in_fence
            continue
        if not in_fence:
            kept.append(line)
    return "\n".join(kept)


def check_front_matter(
    path: Path, required: tuple[str, ...], errors: list[str], need_date: bool
) -> None:
    data = front_matter(path)
    if not data:
        errors.append(f"{path}: 缺 front-matter")
        return
    for key in required:
        if not data.get(key):
            errors.append(f"{path}: front-matter 缺少或为空：{key}")
    if need_date and data.get("date") and not DATE_RE.match(data["date"]):
        errors.append(f"{path}: date 必须是 YYYY-MM-DD，现在是 {data['date']}")


def check_index(index_path: Path, entries: list[str], errors: list[str]) -> None:
    if not index_path.exists():
        errors.append(f"{index_path}: 缺索引文件")
        return
    text = read(index_path)
    for entry in entries:
        if entry not in text:
            errors.append(f"{index_path}: 索引里没有列出 {entry}")


def check_links(root: Path, errors: list[str]) -> int:
    checked = 0
    for path in sorted(root.rglob("*.md")):
        if ".git" in path.parts:
            continue
        text = strip_fences(read(path))
        for raw in LINK_RE.findall(text):
            target = raw.strip()
            if target.startswith(("http://", "https://", "mailto:")):
                continue
            target = target.split("#", 1)[0].split("?", 1)[0]
            if not target:
                continue
            checked += 1
            resolved = (path.parent / target).resolve()
            if not resolved.exists():
                errors.append(f"{path}: 链接打不开：{raw}")
    return checked


def check_secrets(root: Path, errors: list[str]) -> None:
    for path in sorted(root.rglob("*")):
        if not path.is_file() or ".git" in path.parts or path.suffix not in TEXT_SUFFIXES:
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        for pattern in SECRET_PATTERNS:
            match = pattern.search(text)
            if match:
                errors.append(f"{path}: 疑似密钥，请脱敏：{match.group(0)[:12]}…")


def check_persona_version(root: Path, errors: list[str]) -> None:
    """persona/VERSION 必须和中英文人格文件里版本列表的第一条一致。"""
    version_file = root / "persona" / "VERSION"
    if not version_file.exists():
        return
    current = read(version_file).strip()
    for name in ("butler.md", "butler.en.md"):
        path = root / "persona" / name
        if not path.exists():
            continue
        first = re.search(r"^- (v[\w.\-]+)", read(path), re.M)
        if not first or first.group(1) != current:
            found = first.group(1) if first else "没有"
            errors.append(f"{path}: 版本列表第一条（{found}）和 persona/VERSION（{current}）不一致")


def main(argv: list[str]) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    root = Path(argv[1]).resolve() if len(argv) > 1 else Path(__file__).resolve().parent.parent
    errors: list[str] = []

    cases = sorted(p for p in (root / "cases").glob("*.md") if p.name != "README.md")
    for path in cases:
        if path.name.endswith(".en.md"):
            continue
        check_front_matter(path, CASE_REQUIRED, errors, need_date=True)
    check_index(root / "cases" / "README.md", [p.name for p in cases if not p.name.endswith(".en.md")], errors)

    journals = sorted(p for p in (root / "journal").glob("*.md") if p.name != "README.md")
    for path in journals:
        if path.name.endswith(".en.md"):
            continue
        check_front_matter(path, JOURNAL_REQUIRED, errors, need_date=True)
    check_index(root / "journal" / "README.md", [p.name for p in journals if not p.name.endswith(".en.md")], errors)

    skill_entries: list[str] = []
    for skill_dir in sorted(p for p in (root / "skills").iterdir() if p.is_dir()):
        skill_file = skill_dir / "SKILL.md"
        if not skill_file.exists():
            errors.append(f"{skill_dir}: 缺 SKILL.md")
            continue
        check_front_matter(skill_file, SKILL_REQUIRED, errors, need_date=False)
        name = front_matter(skill_file).get("name")
        if name and name != skill_dir.name:
            errors.append(f"{skill_file}: name 是 {name}，和目录名 {skill_dir.name} 不一致")
        skill_entries.append(f"{skill_dir.name}/SKILL.md")
    check_index(root / "skills" / "README.md", skill_entries, errors)

    plays = sorted(
        p.name for p in (root / "playbook").glob("*.md")
        if p.name != "README.md" and not p.name.endswith(".en.md")
    )
    check_index(root / "playbook" / "README.md", plays, errors)

    links = check_links(root, errors)
    check_persona_version(root, errors)
    check_secrets(root, errors)

    if errors:
        print(f"发现 {len(errors)} 个问题：")
        for item in errors:
            print(f"  - {item}")
        return 1
    print(f"OK：{len(cases)} 个案例，{len(journals)} 篇日志，{len(skill_entries)} 个 skill，{len(plays)} 篇打法，{links} 条内部链接。")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
