//! Motor de movimiento del robot.
//!
//! Tres sistemas, sin dependencias y sin reservar memoria:
//! 1. `muelles`: cada pieza es un resorte amortiguado que viaja hasta su sitio.
//! 2. `pierna`: cinemática inversa de dos huesos (cadera, rodilla, tobillo y punta).
//! 3. `marcha` y `carrera`: postura completa al quedarse de pie, agacharse, caminar o correr.
//! 4. `apoyar`: lleva cada pie a un punto dado, para bailar, patear o levantar peso sin patinar.
//!
//! JavaScript lee y escribe los búferes directamente en la memoria de WebAssembly.

use std::cell::UnsafeCell;
use std::f32::consts::PI;

pub const MAX: usize = 256;
pub const MUSLO: f32 = 0.407;
pub const TIBIA: f32 = 0.406;
/// Campos de la postura, en el orden que espera `src/rig.ts`.
pub const POSTURA: usize = 24;

struct Mem<T>(UnsafeCell<T>);
// WebAssembly corre en un solo hilo; las pruebas usan las funciones puras.
unsafe impl<T> Sync for Mem<T> {}

static META: Mem<[f32; MAX]> = Mem(UnsafeCell::new([0.0; MAX]));
static POS: Mem<[f32; MAX]> = Mem(UnsafeCell::new([0.0; MAX]));
static VEL: Mem<[f32; MAX]> = Mem(UnsafeCell::new([0.0; MAX]));
static PIES: Mem<[f32; 10]> = Mem(UnsafeCell::new([0.0; 10]));
static SALIDA: Mem<[f32; POSTURA]> = Mem(UnsafeCell::new([0.0; POSTURA]));

#[no_mangle]
pub extern "C" fn metas() -> *mut f32 { META.0.get().cast() }
#[no_mangle]
pub extern "C" fn posiciones() -> *mut f32 { POS.0.get().cast() }
#[no_mangle]
pub extern "C" fn velocidades() -> *mut f32 { VEL.0.get().cast() }
#[no_mangle]
pub extern "C" fn postura() -> *mut f32 { SALIDA.0.get().cast() }
/// Entrada de `apoyar`: bajada y vaivén de la pelvis; luego adelante, alto, lado y cabeceo de cada pie.
#[no_mangle]
pub extern "C" fn pies() -> *mut f32 { PIES.0.get().cast() }

fn suave(a: f32, b: f32, x: f32) -> f32 {
    let t = ((x - a) / (b - a)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

/// Un paso de resorte con subpasos fijos, estable aunque el fotograma tarde.
pub fn resorte(x: f32, v: f32, meta: f32, rigidez: f32, amort: f32, dt: f32) -> (f32, f32) {
    let n = (dt / 0.004).ceil().max(1.0) as u32;
    let h = dt / n as f32;
    let (mut x, mut v) = (x, v);
    for _ in 0..n {
        v += ((meta - x) * rigidez - v * amort) * h;
        x += v * h;
    }
    (x, v)
}

/// Avanza las `n` piezas. Devuelve cuántas acaban de encajar en este paso, para el sonido.
#[no_mangle]
pub extern "C" fn muelles(n: usize, dt: f32) -> u32 {
    let n = n.min(MAX);
    let dt = dt.clamp(0.0, 0.1);
    let (meta, pos, vel) = unsafe { (&*META.0.get(), &mut *POS.0.get(), &mut *VEL.0.get()) };
    let mut golpes = 0;
    for i in 0..n {
        let antes = pos[i];
        let (x, v) = resorte(pos[i], vel[i], meta[i], 120.0, 17.5, dt);
        pos[i] = x;
        vel[i] = v;
        if meta[i] > 0.99 && antes < 0.985 && x >= 0.985 {
            golpes += 1;
        }
    }
    golpes
}

/// Ángulos de una pierna para llevar el tobillo a (`adelante`, `abajo`, `lado`) desde la cadera.
/// Devuelve (cadera, rodilla, tobillo, apertura). La suela queda paralela al suelo.
pub fn pierna(adelante: f32, abajo: f32, lado: f32) -> (f32, f32, f32, f32) {
    let apertura = lado.atan2(abajo);
    let v = (abajo * abajo + lado * lado).sqrt();
    let d = (adelante * adelante + v * v).sqrt().clamp(0.18, MUSLO + TIBIA - 1e-4);
    let c = ((MUSLO * MUSLO + TIBIA * TIBIA - d * d) / (2.0 * MUSLO * TIBIA)).clamp(-1.0, 1.0);
    let rodilla = PI - c.acos();
    let a = ((MUSLO * MUSLO + d * d - TIBIA * TIBIA) / (2.0 * MUSLO * d)).clamp(-1.0, 1.0).acos();
    let cadera = adelante.atan2(v) + a;
    (cadera, rodilla, rodilla - cadera, apertura)
}

/// Trayectoria del pie en un ciclo: 60 % apoyado, 40 % en el aire.
fn pie(fase: f32, zancada: f32, altura: f32) -> (f32, f32, f32) {
    let f = fase.rem_euclid(1.0);
    if f < 0.6 {
        let t = f / 0.6;
        (zancada * (0.5 - t), 0.0, suave(0.72, 1.0, t))
    } else {
        let t = (f - 0.6) / 0.4;
        let s = suave(0.0, 1.0, t);
        (zancada * (s - 0.5), altura * (PI * t).sin(), (1.0 - t * 2.2).max(0.0))
    }
}

/// Postura completa. `camina`, `agacha` y `vivo` van de 0 a 1; `t` en segundos.
pub fn calcular(t: f32, camina: f32, agacha: f32, vivo: f32, zancada: f32) -> [f32; POSTURA] {
    let mut o = [0.0; POSTURA];
    let fase = t * 0.78;
    let w = fase * 2.0 * PI;
    let respira = (t * 1.35).sin() * vivo;
    let largo = MUSLO + TIBIA;
    // La pelvis sube y baja dos veces por ciclo y se carga hacia la pierna que apoya.
    let baja = 0.0006 + 0.020 * camina + 0.30 * agacha + 0.0016 * (respira + 1.0) * vivo + 0.010 * camina * (1.0 + (2.0 * w + 0.5).cos()) * 0.5;
    let vaiven = 0.024 * camina * (w - 0.45).sin() + 0.006 * vivo * (1.0 - camina) * (t * 0.62).sin();
    o[0] = -baja;
    o[1] = vaiven;
    o[2] = 0.05 * camina * w.cos();
    for lado in 0..2 {
        let (x, alto, despegue) = pie(fase + 0.5 * lado as f32, zancada * camina, 0.075 * camina);
        let adelanta = x - 0.05 * agacha;
        let (c, r, mut tob, ap) = pierna(adelanta + 0.035 * agacha, largo - baja - alto - 0.036 * despegue * camina, -vaiven);
        let talon = 0.42 * despegue * camina;
        tob += -talon;
        let b = 3 + lado * 6;
        o[b] = c;
        o[b + 1] = r;
        o[b + 2] = tob;
        o[b + 3] = ap;
        o[b + 4] = talon * 0.85;
        // Brazos: van con la pierna contraria.
        let s = if lado == 0 { 1.0 } else { -1.0 };
        o[b + 5] = -0.42 * camina * (w - 0.4).cos() * s + 0.03 * respira - 0.18 * agacha;
    }
    o[15] = 0.16 + 0.34 * camina + 0.35 * agacha + 0.02 * respira; // codos
    o[16] = 0.045 * camina + 0.62 * agacha + 0.010 * respira; // torso hacia delante
    o[17] = -0.075 * camina * w.cos(); // torso gira en contra de la pelvis
    o[18] = -0.02 * camina - 0.34 * agacha + 0.012 * respira; // cabeza compensa
    o[19] = 0.16 * vivo * (1.0 - camina) * (t * 0.37).sin() * suave(-0.2, 0.7, (t * 0.21).sin());
    o[20] = fase.rem_euclid(1.0);
    o
}

#[no_mangle]
pub extern "C" fn marcha(t: f32, camina: f32, agacha: f32, vivo: f32, zancada: f32) {
    unsafe { *SALIDA.0.get() = calcular(t, camina, agacha, vivo, zancada) };
}

/// Parte del ciclo de carrera en que cada pie toca el suelo. Menos de 0,5 deja un instante en el aire.
const APOYO: f32 = 0.36;
/// Ciclos por segundo y metros por ciclo: juntos dan unos 8 km/h.
pub const RITMO: f32 = 1.32;
pub const AVANCE: f32 = 1.70;

/// Pie en carrera: (adelante, alto, cabeceo). En el apoyo retrocede justo a la velocidad del suelo.
fn pie_carrera(fase: f32) -> (f32, f32, f32) {
    let f = fase.rem_euclid(1.0);
    let medio = AVANCE * APOYO * 0.5;
    if f < APOYO {
        let t = f / APOYO;
        (medio * (1.0 - 2.0 * t) + 0.02, 0.0, 0.50 * suave(0.60, 1.0, t))
    } else {
        let t = (f - APOYO) / (1.0 - APOYO);
        // Hermite: sale y entra con la velocidad del suelo para que el pie no dé tirones.
        let v = -AVANCE * (1.0 - APOYO) * 0.55;
        let (t2, t3) = (t * t, t * t * t);
        let x = -medio * (2.0 * t3 - 3.0 * t2 + 1.0) + v * (t3 - 2.0 * t2 + t) + medio * (3.0 * t2 - 2.0 * t3) + v * (t3 - t2);
        (x + 0.02, 0.30 * (PI * t.powf(0.80)).sin().max(0.0), 0.50 * (1.0 - suave(0.0, 0.25, t)) + 1.05 * (PI * (t * 1.25).min(1.0)).sin())
    }
}

/// Postura de carrera en la fase dada (en ciclos).
pub fn correr(fase: f32) -> [f32; POSTURA] {
    let mut o = [0.0; POSTURA];
    let w = fase * 2.0 * PI;
    let largo = MUSLO + TIBIA;
    // Un rebote por paso: lo más bajo a mitad del apoyo, lo más alto en el vuelo.
    let baja = 0.108 + 0.026 * (2.0 * (w - PI * APOYO)).cos();
    let vaiven = 0.012 * (w - PI * APOYO).cos();
    o[0] = -baja;
    o[1] = vaiven;
    for lado in 0..2 {
        let (x, alto, cabeceo) = pie_carrera(fase + 0.5 * lado as f32);
        let (c, r, tob, ap) = pierna(x, largo - baja - alto - 0.05 * suave(0.0, 0.5, cabeceo), -vaiven);
        let b = 3 + lado * 6;
        o[b] = c;
        o[b + 1] = r;
        o[b + 2] = tob - cabeceo;
        o[b + 3] = ap;
        o[b + 4] = cabeceo * 0.8 * (1.0 - suave(0.0, 0.14, alto));
        let s = if lado == 0 { 1.0 } else { -1.0 };
        o[b + 5] = 0.10 - 0.66 * (w - 0.3).cos() * s * -1.0;
    }
    o[15] = 1.42;
    o[16] = 0.17;
    o[17] = 0.16 * (w - 0.3).cos();
    o[18] = -0.13;
    o[19] = -0.10 * (w - 0.3).cos();
    o[20] = fase.rem_euclid(1.0);
    o
}

/// Mezcla la carrera sobre la postura que ya calculó `marcha`.
#[no_mangle]
pub extern "C" fn carrera(fase: f32, corre: f32) {
    let c = corre.clamp(0.0, 1.0);
    let meta = correr(fase);
    let o = unsafe { &mut *SALIDA.0.get() };
    for i in 0..POSTURA { o[i] += (meta[i] - o[i]) * c; }
}

/// Lleva los pies a los puntos de `PIES`, con la fuerza `peso` de 0 a 1.
#[no_mangle]
pub extern "C" fn apoyar(peso: f32) {
    let k = peso.clamp(0.0, 1.0);
    let (p, o) = unsafe { (&*PIES.0.get(), &mut *SALIDA.0.get()) };
    let mut pon = |i: usize, v: f32| o[i] += (v - o[i]) * k;
    pon(0, -p[0]);
    pon(1, p[1]);
    for lado in 0..2 {
        let q = &p[2 + lado * 4..6 + lado * 4];
        let (c, r, t, a) = pierna(q[0], MUSLO + TIBIA - p[0] - q[1], q[2] - p[1]);
        let b = 3 + lado * 6;
        pon(b, c);
        pon(b + 1, r);
        pon(b + 2, t - q[3]);
        pon(b + 3, a);
        pon(b + 4, if q[1] < 0.05 { q[3].max(0.0) * 0.85 } else { 0.0 });
    }
}

/// Cierre de un dedo: los cables mueven primero el nudillo y luego las falanges.
#[no_mangle]
pub extern "C" fn tendon(cierre: f32, falange: u32) -> f32 {
    let c = cierre.clamp(-0.15, 1.0);
    match falange {
        0 => 1.35 * suave(0.0, 0.85, c) + c.min(0.0),
        1 => 1.55 * suave(0.08, 1.0, c),
        _ => 1.05 * suave(0.18, 1.0, c),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn directa(c: f32, r: f32) -> (f32, f32) {
        // Cadera positiva lleva el muslo adelante; la rodilla dobla la tibia hacia atrás.
        (MUSLO * c.sin() + TIBIA * (c - r).sin(), MUSLO * c.cos() + TIBIA * (c - r).cos())
    }

    #[test]
    fn la_cinematica_inversa_llega_al_punto() {
        for (x, y) in [(0.0, 0.80), (0.2, 0.7), (-0.18, 0.74), (0.05, 0.45)] {
            let (c, r, _, _) = pierna(x, y, 0.0);
            let (fx, fy) = directa(c, r);
            assert!((fx - x).abs() < 1e-3 && (fy - y).abs() < 1e-3, "{x},{y} -> {fx},{fy}");
        }
    }

    #[test]
    fn la_rodilla_no_se_dobla_al_reves() {
        for i in 0..400 {
            let o = calcular(i as f32 * 0.02, 1.0, 0.0, 1.0, 0.42);
            assert!(o[4] >= 0.0 && o[10] >= 0.0);
            assert!(o.iter().all(|v| v.is_finite()));
        }
    }

    #[test]
    fn la_suela_queda_plana_al_apoyar() {
        let (c, r, t, _) = pierna(0.12, 0.76, 0.0);
        assert!((c - r + t).abs() < 1e-5);
    }

    #[test]
    fn la_carrera_tiene_vuelo_y_no_patina() {
        let mut aire = 0;
        for i in 0..200 {
            let f = i as f32 / 200.0;
            let (a, b) = (pie_carrera(f), pie_carrera(f + 0.5));
            if a.1 > 0.0 && b.1 > 0.0 { aire += 1; }
            if f + 0.005 < APOYO {
                // Apoyado, el pie retrocede lo mismo que avanza el robot.
                let v = (pie_carrera(f + 0.005).0 - a.0) / 0.005;
                assert!((v + AVANCE).abs() < 0.01, "{v}");
            }
            let o = correr(f);
            assert!(o[4] >= 0.0 && o[10] >= 0.0 && o.iter().all(|v| v.is_finite()));
        }
        assert!(aire > 30 && aire < 90, "{aire}");
        let kmh = RITMO * AVANCE * 3.6;
        assert!((kmh - 8.0).abs() < 0.2, "{kmh}");
    }

    #[test]
    fn la_carrera_es_continua() {
        let mut antes = correr(0.0);
        for i in 1..=400 {
            let o = correr(i as f32 / 400.0);
            for k in 0..20 { assert!((o[k] - antes[k]).abs() < 0.09, "campo {k} en {i}: {} -> {}", antes[k], o[k]); }
            antes = o;
        }
    }

    #[test]
    fn apoyar_deja_el_pie_en_su_punto() {
        unsafe { *PIES.0.get() = [0.15, 0.0, 0.2, 0.0, 0.0, 0.0, -0.2, 0.1, 0.0, 0.0]; }
        apoyar(1.0);
        let o = unsafe { &*SALIDA.0.get() };
        let (x, y) = directa(o[3], o[4]);
        assert!((x - 0.2).abs() < 1e-3 && (y - (MUSLO + TIBIA - 0.15)).abs() < 1e-3);
        let (x, y) = directa(o[9], o[10]);
        assert!((x + 0.2).abs() < 1e-3 && (y - (MUSLO + TIBIA - 0.25)).abs() < 1e-3);
    }

    #[test]
    fn el_resorte_llega_y_se_queda() {
        let (mut x, mut v) = (0.0, 0.0);
        for _ in 0..180 { (x, v) = resorte(x, v, 1.0, 120.0, 17.5, 1.0 / 60.0); }
        assert!((x - 1.0).abs() < 1e-3 && v.abs() < 1e-2);
        let (x, v) = resorte(0.0, 0.0, 1.0, 120.0, 17.5, 0.1);
        assert!(x.is_finite() && v.is_finite() && x < 1.2);
    }

    #[test]
    fn el_dedo_cierra_sin_pasarse() {
        assert!(tendon(0.0, 0).abs() < 1e-6);
        let total: f32 = (0..3).map(|f| tendon(1.0, f)).sum();
        assert!(total > 3.5 && total < 4.2);
    }
}
