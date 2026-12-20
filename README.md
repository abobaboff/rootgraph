# RootGraph

RootGraph diagnoses prerequisite knowledge gaps with a Concept DAG and Bayesian Knowledge Tracing, then connects students for reciprocal study swaps and campus resource sharing.

## Run locally

```bash
npm install
npm run dev
```

The default Local Engine is deterministic and requires no API key. Set `ROOTGRAPH_STORAGE=memory` for ephemeral storage. Local Node 24 runs use `node:sqlite` at `data/rootgraph.db`.

## Architecture

```mermaid
flowchart LR
  UI[4-tab Next.js workspace] --> API[App Router API]
  API --> Engine[DAG / BKT / Matcher / Extractor]
  API --> Store[MemoryStorage or node:sqlite]
```

## AI disclosure

The demo works fully without paid services. Optional OpenAI-compatible configuration can enhance extraction, while the Local Engine remains the fallback. Development used AI assistance for scaffolding and review. All shipped behavior is covered by deterministic code and tests.

## Demo script (2.5 minutes)

0:00 Introduce the learning-gap problem. 0:20 open a course graph and show a red root gap. 0:55 run the adaptive diagnostic and explain the BKT update. 1:25 open Campus Loop and propose a reciprocal swap. 1:55 borrow a concept-linked resource. 2:15 import notes with the local extractor. 2:30 close with privacy, zero-key operation, and impact.

MIT License.
