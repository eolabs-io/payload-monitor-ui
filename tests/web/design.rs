use app::models::User;
use laravel::testing::prelude::*;

use crate::receive;

#[laravel::test]
async fn pages_about_the_device_open_with_or_without_boards(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    for (address, component) in [("/design", "Design"), ("/demonstration", "Demonstration")] {
        let page = app.get(address).acting_as(&user).await.assert_ok().assert_inertia();
        page.component(component).equals("device", json!(null));
    }

    receive(&app, "SF1", 1, 0).await;
    receive(&app, "SF2", 1, 0).await;
    for address in ["/design?device=SF2", "/demonstration?device=SF2"] {
        let page = app.get(address).acting_as(&user).await.assert_inertia();
        page.equals("device", "SF2");
    }
    Ok(())
}
