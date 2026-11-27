// ============================================================================
// types/database.ts — Tipos TypeScript para la base de datos
// ============================================================================
// Usamos `type` (en lugar de `interface`) y declaramos `Relationships` y
// `Views` para ser 100% compatibles con GenericSchema de @supabase/supabase-js v2.
// ============================================================================

export type EventStatus = 'draft' | 'open' | 'closed' | 'drawn' | 'completed';
export type WishCategory = 'economic' | 'intermediate' | 'expensive';
export type NotificationChannel = 'email' | 'whatsapp';
export type NotificationStatus = 'pending' | 'sent' | 'failed';
export type NotificationType =
  | 'registration_confirmation'
  | 'draw_result'
  | 'anonymous_message'
  | 'delivery_reminder'
  | 'event_update';

export type ParticipantPreferences = {
  favorite_colors?: string[];
  interests?: string[];
  personal_tastes?: string;
  do_not_want?: string;
  additional_info?: string;
};

// ============================================================================
// EVENTS
// ============================================================================

export type EventRow = {
  id: string;
  name: string;
  description: string | null;
  delivery_date: string;
  registration_deadline: string;
  min_participants: number;
  max_participants: number;
  budget: number | null;
  currency: string;
  status: EventStatus;
  invite_code: string;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type EventInsert = {
  id?: string;
  name: string;
  description?: string | null;
  delivery_date: string;
  registration_deadline: string;
  min_participants?: number;
  max_participants?: number;
  budget?: number | null;
  currency?: string;
  status?: EventStatus;
  invite_code: string;
  created_by: string;
  created_at?: string;
  updated_at?: string;
};

export type EventUpdate = {
  name?: string;
  description?: string | null;
  delivery_date?: string;
  registration_deadline?: string;
  min_participants?: number;
  max_participants?: number;
  budget?: number | null;
  currency?: string;
  status?: EventStatus;
};

export type PublicEventInfo = {
  id: string;
  name: string;
  description: string | null;
  delivery_date: string;
  registration_deadline: string;
  status: EventStatus;
  min_participants: number;
  max_participants: number;
  budget: number | null;
  currency: string;
  participant_count: number;
};

// ============================================================================
// PARTICIPANTS
// ============================================================================

export type ParticipantRow = {
  id: string;
  event_id: string;
  user_id: string;
  name: string;
  email: string;
  phone: string | null;
  whatsapp_consent: boolean;
  preferences: ParticipantPreferences;
  wishes_completed: boolean;
  created_at: string;
  updated_at: string;
};

export type ParticipantInsert = {
  id?: string;
  event_id: string;
  user_id: string;
  name: string;
  email: string;
  phone?: string | null;
  whatsapp_consent?: boolean;
  preferences?: ParticipantPreferences;
  wishes_completed?: boolean;
};

export type ParticipantUpdate = {
  name?: string;
  phone?: string | null;
  whatsapp_consent?: boolean;
  preferences?: ParticipantPreferences;
  wishes_completed?: boolean;
};

export type PublicParticipantSummary = {
  id: string;
  name: string;
  wishes_completed: boolean;
  created_at: string;
};

// ============================================================================
// WISHES
// ============================================================================

export type WishRow = {
  id: string;
  participant_id: string;
  category: WishCategory;
  gift_name: string;
  description: string | null;
  estimated_price: number | null;
  product_url: string | null;
  created_at: string;
  updated_at: string;
};

export type WishInsert = {
  id?: string;
  participant_id: string;
  category: WishCategory;
  gift_name: string;
  description?: string | null;
  estimated_price?: number | null;
  product_url?: string | null;
};

export type WishUpdate = {
  gift_name?: string;
  description?: string | null;
  estimated_price?: number | null;
  product_url?: string | null;
};

// ============================================================================
// ASSIGNMENTS
// ============================================================================

export type AssignmentRow = {
  id: string;
  event_id: string;
  giver_id: string;
  receiver_id: string;
  created_at: string;
};

export type AssignmentInsert = {
  id?: string;
  event_id: string;
  giver_id: string;
  receiver_id: string;
};

export type MyAssignment = {
  assignment_id: string;
  receiver_id: string;
  receiver_name: string;
  receiver_preferences: ParticipantPreferences;
  assigned_at: string;
};

// ============================================================================
// ANONYMOUS_MESSAGES
// ============================================================================

export type AnonymousMessageRow = {
  id: string;
  event_id: string;
  sender_id: string;
  receiver_id: string;
  message: string;
  created_at: string;
};

export type AnonymousMessageInsert = {
  id?: string;
  event_id: string;
  sender_id: string;
  receiver_id: string;
  message: string;
};

export type ReceivedAnonymousMessage = {
  message_id: string;
  message: string;
  received_at: string;
};

// ============================================================================
// NOTIFICATIONS
// ============================================================================

export type NotificationRow = {
  id: string;
  participant_id: string;
  event_id: string;
  channel: NotificationChannel;
  notification_type: NotificationType;
  status: NotificationStatus;
  sent_at: string | null;
  error_message: string | null;
  created_at: string;
};

export type NotificationInsert = {
  id?: string;
  participant_id: string;
  event_id: string;
  channel: NotificationChannel;
  notification_type: NotificationType;
  status?: NotificationStatus;
  sent_at?: string | null;
  error_message?: string | null;
};

export type NotificationUpdate = {
  status?: NotificationStatus;
  sent_at?: string | null;
  error_message?: string | null;
};

// ============================================================================
// Tipo global de la base de datos (compatible con @supabase/supabase-js)
// ============================================================================

export type Database = {
  public: {
    Tables: {
      events: {
        Row: EventRow;
        Insert: EventInsert;
        Update: EventUpdate;
        Relationships: [];
      };
      participants: {
        Row: ParticipantRow;
        Insert: ParticipantInsert;
        Update: ParticipantUpdate;
        Relationships: [
          {
            foreignKeyName: 'participants_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
        ];
      };
      wishes: {
        Row: WishRow;
        Insert: WishInsert;
        Update: WishUpdate;
        Relationships: [
          {
            foreignKeyName: 'wishes_participant_id_fkey';
            columns: ['participant_id'];
            isOneToOne: false;
            referencedRelation: 'participants';
            referencedColumns: ['id'];
          },
        ];
      };
      assignments: {
        Row: AssignmentRow;
        Insert: AssignmentInsert;
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: 'assignments_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'assignments_giver_id_fkey';
            columns: ['giver_id'];
            isOneToOne: false;
            referencedRelation: 'participants';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'assignments_receiver_id_fkey';
            columns: ['receiver_id'];
            isOneToOne: false;
            referencedRelation: 'participants';
            referencedColumns: ['id'];
          },
        ];
      };
      anonymous_messages: {
        Row: AnonymousMessageRow;
        Insert: AnonymousMessageInsert;
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: 'anonymous_messages_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: NotificationRow;
        Insert: NotificationInsert;
        Update: NotificationUpdate;
        Relationships: [
          {
            foreignKeyName: 'notifications_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_participant_id_fkey';
            columns: ['participant_id'];
            isOneToOne: false;
            referencedRelation: 'participants';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      get_event_by_invite_code: {
        Args: { p_invite_code: string };
        Returns: PublicEventInfo[];
      };
      get_event_participants_summary: {
        Args: { p_event_id: string };
        Returns: PublicParticipantSummary[];
      };
      get_my_assignment: {
        Args: { p_event_id: string };
        Returns: MyAssignment[];
      };
      get_receiver_wishes: {
        Args: { p_event_id: string };
        Returns: {
          wish_id: string;
          category: WishCategory;
          gift_name: string;
          description: string | null;
          estimated_price: number | null;
          product_url: string | null;
        }[];
      };
      get_anonymous_messages_for_me: {
        Args: { p_event_id: string };
        Returns: ReceivedAnonymousMessage[];
      };
      get_my_participant_id: {
        Args: { p_event_id: string };
        Returns: string | null;
      };
      execute_event_draw: {
        Args: {
          p_event_id: string;
          p_organizer_id: string;
          p_assignments: { giver_id: string; receiver_id: string }[];
        };
        Returns: {
          total_assignments: number;
          drawn_at: string;
        }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
