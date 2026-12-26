use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("events", |table| {
            table.id();
            table.string("device");
            table.big_integer("utc_ms");
            table.string("subject");
            table.string("kind");
            table.double("value").nullable();

            table.index(["device", "subject"]);
            table.index(["device", "utc_ms"]);
        })
        .await
}
