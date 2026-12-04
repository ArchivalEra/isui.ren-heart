/**
 * EdgeOne Makers Edge Function: /api/geo
 * Returns coarse (~0.1 deg) EdgeOne IP geolocation without storing personal coordinates.
 */
export async function onRequest(context) {
	const { request } = context;
	if (request.method === "OPTIONS") {
		return new Response(null, {
			status: 204,
			headers: {
				"Access-Control-Allow-Origin": "*",
				"Access-Control-Allow-Methods": "GET, OPTIONS",
				"Access-Control-Max-Age": "86400",
			},
		});
	}

	const geo = context.geo ?? request?.eo?.geo ?? {};
	const rawLat = Number(geo.latitude);
	const rawLon = Number(geo.longitude);
	const valid =
		Number.isFinite(rawLat) &&
		Number.isFinite(rawLon) &&
		rawLat >= -90 &&
		rawLat <= 90 &&
		rawLon >= -180 &&
		rawLon <= 180 &&
		!(rawLat === 0 && rawLon === 0);

	const payload = valid
		? { ok: true, lat: Math.round(rawLat * 10) / 10, lon: Math.round(rawLon * 10) / 10 }
		: { ok: false };

	return new Response(JSON.stringify(payload), {
		status: 200,
		headers: {
			"Content-Type": "application/json; charset=utf-8",
			"Cache-Control": "no-store, max-age=0",
			"Access-Control-Allow-Origin": "*",
		},
	});
}
