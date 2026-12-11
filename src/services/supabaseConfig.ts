import Constants from 'expo-constants';

type Extra = {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
};

const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

/** Public project URL/anon — same publishable key the website already ships. Env overrides. */
export const supabaseUrl = String(
  process.env.EXPO_PUBLIC_SUPABASE_URL || extra.supabaseUrl || '',
).trim();

export const supabaseAnonKey = String(
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || extra.supabaseAnonKey || '',
).trim();
