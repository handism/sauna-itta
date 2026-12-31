# sauna-map 規約（状態管理・コンポーネント・表示）

`frontend/src/components/sauna-map/` 配下の編集時に読み込まれます。CSS・アクセシビリティは `frontend/src/AGENTS.md`、全体方針はルートの `AGENTS.md` を参照してください。書き方はルートの「規約の書き方」に従います。

## 1. 状態管理（`context/`）

- **専用フックを個別に使う**: `useSaunaUI` / `useVisitsData` / `useVisitsStatus` / `useVisitsActions` / `useVisitFiltersContext` / `useSaunaEditorState` / `useSaunaEditorActions` / `useSaunaEditorForm` / `useSaunaMapState`、操作だけなら `useSaunaUIActions` / `useVisitFilterActions` / `useSaunaMapActions`、状態だけなら `useSaunaMapStateValue`、画面幅だけなら `useSaunaViewport`。複数 Context を束ねるフック（旧 `useSaunaMap` / `useSaunaVisitsData` / `useVisitsCRUD` / `useSaunaEditor`）は復活させない（全消費側が再レンダリングされる）。
- **Provider 間も最小の Context だけ購読**: `VisitsCRUDProvider` → `useSaunaUIActions`、`EditorProvider` → `useSaunaViewport` + `useSaunaUIActions` + `useVisitFilterActions`、`MapStateProvider` → `useSaunaViewport` + `useSaunaUIActions`。
- 操作関数だけ使う消費側（`MapStateProvider` / `VisitList` / `DesktopSidebar` は `useSaunaEditorActions`、`VisitForm` は `useSaunaMapActions`）は `useSaunaMapState` を購読しない。
- `SaunaMapLayer` は `useSaunaUI` を購読しない（トースト1件で地図全体が再描画される。`SaunaMapLayer.test.tsx`「does not re-render the map when a toast is shown」）。
- Provider の入れ子は `SaunaMapContext.tsx` の `SaunaMapProvider` に一本化（`UIProvider` → `VisitsCRUDProvider` → `VisitFiltersProvider` → `EditorProvider` → `MapStateProvider`）。まとめるだけの中間ファイルを作らない。
- **訪問データは `visits` / `status` / `actions` の3 Context**: `useSaunaVisits` が `{ visits, status, actions }` を組み立てて `useMemo` で安定させ、Provider は渡すだけ。操作関数は `visits` に依存させず、更新・履歴削除は対象の `SaunaVisit` を受け取り、インポートの重複判定とエクスポートは `getVisits()`（ref）から読む。`SaunaMapContent` は `useVisitsData` を購読しない（`SaunaMapContext.test.tsx`「記録が変わっても VisitsStatus / VisitsActions の参照が変わらないこと」）。
- 絞り込み結果・フィルター・統計は `useVisitFiltersContext`。CRUD だけの画面はフィルターを購読しない。
- **入力中のフォーム値は `EditorFormContext`（`useSaunaEditorForm`）**: `form` / `setForm` / `imageUploading` を EditorState へ戻さない。`useVisitForm` の `handleSubmit` は `formRef` から読み、`useEditorState` の操作関数は `useCallback` で安定させる（`SaunaMapContext.test.tsx`「フォーム入力で EditorState / EditorActions の参照が変わらないこと」）。
- `/?tag=` は `useVisitFilters` の `getInitialFilters()` が `selectedTag` の初期値として読む（地図は `ssr: false` なので `window` 参照可）。
- `/?view=list` / `/?view=add`（統計の下部ナビから。`utils/mobileTab.ts`）は `MapStateProvider` が1回だけ処理して URL から外す（残すと再読み込みで開き直す）。モバイルだけに効く。
- **選択（`selectedId`）＝施設の詳細を開くこと**: `useMapViewState` の reducer が選択・地図の移動先・シート位置・戻り先（`returnSnap`）をまとめて持つ。開くのは `handleSelectVisit`、閉じるのは `handleCloseDetail` だけを使い、片方だけを変える操作を足さない。
- `/?id=` は `useSelectedVisitUrl` が選択と同期する。開くとき `pushState` は1回だけで、別の施設へ移るときは `replaceState`、閉じるときは自分が積んだ履歴なら `history.back()`、直接開いた URL なら `replaceState`（ブラウザの「戻る」で詳細だけを閉じるため。`useSelectedVisitUrl.test.ts`）。
- **編集の開始・終了とシート位置は `MapStateContext` 経由**: `handleEditVisit` / `handleCancelEditing` / `handleEditingFinished` を使い、`VisitForm` から `cancelEditing` を直接呼ばない。保存完了は `handleSubmit(e, handleEditingFinished)` の完了コールバックで伝える（戻すとモバイルでシートが `full` のまま残る）。編集していた記録があれば、終わったらその詳細へ戻る。
- **入力を失う操作は確認を通す**: フォームを閉じる・別の画面へ移る操作は `MapStateContext` の `discardInputThen()` を通し、`hasUnsavedInput()` が真なら `openDiscardConfirm()` で尋ねる（統計へのリンクは `SaunaMap` の `handleNavigateToStats`）。未保存かは `isFormChanged()` で開いたときの内容と比べ、場所を選んだだけの新規登録と自動で補ったエリアは数えない。保存済みの内容に合わせてフォームを直すときは `setForm` でなく `syncFormWithSaved()` を使う。
- **セッション確認と初回読み込みは `useVisitSession`**（地図の `useSaunaVisits`・統計の `useStatsData` 共通）。localStorage の先読み（`useInitialVisits(seedFromStorage)`）は Repository の `dataSource` で決め、`DATA_SOURCE` を別に参照しない。
- `useVisitSession` は初回読み込み・再読み込み・セッション再取得で世代を共有し、最新の操作だけが状態を反映する。ログアウト後のリセットとアンマウントで古い取得を無効化し、無効化された `reload` は `false` を返す。
- `saving` は実行中の更新系の件数（`pendingMutations > 0`）から求める（真偽値だと並行操作で早く `false` に戻る）。
- **保存失敗のトーストは `runMutation` だけが出す**: `useVisitCrud` で失敗トーストを足さない（後勝ちで原因がすり替わる。`useVisitCrud.test.ts`「トーストを重ねないこと」）。成功通知だけ呼び出し側で出す。
- `VisitFormView` はマウント時と `editingId` 変化時にスクロール領域の `scrollTop` を 0 に戻す。場所の選択状態は見出し直下の `.location-status` で示し、デスクトップでは地図側に案内バーを出さない（`MobilePinHint` はモバイルの場所選択中だけ）。
- **写真の圧縮結果は開始時のフォームにだけ反映**: `handleImageFile` は世代（`imageRequest`）を控え、フォーム差し替え（`replaceForm` を通す `startEditing` / `startNewVisit` / `cancelEditing`）・写真削除・次の圧縮で世代を進め、変わっていれば結果もエラーも捨てる。フォーム全体を差し替える処理は必ず `replaceForm` を通す。
- **訪問履歴の削除は `ConfirmModal` で確認してから**（`VisitHistorySection`）。削除後にフォームを残った最新履歴へ揃えるのは「前回の記録を修正」中に最新を消したときだけ（`useVisitCrud` の `handleDeleteHistoryEntry`。それ以外で揃えると未保存の入力が上書きされる）。

## 2. 構成・ユーティリティ

### コンポーネント
- `VisitList` / `VisitForm` / `DesktopSidebar` / `ShareModal` は Context から集めて `*View` へ渡すだけのコンテナ。`Partial<...ViewProps>` で props を上書きする方式を復活させない。テストは `*View` を描画する。
- PC（`DesktopSidebar`）とモバイル（`BottomSheet` / `MobileNavBar`）の責務を分ける。`MOBILE_BREAKPOINT = 768` は「768px 未満がモバイル」で、CSS は `max-width: 767px` / `min-width: 768px`。
- 「…」メニューの本体は `AppMenu` の1つで、デスクトップは `SidebarHeader`、モバイルは `MobileMenu`（一覧の見出しの右端。`VisitList` が `menu` に渡す）から使う。項目は `AppMenu` に足し、テーマの切り替えはモバイルだけに出す（`themeToggle`）。
- `MobileMenu` の外側を覆う `.list-menu-backdrop` は `mobileMenuRef` の中に置く（外に出すと閉じるタップが下の行へ届く。`MobileMenu.test.tsx`）。
- ボトムシートの1段移動（タップ・↑↓・フリック）は `SNAP_ORDER` / `stepSnap()` に集約し、端では `onSnapChange` を呼ばない。詳細を開いている間、下部ナビは `returnSnap`（閉じたら戻る画面）を選択中にする。
- 有効な絞り込み条件は `QuickFilterChips` に並べ、個別に解除できるようにする。デスクトップのクイックフィルターは満足度4以上と最頻の地域・タグを各1件だけ出す。モバイルは `activeOnly` で有効な条件だけにし、無ければ行ごと出さない（検索語とステータスはすぐ上で見えるので並べない）。詳細フィルターの入口は `FilterToggleButton` だけにし、全地域・全タグを名前付きの select から選べる。候補に無い選択済みの値も消さない。表示エリアの絞り込みはチェックボックス（`.bounds-toggle`）にする。
- `components/common/` は1ファイル1コンポーネントで、利用側は個別ファイルから import する（`common/index.ts` は地図専用モジュールも再エクスポートするため一覧・フォームから経由しない）。
- `VisitCompactItem` / `VisitCardItem` は `components/list/visitItem.ts` の `VisitItemProps` / `areVisitItemPropsEqual` を共有する。
- テーマは `hooks/useTheme.ts` の1本。静的プリレンダリングされる統計ページは `useTheme({ deferred: true })` で始め、クライアント初期化と同時に `syncFromStorage()` を呼ぶ（ちらつき防止）。

### ユーティリティ（`utils/`）
- 純粋関数は `utils/` に置き単体テストを書く。履歴操作は `visitHistory.ts`、localモードの保存値の復元は `savedVisits.ts`、統計は `visitStats.ts`。
- `utils/` 内同士は個別ファイルから import する（`"../utils"` 経由は循環 import で `undefined` になる）。
- 専用関数を使い、同じ処理を書き直さない:

| 用途 | 使う関数 |
| --- | --- |
| タグ文字列の分解（`,`・`，`・`、`、重複除去） | `form.ts` の `toNormalizedTags()` |
| 緯度経度の範囲判定 | `geo.ts` の `isInBounds()` |
| 検索（過去の履歴のコメントも対象） | `search.ts` の `createSearchRegex()` / `matchesSearchKeyword()` |
| 保存ボタンを止める理由 | `form.ts` の `getSubmitBlockedReason()` |
| ステータス判定（`visit.status ?? "visited"` を書かない） | `visitStatus.ts` の `getVisitStatus()` / `isVisited()` / `isWishlist()` |
| 訪問回数 / 回数順位 | `visitHistory.ts` の `getVisitCount()` / `visitStats.ts` の `rankVisitsByCount()` |
| タグ集計 | `visitStats.ts` の `countTags()` |
| 今日・N日前（UTC ではなくローカル日付） | `date.ts` の `getTodayDate()` / `getDateDaysAgo()` |
| localStorage の読み書き（例外を握る） | `storage.ts` の `readStorage()` / `writeStorage()` |

- `vitest.config.ts` の `TZ=Asia/Tokyo` を外さない（日付関数のテストが CI の UTC で落ちる）。
- `writeStorage()` の戻り値は保存成否（容量超過の通知に使う）。読めないときの既定値は `readStorage(key, onErrorValue)` の第2引数で渡す。
- **最新履歴の本体への写しは `syncLatestFromHistory()` だけ**: 本体の `date` / `comment` / `rating` / `image` は履歴末尾の写し。`createNewVisit()` / `buildHistoryUpdate()` / `normalizeVisits()` / `getVisitsWithRemovedHistory()` が共有し、フォームからの履歴1件は `buildHistoryEntry()` で作る。履歴は日付の昇順（同日は追加順）に並べてから写す（apiモードの `order(:visited_on, :created_at)` と揃える）。「前回の記録を修正」で書き換える履歴は `id` を引き継ぐ。訪問回数は第2引数で渡し、履歴削除の経路だけ渡さない（残件数に揃える）。

### localモードの保存値
- `loadSavedVisits()` は保存があれば保存側だけを返す。同梱JSON（`src/data/sauna-visits.json`）を連結しない（`savedVisits.test.ts`）。同梱JSONの zod 検証は保存が無い／読めないときだけ。
- **読めなかった保存値を捨てない**: 検証に通らない要素は `unreadable` として生の値のまま返し、`LocalVisitRepository.persist()` が末尾へ書き戻す（件数は `useSaunaVisits` がトーストで伝える）。保存値全体が壊れているときも生の値を `unreadable` の1要素にする。
- **`LocalVisitRepository` は保存値をキャッシュしない**: 更新系は毎回 `load()` してから変更を当てる（別タブの保存を上書きしないため）。localモードの `useSaunaVisits` は `storage` イベントで `reload()` する。履歴削除は `findHistoryEntryIndex()`（ID、無ければ日付・感想・評価・写真の一致）で保存値の位置を探し直し、無ければ `not_found`、残り1件なら `last_history` で失敗させる。

### 表示
- 日付は `formatDisplayDate()`（カード・削除確認）／`formatShortDate()`（コンパクト行・詳細・履歴一覧・シェア画面）を通し、`<time dateTime={保存値}>` で包む。
- **行きたい記録**: 日付を出さない（`VisitMetaInfo` に `isWishlist` を渡す。シェア画面も同じ）。評価は `getDisplayRating()` を通して 0 にする（保存値は変えない）。満足度の絞り込み（`minRating`）と満足度順も `getDisplayRating()` を使う。タグは `getDisplayTags()` で「行きたい」を外す（文言の出所は `WISHLIST_LABEL`）。
- `RatingStars` の `showUnrated` は行った記録のカード・詳細だけに付ける（行きたい・コンパクト行には付けない）。
- 日付を使う並び替えは `useVisitFilters` の `compareByVisitDate()` を通し、行きたい記録を行った記録の後ろへまとめる（日付を画面に出さないため）。
- 一覧のタグを押したら `filters.selectedTag` を設定する（`search` に入れない）。
- コンパクト行: 1行目は施設名だけ（最大2行。星は12px）、エリアと「N回 · 最終 日付」は2行目の `.sauna-compact-meta`（省略するのはエリアだけ）。モバイルは行を低く保つため2段に収め（359px 以下だけ回数・日付を次の行へ）、星は「★5.0」、「最終」と1回だけの「1回」は `.sauna-compact-mobile-hidden` で画面から省く。右列 `.sauna-compact-side-info` は行ったなら星、行きたいなら `WishlistChip compact`、右端に `.sauna-compact-chevron`（389px 以下では出さない）。行は展開せず、押すと詳細を開く。
- **施設の詳細**（`components/detail/VisitDetail.tsx`）: `DesktopSidebar` / `BottomSheet` の `detail` に渡し、一覧を残したまま上に重ねる（一覧の絞り込みと位置を保つため。下の一覧は `inert`）。履歴は最新を除いて新しい順に全件出し、過去の訪問の編集・削除は置かない（削除は編集フォーム）。
- 一覧カードも押すと詳細を開く。経路・また行った・以前の訪問は詳細だけに置く。エリアと満足度は `.sauna-card-summary` の1行にまとめる。
- 一覧カードのコメントは `VisitComment`（3行で省略し、あふれたときだけ「続きを読む」）、詳細は省略せず全文、写真の拡大は `VisitImagePreview` を通す。`sanitizeImageUrl()` は1レンダー1回。
- `sanitizeImageUrl()` は `data:` を先頭の正規表現だけで判定し `new URL()` に通さない（1MB の Base64 を走査しない）。SVG は `SAFE_DATA_IMAGE` から除外する。
- **アップロード可能な形式と表示可能な形式を分ける**: 受け付ける形式は `apiLimits.json` の `allowedImageMimeTypes`（`ALLOWED_IMAGE_MIME_TYPES`）が唯一の出所で、`<input accept>`（`IMAGE_INPUT_ACCEPT`）と `isAllowedImageFile` の両方がここから導く（ドラッグ&ドロップに accept は効かないので判定を省かない）。`SAFE_DATA_IMAGE` は保存済みの値（`image/jpg` / `image/bmp` を含む）を表示するために広く取る。

### 登録フォーム
- `VisitFormView` は `FormSection` で「場所」→「記録の内容」→「タグ」→「これまでの訪問」（編集時のみ）の順。サウナ名は場所の直後、ステータスで出し分ける項目は「記録の内容」の中に置く。
- 新規登録では満足度・感想・写真・タグを「詳しく記録する（任意）」の `details` に入れて閉じておき、編集時は開いて始める（閉じても値を保持）。行った日の必須、行きたい時の写真非表示、保存時のタグ確定は維持する。
- 「新しい訪問を追加／前回の記録を修正」は `.segmented` の `HistoryAppendField` で示し、`withAppendHistory()` を通す（追加では前回の写真を外し、修正へ戻して写真が空なら前回の写真に戻す）。「保存のしかた」は保存済みステータスが「行った」の記録だけに出す（`editingStatus`）。
- 満足度は `role="radiogroup"` + `role="radio"`（`aria-checked` は選んだ星だけ）で、矢印キーで上下し、選択中の星をもう一度押すと 0 に戻す。
- **入力不足の保存ボタンは押せる状態で案内**: 場所・サウナ名が足りないとき（`getSubmitFixTarget()`）は `aria-disabled` にし、押されたら足りない箇所へ案内する（場所は先頭へ戻して `.location-status.is-attention`、サウナ名はフォーカス）。`disabled` は保存中・画像処理中だけ。場所の未選択の理由は `hideBlockedReason` で `.sr-only` にする。
- 「また行った」（`common/RevisitButton.tsx`）は `onEdit(visit, { revisit: true })` で開き、`toRevisitFormState()` で今日・空の感想と評価・追加の状態にする。施設の詳細で塗りのボタンはこれだけ。
- **場所の選び直し**: モバイルのフォームは地図が隠れるので、`.location-status` の「場所を変更」→ `startRepick()` で入力を残したまま場所選択へ戻す。やめたら `cancelRepick()` で元の場所のままフォームへ戻す（`handleCancelEditing` を呼ぶと入力が消える）。下部ナビの「追加」は `startCreateFromNav()` を通す（入力中は選び直し、それ以外は今日の日付の新しいフォーム）。
- **検索欄の折りたたみ**: 新規登録で場所を選んだ後は `LocationSearchField` を出さない。デスクトップは `.location-status` の「検索で変更」で開き直し、選び直したらまた畳む（モバイルは「場所を変更」の先に検索がある）。編集では検索が場所を変える唯一の手段なので常に出す（`VisitForm.test.tsx`）。
- `useAreaFromLocation` は新規登録中かつ `canAutoFillArea()` のとき（エリアが空か、自動で補ったまま別の場所を選び直した）だけ、場所の選択から `AREA_LOOKUP_DELAY_MS` 待って `reverseGeocodeArea()` で補う（最後の1回だけ送る、入力し始めたら取り消す）。接続先は `NEXT_PUBLIC_GEOCODING_ENDPOINT` の `/search` を `/reverse` にしたもので、`/search` で終わらなければ行わない。
- タグ候補は `getTagSuggestions()`（よく使うタグ → `PRESET_TAGS`、`TAG_SUGGESTION_LIMIT` 件、「行きたい」除外）を `VisitForm` が計算して渡す。
- **地点検索（公共 Nominatim の利用方針）**: `LocationSearchInput` は検索ボタンか Enter でだけ `searchLocation()` を呼ぶ（デバウンス検索にしない）。1秒のクールダウンと同一語句のキャッシュを維持し、`User-Agent` は付けない（禁止ヘッダ）。`AbortError` だけ空配列にし、他の失敗は再送出する。応答は `NominatimRawResultSchema` で検証し、座標が不正な結果を除く。

### 地図
- `InitialViewFitter` は最初の読み込み時に1回だけ、絞り込み前の全件へ `fitBounds` する（覆われた分は `mapInsets.ts` の `getCoveredWidth()` / `getCoveredHeight()` / `getControlsBottom()`。ディープリンクで移動する予定なら `skip`）。`MapContainer` は `zoomSnap={0.25}`。
- **結果の範囲への移動**: 絞り込んでも地図は自動で動かさず、結果のピンが1つも見えていないときだけ `FitResultsControl` のボタンを出す（出す条件は `SaunaMapLayer` の `canFitResults`。絞り込みで件数が減っていないとき・表示エリアで絞っているとき・詳細やフォームを開いている間は出さない）。見えている範囲の判定と余白は `mapInsets.ts` の `hasVisiblePin()` / `getVisibleAreaPadding()` を使う。
- `VisitMarkers` は選択中・編集中だけクラスタの外に置く。行きたいを含むクラスタは `isWishlistIcon()` で判定して緑の星（`.sauna-cluster-wishlist`）を付け、キャッシュキーにも含める。`areVisitMarkersPropsEqual` は記録を参照で比べる（`id`・座標だけだと編集が反映されない）。
- クラスタにまとめる範囲は `getClusterRadius()`。初期表示は小数ズームで間隔が最大 0.7 倍に縮むため、クラスタの直径（42〜50px）まで狭めない（丸が重なって件数が読めなくなる）。
- クラスタは自前の `MarkerClusterGroup.tsx`（`leaflet.markercluster` 2 を `@react-leaflet/core` で包む）を使い、`react-leaflet-cluster` を戻さない（1.x のグローバル前提）。読み上げ名は `getClusterLabel()` を `clusterLabel` に渡す（既定は英語。`MarkerClusterGroup.test.tsx`）。
- 選択時は `SELECT_ZOOM`（13）まで寄せる（拡大済みなら縮小しない）。モバイルは右上の操作ボタンとシートに挟まれた範囲の中央（`mapInsets.ts` の `getVisiblePinY()`。シートは移動中なので実測せずスナップ位置のクラスから求める。高さは `mapInsets.test.ts` が CSS と照合）に置く。デスクトップはサイドバーが覆う幅の半分だけ中心をずらす（折りたたみ中・モバイル・半分以上覆う狭い画面は除く）。
- 記録のピンに吹き出しは付けず、押すと詳細を開く。吹き出しが無いと Leaflet は Enter を click に変えないので、`VisitMarkers` の `keydown` で Enter／スペースを受ける（`VisitMarkers.test.tsx`）。入力中（`isAdding`）はピンの選択を無効にする。
- `SelectedLocationFocus` は選んだ場所が表示範囲外のときだけ `flyTo` する。
- モバイルの場所選択中は `MobileLocationPickHint`（`SaunaMap.tsx`）が案内バーの下に `LocationSearchInput` を出し、`fillFormFromPlace()` → `handleLocationSelect()` で進める。フォーム値を購読するのでこの小さなコンポーネントに閉じ込める。`role="status"` は `.pin-hint-main` だけに付ける。
- 一覧のリスト／カードの選択はデスクトップ（`sauna_itta_view_mode`）とモバイル（`sauna_itta_view_mode_mobile`）で別々に保存する。

### 統計画面
- 並びはサマリー → 月別訪問数・満足度分布 → 訪問カレンダー → ホームサウナ・TOP 5 → タグ → 都道府県。
- 平坦化（`flattenVisitHistory()` → `visitedEntries`）と順位付け（`rankedVisits`）は `useStatsData` で1回だけ行い、各カードは `FlatVisitHistoryEntry[]` / `RankedVisit[]` を props で受け取る。平均満足度は `stats.avgRating` が唯一の出所。
- 年の絞り込み: `useStatsData` は `filterVisitsByYear()` で絞ってからすべての集計へ渡す（行った記録はその年の履歴に作り直し `visitCount` は数えない、行きたいは残す）。選択肢は `getVisitYears()`、`YearFilter` は `role="group"` + `aria-pressed`（年が1つなら描画しない）。選んだ年が無くなったら全期間へ戻す。
- 空状態は `StatsEmptyState`（0件は `variant="none"`、行きたいだけは `variant="wishlistOnly"` で空状態＋サマリー＋タグクラウドだけ）。
- グラフの配色・ツールチップは `chartTheme.ts` の `getChartColors()` / `getTooltipStyle()`、空データは `ChartEmptyState`。全データを兄弟の `.sr-only` テーブルにも出す（`role="img"` の内側に置かない）。
- 満足度の色は `getChartColors(theme).rating` のアンバーの明度段階（`chartTheme.test.ts`）。`RatingDistributionChart` は ★5〜★1 の凡例（`aria-hidden`）を出し、小数の評価は四捨五入して数える。
- 月別訪問数は `getMonthlyVisitCounts()` で 0 件の月も埋め、目盛りは `getMonthTicks()` / `formatMonthTick()`、0件の月を含む平均を `ReferenceLine` と `aria-label` に出す。棒は `barCategoryGap="30%"`・`maxBarSize={28}`。
- 訪問カレンダー: 上に `VisitHeatmap`（`buildVisitHeatmap()`、直近53週。年選択時はその年末の週が右端、今年は最終訪問日まで）、下の `.calendarBody` にカレンダーと `MonthVisitList`（`getVisitEntriesInMonth()`）。初期表示は最終訪問月（`getLatestVisitDate()`、`page.tsx` は `key` に年を渡す）。選んだ日は `pickedDay` で持つ（`date` で判定しない）。`locale="ja-JP"` を指定し、`activeStartDate` は年・10年表示への切り替えでも更新する。ヒートマップの段階クラスは `LEVEL_CLASS` から引き、マスの大きさは固定値で書く（`tokens.test.ts` の検査のため）。
- 回数の順位は `REPEAT_VISIT_MIN_COUNT`（2）回以上の施設だけで付ける。該当が無いとき `HomeSaunaCard` は条件の案内、`TopSaunasCard` は `sortRankedByRating()` の満足度順に切り替える。`HomeSaunaCard` は上から詰め、`.homeSaunaFooter` だけ `margin-top: auto`。
- サマリー: 「記録期間」は `formatPeriodLength()` を主の値にし範囲は `.statNote`。延べ回数には `repeatVisitedCount` を添え、施設カードは「行った施設」の数を主にして行きたいは `.statNote`。`.statCard` は `justify-content: flex-start`。都道府県が判定できず 0 のときは「-」。
- 都道府県制覇は `PREFECTURES`（JIS順）で47件すべてを並べ（`comparePrefectures()`）、未訪問は破線、制覇率は `role="progressbar"`。1024px 以上は `PREFECTURE_TILES` で日本地図の形に配置し（`geo.test.ts`「重ならない位置」）、接尾辞は `splitPrefectureSuffix()` で見た目だけ隠す。`PREFECTURE_REGIONS` ごとの制覇数を並べる。
- タグクラウドは `TAG_CLOUD_INITIAL_COUNT` 件だけ出し、残りは「すべて表示」。1回だけのタグは `.tagPillRare`。

## 3. パフォーマンス

- 訪問リストは `INITIAL_RENDER_COUNT` 件から `IntersectionObserver` で `CHUNK_SIZE` ずつ増やす。描画件数はレンダー中に導出し、effect で `setState` しない。選択中へのスクロール（`useIncrementalList`）は `selectedId` の変化だけで行い、依存配列に `visibleCount` を入れない。選択を外しても描画件数を縮めない（詳細から戻ったときに一覧の位置が変わる）。

## 4. インポート・エクスポートの層

- `utils/visitImport.ts`: 検証・重複除外・正規化・画像URL除外・チャンク分割・結果型・エラー型。React とファイル入出力に依存させず、利用側は直接 import する。
- `services/visitImportExport.ts`: ファイル読み込み・取り込み・再読み込み・Blob URL のダウンロード。進捗は件数のコールバックで返し、トーストや React に依存させない。
- `hooks/useVisitImportExport.ts`: 処理中状態・input の ref・操作関数の安定化・通知だけ。既存記録はファイル検証後に `getVisits()` で取る。確定件数・重複スキップ・再読み込み失敗・画像URL除外の通知を維持し、写真を外した／変換できなかった注記は追加0件のトーストにも付ける。
