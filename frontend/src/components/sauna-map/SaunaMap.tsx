"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import "leaflet/dist/leaflet.css";

import { ShareModal } from "./components/ShareModal";
import { VisitDetail } from "./components/detail/VisitDetail";
import { VisitForm } from "./components/form/VisitForm";
import { VisitList } from "./components/list/VisitList";
import { ConfirmModal } from "./components/common/ConfirmModal";
import { Toast } from "./components/common/Toast";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import { BottomSheet } from "./components/BottomSheet";
import { MobileNavBar } from "./components/MobileNavBar";
import { DesktopSidebar } from "./components/DesktopSidebar";
import {
  SaunaMapProvider,
  useSaunaUI,
  useVisitFiltersContext,
  useSaunaEditorState,
  useSaunaEditorActions,
  useSaunaEditorForm,
  useSaunaMapState,
  useVisitsStatus,
  useVisitsActions,
} from "./context";
import { CurrentLocation } from "./types";
import { MobilePinHint } from "./components/map/MobilePinHint";
import { SaunaMapLayer } from "./components/map/SaunaMapLayer";
import { ApiAccessGate } from "./components/ApiAccessGate";
import { fillFormFromPlace } from "./utils/form";
import type { GeocodingResult } from "./utils/geocoding";
import { cx } from "./utils/classNames";

/**
 * モバイルの場所選択中の案内。地点検索で選んだときは、登録フォームの検索欄と同じく
 * サウナ名・エリアを補ってから場所を確定する（確定するとフォームへ進む）。
 * 入力中のフォーム値を購読するため、画面全体の親（SaunaMapContent）から切り離している。
 */
function MobileLocationPickHint({ onCancel }: { onCancel: () => void }) {
  const { selectedLocation } = useSaunaEditorState();
  const { handleLocationSelect, cancelRepick } = useSaunaEditorActions();
  // 場所を選んだ後にここへ来るのは、フォームの「場所を変更」からだけ
  const isRepicking = selectedLocation !== null;
  const { setForm } = useSaunaEditorForm();

  const handleSelectSearchResult = (result: GeocodingResult) => {
    setForm((prev) => fillFormFromPlace(prev, result));
    handleLocationSelect(result.lat, result.lng);
  };

  return (
    <MobilePinHint
      onCancel={isRepicking ? cancelRepick : onCancel}
      onSelectSearchResult={handleSelectSearchResult}
      isRepicking={isRepicking}
    />
  );
}

function SaunaMapContent() {
  const [currentLocation, setCurrentLocation] = useState<CurrentLocation | null>(null);

  const {
    isMobile,
    mounted,
    theme,
    isDeleteConfirmOpen,
    closeDeleteConfirm,
    isDiscardConfirmOpen,
    openDiscardConfirm,
    closeDiscardConfirm,
    confirmDiscard,
    toast,
    clearToast,
  } = useSaunaUI();

  const { filteredVisits } = useVisitFiltersContext();
  // 記録本体（useVisitsData）は購読しない。ここは画面全体の親なので、記録が 1 件変わる
  // たびに再レンダリングされると子の比較コストまで毎回かかる
  const { dataSource, loading, authenticated, csrfToken, loadError } = useVisitsStatus();
  const { reload } = useVisitsActions();

  const { isAdding, isMobilePickingLocation } = useSaunaEditorState();
  const { confirmDelete, hasUnsavedInput } = useSaunaEditorActions();
  const router = useRouter();

  const {
    snapPosition,
    returnSnap,
    setSnapPosition,
    selectedVisit,
    handleCancelEditing,
    handleSelectMobileTab,
  } = useSaunaMapState();

  // 統計は別のページなので、移ると入力が消える。下部ナビのほかの項目と同じ確認を通す
  const handleNavigateToStats = (event: { preventDefault: () => void }) => {
    if (!hasUnsavedInput()) return;
    event.preventDefault();
    openDiscardConfirm(() => router.push("/stats"));
  };

  // 編集中もその記録を選んだままなので、フォームを閉じると詳細へ戻る
  const detail =
    selectedVisit && !isAdding ? <VisitDetail key={selectedVisit.id} visit={selectedVisit} /> : null;

  if (!mounted) {
    return <div className="map-container" style={{ background: "var(--background)", height: "100%", width: "100%" }} />;
  }

  if (dataSource === "api" && (loading || !authenticated || loadError)) {
    return (
      <ApiAccessGate
        loading={loading}
        authenticated={authenticated}
        csrfToken={csrfToken}
        error={loadError}
        onRetry={() => void reload()}
      />
    );
  }

  return (
    <div className={cx("map-wrapper", theme === "light" && "light-theme")}>
      <SaunaMapLayer
        currentLocation={currentLocation}
        setCurrentLocation={setCurrentLocation}
      />

      {isMobilePickingLocation && (
        <MobileLocationPickHint onCancel={handleCancelEditing} />
      )}

      {/*
        デスクトップの新規登録では、場所の案内をフォーム先頭の .location-status だけに出す。
        地図側にも案内バーを出すと、同じ指示が画面の 2 か所に並ぶ
      */}
      {!isMobilePickingLocation && !isMobile && (
        <DesktopSidebar detail={detail} onNavigateToStats={handleNavigateToStats}>
          {isAdding ? <VisitForm /> : <VisitList />}
        </DesktopSidebar>
      )}

      {/* モバイル専用 ボトムシート UI */}
      {!isMobilePickingLocation && isMobile && (
        <BottomSheet
          snapPosition={snapPosition}
          onSnapChange={setSnapPosition}
          filteredCount={filteredVisits.length}
          selectedVisitName={detail ? selectedVisit?.name : undefined}
          detail={detail}
        >
          {isAdding ? <VisitForm /> : <VisitList />}
        </BottomSheet>
      )}

      {/* モバイル専用 下部ナビゲーションバー */}
      {!isMobilePickingLocation && isMobile && (
        <MobileNavBar
          onSelectTab={handleSelectMobileTab}
          snapPosition={detail ? returnSnap : snapPosition}
          isAdding={isAdding}
          onNavigateToStats={handleNavigateToStats}
        />
      )}

      <ShareModal />

      <ConfirmModal
        isOpen={isDeleteConfirmOpen}
        title="記録を削除しますか？"
        message="この操作は元に戻せません。"
        confirmLabel="削除する"
        cancelLabel="キャンセル"
        destructive
        onConfirm={confirmDelete}
        onCancel={closeDeleteConfirm}
      />

      <ConfirmModal
        isOpen={isDiscardConfirmOpen}
        title="入力内容を破棄しますか？"
        message="保存していない入力は元に戻せません。"
        confirmLabel="破棄する"
        cancelLabel="入力を続ける"
        destructive
        onConfirm={confirmDiscard}
        onCancel={closeDiscardConfirm}
      />

      <Toast toast={toast} onClose={clearToast} />
    </div>
  );
}

export default function SaunaMap() {
  return (
    <ErrorBoundary>
      <SaunaMapProvider>
        <SaunaMapContent />
      </SaunaMapProvider>
    </ErrorBoundary>
  );
}
