export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      citations: {
        Row: {
          message_id: string
          n: number
          owner_id: string
          passage_id: string
          quote: string
        }
        Insert: {
          message_id: string
          n: number
          owner_id: string
          passage_id: string
          quote: string
        }
        Update: {
          message_id?: string
          n?: number
          owner_id?: string
          passage_id?: string
          quote?: string
        }
        Relationships: [
          {
            foreignKeyName: "citations_message_id_owner_id_fkey"
            columns: ["message_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "citations_passage_id_owner_id_fkey"
            columns: ["passage_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "passages"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          id: string
          last_message_at: string
          owner_id: string
          pinned: boolean
          title: string
        }
        Insert: {
          created_at?: string
          id?: string
          last_message_at?: string
          owner_id?: string
          pinned?: boolean
          title?: string
        }
        Update: {
          created_at?: string
          id?: string
          last_message_at?: string
          owner_id?: string
          pinned?: boolean
          title?: string
        }
        Relationships: []
      }
      documents: {
        Row: {
          bytes: number
          created_at: string
          error: string | null
          filename: string
          id: string
          mime: string
          owner_id: string
          page_count: number | null
          processing_since: string | null
          status: string
          storage_path: string
          title: string
        }
        Insert: {
          bytes: number
          created_at?: string
          error?: string | null
          filename: string
          id?: string
          mime: string
          owner_id?: string
          page_count?: number | null
          processing_since?: string | null
          status?: string
          storage_path: string
          title: string
        }
        Update: {
          bytes?: number
          created_at?: string
          error?: string | null
          filename?: string
          id?: string
          mime?: string
          owner_id?: string
          page_count?: number | null
          processing_since?: string | null
          status?: string
          storage_path?: string
          title?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          kept: boolean
          owner_id: string
          reply_to: string | null
          role: string
          status: string
          variant: string | null
        }
        Insert: {
          content?: string
          conversation_id: string
          created_at?: string
          id?: string
          kept?: boolean
          owner_id?: string
          reply_to?: string | null
          role: string
          status?: string
          variant?: string | null
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          kept?: boolean
          owner_id?: string
          reply_to?: string | null
          role?: string
          status?: string
          variant?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_owner_id_fkey"
            columns: ["conversation_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "messages_reply_to_fkey"
            columns: ["reply_to"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      passages: {
        Row: {
          body: string
          document_id: string
          id: string
          ordinal: number
          owner_id: string
          page: number | null
          tsv: unknown
        }
        Insert: {
          body: string
          document_id: string
          id?: string
          ordinal: number
          owner_id: string
          page?: number | null
          tsv?: unknown
        }
        Update: {
          body?: string
          document_id?: string
          id?: string
          ordinal?: number
          owner_id?: string
          page?: number | null
          tsv?: unknown
        }
        Relationships: [
          {
            foreignKeyName: "passages_document_id_owner_id_fkey"
            columns: ["document_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      reports: {
        Row: {
          body: Json
          conversation_id: string | null
          created_at: string
          id: string
          owner_id: string
          title: string
        }
        Insert: {
          body: Json
          conversation_id?: string | null
          created_at?: string
          id?: string
          owner_id?: string
          title: string
        }
        Update: {
          body?: Json
          conversation_id?: string | null
          created_at?: string
          id?: string
          owner_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_conversation_id_owner_id_fkey"
            columns: ["conversation_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      search_passages: {
        Args: { p_documents?: string[]; p_limit?: number; p_query: string }
        Returns: {
          body: string
          document_id: string
          document_title: string
          page: number
          passage_id: string
          rank: number
          snippet: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
