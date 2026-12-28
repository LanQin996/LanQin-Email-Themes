# 投稿指南 / Contributing

**One release, one manifest, one human review.** Publish your signed ZIP and public key in your own GitHub Release. Export the manifest after upload. Use the bilingual Issue forms below or add just `community/<themeId>/<version>/manifest.json` in a PR. Include reproducible build instructions and test evidence. Never submit private keys, credentials or real mail. A market maintainer must request review; checks never grant approval. See [review policy](REVIEW_POLICY.md) and [security reporting](SECURITY.md).

## 选一种投稿方式

| 场景 | 如何提交 |
| --- | --- |
| 首次收录 | [新主题 Issue](https://github.com/LanQin996/LanQin-Email-Themes/issues/new?template=submit-theme.yml)，给出完整清单和测试记录。无需先 Fork。 |
| 已收录主题更新 | [版本更新 Issue](https://github.com/LanQin996/LanQin-Email-Themes/issues/new?template=update-theme.yml)，附上旧版本、差异及新版本完整清单。 |
| 熟悉 Git 的作者 | 从市场仓默认分支创建分支，按下方目录新增一份清单，提交 [PR](https://github.com/LanQin996/LanQin-Email-Themes/compare) 并填写模板。已有 Issue 则关联，不必重复投稿。 |
| 普通故障、下架申请 | [报告问题](https://github.com/LanQin996/LanQin-Email-Themes/issues/new?template=report-theme.yml)。涉及安全、隐私或密钥的内容仅按 [SECURITY.md](SECURITY.md) 私下提交。 |

市场维护者受理 Issue 后，请作者补齐材料或代为创建并关联收录 PR。**Issue 不会自动转换为可信条目。** 无论哪条路线，都由市场仓管理员或其委派的维护者在 PR 中请求独立人工审核，站点管理员、机器人和投稿人不能自行批准上架。

## 1. 准备可复现的发布版本

- 使用 [React Theme SDK](https://github.com/LanQin996/LanQin-Email/blob/main/docs/themes.md)（当前 `1.0.0`）。使用唯一的 `themeId`，最长 48 字符，匹配 `^[a-z][a-z0-9]*(-[a-z0-9]+)*$`。社区不得使用 `classic`、`workbench`、`minimal`、`ink`、`folio`、`grove`。
- 公开对应源码、锁文件、许可证、依赖与素材授权、可复现构建步骤及工具版本。说明网络请求、外部资源、存储和第三方代码；没有也请明确写「无」。不要把邮件、附件或身份数据发送给外部服务。
- 用合成数据完成下方测试。在自己的 GitHub 仓库为完整提交创建发布标签，发布正式 Release。版本必须是三段稳定版本号，如 `1.0.0`，社区 `tag` 必须为 `v<version>`，如 `v1.0.0`。记录标签所指的完整提交 SHA，不是分支、短 SHA 或附注标签对象。
- 上传由主题开发包生成的已签名 ZIP 和发布者公钥 `.pub`，提供独立可核对的公钥来源。附件名仅用英文字母、数字、点、短横线和下划线，建议同名配对，如 `desk-1.0.0.zip` 和 `desk-1.0.0.pub`。保管好签名私钥，**不要上传私钥或带有私钥的工程目录**。不要把开发脚手架 ZIP 或 GitHub 自动生成的源码归档当作安装包。
- 在附件就位后导出市场 `manifest.json`。核对 `assetId` 是 ZIP 的数字附件 ID，不是 Release ID 或公钥附件 ID；`sha256` 来自下载到的完整 ZIP 原始字节。`id` 是主程序计算的内容 ID，不是这个摘要的截断值。详见[字段与签名约定](REVIEW_POLICY.md)。

## 2. 提交清单与证据

以主题 `desk` 为例，两个版本分别位于：

```text
community/desk/1.0.0/manifest.json
community/desk/1.1.0/manifest.json
```

每份文件是索引中的**单个条目对象**，不是整个索引，也不是 ZIP 内的 `theme.json`。路径与 `themeId`、`version` 逐字相同，`source` 必须为 `community`。只提交一个版本；不要附加截图字段、评论或测试字段。截图和证据放在 Issue / PR 正文，勿提交 ZIP、公钥文件、索引、签名、工作流或脚本。`official/` 由官方维护者管理。

请提供源码及提交链接、Release 与两份附件链接、独立公钥核验方式、构建步骤、测试结果、桌面和移动端截图。Issue 请将完整 JSON 放入表单的清单栏；PR 直接提交文件。证据只用合成数据，删去不必要的账号信息和带凭据的 URL。

### 最低测试清单

记录宿主版本、SDK 版本、浏览器、视口、测试步骤和实际结果。区分模拟 API、真实测试实例和未测项目。未支持的界面标注不适用及原因。

- 安装前在隔离环境比对源码和产物，检查签名、包内文件与摘要；使用最终发布附件验证安装、预览、启用、恢复默认和卸载。
- 验证浅色/深色、简中/繁中/英文、桌面/手机、键盘操作、焦点、长标题、空状态、加载失败及重试。
- `front`：验证登录和注册、收件箱、读写信、附件、外部与只读共享邮箱；切换主题后从邮箱点击进入 `/profile`，切换设置标签，刷新及切换账号。确认普通用户不能获得额外权限。
- `admin`：验证后台导航、设置页和无权限状态；确认仅后台主题不出现在个人选择列表。前后台混合主题分别验证。
- 更新时测试新旧版本共存、手动切换与回退。验证撤销开放、停用后的安全回退，不用真实邮箱或生产密钥做测试。

## 3. 跟进审核和更新

维护者会在 PR 记录待补材料、复现结果、要求修改或批准意见。审核通过并合并后，仍须由授权发布者签署和发布，再从最新正式 Release 验证条目。以发布后核验结果为准，不以 PR 状态为准。

新版本新增目录，不覆盖已收录版本，不移动旧标签或替换原附件。同一主题的作者、仓库及签名公钥必须保持一致，普通更新不接受换钥或转让。如需变更，先联系维护者并提供独立的交接证明；可疑密钥变动立即转私密处理。需要撤销旧版时明确列出每个受影响内容 ID，保留原始清单；**新版上架、移除附件和删除清单都不能替代撤销**。
