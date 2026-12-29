"use client";

import { useEffect, useId, useState } from "react";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { browserClient } from "@/shared/supabase/browser";

export function PlaceField({ value, disabled }: { value?: string; disabled?: boolean }) {
  const id = useId();
  const [names, setNames] = useState<string[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    void browserClient()
      .from("places")
      .select("name")
      .order("name")
      .limit(100)
      .abortSignal(controller.signal)
      .then(({ data }) => {
        if (!controller.signal.aborted && data) setNames(data.map(({ name }) => name));
      });
    return () => controller.abort();
  }, []);

  return (
    <div className="field">
      <Label htmlFor={id}>Lugar</Label>
      <Input
        id={id}
        name="location"
        maxLength={160}
        defaultValue={value}
        disabled={disabled}
        list={`${id}-lugares`}
      />
      <datalist id={`${id}-lugares`}>
        {names.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
    </div>
  );
}
