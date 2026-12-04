export interface GeoCoords {
  lat: number;
  lon: number;
  source: "edge" | "tz" | "utc";
}

// Compact global IANA timezone centroid table [lat, lon] (~2 KB pre-gzip) for frame-0 solar accuracy.
const TZ_COORDS: Record<string, readonly [number, number]> = {
  "Asia/Shanghai": [31.2, 121.5],
  "Asia/Chongqing": [29.6, 106.5],
  "Asia/Harbin": [45.8, 126.5],
  "Asia/Urumqi": [43.8, 87.6],
  "Asia/Kashgar": [39.5, 76.0],
  "Asia/Hong_Kong": [22.3, 114.2],
  "Asia/Macau": [22.2, 113.5],
  "Asia/Taipei": [25.0, 121.5],
  "Asia/Tokyo": [35.7, 139.7],
  "Asia/Seoul": [37.6, 127.0],
  "Asia/Pyongyang": [39.0, 125.8],
  "Asia/Singapore": [1.3, 103.8],
  "Asia/Kuala_Lumpur": [3.1, 101.7],
  "Asia/Bangkok": [13.8, 100.5],
  "Asia/Ho_Chi_Minh": [10.8, 106.7],
  "Asia/Jakarta": [-6.2, 106.8],
  "Asia/Manila": [14.6, 121.0],
  "Asia/Kolkata": [22.6, 88.4],
  "Asia/Calcutta": [22.6, 88.4],
  "Asia/Karachi": [24.9, 67.0],
  "Asia/Dhaka": [23.8, 90.4],
  "Asia/Kathmandu": [27.7, 85.3],
  "Asia/Almaty": [43.2, 76.9],
  "Asia/Tashkent": [41.3, 69.3],
  "Asia/Dubai": [25.2, 55.3],
  "Asia/Riyadh": [24.7, 46.7],
  "Asia/Tehran": [35.7, 51.4],
  "Asia/Jerusalem": [31.8, 35.2],
  "Asia/Novosibirsk": [55.0, 82.9],
  "Asia/Vladivostok": [43.1, 131.9],
  "Asia/Irkutsk": [52.3, 104.3],
  "Europe/London": [51.5, -0.1],
  "Europe/Dublin": [53.3, -6.3],
  "Europe/Lisbon": [38.7, -9.1],
  "Europe/Paris": [48.9, 2.3],
  "Europe/Berlin": [52.5, 13.4],
  "Europe/Zurich": [47.4, 8.5],
  "Europe/Amsterdam": [52.4, 4.9],
  "Europe/Brussels": [50.8, 4.4],
  "Europe/Madrid": [40.4, -3.7],
  "Europe/Rome": [41.9, 12.5],
  "Europe/Vienna": [48.2, 16.4],
  "Europe/Prague": [50.1, 14.4],
  "Europe/Warsaw": [52.2, 21.0],
  "Europe/Stockholm": [59.3, 18.1],
  "Europe/Oslo": [59.9, 10.7],
  "Europe/Helsinki": [60.2, 24.9],
  "Europe/Athens": [38.0, 23.7],
  "Europe/Istanbul": [41.0, 29.0],
  "Europe/Kyiv": [50.4, 30.5],
  "Europe/Moscow": [55.8, 37.6],
  "Arctic/Longyearbyen": [78.2, 15.6],
  "America/New_York": [40.7, -74.0],
  "America/Toronto": [43.7, -79.4],
  "America/Chicago": [41.9, -87.6],
  "America/Mexico_City": [19.4, -99.1],
  "America/Denver": [39.7, -105.0],
  "America/Phoenix": [33.4, -112.1],
  "America/Los_Angeles": [34.1, -118.2],
  "America/Vancouver": [49.3, -123.1],
  "America/Anchorage": [61.2, -149.9],
  "Pacific/Honolulu": [21.3, -157.8],
  "America/Sao_Paulo": [-23.5, -46.6],
  "America/Argentina/Buenos_Aires": [-34.6, -58.4],
  "America/Santiago": [-33.4, -70.7],
  "America/Bogota": [4.7, -74.1],
  "America/Lima": [-12.0, -77.0],
  "Africa/Cairo": [30.0, 31.2],
  "Africa/Lagos": [6.5, 3.4],
  "Africa/Nairobi": [-1.3, 36.8],
  "Africa/Johannesburg": [-26.2, 28.0],
  "Africa/Casablanca": [33.6, -7.6],
  "Australia/Sydney": [-33.9, 151.2],
  "Australia/Melbourne": [-37.8, 145.0],
  "Australia/Perth": [-32.0, 115.9],
  "Pacific/Auckland": [-36.8, 174.8],
  "Pacific/Fiji": [-18.1, 178.4],
  UTC: [51.5, 0.0],
};

export function getInitialGeo(): GeoCoords {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && TZ_COORDS[tz]) {
      const [lat, lon] = TZ_COORDS[tz];
      return { lat, lon, source: "tz" };
    }
  } catch {
    // Fallback below
  }
  const offsetHours = -(new Date().getTimezoneOffset()) / 60;
  return {
    lat: 35.0,
    lon: Math.max(-180, Math.min(180, offsetHours * 15)),
    source: "utc",
  };
}

export async function refineGeoFromEdge(
  signal: AbortSignal,
  onGeo: (geo: GeoCoords) => void,
): Promise<void> {
  try {
    const res = await fetch("/api/geo", { cache: "no-store", signal });
    if (!res.ok) {
      return;
    }
    const data = (await res.json()) as { ok?: boolean; lat?: number; lon?: number };
    if (
      data &&
      data.ok &&
      typeof data.lat === "number" &&
      typeof data.lon === "number" &&
      Number.isFinite(data.lat) &&
      Number.isFinite(data.lon)
    ) {
      onGeo({ lat: data.lat, lon: data.lon, source: "edge" });
    }
  } catch {
    // Expected in offline or non-EdgeOne preview environments
  }
}
