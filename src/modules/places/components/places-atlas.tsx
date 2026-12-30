"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Heart, MapPin, Plus } from "lucide-react";
import { canContribute, canManageContribution } from "@/modules/constellations/lib/context";
import { useSpace } from "@/modules/constellations/components/space-provider";
import { Alert } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import type {
  PlaceLevel,
  PlaceRow,
  PlaceStatus,
  TerritoryFavoriteRow,
  TerritoryRow,
} from "@/shared/supabase/database";
import { searchMapAddress } from "../api/geocoding";
import { setTerritoryFavorite, setTerritoryStatus } from "../api/mutations";
import {
  placeColors,
  placeStates,
  territoryKey,
  type Boundaries,
  type Pin,
  type Territory,
} from "../lib/map";
import { MapCanvas } from "./map-canvas";
import { MapPlaceEditor } from "./map-place-editor";

function Choice({
  label,
  value,
  options,
  change,
}: {
  label: string;
  value: string;
  options: Array<[string, string]>;
  change: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={change}>
      <SelectTrigger aria-label={label} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map(([key, name]) => (
          <SelectItem key={key} value={key}>
            {name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function PlacesAtlas({
  places,
  territories,
  favorites,
  tileKey,
  search,
}: {
  places: PlaceRow[];
  territories: TerritoryRow[];
  favorites: TerritoryFavoriteRow[];
  tileKey: string | null;
  search: boolean;
}) {
  const space = useSpace();
  const router = useRouter();
  const editable = !space.demo && canContribute(space);
  const [world, setWorld] = useState<Boundaries | null>(null);
  const [boundary, setBoundary] = useState<{
    country: string;
    level: PlaceLevel;
    collection: Boundaries;
    attribution: string;
  } | null>(null);
  const [country, setCountry] = useState("world");
  const [level, setLevel] = useState<PlaceLevel>("ADM0");
  const [selected, setSelected] = useState<Territory | null>(null);
  const [selectedPin, setSelectedPin] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ place?: PlaceRow; pin?: Pin } | null>(null);
  const [placing, setPlacing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [addresses, setAddresses] = useState<Pin[]>([]);
  const [message, setMessage] = useState("");
  const [geoMessage, setGeoMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const states = useMemo(
    () => new Map(territories.map((entry) => [territoryKey(entry), entry.status])),
    [territories],
  );
  const favoriteKeys = new Set(favorites.map(territoryKey));

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/maps/countries-110m.geojson", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("geojson");
        setWorld((await response.json()) as Boundaries);
      })
      .catch(() => {
        if (!controller.signal.aborted) setGeoMessage("No pudimos abrir los límites de países.");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (level === "ADM0" || country === "world") return;
    const controller = new AbortController();
    setLoading(true);
    setGeoMessage("");
    void fetch(`/api/limites?pais=${encodeURIComponent(country)}&nivel=${level}`, {
      signal: controller.signal,
    })
      .then(async (result) => {
        const data = (await result.json()) as {
          collection?: Boundaries;
          attribution?: string;
          message?: string;
        };
        if (!result.ok || !data.collection)
          throw new Error(data.message ?? "No pudimos abrir esa capa.");
        setBoundary({
          country,
          level,
          collection: data.collection,
          attribution: data.attribution ?? "geoBoundaries",
        });
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted) setGeoMessage(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [country, level]);

  const currentBoundary =
    boundary?.country === country && boundary.level === level ? boundary : null;
  const data = level === "ADM0" ? world : (currentBoundary?.collection ?? null);
  const useLayer = level !== "ADM0" && country !== "world";
  const countries = useMemo(
    () =>
      (world?.features.map(({ properties }) => properties) ?? []).sort((a, b) =>
        a.name.localeCompare(b.name, "es"),
      ),
    [world],
  );
  const visible = useMemo(
    () =>
      places.filter(
        (place) =>
          (filter === "all" ||
            (filter === "favorite" ? place.is_favorite : place.status === filter)) &&
          `${place.name} ${place.address}`
            .toLocaleLowerCase("es")
            .includes(query.trim().toLocaleLowerCase("es")),
      ),
    [places, filter, query],
  );
  const activePlace = places.find(({ id }) => id === selectedPin);
  const activeTerritory = selected ? territoryKey(selected) : "none";

  async function searchAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setAddresses([]);
    try {
      const term = String(new FormData(event.currentTarget).get("address") ?? "");
      const result = await searchMapAddress(term);
      setAddresses(result.pins);
      setMessage(result.error ?? (result.pins.length ? "" : "No encontramos una dirección."));
    } catch {
      setMessage("No pudimos buscar la dirección.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="grid gap-5" aria-label="Mapa de lugares">
      <div className="flex flex-wrap gap-2">
        {editable && (
          <>
            <Button type="button" onClick={() => setEditor({})}>
              <Plus /> Crear lugar
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPlacing(!placing)}
              aria-pressed={placing}
            >
              <MapPin />
              {placing ? "Cancelar selección" : "Elegir un punto en el mapa"}
            </Button>
          </>
        )}
        {placing && (
          <p className="self-center text-sm muted" role="status">
            Toca el punto donde quieres guardar el lugar.
          </p>
        )}
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <Choice
          label="País"
          value={country}
          change={(value) => {
            setSelected(null);
            setCountry(value);
            setLevel("ADM0");
            setGeoMessage("");
          }}
          options={[
            ["world", "Todo el mundo"],
            ...countries.map((entry): [string, string] => [entry.country_code, entry.name]),
          ]}
        />
        {!space.demo && country !== "world" && (
          <Choice
            label="Nivel territorial"
            value={level}
            change={(value) => {
              setSelected(null);
              setGeoMessage("");
              if (value === "ADM0" || value === "ADM1" || value === "ADM2") setLevel(value);
            }}
            options={[
              ["ADM0", "País"],
              ["ADM1", "Regiones o departamentos"],
              ["ADM2", "Provincias o equivalentes"],
            ]}
          />
        )}
        <Choice
          label="Filtro de lugares"
          value={filter}
          change={setFilter}
          options={[
            ["all", "Todos los lugares"],
            ["favorite", "Lugares favoritos"],
            ...Object.entries(placeStates),
          ]}
        />
      </div>
      <Input
        type="search"
        aria-label="Buscar lugares guardados"
        placeholder="Buscar lugares guardados…"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <MapCanvas
        data={data ?? world}
        states={states}
        places={visible}
        focus={country === "world" ? "" : country}
        placing={placing}
        provider={tileKey}
        credits={useLayer && currentBoundary ? currentBoundary.attribution : "Natural Earth"}
        onTerritory={setSelected}
        onPlace={(place) => setSelectedPin(place.id)}
        onPosition={(pin) => {
          setPlacing(false);
          setEditor({ pin });
        }}
      />
      {loading && useLayer && (
        <p role="status" className="muted text-sm">
          Cargando límites territoriales…
        </p>
      )}
      {geoMessage && (
        <p role="status" className="muted text-sm">
          {geoMessage}
        </p>
      )}
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm muted" aria-label="Leyenda del mapa">
        {Object.entries(placeStates).map(([key, label]) => (
          <li key={key} className="flex items-center gap-2">
            <span
              className="size-3 rounded-full"
              style={{ background: placeColors[key as PlaceStatus] }}
              aria-hidden
            />
            {label}
          </li>
        ))}
        <li>{visible.filter(({ latitude }) => latitude !== null).length} marcadores visibles</li>
        <li>{places.filter(({ status }) => status === "visited").length} lugares visitados</li>
      </ul>
      {(data?.features.length ?? 0) > 0 && (
        <Choice
          label="Seleccionar territorio en el mapa"
          value={activeTerritory}
          change={(key) => {
            setSelected(
              data?.features.find(({ properties }) => territoryKey(properties) === key)
                ?.properties ?? null,
            );
          }}
          options={[
            ["none", "Seleccionar territorio"],
            ...(data?.features.map(({ properties }): [string, string] => [
              territoryKey(properties),
              properties.name,
            ]) ?? []),
          ]}
        />
      )}
      {selected && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
          <strong className="font-medium">{selected.name}</strong>
          {!editable && (
            <span className="muted text-sm">
              {placeStates[states.get(activeTerritory) ?? "unvisited"]}
            </span>
          )}
          {editable && (
            <div className="flex flex-wrap gap-2">
              {Object.entries(placeStates).map(([value, label]) => (
                <Button
                  type="button"
                  key={value}
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  aria-pressed={(states.get(activeTerritory) ?? "unvisited") === value}
                  onClick={async () => {
                    setBusy(true);
                    setMessage("");
                    try {
                      await setTerritoryStatus(space.active.id, selected, value as PlaceStatus);
                      router.refresh();
                    } catch {
                      setMessage("No pudimos actualizar el territorio.");
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {label}
                </Button>
              ))}
            </div>
          )}
          {!space.demo && (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              disabled={busy}
              aria-label={`Favorito: ${selected.name}`}
              aria-pressed={favoriteKeys.has(activeTerritory)}
              onClick={async () => {
                setBusy(true);
                setMessage("");
                try {
                  await setTerritoryFavorite(
                    space.active.id,
                    selected,
                    !favoriteKeys.has(activeTerritory),
                  );
                  router.refresh();
                } catch {
                  setMessage("No pudimos guardar el favorito.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Heart fill={favoriteKeys.has(activeTerritory) ? "currentColor" : "none"} />
            </Button>
          )}
        </div>
      )}
      {activePlace && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
          <a href={`#lugar-${activePlace.id}`} className="text-link">
            {activePlace.name} · Ver recuerdos
          </a>
          {editable && canManageContribution(space, activePlace.user_id) && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditor({ place: activePlace })}
            >
              Editar lugar
            </Button>
          )}
        </div>
      )}
      {visible.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Lugares guardados">
          {visible.map((place) => (
            <li key={place.id}>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedPin(place.id)}
              >
                {place.name}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {search && editable && (
        <form onSubmit={searchAddress} className="grid gap-2 sm:max-w-md">
          <div className="flex gap-2">
            <Input
              type="search"
              aria-label="Buscar una dirección con MapTiler"
              name="address"
              placeholder="Buscar una dirección…"
              required
              minLength={3}
              maxLength={120}
            />
            <Button type="submit" variant="outline" disabled={busy}>
              Buscar
            </Button>
          </div>
          <p className="text-xs muted">La búsqueda envía la dirección a MapTiler.</p>
          {addresses.map((pin) => (
            <Button
              type="button"
              key={`${pin.latitude}:${pin.longitude}`}
              variant="ghost"
              className="h-auto justify-start whitespace-normal text-left"
              onClick={() => setEditor({ pin })}
            >
              {pin.address}
            </Button>
          ))}
        </form>
      )}
      {message && <Alert role="status">{message}</Alert>}
      {editor && <MapPlaceEditor {...editor} close={() => setEditor(null)} />}
    </section>
  );
}
