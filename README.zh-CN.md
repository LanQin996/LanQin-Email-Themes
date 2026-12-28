# LanQin Email 主题市场

[English](README.md) · [投稿指南](CONTRIBUTING.md) · [审核与发布规范](REVIEW_POLICY.md) · [安全与撤销](SECURITY.md)

这里是 [LanQin Email](https://github.com/LanQin996/LanQin-Email) 的主题收录仓库。界面仍由原生 React 实现，JSON 只记录**通过审核的具体版本和构建产物**。社区作者自行维护源码和签名 ZIP，收录一个版本不代表信任该作者的所有代码。

## 发布自己的主题

从[官方开发模板](https://github.com/LanQin996/LanQin-Email-Theme-Starter/generate)创建自己的仓库，按模板说明配置自己的发布者签名密钥。模板会生成 ZIP、公钥和投稿清单；请勿提交私钥。

1. 参考[主题开发指南](https://github.com/LanQin996/LanQin-Email/blob/main/docs/themes.md)，使用 SDK `1.0.0`，用合成数据测试声明支持的界面。
2. 在自己的 GitHub 仓库发布带标签的 Release，上传签名主题 ZIP 和发布者公钥 `.pub`。上传完成后再导出对应的 `manifest.json`，确保指向最终附件。
3. [首次投稿](https://github.com/LanQin996/LanQin-Email-Themes/issues/new?template=submit-theme.yml)、[提交更新](https://github.com/LanQin996/LanQin-Email-Themes/issues/new?template=update-theme.yml)，或直接提交 PR，新增 `community/<themeId>/<version>/manifest.json`。材料见[投稿清单](CONTRIBUTING.md)。
4. LanQin996 按版本审核源码及构建产物，记录决定。**不会自动批准上架**：校验通过、关闭 Issue 或合并 PR 都不会自动发布。只有维护者可手动签发，见[单人维护与发布](REVIEW_POLICY.md#仓库配置与复核命令)。

新旧版本可并存，禁止替换已审核附件。[公开反馈普通问题](https://github.com/LanQin996/LanQin-Email-Themes/issues/new?template=report-theme.yml)；漏洞、密钥泄露或恶意包请走[私密报告流程](SECURITY.md)。

## 接入市场

在支持远程市场的服务端，通过独立可信渠道向维护者核验**市场** Ed25519 公钥（Base64 SPKI），配置 `LANQIN_THEME_CATALOG_PUBLIC_KEY`。无法核验时不要开启远程信任。不能把下载到的索引内的密钥或投稿作者的 `.pub` 当作市场信任根。

从[最新正式 Release](https://github.com/LanQin996/LanQin-Email-Themes/releases/latest) 获取同一发行版的 [index.json](https://github.com/LanQin996/LanQin-Email-Themes/releases/latest/download/index.json) 与 [index.sig](https://github.com/LanQin996/LanQin-Email-Themes/releases/latest/download/index.sig)。对原始 UTF-8 字节验签，不要重新序列化。拒绝无效签名、回滚和已撤销内容。详见[格式与发布检查](REVIEW_POLICY.md)。附件链接在正式发布后生效。

| 来源 | 分发方式 |
| --- | --- |
| 官方 | 主程序固定纸序 Folio `1.0.0`（前后台）和青屿 Grove `1.0.0`（仅前台），离线可用。 |
| 社区 | 每个版本固定源码提交、Release 附件 ID、ZIP 摘要、内容 ID 和发布者公钥，更新需重新审核。 |

站点管理员自行决定安装、应用和向用户开放哪些主题。市场上架不等于自动部署。React 主题与应用在同一上下文执行，预览和安装前都需核实来源。

## 许可证

仓库自身内容沿用主仓的 [GPL-3.0-only](LICENSE)。第三方主题保留各自许可证，以对应条目和源码仓库为准。
