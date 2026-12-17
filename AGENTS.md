# AGENTS.md

给维护这个仓库的 agent。动手之前先读完。

## 这是什么

一本公开的、生长中的手册，主题是怎么调教 agent。读者是重度用 agent 的开发者。它同时是仓库主人的学习记录：每调教一次，留一条带证据的经验。

写法只围绕角色：强模型、便宜模型。不围绕具体产品。原因见 [打法 00](playbook/00-roles-not-models.md)。

## 铁律

1. **不编案例。** 案例必须来自真实项目。没有数字就写“未计量”，不补。
2. **引用要给来源。** 外部事实附链接；二手转述标“据转述”；自己的经验标“实战”。
3. **脱敏。** 不出现密钥、私有仓库名、客户信息、可识别的第三方隐私。
4. **对外发布先过目。** 发帖、回帖、往别的仓库提 PR，一律先给仓库主人看，不自动发。
5. **第一人称是代笔。** 日志和 README 里的“我”是仓库主人。写完提醒对方过目。

## 怎么加内容

| 加什么 | 怎么做 |
|---|---|
| 案例 | 复制 `templates/case.md` 到 `cases/NNN-slug.md`，在 `cases/README.md` 加一行 |
| 日志 | 复制 `templates/journal.md` 到 `journal/YYYY-MM-DD.md`，在 `journal/README.md` 加一行 |
| 打法 | `playbook/NN-slug.md`，在 `playbook/README.md` 加一行 |
| skill | 英文放 `skills/<name>/SKILL.md`，中文放 `skills-zh/<name>/SKILL.md`，目录名相同；front-matter 必须有 `name` 和 `description`；两边的 README 各加一行 |
| 人格版本 | 改了 `persona/butler.md` 或 `butler.en.md` 的协议正文，就在两个文件的版本列表各加一条，并更新 `persona/VERSION`，再跑 `python -I scripts/build_commands.py` 重新生成 `/butler` 命令 |
| 发版 | 根目录 `VERSION` 是插件版本的唯一来源，五份插件清单的版本由 CI 检查必须和它一致 |
| 可选扩展 | `extras/<name>/`，不进默认安装；在主 README 的“可选扩展”表里加一行 |
| 隐私 | 不写真实内网 IP（用 192.0.2.x 这类文档示例地址）、用户名路径、邮箱；CI 会拦 192.168.x.x |

每次改完跑校验：

    python -I scripts/check.py
    python -I scripts/selftest_install.py

CI 跑的是同样两条。

## 每周流程

1. **收集。** 问仓库主人：这周有没有“改了点什么，agent 就变好了”的事。
2. **写。** 有数字的写案例，没有的写日志。打法要等主张经过至少一次实战。
3. **校验。** 跑 `scripts/check.py`。
4. **交。** 提 PR，请仓库主人过目。
5. **发。** 合并之后，起草对外帖子给仓库主人看。对方点头才发。

## 语气

说人话，先结论后细节。中文为主，术语保留英文。每篇先看“边界”一节写了没有：没写边界的文章不发。
