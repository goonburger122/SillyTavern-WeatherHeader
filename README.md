# SillyTavern-WeatherHeader

Renders cinematic weather headers from `<payload>[weather_header]</payload>` blocks in AI responses.

**No LumiverseHelper dependency. Standalone drop-in.**

---

## What This Fixes

Without LumiverseHelper, the old prompt was outputting raw CSS inside the `style=` field.
Nothing was left to parse it cleanly, causing:

```
CSS ERROR: Error: :1:1091: missing '{'
```

This extension:
- Intercepts `<payload>[weather_header]</payload>` blocks from AI messages
- Parses all fields cleanly (handles both old CSS-blob format AND new key format)
- Maps style keys (RAIN / GLARE / NIGHT / FOG / SNOW / CLEAR) to hardcoded CSS internally
- Hides the raw payload block and replaces it with the rendered header

---

## Install

1. Copy this folder into: `SillyTavern/public/extensions/SillyTavern-WeatherHeader/`
2. In SillyTavern → Extensions menu → enable **Weather Header**
3. Done.

---

## Update Your Prompt (Recommended)

Replace your existing `[WEATHER HEADER]` system prompt block with the contents of `PROMPT_SNIPPET.txt`.

Key change: `style=` now outputs a **key** (`RAIN`, `NIGHT`, etc.) instead of raw CSS.
The extension handles the CSS internally — the prompt stays clean and short.

The extension is backward-compatible and will also correctly handle the old CSS-blob format
if you haven't updated your prompt yet.

---

## Supported Style Keys

| Key     | Effect                        |
|---------|-------------------------------|
| `RAIN`  | Dark blue desaturated, blurred |
| `GLARE` | Warm sepia, bright            |
| `NIGHT` | Deep black overlay            |
| `FOG`   | Grey desaturated, heavy blur  |
| `SNOW`  | Cold blue-white, soft blur    |
| `CLEAR` | Warm subtle tint              |

---

## Compatibility

- Handles both `.gabi-cinematic-header` and `.wh-cinematic-header` class names
- `CHAT_CHANGED` event re-processes headers when you switch chats
- `MESSAGE_EDITED` re-processes on edits
- Processes existing messages on load
