/**
 * WeatherHeader — SillyTavern Extension
 * Renders cinematic weather headers from <payload>[weather_header]</payload> blocks.
 *
 * Replaces LumiverseHelper dependency for weather rendering.
 * Handles BOTH:
 *   style=RAIN          (new clean format — recommended)
 *   style=.gabi-cinematic-header .header-overlay { ... }  (old LV format — auto-detected)
 *
 * Drop this folder into SillyTavern/public/extensions/ and enable in Extensions menu.
 */

import { eventSource, event_types } from '../../../script.js';

const EXT = 'WeatherHeader';
const VERSION = '1.0.0';

// ── Style Map ────────────────────────────────────────────────────────────────
// Hardcoded CSS. No CSS in prompts. Never again.

const STYLES = {
    RAIN: {
        overlay: `background: linear-gradient(to bottom, rgba(15,30,45,0.3) 0%, rgba(5,15,25,0.9) 100%); backdrop-filter: blur(2px);`,
        img:     `filter: desaturate(30%) contrast(110%);`,
    },
    GLARE: {
        overlay: `background: linear-gradient(135deg, rgba(255,180,100,0.2) 0%, rgba(0,0,0,0.7) 100%);`,
        img:     `filter: sepia(30%) brightness(115%) contrast(105%);`,
    },
    NIGHT: {
        overlay: `background: linear-gradient(to bottom, rgba(0,0,0,0.2) 50%, rgba(0,0,0,0.95) 100%);`,
        img:     `filter: contrast(120%) brightness(85%);`,
    },
    FOG: {
        overlay: `background: linear-gradient(to bottom, rgba(200,210,220,0.4) 0%, rgba(20,30,40,0.9) 100%); backdrop-filter: blur(4px);`,
        img:     `filter: grayscale(60%) contrast(80%);`,
    },
    SNOW: {
        overlay: `background: linear-gradient(to bottom, rgba(200,220,240,0.3) 0%, rgba(10,20,40,0.88) 100%); backdrop-filter: blur(3px);`,
        img:     `filter: brightness(115%) saturate(55%) contrast(92%);`,
    },
    CLEAR: {
        overlay: `background: linear-gradient(135deg, rgba(255,200,100,0.08) 0%, rgba(0,0,0,0.52) 100%);`,
        img:     `filter: brightness(108%) saturate(110%);`,
    },
};

// ── Style Key Detection ───────────────────────────────────────────────────────
// Accepts a KEY ("RAIN") or a full CSS string from the old LV format.
// Returns a key from STYLES.

function resolveStyleKey(raw) {
    if (!raw) return 'CLEAR';
    const upper = raw.trim().toUpperCase();

    // Direct key match — new clean format
    if (STYLES[upper]) return upper;

    // Fingerprint the CSS content — old LV format
    if (upper.includes('DESATURATE') || (upper.includes('BLUR(2') && upper.includes('15, 30, 45'))) return 'RAIN';
    if (upper.includes('BLUR(4') && upper.includes('200, 210, 220')) return 'FOG';
    if (upper.includes('SEPIA') && upper.includes('180, 100')) return 'GLARE';
    if (upper.includes('0, 0, 0, 0.95') && upper.includes('50%')) return 'NIGHT';
    if (upper.includes('BRIGHTNESS(115%)') && upper.includes('SATURATE(55%)')) return 'SNOW';

    // Fallback by condition keyword (last resort)
    if (upper.includes('RAIN') || upper.includes('STORM')) return 'RAIN';
    if (upper.includes('NIGHT')) return 'NIGHT';
    if (upper.includes('FOG') || upper.includes('MIST')) return 'FOG';
    if (upper.includes('SNOW')) return 'SNOW';
    if (upper.includes('GLARE') || upper.includes('SUNNY') || upper.includes('CLEAR')) return 'CLEAR';

    return 'CLEAR';
}

// ── Field Parser ──────────────────────────────────────────────────────────────
// Parses key=value lines from inside [weather_header]...[/weather_header].
// Handles multi-line values (CSS blobs) by collecting until the next known key.

const KNOWN_KEYS = ['style', 'time', 'location', 'condition', 'img_url', 'img_alt'];

function parseFields(raw) {
    const fields = {};
    const lines = raw.split('\n');
    let currentKey = null;
    let buffer = [];

    const flush = () => {
        if (currentKey !== null) {
            fields[currentKey] = buffer.join('\n').trim();
        }
    };

    for (const line of lines) {
        const eqIdx = line.indexOf('=');
        if (eqIdx > 0) {
            const candidate = line.slice(0, eqIdx).trim().toLowerCase();
            if (KNOWN_KEYS.includes(candidate)) {
                flush();
                currentKey = candidate;
                buffer = [line.slice(eqIdx + 1)];
                continue;
            }
        }
        // continuation line for multi-line value (e.g. inline CSS blob)
        if (currentKey !== null) {
            buffer.push(line);
        }
    }
    flush();
    return fields;
}

// ── HTML Builder ──────────────────────────────────────────────────────────────

function buildHeader(fields) {
    const key      = resolveStyleKey(fields.style || '');
    const style    = STYLES[key];
    const time      = escapeHtml(fields.time      || '');
    const location  = escapeHtml(fields.location  || '');
    const condition = escapeHtml(fields.condition || '');
    const imgUrl    = escapeHtml(fields.img_url   || '');
    const imgAlt    = escapeHtml(fields.img_alt   || condition || 'weather');

    const metaHtml = [
        time     ? `<span class="wh-time">${time}</span>` : '',
        time && location ? `<span class="wh-sep">·</span>` : '',
        location ? `<span class="wh-location">${location}</span>` : '',
    ].join('');

    return `<!-- CHAPTER_UI_START -->
<div class="gabi-cinematic-header wh-cinematic-header" data-wh-style="${key}">
    <div class="wh-bg-wrap">
        <img class="header-bg-img"
             src="${imgUrl}"
             alt="${imgAlt}"
             style="${style.img}"
             onerror="this.style.opacity='0'">
        <div class="header-overlay" style="${style.overlay}"></div>
    </div>
    <div class="wh-content">
        ${metaHtml ? `<div class="wh-meta">${metaHtml}</div>` : ''}
        ${condition ? `<div class="wh-condition">${condition}</div>` : ''}
    </div>
</div>
<!-- CHAPTER_UI_END -->`;
}

// ── Message Processor ─────────────────────────────────────────────────────────

// Matches: <payload> [weather_header] ... [/weather_header] </payload>
// Tolerant of whitespace, newlines, and the comment wrappers from the prompt.
const PAYLOAD_RE = /<payload>\s*\[weather_header\]([\s\S]*?)\[\/weather_header\]\s*<\/payload>/gi;

// Also match already-comment-wrapped payloads if the LLM included them
const COMMENT_PAYLOAD_RE = /<!--\s*CHAPTER_UI_START\s*-->\s*<payload>[\s\S]*?<\/payload>\s*<!--\s*CHAPTER_UI_END\s*-->/gi;

function processMessageEl(mesTextEl) {
    if (!mesTextEl) return;

    const original = mesTextEl.innerHTML;
    let updated = original;

    // Remove any comment-wrapped raw payloads first (LLM sometimes wraps them)
    updated = updated.replace(COMMENT_PAYLOAD_RE, '');

    // Replace payload blocks with rendered headers
    updated = updated.replace(PAYLOAD_RE, (_match, content) => {
        try {
            const fields = parseFields(content);
            return buildHeader(fields);
        } catch (err) {
            console.error(`[${EXT}] Parse error:`, err);
            return ''; // hide broken payload silently
        }
    });

    if (updated !== original) {
        mesTextEl.innerHTML = updated;
    }
}

function getMessageTextEl(messageId) {
    const sel = `#chat .mes[mesid="${messageId}"] .mes_text`;
    return document.querySelector(sel);
}

function processById(messageId) {
    processMessageEl(getMessageTextEl(messageId));
}

function processAll() {
    document.querySelectorAll('#chat .mes[mesid] .mes_text').forEach(el => {
        processMessageEl(el);
    });
}

// ── Init ─────────────────────────────────────────────────────────────────────

jQuery(async () => {
    console.log(`[${EXT}] v${VERSION} loaded — cinematic weather headers active`);

    eventSource.on(event_types.CHARACTER_MESSAGE_RENDERED, processById);
    eventSource.on(event_types.MESSAGE_EDITED,             processById);
    eventSource.on(event_types.CHAT_CHANGED,               () => setTimeout(processAll, 150));

    // Process messages already in the DOM on load/refresh
    setTimeout(processAll, 300);
});

// ── Util ─────────────────────────────────────────────────────────────────────

function escapeHtml(str) {
    return String(str)
        .replace(/&/g,  '&amp;')
        .replace(/</g,  '&lt;')
        .replace(/>/g,  '&gt;')
        .replace(/"/g,  '&quot;')
        .replace(/'/g,  '&#39;');
}
