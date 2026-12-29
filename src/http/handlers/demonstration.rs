use laravel::inertia::Page;
use laravel::prelude::*;

use super::boards::{Selection, same_for_every_device};

pub async fn show(Query(selection): Query<Selection>) -> laravel::Result<Page> {
    same_for_every_device("Demonstration", &selection).await
}
