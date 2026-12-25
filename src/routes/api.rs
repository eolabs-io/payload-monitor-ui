use laravel::http::middleware::LimitBody;
use laravel::prelude::*;

use crate::http::handlers::v1::{commands, samples, status};
use crate::http::middleware::{Door, require_key};

const MAX_BODY_BYTES: usize = 256 * 1024;

pub fn routes(route: &mut Router) {
    route.middleware(LimitBody::bytes(MAX_BODY_BYTES)).group(|route| {
        route
            .post("/samples", samples::store)
            .middleware(require_key(Door::Device));

        route.middleware(require_key(Door::Admin)).group(|route| {
            route.get("/samples", samples::index);
            route.get("/status", status::index);
            route.get("/commands", commands::index);
            route.post("/commands", commands::store);
        });
    });
}
