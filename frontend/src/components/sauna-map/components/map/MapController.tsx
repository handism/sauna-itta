"use client";

import { useEffect } from "react";
import { useMap } from "react-leaflet";
import { LatLng } from "../../types";
import { prefersReducedMotion } from "../../utils/motion";
import { getCoveredWidth, getVisibleCenterY } from "./mapInsets";

/**
 * 記録を選んだときに寄るズーム。14 以上（街区）まで寄ると周りに他の記録が 1 件も無く、
 * どのあたりにいるのか分からなくなるため、駅や地区の名前が読める 13 に留める。
 * これより拡大していれば縮小はしない。
 */
export const SELECT_ZOOM = 13;

interface MapControllerProps {
  target: LatLng | null;
  isMobile?: boolean;
}

export function MapController({ target, isMobile = false }: MapControllerProps) {
  const map = useMap();

  useEffect(() => {
    if (!target) return;

    const currentZoom = map.getZoom();
    const nextZoom = Math.max(currentZoom, SELECT_ZOOM);

    // 地図の中心を、マーカーから見て何 px ずらすか。覆われていない領域の中央にマーカーを置く
    let shift: [number, number] = [0, 0];
    if (isMobile) {
      // 上はボタン、下はボトムシートと下部ナビに覆われる
      const containerHeight = map.getContainer().getBoundingClientRect().height;
      shift = [0, containerHeight / 2 - getVisibleCenterY(map)];
    } else {
      // 左はサイドバーに覆われる
      shift = [-getCoveredWidth(map) / 2, 0];
    }

    let targetCenter: [number, number] = [target.lat, target.lng];
    if (shift[0] !== 0 || shift[1] !== 0) {
      const point = map.project(targetCenter, nextZoom).add(shift);
      const shifted = map.unproject(point, nextZoom);
      targetCenter = [shifted.lat, shifted.lng];
    }

    map.flyTo(targetCenter, nextZoom, {
      animate: !prefersReducedMotion(),
      duration: 1.2,
    });
  }, [target, isMobile, map]);

  return null;
}
