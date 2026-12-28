// Spray-window check from the free Open-Meteo forecast (no key needed).
// Rules match the bot's own pause rules: wind 2 to 15 km/h, no rain, delta T at most 8 C, below 32 C.
export interface Hour { time: string; temp: number; rh: number; wind: number; rain: number; deltaT: number; ok: boolean; why: string[] }

/** Stull (2011) wet-bulb temperature from air temperature and relative humidity. */
export function wetBulb(t: number, rh: number) {
  return t * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) + Math.atan(t + rh) - Math.atan(rh - 1.676331)
    + 0.00391838 * rh ** 1.5 * Math.atan(0.023101 * rh) - 4.686035
}

export async function sprayHours(lat: number, lon: number, date: string): Promise<Hour[]> {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation&timezone=Asia%2FKolkata&start_date=${date}&end_date=${date}`
  const r = await fetch(u)
  if (!r.ok) throw new Error('Forecast not available for that date')
  const h = (await r.json()).hourly
  return h.time.map((time: string, i: number) => {
    const temp = h.temperature_2m[i], rh = h.relative_humidity_2m[i], wind = h.wind_speed_10m[i], rain = h.precipitation[i]
    const deltaT = temp - wetBulb(temp, rh)
    const why: string[] = []
    if (wind > 15) why.push('too windy'); if (wind < 2) why.push('too calm, drift risk')
    if (rain > 0) why.push('rain'); if (deltaT > 8) why.push('too dry'); if (temp > 32) why.push('too hot')
    return { time: time.slice(11, 16), temp, rh, wind, rain, deltaT, ok: !why.length, why }
  }).filter((x: Hour) => x.time >= '06:00' && x.time <= '19:00')
}
