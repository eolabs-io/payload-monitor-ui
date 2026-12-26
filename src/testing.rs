use laravel::Application;
use laravel::foundation::ApplicationBuilder;

pub const DEVICE_KEY: &str = "device-key-for-tests-only";
pub const ADMIN_KEY: &str = "admin-key-for-tests-only";

/// Create a fresh application for tests, reading `.env.testing` or `.env` with the overrides below.
pub fn create() -> Application {
    configure().create()
}

pub fn configure() -> ApplicationBuilder {
    without_database().refresh_database()
}

/// For tests that need another environment, where the framework does not let a test empty the database.
pub fn without_database() -> ApplicationBuilder {
    crate::configure().for_testing(env!("CARGO_MANIFEST_DIR")).with_envs([
        ("APP_ENV", "testing"),
        ("APP_DEBUG", "true"),
        ("BCRYPT_ROUNDS", "4"),
        ("BROADCAST_CONNECTION", "discard"),
        ("CACHE_STORE", "memory"),
        ("FEATURE_STORE", "memory"),
        ("INERTIA_SSR", "false"),
        ("MAIL_MAILER", "log"),
        ("OTEL_SDK_DISABLED", "true"),
        ("QUEUE_CONNECTION", "sync"),
        ("SEARCH_ENGINE", "database"),
        ("SESSION_DRIVER", "memory"),
        ("SMS_SENDER", "log"),
        ("PAYLOAD_MONITOR_ADMIN_KEY", ADMIN_KEY),
        ("PAYLOAD_MONITOR_DEVICE_KEY", DEVICE_KEY),
        ("WORKFLOW_STORE", "memory"),
    ])
}
