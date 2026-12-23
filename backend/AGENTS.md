# Rails バックエンド規約

`backend/` 配下の編集時に読み込まれます。フロント側のデータソース契約（`NEXT_PUBLIC_DATA_SOURCE` / `VisitRepository` / インポート仕様）はルートの `AGENTS.md` を参照してください。

## API 設計・認可
- 記録の取得は必ず `current_user.sauna_visits` からスコープし、他ユーザーの記録・履歴・写真は404。API は camelCase、エラーは `{ error: { code, message, details? } }`。
- 変更系はセッション認証と CSRF を必須にする。`PATCH` は `lockVersion` 必須（無ければ422）、競合は409。履歴だけの変更や履歴の削除（`visit.touch`）でも親の `updated_at` を書き換えて `lock_version` を進める。
- 開発ログインは development かつ `ENABLE_DEV_LOGIN=true` のときだけ。本番ルートを足さない。
- Google ログインは `ALLOWED_GOOGLE_EMAIL` との一致と確認済みメール（`extra.raw_info.email_verified`、無ければ `info.email_verified`）の両方を必須にする（唯一の認可境界）。テストの `google_auth_hash` は `email_verified:` を差し替えられる。
- OAuth の request phase は POST だけ（`omniauth-rails_csrf_protection` で検証）。`allowed_request_methods` に GET を足さない。callback は GET。`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` 未設定でも起動は止めずエラーログだけ残す（migration Job と CI スモークテストが値なしで起動するため）。
- 書き込み系の共通エラー（`RecordInvalid` → 422 `validation_error`、`DataUrlImage::InvalidImage` → 422 `invalid_image`、`ImageBlobUploader::UploadFailed` → 503 `image_upload_failed`）は `VisitWritable` の `included do` で `rescue_from` する。アクションごとに `rescue` しない。`VisitWritable` は `Api::V1::BaseController` 配下だけで include する。画像の不正は必ず `DataUrlImage::InvalidImage` で表し、`ArgumentError` などを `rescue_from` しない。
- 許可キーは `VisitWritable::VISIT_PERMITTED_KEYS` を `SaunaVisitsController` と `ImportsController` で共有し、取り込みだけのキー（`id`・`visitCount`・`history`）は `ImportsController::IMPORT_PERMITTED_KEYS` で足す。
- 書き込み応答の再読み込み（`VisitWritable#serialized`）は `SaunaVisit.with_history_images` で添付と blob を先読みする（`api_v1_sauna_visits_test.rb` のクエリ数比較）。
- 回数制限は `Api::V1::BaseController.limit_requests` で宣言する（専用ストア `RATE_LIMIT_STORE`・ユーザーID単位・429 `rate_limited`）。`rate_limit` を直接書かない。テストは `ApiAuthHelper` の setup でストアを空にする。
- リクエストボディの入れ物（`saunaVisit` / `clientError`）は `params.expect` で受け取る（`require.permit` は文字列や配列で500になる）。
- `ClientErrorsController` は各項目を `FIELD_LIMITS` で切り詰め、1行の JSON でログに出す（文字列連結しない）。

## インポート
- 履歴IDは記録内で一意（`public_id` は `scope: :sauna_visit_id`）。グローバル一意に戻さない。
- 写真の失敗は握らず、形式の不正（422 `invalid_image`）もアップロードの失敗（503 `image_upload_failed`）もチャンクごとロールバックする（写真なしで取り込むと、再実行してもスキップされ復元できない）。
- 記録ごとにセーブポイント（`transaction(requires_new: true)`）を張り、同時に同じ `external_id` がコミットされた `RecordNotUnique` はその記録を `skipped` に数える（`import_visit_unless_concurrently_added`）。それ以外の一意制約違反は409 `duplicate`（楽観ロックの `conflict` と code を分ける）。
- 同じ記録内の履歴ID重複は `reject_duplicate_history_ids!` が ID を文言に含めて422で拒否する。
- 1記録の履歴は `MAX_HISTORY_PER_VISIT`（1000）まで。ボディ全体は `lib/middleware/request_body_limit.rb` がパラメータ解析前に413で弾く。
- ペイロードの検証（配列でない `saunaVisits`・記録以外の要素・ID の無い記録）は `ActionController::BadRequest` に集約して422にする。`KeyError` を直接 rescue しない（`ParameterMissing` がそのサブクラス）。

## 写真
- 許可形式は JPEG / PNG / WebP / GIF の data URL、復号後1MB以下（モデルでも検証）。形式と拡張子は `VisitHistoryEntry::IMAGE_TYPE_EXTENSIONS` が唯一の出所で、`DataUrlImage::PATTERN` もここから作る。フロントの `apiLimits.json` と一致させる（`test/contract/frontend_api_limits_test.rb`）。SVG と任意 URL は受け付けない。配信は所有者確認つきの画像エンドポイントだけ。
- 写真は `ImageBlobUploader#upload` でコミット前にストレージへ送り、送信済みの Blob を attach する。復号した Hash を直接 attach しない（送信がコミット後になり、失敗を取り消せない）。DB に残らなかった写真は `VisitWritable` の `around_action`（`discard_orphan_images`）が消す。
- 写真の差し替え・削除は他の属性と同じトランザクションで添付を変え、古い blob はコミット成功後に破棄する。履歴の削除も `purge_stale_image_blobs` へ渡し、`destroy!` のコミット後に破棄する。
- blob の破棄は `ImageBlobPurger.purge` に集約し、コミット後に同期の `purge` で行う（`purge_later` は Cloud Run で完了しない）。`has_one_attached :image` は `dependent: false` のまま（テストは `assert_no_enqueued_jobs(only: ActiveStorage::PurgeJob)`）。
- 記録の削除で写真を消すコールバックは `after_destroy_commit`。履歴単体の削除は親を `with_lock` し、ロック内で残件数を確かめてから消す。
- 画像エンドポイントは所有者確認の後に `expires_in 5.minutes, public: false` と `stale?(etag: blob.checksum, last_modified: blob.created_at)` で応答する。認可より前に304を返さない。

## 静的成果物の配信
- 長期キャッシュは `lib/middleware/static_asset_cache_headers.rb` が `/_next/static/` だけに付ける（`config.public_file_server.headers` で一律に付けない）。
- HTML の CSP は `lib/middleware/content_security_policy_header.rb` が付ける（静的配信の HTML はコントローラを通らない）。inline script は HTML から求めた sha256 だけを許可し、`'unsafe-inline'` を足さない。`.gz` は展開してからハッシュを求める。外部オリジンは同ファイルの `*_SOURCES` に足す。
- これらのミドルウェアは `config/application.rb` で `require_relative` し、`autoload_lib` の `ignore` に `middleware` を入れている。

## DB
- DB 変更は expand/contract で後方互換に進める。本番 seed に個人データやデモデータを入れない。

## 検証
- `bin/rails test`、RuboCop、Brakeman、production Docker build と health check を実行する。
