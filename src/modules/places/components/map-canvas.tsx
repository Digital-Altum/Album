"use client";

import { useEffect, useRef, useState } from "react";
import type { GeoJSON, Map as LeafletMap } from "leaflet";
import type { PlaceRow, PlaceStatus } from "@/shared/supabase/database";
import { placeColors, territoryKey, type Boundaries, type Pin, type Territory } from "../lib/map";
import "leaflet/dist/leaflet.css";

type Engine = typeof import("leaflet");
type MapInstance = { leaflet: Engine; map: LeafletMap };

export function MapCanvas({
  data,
  states,
  places,
  focus,
  placing,
  provider,
  credits,
  onTerritory,
  onPlace,
  onPosition,
}: {
  data: Boundaries | null;
  states: ReadonlyMap<string, PlaceStatus>;
  places: PlaceRow[];
  focus: string;
  placing: boolean;
  provider: string | null;
  credits: string;
  onTerritory: (selection: Territory) => void;
  onPlace: (selection: PlaceRow) => void;
  onPosition: (location: Pin) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const shapes = useRef<GeoJSON | null>(null);
  const current = useRef({ placing, onTerritory, onPlace, onPosition });
  const [instance, setInstance] = useState<MapInstance | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    current.current = { placing, onTerritory, onPlace, onPosition };
  }, [placing, onTerritory, onPlace, onPosition]);

  useEffect(() => {
    let cancelled = false;
    let map: LeafletMap | undefined;
    const node = container.current;
    if (!node) return;
    async function setup() {
      try {
        const leaflet = await import("leaflet");
        if (cancelled || !node) return;
        map = leaflet
          .map(node, { scrollWheelZoom: false, maxZoom: provider ? 18 : 13, minZoom: 2 })
          .setView([8, -50], 3);
        map.attributionControl.setPrefix(false);
        if (provider)
          leaflet
            .tileLayer(
              `https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=${encodeURIComponent(provider)}`,
              {
                attribution:
                  '<a href="https://www.maptiler.com/copyright/">© MapTiler</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>',
                maxZoom: 18,
              },
            )
            .addTo(map);
        map.on("click", ({ latlng }) => {
          if (current.current.placing)
            current.current.onPosition({
              latitude: Number(latlng.lat.toFixed(6)),
              longitude: Number(latlng.wrap().lng.toFixed(6)),
            });
        });
        setInstance({ leaflet, map });
      } catch {
        if (!cancelled) setError(true);
      }
    }
    void setup();
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [provider]);

  useEffect(() => {
    if (!instance || !data) return;
    const { leaflet, map } = instance;
    const group = leaflet
      .geoJSON(data, {
        onEachFeature(feature, layer) {
          const name = document.createElement("span");
          name.textContent = feature.properties.name;
          layer.bindTooltip(name);
          layer.on("click", () => {
            if (!current.current.placing) current.current.onTerritory(feature.properties);
          });
        },
      })
      .addTo(map);
    shapes.current = group;
    return () => {
      group.remove();
      shapes.current = null;
    };
  }, [instance, data]);

  useEffect(() => {
    shapes.current?.setStyle((feature) => {
      const properties = feature?.properties as Territory | undefined;
      const status = properties
        ? (states.get(territoryKey(properties)) ?? "unvisited")
        : "unvisited";
      return {
        color: "#625b52",
        weight: 1,
        fillColor: placeColors[status],
        fillOpacity: status === "unvisited" ? 0.24 : 0.58,
      };
    });
  }, [instance, data, states]);

  useEffect(() => {
    if (!instance || !data || !focus) return;
    const { leaflet, map } = instance;
    const matched = data.features.filter((feature) => feature.properties.country_code === focus);
    if (matched.length) {
      const bounds = leaflet.geoJSON(matched).getBounds();
      if (bounds.isValid())
        map.fitBounds(bounds, { padding: [16, 16], maxZoom: 8, animate: false });
    }
  }, [instance, data, focus]);

  useEffect(() => {
    if (!instance || !credits) return;
    // Leaflet's attribution API accepts HTML. Escape all external metadata through a text node.
    const safe = document.createElement("span");
    safe.textContent = credits;
    instance.map.attributionControl.addAttribution(safe.innerHTML);
    return () => {
      instance.map.attributionControl.removeAttribution(safe.innerHTML);
    };
  }, [instance, credits]);

  useEffect(() => {
    if (!instance) return;
    const { leaflet, map } = instance;
    const markers = leaflet.layerGroup().addTo(map);
    const points = places.flatMap((place) =>
      place.latitude === null || place.longitude === null
        ? []
        : [{ place, coordinate: leaflet.latLng(place.latitude, place.longitude) }],
    );
    function drawMarkers() {
      markers.clearLayers();
      const cells = new Map<string, typeof points>();
      for (const entry of points) {
        const pixel = map.project(entry.coordinate, map.getZoom());
        const key =
          map.getZoom() >= map.getMaxZoom()
            ? entry.place.id
            : `${Math.floor(pixel.x / 46)}:${Math.floor(pixel.y / 46)}`;
        const cell = cells.get(key) ?? [];
        cell.push(entry);
        cells.set(key, cell);
      }
      for (const entries of cells.values()) {
        const first = entries[0];
        const dot = document.createElement("span");
        if (entries.length === 1) {
          dot.className = "block size-4 rounded-full border-2 border-white shadow-md";
          dot.style.background = placeColors[first.place.status];
          leaflet
            .marker(first.coordinate, {
              title: first.place.name,
              icon: leaflet.divIcon({ className: "", html: dot, iconSize: [16, 16] }),
            })
            .on("click", () => current.current.onPlace(first.place))
            .addTo(markers);
        } else {
          dot.className =
            "grid size-8 place-items-center rounded-full border-2 border-white bg-primary text-xs font-semibold text-white shadow-md";
          dot.textContent = String(entries.length);
          const bounds = leaflet.latLngBounds(entries.map(({ coordinate }) => coordinate));
          leaflet
            .marker(bounds.getCenter(), {
              title: `${entries.length} lugares`,
              icon: leaflet.divIcon({ className: "", html: dot, iconSize: [32, 32] }),
            })
            .on("click", () =>
              map.fitBounds(bounds, {
                padding: [36, 36],
                maxZoom: Math.min(map.getZoom() + 2, map.getMaxZoom()),
              }),
            )
            .addTo(markers);
        }
      }
    }
    drawMarkers();
    map.on("zoomend", drawMarkers);
    return () => {
      map.off("zoomend", drawMarkers);
      markers.remove();
    };
  }, [instance, places]);

  return (
    <>
      <div
        ref={container}
        aria-label="Mapa de la constelación"
        className="isolate h-[min(55vh,28rem)] min-h-64 rounded-xl border bg-[#ebe7df]"
      />
      {error && (
        <p role="alert" className="muted">
          No pudimos abrir el mapa. Puedes guardar latitud y longitud manualmente.
        </p>
      )}
    </>
  );
}
