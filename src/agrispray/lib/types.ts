export type Role = 'farmer' | 'operator' | 'centre' | 'admin'
export type Lang = 'en' | 'mr' | 'kn' | 'hi'

export interface Profile {
  id: string; role: Role; full_name: string | null; phone: string | null; language: Lang
  village: string | null; district: string | null; state: string | null; centre_id: string | null; consent_at: string | null; created_at: string
}
export interface Centre { id: string; name: string; district: string; state: string; address: string | null; phone: string | null; gstin: string | null; active: boolean }
export interface LatLon { lat: number; lon: number; heading_deg?: number; fill_lpm?: number }
export interface Farm {
  id: string; farmer_id: string; centre_id: string | null; name: string; village: string | null
  boundary: { type: 'Polygon'; coordinates: number[][][] }; area_acres: number; crop: string; variety: string | null
  planted_on: string | null; row_spacing_m: number; row_heading_deg: number | null
  charger: LatLon | null; water_point: LatLon | null; created_at: string
}
export type BotStatus = 'in_stock' | 'allocated' | 'installed' | 'active' | 'maintenance' | 'returned' | 'retired'
export interface BotLastState {
  state?: string; battery_pct?: number; tank_l?: number; lat?: number; lon?: number; pi_temp_c?: number
  lane?: number; lanes_total?: number; faults?: { code: string; message?: string }[]
}
export interface Bot {
  id: string; serial: string; hw_rev: string; status: BotStatus; centre_id: string | null; farm_id: string | null
  firmware_pi: string | null; firmware_mcu: string | null; commissioned_at: string | null; last_seen_at: string | null
  last_state: BotLastState | null; key_revoked: boolean; created_at: string
}
export interface Chemical {
  id: string; name: string; target: string; mode: 'crop_band' | 'crop_canopy' | 'blanket'; dose_per_ha: number; unit: string
  water_l_ha: number; dap_min: number; dap_max: number; phi_days: number; label_note: string | null; source: string | null; active: boolean
}
export interface Plan { id: string; code: string; name: string; kind: 'per_acre' | 'subscription' | 'lease' | 'sale'; price_inr: number; overage_per_acre_inr: number | null; acre_cap_per_month: number | null; term_months: number | null; active: boolean; notes: string | null }
export interface Subscription { id: string; farmer_id: string; plan_id: string; bot_id: string | null; status: string; start_date: string; end_date: string | null; plans?: Plan }
export type JobStatus = 'scheduled' | 'dispatched' | 'running' | 'paused' | 'done' | 'failed' | 'cancelled'
export interface JobEstimate { acres: number; ha: number; mode: string; spray_litres: number; product: number; unit: string; product_per_tank: number; tank_l: number; tank_fills: number; price_inr: number; crop_age_days: number | null }
export interface Job {
  id: string; farm_id: string; bot_id: string | null; chemical_id: string; scheduled_date: string; window_start: string; window_end: string
  repeat_every_days: number | null; repeat_until: string | null; pause_rules: Record<string, unknown>; status: JobStatus
  plan_rate_inr: number | null; estimate: JobEstimate | null; approved_at: string | null; created_at: string
  chemicals?: Pick<Chemical, 'name' | 'target' | 'mode'>; farms?: Pick<Farm, 'name'>
}
export interface Mission {
  id: string; job_id: string; bot_id: string; started_at: string; ended_at: string | null; status: 'running' | 'done' | 'aborted'
  area_ha: number | null; litres_used: number | null; product_used: number | null; coverage_pct: number | null; crop_hit_pct: number | null
  energy_wh: number | null; refills: number | null; charges: number | null; duration_s: number | null; abort_reason: string | null
}
export interface MissionEvent { id: number; at: string; type: string; data: Record<string, unknown> }
export interface TrackPoint { at: string; x_m: number | null; y_m: number | null; lat: number | null; lon: number | null; nozzle_mask: number | null }
export interface MissionVideo { id: string; mission_id: string; segment_no: number; started_at: string; duration_s: number; bytes: number | null; status: 'on_bot' | 'requested' | 'uploading' | 'uploaded' | 'expired' | 'lost'; storage_path: string | null; expires_at: string | null }
export interface BotCommand { id: string; bot_id: string; type: string; payload: Record<string, unknown>; status: string; created_at: string; acked_at: string | null; detail: string | null }
export interface Ticket {
  id: string; number: number; farmer_id: string | null; farm_id: string | null; bot_id: string | null; mission_id: string | null; centre_id: string | null
  category: string; priority: 'P1' | 'P2' | 'P3' | 'P4'; status: string; source: string; fault_code: string | null; title: string; description: string | null
  assigned_to: string | null; sla_due_at: string | null; resolved_at: string | null; created_at: string
}
export interface TicketMessage { id: number; ticket_id: string; author_id: string | null; body: string; internal: boolean; created_at: string }
export interface Invoice { id: string; number: string; period_start: string; period_end: string; lines: { item: string; qty: number; rate: number; amount: number }[]; subtotal_inr: number; cgst_inr: number; sgst_inr: number; igst_inr: number; total_inr: number; status: string; razorpay_payment_link: string | null; issued_at: string; paid_at: string | null }
export interface UsageRecord { id: string; mission_id: string | null; acres: number; rate_inr: number; amount_inr: number; invoice_id: string | null; created_at: string }
