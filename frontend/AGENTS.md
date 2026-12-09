# フロントエンド配布形態規約（データソース ＆ Service Worker）

`frontend/` 配下の編集時に読み込まれます。CSS・アクセシビリティは `frontend/src/AGENTS.md`、状態管理・コンポーネントは `frontend/src/components/sauna-map/AGENTS.md`、全体方針とインポート仕様はルートの `AGENTS.md` を参照してください。

## データソース（local／api）

- `NEXT_PUBLIC_DATA_SOURCE` は未指定（local）・`local`・`api` だけを許可し、他はビルドエラーにする。判定は `frontend/dataSource.ts` の `DATA_SOURCE` だけを使う。local は `/sauna-itta`・同梱JSON・`localStorage`・PWA、api は basePath なし・Rails API・オンライン必須・Service Worker なし。
- 公開パスの接頭辞は `dataSource.ts` の `BASE_PATH` が唯一の出所（`next.config.ts` の `basePath` / `assetPrefix`、アイコン、`manifest.ts`、`ServiceWorkerRegister`）。`"/sauna-itta"` を直書きしない。`public/sw.js` は `self.registration.scope` から求める。
- api ビルドでは `next.config.ts` の `turbopack.resolveAlias` でデモ記録（`src/data/sauna-visits.json`）を空の `sauna-visits.api.json` へ差し替える。`savedVisits.ts` の `import initialVisits from "@/data/sauna-visits.json"` を変えるならエイリアスのキーも揃える（`next.config.test.ts`）。
- 永続化は `repositories/` の `VisitRepository` 経由だけ（Context や画面から `fetch` / `localStorage` を直接呼ばない）。CRUD は非同期で、Repository が成功してから画面状態を更新する。
- `VisitRepository.update` は表示中の `SaunaVisit` を受け取り、api はその `lockVersion` を送る（Repository 内に記録をキャッシュしない）。
- api の応答は `apiVisitRepository.ts` で zod スキーマ（`SaunaVisitSchema` など）に通し、合わなければ `RepositoryError`（`invalid_response`）。型注釈だけで信用しない。失敗の解釈（`toUserMessage` / `isSessionLostError`）は `repositories/errorMessages.ts` に置く。
- `ApiVisitRepository#getSession` は開始時の世代を控え、最新の応答だけが CSRF トークン・認証状態を更新する。ログアウト成功時も世代を進める。
- `layout.tsx` のテーマ初期化は素の `<script dangerouslySetInnerHTML>` で出す（`next/script` の `beforeInteractive` は api モードの CSP ハッシュから外れて遮断される）。実行時に中身を組み立てる inline script を足さない。

## エクスポート・インポートの写真

- エクスポートは `Blob` + `URL.createObjectURL`（`data:` URL は長さ上限で無言で失敗する）。書き出す前に必ず `VisitRepository.prepareExport` を通す。api は写真を `/api/v1/images/...` から取得して data URL にし、1枚でも取れなければエクスポートごと失敗させる。
- 取り込み時は `dropApiImageUrls` で旧版の画像URLを外し、`convertUnsupportedImages` がサーバーの受け付けない写真を JPEG へ変換する（判定 `utils/image.ts` の `needsImageConversion`、変換 `convertDataUrlImage`）。対象は、許可外の形式・1MB 超・大文字小文字の違う MIME・Base64 として不正（`strict_decode64` が拒否する値）・中身と宣言した MIME の食い違い（`IMAGE_SIGNATURES`。許可形式を足すときはここにも足す）。変換できない写真は外し、外した枚数を完了トーストで伝える。両モードで同じく行う。

## API 通信

- JSON・写真の通信は `repositories/apiRequest.ts` を通し、本文受信まで30秒（`API_REQUEST_TIMEOUT_MS`）で打ち切って `request_timeout` にする。変更系は自動再送しない。タイマーは成否どちらでも解除し、中断後の遅延応答で成功に戻さない。
- 成功応答の JSON 解析失敗は `invalid_response`、接続・本文受信の失敗は `network_error`。HTTP エラーの本文が不正なら status を保った `request_failed`、正しいエラー応答は `code`・文言・`details` を保つ。
- `ApiVisitRepository#list` はカーソルが再出現したら（循環を含む）`invalid_response`。重複記録の除外、カーソル無しの旧サーバー互換、最大ページ数、途中失敗で部分一覧を返さないことを維持する。

## Service Worker（localモード）

- **取得方針**: `/_next/static/`（ハッシュ付き）はキャッシュ優先。HTML・RSC の `.txt`・manifest などはネットワーク優先でオフライン時だけ保存版を返す（キーは `cacheKeyFor` でクエリを除いた URL。`ignoreSearch` で探さない）。外部のスクリプト・スタイルはキャッシュを返して裏で更新する。
- 静的資産と地図タイルのキャッシュを分ける。タイルは OSM の許可ホストだけ最大200件。activate で消すのは `sauna-itta-` 接頭辞のキャッシュだけ。方針を変えたら静的キャッシュのバージョンを上げる。
- 静的キャッシュは保存のたびに `trimCache` で `MAX_STATIC_RUNTIME_ENTRIES` まで削る。先読み資産は `isPrecachedRequest` で除外しているので、追加するときは `PRECACHE_ASSETS` / `OPTIONAL_PRECACHE_ASSETS` のどちらかに入れる。
- 統計画面は `OPTIONAL_PRECACHE_ASSETS` で `Promise.allSettled` により先読みし、必須の `cache.addAll` へ混ぜない。
- `TileLayer` には `crossOrigin="anonymous"` を付ける（opaque 応答はキャッシュされない。opaque を保存する方向で直さない）。
- 非同期のキャッシュ書き込みはイベント寿命に結び付ける（裏の更新は `event.waitUntil()`、初回の `cache.put()` は `respondWith()` の Promise 内で `await`）。

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.
