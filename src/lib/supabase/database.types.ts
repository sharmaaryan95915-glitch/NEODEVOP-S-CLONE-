
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"details": NonNullable<Json>,"entity_id": string | null,"entity_type": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"entity_id"?: string | null,"entity_type": string,"id"?: string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"entity_id"?: string | null,"entity_type"?: string,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "employee_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "audit_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"manager_assignments": {
                  Row: {
                    "assigned_by": string | null,"created_at": string,"ended_at": string | null,"ended_by": string | null,"id": string,"manager_id": string,"started_at": string,"telecaller_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_by"?: string | null,"created_at"?: string,"ended_at"?: string | null,"ended_by"?: string | null,"id"?: string,"manager_id": string,"started_at"?: string,"telecaller_id": string
                  }
                  Update: {
                    "assigned_by"?: string | null,"created_at"?: string,"ended_at"?: string | null,"ended_by"?: string | null,"id"?: string,"manager_id"?: string,"started_at"?: string,"telecaller_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "manager_assignments_assigned_by_fkey"
      columns: ["assigned_by"]
isOneToOne: false
      referencedRelation: "employee_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "manager_assignments_assigned_by_fkey"
      columns: ["assigned_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "manager_assignments_ended_by_fkey"
      columns: ["ended_by"]
isOneToOne: false
      referencedRelation: "employee_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "manager_assignments_ended_by_fkey"
      columns: ["ended_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "manager_assignments_manager_id_fkey"
      columns: ["manager_id"]
isOneToOne: false
      referencedRelation: "employee_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "manager_assignments_manager_id_fkey"
      columns: ["manager_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "manager_assignments_telecaller_id_fkey"
      columns: ["telecaller_id"]
isOneToOne: false
      referencedRelation: "employee_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "manager_assignments_telecaller_id_fkey"
      columns: ["telecaller_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"created_by": string | null,"full_name": string,"id": string,"is_active": boolean,"last_login_at": string | null,"mobile": string,"role": Database["public"]['Enums']["app_role"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"full_name": string,"id": string,"is_active"?: boolean,"last_login_at"?: string | null,"mobile": string,"role": Database["public"]['Enums']["app_role"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"full_name"?: string,"id"?: string,"is_active"?: boolean,"last_login_at"?: string | null,"mobile"?: string,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "employee_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"team_memberships": {
                  Row: {
                    "assigned_by": string | null,"created_at": string,"ended_at": string | null,"ended_by": string | null,"id": string,"profile_id": string,"started_at": string,"team_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_by"?: string | null,"created_at"?: string,"ended_at"?: string | null,"ended_by"?: string | null,"id"?: string,"profile_id": string,"started_at"?: string,"team_id": string
                  }
                  Update: {
                    "assigned_by"?: string | null,"created_at"?: string,"ended_at"?: string | null,"ended_by"?: string | null,"id"?: string,"profile_id"?: string,"started_at"?: string,"team_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_memberships_assigned_by_fkey"
      columns: ["assigned_by"]
isOneToOne: false
      referencedRelation: "employee_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_memberships_assigned_by_fkey"
      columns: ["assigned_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_memberships_ended_by_fkey"
      columns: ["ended_by"]
isOneToOne: false
      referencedRelation: "employee_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_memberships_ended_by_fkey"
      columns: ["ended_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_memberships_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "employee_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_memberships_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_memberships_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "team_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_memberships_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"teams": {
                  Row: {
                    "created_at": string,"created_by": string | null,"description": string | null,"id": string,"is_active": boolean,"manager_id": string | null,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"is_active"?: boolean,"manager_id"?: string | null,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"is_active"?: boolean,"manager_id"?: string | null,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teams_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "employee_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_manager_id_fkey"
      columns: ["manager_id"]
isOneToOne: false
      referencedRelation: "employee_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_manager_id_fkey"
      columns: ["manager_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "employee_directory": {
                  Row: {
                    "created_at": string,"full_name": string,"id": string,"is_active": boolean,"last_login_at": string | null,"manager_id": string | null,"manager_name": string | null,"mobile": string,"role": Database["public"]['Enums']["app_role"],"team_id": string | null,"team_name": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "manager_assignments_manager_id_fkey"
      columns: ["manager_id"]
isOneToOne: false
      referencedRelation: "employee_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "manager_assignments_manager_id_fkey"
      columns: ["manager_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_memberships_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "team_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_memberships_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"team_overview": {
                  Row: {
                    "created_at": string,"description": string | null,"id": string,"is_active": boolean,"manager_id": string | null,"manager_name": string | null,"member_count": number | null,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "teams_manager_id_fkey"
      columns: ["manager_id"]
isOneToOne: false
      referencedRelation: "employee_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_manager_id_fkey"
      columns: ["manager_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "_active_admin_count":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"_assert_admin":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"_assert_manager_unassigned":
{ Args: { "p_manager": string }; Returns: undefined
                           },
"_audit":
{ Args: { "p_action": string,"p_details"?: Json,"p_entity_id": string,"p_entity_type": string }; Returns: undefined
                           },
"_clean_name":
{ Args: { "p": string }; Returns: string
                           },
"_end_manager_assignment":
{ Args: { "p_telecaller": string }; Returns: string
                           },
"_set_manager_assignment":
{ Args: { "p_manager": string,"p_telecaller": string }; Returns: boolean
                           },
"_set_team_membership":
{ Args: { "p_profile": string,"p_team": string }; Returns: string
                           },
"admin_assign_to_team":
{ Args: { "p_profile_ids": (string)[],"p_team_id": string }; Returns: number
                           },
"admin_create_team":
{ Args: { "p_description": string,"p_manager_id": string,"p_name": string }; Returns: string
                           },
"admin_log_password_reset":
{ Args: { "p_id": string }; Returns: undefined
                           },
"admin_register_employee":
{ Args: { "p_full_name": string,"p_manager_id"?: string,"p_mobile": string,"p_role": Database["public"]['Enums']["app_role"],"p_team_id"?: string,"p_user_id": string }; Returns: string
                           },
"admin_remove_from_team":
{ Args: { "p_profile_id": string }; Returns: undefined
                           },
"admin_set_employee_active":
{ Args: { "p_active": boolean,"p_id": string }; Returns: undefined
                           },
"admin_set_reporting_manager":
{ Args: { "p_manager_id": string,"p_telecaller_id": string }; Returns: undefined
                           },
"admin_update_employee":
{ Args: { "p_full_name": string,"p_id": string,"p_mobile": string,"p_role": Database["public"]['Enums']["app_role"] }; Returns: undefined
                           },
"admin_update_team":
{ Args: { "p_description": string,"p_id": string,"p_is_active": boolean,"p_manager_id": string,"p_name": string }; Returns: undefined
                           },
"current_app_role":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["app_role"]
                           },
"get_my_manager":
{ Args: Record<PropertyKey, never>; Returns: {
              "full_name": string,"id": string,"mobile": string,"since": string
            }[]
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_member_of_team":
{ Args: { "target_team": string }; Returns: boolean
                           },
"leads_team":
{ Args: { "target_team": string }; Returns: boolean
                           },
"manages_profile":
{ Args: { "target": string }; Returns: boolean
                           },
"record_login":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           }
          }
          Enums: {
            "app_role": "admin"|"sales_manager"|"telecaller"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "app_role": ["admin", "sales_manager", "telecaller"]
          }
        }
} as const
