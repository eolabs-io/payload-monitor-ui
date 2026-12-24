use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("samples", |table| {
            table.id();
            table.string("sample_id").unique();
            table.string("device");
            table.big_integer("utc_ms");
            table.json("reading");

            table.index(["device", "utc_ms"]);
            table.index(["utc_ms"]);
        })
        .await?;

    tx.schema()
        .create("commands", |table| {
            table.id();
            table.string("command_id").unique();
            table.string("device");
            table.json("actions");
            table.string("status");
            table.timestamps();

            table.index(["device", "status"]);
        })
        .await?;

    tx.schema()
        .create("devices", |table| {
            table.id();
            table.string("name").unique();
            table.string("boot");
            table.timestamp("last_seen_at");
        })
        .await
}
