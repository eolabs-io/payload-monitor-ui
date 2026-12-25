use std::str::FromStr;

use laravel::config::Section;
use subtle::ConstantTimeEq;

const MIN_KEY_LENGTH: usize = 16;

/// The two keys of the board API. The device key may only send readings; the admin key may read them and send
/// commands.
#[derive(Clone, Section)]
pub struct Keys {
    #[env("PAYLOAD_MONITOR_DEVICE_KEY", required)]
    pub device: ApiKey,
    #[env("PAYLOAD_MONITOR_ADMIN_KEY", required)]
    pub admin: ApiKey,
}

impl Keys {
    /// With one key for both, every board could send commands.
    pub fn check(&self) {
        assert!(
            !self.device.opens_for(&self.admin.0),
            "the device key and the admin key must be different"
        );
    }
}

#[derive(Clone, Default)]
pub struct ApiKey(String);

impl ApiKey {
    /// Takes the same time however much of a guessed key is right.
    pub fn opens_for(&self, given: &str) -> bool {
        self.0.as_bytes().ct_eq(given.as_bytes()).into()
    }
}

impl FromStr for ApiKey {
    type Err = String;

    fn from_str(text: &str) -> Result<Self, Self::Err> {
        if text.len() < MIN_KEY_LENGTH {
            return Err(format!("a key needs at least {MIN_KEY_LENGTH} characters"));
        }
        Ok(Self(text.to_owned()))
    }
}
