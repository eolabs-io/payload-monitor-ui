use laravel::http::middleware::LimitBody;
use laravel::prelude::*;

use crate::firmware::MAX_FILE_BYTES;
use crate::http::handlers::v1::{commands, firmware, motion, samples, status};
use crate::http::middleware::{Door, require_key};

const MAX_BODY_BYTES: usize = 256 * 1024;

pub fn routes(route: &mut Router) {
    route.middleware(LimitBody::bytes(MAX_BODY_BYTES)).group(|route| {
        route.middleware(require_key(Door::Device)).group(|route| {
            route.post("/samples", samples::store);
            route.post("/motion", motion::store);
        });

        route.middleware(require_key(Door::Admin)).group(|route| {
            route.get("/samples", samples::index);
            route.get("/status", status::index);
            route.get("/commands", commands::index);
            route.post("/commands", commands::store);
        });
    });

    route
        .get("/firmware/{version}", firmware::show)
        .middleware(require_key(Door::Device));
    // A little more than fits a board, so that a file just too large hears why.
    route
        .post("/firmware", firmware::store)
        .middleware((require_key(Door::Admin), LimitBody::bytes(2 * MAX_FILE_BYTES)));
}
