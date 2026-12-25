use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::prelude::*;

use crate::http::handlers::{dashboard, design, device_commands, login, overview};

pub fn routes(route: &mut Router) {
    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/login", login::create);
        route.post("/login", login::store);
    });

    route.middleware(Authenticate).group(|route| {
        route.get("/", overview::show);
        route.get("/readings", dashboard::show);
        route.get("/design", design::show);
        route.get("/commands", device_commands::index);
        route.post("/devices/{device}/commands", device_commands::store);
        route.post("/logout", login::destroy);
    });

    route.fallback(async || laravel::abort(404));
}
