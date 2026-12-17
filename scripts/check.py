#!/usr/bin/env python3
"""taming-agents 的结构校验。只依赖标准库。

用法：python -I scripts/check.py [仓库根目录]

检查项：
  1. cases/*.md 的 front-matter 必填字段齐全且不为空
  2. journal/*.md 必须有 date 和 title
  3. skills/ 和 skills-zh/ 里每个 skill 的 front-matter、目录名、索引，两边要一一对应；description 必须是标准 YAML 能读的字符串
  4. playbook/README.md 的索引覆盖所有编号文章
  5. 全仓库 Markdown 的相对链接必须能解析
  6. persona/VERSION 和人格文件的版本列表一致
  7. commands/ 里的命令和人格文件一字不差
  8. 插件清单是合法 JSON，名字一致，版本等于根目录 VERSION；图标是合规的正方形 PNG
  9. 文本文件里没有疑似密钥或内网 IP 的字符串
"""

from __future__ import annotations

import importlib.util
import json
import re
import struct
import sys
from pathlib import Path

CASE_REQUIRED = ("title", "date", "type", "models", "status", "evidence")
JOURNAL_REQUIRED = ("date", "title")
SKILL_REQUIRED = ("name", "description")
SKILL_SETS = (("skills", "README.md"), ("skills-zh", "README.md"))
PLUGIN_NAME = "taming-agents"
MANIFESTS = (
    "plugin.json",
    ".codex-plugin/plugin.json",
    ".claude-plugin/plugin.json",
)
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
FRONT_RE = re.compile(r"\A---\n(.*?)\n---\n?", re.S)
LINK_RE = re.compile(r"\[[^\]]*\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
SECRET_PATTERNS = (
    re.compile(r"\bsk-[A-Za-z0-9]{20,}"),
    re.compile(r"\bgh[pousr]_[A-Za-z0-9]{30,}"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"(?i)(api[_-]?key|secret|token|password)\s*[:=]\s*['\"][A-Za-z0-9_\-]{16,}['\"]"),
)
PRIVATE_IP_RE = re.compile(r"\b192\.168\.\d{1,3}\.\d{1,3}\b")
TEXT_SUFFIXES = {".md", ".yml", ".yaml", ".py", ".txt", ".mjs", ".ps1", ".cs", ".cmd"}


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def load_sibling(name: str):
    """按路径加载同目录的脚本。-I 模式下不能直接 import。"""
    spec = importlib.util.spec_from_file_location(name, Path(__file__).resolve().parent / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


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


def check_front_matter(path: Path, required: tuple[str, ...], errors: list[str], need_date: bool) -> None:
    data = front_matter(path)
    if not data:
        errors.append(f"{path}: 缺 front-matter")
        return
    for key in required:
        if not data.get(key):
            errors.append(f"{path}: front-matter 缺少或为空：{key}")
    if need_date and data.get("date") and not DATE_RE.match(data["date"]):
        errors.append(f"{path}: date 必须是 YYYY-MM-DD，现在是 {data['date']}")
    check_description_is_safe_yaml(path, errors)


def check_description_is_safe_yaml(path: Path, errors: list[str]) -> None:
    """description 必须能被标准 YAML 解析器读成一个字符串。

    宽容的解析器会放过 `Three verdicts: pass` 这种写法，标准的会报错，
    结果是 skill 静默消失。装了 PyYAML 就用真解析器，没装就用规则兜底。
    """
    match = FRONT_RE.match(read(path))
    if not match:
        return
    raw = None
    for line in match.group(1).splitlines():
        if line.startswith("description:"):
            raw = line.split(":", 1)[1].strip()
    if raw is None:
        return
    if ": " in raw or " #" in raw or raw.startswith(("[", "{", "*", "&", "!", "|", ">", "%", "@", "`")):
        errors.append(f"{path}: description 里有标准 YAML 读不了的东西（冒号加空格、井号或特殊开头），换个写法")
    try:
        import yaml  # type: ignore[import-not-found]
    except ImportError:
        return
    try:
        data = yaml.safe_load(match.group(1))
    except yaml.YAMLError as exc:
        errors.append(f"{path}: front-matter 不是合法 YAML：{exc}")
        return
    if not isinstance(data.get("description"), str):
        errors.append(f"{path}: description 没有被解析成字符串")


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
            if not (path.parent / target).resolve().exists():
                errors.append(f"{path}: 链接打不开：{raw}")
    return checked


def check_skills(root: Path, errors: list[str]) -> list[str]:
    names_by_set: list[list[str]] = []
    for folder, index in SKILL_SETS:
        base = root / folder
        names: list[str] = []
        for skill_dir in sorted(p for p in base.iterdir() if p.is_dir()):
            skill_file = skill_dir / "SKILL.md"
            if not skill_file.exists():
                errors.append(f"{skill_dir}: 缺 SKILL.md")
                continue
            check_front_matter(skill_file, SKILL_REQUIRED, errors, need_date=False)
            name = front_matter(skill_file).get("name")
            if name and name != skill_dir.name:
                errors.append(f"{skill_file}: name 是 {name}，和目录名 {skill_dir.name} 不一致")
            names.append(skill_dir.name)
        check_index(base / index, [f"{n}/SKILL.md" for n in names], errors)
        names_by_set.append(names)
    if names_by_set[0] != names_by_set[1]:
        errors.append(f"skills/ 和 skills-zh/ 的 skill 不一一对应：{names_by_set[0]} 对 {names_by_set[1]}")
    return names_by_set[0]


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


def check_commands(root: Path, errors: list[str]) -> None:
    """commands/ 必须是 build_commands.py 的产物，和人格文件一字不差。"""
    builder = load_sibling("build_commands")
    for name, spec in builder.COMMANDS.items():
        path = root / "commands" / name
        if not path.exists():
            errors.append(f"{path}: 缺命令文件，跑 python -I scripts/build_commands.py 生成")
        elif path.read_text(encoding="utf-8") != builder.render(spec):
            errors.append(f"{path}: 和人格文件不一致，跑 python -I scripts/build_commands.py 重新生成")
        else:
            check_description_is_safe_yaml(path, errors)


def check_manifests(root: Path, errors: list[str]) -> None:
    version_file = root / "VERSION"
    if not version_file.exists():
        errors.append("VERSION: 缺文件")
        return
    release = read(version_file).strip()

    def load(rel: str) -> dict:
        path = root / rel
        try:
            data = json.loads(read(path))
        except FileNotFoundError:
            errors.append(f"{path}: 缺文件")
            return {}
        except json.JSONDecodeError as exc:
            errors.append(f"{path}: 不是合法 JSON：{exc}")
            return {}
        return data

    for rel in MANIFESTS:
        data = load(rel)
        if data.get("name") != PLUGIN_NAME:
            errors.append(f"{root / rel}: name 必须是 {PLUGIN_NAME}")
        if data.get("version") != release:
            errors.append(f"{root / rel}: version（{data.get('version')}）必须等于 VERSION（{release}）")

    claude_market = load(".claude-plugin/marketplace.json")
    for entry in claude_market.get("plugins", []):
        if entry.get("name") != PLUGIN_NAME or entry.get("source") != "./":
            errors.append(f"{root / '.claude-plugin/marketplace.json'}: 条目必须是 name={PLUGIN_NAME}、source=./")
        if entry.get("version") != release:
            errors.append(f"{root / '.claude-plugin/marketplace.json'}: 条目 version 必须等于 VERSION（{release}）")
    if claude_market.get("metadata", {}).get("version") != release:
        errors.append(f"{root / '.claude-plugin/marketplace.json'}: metadata.version 必须等于 VERSION（{release}）")

    codex_market = load(".agents/plugins/marketplace.json")
    for entry in codex_market.get("plugins", []):
        if entry.get("name") != PLUGIN_NAME or entry.get("source", {}).get("path") != "./":
            errors.append(f"{root / '.agents/plugins/marketplace.json'}: 条目必须是 name={PLUGIN_NAME}、source.path=./")


def check_icon(root: Path, errors: list[str]) -> None:
    """插件图标：正方形 PNG，边长 512 到 2048，2 MB 以内（Claude Code 目录的要求）。"""
    path = root / ".claude-plugin" / "icon.png"
    if not path.exists():
        errors.append(f"{path}: 缺图标，跑 uvx --with pillow python scripts/make_icon.py 生成")
        return
    data = path.read_bytes()
    if data[:8] != b"\x89PNG\r\n\x1a\n" or len(data) > 2 * 1024 * 1024:
        errors.append(f"{path}: 必须是 2 MB 以内的 PNG")
        return
    width, height = struct.unpack(">II", data[16:24])
    if width != height or not 512 <= width <= 2048:
        errors.append(f"{path}: 必须是正方形，边长 512 到 2048，现在是 {width}x{height}")


def check_secrets(root: Path, errors: list[str]) -> None:
    for path in sorted(root.rglob("*")):
        if not path.is_file() or ".git" in path.parts or path.suffix not in TEXT_SUFFIXES:
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        for pattern in SECRET_PATTERNS:
            match = pattern.search(text)
            if match:
                errors.append(f"{path}: 疑似密钥，请脱敏：{match.group(0)[:12]}…")
        match = PRIVATE_IP_RE.search(text)
        if match:
            errors.append(f"{path}: 疑似内网 IP，请换成文档示例地址：{match.group(0)}")


def main(argv: list[str]) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    root = Path(argv[1]).resolve() if len(argv) > 1 else Path(__file__).resolve().parent.parent
    errors: list[str] = []

    cases = sorted(p for p in (root / "cases").glob("*.md") if p.name != "README.md" and not p.name.endswith(".en.md"))
    for path in cases:
        check_front_matter(path, CASE_REQUIRED, errors, need_date=True)
    check_index(root / "cases" / "README.md", [p.name for p in cases], errors)

    journals = sorted(p for p in (root / "journal").glob("*.md") if p.name != "README.md" and not p.name.endswith(".en.md"))
    for path in journals:
        check_front_matter(path, JOURNAL_REQUIRED, errors, need_date=True)
    check_index(root / "journal" / "README.md", [p.name for p in journals], errors)

    skills = check_skills(root, errors)

    plays = sorted(
        p.name for p in (root / "playbook").glob("*.md")
        if p.name != "README.md" and not p.name.endswith(".en.md")
    )
    check_index(root / "playbook" / "README.md", plays, errors)

    links = check_links(root, errors)
    check_persona_version(root, errors)
    check_commands(root, errors)
    check_manifests(root, errors)
    check_icon(root, errors)
    check_secrets(root, errors)

    if errors:
        print(f"发现 {len(errors)} 个问题：")
        for item in errors:
            print(f"  - {item}")
        return 1
    print(f"OK：{len(cases)} 个案例，{len(journals)} 篇日志，{len(skills)} 个 skill（中英各一份），{len(plays)} 篇打法，{links} 条内部链接。")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
