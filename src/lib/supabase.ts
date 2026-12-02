import { createClient } from '@supabase/supabase-js'

// Public browser credentials; row access is protected by Supabase Auth and RLS.
const supabaseUrl = 'https://elckgfxabdbmxoxfsfaq.supabase.co'
const supabasePublishableKey = 'sb_publishable_lp6JLOqrZyXXt6xGNW-OMw_ibXTyJvv'

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})
