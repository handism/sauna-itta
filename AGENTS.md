# AGENTS.md

AI エージェント（Antigravity, Claude Code, Cursor 等）が「sauna-itta」を一貫した品質で開発するための指示書です。

---

## 🚨 基本ルール (MANDATORY RULES)

- **言語**: やりとり、提案、ドキュメント、コードコメント、Implementation Plan、Walkthrough、コミットメッセージは**必ず日本語**で出力してください。
- **検証の徹底**: 変更したら `frontend/` で `npm run test`（CI と同じ閾値なら `npm run test:coverage`）・`npm run lint`・`npm run typecheck`・`npm run build` を実行してパスを確認してください。`npm run typecheck` は省略しないこと（Vitest と `next build` はテストファイルの型を検査しません）。両モードに関係する変更では `npm run build:local` と `npm run build:api` も実行します。
- **ドキュメントの維持**: 新機能・仕様変更・アーキテクチャや開発スクリプトの変更では、本ファイル・領域別 `AGENTS.md`・`README.md` を同時に更新してください。

### 規約の書き方

AGENTS.md は編集のたびにエージェントの context へ読み込まれるため、短く保ちます。

- 1項目は1〜2文で「何をする／しない」と使う関数・ファイル名を書き、理由は括弧で一言にとどめます。
- その規約を検査するテストがあれば、テスト名を添えます（説明を重ねるより確実に守られます）。
- 不具合の経緯や詳しい背景は、コミットメッセージ・PR・コードコメントに書き、ここへ再録しません。
- 同じ規約を複数のファイルに書かず、該当する領域のファイルへ1回だけ書きます。

---

## 📐 領域別の詳細規約

| ファイル | 対象 | 内容 |
| --- | --- | --- |
| `frontend/src/components/sauna-map/AGENTS.md` | 地図・訪問記録の実装全般 | Provider 分割、コンポーネント／ユーティリティの使い分け、統計画面、増分レンダリング、インポートの層 |
| `frontend/src/AGENTS.md` | フロントエンド全般 | CSS デザイントークン・テーマ、アクセシビリティ ＆ モーション |
| `frontend/AGENTS.md` | フロントエンドの配布形態 | `NEXT_PUBLIC_DATA_SOURCE`、`VisitRepository`、API 通信、JSON エクスポート、Service Worker |
| `backend/AGENTS.md` | Rails API | 認可スコープ、インポート検証、写真の取り扱い、DB マイグレーション方針 |
| `infra/AGENTS.md` | GCP / Terraform | Secret 管理、デプロイ順序 |

**ファイル配置**: 各ディレクトリとも実体は `AGENTS.md` で、`CLAUDE.md` はそれを指す相対シンボリックリンク（`ln -s AGENTS.md CLAUDE.md`）です。新しい領域別ファイルも同じ形式にし、`CLAUDE.md` を実体ファイルとして作らないでください。

---

## ⚠️ 重要な制約

1. **静的サイト制約**: local モードにバックエンド API やサーバーサイド DB への依存を持ち込まないこと。api モードの永続化は `VisitRepository` 経由の Rails API に限ります。パスの接頭辞は `frontend/dataSource.ts` の `BASE_PATH` から取得し、`/sauna-itta` を直書きしないこと。
2. **画像圧縮**: アップロード画像は `browser-image-compression` で最大 1MB / 1024px に圧縮し、Base64 で保持します。
3. **React Compiler**: `next.config.ts` で有効です。非純粋な関数定義やレンダリング中の副作用を避けてください。

---

## フロント・バックエンド間の契約

### 上限値とエラー
- フロントと Rails で揃える上限値（インポート件数、写真の形式とバイト数）は `frontend/src/components/sauna-map/utils/apiLimits.json` が唯一の出所。Rails 側（`ImportsController::MAX_BATCH_SIZE`、`VisitHistoryEntry::MAX_IMAGE_BYTES` / `ALLOWED_IMAGE_TYPES`）との一致を `backend/test/contract/frontend_api_limits_test.rb` が検査する（`backend/` だけの開発用コンテナでは skip、CI ではファイルが無ければ失敗）。数値をフロントのコードへ書き写さない。
- `/api/` のボディは `RequestBodyLimit`（24MB）で413 `payload_too_large`、回数制限は429 `rate_limited`。ボディ上限は Cloud Run の上限（32MiB）より小さく、インポートのチャンク（`IMPORT_MAX_BATCH_BYTES`）はボディ上限より十分小さく保つ。
- 409 は `error.code` で区別する: 楽観ロック（`StaleObjectError`）は `conflict`、一意制約（`RecordNotUnique`）は `duplicate`。フロントの `toUserMessage` は `conflict` だけを再読み込みの案内に置き換え、`duplicate` はサーバーの文言を出す。status だけで判定しない。
- Repository の失敗は両モードとも `RepositoryError`（local も `not_found` / `storage_failed` の code を持つ）。

### 認証・セッション
- OAuth の request phase は POST だけで、`GET /api/v1/session` の CSRF トークンを `authenticity_token` として送る。ログアウト（`DELETE /api/v1/session`）は `reset_session` でトークンが変わるため、フロントは `useVisitSession` の `resetSession` で取り直す。
- **セッション喪失**: GET では401 `unauthenticated`、変更系では422 `invalid_csrf` になる。`isSessionLostError` で両方を拾い、`revalidateSessionOnError` で取り直す（未ログインならログイン画面へ戻して記録を空に、別タブで再ログイン済みならトークンを差し替え、別のメールアドレスなら前の利用者の記録を消してから読み込む）。呼ぶのは `useSaunaVisits` の `runMutation`、インポート・エクスポートの `withSessionRevalidation`、ログアウトの失敗時。`reload` が401で未ログインに戻ったときは `loadError` に入れない（`ApiAccessGate` がログインへ進めなくなる）。

### 一覧
- `GET /api/v1/sauna_visits` は `limit` / `cursor` のページ取得で、`ApiVisitRepository#list` が `nextCursor` が無くなるまで辿る。並びは主キーの降順（`updated_at` をカーソルにしない）。`limit` の無い呼び出しは全件を返す互換動作を残す。表示順は画面側で並べ替える。

### インポート・エクスポート
- JSON エクスポートは両モードで維持する。
- **チャンク**: 最大10件かつ JSON のバイト数 `IMPORT_MAX_BATCH_BYTES`（8MiB）で区切る（`chunkVisitsForImport`）。1件で上限を超える記録は単独で送る。既存の `external_id` はスキップして再実行可能にする。
- **検証**: 取り込むファイルは保存値用の `SaunaVisitSchema` より厳しい `ImportVisitSchema`（`utils/visitImport.ts`）で検証し、サーバーが拒否する値（緯度経度の範囲外、0〜5以外の評価、整数でない・負の訪問回数、実在しない日付、空の ID やサウナ名）を送る前に弾く。`SaunaVisitSchema` 自体は厳しくしない（保存済みの記録が読めなくなる）。
- ファイル自体の問題は `ImportFileError` で表し、読めない・JSON でない・何件目のどの項目が不正か（zod の最初の問題）を文言に含める。記録内の履歴 ID 重複も送信前に何件目かを伝える（`filterNewVisits`）。JSON 形式エラーとして一律に表示しない。
- ファイル内で同じ ID の記録が複数あれば、両モードとも先の1件だけ取り込み残りを `skipped` に数える（`filterNewVisits`、`LocalVisitRepository#importBatch`、`ImportsController`）。
- **結果の通知**: `ImportResult` の `added` と `skipped` を両方伝える。`skipped` にはサーバーが弾いた重複と、送信前に除外した分を含める。途中経過のトーストは残りのチャンクがある間だけ出し、最後の結果は完了トーストにまとめる。
- **失敗時**: 途中のチャンクで失敗したら必ず再読み込みし、確定済み件数と Repository のエラー理由を伝える。`reload` は失敗を例外でなく戻り値 `false`（内容は `loadError`）で返すので、インポートは戻り値で判定し、再読み込みの失敗を失敗・成功両方のトーストへ追記する（`try/catch` で拾う形に戻さない）。

### その他
- 履歴を1件削除したときの訪問回数は、両モードとも残りの履歴件数まで切り下げる（local は `getVisitsWithRemovedHistory`、api は `HistoryEntriesController#truncate_legacy_visit_count`）。
- ブラウザのエラーは `utils/errorReporter.ts` の `reportError` → `VisitRepository.reportClientError` で、api モードは `POST /api/v1/client_errors` から Cloud Logging へ残す（local は送らない）。呼び出し元は `ErrorBoundary` の `componentDidCatch` と `ClientErrorReporter`（`error` / `unhandledrejection`）。報告の失敗は握りつぶし、1ページ `MAX_REPORTS_PER_PAGE` 件・同じエラーは1回まで。
- Playwright E2E は `frontend/` で任意に実行する確認で（`npm run test:e2e`）、GitHub Actions の必須 CI に追加しない。

---

## 開発環境

- `frontend/`（Next.js）／`backend/`（Rails）／`infra/`（Terraform）のモノレポ。ルートにはリポジトリ横断のファイル（`Dockerfile`、`docker-compose.yaml`、`README.md` 等）だけを置く。
- 本番イメージはルート `Dockerfile`（コンテキストはリポジトリルート）で api モードの Next.js 静的成果物と Rails だけを組み込み、非 root で Puma を起動する。
- ローカルは `frontend` / `api` / `postgres` の Docker Compose。フロントの依存は `frontend/Dockerfile.frontend.dev` のビルド時に `npm ci` で入れるので、変更時は `docker-compose up --build`。API は起動時に `server.pid` を消し、`bin/rails db:prepare` の成功後に `exec` で起動する。
- API の gem は名前付きボリューム `backend_bundle` にあり `--build` では更新されない。`Gemfile` 変更時は `docker compose run --rm --no-deps api bundle install`（`docker compose down -v` は `postgres_data` まで消すので使わない）。
- CI の Node.js / Ruby のバージョンは `.nvmrc` / `backend/.ruby-version` から読み、ワークフローに直接書かない。`frontend/package.json` の `engines.node` も `.nvmrc` と揃える（`frontend/nodeVersion.test.ts` が検査し、`vitest.config.ts` は古い Node.js では実行前に止める）。Dockerfile のベースイメージが `.ruby-version` と食い違ったら揃える。
- CI（`.github/workflows/ci.yml`）は `concurrency` で同じ PR の古い実行を取り消す（main への push は取り消さない）。
- CI の本番イメージ検証は、PostgreSQL へ `db:prepare` したうえで production コンテナを起動し `GET /up` の成功まで確認する。`ACTIVE_STORAGE_SERVICE=local` で外部 GCS へ接続しない。環境変数はワークフロー内の `smoke.env` にまとめ、`--env-file` で渡す。ビルドは buildx の GitHub Actions キャッシュ（`type=gha`）を使う。

## UI の情報整理

地図・登録・統計は両モード共通の UI です。サイドバー本文の不透明化、2行の施設名、用途の分かる登録操作、地域・タグを分類した詳細フィルター、任意の詳細入力の折りたたみを維持し、施設の情報と操作は施設の詳細に集め（一覧・ピン・統計のどこからでも同じ画面を開く）、統計はサマリー → 傾向のグラフ → 訪問カレンダーの順に並べます。詳細は `frontend/src/AGENTS.md` と `frontend/src/components/sauna-map/AGENTS.md` を参照してください。
