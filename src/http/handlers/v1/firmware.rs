use laravel::prelude::*;

use crate::actions::firmware;
use crate::firmware::{FirmwareRelease, Version};

pub async fn show(Params(version): Params<Version>) -> laravel::Result<Response> {
    let file = firmware::download(version).await?.or_abort(404)?;

    // It holds the boards' passwords, so no proxy may keep it...
    Ok(file.with_headers([
        ("content-type", "application/octet-stream"),
        ("cache-control", "no-store"),
    ]))
}

pub async fn store(request: Request) -> laravel::Result<Json<FirmwareRelease>> {
    let release = firmware::release(request.content().or_abort(400)?).await?;

    Ok(Json(release))
}
