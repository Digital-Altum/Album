import { Film, ImageOff } from "lucide-react";
type MediaAsset = { url: string | null; title: string; media_type: "photo" | "video" };
export function Media({ memory, viewer = false }: { memory: MediaAsset; viewer?: boolean }) {
  if (!memory.url)
    return (
      <div className="grid h-full min-h-28 place-content-center text-muted-foreground">
        <ImageOff className="mx-auto size-6" />
        <span className="mt-1 text-xs">No disponible</span>
      </div>
    );
  if (memory.media_type === "video")
    return viewer ? (
      <video
        className="max-h-[72vh] w-full"
        src={memory.url}
        controls
        playsInline
        preload="metadata"
      />
    ) : (
      <div className="relative h-full bg-secondary">
        <video
          className="h-full w-full object-cover"
          src={memory.url}
          muted
          playsInline
          preload="metadata"
        />
        <span className="absolute right-2 top-2 rounded-full bg-black/55 p-2 text-white">
          <Film className="size-4" />
        </span>
      </div>
    );
  return (
    <img
      src={memory.url}
      alt={memory.title}
      loading={viewer ? "eager" : "lazy"}
      className={viewer ? "max-h-[72vh] w-full object-contain" : "w-full h-full object-cover"}
      referrerPolicy="no-referrer"
    />
  );
}
