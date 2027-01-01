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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      campaign_clocks: {
        Row: {
          campaign_id: string
          clock_key: string
          created_at: string
          data: NonNullable<Json>
          filled: number
          hidden: boolean
          id: string
          label: string
          segments: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          clock_key: string
          created_at?: string
          data?: NonNullable<Json>
          filled?: number
          hidden?: boolean
          id?: string
          label: string
          segments?: number
          updated_at?: string
        }
        Update: {
          campaign_id?: string
          clock_key?: string
          created_at?: string
          data?: NonNullable<Json>
          filled?: number
          hidden?: boolean
          id?: string
          label?: string
          segments?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_clocks_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_cyberware: {
        Row: {
          campaign_id: string
          created_at: string
          foundational_for: string | null
          humanity_loss_rolled: number
          id: string
          install_location: string | null
          installed_by_npc_id: string | null
          installed_day: number
          item_id: string
          request_id: string | null
          source_character_cyberware_id: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string
          foundational_for?: string | null
          humanity_loss_rolled?: number
          id?: string
          install_location?: string | null
          installed_by_npc_id?: string | null
          installed_day: number
          item_id: string
          request_id?: string | null
          source_character_cyberware_id?: string | null
        }
        Update: {
          campaign_id?: string
          created_at?: string
          foundational_for?: string | null
          humanity_loss_rolled?: number
          id?: string
          install_location?: string | null
          installed_by_npc_id?: string | null
          installed_day?: number
          item_id?: string
          request_id?: string | null
          source_character_cyberware_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_cyberware_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_cyberware_campaign_id_foundational_for_fkey"
            columns: ["campaign_id", "foundational_for"]
            isOneToOne: false
            referencedRelation: "campaign_cyberware"
            referencedColumns: ["campaign_id", "id"]
          },
          {
            foreignKeyName: "campaign_cyberware_installed_by_same_campaign_fkey"
            columns: ["campaign_id", "installed_by_npc_id"]
            isOneToOne: false
            referencedRelation: "campaign_npcs"
            referencedColumns: ["campaign_id", "id"]
          },
        ]
      }
      campaign_evenings: {
        Row: {
          campaign_id: string
          location_key: string
          request_id: string
          revision: number
          state: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          location_key: string
          request_id: string
          revision: number
          state: NonNullable<Json>
        }
        Update: {
          campaign_id?: string
          location_key?: string
          request_id?: string
          revision?: number
          state?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "campaign_evenings_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_events: {
        Row: {
          beat_id: string | null
          campaign_id: string
          created_at: string
          data: NonNullable<Json>
          id: string
          roll: Json | null
          seq: number
          summary: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          beat_id?: string | null
          campaign_id: string
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          roll?: Json | null
          seq?: number
          summary?: string | null
          type: string
        }
        Update: {
          beat_id?: string | null
          campaign_id?: string
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          roll?: Json | null
          seq?: number
          summary?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_events_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_factions: {
        Row: {
          campaign_id: string
          faction_id: string
          id: string
          name: string
          notes: string | null
          standing: number
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          faction_id: string
          id?: string
          name: string
          notes?: string | null
          standing?: number
        }
        Update: {
          campaign_id?: string
          faction_id?: string
          id?: string
          name?: string
          notes?: string | null
          standing?: number
        }
        Relationships: [
          {
            foreignKeyName: "campaign_factions_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_feedback: {
        Row: {
          campaign_id: string
          game_day: number
          game_revision: string | null
          id: number
          interaction_excerpt: string | null
          interaction_seq: number | null
          message: string
          place_key: string | null
          submission_id: string
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          game_day: number
          game_revision?: string | null
          id?: never
          interaction_excerpt?: string | null
          interaction_seq?: number | null
          message: string
          place_key?: string | null
          submission_id: string
          submitted_at?: string
        }
        Update: {
          campaign_id?: string
          game_day?: number
          game_revision?: string | null
          id?: never
          interaction_excerpt?: string | null
          interaction_seq?: number | null
          message?: string
          place_key?: string | null
          submission_id?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_feedback_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_flags: {
        Row: {
          campaign_id: string
          flag: string
          id: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          flag: string
          id?: string
          value?: NonNullable<Json>
        }
        Update: {
          campaign_id?: string
          flag?: string
          id?: string
          value?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "campaign_flags_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_inventory: {
        Row: {
          ammo_loaded: number | null
          campaign_id: string
          condition: string
          current_sp: number | null
          equipped: boolean
          id: string
          item_id: string
          kind: string
          notes: string | null
          quantity: number
          slot: string | null
        }
        ComputedFields: never
        Insert: {
          ammo_loaded?: number | null
          campaign_id: string
          condition?: string
          current_sp?: number | null
          equipped?: boolean
          id?: string
          item_id: string
          kind?: string
          notes?: string | null
          quantity?: number
          slot?: string | null
        }
        Update: {
          ammo_loaded?: number | null
          campaign_id?: string
          condition?: string
          current_sp?: number | null
          equipped?: boolean
          id?: string
          item_id?: string
          kind?: string
          notes?: string | null
          quantity?: number
          slot?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_inventory_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_npcs: {
        Row: {
          campaign_id: string
          created_at: string
          data: NonNullable<Json>
          disposition: number
          id: string
          location: string | null
          name: string
          notes: string | null
          npc_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string
          data?: NonNullable<Json>
          disposition?: number
          id?: string
          location?: string | null
          name: string
          notes?: string | null
          npc_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          campaign_id?: string
          created_at?: string
          data?: NonNullable<Json>
          disposition?: number
          id?: string
          location?: string | null
          name?: string
          notes?: string | null
          npc_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_npcs_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_places: {
        Row: {
          campaign_id: string
          created_at: string
          dials: NonNullable<Json>
          first_visit_day: number | null
          flags: string[]
          id: string
          last_visit_day: number | null
          place_key: string
          updated_at: string
          visits: number
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string
          dials?: NonNullable<Json>
          first_visit_day?: number | null
          flags?: string[]
          id?: string
          last_visit_day?: number | null
          place_key: string
          updated_at?: string
          visits?: number
        }
        Update: {
          campaign_id?: string
          created_at?: string
          dials?: NonNullable<Json>
          first_visit_day?: number | null
          flags?: string[]
          id?: string
          last_visit_day?: number | null
          place_key?: string
          updated_at?: string
          visits?: number
        }
        Relationships: [
          {
            foreignKeyName: "campaign_places_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_scene_items: {
        Row: {
          ammo_loaded: number | null
          campaign_id: string
          condition: string
          current_sp: number | null
          id: string
          item_id: string
          item_kind: string
          location_key: string
          notes: string | null
          origin_key: string
          quantity: number
          slot: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          ammo_loaded?: number | null
          campaign_id: string
          condition?: string
          current_sp?: number | null
          id?: string
          item_id: string
          item_kind: string
          location_key: string
          notes?: string | null
          origin_key: string
          quantity: number
          slot?: string | null
          source: string
        }
        Update: {
          ammo_loaded?: number | null
          campaign_id?: string
          condition?: string
          current_sp?: number | null
          id?: string
          item_id?: string
          item_kind?: string
          location_key?: string
          notes?: string | null
          origin_key?: string
          quantity?: number
          slot?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_scene_items_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_scenes: {
        Row: {
          anchor: string
          campaign_id: string
          created_at: string
          encounter_id: string | null
          id: string
          location_key: string
          manifest: NonNullable<Json>
          origin: NonNullable<Json>
          result: Json | null
          revision: number
          status: string
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          anchor: string
          campaign_id: string
          created_at?: string
          encounter_id?: string | null
          id?: string
          location_key: string
          manifest: NonNullable<Json>
          origin: NonNullable<Json>
          result?: Json | null
          revision?: number
          status?: string
          summary?: string | null
        }
        Update: {
          anchor?: string
          campaign_id?: string
          created_at?: string
          encounter_id?: string | null
          id?: string
          location_key?: string
          manifest?: NonNullable<Json>
          origin?: NonNullable<Json>
          result?: Json | null
          revision?: number
          status?: string
          summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_scenes_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_scenes_encounter_id_fkey"
            columns: ["encounter_id"]
            isOneToOne: true
            referencedRelation: "encounters"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_situations: {
        Row: {
          campaign_id: string
          category: string
          created_at: string
          data: NonNullable<Json>
          due_day: number | null
          id: string
          last_shown_day: number | null
          npc_key: string | null
          severity: number
          situation_key: string
          status: string
          summary: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          category?: string
          created_at?: string
          data?: NonNullable<Json>
          due_day?: number | null
          id?: string
          last_shown_day?: number | null
          npc_key?: string | null
          severity?: number
          situation_key: string
          status?: string
          summary?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          campaign_id?: string
          category?: string
          created_at?: string
          data?: NonNullable<Json>
          due_day?: number | null
          id?: string
          last_shown_day?: number | null
          npc_key?: string | null
          severity?: number
          situation_key?: string
          status?: string
          summary?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_situations_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_truths: {
        Row: {
          campaign_id: string
          created_at: string
          discovered_day: number | null
          id: string
          truth_key: string
          via_skill: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string
          discovered_day?: number | null
          id?: string
          truth_key: string
          via_skill?: string | null
        }
        Update: {
          campaign_id?: string
          created_at?: string
          discovered_day?: number | null
          id?: string
          truth_key?: string
          via_skill?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_truths_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_vitals: {
        Row: {
          campaign_id: string
          eurobucks: number
          hp_current: number
          hp_max: number
          humanity_current: number
          humanity_max: number
          luck_current: number | null
          mortal_save_failures: number
          seriously_wounded_threshold: number
          updated_at: string
          wound_state: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          eurobucks?: number
          hp_current: number
          hp_max: number
          humanity_current: number
          humanity_max: number
          luck_current?: number | null
          mortal_save_failures?: number
          seriously_wounded_threshold: number
          updated_at?: string
          wound_state?: string
        }
        Update: {
          campaign_id?: string
          eurobucks?: number
          hp_current?: number
          hp_max?: number
          humanity_current?: number
          humanity_max?: number
          luck_current?: number | null
          mortal_save_failures?: number
          seriously_wounded_threshold?: number
          updated_at?: string
          wound_state?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_vitals_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: true
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          bills_paid_through_day: number
          character_id: string
          created_at: string
          current_mission_id: string | null
          day: number
          home_place_key: string | null
          housing_id: string | null
          id: string
          ip_awarded: number | null
          known_places: NonNullable<Json>
          lifestyle_id: string | null
          location_key: string | null
          minute: number
          name: string
          phase: string
          role_state: NonNullable<Json>
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bills_paid_through_day?: number
          character_id: string
          created_at?: string
          current_mission_id?: string | null
          day?: number
          home_place_key?: string | null
          housing_id?: string | null
          id?: string
          ip_awarded?: number | null
          known_places?: NonNullable<Json>
          lifestyle_id?: string | null
          location_key?: string | null
          minute?: number
          name: string
          phase?: string
          role_state?: NonNullable<Json>
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bills_paid_through_day?: number
          character_id?: string
          created_at?: string
          current_mission_id?: string | null
          day?: number
          home_place_key?: string | null
          housing_id?: string | null
          id?: string
          ip_awarded?: number | null
          known_places?: NonNullable<Json>
          lifestyle_id?: string | null
          location_key?: string | null
          minute?: number
          name?: string
          phase?: string
          role_state?: NonNullable<Json>
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      character_cyberware: {
        Row: {
          character_id: string
          foundational_for: string | null
          humanity_loss_rolled: number | null
          id: string
          install_location: string | null
          item_id: string
        }
        ComputedFields: never
        Insert: {
          character_id: string
          foundational_for?: string | null
          humanity_loss_rolled?: number | null
          id?: string
          install_location?: string | null
          item_id: string
        }
        Update: {
          character_id?: string
          foundational_for?: string | null
          humanity_loss_rolled?: number | null
          id?: string
          install_location?: string | null
          item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "character_cyberware_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "character_cyberware_foundational_for_fkey"
            columns: ["foundational_for"]
            isOneToOne: false
            referencedRelation: "character_cyberware"
            referencedColumns: ["id"]
          },
        ]
      }
      character_finance: {
        Row: {
          character_id: string
          eurobucks: number
          home_district_key: string | null
          home_place_key: string | null
          housing: string | null
          improvement_points: number
          lifestyle: string | null
          rent: number | null
        }
        ComputedFields: never
        Insert: {
          character_id: string
          eurobucks?: number
          home_district_key?: string | null
          home_place_key?: string | null
          housing?: string | null
          improvement_points?: number
          lifestyle?: string | null
          rent?: number | null
        }
        Update: {
          character_id?: string
          eurobucks?: number
          home_district_key?: string | null
          home_place_key?: string | null
          housing?: string | null
          improvement_points?: number
          lifestyle?: string | null
          rent?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "character_finance_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: true
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      character_gear: {
        Row: {
          character_id: string
          current_sp: number | null
          equipped: boolean
          id: string
          item_id: string
          notes: string | null
          quantity: number
          slot: string | null
        }
        ComputedFields: never
        Insert: {
          character_id: string
          current_sp?: number | null
          equipped?: boolean
          id?: string
          item_id: string
          notes?: string | null
          quantity?: number
          slot?: string | null
        }
        Update: {
          character_id?: string
          current_sp?: number | null
          equipped?: boolean
          id?: string
          item_id?: string
          notes?: string | null
          quantity?: number
          slot?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "character_gear_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      character_lifepath: {
        Row: {
          character_id: string
          general: NonNullable<Json>
          role_specific: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          character_id: string
          general?: NonNullable<Json>
          role_specific?: NonNullable<Json>
        }
        Update: {
          character_id?: string
          general?: NonNullable<Json>
          role_specific?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "character_lifepath_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: true
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      character_role_ability: {
        Row: {
          ability_id: string
          character_id: string
          metadata: NonNullable<Json>
          rank: number
        }
        ComputedFields: never
        Insert: {
          ability_id: string
          character_id: string
          metadata?: NonNullable<Json>
          rank?: number
        }
        Update: {
          ability_id?: string
          character_id?: string
          metadata?: NonNullable<Json>
          rank?: number
        }
        Relationships: [
          {
            foreignKeyName: "character_role_ability_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: true
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      character_skills: {
        Row: {
          character_id: string
          id: string
          level: number
          skill_id: string
          specialization: string | null
        }
        ComputedFields: never
        Insert: {
          character_id: string
          id?: string
          level: number
          skill_id: string
          specialization?: string | null
        }
        Update: {
          character_id?: string
          id?: string
          level?: number
          skill_id?: string
          specialization?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "character_skills_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      character_stats: {
        Row: {
          body: number | null
          character_id: string
          cool: number | null
          death_save: number | null
          dex: number | null
          emp: number | null
          emp_max: number | null
          hp_current: number | null
          hp_max: number | null
          humanity_current: number | null
          humanity_max: number | null
          int: number | null
          luck: number | null
          move: number | null
          ref: number | null
          seriously_wounded_threshold: number | null
          tech: number | null
          will: number | null
        }
        ComputedFields: never
        Insert: {
          body?: number | null
          character_id: string
          cool?: number | null
          death_save?: number | null
          dex?: number | null
          emp?: number | null
          emp_max?: number | null
          hp_current?: number | null
          hp_max?: number | null
          humanity_current?: number | null
          humanity_max?: number | null
          int?: number | null
          luck?: number | null
          move?: number | null
          ref?: number | null
          seriously_wounded_threshold?: number | null
          tech?: number | null
          will?: number | null
        }
        Update: {
          body?: number | null
          character_id?: string
          cool?: number | null
          death_save?: number | null
          dex?: number | null
          emp?: number | null
          emp_max?: number | null
          hp_current?: number | null
          hp_max?: number | null
          humanity_current?: number | null
          humanity_max?: number | null
          int?: number | null
          luck?: number | null
          move?: number | null
          ref?: number | null
          seriously_wounded_threshold?: number | null
          tech?: number | null
          will?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "character_stats_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: true
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      characters: {
        Row: {
          created_at: string
          creation_method: string
          handle: string | null
          id: string
          is_complete: boolean
          name: string
          portrait_id: string | null
          portrait_path: string | null
          role: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creation_method: string
          handle?: string | null
          id?: string
          is_complete?: boolean
          name: string
          portrait_id?: string | null
          portrait_path?: string | null
          role: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          creation_method?: string
          handle?: string | null
          id?: string
          is_complete?: boolean
          name?: string
          portrait_id?: string | null
          portrait_path?: string | null
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      chargen_drafts: {
        Row: {
          id: string
          state: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          state: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          id?: string
          state?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      encounter_combatants: {
        Row: {
          body: number
          character_id: string | null
          data: NonNullable<Json>
          death_save_penalty: number
          defeated: boolean
          encounter_id: string
          hp_current: number
          hp_max: number
          id: string
          initiative: number | null
          is_player: boolean
          name: string
          ref: number
          seriously_wounded_threshold: number
          side: string
          sp_body: number
          sp_head: number
          wound_state: string
        }
        ComputedFields: never
        Insert: {
          body: number
          character_id?: string | null
          data?: NonNullable<Json>
          death_save_penalty?: number
          defeated?: boolean
          encounter_id: string
          hp_current: number
          hp_max: number
          id?: string
          initiative?: number | null
          is_player?: boolean
          name: string
          ref: number
          seriously_wounded_threshold: number
          side?: string
          sp_body?: number
          sp_head?: number
          wound_state?: string
        }
        Update: {
          body?: number
          character_id?: string | null
          data?: NonNullable<Json>
          death_save_penalty?: number
          defeated?: boolean
          encounter_id?: string
          hp_current?: number
          hp_max?: number
          id?: string
          initiative?: number | null
          is_player?: boolean
          name?: string
          ref?: number
          seriously_wounded_threshold?: number
          side?: string
          sp_body?: number
          sp_head?: number
          wound_state?: string
        }
        Relationships: [
          {
            foreignKeyName: "encounter_combatants_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "encounter_combatants_encounter_id_fkey"
            columns: ["encounter_id"]
            isOneToOne: false
            referencedRelation: "encounters"
            referencedColumns: ["id"]
          },
        ]
      }
      encounters: {
        Row: {
          active_index: number
          arena: string | null
          beat_id: string | null
          campaign_id: string
          cover: NonNullable<Json>
          created_at: string
          entry_command_id: string | null
          entry_payload_hash: string | null
          id: string
          last_command: Json | null
          layout: Json | null
          name: string | null
          order_ids: NonNullable<Json>
          origin: Json | null
          round: number
          status: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          active_index?: number
          arena?: string | null
          beat_id?: string | null
          campaign_id: string
          cover?: NonNullable<Json>
          created_at?: string
          entry_command_id?: string | null
          entry_payload_hash?: string | null
          id?: string
          last_command?: Json | null
          layout?: Json | null
          name?: string | null
          order_ids?: NonNullable<Json>
          origin?: Json | null
          round?: number
          status?: string
          updated_at?: string
          version?: number
        }
        Update: {
          active_index?: number
          arena?: string | null
          beat_id?: string | null
          campaign_id?: string
          cover?: NonNullable<Json>
          created_at?: string
          entry_command_id?: string | null
          entry_payload_hash?: string | null
          id?: string
          last_command?: Json | null
          layout?: Json | null
          name?: string | null
          order_ids?: NonNullable<Json>
          origin?: Json | null
          round?: number
          status?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "encounters_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_progress: {
        Row: {
          branch_choices: NonNullable<Json>
          campaign_id: string
          completed_beats: NonNullable<Json>
          created_at: string
          current_beat_id: string | null
          id: string
          mission_id: string
          objectives: NonNullable<Json>
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_choices?: NonNullable<Json>
          campaign_id: string
          completed_beats?: NonNullable<Json>
          created_at?: string
          current_beat_id?: string | null
          id?: string
          mission_id: string
          objectives?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Update: {
          branch_choices?: NonNullable<Json>
          campaign_id?: string
          completed_beats?: NonNullable<Json>
          created_at?: string
          current_beat_id?: string | null
          id?: string
          mission_id?: string
          objectives?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mission_progress_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_life_income: { Args: { payload: Json }; Returns: boolean }
      apply_shop_deal: { Args: { payload: Json }; Returns: boolean }
      apply_shop_sale: { Args: { payload: Json }; Returns: boolean }
      award_improvement_points: { Args: { payload: Json }; Returns: number }
      can_append_campaign_event: {
        Args: { target_campaign_id: string }
        Returns: boolean
      }
      close_aftermath: { Args: { payload: Json }; Returns: undefined }
      commit_chat_inventory: { Args: { payload: Json }; Returns: Json }
      commit_evening: {
        Args: {
          p_campaign_id: string
          p_expected: Json
          p_turn: Json
          p_user_id: string
        }
        Returns: undefined
      }
      commit_evening_fight: {
        Args: {
          p_campaign_id: string
          p_expected: Json
          p_fight: Json
          p_turn: Json
          p_user_id: string
        }
        Returns: string
      }
      commit_neighborhood_action: { Args: { payload: Json }; Returns: Json }
      commit_office_rendezvous: { Args: { payload: Json }; Returns: undefined }
      commit_opera_action: { Args: { payload: Json }; Returns: undefined }
      install_cyberware: { Args: { payload: Json }; Returns: Json }
      life_income_day: {
        Args: { p_campaign: string; p_day: number }
        Returns: Json
      }
      move_house: { Args: { payload: Json }; Returns: Json }
      owns_campaign: { Args: { _campaign_id: string }; Returns: boolean }
      owns_character: { Args: { _character_id: string }; Returns: boolean }
      owns_encounter: { Args: { _encounter_id: string }; Returns: boolean }
      read_campaign_scene: { Args: { payload: Json }; Returns: Json }
      read_evening: {
        Args: { p_campaign_id: string; p_user_id: string }
        Returns: Json
      }
      record_backup_arrival: { Args: { payload: Json }; Returns: Json }
      record_backup_call: { Args: { payload: Json }; Returns: Json }
      record_combat_attack: { Args: { payload: Json }; Returns: Json }
      record_combat_check: { Args: { payload: Json }; Returns: boolean }
      record_combat_contact: { Args: { payload: Json }; Returns: Json }
      record_combat_hold: { Args: { payload: Json }; Returns: Json }
      record_combat_move: { Args: { payload: Json }; Returns: Json }
      record_combat_reload: { Args: { payload: Json }; Returns: Json }
      record_combat_resolution: { Args: { payload: Json }; Returns: Json }
      record_life_check: { Args: { payload: Json }; Returns: boolean }
      record_scene_interaction: { Args: { payload: Json }; Returns: Json }
      recover_evening: {
        Args: {
          p_attempt: number
          p_campaign_id: string
          p_request_id: string
          p_user_id: string
        }
        Returns: Json
      }
      resolve_held_attack: { Args: { payload: Json }; Returns: Json }
      resolve_timed_hook: { Args: { payload: Json }; Returns: string }
      restart_adventure_at_opening: {
        Args: {
          expected_campaign_id: string
          home_plan?: Json
          target_character_id: string
        }
        Returns: string
      }
      roster_adventures: {
        Args: { history_character_id?: string; recap_types: string[] }
        Returns: {
          campaign_id: string
          campaign_status: string
          character_id: string
          day: number
          handle: string
          has_history: boolean
          home_key: string
          hook_title: string
          in_combat: boolean
          location_key: string
          name: string
          opening_pending: boolean
          phase: string
          played_at: string
          portrait_id: string
          portrait_path: string
          recent_events: Json
          role: string
          started_at: string
          wound_state: string
        }[]
      }
      save_character: { Args: { payload: Json }; Returns: string }
      save_encounter_state: { Args: { payload: Json }; Returns: undefined }
      save_job_action: { Args: { payload: Json }; Returns: number }
      save_job_offer: { Args: { payload: Json }; Returns: boolean }
      save_life_net_action: { Args: { payload: Json }; Returns: number }
      save_net_action: { Args: { payload: Json }; Returns: number }
      settle_investigation: { Args: { payload: Json }; Returns: Json }
      settle_job: { Args: { payload: Json }; Returns: Json }
      spend_ip_on_role_rank: {
        Args: {
          p_ability_id: string
          p_character_id: string
          p_cost: number
          p_new_rank: number
        }
        Returns: number
      }
      spend_ip_on_skill: {
        Args: {
          p_character_id: string
          p_cost: number
          p_new_level: number
          p_skill_id: string
          p_specialization?: string
        }
        Returns: number
      }
      stage_adventure_scene: { Args: { payload: Json }; Returns: Json }
      stage_authored_scene: { Args: { payload: Json }; Returns: Json }
      start_adventure_scene_encounter: {
        Args: { payload: Json }
        Returns: string
      }
      start_campaign: { Args: { payload: Json }; Returns: string }
      start_encounter: { Args: { payload: Json }; Returns: string }
      start_persisted_scene_encounter: {
        Args: { payload: Json }
        Returns: string
      }
      start_scene_attack_encounter: { Args: { payload: Json }; Returns: string }
      start_scene_encounter: { Args: { payload: Json }; Returns: string }
      start_snapshot_encounter: { Args: { payload: Json }; Returns: string }
      submit_campaign_feedback: {
        Args: {
          p_campaign_id: string
          p_game_day: number
          p_game_revision?: string
          p_interaction_excerpt?: string
          p_interaction_seq?: number
          p_message: string
          p_place_key?: string
          p_submission_id: string
        }
        Returns: undefined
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
