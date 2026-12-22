import {
  createElementObject,
  createLayerComponent,
  extendContext,
  type LeafletContextInterface,
} from "@react-leaflet/core";
import type { Layer, LayerGroup } from "leaflet";
import {
  MarkerClusterGroup as LeafletMarkerClusterGroup,
  type MarkerClusterGroupOptions,
} from "leaflet.markercluster";

type MarkerClusterGroupProps = MarkerClusterGroupOptions & {
  children?: React.ReactNode;
};

/**
 * leaflet.markercluster 2.0 は ESM の named export で、旧 react-leaflet-cluster
 * が頼っていたグローバル `L.MarkerClusterGroup` を設定しないため、自前で
 * @react-leaflet/core の createLayerComponent で包む。子 Marker は
 * layerContainer としてこのグループへ追加される。
 *
 * 2.0 の型は `FeatureGroup` の3引数ジェネリックを前提にしており、
 * @types/leaflet 1.9.23 では解決できないため、インスタンスは Layer へ
 * 橋渡しする（実行時の挙動は変わらない）。
 */
function createMarkerClusterGroup(
  props: MarkerClusterGroupProps,
  context: LeafletContextInterface,
) {
  const { children: _children, ...clusterProps } = props;
  void _children;
  const group = new LeafletMarkerClusterGroup(clusterProps);

  return createElementObject(
    group as unknown as Layer,
    extendContext(context, { layerContainer: group as unknown as LayerGroup }),
  );
}

const updateMarkerClusterGroup = (
  instance: Layer,
  props: MarkerClusterGroupProps,
  prevProps: MarkerClusterGroupProps,
) => {
  const { children: _prevChildren, ...prevClusterProps } = prevProps;
  const { children: _children, ...clusterProps } = props;
  void _prevChildren;
  void _children;
  const options = (instance as unknown as { options: Record<string, unknown> }).options;
  for (const key of Object.keys(clusterProps)) {
    if (
      clusterProps[key as keyof MarkerClusterGroupOptions] !==
      prevClusterProps[key as keyof MarkerClusterGroupOptions]
    ) {
      options[key] = clusterProps[key as keyof MarkerClusterGroupOptions];
    }
  }
};

export default createLayerComponent(createMarkerClusterGroup, updateMarkerClusterGroup);
