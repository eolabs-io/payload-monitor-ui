use laravel::model::model;
use laravel::time::Timestamp;

#[model(route_key = "name")]
pub struct Device {
    pub id: i64,
    pub name: String,
    /// Changes at each power-up.
    pub boot: String,
    pub last_seen_at: Timestamp,
}
