//! Astronomical NOAA/Jean Meeus solar ephemeris and strictly achromatic day/night lighting.

use crate::math::{Mat4, Vec3};
use std::f32::consts::PI;

const DEG_TO_RAD: f64 = std::f64::consts::PI / 180.0;
const RAD_TO_DEG: f64 = 180.0 / std::f64::consts::PI;

#[derive(Clone, Copy, Debug)]
pub struct SolarState {
    pub elev_deg: f32,
    pub azim_deg: f32,
    pub sun_dir: Vec3,
    pub sun_intensity: f32,
    pub ambient_luma: f32,
    pub bg_luma: f32,
    pub ball_glow: f32,
    pub is_night: bool,
    pub sun_view_proj: Mat4,
}

fn smoothstep01(t: f32) -> f32 {
    let x = t.clamp(0.0, 1.0);
    x * x * (3.0 - 2.0 * x)
}

/// Compute solar elevation & azimuth in degrees from UTC Unix seconds and coordinates.
///
/// Uses Jean Meeus / NOAA low-precision ephemeris (~0.01 deg accuracy), handling leap days,
/// seasonal axial tilt across latitudes, and Arctic/Antarctic polar day or night cleanly.
pub fn compute_sun_angles(unix_secs: f64, lat_deg: f32, lon_deg: f32) -> (f32, f32) {
    let lat = (f64::from(lat_deg)).clamp(-89.9, 89.9);
    let lon = (f64::from(lon_deg)).clamp(-180.0, 180.0);

    // Days since J2000.0 (2000-01-01 12:00:00 UTC = 946728000.0)
    let d = (unix_secs - 946_728_000.0) / 86_400.0;

    // Mean longitude & mean anomaly (degrees)
    let l_deg = (280.460 + 0.985_647_4 * d).rem_euclid(360.0);
    let g_deg = (357.528 + 0.985_600_3 * d).rem_euclid(360.0);
    let g = g_deg * DEG_TO_RAD;

    // Ecliptic longitude & obliquity of ecliptic
    let lambda_deg = l_deg + 1.915 * g.sin() + 0.020 * (2.0 * g).sin();
    let lambda = lambda_deg * DEG_TO_RAD;
    let eps = (23.439 - 0.000_000_4 * d) * DEG_TO_RAD;

    // Solar declination
    let sin_decl = eps.sin() * lambda.sin();
    let decl = sin_decl.asin();

    // Equation of time (minutes)
    let mut ra = eps.cos().mul_add(lambda.sin(), 0.0).atan2(lambda.cos()) * RAD_TO_DEG;
    ra = ra.rem_euclid(360.0);
    let mut diff_deg = l_deg - ra;
    if diff_deg > 180.0 {
        diff_deg -= 360.0;
    } else if diff_deg < -180.0 {
        diff_deg += 360.0;
    }
    let eq_time_min = 4.0 * diff_deg;

    // True solar time (minutes in [0, 1440))
    let utc_minutes = (unix_secs.rem_euclid(86_400.0)) / 60.0;
    let true_solar_min = (utc_minutes + eq_time_min + 4.0 * lon).rem_euclid(1440.0);

    // Hour angle (degrees, 0 at solar noon, - before noon, + after noon)
    let ha_deg = true_solar_min * 0.25 - 180.0;
    let ha = ha_deg * DEG_TO_RAD;
    let phi = lat * DEG_TO_RAD;

    let sin_elev = (phi.sin() * decl.sin() + phi.cos() * decl.cos() * ha.cos()).clamp(-1.0, 1.0);
    let elev_rad = sin_elev.asin();
    let elev_deg = elev_rad * RAD_TO_DEG;

    // Azimuth clockwise from North (+Z is South-ish/arbitrary world North aligned cleanly):
    let cos_az_num = decl.sin() - phi.sin() * sin_elev;
    let cos_az_den = (phi.cos() * elev_rad.cos()).max(1e-6);
    let cos_az = (cos_az_num / cos_az_den).clamp(-1.0, 1.0);
    let mut azim_deg = cos_az.acos() * RAD_TO_DEG;
    if ha_deg > 0.0 {
        azim_deg = 360.0 - azim_deg;
    }

    (elev_deg as f32, azim_deg as f32)
}

/// Evaluate complete strictly-achromatic (`R=G=B`) lighting and directional shadow camera.
pub fn evaluate_solar(
    unix_secs: f64,
    lat_deg: f32,
    lon_deg: f32,
    shadow_center: Vec3,
) -> SolarState {
    let (elev_deg, azim_deg) = compute_sun_angles(unix_secs, lat_deg, lon_deg);
    let elev_rad = elev_deg * (PI / 180.0);
    let azim_rad = azim_deg * (PI / 180.0);

    // Keep shadow rays gently pitched during twilight/day; at night, cast soft moonlight
    // roughly opposite the sun (`azim + 180 deg`, comfortable lunar altitude `26..48 deg`).
    let twilight_t = smoothstep01((elev_deg + 6.0) / 6.0);
    let day_t = smoothstep01(elev_deg / 16.0);
    let night_t = 1.0 - twilight_t;

    let moon_elev_rad = ((-elev_deg).clamp(26.0, 48.0)) * (PI / 180.0);
    let moon_azim_rad = ((azim_deg + 180.0).rem_euclid(360.0)) * (PI / 180.0);
    let day_elev_rad = elev_rad.max(0.14);

    let sun_dir_day = Vec3::new(
        day_elev_rad.cos() * azim_rad.sin(),
        day_elev_rad.sin(),
        day_elev_rad.cos() * azim_rad.cos(),
    );
    let moon_dir = Vec3::new(
        moon_elev_rad.cos() * moon_azim_rad.sin(),
        moon_elev_rad.sin(),
        moon_elev_rad.cos() * moon_azim_rad.cos(),
    );
    let sun_dir = sun_dir_day.lerp(moon_dir, night_t).normalize();

    // Strict daylight above horizon; gentle silver moonlight & soft shadows at night (zero orb emission).
    let day_intensity = if elev_deg > 0.0 {
        smoothstep01(elev_deg / 18.0) * 0.88 + 0.12 * smoothstep01(elev_deg / 4.0)
    } else {
        0.0
    };
    let sun_intensity = day_intensity + 0.28 * night_t;

    let bg_luma = 0.115 + 0.780 * twilight_t + 0.085 * day_t;
    let ambient_luma = 0.235 + 0.425 * twilight_t + 0.120 * day_t;
    let ball_glow = 0.0;
    let is_night = elev_deg <= -2.5;

    let eye = shadow_center.plus(sun_dir.scale(48.0));
    let up = if sun_dir.y.abs() > 0.97 {
        Vec3::new(0.0, 0.0, 1.0)
    } else {
        Vec3::Y
    };
    let sun_view = Mat4::look_at(eye, shadow_center, up);
    let sun_proj = Mat4::ortho(-18.5, 18.5, -18.5, 18.5, 2.0, 96.0);
    let sun_view_proj = sun_proj.combine(sun_view);

    SolarState {
        elev_deg,
        azim_deg,
        sun_dir,
        sun_intensity,
        ambient_luma,
        bg_luma,
        ball_glow,
        is_night,
        sun_view_proj,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn same_utc_hour_distinguishes_shanghai_and_urumqi_sunset() {
        // 2026-06-21 12:00:00 UTC = 20:00 Beijing Time
        // Equinox/summer solstice noon+8h: Shanghai (121.5E) is well past sunset; Urumqi (87.6E) still has daylight!
        let utc_2026_06_21_11_45 = 1_782_042_300.0; // 19:45 UTC+8
        let shanghai = evaluate_solar(utc_2026_06_21_11_45, 31.2, 121.5, Vec3::ZERO);
        let urumqi = evaluate_solar(utc_2026_06_21_11_45, 43.8, 87.6, Vec3::ZERO);
        assert!(
            shanghai.elev_deg < -4.0,
            "Shanghai at 19:45 UTC+8 on summer solstice should be post-sunset, got {}",
            shanghai.elev_deg
        );
        assert!(
            urumqi.elev_deg > 10.0,
            "Urumqi at 19:45 UTC+8 on summer solstice should still have high sun, got {}",
            urumqi.elev_deg
        );
        assert!(urumqi.sun_intensity > 0.5 && shanghai.sun_intensity <= 0.30);
    }

    #[test]
    fn night_uses_soft_moonlight_and_disables_ball_glow() {
        // Midnight at prime meridian
        let utc_midnight = 1_782_000_000.0; // ~2026-06-21 00:00 UTC (let's ensure true solar midnight via lon=0)
        let night = evaluate_solar(utc_midnight, 35.0, 0.0, Vec3::ZERO);
        assert!(night.elev_deg < -6.0, "expected deep night, got {}", night.elev_deg);
        assert!(night.sun_intensity > 0.15 && night.sun_intensity <= 0.32);
        assert_eq!(night.ball_glow, 0.0);
        assert!(night.is_night);
        assert!(night.bg_luma < 0.13);
    }

    #[test]
    fn arctic_solstice_exhibits_polar_day_and_polar_night() {
        // Tromso, Norway (69.6N, 18.9E)
        let june_solstice_midnight_utc = 1_781_996_400.0; // ~23:00 UTC near midnight local
        let dec_solstice_noon_utc = 1_766_318_400.0; // 2025-12-21 ~12:00 UTC
        let polar_day = evaluate_solar(june_solstice_midnight_utc, 69.6, 18.9, Vec3::ZERO);
        let polar_night = evaluate_solar(dec_solstice_noon_utc, 69.6, 18.9, Vec3::ZERO);
        assert!(polar_day.elev_deg > 0.0, "Tromso June midnight should stay above horizon: {}", polar_day.elev_deg);
        assert!(polar_night.elev_deg < 0.0, "Tromso Dec noon should stay below horizon: {}", polar_night.elev_deg);
    }
}
