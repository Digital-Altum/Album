export type MemoryRow = {
  id: string;
  user_id: string;
  space_id: string;
  author_name: string;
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
  space_id: string;
  kind: "album" | "collection";
  title: string;
  description: string;
  is_favorite: boolean;
  created_at: string;
};
export type PlaceStatus = "unvisited" | "pending" | "visited";
export type PlaceLevel = "ADM0" | "ADM1" | "ADM2";
export type PlaceRow = {
  id: string;
  user_id: string;
  space_id: string;
  name: string;
  is_favorite: boolean;
  created_at: string;
  latitude: number | null;
  longitude: number | null;
  address: string;
  description: string;
  visited_on: string | null;
  status: PlaceStatus;
};
export type TerritoryKey = { country_code: string; level: PlaceLevel; code: string };
export type TerritoryRow = TerritoryKey & {
  space_id: string;
  name: string;
  status: PlaceStatus;
  updated_by: string;
  updated_at: string;
};
export type TerritoryFavoriteRow = TerritoryKey & { space_id: string; user_id: string };
export type MemberRow = {
  user_id: string;
  space_id: string;
  group_id: string;
  memory_id: string;
  created_at: string;
};
export type FavoriteRow = {
  id: string;
  user_id: string;
  space_id: string;
  memory_id: string | null;
  group_id: string | null;
  place_id: string | null;
};
export type PlanFields = {
  title: string;
  description: string;
  category: string;
  place_id: string | null;
  budget: number | null;
  currency: string | null;
  target_on: string | null;
  priority: "low" | "normal" | "high";
  status: "pending" | "planned" | "done" | "cancelled";
  reference_url: string | null;
  notes: string;
  cover_memory_id: string | null;
  album_id: string | null;
  visited_on: string | null;
};
export type PlanRow = PlanFields & {
  id: string;
  space_id: string;
  user_id: string;
  author_name: string;
  created_at: string;
  updated_at: string;
};
export type PlanMemoryRow = { space_id: string; plan_id: string; memory_id: string };
export type PlanDrawRow = {
  id: string;
  space_id: string;
  user_id: string;
  plan_id: string | null;
  result: string;
  participants: string[];
  accepted_at: string;
};
export type SpaceRole = "owner" | "editor" | "viewer";
export type SpaceAvatar = "stars" | "moon" | "sun" | "heart";
export type SpaceRow = {
  id: string;
  name: string;
  description: string;
  avatar: SpaceAvatar;
  role: SpaceRole;
  cover_path: string | null;
};
export type ConstellationMember = { user_id: string; display_name: string; role: SpaceRole };
export type InvitationPreview = {
  id: string;
  space_name: string;
  inviter_name: string;
};
export type SpaceInvitation = {
  id: string;
  email: string | null;
  state: "pending" | "accepted" | "declined" | "revoked";
};
export type WhiteboardBackground = "paper" | "white" | "grid" | "dots";
export type WhiteboardRow = {
  id: string;
  space_id: string;
  user_id: string;
  title: string;
  background: WhiteboardBackground;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
};
export type WhiteboardItemRow = {
  id: string;
  board_id: string;
  space_id: string;
  rank: number;
  version: number;
  created_by: string;
  author_name: string;
  memory_id: string | null;
  body: unknown;
};
export type WhiteboardChangeRow = {
  board_id: string;
  space_id: string;
  operation_id: string;
  item_id: string;
  actor_id: string;
  actor_name: string;
  changed_at: string;
};
export type JournalMood = "happy" | "calm" | "grateful" | "nostalgic" | "difficult";
export type JournalEntryRow = {
  id: string;
  space_id: string;
  user_id: string;
  author_name: string;
  entry_on: string;
  title: string;
  story: string;
  mood: JournalMood | null;
  board_id: string | null;
  created_at: string;
  updated_at: string;
};
export type JournalLinkRow = { space_id: string; entry_id: string; memory_id: string };
export type JournalCommentRow = {
  id: string;
  space_id: string;
  entry_id: string;
  user_id: string;
  author_name: string;
  body: string;
  created_at: string;
};
export type CapsuleRow = {
  id: string;
  space_id: string;
  user_id: string;
  author_name: string;
  title: string;
  opens_at: string;
  created_at: string;
  state: "draft" | "sealed" | "available" | "opened";
};
export type CapsuleAssetRow = {
  id: string;
  space_id: string;
  capsule_id: string;
  filename: string;
  mime_type: string;
  bytes: number;
  path: string;
  preview_path: string | null;
  removed_at: string | null;
  created_at: string;
};
type Table<Row, Insert> = { Row: Row; Insert: Insert; Update: Partial<Insert>; Relationships: [] };
type Rpc<Args, Returns> = { Args: Args; Returns: Returns };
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
        Omit<GroupRow, "id" | "user_id" | "created_at" | "is_favorite"> & {
          id?: string;
          user_id?: string;
          created_at?: string;
          is_favorite?: boolean;
        }
      >;
      places: Table<
        PlaceRow,
        Pick<PlaceRow, "name" | "space_id"> & Partial<Omit<PlaceRow, "name" | "space_id">>
      >;
      group_members: Table<
        MemberRow,
        Omit<MemberRow, "created_at" | "user_id"> & { created_at?: string; user_id?: string }
      >;
      space_favorites: Table<
        FavoriteRow,
        Pick<FavoriteRow, "space_id"> & Partial<Omit<FavoriteRow, "space_id">>
      >;
      plans: Table<PlanRow, never>;
      plan_memories: Table<PlanMemoryRow, never>;
      plan_draws: Table<PlanDrawRow, never>;
      whiteboards: Table<WhiteboardRow, never>;
      journal_entries: Table<JournalEntryRow, never>;
      journal_memories: Table<JournalLinkRow, never>;
      journal_comments: Table<JournalCommentRow, never>;
      capsule_messages: Table<{ space_id: string; capsule_id: string; message: string }, never>;
      capsule_assets: Table<CapsuleAssetRow, never>;
      capsule_recipients: Table<
        { space_id: string; capsule_id: string; user_id: string; opened_at: string | null },
        never
      >;
      whiteboard_items: Table<WhiteboardItemRow, never>;
      whiteboard_changes: Table<WhiteboardChangeRow, never>;
      place_territories: Table<TerritoryRow, never>;
      territory_favorites: Table<
        TerritoryFavoriteRow,
        TerritoryKey & { space_id: string; user_id?: string }
      >;
    };
    Views: {};
    Functions: {
      list_my_spaces: Rpc<Record<PropertyKey, never>, SpaceRow[]>;
      save_journal_entry: Rpc<
        {
          p_space: string;
          p_entry: string | null;
          p_title: string;
          p_story: string;
          p_on: string;
          p_mood: JournalMood | null;
          p_board: string | null;
          p_memories: string[];
        },
        string
      >;
      add_journal_comment: Rpc<{ p_space: string; p_entry: string; p_body: string }, string>;
      list_time_capsules: Rpc<{ p_space: string }, CapsuleRow[]>;
      save_capsule_draft: Rpc<
        {
          p_space: string;
          p_capsule: string | null;
          p_title: string;
          p_message: string;
          p_opens: string;
          p_recipients: string[];
        },
        string
      >;
      reserve_capsule_file: Rpc<
        { p_space: string; p_capsule: string; p_filename: string; p_mime: string; p_bytes: number },
        CapsuleAssetRow[]
      >;
      remove_capsule_file: Rpc<{ p_space: string; p_capsule: string; p_file: string }, null>;
      seal_time_capsule: Rpc<{ p_space: string; p_capsule: string }, null>;
      open_time_capsule: Rpc<{ p_space: string; p_capsule: string }, null>;
      archive_capsule_draft: Rpc<{ p_space: string; p_capsule: string }, null>;
      save_whiteboard: Rpc<
        {
          p_space: string;
          p_board: string | null;
          p_title: string;
          p_background: WhiteboardBackground;
          p_copy?: string | null;
        },
        string
      >;
      archive_whiteboard: Rpc<{ p_space: string; p_board: string }, null>;
      whiteboard_collaborators: Rpc<
        { p_space: string; p_board: string },
        Array<Pick<WhiteboardChangeRow, "actor_id" | "actor_name" | "changed_at">>
      >;
      edit_whiteboard_item: Rpc<
        {
          p_space: string;
          p_board: string;
          p_item: string;
          p_op: string;
          p_version: number;
          p_rank: number;
          p_body: unknown;
        },
        WhiteboardItemRow[]
      >;
      save_constellation: Rpc<
        { p_space: string | null; p_name: string; p_description: string; p_avatar: SpaceAvatar },
        string
      >;
      constellation_members: Rpc<{ p_space: string }, ConstellationMember[]>;
      change_constellation_member: Rpc<
        { p_space: string; p_member: string; p_role: "revoke" },
        null
      >;
      leave_constellation: Rpc<{ p_space: string }, null>;
      archive_constellation: Rpc<{ p_space: string }, null>;
      create_space_invitation: Rpc<{ p_space: string; p_email: string | null }, string>;
      set_constellation_cover: Rpc<{ p_space: string; p_path: string | null }, null>;
      list_space_invitations: Rpc<{ p_space: string }, SpaceInvitation[]>;
      list_incoming_space_invitations: Rpc<Record<never, never>, InvitationPreview[]>;
      send_space_invitation: Rpc<{ p_space: string; p_email: string }, string>;
      answer_incoming_space_invitation: Rpc<
        { p_invitation: string; p_accept: boolean },
        string | null
      >;
      constellation_album_cards: Rpc<
        { p_space: string; p_limit?: number; p_favorites_only?: boolean },
        (GroupRow & { memory_count: number; cover: MemoryRow | null })[]
      >;
      constellation_favorite_memories: Rpc<{ p_space: string }, MemoryRow[]>;
      constellation_memory_anniversaries: Rpc<{ p_space: string; p_on: string }, MemoryRow[]>;
      revoke_space_invitation: Rpc<{ p_space: string; p_invitation: string }, null>;
      preview_space_invitation: Rpc<{ p_token: string }, InvitationPreview[]>;
      answer_space_invitation: Rpc<
        { p_invitation: string; p_token: string; p_accept: boolean },
        string | null
      >;
      reserve_memory_upload: Rpc<
        { p_space: string; p_id: string; p_mime: string; p_size: number },
        string
      >;
      finish_memory_upload: Rpc<
        {
          p_space: string;
          p_id: string;
          p_title: string;
          p_story: string;
          p_location: string;
          p_captured_on: string;
          p_group: string | null;
        },
        string
      >;
      cancel_memory_upload: Rpc<{ p_space: string; p_id: string }, boolean>;
      transfer_memory: Rpc<
        { p_from: string; p_memory: string; p_to: string; p_move: boolean },
        string
      >;
      save_constellation_plan: Rpc<
        {
          p_space: string;
          p_plan: string | null;
          p_fields: PlanFields;
          p_memories: string[];
          p_create_album: boolean;
        },
        string
      >;
      accept_plan_draw: Rpc<
        {
          p_space: string;
          p_draw: string;
          p_plan: string | null;
          p_temporary: string | null;
          p_people: string[];
        },
        null
      >;
      save_territory_status: Rpc<
        {
          p_space: string;
          p_country: string;
          p_level: PlaceLevel;
          p_code: string;
          p_name: string;
          p_status: PlaceStatus;
        },
        null
      >;
    };
    Enums: {};
    CompositeTypes: {};
  };
};
