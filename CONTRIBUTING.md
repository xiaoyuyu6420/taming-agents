# 参与贡献

## 三条规矩

1. **真实。** 案例必须来自你自己的项目。没计量的地方写“未计量”。
2. **有据。** 引用外部事实附来源链接，标清是一手还是转述。
3. **脱敏。** 不放密钥、私有仓库名、客户信息和别人的隐私。

## 投案例

1. 复制 [templates/case.md](templates/case.md) 到 `cases/`，文件名 `NNN-英文短名.md`，编号接着上一个。
2. 在 [cases/README.md](cases/README.md) 的目录里加一行。
3. 本地跑一下 `python -I scripts/check.py`。
4. 提 PR。

“调教前”没有数字？写现象也行，在 front-matter 的 `evidence` 里标“定性”。

## 投 skill

- 英文放 `skills/<name>/SKILL.md`，中文放 `skills-zh/<name>/SKILL.md`，两边目录名相同。
- 入口是 `SKILL.md`，front-matter 必须有 `name` 和 `description`。
- `description` 一句话写清什么时候触发。
- 正文写“怎么做”，别写成人格。
- 在两边的 README 里各加一行。

## 提议打法

打法的门槛比案例高：主张要经过至少一次实战，或者有一手来源支持。先开 [Issue](https://github.com/xiaoyuyu6420/taming-agents/issues/new?template=help.yml) 聊，聊清楚了再写。

## 翻译

欢迎把打法、案例翻成英文。放在同目录，文件名加 `.en`，比如 `01-brain-and-hands.en.md`。

## 行为准则

对事不对人。分享失败和分享成功一样受欢迎。
