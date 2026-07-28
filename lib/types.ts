// Supabase Database types - keep in sync with supabase/migrations/0001_init.sql

export type UserRole = "planner" | "venue_manager" | "cvb_admin";

export type RequestStatus =
  | "submitted"
  | "out_for_review"
  | "confirmed"
  | "declined";

export type VenueResponseStatus = "pending" | "accepted" | "declined";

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
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      user_role: UserRole;
      request_status: RequestStatus;
      venue_response_status: VenueResponseStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};
