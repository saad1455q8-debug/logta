
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "admin_log": {
                  Row: {
                    "action": string,"admin_id": string | null,"created_at": string,"details": NonNullable<Json>,"id": number,"target": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"admin_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: never,"target": string
                  }
                  Update: {
                    "action"?: string,"admin_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: never,"target"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "admin_log_admin_id_fkey"
      columns: ["admin_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"areas": {
                  Row: {
                    "governorate_id": number,"id": number,"is_active": boolean,"name_ar": string,"name_en": string
                  }
                  ComputedFields: never
                  Insert: {
                    "governorate_id": number,"id"?: number,"is_active"?: boolean,"name_ar": string,"name_en"?: string
                  }
                  Update: {
                    "governorate_id"?: number,"id"?: number,"is_active"?: boolean,"name_ar"?: string,"name_en"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "areas_governorate_id_fkey"
      columns: ["governorate_id"]
isOneToOne: false
      referencedRelation: "governorates"
      referencedColumns: ["id"]
    }
                  ]
                },"banned_terms": {
                  Row: {
                    "id": number,"normalized": string | null,"term": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: never,"normalized"?: never,"term": string
                  }
                  Update: {
                    "id"?: never,"normalized"?: never,"term"?: string
                  }
                  Relationships: [
                    
                  ]
                },"blocks": {
                  Row: {
                    "blocked_id": string,"blocker_id": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"blocker_id"?: string,"created_at"?: string
                  }
                  Update: {
                    "blocked_id"?: string,"blocker_id"?: string,"created_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "blocks_blocked_id_fkey"
      columns: ["blocked_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "blocks_blocker_id_fkey"
      columns: ["blocker_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "icon": string,"id": number,"is_active": boolean,"name_ar": string,"name_en": string,"requires_condition": boolean,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "icon"?: string,"id"?: number,"is_active"?: boolean,"name_ar": string,"name_en"?: string,"requires_condition"?: boolean,"slug": string,"sort_order"?: number
                  }
                  Update: {
                    "icon"?: string,"id"?: number,"is_active"?: boolean,"name_ar"?: string,"name_en"?: string,"requires_condition"?: boolean,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"category_fields": {
                  Row: {
                    "category_id": number,"id": number,"key": string,"kind": string,"label_ar": string,"label_en": string,"max_value": number | null,"min_value": number | null,"options": NonNullable<Json>,"sort_order": number,"subcategories": (string)[] | null,"unit_ar": string,"unit_en": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": number,"id"?: number,"key": string,"kind": string,"label_ar": string,"label_en": string,"max_value"?: number | null,"min_value"?: number | null,"options"?: NonNullable<Json>,"sort_order"?: number,"subcategories"?: (string)[] | null,"unit_ar"?: string,"unit_en"?: string
                  }
                  Update: {
                    "category_id"?: number,"id"?: number,"key"?: string,"kind"?: string,"label_ar"?: string,"label_en"?: string,"max_value"?: number | null,"min_value"?: number | null,"options"?: NonNullable<Json>,"sort_order"?: number,"subcategories"?: (string)[] | null,"unit_ar"?: string,"unit_en"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "category_fields_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"conversations": {
                  Row: {
                    "buyer_id": string,"buyer_last_read_at": string,"created_at": string,"id": string,"last_message": string | null,"last_message_at": string,"listing_id": string | null,"listing_title": string,"seller_id": string,"seller_last_read_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "buyer_id": string,"buyer_last_read_at"?: string,"created_at"?: string,"id"?: string,"last_message"?: string | null,"last_message_at"?: string,"listing_id"?: string | null,"listing_title": string,"seller_id": string,"seller_last_read_at"?: string
                  }
                  Update: {
                    "buyer_id"?: string,"buyer_last_read_at"?: string,"created_at"?: string,"id"?: string,"last_message"?: string | null,"last_message_at"?: string,"listing_id"?: string | null,"listing_title"?: string,"seller_id"?: string,"seller_last_read_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversations_buyer_id_fkey"
      columns: ["buyer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listing_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_seller_id_fkey"
      columns: ["seller_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"deals": {
                  Row: {
                    "buyer_confirmed_at": string | null,"buyer_id": string,"cancelled_at": string | null,"completed_at": string | null,"created_at": string,"id": string,"listing_id": string | null,"listing_title": string,"offer_id": string | null,"price": number,"seller_confirmed_at": string | null,"seller_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "buyer_confirmed_at"?: string | null,"buyer_id": string,"cancelled_at"?: string | null,"completed_at"?: string | null,"created_at"?: string,"id"?: string,"listing_id"?: string | null,"listing_title": string,"offer_id"?: string | null,"price": number,"seller_confirmed_at"?: string | null,"seller_id": string
                  }
                  Update: {
                    "buyer_confirmed_at"?: string | null,"buyer_id"?: string,"cancelled_at"?: string | null,"completed_at"?: string | null,"created_at"?: string,"id"?: string,"listing_id"?: string | null,"listing_title"?: string,"offer_id"?: string | null,"price"?: number,"seller_confirmed_at"?: string | null,"seller_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "deals_buyer_id_fkey"
      columns: ["buyer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "deals_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listing_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "deals_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "deals_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: true
      referencedRelation: "offers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "deals_seller_id_fkey"
      columns: ["seller_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"demo_listings": {
                  Row: {
                    "area_id": number | null,"category_id": number,"condition": Database["public"]['Enums']["listing_condition"] | null,"description_ar": string,"description_en": string,"id": number,"is_demo": boolean,"is_visible": boolean,"key": string,"photos": number,"price": number,"sort_order": number,"specs": NonNullable<Json>,"title_ar": string,"title_en": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area_id"?: number | null,"category_id": number,"condition"?: Database["public"]['Enums']["listing_condition"] | null,"description_ar": string,"description_en": string,"id"?: never,"is_demo"?: boolean,"is_visible"?: boolean,"key": string,"photos"?: number,"price": number,"sort_order"?: number,"specs"?: NonNullable<Json>,"title_ar": string,"title_en": string,"updated_at"?: string
                  }
                  Update: {
                    "area_id"?: number | null,"category_id"?: number,"condition"?: Database["public"]['Enums']["listing_condition"] | null,"description_ar"?: string,"description_en"?: string,"id"?: never,"is_demo"?: boolean,"is_visible"?: boolean,"key"?: string,"photos"?: number,"price"?: number,"sort_order"?: number,"specs"?: NonNullable<Json>,"title_ar"?: string,"title_en"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "demo_listings_area_id_fkey"
      columns: ["area_id"]
isOneToOne: false
      referencedRelation: "areas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "demo_listings_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"favorites": {
                  Row: {
                    "created_at": string,"listing_id": string,"saved_price": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"listing_id": string,"saved_price"?: number | null,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"listing_id"?: string,"saved_price"?: number | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "favorites_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listing_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorites_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorites_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"feedback": {
                  Row: {
                    "created_at": string,"device": string,"ease": number,"id": number,"idea": string,"is_done": boolean,"liked": string,"problem": string,"sender": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"device"?: string,"ease": number,"id"?: never,"idea"?: string,"is_done"?: boolean,"liked"?: string,"problem"?: string,"sender": string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"device"?: string,"ease"?: number,"id"?: never,"idea"?: string,"is_done"?: boolean,"liked"?: string,"problem"?: string,"sender"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "feedback_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"follows": {
                  Row: {
                    "checked_at": string,"created_at": string,"follower_id": string,"seller_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "checked_at"?: string,"created_at"?: string,"follower_id"?: string,"seller_id": string
                  }
                  Update: {
                    "checked_at"?: string,"created_at"?: string,"follower_id"?: string,"seller_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "follows_follower_id_fkey"
      columns: ["follower_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "follows_seller_id_fkey"
      columns: ["seller_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"governorates": {
                  Row: {
                    "id": number,"is_active": boolean,"name_ar": string,"name_en": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: number,"is_active"?: boolean,"name_ar": string,"name_en"?: string,"sort_order"?: number
                  }
                  Update: {
                    "id"?: number,"is_active"?: boolean,"name_ar"?: string,"name_en"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"listing_images": {
                  Row: {
                    "id": number,"listing_id": string,"path": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: never,"listing_id": string,"path": string,"position": number
                  }
                  Update: {
                    "id"?: never,"listing_id"?: string,"path"?: string,"position"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "listing_images_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listing_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listing_images_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    }
                  ]
                },"listing_promotions": {
                  Row: {
                    "created_at": string,"ends_at": string,"id": number,"listing_id": string,"plan_id": number | null,"starts_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"ends_at": string,"id"?: never,"listing_id": string,"plan_id"?: number | null,"starts_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"ends_at"?: string,"id"?: never,"listing_id"?: string,"plan_id"?: number | null,"starts_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "listing_promotions_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listing_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listing_promotions_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listing_promotions_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["id"]
    }
                  ]
                },"listings": {
                  Row: {
                    "allow_whatsapp": boolean,"area_id": number,"attributes": NonNullable<Json>,"category_id": number,"condition": Database["public"]['Enums']["listing_condition"] | null,"created_at": string,"description": string,"expires_at": string,"featured_until": string | null,"governorate_id": number,"id": string,"is_hidden": boolean,"is_negotiable": boolean,"last_renewed_at": string | null,"price": number,"removal_reason": string | null,"renewed_count": number,"search_text": string | null,"seller_id": string,"status": Database["public"]['Enums']["listing_status"],"subcategory_id": number | null,"title": string,"updated_at": string,"views_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "allow_whatsapp"?: boolean,"area_id": number,"attributes"?: NonNullable<Json>,"category_id": number,"condition"?: Database["public"]['Enums']["listing_condition"] | null,"created_at"?: string,"description": string,"expires_at": string,"featured_until"?: string | null,"governorate_id": number,"id"?: string,"is_hidden"?: boolean,"is_negotiable"?: boolean,"last_renewed_at"?: string | null,"price": number,"removal_reason"?: string | null,"renewed_count"?: number,"search_text"?: never,"seller_id"?: string,"status"?: Database["public"]['Enums']["listing_status"],"subcategory_id"?: number | null,"title": string,"updated_at"?: string,"views_count"?: number
                  }
                  Update: {
                    "allow_whatsapp"?: boolean,"area_id"?: number,"attributes"?: NonNullable<Json>,"category_id"?: number,"condition"?: Database["public"]['Enums']["listing_condition"] | null,"created_at"?: string,"description"?: string,"expires_at"?: string,"featured_until"?: string | null,"governorate_id"?: number,"id"?: string,"is_hidden"?: boolean,"is_negotiable"?: boolean,"last_renewed_at"?: string | null,"price"?: number,"removal_reason"?: string | null,"renewed_count"?: number,"search_text"?: never,"seller_id"?: string,"status"?: Database["public"]['Enums']["listing_status"],"subcategory_id"?: number | null,"title"?: string,"updated_at"?: string,"views_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "listings_area_id_governorate_id_fkey"
      columns: ["area_id","governorate_id"]
isOneToOne: false
      referencedRelation: "areas"
      referencedColumns: ["id","governorate_id"]
    },{
      foreignKeyName: "listings_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_seller_id_fkey"
      columns: ["seller_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_subcategory_id_category_id_fkey"
      columns: ["subcategory_id","category_id"]
isOneToOne: false
      referencedRelation: "subcategories"
      referencedColumns: ["id","category_id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "body": string,"conversation_id": string,"created_at": string,"id": number,"sender_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"conversation_id": string,"created_at"?: string,"id"?: never,"sender_id"?: string
                  }
                  Update: {
                    "body"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: never,"sender_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "amount": number | null,"body": string,"conversation_id": string | null,"created_at": string,"dedupe_key": string | null,"id": number,"kind": Database["public"]['Enums']["notification_kind"],"link": string | null,"listing_id": string | null,"read_at": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number | null,"body"?: string,"conversation_id"?: string | null,"created_at"?: string,"dedupe_key"?: string | null,"id"?: never,"kind": Database["public"]['Enums']["notification_kind"],"link"?: string | null,"listing_id"?: string | null,"read_at"?: string | null,"title"?: string,"user_id": string
                  }
                  Update: {
                    "amount"?: number | null,"body"?: string,"conversation_id"?: string | null,"created_at"?: string,"dedupe_key"?: string | null,"id"?: never,"kind"?: Database["public"]['Enums']["notification_kind"],"link"?: string | null,"listing_id"?: string | null,"read_at"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listing_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"offers": {
                  Row: {
                    "amount": number,"answered_at": string | null,"buyer_id": string,"by_seller": boolean,"created_at": string,"expires_at": string,"id": string,"listing_id": string,"seller_id": string,"status": Database["public"]['Enums']["offer_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"answered_at"?: string | null,"buyer_id": string,"by_seller": boolean,"created_at"?: string,"expires_at"?: string,"id"?: string,"listing_id": string,"seller_id": string,"status"?: Database["public"]['Enums']["offer_status"]
                  }
                  Update: {
                    "amount"?: number,"answered_at"?: string | null,"buyer_id"?: string,"by_seller"?: boolean,"created_at"?: string,"expires_at"?: string,"id"?: string,"listing_id"?: string,"seller_id"?: string,"status"?: Database["public"]['Enums']["offer_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "offers_buyer_id_fkey"
      columns: ["buyer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "offers_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listing_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "offers_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "offers_seller_id_fkey"
      columns: ["seller_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"plans": {
                  Row: {
                    "duration_days": number,"id": number,"is_active": boolean,"kind": string,"name_ar": string,"price_kwd": number
                  }
                  ComputedFields: never
                  Insert: {
                    "duration_days": number,"id"?: never,"is_active"?: boolean,"kind": string,"name_ar": string,"price_kwd": number
                  }
                  Update: {
                    "duration_days"?: number,"id"?: never,"is_active"?: boolean,"kind"?: string,"name_ar"?: string,"price_kwd"?: number
                  }
                  Relationships: [
                    
                  ]
                },"profile_contacts": {
                  Row: {
                    "share_whatsapp": boolean,"user_id": string,"whatsapp_phone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "share_whatsapp"?: boolean,"user_id": string,"whatsapp_phone"?: string | null
                  }
                  Update: {
                    "share_whatsapp"?: boolean,"user_id"?: string,"whatsapp_phone"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profile_contacts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_path": string | null,"bio": string,"created_at": string,"display_name": string,"id": string,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"bio"?: string,"created_at"?: string,"display_name": string,"id": string,"username": string
                  }
                  Update: {
                    "avatar_path"?: string | null,"bio"?: string,"created_at"?: string,"display_name"?: string,"id"?: string,"username"?: string
                  }
                  Relationships: [
                    
                  ]
                },"reports": {
                  Row: {
                    "admin_note": string | null,"created_at": string,"details": string,"handled_at": string | null,"handled_by": string | null,"id": number,"listing_id": string | null,"reason": Database["public"]['Enums']["report_reason"],"reported_user_id": string | null,"reporter_id": string | null,"review_id": number | null,"status": Database["public"]['Enums']["report_status"],"subject": string
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_note"?: string | null,"created_at"?: string,"details"?: string,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: never,"listing_id"?: string | null,"reason": Database["public"]['Enums']["report_reason"],"reported_user_id"?: string | null,"reporter_id"?: string | null,"review_id"?: number | null,"status"?: Database["public"]['Enums']["report_status"],"subject"?: string
                  }
                  Update: {
                    "admin_note"?: string | null,"created_at"?: string,"details"?: string,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: never,"listing_id"?: string | null,"reason"?: Database["public"]['Enums']["report_reason"],"reported_user_id"?: string | null,"reporter_id"?: string | null,"review_id"?: number | null,"status"?: Database["public"]['Enums']["report_status"],"subject"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_handled_by_fkey"
      columns: ["handled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listing_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reported_user_id_fkey"
      columns: ["reported_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "author_banned": boolean,"comment": string,"created_at": string,"deal_id": string,"id": number,"is_hidden": boolean,"rating": number,"reviewer_id": string,"seller_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_banned"?: boolean,"comment"?: string,"created_at"?: string,"deal_id": string,"id"?: never,"is_hidden"?: boolean,"rating": number,"reviewer_id": string,"seller_id": string
                  }
                  Update: {
                    "author_banned"?: boolean,"comment"?: string,"created_at"?: string,"deal_id"?: string,"id"?: never,"is_hidden"?: boolean,"rating"?: number,"reviewer_id"?: string,"seller_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_deal_id_fkey"
      columns: ["deal_id"]
isOneToOne: true
      referencedRelation: "deals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_seller_id_fkey"
      columns: ["seller_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"saved_searches": {
                  Row: {
                    "checked_at": string,"created_at": string,"filters": NonNullable<Json>,"id": string,"name": string,"query": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "checked_at"?: string,"created_at"?: string,"filters": NonNullable<Json>,"id"?: string,"name": string,"query": string,"user_id"?: string
                  }
                  Update: {
                    "checked_at"?: string,"created_at"?: string,"filters"?: NonNullable<Json>,"id"?: string,"name"?: string,"query"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saved_searches_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"seller_subscriptions": {
                  Row: {
                    "created_at": string,"ends_at": string,"id": number,"plan_id": number,"starts_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"ends_at": string,"id"?: never,"plan_id": number,"starts_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"ends_at"?: string,"id"?: never,"plan_id"?: number,"starts_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "seller_subscriptions_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "seller_subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"site_pages": {
                  Row: {
                    "body": string,"body_en": string,"slug": string,"title": string,"title_en": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"body_en"?: string,"slug": string,"title": string,"title_en"?: string,"updated_at"?: string
                  }
                  Update: {
                    "body"?: string,"body_en"?: string,"slug"?: string,"title"?: string,"title_en"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"site_settings": {
                  Row: {
                    "announcement": string,"announcement_en": string,"beta_open": boolean,"hero_subtitle": string,"hero_subtitle_en": string,"hero_title": string,"hero_title_en": string,"id": boolean,"listing_days": number,"notice_days": number,"renew_days": number,"user_storage_mb": number
                  }
                  ComputedFields: never
                  Insert: {
                    "announcement"?: string,"announcement_en"?: string,"beta_open"?: boolean,"hero_subtitle": string,"hero_subtitle_en"?: string,"hero_title": string,"hero_title_en"?: string,"id"?: boolean,"listing_days"?: number,"notice_days"?: number,"renew_days"?: number,"user_storage_mb"?: number
                  }
                  Update: {
                    "announcement"?: string,"announcement_en"?: string,"beta_open"?: boolean,"hero_subtitle"?: string,"hero_subtitle_en"?: string,"hero_title"?: string,"hero_title_en"?: string,"id"?: boolean,"listing_days"?: number,"notice_days"?: number,"renew_days"?: number,"user_storage_mb"?: number
                  }
                  Relationships: [
                    
                  ]
                },"subcategories": {
                  Row: {
                    "category_id": number,"id": number,"is_active": boolean,"name_ar": string,"name_en": string,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": number,"id"?: number,"is_active"?: boolean,"name_ar": string,"name_en"?: string,"slug": string,"sort_order"?: number
                  }
                  Update: {
                    "category_id"?: number,"id"?: number,"is_active"?: boolean,"name_ar"?: string,"name_en"?: string,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "subcategories_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"user_accounts": {
                  Row: {
                    "ban_reason": string | null,"banned_at": string | null,"is_banned": boolean,"role": Database["public"]['Enums']["user_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ban_reason"?: string | null,"banned_at"?: string | null,"is_banned"?: boolean,"role"?: Database["public"]['Enums']["user_role"],"user_id": string
                  }
                  Update: {
                    "ban_reason"?: string | null,"banned_at"?: string | null,"is_banned"?: boolean,"role"?: Database["public"]['Enums']["user_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_accounts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "listing_cards": {
                  Row: {
                    "area_id": number,"area_name": string,"area_name_en": string,"attributes": NonNullable<Json>,"category_id": number,"category_name": string,"category_name_en": string,"category_slug": string,"condition": Database["public"]['Enums']["listing_condition"] | null,"cover_path": string | null,"created_at": string,"expires_at": string,"featured_until": string | null,"governorate_id": number,"governorate_name": string,"governorate_name_en": string,"id": string,"is_featured": boolean,"is_hidden": boolean,"is_negotiable": boolean,"last_renewed_at": string | null,"price": number,"removal_reason": string | null,"renewed_count": number,"search_text": string | null,"seller_id": string,"state": string | null,"status": Database["public"]['Enums']["listing_status"],"title": string,"views_count": number
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "listings_area_id_governorate_id_fkey"
      columns: ["area_id","governorate_id"]
isOneToOne: false
      referencedRelation: "areas"
      referencedColumns: ["id","governorate_id"]
    },{
      foreignKeyName: "listings_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_seller_id_fkey"
      columns: ["seller_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"seller_ratings": {
                  Row: {
                    "average": number | null,"seller_id": string,"total": number
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "reviews_seller_id_fkey"
      columns: ["seller_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "add_review":
{ Args: { "p_comment"?: string,"p_deal": string,"p_rating": number }; Returns: undefined
                           },
"admin_close_report":
{ Args: { "p_note"?: string,"p_report": number,"p_status": Database["public"]['Enums']["report_status"] }; Returns: undefined
                           },
"admin_delete_listing":
{ Args: { "p_listing": string }; Returns: undefined
                           },
"admin_list_users":
{ Args: { "p_banned"?: boolean,"p_limit"?: number,"p_offset"?: number,"p_query"?: string }; Returns: {
              "ban_reason": string,"created_at": string,"display_name": string,"email": string,"id": string,"is_banned": boolean,"listings_count": number,"reports_count": number,"role": Database["public"]['Enums']["user_role"],"total": number,"username": string
            }[]
                           },
"admin_review_context":
{ Args: { "p_reviews": (number)[] }; Returns: {
              "author_listings": number,"author_reviews": number,"author_since": string,"comment": string,"created_at": string,"deal_price": number,"from_offer": boolean,"is_hidden": boolean,"rating": number,"review_id": number
            }[]
                           },
"admin_send_notice":
{ Args: { "p_body": string,"p_user"?: string }; Returns: number
                           },
"admin_set_ban":
{ Args: { "p_banned": boolean,"p_reason"?: string,"p_user": string }; Returns: undefined
                           },
"admin_set_featured":
{ Args: { "p_days": number,"p_listing": string }; Returns: undefined
                           },
"admin_set_listing_removed":
{ Args: { "p_listing": string,"p_reason"?: string,"p_removed": boolean }; Returns: undefined
                           },
"admin_set_review_hidden":
{ Args: { "p_hidden": boolean,"p_review": number }; Returns: undefined
                           },
"admin_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_trends":
{ Args: { "p_days"?: number }; Returns: Json
                           },
"admin_unused_files":
{ Args: { "p_limit"?: number }; Returns: {
              "bucket": string,"name": string
            }[]
                           },
"answer_offer":
{ Args: { "p_amount"?: number,"p_answer": string,"p_offer": string }; Returns: undefined
                           },
"cancel_deal":
{ Args: { "p_deal": string }; Returns: undefined
                           },
"close_upload":
{ Args: { "p_names": (string)[] }; Returns: undefined
                           },
"confirm_deal":
{ Args: { "p_deal": string }; Returns: undefined
                           },
"delete_my_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"get_seller_whatsapp":
{ Args: { "p_listing": string }; Returns: string
                           },
"listing_has_whatsapp":
{ Args: { "p_listing": string }; Returns: boolean
                           },
"listing_taken":
{ Args: { "p_listing": string }; Returns: boolean
                           },
"make_offer":
{ Args: { "p_amount": number,"p_listing": string }; Returns: string
                           },
"mark_conversation_read":
{ Args: { "p_conversation": string }; Returns: undefined
                           },
"mark_notifications_read":
{ Args: { "p_id"?: number }; Returns: undefined
                           },
"my_badges":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_conversations":
{ Args: Record<PropertyKey, never>; Returns: {
              "id": string,"last_message": string,"last_message_at": string,"listing_id": string,"listing_title": string,"other_avatar": string,"other_id": string,"other_name": string,"other_username": string,"unread": boolean
            }[]
                           },
"my_followers":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"my_status":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_unused_files":
{ Args: Record<PropertyKey, never>; Returns: {
              "bucket": string,"name": string
            }[]
                           },
"normalize_ar":
{ Args: { "input": string }; Returns: string
                           },
"open_upload":
{ Args: { "p_bucket": string,"p_key"?: string,"p_names": (string)[] }; Returns: undefined
                           },
"record_view":
{ Args: { "p_listing": string }; Returns: undefined
                           },
"renew_listing":
{ Args: { "p_listing": string }; Returns: string
                           },
"save_listing":
{ Args: { "p_area": number,"p_attributes"?: Json,"p_category": number,"p_condition": Database["public"]['Enums']["listing_condition"],"p_description": string,"p_governorate": number,"p_id": string,"p_images": (string)[],"p_negotiable": boolean,"p_price": number,"p_subcategory"?: number,"p_title": string,"p_whatsapp": boolean }; Returns: string
                           },
"search_listings":
{ Args: { "p_area"?: number,"p_category"?: number,"p_condition"?: Database["public"]['Enums']["listing_condition"],"p_governorate"?: number,"p_max"?: number,"p_min"?: number,"p_query"?: string }; Returns: {
              "area_id": number,
"area_name": string,
"area_name_en": string,
"attributes": NonNullable<Json>,
"category_id": number,
"category_name": string,
"category_name_en": string,
"category_slug": string,
"condition": Database["public"]['Enums']["listing_condition"] | null,
"cover_path": string | null,
"created_at": string,
"expires_at": string,
"featured_until": string | null,
"governorate_id": number,
"governorate_name": string,
"governorate_name_en": string,
"id": string,
"is_featured": boolean,
"is_hidden": boolean,
"is_negotiable": boolean,
"last_renewed_at": string | null,
"price": number,
"removal_reason": string | null,
"renewed_count": number,
"search_text": string | null,
"seller_id": string,
"state": string | null,
"status": Database["public"]['Enums']["listing_status"],
"title": string,
"views_count": number
            }[]
                          SetofOptions: {
        from: "*"
        to: "listing_cards"
        isOneToOne: false
        isSetofReturn: true
      } },
"search_page":
{ Args: { "p_area"?: number,"p_attributes"?: Json,"p_category"?: number,"p_condition"?: Database["public"]['Enums']["listing_condition"],"p_governorate"?: number,"p_limit"?: number,"p_max"?: number,"p_min"?: number,"p_offset"?: number,"p_query"?: string,"p_since"?: string,"p_sort"?: string,"p_subcategory"?: number }; Returns: Json
                           },
"sell_to_buyer":
{ Args: { "p_conversation": string }; Returns: string
                           },
"send_feedback":
{ Args: { "p_device"?: string,"p_ease": number,"p_idea": string,"p_liked": string,"p_problem": string }; Returns: undefined
                           },
"start_conversation":
{ Args: { "p_body": string,"p_listing": string }; Returns: string
                           },
"unread_conversations":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"username_available":
{ Args: { "p_username": string }; Returns: boolean
                           }
          }
          Enums: {
            "listing_condition": "new"|"like_new"|"good"|"fair"|"for_parts","listing_status": "active"|"paused"|"sold"|"removed","notification_kind": "message"|"listing_expiring"|"listing_expired"|"listing_renewed"|"listing_removed"|"listing_restored"|"admin_notice"|"new_report"|"offer_received"|"offer_countered"|"offer_accepted"|"offer_rejected"|"offer_closed"|"deal_confirm"|"deal_completed"|"review_received"|"search_match"|"price_drop"|"new_listings","offer_status": "pending"|"accepted"|"rejected"|"countered"|"withdrawn"|"cancelled"|"expired","report_reason": "fraud"|"prohibited"|"wrong_info"|"duplicate"|"offensive"|"other","report_status": "open"|"resolved"|"dismissed","user_role": "user"|"admin"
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
            "listing_condition": ["new", "like_new", "good", "fair", "for_parts"],"listing_status": ["active", "paused", "sold", "removed"],"notification_kind": ["message", "listing_expiring", "listing_expired", "listing_renewed", "listing_removed", "listing_restored", "admin_notice", "new_report", "offer_received", "offer_countered", "offer_accepted", "offer_rejected", "offer_closed", "deal_confirm", "deal_completed", "review_received", "search_match", "price_drop", "new_listings"],"offer_status": ["pending", "accepted", "rejected", "countered", "withdrawn", "cancelled", "expired"],"report_reason": ["fraud", "prohibited", "wrong_info", "duplicate", "offensive", "other"],"report_status": ["open", "resolved", "dismissed"],"user_role": ["user", "admin"]
          }
        }
} as const
