"use client";

import { useEffect } from "react";
import { useMap } from "react-leaflet";
import type { Map as LeafletMap } from "leaflet";
import { LatLng } from "../../types";
import { prefersReducedMotion } from "../../utils/motion";
import { getCoveredWidth, getVisiblePinY } from "./mapInsets";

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

/** 覆われていない領域にピンが来るように、地図の中心をずらして移動する */
function flyToPin(map: LeafletMap, target: LatLng, isMobile: boolean) {
  const nextZoom = Math.max(map.getZoom(), SELECT_ZOOM);

  // 地図の中心を、マーカーから見て何 px ずらすか。
  // 左はサイドバー（デスクトップ）、上はボタン、下はボトムシートと下部ナビ（モバイル）に覆われる
  const shiftX = isMobile ? 0 : -getCoveredWidth(map) / 2;
  const shiftY = isMobile
    ? map.getContainer().getBoundingClientRect().height / 2 - getVisiblePinY(map)
    : 0;

  let targetCenter: [number, number] = [target.lat, target.lng];
  if (shiftX !== 0 || shiftY !== 0) {
    const point = map.project(targetCenter, nextZoom).add([shiftX, shiftY]);
    const shifted = map.unproject(point, nextZoom);
    targetCenter = [shifted.lat, shifted.lng];
  }

  map.flyTo(targetCenter, nextZoom, {
    animate: !prefersReducedMotion(),
    duration: 1.2,
  });
}

export function MapController({ target, isMobile = false }: MapControllerProps) {
  const map = useMap();

  useEffect(() => {
    if (target) flyToPin(map, target, isMobile);
  }, [target, isMobile, map]);

  return null;
}
