"use client";

import { useEffect, useRef, useState } from "react";
import { useMap } from "react-leaflet";
import { DomEvent, latLngBounds } from "leaflet";
import { ScanSearch } from "lucide-react";
import type { SaunaVisit, SheetSnapPosition } from "../../types";
import { prefersReducedMotion } from "../../utils/motion";
import { MapControlButton } from "./MapControlButton";
import { getVisibleAreaPadding, hasVisiblePin } from "./mapInsets";

/** 結果が 1 件だけ・ごく狭い範囲に固まっているときに寄りすぎないための上限 */
const MAX_FIT_ZOOM = 12;

interface FitResultsControlProps {
  /** 絞り込みの結果 */
  visits: SaunaVisit[];
  /** 地図を覆う部品の状態。変わったら、結果が見えているかを判定し直す */
  snapPosition: SheetSnapPosition;
  isSidebarExpanded: boolean;
}

/**
 * 絞り込んだ結果が 1 件も見えていないときだけ出す「結果の範囲へ移動」ボタン。
 * 入力のたびに地図を動かすと落ち着かないため、自動では動かさず、押したときだけ移動する。
 */
export function FitResultsControl({ visits, snapPosition, isSidebarExpanded }: FitResultsControlProps) {
  const map = useMap();
  const containerRef = useRef<HTMLDivElement>(null);
  const [isOutside, setIsOutside] = useState(false);

  useEffect(() => {
    const update = () => setIsOutside(visits.length > 0 && !hasVisiblePin(map, visits));
    const frame = requestAnimationFrame(update);
    map.on("moveend resize", update);
    return () => {
      cancelAnimationFrame(frame);
      map.off("moveend resize", update);
    };
  }, [map, visits, snapPosition, isSidebarExpanded]);

  // 続けて押したときに、下の地図がダブルクリックの拡大として受け取らないようにする
  useEffect(() => {
    if (isOutside && containerRef.current) DomEvent.disableClickPropagation(containerRef.current);
  }, [isOutside]);

  if (!isOutside) return null;

  const handleFit = () => {
    // 移動し終えるとボタンが消えるので、フォーカスが body へ落ちないよう地図へ移しておく
    map.getContainer().focus({ preventScroll: true });
    map.flyToBounds(latLngBounds(visits.map(({ lat, lng }) => [lat, lng] as [number, number])), {
      ...getVisibleAreaPadding(map),
      maxZoom: MAX_FIT_ZOOM,
      animate: !prefersReducedMotion(),
      duration: 1.2,
    });
  };

  return (
    <div className="fit-results-control" ref={containerRef}>
      <MapControlButton
        className="fit-results-btn"
        onClick={handleFit}
        ariaLabel={`結果の範囲へ移動（${visits.length}件）`}
        title="絞り込んだ結果が見える範囲へ地図を移動"
      >
        <ScanSearch size={16} aria-hidden="true" />
        結果の範囲へ移動
      </MapControlButton>
    </div>
  );
}
