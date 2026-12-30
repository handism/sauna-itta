import { memo, useCallback, useMemo } from "react";
import { Marker } from "react-leaflet";
import MarkerClusterGroup from "./MarkerClusterGroup";
import L from "leaflet";
import { SaunaVisit } from "../../types";
import { getDisplayRating, getVisitCount, isWishlist } from "../../utils";
import { getSaunaIcon, isWishlistIcon } from "../common/markerIcon";
import { flameIconSvg, starIconSvg } from "../common/iconSvg";

interface VisitMarkersProps {
  visits: SaunaVisit[];
  editingId: string | null;
  selectedId?: string | null;
  hoveredId?: string | null;
  showBadges?: boolean;
  enableClustering?: boolean;
  onSelectVisit?: (visit: SaunaVisit) => void;
}

interface MarkerClusterLike {
  getChildCount(): number;
  getAllChildMarkers?(): L.Marker[];
}

/**
 * クラスタにまとめる範囲（px）。
 *
 * markercluster は整数に丸めたズームで計算するため、zoomSnap 0.25 の小数ズームでは画面上の間隔が
 * 最大で約 0.7 倍に縮む。クラスタの直径（42〜50px）と同じ 50px だと、丸どうしが重なって件数が読めない。
 * 日本全体が 1 画面に入るズームでは、広げすぎると地方の区別まで無くなるため控えめにする。
 */
export const getClusterRadius = (zoom: number) => (zoom <= 5 ? 66 : 80);

const clusterIconCache = new Map<string, L.DivIcon>();

const hasWishlistMarker = (cluster: MarkerClusterLike) =>
  cluster.getAllChildMarkers?.().some((marker) => isWishlistIcon(marker.options.icon)) ?? false;

/**
 * クラスタの読み上げ名。markercluster 2.0 は aria-label を必ず付け（既定は英語の「N markers」）、
 * アイコン内の件数とバッジの title を上書きするため、両方をここに含める。
 */
export const getClusterLabel = (cluster: MarkerClusterLike) =>
  `${cluster.getChildCount()}件のサウナ${hasWishlistMarker(cluster) ? "（行きたいを含む）" : ""}`;

/**
 * 行きたい記録もクラスタにまとめ、含むクラスタには星のバッジを付ける。
 * 行きたいピンをクラスタの外に置くと、同じ地域のクラスタの上に重なって件数が読めなくなる。
 */
export const createCustomClusterIcon = (cluster: MarkerClusterLike) => {
  const count = cluster.getChildCount();
  const hasWishlist = hasWishlistMarker(cluster);
  const cacheKey = `${count}_${hasWishlist ? 1 : 0}`;
  const cached = clusterIconCache.get(cacheKey);
  if (cached) return cached;

  let sizeClass = "sauna-cluster--small";
  if (count >= 20) {
    sizeClass = "sauna-cluster--large";
  } else if (count >= 5) {
    sizeClass = "sauna-cluster--medium";
  }

  const wishlistBadge = hasWishlist
    ? `<span class="sauna-cluster-wishlist" title="行きたいを含む">${starIconSvg(10)}</span>`
    : "";

  const icon = L.divIcon({
    html: `<div class="sauna-cluster ${sizeClass}"><span class="sauna-cluster-icon">${flameIconSvg(16)}</span><span class="sauna-cluster-count">${count}</span>${wishlistBadge}</div>`,
    className: "custom-cluster-marker",
    iconSize: [42, 42],
    iconAnchor: [21, 21],
  });

  clusterIconCache.set(cacheKey, icon);
  return icon;
};

function VisitMarkersComponent({
  visits,
  editingId,
  selectedId,
  hoveredId,
  showBadges = false,
  enableClustering = true,
  onSelectVisit,
}: VisitMarkersProps) {
  const renderMarker = useCallback(
    (visit: SaunaVisit) => {
      const visitCount = getVisitCount(visit);
      const isHovered = visit.id === hoveredId;
      const isSelected = visit.id === selectedId;
      const wishlist = isWishlist(visit);
      const label = wishlist ? `${visit.name}（行きたい）` : visit.name;

      return (
        <Marker
          // title と読み上げ名は作成時にしか渡せないため、変わったら作り直す
          key={`${visit.id}:${label}`}
          position={[visit.lat, visit.lng]}
          zIndexOffset={
            isSelected ? 1000 : isHovered ? 500 : wishlist ? 100 : undefined
          }
          icon={getSaunaIcon({
            selected: visit.id === editingId || isSelected,
            wishlist,
            hovered: isHovered,
            rating: getDisplayRating(visit),
            visitCount,
            showBadges,
          })}
          title={visit.name}
          eventHandlers={{
            click: () => onSelectVisit?.(visit),
            // Leaflet のマーカーは role="button" の div で、Enter・スペースでは click が起きない
            keydown: ({ originalEvent }: L.LeafletKeyboardEvent) => {
              if (originalEvent.key !== "Enter" && originalEvent.key !== " ") return;
              originalEvent.preventDefault();
              onSelectVisit?.(visit);
            },
            // 中身の「4.0」「3回」のピルが名前にならないよう、施設名を明示する
            add: (e) => {
              (e.target as L.Marker).getElement()?.setAttribute("aria-label", label);
            },
          }}
        />
      );
    },
    [editingId, hoveredId, onSelectVisit, selectedId, showBadges],
  );

  const { priorityVisits, normalVisits } = useMemo(() => {
    const priority: SaunaVisit[] = [];
    const normal: SaunaVisit[] = [];

    const len = visits.length;
    for (let i = 0; i < len; i++) {
      const visit = visits[i];
      // 選択中・編集中のピンだけはクラスタに隠さない（行きたいはクラスタのバッジで示す）
      if (visit.id === selectedId || visit.id === editingId) {
        priority.push(visit);
      } else {
        normal.push(visit);
      }
    }

    return { priorityVisits: priority, normalVisits: normal };
  }, [visits, selectedId, editingId]);

  if (!enableClustering) {
    return <>{visits.map(renderMarker)}</>;
  }

  return (
    <>
      <MarkerClusterGroup
        iconCreateFunction={createCustomClusterIcon}
        clusterLabel={getClusterLabel}
        spiderfyOnMaxZoom={true}
        showCoverageOnHover={false}
        maxClusterRadius={getClusterRadius}
      >
        {normalVisits.map(renderMarker)}
      </MarkerClusterGroup>
      {priorityVisits.map(renderMarker)}
    </>
  );
}

/**
 * 記録は不変更新されるため、要素の参照で比べる。id と座標だけで比べると、
 * 場所を変えずにステータスや評価を編集したときに、ピンが古いまま残る。
 */
const areVisitsEqual = (a: SaunaVisit[], b: SaunaVisit[]) => {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
};

export const areVisitMarkersPropsEqual = (prev: VisitMarkersProps, next: VisitMarkersProps) => {
  if (prev.editingId !== next.editingId) return false;
  if (prev.selectedId !== next.selectedId) return false;
  if (prev.hoveredId !== next.hoveredId) return false;
  if (prev.showBadges !== next.showBadges) return false;
  if (prev.enableClustering !== next.enableClustering) return false;
  if (prev.onSelectVisit !== next.onSelectVisit) return false;
  if (!areVisitsEqual(prev.visits, next.visits)) return false;
  return true;
};

export const VisitMarkers = memo(VisitMarkersComponent, areVisitMarkersPropsEqual);
