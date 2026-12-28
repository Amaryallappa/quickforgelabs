# AgriSpray bot API, v1

The bot's Raspberry Pi is the only caller. It always calls out over HTTPS, so it works behind any 4G SIM or farm Wi-Fi.
Reference client: `bot-client/agrispray_cloud.py` (standard library only, offline outbox, video store).

Base URL: `https://<project-ref>.supabase.co/functions/v1/bot-api`

## Authentication

Every request carries:

```
X-Bot-Serial: AS-0001
Authorization: Bearer <device key>
Content-Type: application/json
```

The device key is 32 random bytes (URL-safe base64), made in the admin portal when the bot is registered, shown once,
and written to `/etc/agrispray/device.key` on the Pi at burn-in. The cloud stores only its SHA-256. A wrong, rotated or
revoked key gets `401 {"error":"unauthorised"}`: stop calling, raise fault `CLOUD_AUTH`, retry every 10 minutes.

## Polling

Call `POST /v1/heartbeat` every `poll_s` seconds from the last reply (30 s while working or with a job due, 600 s while
docked and idle). Commands and the job flag arrive only in heartbeat replies.

## Routes

| Method and path | Body | Reply |
| --- | --- | --- |
| `POST /v1/heartbeat` | `state` (docked, driving, spraying, refilling, charging, paused, stuck, estop), `battery_pct`, `tank_l`, `lat`, `lon`, `pi_temp_c`, `lane`, `lanes_total`, `faults` [{`code`, `message`, `blocking`}], `firmware_pi`, `firmware_mcu` | `{server_time, commands: [{id, type, payload}], job_due, poll_s}` |
| `GET /v1/jobs/next` | none | `200` job spec, or `204` if nothing is due |
| `POST /v1/missions` | `{job_id, started_at}` | `201 {mission_id}`; resending for the same job returns the same id |
| `POST /v1/missions/{id}/events` | `{events: [{at, type, data}]}` | `{stored}` |
| `POST /v1/missions/{id}/track` | `{points: [{at, lat, lon, x, y, heading, speed, nozzle_mask, flow_lpm}]}`, at most 2,000 | `{stored}` |
| `POST /v1/missions/{id}/finish` | see below | `{mission_id, videos}` |
| `POST /v1/commands/{id}/ack` | `{status: "done" or "failed", detail}` | `{ok}` |
| `POST /v1/videos/{id}/upload-url` | `{}` | `{path, signed_url, token}`; PUT the MP4 to `signed_url` with `Content-Type: video/mp4` within 2 hours |
| `POST /v1/videos/{id}/uploaded` | `{bytes, sha256}` | `{ok}` |

Event types: `lane_done`, `refill`, `charge`, `weather_pause`, `weather_resume`, `obstacle_stop`, `obstacle_clear`,
`fault`, `fault_clear`, `headland`, `dock`, `note`. A `weather_pause` sets the job to paused; `weather_resume` sets it back
to running.

`nozzle_mask`: bit 0 is the left outer nozzle, bit 3 the right outer. `x`, `y` are metres in the bot's field frame
(origin at the dock, x along the rows).

### Finish body

```json
{
  "status": "done",
  "ended_at": "2026-12-28T05:12:00Z",
  "area_ha": 0.39, "litres_used": 88.0, "product_used": 0.071,
  "coverage_pct": 98.7, "crop_hit_pct": 96.1, "energy_wh": 205,
  "refills": 6, "charges": 0, "duration_s": 3300,
  "abort_reason": null,
  "video_segments": [
    {"segment_no": 1, "started_at": "2026-12-28T04:17:00Z", "duration_s": 300, "bytes": 37000000, "sha256": "…"}
  ]
}
```

`status: "aborted"` with an `abort_reason` opens a P1 ticket for the farm's installation centre. `area_ha` is what was
actually sprayed; per-acre billing uses it, capped at the farm's area.

### Job spec (from `GET /v1/jobs/next`)

Same shape as the simulator's farmer-app job (`agrispray-sim/sim/farm_app.py`), with GPS instead of local metres:

```json
{
  "job_id": "uuid",
  "farm": {"id": "uuid", "name": "Plot 3", "crop": "sugarcane", "variety": "Co 86032", "planted_on": "2026-11-28",
           "row_spacing_m": 1.83, "row_heading_deg": 90, "area_ha": 0.405,
           "boundary_geojson": {"type": "Polygon", "coordinates": [[[74.24, 16.70], "…"]]}},
  "stations": {"charger": {"lat": 16.70001, "lon": 74.24001, "heading_deg": 0},
               "water_point": {"lat": 16.7003, "lon": 74.24001, "fill_lpm": 20}},
  "task": {"chemical": "Chlorantraniliprole 18.5 SC", "mode": "crop_band", "dose_per_ha": 0.405, "unit": "L",
           "water_L_ha": 500, "label_note": "…",
           "schedule": {"date": "2026-12-28", "start": "08:30", "must_finish_by": "11:00", "repeat": "once",
                        "pause_if": {"wind_kmh_max": 15, "rain": true, "delta_t_max": 8}}},
  "safety": {"stop_for_people": true, "stop_for_animals": true, "geofence": true, "max_speed_mps": 1.0}
}
```

Spray modes: `crop_band` (nozzles on only over cane the camera sees), `crop_canopy` (on where cane is present, flow
scaled by measured cane height), `blanket` (whole strip, pre-emergence only).

## Commands

| Type | Payload | Bot does |
| --- | --- | --- |
| `pause` / `resume` | none | Stop spraying and driving in place, or carry on |
| `return_to_dock` | none | Close valves, drive to the dock, keep the mission open |
| `upload_video` | `video_id`, `mission_id`, `segment_no` | Upload that segment (upload-url, PUT, uploaded) |
| `upload_logs` | none | Upload the last 24 h of logs the same way (to be added: logs bucket) |
| `update_firmware` | `version` | Only when docked: download, verify signature, install, self-test, roll back on failure |
| `reboot` | none | Finish the current lane safely first |

Commands not acknowledged within a day expire.

## Fault codes

Prefix decides the ticket category: `NAV*` navigation, `SPR*` spray, `CHG*` and `BAT*` charging, anything else hardware.
A fault with `blocking: true`, or a heartbeat with state `stuck` or `estop`, opens a P1 ticket; otherwise P2. One ticket
per code per day.
