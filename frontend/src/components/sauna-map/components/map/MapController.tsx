"use client";

import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";
import type { Map as LeafletMap, PopupEvent } from "leaflet";
import { LatLng } from "../../types";
import { prefersReducedMotion } from "../../utils/motion";
import { getCoveredWidth, getPopupPlacement, getVisibleCenterY } from "./mapInsets";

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

/** 記録の吹き出しに付けるクラス。場所の選択中に出す吹き出しと区別する */
export const VISIT_POPUP_CLASS = "visit-popup";

/** 覆われていない領域にピンが来るように、地図の中心をずらして移動する */
function flyToPin(map: LeafletMap, target: LatLng, isMobile: boolean, hasPopup: boolean) {
  const nextZoom = Math.max(map.getZoom(), SELECT_ZOOM);

  // 地図の中心を、マーカーから見て何 px ずらすか。
  // 左はサイドバー（デスクトップ）、上はボタン、下はボトムシートと下部ナビ（モバイル）に覆われる
  const shiftX = isMobile ? 0 : -getCoveredWidth(map) / 2;
  let shiftY = 0;
  if (hasPopup || isMobile) {
    let pinY: number;
    if (hasPopup) {
      const placement = getPopupPlacement(map);
      map.getContainer().style.setProperty("--popup-max-height", `${placement.maxHeight}px`);
      pinY = placement.pinY;
    } else {
      pinY = getVisibleCenterY(map);
    }
    shiftY = map.getContainer().getBoundingClientRect().height / 2 - pinY;
  }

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
  /** 開いている記録の吹き出しの地点 */
  const popupLatLngRef = useRef<LatLng | null>(null);

  useEffect(() => {
    if (!target) return;
    const popup = popupLatLngRef.current;
    const hasPopup = popup !== null && popup.lat === target.lat && popup.lng === target.lng;
    flyToPin(map, target, isMobile, hasPopup);
  }, [target, isMobile, map]);

  /*
   * ピンのタップでは、選択による移動（上の effect）の後に吹き出しが開き直すことがある
   * （VisitMarkers の reopenPopupIdRef）。開いた時点で、吹き出しが収まる位置へ移動し直す。
   */
  useEffect(() => {
    const handleOpen = ({ popup }: PopupEvent) => {
      const latLng = popup.getLatLng();
      if (popup.options.className !== VISIT_POPUP_CLASS || !latLng) return;
      popupLatLngRef.current = { lat: latLng.lat, lng: latLng.lng };
      flyToPin(map, popupLatLngRef.current, isMobile, true);
    };
    const handleClose = () => {
      popupLatLngRef.current = null;
    };
    map.on("popupopen", handleOpen);
    map.on("popupclose", handleClose);
    return () => {
      map.off("popupopen", handleOpen);
      map.off("popupclose", handleClose);
    };
  }, [isMobile, map]);

  return null;
}
