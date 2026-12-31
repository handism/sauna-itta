# フロントエンド規約（CSS ＆ アクセシビリティ）

`frontend/src/` 配下の編集時に読み込まれます。状態管理・コンポーネント構造は `frontend/src/components/sauna-map/AGENTS.md`、全体方針はルートの `AGENTS.md` を参照してください。

## 1. CSS トークン（`styles/tokens.test.ts` が地図CSSと `stats.module.css` / `stats-shell.module.css` を静的検査）

意図的な例外は同テストの許可リスト（`SHARED_ON_PURPOSE` / `ALLOWED_LITERALS` / `IGNORED_PREFIXES` / `CONTENT_BREAKPOINTS`）に理由付きで追記します。

- レイアウト値・色・z-index は `styles/base.css` のトークンを使う。`var(--foo)` は定義を確認し、`var(--foo, #hex)` のフォールバックは書かない。
- 色トークンは `:root` と `.light-theme` の両方に定義する。グラデーションの2色目もトークン化する（`--accent-water-deep` など）。
- 面に重ねる色は `--overlay-subtle` / `--overlay-hover`（`rgba(255,255,255,…)` を直書きしない）。`--glass-hover` の上に `color: #fff` を固定しない。
- エラーは面に `--error`、文字に `--error-text`。「行きたい」は面・アイコンに `--accent-wishlist`、文字に `--accent-wishlist-text`。
- 文字サイズは `--text-xs`〜`--text-3xl`（12/13/14/16/18/20/24px）だけ。12px 未満の段階を足さない。インラインスタイルもトークンを使う（Recharts の SVG 目盛りは対象外）。
- 太さは 400 / 600 / 700 だけ（インラインの `fontWeight` も）。
- 影は `--shadow-sm`〜`--shadow-xl`、下端からせり上がる面は `--shadow-up`、地図のマーカー・クラスタは両テーマ共通の `--shadow-marker-*`。発光（`--primary-glow`）は影の後ろに並べる。
- CSS のクラス名はコンポーネントに存在する綴りにする。条件付きクラスは `utils/classNames.ts` の `cx("a", cond && "b")` で組み立てる。
- 要素セレクタ（`span` / `div`）で文字色を固定しない（`html` / `body` から継承させる）。
- トグルの活性クラスは `is-active` に統一する。地図コントロールは `MapControlButton` の `active` で `is-active` と `aria-pressed` を付ける。
- 統計画面のページ背景・ヘッダー・空状態は `stats-shell.module.css`、カードと可視化は `stats.module.css` に置く。

## 2. レイアウト

- **タッチターゲット**: 最低 24px、モバイル（`max-width: 767px`）は 44px 以上。44px の保証は各 CSS ファイル末尾の `@media (max-width: 767px)` ブロックにまとめ、新しい小さな操作要素は対応するブロックへ追記する。モバイル境界は全画面で 767px。
- **スクロール領域の固定要素**: `.form-actions` は `position: sticky` で、`bottom` を `.sidebar-content` / `.bottom-sheet-content` の `padding-bottom` ぶん負にしている（余白を変えたら揃える）。`.sauna-search-sticky` は `.sauna-list` の直下に置き（包むと固定されない）、`top` と左右の負マージンは同じ余白に合わせる。詳細フィルターとチップは固定に含めない。
- **不透明にする面**: `.sidebar-content`・`.bottom-sheet`・`.mobile-nav-bar`・`.form-actions` は `--glass-heavy` の下に `--background` を敷く。
- `.sidebar-content` は一覧表示中（`:has(> .sauna-list)`）だけ下端 1.5rem を `mask-image` でフェードする。`.sidebar` の `box-shadow` は `--shadow-xl` だけ。
- モバイルの `.bottom-sheet--half`（60vh）で記録が数件見えるよう、一覧上部の操作部の高さを保つ（行を足すならアイコンだけに畳めないか検討。`.view-mode-label` はモバイルで非表示）。
- **クイックフィルターの横スクロール**: `scrollbar-width: thin` を維持し、モバイルは `.quick-filter-scroll-hint`（矢印だけ、`position: absolute` + `pointer-events: none` で右端に重ねる）、デスクトップは `.quick-filter-container::after` のフェード（不透明な色＋`mask-image`）だけで示す。下の余白は `.quick-filter-container` 側に持たせる。
- **サイドバーのヘッダー**: デスクトップはタイトルと操作を2段にし、主操作は「記録する」の文字付き（`.sidebar-action-btn--primary`、塗りはこれだけ）。入力中も消さず `disabled` で中立色にする。モバイルは文字を隠して 44px を保ち、読み上げ名は用途の分かる文言にする。統計への入口は `.sidebar-action-btn--labeled`。折りたたみボタンは右端。操作を足すときははみ出さないか実ブラウザで確認する。
- 新規登録のフォーム下端は `:has(> .form-actions-secondary--single)` で保存とキャンセルを1行に並べる。
- **施設の詳細の重ね方**: `.visit-detail` は `.panel-body` の中で一覧へ `position: absolute` で重ねる。一覧側には `isolation: isolate` を付ける（外すと固定した検索欄が詳細の上に出る。`e2e/mobile.spec.ts`）。半分の位置では `--sheet-height` を使って `bottom` を画面内まで引き上げ、下端の操作を見える範囲に収める。
- ボトムシートの「N件表示中」（`.bottom-sheet-summary-badge`）は `min` のときだけ出し、詳細を開いていれば件数の代わりに施設名を出す（長い名前は省略）。
- 下部ナビはマップ・一覧・追加・統計の4項目だけ（詳細フィルターは `FilterToggleButton`）。統計画面は同じファイルの `StatsMobileNavBar` を使い、中身は `NAV_CONTENT` を共有する。`.mobile-nav-item--add` は常に不透明。
- 統計の `StatsHeader` はモバイルで「マップに戻る」を出さず（下部ナビの「マップ」と重なる）、`.main` の下端に下部ナビ分の余白を取る。`h1` に `word-break: keep-all` と `text-wrap: balance`。TOP 5 の「地図で見る」はモバイルでアイコンだけにし、文言は読み上げに残す（`.mapJumpLabel`）。
- 統計画面でスクロールするのは `body` だけにし、`body.allow-page-scroll` の `position: relative` を外さない（`position: absolute` の隠し文字がはみ出し、`html` にも空のスクロールができる。`e2e/local.spec.ts`）。
- `.glassCard` は情報表示用で hover の浮上を付けない（対話要素だけに反応を付ける）。

## 3. 見た目の決めごと

- **ボタンの強弱**: 塗りは主役の操作だけ（サイドバーの新規登録、施設の詳細の「また行った」 `.revisit-btn--primary`）。押せない `.btn-primary` と `.location-search-submit:disabled` は中立色（`--overlay-hover` + `--text-muted`）。`aria-disabled` の保存ボタンは `--primary` の枠＋`--overlay-subtle` の面＋`--foreground` の文字。`.map-cluster-control-btn.is-active` はアイコンの色だけ。選択中の印（`.status-tab` / `.chip-btn` / `.preset-tag-chip` / 年の切り替え / `.segmented-btn--visited` など）とホバーは塗らず、`--primary` を 18% ほどに薄めた面＋枠＋`--foreground` の文字にする（`tokens.test.ts`）。リスト／カードの切り替えは中立色の面にし、アイコンだけ `--primary`。統計の「地図で見る」は枠線。一覧の編集と詳細の「ここへ行く」は枠線。
- コンパクト行の編集ボタンは `(hover: hover)` かつデスクトップ幅のときだけホバー・`:focus-within` で現れる（`opacity` で隠す）。タッチ端末では常に出し、`.sauna-card-edit-btn.compact-edit-btn` で面と枠を消す。
- 一覧カードはホバーで `transform` しない。写真は `sauna-img-preview-btn--cover` でカードの先頭に置く。
- `WishlistChip` は星のアイコン。`VisitTagList` は `onSelectTag` があるときだけボタン（`.sauna-tag-btn`）、無ければ `span.sauna-tag`。`.sauna-tag` は `--overlay-subtle` + `--glass-border`。`span.rating-unrated` は `--text-muted`。
- タグ入力（`VisitTagsField`）はチップ（`.tag-input-chip`）＋次の1件の入力欄（`#visit-tags`）。Enter・`,`・`，`・`、` で確定、空欄の Backspace で最後を外し、blur で拾う。`isComposing` 中は区切らない。フォーム値はカンマ区切りの `tagsText` のまま、確定前の1件はローカル state。
- `.form-section-title` は `--text-lg`・`--foreground`。`details` の summary もモバイル 44px 以上。
- クラスタの色は件数で変えない（大きさだけ）。`.sauna-marker-badges` は `align-items: flex-start`、ピルは `--marker-pill-*`。3回以上のピン（`FREQUENT_VISIT_MIN_COUNT`）は `.sauna-marker--frequent`（40px）で、大きさを変えたら `markerIcon.ts` の `iconSize` / `iconAnchor` / `popupAnchor` も揃える。
- `.map-zoom-control` は＋／−を1つのピルにし、モバイルでも出す（WCAG 2.5.1）。
- **地図タイル**: `--map-filter` は `.leaflet-container .dark-map-tiles img.leaflet-tile` に掛ける（レイヤーに掛けない）。同セレクタでタイルを `257px !important` にして重ね、`mix-blend-mode: normal`。ダークは反転＋`saturate(20%)`、ライトは反転せず `saturate(45%)` 程度。どちらも `contrast()` を下げてピンより目立たせない（弱めすぎると地名が読めないので、変えたら広域と街なかの両方を実ブラウザで見る）。
- OSM の帰属表示を隠さない。モバイルは `.map-wrapper:has(.bottom-sheet--min / --half)` で `.leaflet-bottom` を持ち上げているので、シート（54px / 60vh）や下部ナビ（56px）の高さを変えたら揃える。
- ヒートマップ: `.heatmapLevel1` は空のマスとはっきり区別する。`.heatmapWeekdays` の `contain: size` と `.heatmapWeek` の `grid-template-columns: minmax(0, 1fr)` を外さない。
- `calendar.css` の色はアプリのトークンから取り、選択日は薄い面＋枠線。`.react-calendar button { font-family: inherit; }` を維持し、曜日に `text-transform: uppercase` を付けない。
- **フォント**: `--font-main` は `next/font`（Outfit）の `--font-outfit` を参照し、日本語は OS のゴシックへフォールバックする（日本語書体を外さない）。CSS で Web フォントを `@import` しない（オフラインを壊す）。`outfit.variable` は `<html>` に付ける（`layout.test.tsx`）。Leaflet 既定のポップアップ書式は `map.css` で詳細度を上げて上書きしているので、ポップアップに部品を足したら実ブラウザで確認する。

## 4. アクセシビリティ ＆ モーション

- `base.css` のグローバル `:focus-visible` リングを維持し、`outline: none` には代替の可視化を付ける。
- クリック可能な要素は `button` / `a` にし、状態は `aria-expanded` / `aria-pressed` / `aria-current` で公開する。
- **対話要素を入れ子にしない**: 一覧の行は `<h3><button>` で詳細を開き、編集ボタンはその兄弟に置く。`button` の中身は `span` で構成する。
- 排他の絞り込みトグルは `role="group"` + `aria-pressed`（対応する tabpanel の無い `tablist` にしない）。
- `SortSelect` は Listbox パターン（`ul[role="listbox"]` にフォーカス、`aria-activedescendant`、↑↓循環・Home・End・Enter/Space・Escape で戻る・Tab で閉じる）。ハイライトは `.quick-sort-option.is-active`。
- `SidebarHeader` の「…」は Menu Button パターン（`aria-haspopup="menu"` / `aria-expanded` / `aria-controls`、開いたら先頭項目へ、↑↓循環・Home・End・Escape・Tab）。項目を選んだら実行前にトリガーへフォーカスを戻す。
- `label` は `htmlFor` / `id` で紐づけ、ボタン群は `role="group"` + `aria-labelledby`。placeholder をラベルの代わりにしない。
- 操作で変わる件数などは `role="status"` + `aria-live="polite"` で伝える（`VisitListHeader` の `.sr-only`）。
- 飾りのアニメーションを無限に繰り返さない（`pulseRingSelected` は3回）。無限ループはホバー中のピンの波紋・現在地・読み込み中だけ。
- `prefers-reduced-motion` を尊重する。CSS は `base.css` の共通ブロック、JS（`flyTo` / `scrollIntoView`）は `utils/motion.ts` の `prefersReducedMotion()` / `getScrollBehavior()` を通す。
- テーマは初期描画前に `layout.tsx` のインラインスクリプトが `light-theme` を付ける。判定を変えるときは `utils/theme.ts` の `getInitialTheme()` と揃える（保存値が無ければ `prefers-color-scheme`）。

## 5. ビルドモード

- local／api の判定は `frontend/dataSource.ts` の `DATA_SOURCE` を使い、`process.env.NEXT_PUBLIC_DATA_SOURCE` を個別に判定しない。
- 取り込み処理の層（`utils/visitImport.ts` / `services/visitImportExport.ts` / `hooks/useVisitImportExport.ts`）は `components/sauna-map/AGENTS.md` の4章を参照。
