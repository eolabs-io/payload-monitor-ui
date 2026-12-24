use laravel::foundation::ApplicationBuilder;
use laravel::prelude::*;
use laravel::{Application, errors, inertia, model};
use serde_json::json;

use crate::config::starfall::Keys;
use crate::http::middleware::HandleInertiaRequests;
use crate::models::User;
use crate::routes;

/// The addresses are built into the boards' firmware, so they have no `/api` in front.
const API_PREFIX: &str = "/v1";

laravel::db::migrations!(fn migrations = "database/migrations");

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_config(|config, _| config.section::<Keys>().check())
        .with_migrations(migrations())
        .with_schema(laravel::db::schema!("database/schema"))
        .with_auth(|auth, _| {
            auth.session::<model::Users<User>>();
        })
        .with_routing(|routing, _| {
            routing
                .web(routes::web::routes)
                .api(routes::api::routes)
                .api_prefix(API_PREFIX)
                .health("/up");
        })
        .with_middleware(|middleware, config| {
            // Herd serves the app over HTTPS from this computer. Naming proxies in production would
            // switch off the ones Laravel Cloud sets up by itself.
            if !config.app.env.is_production() {
                middleware.trust_proxies(["127.0.0.1", "::1"]);
            }
            middleware.web(|web| {
                web.append(inertia::middleware(HandleInertiaRequests));
            });
        })
        .with_errors(|errors, _| {
            errors.respond(|response, error, request| {
                if !request.path().starts_with("/v1/") {
                    return response;
                }
                response.with_body(Json(json!({ "error": errors::public_message(error) })))
            });
        })
}
