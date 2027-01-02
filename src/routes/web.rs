use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::prelude::*;

use crate::http::handlers::{
    dashboard, demonstration, design, device_commands, instruments, login, motion, overview, readiness, updates,
};

pub fn routes(route: &mut Router) {
    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/login", login::create);
        route.post("/login", login::store);
    });

    route.get("/", overview::show);
    route.get("/instruments", instruments::show);
    route.get("/readiness", readiness::show);
    route.get("/readings", dashboard::show);
    route.get("/design", design::show);
    route.get("/demonstration", demonstration::show);
    route.get("/updates", updates::stream);
    route.get("/motion", motion::stream);
    route.get("/commands", device_commands::index);

    route.middleware(Authenticate).group(|route| {
        route.post("/devices/{device}/commands", device_commands::store);
        route.post("/logout", login::destroy);
    });

    route.fallback(async || laravel::abort(404));
}
