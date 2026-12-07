# 更新履歴

## [1.0.0-pre.4] - 2026-12-08

### 🐛 修正

- 全テンプレのエスケープ・Tauriアイコン生成・bun --bun・UNLICENSED・新README構成を実装 ([`50102db`](https://github.com/Ank-red/template-bun/commit/50102db))

## [1.0.0-pre.3] - 2026-12-07

### 🛠️ 変更・改善

- Cloudflare Pages の wrangler.toml を pages_build_output_dir 形式へ更新 ([`0fbd3f0`](https://github.com/Ank-red/template-bun/commit/0fbd3f0))
- 生成 Cargo.toml へ rust-version 1.90 を統一追加 ([`170e1d5`](https://github.com/Ank-red/template-bun/commit/170e1d5))

### 🐛 修正

- JS (checkJs) と svelte-vite 選択時に @tsconfig/svelte 依存を含めるよう修正 ([`e9ccd3b`](https://github.com/Ank-red/template-bun/commit/e9ccd3b))
- Tauri 既定 CSP の設定と release.yml の Draft 二重作成レースを修正 ([`5f8c434`](https://github.com/Ank-red/template-bun/commit/5f8c434))

## [1.0.0-pre.2] - 2026-12-07

### ✨ 追加

- 新規生成プロジェクトに GNU GPL v3.0 LICENSE 自動生成と統一 README ライセンス表記を追加 ([`af453f0`](https://github.com/Ank-red/template-bun/commit/af453f0))
- 共通 release.yml と ank-update を導入し生成テンプレートへ反映 ([`bf9192d`](https://github.com/Ank-red/template-bun/commit/bf9192d))
- 対話型プロジェクトスキャフォールド (@ankred/template-bun) の本体とテストを実装 ([`3580417`](https://github.com/Ank-red/template-bun/commit/3580417))

### 🛠️ 変更・改善

- 生成テンプレートを @ankred/toolkit-dev v1.0.0-pre.3・ank-changelog・../ankred-handler-one/ 参照へ同期 ([`adea976`](https://github.com/Ank-red/template-bun/commit/adea976))

### 🐛 修正

- release.yml のタグ未存在検知・prerelease上書き・一意デリミタ化と author.social 補完を反映 ([`1c48e5f`](https://github.com/Ank-red/template-bun/commit/1c48e5f))
