import { createClient } from '@supabase/supabase-js'

export const supabaseConfig = {
  url: process.env.SUPABASE_URL!,
  anonKey: process.env.SUPABASE_ANON_KEY!,
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
  jwtSecret: process.env.SUPABASE_JWT_SECRET!,
}

export const createSupabaseClient = () => {
  return createClient(supabaseConfig.url, supabaseConfig.anonKey)
}

export const createSupabaseServiceClient = () => {
  return createClient(supabaseConfig.url, supabaseConfig.serviceRoleKey)
}