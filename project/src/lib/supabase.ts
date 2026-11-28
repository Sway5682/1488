import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface Shop {
  id: string;
  platform: string;
  shop_name: string;
  seller_name: string;
  item_name: string;
  screenshot_path: string;
  recipient_full_name: string;
  recipient_phone: string;
  recipient_address: string;
  payment_method: string;
  hung_amount: number;
  sent_amount: number;
  arrived_amount: number;
  hung_at: string | null;
  sent_at: string | null;
  arrived_at: string | null;
  refund_method: string;
  status: string;
  created_at: string;
}
