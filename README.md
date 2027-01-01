# DSH Predict

<img src="assets/icon-180.png" width="96" height="96" alt="DSH Predict icon">

Next-prompt predictions for **DeepSeek Harness (DSH)**. After an assistant reply finishes, DSH Predict suggests what you may want to send next. Press **Space** to put the suggestion into the draft; nothing is sent until you send it yourself.

Tested with DSH `0.4.1-alpha.2` on the macOS desktop app.

## Features

- Suggests one next prompt when a reply finishes and the composer is empty.
- **Space** accepts a suggestion into the draft without sending it.
- **Esc** or **Ignore** hides the suggestion. Space works normally while loading or when no suggestion is available.
- Automatic mode is on by default and can be switched off in the prediction row.
- Two context modes: **Long chat** (default) and **Recent four turns**. The mode button shows how many turns were sent.
- Reuses the provider and model of the last completed assistant reply. No new API key, profile setting, or model selection is required.
- Shows the cost hint inline. Predictions are extra model calls and may be charged.
- Remembers a generated suggestion for the current session and turn after you clear the draft or switch back to the session.
- Covers both Chinese and English UI text and includes screen-reader status announcements.
- Since 2.1.0, chooses between the next natural step and a specific correction, verification, optimization, or exploration candidate. Improvement candidates must quote the latest answer and pass a local verbatim check.

## How it works

When a reply completes in an idle session and the draft is empty, the plugin waits 120 ms, then asks the last answer's provider and model for one predicted user message. The request has a 384-token output cap and a 20-second timeout. The suggestion appears above the composer. Long-chat mode indexes up to 512 completed question/answer turns from the current task and selects a bounded excerpt: the latest exchanges, early goals, corrections, recent turns, and relevant history. The JSON context stays within 7,200 UTF-16 code units. Recent-four-turns mode sends only the last four completed turns within the same limit.

Since 2.1.0 the model returns one JSON object: an optional normal `next` and at most one improvement candidate with `kind`, `quote`, and `improve`. The plugin checks that `quote` is a contiguous substring of the last answer, rejects vague or duplicate follow-ups, and never shows malformed JSON. A provider that returns one plain sentence still works through the fallback.

Only text from completed turns of the **current** session is considered. Forked history that predates the current task, other sessions, tool output, reasoning blocks, and attachments are not included. A pattern-based credential check skips clearly sensitive text, but it is not a complete data-loss prevention system.

## Install

After the DSH Market listing is published, open the DSH Predict entry in DSH Market and install it there. Before then, download the `.tgz` package from the GitHub Releases page or clone this repository and add the local package through the DSH plugin manager. The package is plain ESM with no build step and no runtime dependencies.

## Usage

1. Finish a normal conversation turn and wait for the reply to finish.
2. Leave the input empty. A suggestion appears above the composer within a few seconds; press **Space** or click the suggestion to place it in the draft.
3. Edit and send the draft as usual. The plugin never sends a suggestion for you.
4. Press **Esc** or click **Ignore** to hide a suggestion. To bring it back, click **Predict next prompt**. Clearing an empty-draft context or returning to the session restores a cached suggestion unless you ignored it.

| Control | What it does |
| --- | --- |
| **Space** | Accepts the visible suggestion into the draft; does not send. Ignored while a suggestion is loading. |
| **Esc** / **Ignore** | Hides the suggestion and stops automatic restoration for that session until you request one again. |
| **Predict next prompt** | Requests a suggestion manually, or retries after a failure. |
| **Auto: On / Off** | Toggles prediction after replies. The setting is stored only in the app's local storage. |
| **Long chat / Recent 4** | Switches context mode. A new suggestion is generated when you request one. |

### If no suggestion appears

- The reply must be finished; predictions are hidden while the assistant is working.
- The composer must be empty, with no attachment, slash command, or @ reference.
- **Auto** must be on, and there must be at least one completed turn. The very first blank session has nothing to predict from.
- A non-empty draft suppresses automatic prediction. Clear the draft and a cached suggestion may appear.
- Pressing **Esc** or **Ignore** suppresses automatic restoration; click **Predict next prompt** to ask again.
- An empty suggestion simply means the model had nothing suitable to propose. Try again or switch context modes.

## Privacy and cost

Each prediction makes one extra call to the same provider and model as the last completed reply. It can incur charges and is not added to the conversation as a message. The plugin does not ask for, read, or change API keys, model settings, or other plugins. Only the selected text turns of the current session are sent to that model; no telemetry or third-party service is used by the plugin. Hide sensitive information before enabling automatic predictions in sensitive conversations.

## Compatibility

- DSH Predict 2.1.0 was tested with DSH `0.4.1-alpha.2`, web/desktop client. Other versions have not been fully verified.
- Requires the DSH services used by the bundle manifest: `agents`, `llm`, `connection`, and the web client slots for the conversation input dock.
- Long-chat recall is a local heuristic index, not a semantic memory database. Very long or unusual conversations may still produce irrelevant or empty suggestions.

## Development

Requires Node.js 20 or newer. There are no dependencies to install.

```sh
npm test
npm pack --pack-destination dist
```

`npm test` checks the host rules, context selection, secret/consent filters, client key handling, localized strings, manifest metadata, and release assets.

## License

[MIT](LICENSE)
