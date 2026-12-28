# LanQin Email Themes

[简体中文](README.zh-CN.md) · [Contribute / 投稿](CONTRIBUTING.md) · [Review policy](REVIEW_POLICY.md) · [Security](SECURITY.md)

This is the release catalog for [LanQin Email](https://github.com/LanQin996/LanQin-Email), not a second theme engine. Themes are native React code. This repository records **specific reviewed builds**; community authors host source and signed ZIPs in their own GitHub repositories. A listing is not permission to run every build from an author.

## Publish a theme

Start from [Use this template](https://github.com/LanQin996/LanQin-Email-Theme-Starter/generate). Configure your **own** publisher key in the protected release environment of your copy. The template produces the ZIP, public key and submission manifest. Never put a signing key in a submission.

1. Start with the [React theme guide](https://github.com/LanQin996/LanQin-Email/blob/main/docs/themes.en.md) (SDK `1.0.0`). Test the surfaces you declare with synthetic data.
2. Publish a tagged release with the signed theme ZIP and publisher `.pub`. Export the matching `manifest.json` **after** uploading the ZIP so it identifies the final asset.
3. [Submit a theme](https://github.com/LanQin996/LanQin-Email-Themes/issues/new?template=submit-theme.yml), [submit an update](https://github.com/LanQin996/LanQin-Email-Themes/issues/new?template=update-theme.yml), or open a PR adding `community/<themeId>/<version>/manifest.json`. See the [submission checklist](CONTRIBUTING.md).
4. LanQin996 reviews each exact version and its build. **No automatic publication:** closing an issue, passing CI or merging a PR never signs a catalog. The owner runs the [release workflow](https://github.com/LanQin996/LanQin-Email-Themes/actions/workflows/publish-index.yml) manually; the default is a read-only dry run.

New versions coexist with previous versions. Do not replace reviewed assets. [Report a non-sensitive problem](https://github.com/LanQin996/LanQin-Email-Themes/issues/new?template=report-theme.yml); use [private reporting](SECURITY.md) for vulnerabilities, compromised keys or malicious packages.

## Use the catalog

For a compatible server, obtain the **market** Ed25519 public key (Base64 SPKI) independently from a trusted maintainer, verify it out of band and configure `LANQIN_THEME_CATALOG_PUBLIC_KEY`. If you cannot verify the key, leave remote trust unconfigured. Never import a key from a fetched index or an author's `.pub` as the market trust root.

The [latest stable GitHub Release](https://github.com/LanQin996/LanQin-Email-Themes/releases/latest) supplies [index.json](https://github.com/LanQin996/LanQin-Email-Themes/releases/latest/download/index.json) and [index.sig](https://github.com/LanQin996/LanQin-Email-Themes/releases/latest/download/index.sig). Use the pair from one release. The signature covers the exact UTF-8 bytes, not reserialized JSON. Reject invalid signatures, rollbacks and revoked content. See the [wire format and release checks](REVIEW_POLICY.md). Links to these assets require a published release.

| Source | Distribution |
| --- | --- |
| Official | Folio `1.0.0` (front and admin) and Grove `1.0.0` (front only) are pinned in the host and usable offline. |
| Community | Each version pins the source commit, release asset ID, ZIP digest, content ID and publisher key. Updates need a fresh review. |

Site administrators decide what to install, enable or make available to users. A catalog update is not an automatic rollout. React themes execute in the application context; review their provenance before previewing or installing.

## License

Repository materials: [GPL-3.0-only](LICENSE), following LanQin Email. Third-party themes retain their own licenses; check each entry and its linked source.
