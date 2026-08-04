// Supabase Database types - keep in sync with supabase/migrations/0001_init.sql

export type UserRole = "planner" | "venue_manager" | "cvb_admin";

export type RequestStatus =
  | "submitted"
  | "out_for_review"
  | "confirmed"
  | "declined";

export type VenueResponseStatus = "pending" | "accepted" | "declined" | "tentative";

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  venue_id: string | null;
  created_at: string;
}

export interface Venue {
  id: string;
  name: string;
  capacity: number;
  amenities: string[];
  status: string;
  created_at: string;
}

export interface BookingRequest {
  id: string;
  planner_id: string;
  event_name: string;
  event_type: string;
  start_date: string;
  end_date: string;
  attendee_count: number;
  status: RequestStatus;
  created_at: string;
  updated_at: string;
}

export interface RequestVenue {
  id: string;
  request_id: string;
  venue_id: string;
  status: VenueResponseStatus;
  responded_at: string | null;
}

export type CalendarProvider = "google" | "apple" | "other";
export type SyncStatus = "never_synced" | "ok" | "error";

export interface VenueCalendarFeed {
  id: string;
  venue_id: string;
  ics_url: string;
  provider: CalendarProvider;
  last_synced_at: string | null;
  last_sync_status: SyncStatus;
  last_sync_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface VenueBusyBlock {
  id: string;
  venue_id: string;
  starts_at: string;
  ends_at: string;
  external_uid: string;
  synced_at: string;
}

// Convenience composite types used by the UI.

export interface RequestWithVenues extends BookingRequest {
  venues: Array<RequestVenue & { venue: Venue }>;
}

export interface VenueInboxRow {
  request_id: string;
  event_name: string;
  event_type: string;
  start_date: string;
  end_date: string;
  attendee_count: number;
  status: VenueResponseStatus;
  responded_at: string | null;
  request_status: RequestStatus;
  planner_email: string;
  planner_name: string | null;
}

// Database type for @supabase/ssr. Inserted into client.ts / server.ts / middleware.ts.
//
// IMPORTANT: every Tables[name] entry MUST include a `Relationships` tuple array.
// Without it, postgrest-js collapses the inferred result types to `never` for
// joined queries. Adding `CompositeTypes: Record<string, never>` similarly
// satisfies the v2 schema constraint.

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Omit<Profile, "created_at"> & { created_at?: string };
        Update: Partial<Profile>;
        Relationships: [];
      };
      venues: {
        Row: Venue;
        Insert: Omit<Venue, "id" | "created_at"> & { id?: string; created_at?: string };
        Update: Partial<Venue>;
        Relationships: [];
      };
      requests: {
        Row: BookingRequest;
        Insert: Omit<BookingRequest, "id" | "created_at" | "updated_at" | "status"> & {
          id?: string;
          status?: RequestStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<BookingRequest>;
        Relationships: [
          {
            foreignKeyName: "requests_planner_id_fkey";
            columns: ["planner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      request_venues: {
        Row: RequestVenue;
        Insert: Omit<RequestVenue, "id" | "responded_at"> & {
          id?: string;
          responded_at?: string | null;
        };
        Update: Partial<RequestVenue>;
        Relationships: [
          {
            foreignKeyName: "request_venues_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "requests";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "request_venues_venue_id_fkey";
            columns: ["venue_id"];
            isOneToOne: false;
            referencedRelation: "venues";
            referencedColumns: ["id"];
          }
        ];
      };
      venue_calendar_feeds: {
        Row: VenueCalendarFeed;
        Insert: Omit<VenueCalendarFeed, "id" | "created_at" | "updated_at" | "last_synced_at" | "last_sync_status" | "last_sync_error"> & {
          id?: string;
          created_at?: string;
          updated_at?: string;
          last_synced_at?: string | null;
          last_sync_status?: SyncStatus;
          last_sync_error?: string | null;
        };
        Update: Partial<VenueCalendarFeed>;
        Relationships: [
          {
            foreignKeyName: "venue_calendar_feeds_venue_id_fkey";
            columns: ["venue_id"];
            isOneToOne: true;
            referencedRelation: "venues";
            referencedColumns: ["id"];
          }
        ];
      };
      venue_busy_blocks: {
        Row: VenueBusyBlock;
        Insert: Omit<VenueBusyBlock, "id" | "synced_at"> & {
          id?: string;
          synced_at?: string;
        };
        Update: Partial<VenueBusyBlock>;
        Relationships: [
          {
            foreignKeyName: "venue_busy_blocks_venue_id_fkey";
            columns: ["venue_id"];
            isOneToOne: false;
            referencedRelation: "venues";
            referencedColumns: ["id"];
          }
        ];
      };
    };
    Views: {
      venue_calendar_status: {
        Row: {
          venue_id: string;
          provider: CalendarProvider;
          last_synced_at: string | null;
          last_sync_status: SyncStatus;
        };
        Relationships: [];
      };
    };
    Functions: Record<string, never>;
    Enums: {
      user_role: UserRole;
      request_status: RequestStatus;
      venue_response_status: VenueResponseStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};
