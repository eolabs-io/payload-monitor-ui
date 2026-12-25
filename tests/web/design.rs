use app::models::User;
use laravel::testing::prelude::*;

use crate::receive;

#[laravel::test]
async fn the_design_is_for_people_who_are_logged_in(app: Application) {
    app.get("/design").await.assert_redirect_to("/login");
}

#[laravel::test]
async fn the_design_opens_with_or_without_boards(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let page = app.get("/design").acting_as(&user).await.assert_ok().assert_inertia();
    page.component("Design").equals("device", json!(null));

    receive(&app, "SF1", 1, 0).await;
    receive(&app, "SF2", 1, 0).await;
    let page = app.get("/design?device=SF2").acting_as(&user).await.assert_inertia();
    page.equals("device", "SF2");
    Ok(())
}
