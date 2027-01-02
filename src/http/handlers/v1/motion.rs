use laravel::prelude::*;
use serde_json::{Value, json};

use crate::messages::parse_motion;
use crate::motion::Motion;

pub async fn store(motion: Inject<Motion>, request: Request) -> laravel::Result<Json<Value>> {
    let (device, readings) = parse_motion(request.content().or_abort(400)?)?;
    motion.pass_on(&device, readings);

    Ok(Json(json!({ "watched": motion.is_watched(&device) })))
}
