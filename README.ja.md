# AI Agents Tower

**稼働中の AI エージェントをアイソメトリック・ガラスタワーとして可視化するリアルタイム司令塔 — 依存関係ゼロの Canvas 2D 単一ファイル UI、プラグイン式 Bridge コネクタ、即座に試せるシミュレーションデモ搭載。**

[English](README.md) · [简体中文](README.zh-CN.md) · **日本語** · [한국어](README.ko.md)

[![Live Demo](https://img.shields.io/badge/Live%20Demo-agents.vance.xin-2FAE83.svg)](https://agents.vance.xin)
[![Platform](https://img.shields.io/badge/Platform-Web%20%2F%20Node%2022%2B-3DDC84.svg)](https://github.com/xinpengfei520/ai-agents-tower)
[![Stack](https://img.shields.io/badge/Stack-Canvas%202D%20%2B%20Vanilla%20JS-4D5FE0.svg)](https://github.com/xinpengfei520/ai-agents-tower)
[![Zero Deps](https://img.shields.io/badge/Dependencies-Zero-2FAE83.svg)](https://github.com/xinpengfei520/ai-agents-tower)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[![GitHub stars](https://img.shields.io/github/stars/xinpengfei520/ai-agents-tower.svg?style=social)](https://github.com/xinpengfei520/ai-agents-tower/stargazers)
[![GitHub forks](https://img.shields.io/github/forks/xinpengfei520/ai-agents-tower.svg?style=social)](https://github.com/xinpengfei520/ai-agents-tower/network/members)
[![GitHub issues](https://img.shields.io/github/issues/xinpengfei520/ai-agents-tower.svg)](https://github.com/xinpengfei520/ai-agents-tower/issues)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com/xinpengfei520/ai-agents-tower/pulls)

<p align="center">
  <img src="docs/images/architecture.webp" alt="AI Agents Tower アーキテクチャ図" width="100%" />
</p>

<p align="center">
  <sub>階層型ビジュアルコントロールプレーン：単一ファイル Canvas 2D UI、ローカル Tower Bridge、プラグイン式コネクタ、稼働中のエージェントサービス。</sub>
</p>

<p align="center">
  <a href="https://agents.vance.xin">
    <img src="https://img.shields.io/badge/Live_Demo-agents.vance.xin-2FAE83?style=for-the-badge" alt="ライブデモを開く" />
  </a>
</p>

---

## 目次

- [このプロジェクトについて](#このプロジェクトについて)
- [ライブデモ](#ライブデモ)
- [機能](#機能)
- [アーキテクチャ](#アーキテクチャ)
- [動作環境](#動作環境)
- [インストール](#インストール)
- [クイックスタート](#クイックスタート)
- [使い方](#使い方)
- [ワンクリック生成プロンプト](#ワンクリック生成プロンプト)
- [API リファレンス](#api-リファレンス)
- [プロジェクト構成](#プロジェクト構成)
- [互換性と既知の制限](#互換性と既知の制限)
- [FAQ](#faq)
- [ロードマップ](#ロードマップ)
- [コントリビューション](#コントリビューション)
- [作者](#作者)
- [ライセンス](#ライセンス)
- [謝辞](#謝辞)
- [Star History](#star-history)

## このプロジェクトについて

[agent-autoloop](https://github.com/KKKKhazix/agent-autoloop)、[Hermes Agent](https://github.com/NousResearch/hermes-agent)、ローカル CLI ツールなど複数の AI エージェントを並行稼働させると、ステータス・承認カード・トークン消費が端末やチャットアプリに分散します。**AI Agents Tower** は別の実行エンジンではなく、軽量で依存関係ゼロの**空間型ビジュアルコントロールプレーン**です。エージェントは本来のサービス上で稼働を続け、ローカル Bridge が状態正規化と承認アクション転送を担い、単一ファイル `index.html` にリアルタイム表示します。

## ライブデモ

セットアップ不要でインタラクティブなシミュレーションを体験できます：**[https://agents.vance.xin](https://agents.vance.xin)**

<p align="center">
  <a href="https://agents.vance.xin">
    <img src="docs/images/demo.webp" alt="AI Agents Tower インタラクティブ・シミュレーションプレビュー" width="100%" />
  </a>
</p>

<p align="center">
  <sub>シミュレーションプレビュー：ライト/ダークテーマ、トップバー状態フィルタ連動、承認リアクション、フロアズーム、リアルタイム Q&A チャット。クリックしてオンライン体験。</sub>
</p>

## 機能

- ✅ **依存関係ゼロの単一ファイル UI** — `src/` のモジュールを `node build.mjs` で 1 つの自己完結型 `index.html` に結合。ネイティブ Canvas 2D のみで動作し、`npm install` は不要です。
- ✅ **プラグイン式マルチコネクタ Bridge** — [agent-autoloop](https://github.com/KKKKhazix/agent-autoloop)（エージェント一覧、実行状態、承認カード、ルール、実アクション）、[Hermes Agent](https://github.com/NousResearch/hermes-agent)（マルチプロファイル SQLite 読み取り専用観測）、ローカル `opentoken` による当日トークン・推定コスト集計に対応。
- ✅ **ライブ / シミュレーション自動判別** — ローカルのループバック環境（`127.0.0.1:4174`）では実データに自動接続し、Vercel などの静的ホスティング（Bridge なし）では 22 体のエージェントによるインタラクティブなシミュレーションデモをちらつきなく起動します。
- ✅ **ケイパビリティ駆動のアクション & 視覚フィードバック** — コネクタが宣言した権限（`answer-card` / `approve` / `resolve-card` / `cancel-run` / `rule-action`）に応じて UI ボタンを自動制御。クリック時に即時反映・対象ロボットへズーム・吹き出し表示・5 分間冪等キャッシュ・ソース別監査ログ記録を行います。
- ✅ **コマンドセンター UX** — 建物外側に配置された建築図面風フロア標識、優先度順エージェント一覧、パネルとキャンバスが連動するトップバー状態フィルタ、検索ドロップダウンからの即時ジャンプ、当日トークン使用状況カード（キャッシュ込み・API 換算コスト・最終同期時刻）、中国語 / 英語切替、ライト / ダークテーマ。
- ✅ **デグレードモード & 厳格なセキュリティ境界** — 認証情報はローカルループバック Bridge 内のみに保持しブラウザや Git へ流出しません。Hermes DB は常に読み取り専用で開き、ソース停止時は最後のスナップショットを保持しつつ書き込み操作を自動停止します。

## アーキテクチャ

```mermaid
graph TB
    UI["プレゼンテーション層 (index.html)<br/>Canvas 2D タワー · エージェント一覧 · 使用状況 · ローカル Q&A"]
    Bridge["コントロール層 Tower Bridge (bridge/server.mjs)<br/>スナップショット統合 · SSE · アクションルーター · 監査ログ"]
    C1["autoloop コネクタ<br/>読み取り + 承認アクション"]
    C2["Hermes コネクタ<br/>読み取り専用"]
    C3["OpenToken コネクタ<br/>ローカル使用量（読み取り専用）"]
    S1["agent-autoloop Hub<br/>Feishu / デスクトップ"]
    S2["Hermes Agent<br/>Gateway + state.db"]
    S3["ローカル opentoken CLI<br/>当日トークン + 公式価格表"]

    UI <-->|"HTTP / SSE + Actions"| Bridge
    Bridge --> C1
    Bridge --> C2
    Bridge --> C3
    C1 <--> S1
    C2 --> S2
    C3 --> S3
```

ブラウザや Bridge を停止しても、実行層のエージェントや本来の通知チャネルはそのまま動き続けます。詳細なデータ契約とセキュリティ設計は [docs/integration.md](docs/integration.md) と [AGENTS.md](AGENTS.md) を参照してください。

## 動作環境

| 項目 | 要件 |
| --- | --- |
| ローカル Bridge 実行環境 | Node.js **22+**（組み込み `node:sqlite` を使用、`npm install` 不要） |
| シミュレーション / Vercel デモ | モダンなデスクトップ・モバイルブラウザ |
| [agent-autoloop](https://github.com/KKKKhazix/agent-autoloop)（任意） | `~/.agent-autoloop/config.json` に hub `url` と owner key（または環境変数） |
| [Hermes Agent](https://github.com/NousResearch/hermes-agent)（任意） | ローカル gateway（`127.0.0.1:56914`）および各プロファイルの `state.db` |
| OpenToken CLI（任意） | `~/.opentoken/launcher/opentoken` または `~/.local/bin/opentoken` |

## インストール

### 方法 1: Vercel にシミュレーションデモをデプロイ

本リポジトリには [vercel.json](vercel.json) と [.vercelignore](.vercelignore) が含まれています：

1. [vercel.com/new](https://vercel.com/new) から `xinpengfei520/ai-agents-tower` をインポートします。
2. デフォルト設定のままデプロイします（`vercel.json` が `node build.mjs && mkdir -p dist && cp index.html dist/index.html` を実行し、`dist` のみを公開します）。
3. 公開 URL を開くと、Bridge なしでインタラクティブなシミュレーションデモが自動起動します。

### 方法 2: ソースからビルド（ローカルライブモード）

```bash
git clone https://github.com/xinpengfei520/ai-agents-tower.git
cd ai-agents-tower
node build.mjs
```

`npm install` は不要です。

## クイックスタート

フロントエンドをビルドし、ローカル Tower Bridge（Node 22+）を起動します：

```bash
node build.mjs
node --no-warnings bridge/server.mjs
```

ブラウザでアクセス：

- **ライブモード**：`http://127.0.0.1:4174/`
- **シミュレーションモード**：`http://127.0.0.1:4174/?sim=1`
- **ヘルスチェック**：`http://127.0.0.1:4174/api/tower/health`

`--no-warnings` は Node 22 の `node:sqlite` 実験的警告を非表示にするためのオプションです。

Bridge なしで静的シミュレーションのみ確認する場合：

```bash
python3 -m http.server 4173 --bind 127.0.0.1
# http://127.0.0.1:4173/ を開くと自動的にシミュレーションモードへフォールバックします
```

## 使い方

### ローカル設定の上書き（Git を汚さない運用）

既定テンプレートは [bridge/config.json](bridge/config.json) と [bridge/mapping.json](bridge/mapping.json) にあります。個人のマシン固有プロファイルやフロア割り当てを管理する場合は、`.gitignore` 済みのローカル設定ファイルを作成してください：

- `bridge/config.local.json`
- `bridge/mapping.local.json`

`bridge/core/config.mjs` が起動時に自動でマージして上書きします。

### 環境変数

| 変数 | 既定値 | 説明 |
| --- | --- | --- |
| `TOWER_PORT` | `4174` | Bridge の HTTP ポート |
| `TOWER_HOST` | `127.0.0.1` | バインドアドレス（ループバック推奨） |
| `TOWER_REFRESH_MS` | `5000` | コネクタポーリング & SSE 更新間隔（ms） |
| `TOWER_ALLOWED_ORIGINS` | `""` | ローカル Bridge へ接続を許可する HTTPS オリジン（カンマ区切り、例：`https://your-domain.com`） |
| `AUTOLOOP_URL` | `~/.agent-autoloop/config.json` より取得 | `agent-autoloop` hub URL を上書き |
| `AUTOLOOP_OWNER_KEY` | `~/.agent-autoloop/config.json` より取得 | `agent-autoloop` owner key を上書き |

### 公開 HTTPS ドメインとローカル Bridge の接続（常駐化・トラブルシューティング）

Vercel 等の静的サイトは、読み込み時およびタブ復帰時に自動でローカルの `http://127.0.0.1:4174/api/tower/health` を探索します。自分のマシンで Tower Bridge が起動しておりオリジンが許可されていればライブモードへ切り替わり、外部の訪問者には 22 体のシミュレーションデモを表示します。

#### 1. `bridge/config.local.json` で HTTPS オリジンを許可する

```json
{
  "allowedOrigins": ["https://your-domain.com"]
}
```

#### 2. Tower Bridge をバックグラウンド常駐させる（macOS `launchd`）

ターミナル終了や再起動で Bridge が止まらないよう、`~/Library/LaunchAgents/com.ai-agents-tower.bridge.plist` を登録します（`node` とリポジトリのパスを環境に合わせて変更してください）：

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.ai-agents-tower.bridge</string>
  <key>ProgramArguments</key>
  <array>
    <string>/path/to/node</string>
    <string>--no-warnings</string>
    <string>/path/to/ai-agents-tower/bridge/server.mjs</string>
  </array>
  <key>WorkingDirectory</key>
  <string>/path/to/ai-agents-tower</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>/Users/YOU/.ai-agents-tower/bridge.log</string>
  <key>StandardErrorPath</key><string>/Users/YOU/.ai-agents-tower/bridge.err.log</string>
</dict>
</plist>
```

サービス管理コマンド：

```bash
# 起動とログイン時自動開始を有効化
mkdir -p ~/.ai-agents-tower
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.ai-agents-tower.bridge.plist

# 設定変更後の再起動
launchctl kickstart -k gui/$(id -u)/com.ai-agents-tower.bridge

# 停止と解除
launchctl bootout gui/$(id -u) ~/Library/LaunchAgents/com.ai-agents-tower.bridge.plist
```

#### 3. トラブルシューティング：実データが出ずシミュレーションのままになる場合

上から順に確認してください：

1. **ローカル Bridge の稼働確認**：
   ```bash
   lsof -i :4174
   curl -i -H "Origin: https://your-domain.com" http://127.0.0.1:4174/api/tower/health
   ```
   接続拒否される場合は `node --no-warnings bridge/server.mjs` または上記 LaunchAgent を起動してください。
2. **CORS / Private Network ヘッダー確認**：`curl` 応答に `Access-Control-Allow-Origin: https://your-domain.com` と `Access-Control-Allow-Private-Network: true` が含まれるか確認し、無ければ `bridge/config.local.json` の `allowedOrigins`（末尾スラッシュなし）を修正して再起動します。
3. **ブラウザ制約の確認**：
   - **Chrome / Edge / Arc**：HTTPS → `http://127.0.0.1:4174` に対応。ローカルネットワークアクセス許可ダイアログが出たら**許可**して再読み込みします。
   - **Safari**：Mixed Content として HTTPS → `http://127.0.0.1` を遮断するためデモ表示になります。Chrome 系を使うか `http://127.0.0.1:4174/` を直接開いてください。
4. **上流ソースとログ確認**：`http://127.0.0.1:4174/api/tower/health` の `sources[].state` / `detail` および `~/.ai-agents-tower/bridge.err.log` を確認します。

### キーボードショートカット

画面上で `?` を押すと一覧を表示します：`1`–`6` フロア移動、`0` タワー全体、`[` / `]` 上下フロア移動、`←` / `→` エージェント切替、`W` 次の待機中、`S` 次の停止中、`/` 検索、`C` チャット、`T` テーマ切替、`Esc` フィルタ解除・戻る。

## ワンクリック生成プロンプト

AI コーディングエージェントを使ってこのプロジェクトと同様のコマンドセンターを一から生成・カスタマイズしたい場合は、最新版の改善点（建物外側のフロア標識、トップバー連動フィルタ、検索ドロップダウン、使用状況カード最上部配置、Bridge 自動判別）を反映した英語・中国語プロンプトを [docs/prompts.md](docs/prompts.md) にまとめています：

- [English Prompt（英語プロンプト）](docs/prompts.md#english-prompt)
- [中文提示词（中国語プロンプト）](docs/prompts.md#中文提示词)

## API リファレンス

### Bridge HTTP & SSE エンドポイント

| メソッドとパス | 説明 |
| --- | --- |
| `GET /api/tower/snapshot` | 統合済みスナップショット（buildings, sources, agents, tasks, questions, routines, events, finished, spend, stats） |
| `GET /api/tower/stream` | 更新スナップショットを配信する SSE ストリーム |
| `GET /api/tower/health` | ソース別の状態、ケイパビリティ、デグレード状況のサマリー |
| `POST /api/tower/actions/answer-card` | カードへ回答（`source`, `cardId`, `choice` または `text`, `idempotencyKey`） |
| `POST /api/tower/actions/approve-card` | 推奨オプションでカードを承認（`source`, `cardId`, `idempotencyKey`） |
| `POST /api/tower/actions/resolve-card` | 理由を添えてカードをクローズ（`source`, `cardId`, `reason`, `idempotencyKey`） |
| `POST /api/tower/actions/cancel-run` | 実行中タスクをキャンセル（`source`, `runId`, `idempotencyKey`） |
| `POST /api/tower/actions/rule-action` | ルール操作（`source`, `rule`, `action`: `pause` \| `resume` \| `run`, `idempotencyKey`） |

### コネクタ・ケイパビリティ一覧

| コネクタ | `read` | `answer-card` | `approve` | `resolve-card` | `cancel-run` | `rule-action` | `chat` |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `autoloop` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| `hermes` | ✓ | — | — | — | — | — | — |
| `opentoken` | ✓ | — | — | — | — | — | — |

新しいエージェントサービスを追加するには、`createConnector({ id, config, mapping })` をエクスポートする `bridge/connectors/<type>.mjs` を作成し、`bridge/config.json`（または `bridge/config.local.json`）へ登録するだけです。フロントエンドの修正は不要です。

## プロジェクト構成

```text
ai-agents-tower/
├── bridge/
│   ├── server.mjs               # ループバック HTTP / SSE / アクションルーター
│   ├── config.json              # 既定の建物・コネクタ設定
│   ├── mapping.json             # 既定のエージェント / プロファイル → フロア割り当て
│   ├── core/                    # 設定マージ、スナップショット統合、監査ログ、ユーティリティ
│   └── connectors/              # autoloop, hermes, opentoken アダプタ
├── src/
│   ├── 00-core.js               # CONFIG、共有状態、フォーマッタ
│   ├── 05-i18n.js               # 中国語（既定）・英語の翻訳辞書
│   ├── 10-sim.js                # シミュレーションエンジン（ライブ時はスキップ）
│   ├── 20-scene.js              # Canvas 2D アイソメトリックタワー・ロボット描画
│   ├── 30-ui.js                 # パネル、フィルタ、検索、使用状況カード、チャット
│   ├── 40-live.js               # ライブ同期、自動モード判別、アクションフィードバック
│   ├── shell.html               # HTML シェルテンプレート
│   └── style.css                # グラスモーフィズム ライト / ダーク & レスポンシブ CSS
├── docs/
│   ├── integration.md           # 統合アーキテクチャ・データ契約・セキュリティ境界
│   ├── vision.md                # 空間 UX ロードマップ（オンボーディング・会議室・複数棟）
│   ├── prompts.md               # ワンクリック生成プロンプト（英・中）
│   └── images/                  # ドキュメント用画像
├── AGENTS.md                    # AI コーディングエージェント向けの唯一の信頼できる情報源
├── CLAUDE.md                    # AGENTS.md を参照するエントリーポイント
├── build.mjs                    # src/* を単一ファイル index.html へビルド
├── index.html                   # 生成済み単一ファイル（直接編集しないでください）
├── vercel.json                  # Vercel 静的ビルド設定
└── LICENSE                      # MIT ライセンス
```

## 互換性と既知の制限

| 領域 | 状態 |
| --- | --- |
| Node.js ランタイム | Bridge には **Node 22+** が必要（`node:sqlite` 利用）。静的フロントエンドには依存なし |
| [Hermes Agent](https://github.com/NousResearch/hermes-agent) | 現在は読み取り専用。承認や会話は Hermes 側の Feishu / WeChat チャネルで行います |
| `opentoken` 使用状況カード | ローカルマシンの当日使用量（キャッシュ含む）と TokenRank 公式価格表による API 換算コストを表示（オフライン時フォールバックあり） |
| アプリ内チャット | 現在のスナップショットに対するローカル Q&A です（`chat` ケイパビリティは将来用に予約） |
| マルチビル表示 | 設定とスナップショットは複数棟に対応済みですが、現在の Canvas 描画は 1 棟表示です |
| 自動テスト | 自動テストスイートは未整備です。`node build.mjs`、`node --check`、Playwright による手動検証を行います |

## FAQ

<details>
<summary><b>Vercel にデプロイするとローカルのエージェントではなくシミュレーションが表示されるのはなぜですか？</b></summary>

Vercel は静的ファイル `index.html` のみを配信するため、ローカル PC 内の SQLite（`~/.hermes/**/state.db`）や CLI へ直接アクセスできません。自分の PC から公開 HTTPS URL を開いた場合は自動で `http://127.0.0.1:4174/api/tower/health` を探索し、ローカル Bridge が起動かつ許可されていればライブ表示へ切り替わります。引き続きデモ表示になる場合は [公開 HTTPS ドメインとローカル Bridge の接続（常駐化・トラブルシューティング）](#公開-https-ドメインとローカル-bridge-の接続常駐化トラブルシューティング) に沿って常駐サービス・`allowedOrigins`・ブラウザ設定を確認してください。
</details>

<details>
<summary><b>ポート 4174 が既に使用されている場合はどうすればよいですか？</b></summary>

`TOWER_PORT` 環境変数でポートを変更できます：

```bash
TOWER_PORT=4180 node --no-warnings bridge/server.mjs
```
</details>

<details>
<summary><b><code>node:sqlite</code> の実験的警告が表示されても問題ありませんか？</b></summary>

問題ありません。`node --no-warnings bridge/server.mjs` で起動すれば警告を抑止できます。
</details>

<details>
<summary><b>実行したアクションの監査ログはどこに保存されますか？</b></summary>

認証情報やカード本文を除いたメタデータが、ソースごとに `~/.ai-agents-tower/audit/<source>.jsonl` へ追記されます。
</details>

## ロードマップ

- [ ] ローカル端末とリモートサーバーを横断する複数棟キャンパスビュー（[docs/vision.md](docs/vision.md)）
- [ ] エージェントのオンボーディング演出、会議室、動的フロア拡張
- [ ] コネクタの `chat` ケイパビリティ実装による直接指示送信
- [ ] 認証付きトンネル経由のモバイルリモート閲覧ガイド

## コントリビューション

コントリビューションを歓迎します：

1. リポジトリを Fork します。
2. ブランチを作成します：`git checkout -b feat/my-feature`。
3. [AGENTS.md](AGENTS.md) の制約を確認し、`node build.mjs` と `node --check .build-check.js` を実行してください。
4. [Conventional Commits](https://www.conventionalcommits.org/) に従ってコミットし、検証内容を添えて Pull Request を作成してください。

## 作者

**Feifei** ([@xinpengfei520](https://github.com/xinpengfei520))

## ライセンス

```text
MIT License — Copyright (c) 2026 Feifei
```

全文は [LICENSE](LICENSE) を参照してください。

## 謝辞

- [agent-autoloop](https://github.com/KKKKhazix/agent-autoloop) — リアルタイムなエージェント一覧・実行管理・承認カード・ルール制御の基盤となるオープンソース・ハブ。
- [Hermes Agent](https://github.com/NousResearch/hermes-agent) — 読み取り専用のセッション・トークン観測を支えるマルチプロファイル・エージェントフレームワーク。
- Issue の報告やテスト、フィードバックを寄せてくださったすべての方々。

---

このプロジェクトが役に立ったら、ぜひ ⭐ を付けてください。

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=xinpengfei520/ai-agents-tower&type=Date)](https://star-history.com/#xinpengfei520/ai-agents-tower&Date)
