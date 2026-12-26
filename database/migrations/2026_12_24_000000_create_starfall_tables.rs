use laravel::db::Transaction;

/// Without it, MySQL takes the boards SF1 and sf1 for the same one.
const EXACT: &str = "utf8mb4_bin";

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("samples", |table| {
            table.collation(EXACT);
            table.id();
            table.string("sample_id").unique();
            table.string("device");
            table.big_integer("utc_ms");
            // Not JSON, because MySQL would change the order of the values.
            table.long_text("reading");

            table.index(["device", "utc_ms"]);
            table.index(["utc_ms"]);
        })
        .await?;

    tx.schema()
        .create("commands", |table| {
            table.collation(EXACT);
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
            table.collation(EXACT);
            table.id();
            table.string("name").unique();
            table.string("boot");
            table.timestamp("last_seen_at");
        })
        .await
}
