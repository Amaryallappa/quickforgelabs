import { supabase } from '../../lib/supabase'

/** All AgriSpray tables and RPCs live in the "agrispray" schema. */
export const ag = supabase.schema('agrispray')
export { supabase }

/** Columns people may read on bots (the device key hash is never readable). */
export const BOT_COLS =
  'id, serial, hw_rev, status, centre_id, farm_id, firmware_pi, firmware_mcu, commissioned_at, last_seen_at, last_state, key_revoked, created_at'

export async function must<T>(p: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p
  if (error) throw new Error(error.message)
  return data as T
}

/** SHA-256 hex of a string, in the browser. */
export async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** 32 random bytes as URL-safe base64: the device key a new bot is flashed with. */
export function newDeviceKey(): string {
  const b = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
