# persona/

The specification for **Digital Kanan** — a future conversational version of Kanan that
could welcome visitors to the site and talk about her work in her own first-person voice.

**Nothing here is live.** No AI API is connected, no model is trained, and the site doesn't
pretend otherwise (The Next Chapter lists it as something not built yet). These files are design
documents, kept in the repo so the decisions travel with the code. They are not part of the
built site and are never deployed.

| File | What it is |
|---|---|
| `digital-kanan.md` | The persona spec: identity, first-person rules, voice, conversation style, knowledge boundaries, uncertainty handling, privacy, consent, architecture, launch checklist. |
| `knowledge-map.yaml` | Which sources the persona may draw on, how much to trust each, and what's off-limits. The future knowledge base should be built from exactly this list. |

The voice is defined once, in `../docs/identity-and-voice.md`, and inherited here.
