use laravel::http::sse::EventStream;
use laravel::prelude::*;

use super::boards::Selection;
use crate::updates::Updates;

/// Stays open, and sends an event each time that the board has news. Pages then fetch what they show.
pub async fn stream(Query(selection): Query<Selection>, updates: Inject<Updates>) -> EventStream {
    let mut listener = updates.listen(selection.device);

    EventStream::channel(async move |page| {
        while listener.hear().await {
            page.send("news").await?;
        }
        Ok(())
    })
}
