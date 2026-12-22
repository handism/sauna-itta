import { render } from "@testing-library/react";
import { MapContainer, Marker } from "react-leaflet";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MarkerClusterGroup from "./MarkerClusterGroup";
import { createCustomClusterIcon, getClusterLabel } from "./VisitMarkers";
import { getSaunaIcon } from "../common/markerIcon";

function TestMap({ count, wishlist = false }: { count: number; wishlist?: boolean }) {
  return (
    <MapContainer center={[35, 139]} zoom={5} maxZoom={18}>
      <MarkerClusterGroup
        iconCreateFunction={createCustomClusterIcon}
        clusterLabel={getClusterLabel}
      >
        {Array.from({ length: count }, (_, i) => (
          <Marker key={i} position={[35 + i * 0.001, 139]} icon={getSaunaIcon({ wishlist })} />
        ))}
      </MarkerClusterGroup>
    </MapContainer>
  );
}

const getClusters = (container: HTMLElement) =>
  Array.from(container.querySelectorAll(".custom-cluster-marker"));

describe("MarkerClusterGroup", () => {
  beforeEach(() => {
    // jsdom は要素の大きさを 0 と返し、表示範囲外としてクラスタが描画されないため固定する
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600);
    // jsdom に無い Web Animations API。markercluster 2.0 がマーカーを動かす前に呼ぶ
    Element.prototype.getAnimations = () => [];
  });

  afterEach(() => {
    Reflect.deleteProperty(Element.prototype, "getAnimations");
    vi.restoreAllMocks();
  });

  it("近い子 Marker を1つのクラスタにまとめ、日本語の読み上げ名を付ける", () => {
    const { container } = render(<TestMap count={3} />);

    const clusters = getClusters(container);
    expect(clusters).toHaveLength(1);
    expect(clusters[0].getAttribute("aria-label")).toBe("3件のサウナ");
    expect(clusters[0].querySelector(".sauna-cluster-count")?.textContent).toBe("3");
  });

  it("行きたいを含むことを読み上げ名でも伝える", () => {
    const { container } = render(<TestMap count={2} wishlist />);

    expect(getClusters(container)[0].getAttribute("aria-label")).toBe(
      "2件のサウナ（行きたいを含む）",
    );
  });

  it("子 Marker の増減をクラスタの件数へ反映し、1件になればピンに戻す", () => {
    const { container, rerender } = render(<TestMap count={3} />);

    rerender(<TestMap count={5} />);
    expect(getClusters(container)[0].getAttribute("aria-label")).toBe("5件のサウナ");

    rerender(<TestMap count={1} />);
    expect(getClusters(container)).toHaveLength(0);
    expect(container.querySelectorAll(".leaflet-marker-icon")).toHaveLength(1);
  });
});
