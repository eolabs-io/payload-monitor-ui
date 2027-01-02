use laravel::http::sse::EventStream;
use laravel::prelude::*;

use super::boards::{Boards, Selection};
use crate::motion::Motion;

/// Stays open, and sends the board's movements as they arrive. While a page listens, the board keeps sending them.
pub async fn stream(Query(selection): Query<Selection>, motion: Inject<Motion>) -> laravel::Result<EventStream> {
    let device = Boards::choose(selection.device.as_deref())
        .await?
        .device
        .or_abort(404)?;
    let mut movements = motion.watch(&device);

    Ok(EventStream::channel(async move |page| {
        while movements.changed().await.is_ok() {
            let readings = movements.borrow_and_update().clone();
            page.send(Json(readings)).await?;
        }
        Ok(())
    }))
}
