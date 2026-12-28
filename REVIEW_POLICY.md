# 市场审核与发布规范 / Review policy

**Single-maintainer mode.** LanQin996 reviews the exact version, source commit and release artifacts. Passing checks or merging never signs a catalog. Only the repository owner can request a fresh manual release of the reviewed main tip. Revocation targets content IDs, not names.

## 谁来处理

| 角色 | 负责事项 |
| --- | --- |
| 投稿人 | 提交可重建源码和验证材料，回应问题；提交或勾选清单不等于审核通过。 |
| 市场维护者（LanQin996） | 受理 Issue 或 PR，逐版核对源码、公钥、产物、权限与自动检查，在 Review 或 PR 评论中记录决定和对应提交。 |
| 签发人（同一维护者） | 合并后复核 main 的完整提交，手动发起预检；确认无误后再次手动触发正式签发。不需要第二个 GitHub 账号。 |
| 应急处置 | 维护者可手动发起撤销、核验发布结果并回填记录。操作见[应急流程](SECURITY.md)。 |
| 邮箱站点超级管理员 | 决定本站要信任的市场公钥、安装和开放范围；不能代表市场批准收录。 |

审核流程：**待受理 → 待补材料或进入 PR → 维护者人工审核 → 要求修改 / 拒绝 / 批准 → 合并待发布 → 签发 → 发布后核验**。这是人工操作规范，不表示已部署同名标签、机器人或分支规则。检查成功、点赞、Issue 关闭和 PR 合并均不能代替人工批准或正式发布。

## 审核一份投稿

1. **先看变更，不运行代码。** 社区投稿只应新增 `community/<themeId>/<version>/manifest.json`。核对归属、作者连续性、公钥独立来源、许可证与素材授权、更新差异、标签解析到的完整提交。拒绝同名冒用、覆盖旧版、重复内容、已撤销内容及无依据的换钥。不得以附件自带公钥证明作者身份。
2. **锁定附件。** 以 `repo`、`tag` 和数字 `assetId` 核对同一 Release 中的 ZIP。比对原始 ZIP 摘要、发布者公钥、签名、内容 ID 和包内声明。核对三语名称、支持面和 SDK，拒绝不兼容、未知字段或来源不一致的记录。不要从任意下载 URL 或浮动分支取代固定附件。
3. **人工阅读源码和构建链。** 审查依赖锁、构建脚本、外部请求、动态代码、遥测、DOM 与 CSS 隔离、权限和邮件/附件数据处理。确认没有削弱邮件沙箱、越权读取或未披露的数据传输。检查依赖安全公告并记录处置。原生 React 主题不是安全沙箱。
4. **隔离复建与测试。** 使用一次性环境、合成邮件、无生产网络或签名密钥的低权限账号。禁止把投稿代码带到有写权限或发布密钥的任务中。按记录的源码提交、锁文件和工具链重建，逐字节比对 `theme.mjs` 和 `theme.json`，再用发布者公钥核验原附件签名；无需作者私钥。无法解释的差异阻止上架。按[投稿测试清单](CONTRIBUTING.md)独立验证浏览器、权限、安装与回退，明确哪些测试使用模拟 API。
5. **留下可审计结论。** 记录 PR 提交、`sourceCommit`、`id`、`assetId`、`sha256`、公钥核验方式、环境、测试证据、审核人及结论。维护者明确批准且校验通过后才可合并。自己提交的维护 PR 以评论记录审核范围和结论，不要求 GitHub 自批。提交、附件、密钥、标签指向或内容发生变化，原批准失效，重新请求审核。无法核验、存在安全疑点或作者未解决要求时暂停或拒绝，不公开敏感细节。

## 索引契约

市场仓 `LanQin996/LanQin-Email-Themes` **最新正式 GitHub Release** 的附件固定为 `index.json` 与 `index.sig`，不是默认分支文件、草稿、预发布版或作者仓库的最新包。

- `index.json` 为严格 UTF-8 JSON，最多 **1 MiB**，`items` 最多 **256 项**。顶层只有 `format`、`sequence`、`items`、`revoked` 四个必填字段。禁止重复键、未知字段、注释和尾逗号。
- `format` 固定 `"lanqin-market"`。`sequence` 为正整数，严格递增且不超过 `9007199254740991`。可用 Unix 秒，同秒发布仍须递增。相同序号不能指代不同字节；拒绝降序，修正也发更大序号。
- `items` 为条目数组，允许同一主题不同版本并存。`revoked` 是明确撤销的内容 ID 字符串数组，即使为空也要提供，最多 256 个。仓库永久保留原清单，撤销 ID 必须对应已知记录，发布时从 `items` 排除。保留历史撤销，拒绝重复 ID、重复主题版本或将撤销项重新列为可用。超过容量应停止签发并处理，不静默截断。
- 市场 Ed25519 私钥签署 `index.json` **原始 UTF-8 字节**，不是摘要、格式化对象或 Base64 后的 JSON。`index.sig` 为签名的 Base64 文本，允许换行。验签前不要改动索引的空格、换行或编码。信任根 `LANQIN_THEME_CATALOG_PUBLIC_KEY` 是独立配置的 Base64 编码 SPKI DER 公钥，绝不从索引或作者附件自动导入。

### 单个条目

每份 `community/<themeId>/<version>/manifest.json` 或 `official/<themeId>/<version>/manifest.json` 与一个索引条目使用相同结构。**以下字段全部必填，不得增加其他字段。**

| 字段 | 含义与要求 |
| --- | --- |
| `id` | 内容 ID，`zip-` 后接 40 位小写十六进制。 |
| `themeId` | 主题代码中的 ID，如 `desk`，与目录相同。 |
| `name` | 仅含 `zh-CN`、`zh-TW`、`en` 三个非空名称的对象。 |
| `version` | 三段稳定版本号字符串，如 `1.0.0`，与目录相同，不含前导零、预发布或构建后缀。 |
| `surfaces` | 非空数组，元素只允许 `front`、`admin`，不重复。 |
| `author` | 可核验的作者或组织名称。 |
| `repo` | GitHub `owner/repo`，不是 URL。 |
| `tag` | 社区 Release 标签必须为 `v<version>`，如 `v1.0.0`。 |
| `assetId` | 社区 ZIP 附件的正整数 ID，以 JSON 数字表示；官方例外见下。 |
| `sha256` | 原始 ZIP 字节的 SHA-256，64 位小写十六进制。 |
| `publicKey` | 主题发布者的 Ed25519 公钥，Base64 编码的 SPKI DER，不是市场公钥。 |
| `license` | 与源码授权一致的许可证标识，如 `MIT`。 |
| `minSdk` | 最低兼容 SDK 版本字符串，当前仅接受 `1.0.0`。 |
| `sourceCommit` | 源码完整提交 SHA，40 位小写十六进制。 |
| `changelog` | 本次发布的变更说明字符串，不放脚本或渲染代码。 |
| `source` | 只允许 `community` 或 `official`。 |

**官方例外仅限**主程序已固定的 `folio` `1.0.0`（`front`、`admin`）和 `grove` `1.0.0`（仅 `front`）。必须与固定包逐项核对，`repo` 为 `LanQin996/LanQin-Email`、`assetId` 为数字 `0`、`tag` 为 `v1.6.0`。实际离线包由主程序提供，不能按 ID 0 下载。社区不得占用上述两个 ID 或内置的 `classic`、`workbench`、`minimal`、`ink`，也不得以同名包冒充官方。

同一主题跨版本必须保持 `repo`、`author` 和 `publicKey` 不变。不同 GitHub 所有者不可复用同一作者身份或发布者公钥。名称与主题 ID 经规范化后不得冒用保留名称或其他主题。社区不得使用官方作者身份、主仓或市场仓作为投稿来源。不同记录不能复用 ZIP 摘要或正数附件 ID。

### ZIP 与索引是两层签名

安装包沿用[主程序校验格式](https://github.com/LanQin996/LanQin-Email/blob/main/apps/api/internal/app/react_themes.go)，不是另一个索引。ZIP 最多 1 MiB，根目录恰好包含 `theme.json`（`lanqin-react`，最多 4096 字节）、`theme.mjs`（最多 2 MiB）和 `theme.sig`（64 字节原始签名），不得有其他条目、重复路径、加密文件或非普通文件。

```text
message = UTF8("lanqin-react-theme\n" + lowerHex(SHA256(theme.mjs)) + "\n") || raw(theme.json)
id      = "zip-" + lowerHex(SHA256(message || raw(theme.sig))[0:20])
sha256  = lowerHex(SHA256(raw(ZIP)))
```

`||` 表示字节拼接，`[0:20]` 表示前 20 个字节。用条目中的发布者公钥验证 `theme.sig` 对 `message` 的 Ed25519 签名。这里的原始二进制签名不同于市场 `index.sig` 的 Base64 文本。内容 ID 不替代整个 ZIP 的摘要，重打包也必须重新核验。

## 签发和上架验收

### 仓库配置与复核命令

- 维护者使用 Node.js 24。执行 `node --test`、`node scripts/market.mjs validate` 校验当前目录及在架附件。仅检查本地官方归档时，可额外传入 `--host ../LanQin-Email`（主仓需含固定提交）。本地构建用 `node scripts/market.mjs build`；测试产物不可作为正式索引。
- 保护 `main`：要求通过 PR 和 `validate` 状态检查，禁止强推和删除。单人模式无需第二名审核人。限制 `market-signing` 环境 **仅允许 main 分支**，不要允许所有分支或标签，不启用需要他人审批的规则。只有所审核的默认分支工作流可以接触签名密钥。
- 首次发布前，使用审查过的干净工作区，在本地运行 `node scripts/market-key.mjs <仓库外的私有目录>/market.pem`。该目录必须已存在且仅本人可读（Windows 请先核对文件夹 ACL），不要放在共享目录、同步盘或其他仓库中。命令只显示公钥，不覆盖已有私钥。私钥为未加密的 Ed25519 PKCS#8 PEM，请离线加密备份。已有市场密钥时不要重复生成。
- 将公钥等号右侧的完整值（保留末尾的 `=`）设为仓库 Actions 变量 `LANQIN_THEME_CATALOG_PUBLIC_KEY`，通过独立渠道向站点管理员提供相同公钥。将 PEM 全文只配置到 `market-signing` 的 Environment Secret `LANQIN_THEME_CATALOG_PRIVATE_KEY`，不可使用仓库级 Secret。不要把私钥发到聊天、Issue、PR、日志或工作流输入，不得与测试或主题作者共用。
- [手动运行发布流程](https://github.com/LanQin996/LanQin-Email-Themes/actions/workflows/publish-index.yml)：选择 `main`，在 `reviewed_commit` 填入已审核的完整 40 位 SHA。没有历史发布或市场标签时才勾选 `bootstrap`。**默认不勾选 `publish`**：只执行测试与预检，首次预检不需要密钥，不签名、不创建标签或 Release。
- 审核摘要和附件后，确认 main 未变，重新发起一次手动运行，填写相同 SHA 和首次发布选项，勾选 `publish` 才会签发并公开 `market-<sequence>`。每次运行的序号会重新计算，摘要按当次构建为准。正式发布不能通过 Re-run 触发；失败后先核查已存在的标签与发布，不要覆盖已发布的资源。

1. 从已审核合并的提交准备索引，与上一份可信发布比较新增、保留、撤销及序号。核实没有夹带未经批准或失效的版本。签发前再次核对远端附件和授权记录。
2. 在隔离的可信发布环境生成最终字节并签名。只对数据签名，不执行投稿脚本。发布前用独立信任根复验签名、大小、结构和撤销集合。验证错误公钥、变更字节、回滚序号和已撤销 ID 均会被拒绝。
3. 将这一对附件发布为市场仓最新正式 Release。重新下载同一发行版的两个附件，核验签名、序号、内容与目标条目。使用配置独立市场公钥的隔离实例验证社区包下载、摘要和签名、安装、手动启用及回退，检查官方包离线可用。
4. 将 Release 链接、序号、内容 ID 和验证结果回填 PR / Issue，再通知作者。未通过验收不得宣告上架。发现误发或安全问题，按 [SECURITY.md](SECURITY.md) 处理；不要替换同序号文件、回退索引或仅删除 Release。
