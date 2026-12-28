# 安全报告与紧急处理 / Security

**Do not post vulnerabilities, suspected malicious code, private keys or real mail in public Issues or PRs.** If enabled, use [GitHub private vulnerability reporting](https://github.com/LanQin996/LanQin-Email-Themes/security/advisories/new). Otherwise contact a verified maintainer privately through an independently confirmed channel. If no private channel is available, request one without identifying the affected package or exposing details. Never send credentials or private keys, even privately.

## 如何报告

- 普通显示问题、失效链接或不涉及安全的下架申请，使用[公开问题表单](https://github.com/LanQin996/LanQin-Email-Themes/issues/new?template=report-theme.yml)。
- 可疑发布、冒名、恶意代码、越权、邮件泄露、签名或密钥异常：优先使用上方 GitHub 私密入口（如已启用）。不可用时，通过独立核实的私密渠道联系市场维护者；尚无渠道时只请求建立安全联系方式，不公开主题、版本、复现细节或敏感附件。
- 私下提供必要的 `themeId`、版本、`zip-…` 内容 ID、索引序号、Release 链接、观察时间和时区、影响范围及脱敏证据。仅用合成数据复现。**不要提供私钥、令牌、Cookie、真实邮件、附件或原始会话日志。**
- 涉及主程序或内置离线包时，同步私下通知主仓维护者。不要在公开讨论中披露尚未修复的问题。

## 站点管理员先做什么

1. 暂停安装、预览和启用可疑主题，通知用户停止使用。必要时先隔离受影响站点。从可信管理环境切回经典布局；临时恢复入口为 `/admin?section=settings&tab=appearance&layout=classic` 和 `/profile?layout=classic`。恢复参数不修改已保存偏好，也不等于隔离代码。
2. 核对前台和后台站点默认值，撤销对用户的开放，切换到安全版本。保留必要的脱敏证据后卸载可疑版本。检查手动 ZIP、GitHub、市场安装以及仍打开的浏览器会话，不依赖远程下架自动清除本地代码。
3. 若发布者密钥失陷，排查并移除对应手动信任配置（`LANQIN_THEME_PUBLIC_KEYS`）；若市场密钥失陷，先停用远程市场信任，独立核验替代公钥后再配置 `LANQIN_THEME_CATALOG_PUBLIC_KEY`。两种密钥不能互换。按部署方式应用配置并确认新设置生效。
4. 若可能发生会话或数据泄露，按站点事件响应流程撤销受影响会话、轮换受影响凭据、评估访问记录并通知相关人员。用干净浏览器和测试账号验证默认布局、用户偏好回退和管理入口。不确定时保持隔离。

## 市场维护者处置流程

| 阶段 | 操作 |
| --- | --- |
| 受理 | 市场维护者负责受理和核对，必要时另请可信人员协助，私下记录时间线、报告来源、受影响的版本和内容 ID；暂停相关审核及发布。即使已有自动检查通过也要人工评估。 |
| 控制影响 | 比较最后一份可信索引、源码提交、附件 ID、摘要及签名。按内容 ID 枚举全部受影响版本，排查同一发布者密钥下的其他包。必要时先发布不含敏感细节的停用通知。 |
| 显式撤销 | 市场维护者在仓库根目录的 `revoked.json` 数组中追加每个受影响的完整内容 ID，保留历史记录，由维护者人工复核提交和撤销范围。确认发布索引的 `revoked` 包含这些 ID，且可用 `items` 已排除对应条目。不按主题名模糊处理。删除清单、隐藏附件、撤销开放或仅上架新版均不等于索引撤销。 |
| 签发 | 使用可信密钥，按[签发规范](REVIEW_POLICY.md)发布更大 `sequence` 的正式 Release，复验实际下载的签名与撤销集合。撤销索引不能靠退回旧序号恢复。 |
| 验收 | 分别验证新安装、已安装、缓存及离线场景。检查已撤销内容无法再从新目录获信，其他未受影响版本仍可用。明确通知未刷新索引、手动信任或正在运行旧代码的站点单独停用和清理。 |
| 恢复 | 修复版使用新版本、新附件和新内容 ID，重新投稿和审核，不复用已撤销 ID。记录最终序号、处置结果及用户操作；风险受控后再披露必要信息。 |

**市场签名密钥失陷时，不得继续按普通签发流程操作。** 暂停发布，隔离签名环境、撤销相关访问权限，复核仓库和历史发布。用独立可信渠道公布替代公钥及核验信息，不能仅靠旧密钥签名或索引内字段完成换钥。协调站点重建信任和可信序号基线，核对历史撤销后再恢复签发。

**官方离线包异常时，索引撤销本身不能修补已嵌入的文件。** 立即通知主程序维护者评估禁用或发布修复版本，并向离线站点提供手动停用和升级指引。
