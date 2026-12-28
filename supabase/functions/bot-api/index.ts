// AgriSpray bot API. One function, many routes, every call authenticated by the bot's serial and device key.
// Deploy: supabase functions deploy bot-api --no-verify-jwt
// Secrets: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase; set CRON_SECRET for /v1/cron/*.
import { createClient } from 'npm:@supabase/supabase-js@2'

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  db: { schema: 'agrispray' },
  auth: { persistSession: false },
})
const BUCKET = 'mission-videos'

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

async function rpc(fn: string, args: Record<string, unknown>) {
  const { data, error } = await db.rpc(fn, args)
  if (error) {
    const auth = error.message.includes('bot_auth_failed')
    throw Object.assign(new Error(auth ? 'unauthorised' : error.message), { status: auth ? 401 : 400 })
  }
  return data
}

Deno.serve(async (req) => {
  const url = new URL(req.url)
  // path after the function name, e.g. /bot-api/v1/heartbeat -> /v1/heartbeat
  const path = url.pathname.replace(/^.*?\/bot-api/, '') || '/'
  const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {}

  try {
    // scheduled maintenance, not a bot call
    if (path === '/v1/cron/expire-videos') {
      if (req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) return json(401, { error: 'unauthorised' })
      const paths: string[] = ((await rpc('expire_videos', {})) ?? []).filter(Boolean)
      if (paths.length) await db.storage.from(BUCKET).remove(paths)
      return json(200, { expired: paths.length })
    }

    const serial = req.headers.get('x-bot-serial') ?? ''
    const key = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
    if (!serial || !key) return json(401, { error: 'unauthorised' })
    const who = { p_serial: serial, p_key: key }
    let m: RegExpMatchArray | null

    if (req.method === 'POST' && path === '/v1/heartbeat')
      return json(200, await rpc('bot_heartbeat', { ...who, p: body }))

    if (req.method === 'GET' && path === '/v1/jobs/next') {
      const job = await rpc('bot_next_job', who)
      return job ? json(200, job) : new Response(null, { status: 204 })
    }

    if (req.method === 'POST' && path === '/v1/missions')
      return json(201, { mission_id: await rpc('bot_mission_start', { ...who, p: body }) })

    if (req.method === 'POST' && (m = path.match(/^\/v1\/missions\/([0-9a-f-]{36})\/(events|track|finish)$/))) {
      const [, id, what] = m
      if (what === 'events') return json(200, { stored: await rpc('bot_mission_events', { ...who, p_mission: id, p_events: body.events ?? [] }) })
      if (what === 'track') return json(200, { stored: await rpc('bot_mission_track', { ...who, p_mission: id, p_points: body.points ?? [] }) })
      return json(200, await rpc('bot_mission_finish', { ...who, p_mission: id, p: body }))
    }

    if (req.method === 'POST' && (m = path.match(/^\/v1\/commands\/([0-9a-f-]{36})\/ack$/))) {
      await rpc('bot_command_ack', { ...who, p_command: m[1], p_status: body.status, p_detail: body.detail ?? null })
      return json(200, { ok: true })
    }

    if (req.method === 'POST' && (m = path.match(/^\/v1\/videos\/([0-9a-f-]{36})\/upload-url$/))) {
      const storagePath: string = await rpc('bot_video_upload_slot', { ...who, p_video: m[1] })
      const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(storagePath, { upsert: true })
      if (error) throw Object.assign(new Error(error.message), { status: 500 })
      // PUT the MP4 to signed_url with header content-type: video/mp4 (valid 2 hours)
      return json(200, { path: storagePath, signed_url: data.signedUrl, token: data.token })
    }

    if (req.method === 'POST' && (m = path.match(/^\/v1\/videos\/([0-9a-f-]{36})\/uploaded$/))) {
      await rpc('bot_video_uploaded', { ...who, p_video: m[1], p_bytes: body.bytes ?? null, p_sha256: body.sha256 ?? null })
      return json(200, { ok: true })
    }

    return json(404, { error: 'no such route' })
  } catch (e) {
    const err = e as Error & { status?: number }
    return json(err.status ?? 500, { error: err.message })
  }
})
