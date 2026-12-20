# RootGraph — Design Document (Cosmo Hacks 2026)

## 1. Intent & Why

**Target Hackathon:** Cosmo Hacks 2026 (Dec 19, 2026 10:00 AM CST / 19:00 UTC+3 — Jan 18, 2027 4:00 PM CST).  
**Official Theme:** *"Tech for Student & Community Life"* — solving one clear problem for students, schools, or local communities.  
**Judging Alignment (100 pts, 5×20):** Creativity, Functionality, Technical Implementation, Impact & Theme Fit (**tie-breaker**), and Presentation (2–3 min demo video + public GitHub repo + AI usage disclosure).

**The Problem:**
1. When students struggle with a tough topic (e.g., integration, dynamic programming, stoichiometry), standard flashcards and AI chatbots either dump generic answers or drill the surface symptom without finding **which earlier prerequisite concept** is actually broken.
2. Meanwhile, in every school or campus, the student who is stuck on Concept B has usually already mastered Concept A — while another classmate is stuck on Concept A and mastered Concept B — yet they have no structured way to discover mutual 1-on-1 study swaps or borrow textbooks/calculators/notes tied to the exact topic they are missing.

**The Solution (`RootGraph`):**
A unified web platform that combines **adaptive knowledge-graph root-gap diagnosis** with a **complementary campus peer-tutoring & resource-sharing loop**:
- Models each course as a **Directed Acyclic Graph (DAG)** of prerequisite concepts.
- Runs a fast, adaptive 5-minute diagnostic driven by **Bayesian Knowledge Tracing (BKT)** to estimate mastery `P(L)` per node and pinpoint the **Root Knowledge Gap** (the deepest failing prerequisite causing downstream failure cascades).
- Uses the exact same mastery vector across the student's school/campus cohort to run a **Complementary Peer-Matching algorithm**, pairing students who can mutually teach each other's root gaps and browse/request local campus resources (textbooks, calculators, annotated notes) filtered directly to their weak nodes.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **One-click live demo for judges:** Pre-loaded with 3 real, well-crafted curricula (*AP Calculus AB*, *Data Structures & Algorithms*, *AP Chemistry*) and a clearly labeled seeded campus cohort so every feature works in <10 seconds with zero setup and zero paid API keys.
- **Custom notes/syllabus import:** Students can paste study notes or upload a `.txt`/`.md`/`.pdf` file to generate a new Concept DAG and diagnostic questions (live LLM API when configured, deterministic local heuristic extractor fallback when no API key is set).
- **Mathematically grounded core:** Real Kahn's topological sort / cycle rejection, exact BKT posterior updates, uncertainty-driven adaptive next-question selection, root-gap attribution along prerequisite chains, and harmonic-mean mutual complementarity matching.
- **Closed community loop:** Matching with a peer and completing a 2-question verification check visibly updates the student's BKT mastery node from red to green and increments the helper's campus reputation.
- **Hackathon rule compliance:** All product code and Git commits created strictly **after** 19:00 UTC+3 (10:00 AM CST) on Dec 19, 2026; MIT license; explicit AI disclosure in `README.md`.

### Non-Goals
- Real-time video/voice calling or WebRTC streaming (study swaps coordinate via scheduled slots, safe campus meeting points, and lightweight in-app swap messaging/checklists).
- Production OAuth / school SSO / email verification (use lightweight session/profile switcher so judges can switch between demo students and test both sides of a match instantly).
- Monetization, payments, or external marketplace integrations.
- Mobile native apps (responsive desktop-first web UI that also looks clean on mobile viewports).

### Anti-Goals (What Would Make This Fail Even If It Runs)
- Looking like a generic ChatGPT homework wrapper with static text cards.
- Breaking when a judge runs it without an `OPENAI_API_KEY` or `GEMINI_API_KEY`.
- Having the peer-matching / resource-sharing section feel bolted on instead of mathematically driven by the user's actual Concept DAG mastery vector.
- Unreadable/overlapping graph layout or cluttered UI during a 2–3 minute demo video.

---

## 3. Constraints & Environment

- **Measured local toolchain:** Node.js `v24.19.0`, npm `11.17.0` on Windows 11. Python is not installed; Git is not yet in PATH (must install Git for Windows before 19:00 to initialize and push the public GitHub repository).
- **Zero-native-build dependency rule:** Avoid native C++ Node addons (like `better-sqlite3` or `canvas`) that require Visual Studio Build Tools on Windows. Use pure JS/TS packages + Node 24's built-in `node:sqlite` for local persistence (with an automatic in-memory fallback when running in read-only/serverless deployment environments like Vercel).
- **AI Disclosure rule:** Any LLM usage inside the app or during development must be documented clearly in `README.md` and the Devpost submission form.

---

## 4. Approaches Considered

| Approach | Summary | Trade-offs | Status |
| :--- | :--- | :--- | :--- |
| **A. CivicPulse** | Local campus/neighborhood issue radar map + clustering + official report generator | Strongest *Community* visual, weaker algorithmic depth vs. BKT/DAG | Deferred |
| **B. ConceptGraph only** | Solo DAG + BKT adaptive root-gap diagnostic & Feynman study planner | Strongest *Technical* & *Student* depth, weak on *Community Life* half of theme | Expanded into C |
| **C. RootGraph (ConceptGraph + CampusLoop)** *(Selected)* | DAG + BKT root-gap diagnosis **directly powering** complementary peer-tutoring matches & concept-tagged campus resource sharing | Hits **both** halves of *"Tech for Student & Community Life"*, high technical originality, rich live demo; requires disciplined scope so both modules stay crisp and tightly coupled | **Selected** |

**Why Approach C:** The peer-matching and resource-sharing features reuse the exact mastery vector computed by the BKT engine, turning a single-player diagnostic into a genuine community system without duplicating data models or bloating UI flows.

---

## 5. System Architecture & Technical Design

### 5.1 Stack (Builder Call — Confirmed Fit for Local Machine)
- **Framework:** Next.js 15 (App Router, TypeScript, React 19) + Tailwind CSS.
- **Graph Visualization:** `@xyflow/react` (React Flow) + deterministic layered DAG auto-layout (`dagre` or custom topological-rank layout in pure TS) so nodes never overlap regardless of course or uploaded notes.
- **Persistence:** Clean `StorageAdapter` interface with two implementations:
  1. `SqliteStorage` using Node 24 built-in `node:sqlite` (`DatabaseSync`) for local persistent runs (`data/rootgraph.db`).
  2. `MemoryStorage` auto-seeded on cold start when `ROOTGRAPH_STORAGE=memory` or running on read-only serverless hosting (e.g., Vercel), ensuring a live public demo URL never crashes on filesystem writes.
- **LLM Integration (Optional Enhanced Mode):** OpenAI-compatible REST client (`fetch`, zero heavy SDKs) supporting OpenAI / Gemini OpenAI-compatible endpoint via `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`. Always paired with a full deterministic local fallback so 100% of features work offline/without keys.
- **Testing:** Built-in Node test runner (`node --test` with `tsx` or compiled TS) for pure algorithmic verification.

### 5.2 Core Pure-TypeScript Engines (`src/lib/engine/`)

1. **`dag.ts` — Knowledge Graph Engine**
   - Data model: `ConceptNode { id, title, summary, difficulty (1..3), prerequisiteIds: string[] }`.
   - Validates acyclicity via Kahn's algorithm; if a user/LLM-generated graph contains a cycle, breaks lowest-confidence back-edges deterministically and records a warning.
   - Computes topological layers (`depth`) for clean left-to-right visual graph layout.
   - **Root-Gap Attribution (`findRootGaps`):**
     - Classifies each node as `mastered` (`P(L) >= 0.78`), `developing` (`0.45 <= P(L) < 0.78`), or `gap` (`P(L) < 0.45`).
     - A node is flagged as a **Root Gap** if it is `gap` AND none of its direct prerequisites are `gap` (or it has no prerequisites).
     - Computes each Root Gap's **Downstream Impact Score**: count of dependent downstream nodes currently blocked or at risk, sorting Root Gaps by highest unlock leverage first.

2. **`bkt.ts` — Bayesian Knowledge Tracing & Adaptive Question Selector**
   - Standard BKT parameters per difficulty tier (calibrated defaults, configurable per node):
     - `pInit` (`P(L_0)`): initial mastery prior (default `0.35`, adjusted upward if all prerequisites are mastered and downward if prerequisites are failing).
     - `pTransit` (`P(T)`): learning probability per step (default `0.15`).
     - `pSlip` (`P(S)`): careless mistake probability when mastered (default `0.10`).
     - `pGuess` (`P(G)`): lucky guess probability when unmastered (default `0.20`).
   - Exact Bayes posterior update on answer `correct: boolean`:
     - If correct: `P(L | obs) = (P(L) * (1 - pSlip)) / (P(L) * (1 - pSlip) + (1 - P(L)) * pGuess)`
     - If incorrect: `P(L | obs) = (P(L) * pSlip) / (P(L) * pSlip + (1 - P(L)) * (1 - pGuess))`
     - Posterior transition: `P(L_next) = clamp(P(L | obs) + (1 - P(L | obs)) * pTransit, 0.02, 0.98)`
   - **Soft Prerequisite Propagation:** Failing a node slightly lowers confidence on untested downstream dependents; mastering a root node gently lifts priors on direct children without faking mastery.
   - **Adaptive Next-Question Policy (`selectNextQuestion`):**
     - Prioritizes unanswered nodes with highest **Diagnostic Value** = `uncertainty(P(L)) * (1 + 0.35 * downstreamCount)`, where `uncertainty(p) = 4 * p * (1 - p)` peaks at `p = 0.5`.
     - Stops automatically once diagnostic budget is reached (default 8 questions, ~3–5 min) OR all nodes cross high-confidence thresholds (`< 0.30` or `> 0.80`).

3. **`matcher.ts` — Complementary Peer-Tutoring & Resource Matcher**
   - Given Student A and candidate peer B in the same course & campus/school:
     - `teachBtoA = sum_{n in course} max(0, (0.60 - mA[n]) * max(0, mB[n] - 0.72))` (how well B covers A's gaps)
     - `teachAtoB = sum_{n in course} max(0, (0.60 - mB[n]) * max(0, mA[n] - 0.72))` (how well A covers B's gaps)
     - **Mutual Swap Score** uses a smooth harmonic blend: `mutual = (2 * teachBtoA * teachAtoB) / (teachBtoA + teachAtoB + eps)`, normalized to `0..100%`, plus a small bonus (`+0..10%`, capped at `100%`) for matching availability window and same campus zone.
     - Why harmonic mean: prevents one-sided "expert teaches beginner" from outranking genuine **reciprocal** swaps where both students walk away stronger.
   - Returns explicit explainable pairs: `theyTeachYou: ConceptNode[]`, `youTeachThem: ConceptNode[]`, `sharedAvailability: string[]`, and `suggestedSafeSpot: string`.
   - **Campus Resource Ranking (`rankResourcesForStudent`):** Ranks available community items (textbooks, calculators, annotated cheat sheets, lab kits) by overlap with the student's Root Gaps + Developing nodes, item availability, and pickup proximity.

4. **`extractor.ts` — Notes/Syllabus → Concept DAG & Feynman Grader**
   - **LLM Mode (when `LLM_API_KEY` present):** Sends structured JSON prompt to extract 6–12 ordered concepts, prerequisite links, 2 diagnostic multiple-choice questions per node, and a rubric for free-text "explain in your own words" checks. Validates output strictly with Zod and runs `dag.ts` cycle sanitization.
   - **Deterministic Local Fallback (always available):** Parses Markdown headings, bullet lists, numbered topics, or PDF extracted text (`pdf-parse` / pure JS text extraction) into sequential + keyword-linked concept nodes, generates concept-check prompts from key terms/definitions, and grades free-text explanations using key-concept coverage + causal-connector heuristics with transparent feedback (explicitly labeling mode as `Local Engine` vs `LLM Enhanced`).

---

## 6. User Flows & Screens

1. **Top Navigation Bar:**
   - Brand (`RootGraph`), Active Course selector, Active Student Profile Switcher (e.g., *Alex — You*, *Maya*, *Devon* so judges can test reciprocal matching from both sides), Mode badge (`Local Engine` / `LLM Enhanced`), and a quick **Demo Guide** popover.
2. **Tab 1 — Knowledge Graph & Root Gaps (Default Landing View):**
   - Left/Center (65%): Interactive **Concept DAG Canvas** (color-coded by BKT mastery: Emerald `>=78%`, Amber `45–77%`, Rose `<45%`, pulsing border on **Root Gaps**, highlighted red cascade edges to blocked downstream topics). Clicking any node opens its detail drawer (exact `P(L)` probability, prerequisite chain, quick remediation guide, and a **Feynman "Explain in Your Own Words"** check).
   - Right Panel (35%): **Root-Gap Diagnosis Summary** — top 1–2 root gaps ranked by downstream unlock impact, one-click **"Start Adaptive Diagnostic (5 min)"** CTA, and direct jump to **"Find Study Swap for This Gap"**.
3. **Tab 2 — Adaptive Diagnostic Studio:**
   - Clean, distraction-free question runner showing: progress bar, *why* the engine chose this specific node (e.g., *"Testing prerequisite `Chain Rule` — unlocks 4 downstream topics"*), live BKT probability meter shifting after each answer, and instant transition to the updated Knowledge Graph on completion.
4. **Tab 3 — Campus Study Loop (Peer Swaps + Resource Shelf):**
   - **Top half — Mutual Study-Buddy Matches:** Cards ranked by Mutual Complementarity Score (`e.g. 92% Mutual Match`), visually showing `They teach you: [Integration by Parts]` ⇄ `You teach them: [Chain Rule]`, common time slots, safe campus meeting spot (e.g., *Main Library Floor 2*), and a 1-click **"Propose 15-Min Swap"** modal.
   - **Active Swaps & Verification:** Pending/Accepted swap sessions with a **"Complete & Verify Mastery"** button that triggers a 2-question verification check on the target node — passing it updates the student's BKT node to Mastered (`>=80%`) and awards `+1 Verified Help` reputation to the peer.
   - **Bottom half — Campus Resource Shelf:** Peer-shared textbooks, graphing calculators, and annotated study guides automatically sorted by the student's current Root Gaps, with **"Offer a Resource"** and **"Request Borrow"** actions (status: `Available` / `Requested` / `Returned`).
5. **Tab 4 — Import Your Notes / Create Course:**
   - Paste raw syllabus/notes text or upload `.md`/`.txt`/`.pdf` → preview extracted Concept DAG & questions → save directly into the active workspace and run diagnostics immediately.

---

## 7. Data Model (SQLite / In-Memory Store)

- `courses (id, slug, title, category, description, is_builtin, created_at)`
- `concepts (id, course_id, title, summary, difficulty, prerequisite_ids_json, key_terms_json, remediation_tip)`
- `questions (id, concept_id, prompt, options_json, correct_index, explanation)`
- `students (id, name, school_campus, bio, availability_json, safe_spot, helper_reputation, is_demo)`
- `mastery_states (student_id, concept_id, p_mastery, attempts, correct_count, updated_at)`
- `swap_sessions (id, requester_id, partner_id, course_id, requester_learns_concept_id, partner_learns_concept_id, scheduled_slot, meeting_spot, status, created_at)`
- `campus_resources (id, owner_id, course_id, concept_ids_json, title, resource_type, condition_note, pickup_spot, status, borrower_id, created_at)`

---

## 8. Verification Plan

1. **Automated Unit Tests (`npm test`):**
   - `dag.test.ts`: cycle detection & deterministic breaking, topological layering, root-gap attribution on multi-branch graphs, downstream impact counts.
   - `bkt.test.ts`: Bayes posterior monotonicity (correct increases `P(L)`, wrong decreases `P(L)`), probability bounds `[0.02, 0.98]`, adaptive question selector prefers high-uncertainty + high-impact nodes.
   - `matcher.test.ts`: harmonic complementarity ranks mutual 2-way matches strictly above 1-way matches; zero-overlap peers score 0; resource ranker surfaces Root-Gap items first.
   - `extractor.test.ts`: deterministic fallback turns sample Markdown notes into a valid acyclic DAG with questions.
2. **Production Build & Runtime Smoke Check:**
   - `npm run build` exits with code 0 (TypeScript strict check + Next.js bundle).
   - Start server, hit key API routes (`/api/courses`, `/api/diagnostic/answer`, `/api/matches`, `/api/resources`, `/api/import`) and verify real JSON responses and state persistence.
3. **Interactive UI Verification:**
   - Walk through the complete 3-minute judge flow in a real browser: load course → run diagnostic → inspect highlighted Root Gap on DAG → propose & verify a peer study swap → borrow/offer a campus resource → import custom notes.

---

## 9. Left to the Builder

- Exact Tailwind visual tokens, typography, and animation polish (dark slate academic theme with crisp semantic colors).
- Exact wording of the 3 built-in course question banks (10–12 nodes per course, 2 questions per node = ~60–72 carefully checked questions) and 6 seeded campus peer profiles + 8 campus resources.
- Exact `README.md` structure, architecture diagram, transparent AI disclosure statement, and 2.5-minute Devpost demo video script.
