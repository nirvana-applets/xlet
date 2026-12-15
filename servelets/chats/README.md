# Chats

The local store partitions records by caller and account. Use /v1/{account} as the prefix except for health. IDs are ASCII letters, digits, underscores and hyphens up to 64 bytes. Times use milliseconds. Supply revision on edits and deletes. Creates return 201, identical retries 200. Lists return items and an opaque next cursor containing the sort values (pass unchanged as after, even if the last row was deleted), newest first, pinned chats first. Each page fits the bridge and may be short.

|Method and path|Input|Result|
|---|---|---|
|GET /health|none|ready|
|GET /chats|after, q, post optional|50 summaries|
|POST /chats|id, title, post, snapshot|chat|
|GET /chats/{id}|none|chat including immutable snapshot|
|PUT /chats/{id}|revision, title, pinned|revision|
|DELETE /chats/{id}|revision query|204 including dependent rows|
|GET /chats/{id}/messages|after optional|100 messages|
|POST /chats/{id}/messages|id, role, text, model, tokens|revision|
|POST /jobs|id, chat, provider, model, question|queued job revision, with user message appended atomically. Up to 100 unfinished per owner. New jobs retain the latest 200 terminal receipts|
|GET /jobs|after optional|unfinished jobs with partial text|
|PUT /jobs/{id}|revision, state, partial, attempts|revision, with done answer appended atomically. Identical final retries return the committed revision|
|DELETE /jobs|optional provider binding query|204, cancel matching unfinished jobs and clear partial text|
|DELETE /|none|204, erase partition|

All validation failures return 400 invalid or too-large, missing rows 404 not-found, stale or duplicate changes 409 conflict, full stores 409 quota, internal errors 500 unavailable. At most 2,000 chats and 20,000 messages per account. Messages and partial text are limited to 128 KiB subject to encoded bridge limits.

|Migration|Records|
|---|---|
|1|Chats, messages and jobs with account-scoped primary keys and cascading deletion.|
