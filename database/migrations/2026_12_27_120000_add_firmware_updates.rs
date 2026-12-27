use laravel::db::{Driver, Transaction};

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("releases", |table| {
            table.id();
            table.string("version").unique();
            table.big_integer("size");
            table.binary("file");
            table.timestamp("created_at");
        })
        .await?;
    // There, a plain binary column holds only 64 KB.
    if matches!(tx.driver(), Driver::MySql | Driver::MariaDb) {
        tx.query("ALTER TABLE releases MODIFY file MEDIUMBLOB NOT NULL")
            .statement()
            .await?;
    }

    tx.schema()
        .alter("devices", |table| {
            table.json("firmware").nullable();
        })
        .await?;

    tx.schema()
        .alter("commands", |table| {
            table.string("problem").nullable();
        })
        .await
}
