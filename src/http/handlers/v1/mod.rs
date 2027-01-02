//! What boards and scripts call. The firmware's `docs/api.md` is the contract.

pub mod commands;
pub mod firmware;
pub mod motion;
pub mod samples;
pub mod status;

const MAX_LIMIT: u64 = 1000;

/// Text, not a number, because `#[laravel::query]` would replace a wrong number by the default instead of refusing it.
#[laravel::query]
pub struct Listing {
    limit: Option<String>,
}

impl Listing {
    fn limit_or(&self, default: u64) -> laravel::Result<u64> {
        let Some(text) = &self.limit else {
            return Ok(default);
        };
        match text.parse() {
            Ok(limit @ 1..=MAX_LIMIT) => Ok(limit),
            _ => laravel::abort!(400, "limit must be 1 to {MAX_LIMIT}"),
        }
    }
}
