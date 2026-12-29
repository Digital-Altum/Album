export type MemoryRow = {
  id: string;
  user_id: string;
  title: string;
  story: string;
  location: string;
  place_id: string | null;
  captured_on: string;
  media_type: "photo" | "video";
  mime_type: string;
  storage_path: string;
  size_bytes: number;
  is_favorite: boolean;
  created_at: string;
};
export type GroupRow = {
  id: string;
  user_id: string;
  kind: "album" | "collection";
  title: string;
  description: string;
  is_favorite: boolean;
  created_at: string;
};
export type PlaceRow = {
  id: string;
  user_id: string;
  name: string;
  is_favorite: boolean;
  created_at: string;
};
export type MemberRow = {
  user_id: string;
  group_id: string;
  memory_id: string;
  created_at: string;
};
type Table<Row, Insert> = { Row: Row; Insert: Insert; Update: Partial<Insert>; Relationships: [] };
export type Database = {
  public: {
    Tables: {
      memories: Table<
        MemoryRow,
        Omit<MemoryRow, "created_at" | "is_favorite" | "place_id"> & {
          created_at?: string;
          is_favorite?: boolean;
          place_id?: string | null;
        }
      >;
      memory_groups: Table<
        GroupRow,
        Omit<GroupRow, "id" | "created_at" | "is_favorite"> & {
          id?: string;
          created_at?: string;
          is_favorite?: boolean;
        }
      >;
      places: Table<PlaceRow, Pick<PlaceRow, "name"> & Partial<Omit<PlaceRow, "name">>>;
      group_members: Table<MemberRow, Omit<MemberRow, "created_at"> & { created_at?: string }>;
    };
    Views: {};
    Functions: {};
    Enums: {};
    CompositeTypes: {};
  };
};
