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
      bill_items: {
        Row: {
          bill_id: string
          created_at: string
          id: string
          item_id: string
          price_paise: number | null
          qty: number
          unit: string
        }
        ComputedFields: never
        Insert: {
          bill_id: string
          created_at?: string
          id?: string
          item_id: string
          price_paise?: number | null
          qty?: number
          unit?: string
        }
        Update: {
          bill_id?: string
          created_at?: string
          id?: string
          item_id?: string
          price_paise?: number | null
          qty?: number
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "bill_items_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bill_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      bills: {
        Row: {
          added_by: string | null
          category_id: string
          created_at: string
          deleted_at: string | null
          id: string
          note: string | null
          payment_mode: string
          price_missing: boolean | null
          recurring_id: string | null
          space_id: string
          spent_on: string
          total_paise: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          category_id: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          note?: string | null
          payment_mode?: string
          price_missing?: never
          recurring_id?: string | null
          space_id: string
          spent_on?: string
          total_paise?: number | null
          updated_at?: string
        }
        Update: {
          added_by?: string | null
          category_id?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          note?: string | null
          payment_mode?: string
          price_missing?: never
          recurring_id?: string | null
          space_id?: string
          spent_on?: string
          total_paise?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bills_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bills_recurring_id_fkey"
            columns: ["recurring_id"]
            isOneToOne: false
            referencedRelation: "recurring_bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bills_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_alerts: {
        Row: {
          level: string
          month: string
          sent_at: string
          space_id: string
        }
        ComputedFields: never
        Insert: {
          level: string
          month: string
          sent_at?: string
          space_id: string
        }
        Update: {
          level?: string
          month?: string
          sent_at?: string
          space_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_alerts_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          emoji: string
          id: string
          is_fixed: boolean
          name: string
          sort_order: number
          space_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji?: string
          id?: string
          is_fixed?: boolean
          name: string
          sort_order?: number
          space_id?: string | null
        }
        Update: {
          created_at?: string
          emoji?: string
          id?: string
          is_fixed?: boolean
          name?: string
          sort_order?: number
          space_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "categories_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      items: {
        Row: {
          category_id: string | null
          created_at: string
          created_by: string | null
          default_unit: string
          emoji: string
          id: string
          image_url: string | null
          name: string
          sort_order: number
          space_id: string | null
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          default_unit?: string
          emoji?: string
          id?: string
          image_url?: string | null
          name: string
          sort_order?: number
          space_id?: string | null
        }
        Update: {
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          default_unit?: string
          emoji?: string
          id?: string
          image_url?: string | null
          name?: string
          sort_order?: number
          space_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          lang: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          lang?: string
          p256dh: string
          user_id?: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          lang?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      recurring_bills: {
        Row: {
          category_id: string
          created_at: string
          created_by: string | null
          day_of_month: number
          id: string
          note: string | null
          payment_mode: string
          posted_through: string | null
          space_id: string
          starts_on: string
          total_paise: number
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          created_by?: string | null
          day_of_month: number
          id?: string
          note?: string | null
          payment_mode?: string
          posted_through?: string | null
          space_id: string
          starts_on?: string
          total_paise: number
        }
        Update: {
          category_id?: string
          created_at?: string
          created_by?: string | null
          day_of_month?: number
          id?: string
          note?: string | null
          payment_mode?: string
          posted_through?: string | null
          space_id?: string
          starts_on?: string
          total_paise?: number
        }
        Relationships: [
          {
            foreignKeyName: "recurring_bills_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_bills_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      space_budgets: {
        Row: {
          amount_paise: number | null
          category_id: string | null
          created_at: string
          created_by: string | null
          effective_from: string
          id: string
          include_fixed: boolean
          space_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paise?: number | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          effective_from?: string
          id?: string
          include_fixed?: boolean
          space_id: string
          updated_at?: string
        }
        Update: {
          amount_paise?: number | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          effective_from?: string
          id?: string
          include_fixed?: boolean
          space_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_budgets_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "space_budgets_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      space_members: {
        Row: {
          budget_alerts: boolean
          display_name: string
          joined_at: string
          role: string
          space_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          budget_alerts?: boolean
          display_name: string
          joined_at?: string
          role?: string
          space_id: string
          user_id: string
        }
        Update: {
          budget_alerts?: boolean
          display_name?: string
          joined_at?: string
          role?: string
          space_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_members_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      spaces: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          invite_code: string
          name: string
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          invite_code: string
          name: string
          type?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          invite_code?: string
          name?: string
          type?: string
        }
        Relationships: []
      }
    }
    Views: {
      item_last_price: {
        Row: {
          created_at: string | null
          item_id: string | null
          price_paise: number | null
          qty: number | null
          space_id: string | null
          spent_on: string | null
          unit: string | null
          unit_price_paise: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "bill_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bills_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      budget_alert_candidates: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_paise: number
          month: string
          sent: string[]
          space_id: string
          spent_paise: number
        }[]
      }
      budget_push_targets: {
        Args: { p_space_id: string }
        Returns: {
          auth: string
          endpoint: string
          id: string
          lang: string
          p256dh: string
        }[]
      }
      claim_budget_alerts: {
        Args: { p_levels: string[]; p_month: string; p_space_id: string }
        Returns: string[]
      }
      consume_ai_parse: { Args: Record<PropertyKey, never>; Returns: number }
      create_space: {
        Args: { p_display_name?: string; p_name: string }
        Returns: {
          created_at: string
          created_by: string | null
          id: string
          invite_code: string
          name: string
          type: string
        }
        SetofOptions: {
          from: "*"
          to: "spaces"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      delete_my_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      get_budget: {
        Args: { p_month: string; p_space_id: string }
        Returns: Json
      }
      get_month_insights: {
        Args: { p_month: string; p_space_id: string }
        Returns: Json
      }
      join_space: {
        Args: { p_code: string; p_display_name?: string }
        Returns: {
          created_at: string
          created_by: string | null
          id: string
          invite_code: string
          name: string
          type: string
        }
        SetofOptions: {
          from: "*"
          to: "spaces"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      leave_space: { Args: { p_space_id: string }; Returns: undefined }
      log_app_error: {
        Args: { p_message: string; p_where: string }
        Returns: undefined
      }
      post_due_recurring: { Args: { p_space_id: string }; Returns: number }
      purge_deleted_bills: { Args: { p_limit?: number }; Returns: number }
      reminder_targets: {
        Args: Record<PropertyKey, never>
        Returns: {
          auth: string
          endpoint: string
          id: string
          lang: string
          p256dh: string
        }[]
      }
      remove_member: {
        Args: { p_space_id: string; p_user_id: string }
        Returns: undefined
      }
      rotate_invite_code: { Args: { p_space_id: string }; Returns: string }
      save_bill: {
        Args: {
          p_category_id: string
          p_id: string
          p_insert_only?: boolean
          p_items?: Json
          p_note?: string
          p_payment_mode?: string
          p_space_id: string
          p_spent_on: string
          p_total_paise: number
        }
        Returns: string
      }
      save_push_subscription: {
        Args: {
          p_auth: string
          p_endpoint: string
          p_lang: string
          p_p256dh: string
        }
        Returns: undefined
      }
      set_space_budget: {
        Args: {
          p_amount_paise?: number
          p_include_fixed: boolean
          p_space_id: string
        }
        Returns: {
          amount_paise: number | null
          category_id: string | null
          created_at: string
          created_by: string | null
          effective_from: string
          id: string
          include_fixed: boolean
          space_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "space_budgets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      space_categories: {
        Args: { p_space_id: string }
        Returns: {
          emoji: string
          id: string
          is_custom: boolean
          is_fixed: boolean
          name: string
          sort_order: number
          use_count: number
        }[]
      }
      space_deleted_bills: {
        Args: { p_space_id: string }
        Returns: {
          added_by_name: string
          can_restore: boolean
          category_emoji: string
          category_name: string
          deleted_at: string
          id: string
          item_names: string[]
          note: string
          spent_on: string
          total_paise: number
        }[]
      }
      space_history: {
        Args: {
          p_category?: string
          p_member?: string
          p_month: string
          p_space_id: string
        }
        Returns: Json
      }
      space_items: {
        Args: { p_space_id: string }
        Returns: {
          category_id: string
          default_unit: string
          emoji: string
          id: string
          image_url: string
          is_custom: boolean
          name: string
          sort_order: number
          use_count: number
        }[]
      }
      space_search: {
        Args: { p_names?: string[]; p_query: string; p_space_id: string }
        Returns: Json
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
