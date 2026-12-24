use app::testing::ADMIN_KEY;
use laravel::testing::prelude::*;
use serde_json::Value;

use crate::{command, list, send, upload, with};

/// Each command's id and status, newest first.
async fn statuses(app: &Application) -> Vec<(String, String)> {
    let text = |value: &Value| value.as_str().unwrap().to_owned();
    let commands = list(app, "/v1/commands").await;
    commands
        .iter()
        .map(|command| (text(&command["id"]), text(&command["status"])))
        .collect()
}

fn answers(done: &[&String], rejected: &[&String]) -> Value {
    with(&upload(vec![]), json!({ "done": done, "rejected": rejected }))
}

fn after_restart(boot: &str) -> Value {
    with(&upload(vec![]), json!({ "boot": boot }))
}

#[laravel::test]
async fn repeats_a_command_until_the_board_answers(app: Application) {
    let first = command(&app, json!({ "set_sample_interval_s": 10 })).await;
    let second = command(&app, json!({ "sample_now": true })).await;
    let expected = [
        json!({ "id": first, "set_sample_interval_s": 10 }),
        json!({ "id": second, "sample_now": true }),
    ];

    assert_eq!(send(&app, upload(vec![])).await, expected);
    assert_eq!(send(&app, upload(vec![])).await, expected);
    assert_eq!(send(&app, answers(&[&first], &[&second])).await, [] as [Value; 0]);
    assert_eq!(
        statuses(&app).await,
        [(second, "rejected".into()), (first, "done".into())]
    );
}

#[laravel::test]
async fn an_answer_is_final(app: Application) {
    let first = command(&app, json!({ "sample_now": true })).await;

    send(&app, answers(&[&first], &[])).await;
    send(&app, answers(&[], &[&first, &"cmd-999".into(), &"nonsense".into()])).await;

    assert_eq!(statuses(&app).await, [(first, "done".into())]);
}

#[laravel::test]
async fn sends_at_most_eight_commands_oldest_first(app: Application) {
    let mut ids = Vec::new();
    for _ in 0..9 {
        ids.push(command(&app, json!({ "sample_now": true })).await);
    }

    let sent = send(&app, upload(vec![])).await;
    assert_eq!(
        sent.iter()
            .map(|command| command["id"].as_str().unwrap())
            .collect::<Vec<_>>(),
        ids[..8]
    );
}

#[laravel::test]
async fn commands_reach_only_their_own_board(app: Application) {
    let id = command(&app, json!({ "sample_now": true })).await;
    let other = with(&answers(&[&id], &[]), json!({ "device": "SF2" }));

    assert_eq!(send(&app, other).await, [] as [Value; 0]);
    assert_eq!(statuses(&app).await, [(id, "waiting".into())]);
}

#[laravel::test]
async fn refuses_commands_the_board_would_reject(app: Application) {
    let bad_commands = [
        json!({}),
        json!({ "set_sample_interval_s": 0 }),
        json!({ "set_sample_interval_s": 3601 }),
        json!({ "set_sample_interval_s": null, "sample_now": true }),
        json!({ "set_send_interval_s": 1.5 }),
        json!({ "set_send_interval_s": true }),
        json!({ "set_sample_interval_s": "5" }),
        json!({ "sample_now": false }),
        json!({ "sample_now": 1 }),
        json!({ "open_valve": true }),
        json!({ "sample_now": true, "set_send_interval_s": 0 }),
        json!({ "id": "x", "sample_now": true }),
        json!({ "device": "bad name", "sample_now": true }),
    ];

    for actions in bad_commands {
        let body = with(&json!({ "device": "SF1" }), actions.clone());
        let reply = app.post("/v1/commands").token(ADMIN_KEY).json(body).await;
        assert_eq!(reply.status(), 400, "{actions}");
    }
    app.assert_database_empty("commands").await;
}

#[laravel::test]
async fn accepts_the_whole_range_of_intervals(app: Application) {
    command(&app, json!({ "set_sample_interval_s": 1, "set_send_interval_s": 3600 })).await;
}

#[laravel::test]
async fn restores_the_latest_settings_after_a_restart_of_the_board(app: Application) {
    let both = command(&app, json!({ "set_sample_interval_s": 5, "set_send_interval_s": 20 })).await;
    let slower = command(&app, json!({ "set_sample_interval_s": 10 })).await;
    let now = command(&app, json!({ "sample_now": true })).await;
    let refused = command(&app, json!({ "set_sample_interval_s": 99 })).await;
    assert_eq!(
        send(&app, answers(&[&both, &slower, &now], &[&refused])).await,
        [] as [Value; 0]
    );

    let restored = send(&app, after_restart("00000001")).await;
    let id = restored[0]["id"].clone();
    assert_eq!(
        restored,
        [json!({ "id": id, "set_sample_interval_s": 10, "set_send_interval_s": 20 })]
    );
    assert_eq!(send(&app, after_restart("00000001")).await, restored);
}

#[laravel::test]
async fn a_waiting_change_beats_the_restored_settings(app: Application) {
    let first = command(&app, json!({ "set_sample_interval_s": 5 })).await;
    send(&app, answers(&[&first], &[])).await;
    command(&app, json!({ "set_sample_interval_s": 7 })).await;

    let commands = send(&app, after_restart("00000001")).await;
    assert_eq!(commands.last().unwrap()["set_sample_interval_s"], 7);
}

#[laravel::test]
async fn a_board_that_keeps_restarting_is_sent_its_settings_once(app: Application) {
    let first = command(&app, json!({ "set_sample_interval_s": 5 })).await;
    send(&app, answers(&[&first], &[])).await;

    for boot in ["00000001", "00000002", "00000003"] {
        let commands = send(&app, after_restart(boot)).await;
        assert_eq!(commands.len(), 1, "{boot}");
        assert_eq!(commands[0]["set_sample_interval_s"], 5);
    }
}

#[laravel::test]
async fn a_restart_without_settings_queues_nothing(app: Application) {
    send(&app, upload(vec![])).await;

    assert_eq!(send(&app, after_restart("00000001")).await, [] as [Value; 0]);
}

#[laravel::test]
async fn lists_the_newest_commands_first(app: Application) {
    let first = command(&app, json!({ "set_send_interval_s": 5 })).await;
    let second = command(&app, json!({ "sample_now": true })).await;

    assert_eq!(
        list(&app, "/v1/commands").await,
        [
            json!({ "id": second, "device": "SF1", "status": "waiting", "sample_now": true }),
            json!({ "id": first, "device": "SF1", "status": "waiting", "set_send_interval_s": 5 }),
        ]
    );
    assert_eq!(list(&app, "/v1/commands?limit=1").await.len(), 1);
    for _ in 0..19 {
        command(&app, json!({ "sample_now": true })).await;
    }
    assert_eq!(list(&app, "/v1/commands").await.len(), 20);
}
