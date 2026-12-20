# RootGraph Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build **RootGraph**, a Next.js + TypeScript web application for Cosmo Hacks 2026 that diagnoses root prerequisite knowledge gaps via a Concept DAG + Bayesian Knowledge Tracing (BKT) and pairs students for reciprocal peer-tutoring swaps and concept-linked campus resource sharing.

**Architecture:** Pure, side-effect-free TypeScript engines (`dag`, `bkt`, `matcher`, `extractor`) sit cleanly beneath a pluggable `StorageAdapter` (Node 24 built-in `node:sqlite` locally, auto-seeded in-memory store for serverless deployments) and Next.js App Router API routes, rendered in a 4-tab React + Tailwind + React Flow UI. Every AI-assisted feature supports an optional OpenAI-compatible LLM endpoint with a full deterministic local fallback so judges can test 100% of features with zero API keys.

**Tech Stack:** Next.js 15 (App Router), React 19, TypeScript (strict), Tailwind CSS, `@xyflow/react`, `zod`, `lucide-react`, Node.js `v24.19.0` built-in `node:sqlite` & `node:test`.

**Spec:** `D:\Projects\CosmoHacks\docs\cosmo-hacks-2026-design.md`

## Global Constraints

- **Hackathon Commit Window:** Do NOT initialize the project directory `D:\Projects\CosmoHacks` or make any Git commits before **December 19, 2026 19:00 UTC+3 (10:00 AM CST)**.
- **Runtime Floor:** Node.js `v24.19.0`, npm `11.17.0` on Windows 11. No Python dependency.
- **Zero Native C++ Addons:** Do not add packages requiring `node-gyp` / Visual Studio Build Tools (e.g., no `better-sqlite3`, no native `canvas`). Use `node:sqlite` (`DatabaseSync`) + pure JS/TS packages only.
- **Zero-Key Demo Guarantee:** 100% of app flows (3 built-in courses, adaptive diagnostic, DAG root-gap view, Feynman check, peer swaps, resource shelf, custom notes import) must function cleanly without `LLM_API_KEY`.
- **Hosting & Persistence:** Use `SqliteStorage` (`node:sqlite`) for local runs and single-process Node hosts (Render / Railway / Fly.io) so demo state persists reliably across requests. Keep `MemoryStorage` for unit tests and read-only fallback (do not rely on multi-lambda serverless memory for persistent demo state).
- **Transparent Mode Labeling:** UI displays `Local Engine` when running deterministic fallback and `LLM Enhanced` when `LLM_API_KEY` is active; demo peers/resources are clearly labeled as demo cohort data.
- **Compliance Deliverables:** MIT `LICENSE`, public GitHub repository, explicit **AI Disclosure** section in `README.md`, and 2.5-minute demo script.

## Review Focus

1. **Cyclic or dangling prerequisites in imported/LLM notes:** Importing notes with self-loops, mutual cycles (`A -> B -> A`), or unknown prerequisite IDs must never hang topological layout or crash root-gap detection — `sanitizeAndValidateDag` strips unknown IDs, breaks cycles deterministically, and returns readable warnings (pinned in Task 2).
2. **BKT numerical edge cases and exhausted question pools:** Extreme `pMastery` values, repeated wrong answers, or requesting a next question when all questions were already answered must clamp posteriors to `[0.02, 0.98]`, never emit `NaN`, and return `null` cleanly when complete (pinned in Task 3).
3. **One-sided matches, self-matching, and zero-gap students:** A student who has mastered everything or shares no complementary overlap with peers must not trigger division-by-zero (`NaN`) or match with themselves; true reciprocal swaps must always outrank one-sided tutors (pinned in Task 4).
4. **Malformed LLM responses, network failures, or empty/oversized uploads:** Bad JSON, non-200 HTTP from an LLM provider, or blank uploaded notes must never return HTTP 500 — `extractor.ts` validates with Zod, gracefully falls back to the deterministic local extractor on provider failure, and rejects empty input with a clear 400 validation message (pinned in Task 5).
5. **Duplicate borrow/swap actions and double-verification:** Clicking "Borrow" twice on an already-requested item, trying to borrow your own item, or verifying an already-completed swap must be rejected idempotently with HTTP 409 without corrupting stock or double-counting helper reputation (pinned in Task 6).

---

## File Structure

```text
rootgraph/
├── package.json
├── tsconfig.json
├── next.config.ts
├── postcss.config.mjs
├── .env.example
├── .gitignore
├── LICENSE
├── README.md
├── src/
│   ├── lib/
│   │   ├── types.ts                  # Shared domain types (Course, ConceptNode, Question, Student, MasteryState, SwapSession, CampusResource)
│   │   ├── seed.ts                   # 3 real courses (60 questions), 6 seeded demo peers, 8 campus resources
│   │   ├── engine/
│   │   │   ├── dag.ts                # Acyclicity sanitization, topological layering, root-gap attribution, cascade lookup
│   │   │   ├── bkt.ts                # Exact BKT posterior updates, soft propagation, adaptive question selection
│   │   │   ├── matcher.ts            # Harmonic complementary peer matcher & root-gap resource ranker
│   │   │   └── extractor.ts          # Dual-mode LLM + deterministic notes-to-DAG extractor & Feynman grader
│   │   └── storage/
│   │       ├── types.ts              # StorageAdapter interface
│   │       ├── sqlite.ts             # Node 24 node:sqlite implementation (data/rootgraph.db)
│   │       ├── memory.ts             # In-memory seeded fallback (serverless/Vercel safe)
│   │       └── index.ts              # Singleton adapter factory
│   └── app/
│       ├── layout.tsx
│       ├── page.tsx                  # Main 4-tab workspace shell
│       ├── globals.css
│       ├── api/
│       │   ├── bootstrap/route.ts
│       │   ├── courses/import/route.ts
│       │   ├── courses/[courseId]/graph/route.ts
│       │   ├── diagnostic/next/route.ts
│       │   ├── diagnostic/answer/route.ts
│       │   ├── diagnostic/feynman/route.ts
│       │   ├── matches/route.ts
│       │   ├── swaps/route.ts
│       │   ├── swaps/[swapId]/verify/route.ts
│       │   ├── resources/route.ts
│       │   └── resources/[resourceId]/action/route.ts
│       └── components/
│           ├── TopNav.tsx
│           ├── KnowledgeGraphView.tsx
│           ├── ConceptNodeCard.tsx
│           ├── NodeDetailDrawer.tsx
│           ├── DiagnosticStudio.tsx
│           ├── CampusLoopView.tsx
│           ├── ImportCourseView.tsx
│           └── DemoGuideModal.tsx
└── tests/
    ├── dag.test.ts
    ├── bkt.test.ts
    ├── matcher.test.ts
    ├── extractor.test.ts
    └── storage.test.ts
```

---

### Task 1: Project Scaffold, Shared Domain Types & Test Harness

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `.env.example`, `.gitignore`, `LICENSE`
- Create: `src/lib/types.ts`
- Test: `tests/smoke.test.ts` (replaced/expanded by engine tests in Tasks 2–6)

**Interfaces:**
- Consumes: none
- Produces (`src/lib/types.ts`):
  - `MasteryStatus = 'untested' | 'mastered' | 'developing' | 'gap'`
  - `EngineMode = 'local' | 'llm'`
  - `ConceptNode { id: string; courseId: string; title: string; summary: string; difficulty: 1 | 2 | 3; prerequisiteIds: string[]; keyTerms: string[]; remediationTip: string }`
  - `DiagnosticQuestion { id: string; conceptId: string; role: 'diagnostic' | 'verification'; prompt: string; options: string[]; correctIndex: number; explanation: string }`
  - `Course { id: string; slug: string; title: string; category: string; description: string; isBuiltin: boolean; createdAt: string }`
  - `StudentProfile { id: string; name: string; schoolCampus: string; bio: string; availability: string[]; safeSpot: string; helperReputation: number; isDemo: boolean }`
  - `MasteryState { studentId: string; conceptId: string; pMastery: number; attempts: number; correctCount: number; updatedAt: string }`
  - `SwapSession { id: string; requesterId: string; partnerId: string; courseId: string; requesterLearnsConceptId: string; partnerLearnsConceptId: string; scheduledSlot: string; meetingSpot: string; agendaChecklist: string[]; requesterVerified: boolean; partnerVerified: boolean; status: 'proposed' | 'in_progress' | 'verified'; createdAt: string }`
  - `CampusResource { id: string; ownerId: string; courseId: string; conceptIds: string[]; title: string; resourceType: 'textbook' | 'calculator' | 'notes' | 'kit'; conditionNote: string; pickupSpot: string; status: 'available' | 'requested' | 'returned'; borrowerId: string | null; createdAt: string }`

- [ ] **Step 1: Initialize `D:\Projects\CosmoHacks` (ONLY after 19:00 UTC+3 Dec 19, 2026) and write scaffold configs + MIT `LICENSE`**
  - Include dependencies: `next`, `react`, `react-dom`, `@xyflow/react`, `zod`, `lucide-react`, `tailwindcss`, `@tailwindcss/postcss`, `typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `tsx`.
  - Add npm scripts: `"dev": "next dev"`, `"build": "next build"`, `"start": "next start"`, `"test": "node --import tsx --test tests/*.test.ts"`, `"typecheck": "tsc --noEmit"`.
  - Add `.env.example` documenting optional `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`, `ROOTGRAPH_STORAGE=sqlite|memory`.

- [ ] **Step 2: Write `src/lib/types.ts` with all shared domain interfaces and `MASTERY_THRESHOLDS = { mastered: 0.78, developing: 0.45 }`**

- [ ] **Step 3: Install dependencies and verify typecheck & test runner**
  - Run: `npm install` (outside sandbox if network needed), then `npm run typecheck`
  - Expected: exit code 0, clean install with zero native build scripts.

- [ ] **Step 4: Initialize Git repository and create initial commit**
  - Run: `git init; git add .; git commit -m "chore: scaffold RootGraph Next.js + TypeScript workspace"`

---

### Task 2: Pure Concept DAG Engine (`src/lib/engine/dag.ts`)

**Files:**
- Create: `src/lib/engine/dag.ts`
- Test: `tests/dag.test.ts`

**Interfaces:**
- Consumes: `ConceptNode`, `MasteryStatus`, `MASTERY_THRESHOLDS` from `src/lib/types.ts`
- Produces (`src/lib/engine/dag.ts`):
  - `DagSanitizationResult { nodes: ConceptNode[]; warnings: string[]; topologicalOrder: string[] }`
  - `RootGapReport { conceptId: string; title: string; pMastery: number; downstreamBlockedIds: string[]; impactScore: number }`
  - `classifyMastery(pMastery: number, attempts?: number): MasteryStatus`
  - `sanitizeAndValidateDag(nodes: ConceptNode[]): DagSanitizationResult`
  - `computeTopologicalLayers(nodes: ConceptNode[]): Record<string, number>`
  - `getDownstreamCascade(nodes: ConceptNode[], rootId: string): string[]`
  - `findRootGaps(nodes: ConceptNode[], masteryByConcept: Record<string, number>, attemptsByConcept?: Record<string, number>): RootGapReport[]`

- [ ] **Step 1: Write failing tests in `tests/dag.test.ts`**

```ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeAndValidateDag,
  computeTopologicalLayers,
  findRootGaps,
  getDownstreamCascade,
} from '../src/lib/engine/dag';

test('strips dangling prerequisite IDs and breaks cycles deterministically with warnings', () => {
  const nodes = [
    { id: 'a', courseId: 'c1', title: 'A', summary: '', difficulty: 1 as const, prerequisiteIds: ['b', 'missing'], keyTerms: [], remediationTip: '' },
    { id: 'b', courseId: 'c1', title: 'B', summary: '', difficulty: 2 as const, prerequisiteIds: ['a'], keyTerms: [], remediationTip: '' },
  ];
  const res = sanitizeAndValidateDag(nodes);
  assert.equal(res.topologicalOrder.length, 2);
  assert.ok(res.warnings.some((w) => w.includes('missing')));
  assert.ok(res.warnings.some((w) => w.toLowerCase().includes('cycle')));
});

test('identifies true root gap instead of downstream symptoms and sorts by impact', () => {
  // a -> b -> c; d -> e; both a and b are gaps (<0.45), d is mastered (>=0.78), e is gap
  // Root gaps should be: a (blocks b,c -> impact 2) before e (blocks 0 -> impact 0)
  const nodes = [
    { id: 'a', courseId: 'c1', title: 'Limits', summary: '', difficulty: 1 as const, prerequisiteIds: [], keyTerms: [], remediationTip: '' },
    { id: 'b', courseId: 'c1', title: 'Derivatives', summary: '', difficulty: 2 as const, prerequisiteIds: ['a'], keyTerms: [], remediationTip: '' },
    { id: 'c', courseId: 'c1', title: 'Chain Rule', summary: '', difficulty: 3 as const, prerequisiteIds: ['b'], keyTerms: [], remediationTip: '' },
    { id: 'd', courseId: 'c1', title: 'Vectors', summary: '', difficulty: 1 as const, prerequisiteIds: [], keyTerms: [], remediationTip: '' },
    { id: 'e', courseId: 'c1', title: 'Dot Product', summary: '', difficulty: 2 as const, prerequisiteIds: ['d'], keyTerms: [], remediationTip: '' },
  ];
  const mastery = { a: 0.25, b: 0.30, c: 0.20, d: 0.85, e: 0.35 };
  const gaps = findRootGaps(nodes, mastery);
  assert.deepEqual(gaps.map((g) => g.conceptId), ['a', 'e']);
  assert.deepEqual(gaps[0].downstreamBlockedIds.sort(), ['b', 'c']);
  assert.equal(gaps[0].impactScore, 2);
  assert.deepEqual(getDownstreamCascade(nodes, 'a').sort(), ['b', 'c']);
  assert.deepEqual(computeTopologicalLayers(nodes), { a: 0, d: 0, b: 1, e: 1, c: 2 });
});
```

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npm test`
  - Expected: FAIL with module not found for `../src/lib/engine/dag`.

- [ ] **Step 3: Implement `src/lib/engine/dag.ts`**
  - Use Kahn's algorithm for cycle detection; if nodes remain unvisited, deterministically remove the prerequisite edge from the highest-difficulty (then lexicographically last) cyclic node back into the cycle and re-run until acyclic, recording each stripped dangling ID and broken cycle edge in `warnings`.
  - Compute `computeTopologicalLayers` as `0` for roots and `1 + max(layer(prereq))` in topological order.
  - Implement `classifyMastery(pMastery, attempts = 1)`: returns `'untested'` if `attempts === 0`, `'mastered'` if `>= 0.78`, `'developing'` if `>= 0.45`, else `'gap'`.
  - Implement `findRootGaps`: only diagnosed nodes (`attempts > 0` when `attemptsByConcept` is supplied) in `'gap'` (`< 0.45`) with zero direct prerequisites in `'gap'` are flagged as Root Gaps (untested nodes never trigger false Root Gaps); `downstreamBlockedIds` includes all descendants whose mastery `< 0.78`; sort by `impactScore` descending, then lowest `pMastery`.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npm test`
  - Expected: PASS (all `dag.test.ts` cases green).

- [ ] **Step 5: Commit**
  - Run: `git add src/lib/engine/dag.ts tests/dag.test.ts; git commit -m "feat(engine): add Concept DAG validator, layering and root-gap finder"`

---

### Task 3: Pure BKT Engine & Adaptive Question Selector (`src/lib/engine/bkt.ts`)

**Files:**
- Create: `src/lib/engine/bkt.ts`
- Test: `tests/bkt.test.ts`

**Interfaces:**
- Consumes: `ConceptNode`, `DiagnosticQuestion` from `src/lib/types.ts`; `getDownstreamCascade` from `src/lib/engine/dag.ts`
- Produces (`src/lib/engine/bkt.ts`):
  - `BktParams { pInit: number; pTransit: number; pSlip: number; pGuess: number }`
  - `DEFAULT_BKT_BY_DIFFICULTY: Record<1 | 2 | 3, BktParams>`
  - `AdaptiveSelection { question: DiagnosticQuestion; concept: ConceptNode; reason: string; uncertainty: number; downstreamCount: number }`
  - `updateBktMastery(currentMastery: number, correct: boolean, params?: Partial<BktParams>): number`
  - `propagatePrerequisiteEffects(nodes: ConceptNode[], masteryByConcept: Record<string, number>, updatedConceptId: string, correct: boolean): Record<string, number>`
  - `selectNextQuestion(nodes: ConceptNode[], questions: DiagnosticQuestion[], masteryByConcept: Record<string, number>, answeredQuestionIds: string[], maxQuestions?: number): AdaptiveSelection | null`

- [ ] **Step 1: Write failing tests in `tests/bkt.test.ts`**

```ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  updateBktMastery,
  propagatePrerequisiteEffects,
  selectNextQuestion,
} from '../src/lib/engine/bkt';

test('updates posterior monotonically and clamps within [0.02, 0.98] without NaN', () => {
  const afterCorrect = updateBktMastery(0.35, true);
  const afterWrong = updateBktMastery(0.35, false);
  assert.ok(afterCorrect > 0.35 && afterCorrect <= 0.98);
  assert.ok(afterWrong < 0.35 && afterWrong >= 0.02);

  let p = 0.02;
  for (let i = 0; i < 20; i++) p = updateBktMastery(p, false);
  assert.ok(Number.isFinite(p) && p >= 0.02);

  let q = 0.98;
  for (let i = 0; i < 20; i++) q = updateBktMastery(q, true);
  assert.ok(Number.isFinite(q) && q <= 0.98);
});

test('adaptive selector prioritizes uncertain high-impact prerequisites and stops when budget reached', () => {
  const nodes = [
    { id: 'root', courseId: 'c1', title: 'Limits', summary: '', difficulty: 1 as const, prerequisiteIds: [], keyTerms: [], remediationTip: '' },
    { id: 'mid', courseId: 'c1', title: 'Derivatives', summary: '', difficulty: 2 as const, prerequisiteIds: ['root'], keyTerms: [], remediationTip: '' },
    { id: 'leaf', courseId: 'c1', title: 'Optimization', summary: '', difficulty: 3 as const, prerequisiteIds: ['mid'], keyTerms: [], remediationTip: '' },
  ];
  const questions = [
    { id: 'q1', conceptId: 'root', role: 'diagnostic' as const, prompt: 'P1', options: ['A', 'B'], correctIndex: 0, explanation: '' },
    { id: 'q2', conceptId: 'leaf', role: 'diagnostic' as const, prompt: 'P2', options: ['A', 'B'], correctIndex: 0, explanation: '' },
  ];
  const mastery = { root: 0.50, mid: 0.50, leaf: 0.50 };
  const pick = selectNextQuestion(nodes, questions, mastery, [], 8);
  assert.equal(pick?.concept.id, 'root');
  assert.equal(selectNextQuestion(nodes, questions, mastery, ['q1', 'q2'], 8), null);
  assert.equal(selectNextQuestion(nodes, questions, mastery, ['q1'], 1), null);
});

test('soft propagation nudges downstream untested priors without faking mastery', () => {
  const nodes = [
    { id: 'a', courseId: 'c1', title: 'A', summary: '', difficulty: 1 as const, prerequisiteIds: [], keyTerms: [], remediationTip: '' },
    { id: 'b', courseId: 'c1', title: 'B', summary: '', difficulty: 2 as const, prerequisiteIds: ['a'], keyTerms: [], remediationTip: '' },
  ];
  const lowered = propagatePrerequisiteEffects(nodes, { a: 0.20, b: 0.50 }, 'a', false);
  assert.ok(lowered.b < 0.50 && lowered.b >= 0.02);
  const lifted = propagatePrerequisiteEffects(nodes, { a: 0.90, b: 0.35 }, 'a', true);
  assert.ok(lifted.b > 0.35 && lifted.b < 0.78);
});
```

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npm test`
  - Expected: FAIL with module not found for `../src/lib/engine/bkt`.

- [ ] **Step 3: Implement `src/lib/engine/bkt.ts`**
  - `DEFAULT_BKT_BY_DIFFICULTY` uses neutral prior `pInit = 0.50` so untested nodes sit at max diagnostic uncertainty until assessed.
  - Implement exact Bayes posterior formula from Spec Section 5.2 with denominator guard (`Math.max(denom, 1e-9)`) and clamping `[0.02, 0.98]`. For Feynman free-text passes, call `updateBktMastery(current, true, { pGuess: 0.05 })` to reflect low guess probability.
  - Implement `propagatePrerequisiteEffects`: on incorrect answer, multiply direct downstream untested nodes' mastery by `0.88`; on correct answer (if updated node `>= 0.78`), nudge direct children `+0.06` capped at `0.65` (never fakes mastery).
  - Implement `selectNextQuestion`: filter unanswered questions with `role === 'diagnostic'`, skip if `answeredQuestionIds.length >= maxQuestions` (default `8`) or every remaining node is already high-confidence (`< 0.28` or `> 0.82`); score candidate nodes by `4 * p * (1 - p) * (1 + 0.35 * downstreamCount)` and generate a concise human-readable `reason` string.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npm test`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - Run: `git add src/lib/engine/bkt.ts tests/bkt.test.ts; git commit -m "feat(engine): add BKT mastery updater and adaptive question selector"`

---

### Task 4: Complementary Peer Matcher & Resource Ranker (`src/lib/engine/matcher.ts`)

**Files:**
- Create: `src/lib/engine/matcher.ts`
- Test: `tests/matcher.test.ts`

**Interfaces:**
- Consumes: `ConceptNode`, `StudentProfile`, `CampusResource` from `src/lib/types.ts`
- Produces (`src/lib/engine/matcher.ts`):
  - `PeerMatch { partner: StudentProfile; mutualScore: number; teachBtoAScore: number; teachAtoBScore: number; theyTeachYou: ConceptNode[]; youTeachThem: ConceptNode[]; sharedAvailability: string[]; suggestedSafeSpot: string; sameCampus: boolean }`
  - `RankedResource { resource: CampusResource; ownerName: string; relevanceScore: number; matchedConcepts: ConceptNode[] }`
  - `rankPeerMatches(currentStudent: StudentProfile, peers: StudentProfile[], concepts: ConceptNode[], masteryByStudent: Record<string, Record<string, number>>): PeerMatch[]`
  - `rankResourcesForStudent(studentId: string, resources: CampusResource[], ownersById: Record<string, StudentProfile>, concepts: ConceptNode[], studentMastery: Record<string, number>, rootGapIds: string[]): RankedResource[]`

- [ ] **Step 1: Write failing tests in `tests/matcher.test.ts`**

```ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { rankPeerMatches, rankResourcesForStudent } from '../src/lib/engine/matcher';

test('harmonic mutual swap ranks reciprocal peer above one-sided expert and excludes self', () => {
  const concepts = [
    { id: 'c1', courseId: 'calc', title: 'Chain Rule', summary: '', difficulty: 2 as const, prerequisiteIds: [], keyTerms: [], remediationTip: '' },
    { id: 'c2', courseId: 'calc', title: 'Integration by Parts', summary: '', difficulty: 3 as const, prerequisiteIds: [], keyTerms: [], remediationTip: '' },
  ];
  const me = { id: 'u1', name: 'Alex', schoolCampus: 'North High', bio: '', availability: ['Tue 16:00'], safeSpot: 'Library 2F', helperReputation: 2, isDemo: true };
  const mutual = { id: 'u2', name: 'Maya', schoolCampus: 'North High', bio: '', availability: ['Tue 16:00'], safeSpot: 'Library 2F', helperReputation: 4, isDemo: true };
  const oneSided = { id: 'u3', name: 'Devon', schoolCampus: 'North High', bio: '', availability: ['Tue 16:00'], safeSpot: 'Lab B', helperReputation: 5, isDemo: true };

  const mastery = {
    u1: { c1: 0.92, c2: 0.25 },
    u2: { c1: 0.30, c2: 0.91 },
    u3: { c1: 0.95, c2: 0.95 },
  };

  const matches = rankPeerMatches(me, [me, mutual, oneSided], concepts, mastery);
  assert.equal(matches.length, 2);
  assert.equal(matches[0].partner.id, 'u2');
  assert.ok(matches[0].mutualScore > matches[1].mutualScore);
  assert.deepEqual(matches[0].theyTeachYou.map((c) => c.id), ['c2']);
  assert.deepEqual(matches[0].youTeachThem.map((c) => c.id), ['c1']);
});

test('handles student with zero gaps cleanly without NaN and prioritizes root-gap resources', () => {
  const concepts = [
    { id: 'c1', courseId: 'calc', title: 'Limits', summary: '', difficulty: 1 as const, prerequisiteIds: [], keyTerms: [], remediationTip: '' },
    { id: 'c2', courseId: 'calc', title: 'Integrals', summary: '', difficulty: 3 as const, prerequisiteIds: [], keyTerms: [], remediationTip: '' },
  ];
  const me = { id: 'u1', name: 'Alex', schoolCampus: 'North High', bio: '', availability: [], safeSpot: 'Library', helperReputation: 0, isDemo: true };
  const peer = { id: 'u2', name: 'Maya', schoolCampus: 'North High', bio: '', availability: [], safeSpot: 'Library', helperReputation: 1, isDemo: true };
  const matches = rankPeerMatches(me, [peer], concepts, { u1: { c1: 0.95, c2: 0.95 }, u2: { c1: 0.95, c2: 0.95 } });
  assert.equal(Number.isFinite(matches[0].mutualScore), true);

  const resources = [
    { id: 'r1', ownerId: 'u2', courseId: 'calc', conceptIds: ['c2'], title: 'Integrals Notes', resourceType: 'notes' as const, conditionNote: '', pickupSpot: 'Library', status: 'available' as const, borrowerId: null, createdAt: '' },
    { id: 'r2', ownerId: 'u2', courseId: 'calc', conceptIds: ['c1'], title: 'Limits Guide', resourceType: 'textbook' as const, conditionNote: '', pickupSpot: 'Library', status: 'available' as const, borrowerId: null, createdAt: '' },
  ];
  const ranked = rankResourcesForStudent('u1', resources, { u2: peer }, concepts, { c1: 0.25, c2: 0.85 }, ['c1']);
  assert.equal(ranked[0].resource.id, 'r2');
});
```

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npm test`
  - Expected: FAIL with module not found for `../src/lib/engine/matcher`.

- [ ] **Step 3: Implement `src/lib/engine/matcher.ts`**
  - Implement exact asymmetric mutual formula from Spec Section 5.2 (`teachBtoA`, `teachAtoB`, harmonic mean with `eps = 1e-6`, normalized via `1 - Math.exp(-k * raw)` into `0..90` + up to `+10` for shared availability & same campus, rounded integer `0..100`).
  - Populate `theyTeachYou` (nodes where `mA < 0.60 && mB >= 0.72`) and `youTeachThem` (nodes where `mB < 0.60 && mA >= 0.72`).
  - Implement `rankResourcesForStudent`: give `+50` per matched Root Gap node, `+20` per Developing node, `+10` if `status === 'available'`, sort descending.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npm test`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - Run: `git add src/lib/engine/matcher.ts tests/matcher.test.ts; git commit -m "feat(engine): add complementary peer matcher and resource ranker"`

---

### Task 5: Dual-Mode Notes Extractor & Feynman Grader (`src/lib/engine/extractor.ts`)

**Files:**
- Create: `src/lib/engine/extractor.ts`
- Test: `tests/extractor.test.ts`

**Interfaces:**
- Consumes: `ConceptNode`, `DiagnosticQuestion`, `EngineMode` from `src/lib/types.ts`; `sanitizeAndValidateDag` from `src/lib/engine/dag.ts`
- Produces (`src/lib/engine/extractor.ts`):
  - `ExtractedCoursePayload { title: string; category: string; description: string; concepts: ConceptNode[]; questions: DiagnosticQuestion[]; modeUsed: EngineMode; warnings: string[] }`
  - `FeynmanEvaluation { score: number; passed: boolean; matchedTerms: string[]; missingTerms: string[]; feedback: string; modeUsed: EngineMode }`
  - `getConfiguredEngineMode(): EngineMode`
  - `extractCourseFromNotes(rawText: string, courseTitle?: string, options?: { fetchImpl?: typeof fetch }): Promise<ExtractedCoursePayload>`
  - `gradeFeynmanExplanation(concept: ConceptNode, explanation: string, options?: { fetchImpl?: typeof fetch }): Promise<FeynmanEvaluation>`

- [ ] **Step 1: Write failing tests in `tests/extractor.test.ts`**

```ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { extractCourseFromNotes, gradeFeynmanExplanation } from '../src/lib/engine/extractor';

test('deterministic fallback parses Markdown headings into acyclic DAG with questions', async () => {
  const md = `# Intro to Physics
## Kinematics
Velocity is the rate of change of displacement over time. Acceleration changes velocity.
## Newton Laws
Force equals mass times acceleration (F = ma). Depends on velocity and acceleration.
## Work and Energy
Work is force applied over distance. Kinetic energy depends on mass and velocity.`;
  const res = await extractCourseFromNotes(md, 'Physics Basics');
  assert.equal(res.modeUsed, 'local');
  assert.ok(res.concepts.length >= 3);
  assert.ok(res.questions.length >= res.concepts.length);
  assert.equal(res.concepts[0].prerequisiteIds.length, 0);
});

test('falls back cleanly to local mode when LLM endpoint returns malformed JSON or HTTP 500', async () => {
  const prevKey = process.env.LLM_API_KEY;
  process.env.LLM_API_KEY = 'test-key';
  try {
    const brokenFetch = (async () => new Response('invalid json', { status: 500 })) as unknown as typeof fetch;
    const res = await extractCourseFromNotes('## Recursion\nA function calling itself with a base case.\n## Dynamic Programming\nMemoizing overlapping subproblems from recursion.', 'CS Notes', { fetchImpl: brokenFetch });
    assert.equal(res.modeUsed, 'local');
    assert.ok(res.warnings.some((w) => w.toLowerCase().includes('fallback')));
    assert.ok(res.concepts.length >= 2);
  } finally {
    if (prevKey === undefined) delete process.env.LLM_API_KEY;
    else process.env.LLM_API_KEY = prevKey;
  }
});

test('rejects empty notes and grades Feynman explanation transparently', async () => {
  await assert.rejects(() => extractCourseFromNotes('   '), /empty|short/i);
  const concept = {
    id: 'c1', courseId: 'k', title: 'Chain Rule', summary: 'Differentiates composite functions.',
    difficulty: 2 as const, prerequisiteIds: [], keyTerms: ['composite', 'outer', 'inner', 'derivative'], remediationTip: ''
  };
  const good = await gradeFeynmanExplanation(concept, 'To differentiate a composite function, you take the derivative of the outer function and multiply because of the inner function derivative.');
  const weak = await gradeFeynmanExplanation(concept, 'idk magic formula');
  assert.equal(good.passed, true);
  assert.equal(weak.passed, false);
  assert.ok(weak.missingTerms.length > 0);
});
```

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npm test`
  - Expected: FAIL with module not found for `../src/lib/engine/extractor`.

- [ ] **Step 3: Implement `src/lib/engine/extractor.ts`**
  - Validate input text (`trimmed.length < 30` throws a clear validation error).
  - Implement deterministic parser: splits by Markdown headings (`#`, `##`, `###`) or numbered sections/paragraphs, extracts key terms, links earlier sections as prerequisites when referenced or sequentially (max 2 prerequisites per node), builds 2 concept-check multiple-choice questions per node, and runs `sanitizeAndValidateDag`.
  - Implement optional OpenAI-compatible LLM JSON call (`POST ${LLM_BASE_URL}/chat/completions` with `response_format: { type: 'json_object' }` and Zod validation); any non-OK status, timeout (`12s`), or Zod failure logs a warning and falls back seamlessly to the deterministic parser.
  - Implement `gradeFeynmanExplanation` similarly (LLM JSON rubric with deterministic term-coverage + causal-connector fallback, `passed = score >= 65`).

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npm test`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - Run: `git add src/lib/engine/extractor.ts tests/extractor.test.ts; git commit -m "feat(engine): add dual-mode notes extractor and Feynman grader"`

---

### Task 6: Seed Curricula, Dual Storage Layer (`node:sqlite` + Memory) & REST API Routes

**Files:**
- Create: `src/lib/seed.ts`
- Create: `src/lib/storage/types.ts`, `src/lib/storage/sqlite.ts`, `src/lib/storage/memory.ts`, `src/lib/storage/index.ts`
- Create API routes:
  - `src/app/api/bootstrap/route.ts`
  - `src/app/api/courses/import/route.ts`
  - `src/app/api/courses/[courseId]/graph/route.ts`
  - `src/app/api/diagnostic/next/route.ts`
  - `src/app/api/diagnostic/answer/route.ts`
  - `src/app/api/diagnostic/feynman/route.ts`
  - `src/app/api/matches/route.ts`
  - `src/app/api/swaps/route.ts`
  - `src/app/api/swaps/[swapId]/verify/route.ts`
  - `src/app/api/resources/route.ts`
  - `src/app/api/resources/[resourceId]/action/route.ts`
- Test: `tests/storage.test.ts`

**Interfaces:**
- Consumes: `types.ts`, `dag.ts`, `bkt.ts`, `matcher.ts`, `extractor.ts`
- Produces:
  - `StorageAdapter` with typed methods: `listCourses`, `getCourseBundle`, `createCourseWithConcepts`, `listStudents`, `getMasteryMapForCourse`, `getStudentMastery`, `upsertMastery`, `listSwaps`, `createSwap`, `verifySwap`, `listResources`, `createResource`, `transitionResource`.
  - Clean HTTP error codes: `400` validation error, `404` missing entity, `409` duplicate borrow / self-borrow / already-verified swap.

- [ ] **Step 1: Write `src/lib/seed.ts`**
  - Author 3 real, factually verified curricula (10 concepts + 3 questions each: 2 `'diagnostic'` + 1 `'verification'` = 90 short verified questions total, ensuring Swap Verification never repeats already-answered diagnostic MCQs):
    1. **AP Calculus AB** (`Limits` → `Continuity` → `Derivative Definition` → `Power & Product Rules` → `Chain Rule` → `Implicit Differentiation` → `Related Rates` → `Antiderivatives` → `U-Substitution` → `Integration by Parts`)
    2. **Data Structures & Algorithms** (`Big-O Complexity` → `Arrays & Hash Maps` → `Recursion` → `Stacks & Queues` → `Trees & BST` → `Graph Representation` → `BFS & DFS` → `Shortest Paths (Dijkstra)` → `Memoization` → `Dynamic Programming`)
    3. **AP Chemistry** (`Atomic Structure` → `Chemical Bonding` → `Molar Mass & Moles` → `Balancing Equations` → `Stoichiometry` → `Limiting Reactants` → `Gas Laws` → `Thermochemistry` → `Chemical Equilibrium` → `Acids, Bases & pH`)
  - Author 6 realistic demo campus students (*Alex Chen — You*, *Maya Patel*, *Devon Brooks*, *Sofia Morales*, *Liam O'Connor*, *Hana Kim*) with intentionally complementary mastery vectors across all 3 courses + 8 campus resources clearly flagged `isDemo: true`. Pre-seed *Alex* on *AP Calculus AB* with 6 diagnosed nodes showing a live Root-Gap cascade (`Chain Rule` blocking `Implicit Differentiation` and `Related Rates`) so Tab 1 is immediately rich on first load, and expose `POST /api/diagnostic/reset` so judges can wipe and run a fresh diagnostic anytime.
  - Swap verification (`POST /api/swaps/[swapId]/verify`): accepts `{ studentId, passed }`, marks `requesterVerified` or `partnerVerified` for the active student's side (rejecting duplicate verification on that side with HTTP `409`), updates that student's learned concept to `>= 0.82`, increments the teaching partner's `helperReputation`, and sets `status = 'verified'` once completed. Auto-generates a 3-item `agendaChecklist` on swap creation (no free-form chat).

- [ ] **Step 2: Write failing tests in `tests/storage.test.ts`**

```ts
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { SqliteStorage } from '../src/lib/storage/sqlite';
import { MemoryStorage } from '../src/lib/storage/memory';

for (const kind of ['memory', 'sqlite'] as const) {
  test(`${kind} storage seeds 3 courses, persists mastery, and guards duplicate borrow/verify`, () => {
    const dbFile = path.join(os.tmpdir(), `rootgraph-test-${Date.now()}-${Math.random()}.db`);
    const store = kind === 'sqlite' ? new SqliteStorage(dbFile) : new MemoryStorage();
    try {
      const courses = store.listCourses();
      assert.equal(courses.length, 3);
      const students = store.listStudents();
      assert.ok(students.length >= 6);

      const resources = store.listResources(courses[0].id);
      const target = resources.find((r) => r.ownerId !== students[0].id && r.status === 'available')!;
      const borrowed = store.transitionResource(target.id, students[0].id, 'borrow');
      assert.equal(borrowed.status, 'requested');
      assert.throws(() => store.transitionResource(target.id, students[1].id, 'borrow'), /already requested|unavailable/i);

      const swap = store.createSwap({
        requesterId: students[0].id,
        partnerId: students[1].id,
        courseId: courses[0].id,
        requesterLearnsConceptId: store.getCourseBundle(courses[0].id)!.concepts[4].id,
        partnerLearnsConceptId: store.getCourseBundle(courses[0].id)!.concepts[0].id,
        scheduledSlot: 'Tue 16:00',
        meetingSpot: 'Main Library 2F',
      });
      const verified = store.verifySwap(swap.id, true);
      assert.equal(verified.status, 'verified');
      assert.throws(() => store.verifySwap(swap.id, true), /already verified/i);
    } finally {
      store.close?.();
      if (kind === 'sqlite' && fs.existsSync(dbFile)) fs.unlinkSync(dbFile);
    }
  });
}
```

- [ ] **Step 3: Run test to verify it fails**
  - Run: `npm test`
  - Expected: FAIL with module not found.

- [ ] **Step 4: Implement `src/lib/storage/*` and all 11 Next.js API route handlers**
  - `SqliteStorage` uses `import { DatabaseSync } from 'node:sqlite'`, initializes schema idempotently, and auto-seeds when `courses` table is empty.
  - `storage/index.ts` picks `MemoryStorage` if `ROOTGRAPH_STORAGE === 'memory'` or `VERCEL === '1'`, otherwise `SqliteStorage(path.join(process.cwd(), 'data', 'rootgraph.db'))` with safe fallback to `MemoryStorage` if disk is read-only.
  - Validate every POST body with Zod; map conflict errors (`ResourceConflictError`) to HTTP `409`, validation errors to `400`, missing IDs to `404`.

- [ ] **Step 5: Run tests and typecheck to verify pass**
  - Run: `npm test; npm run typecheck`
  - Expected: PASS (all 5 test suites green, 0 TS errors).

- [ ] **Step 6: Commit**
  - Run: `git add src/lib/seed.ts src/lib/storage src/app/api tests/storage.test.ts; git commit -m "feat(backend): add seeded curricula, node:sqlite storage and REST API routes"`

---

### Task 7: Interactive UI (4-Tab Workspace, React Flow DAG, Diagnostic Studio, Campus Loop, Importer) + README & Verification

**Files:**
- Create: `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`
- Create: `src/app/components/TopNav.tsx`, `ConceptNodeCard.tsx`, `KnowledgeGraphView.tsx`, `NodeDetailDrawer.tsx`, `DiagnosticStudio.tsx`, `CampusLoopView.tsx`, `ImportCourseView.tsx`, `DemoGuideModal.tsx`
- Create: `README.md`

**Interfaces:**
- Consumes: All REST routes under `/api/*` and shared types in `src/lib/types.ts`
- Produces: Complete production-built web app ready for live demo & Devpost submission.

- [ ] **Step 1: Build styling, `TopNav.tsx` (course selector, demo student profile switcher, `Local Engine`/`LLM Enhanced` badge, 4 tab buttons, Demo Guide trigger) and `DemoGuideModal.tsx`**

- [ ] **Step 2: Build `KnowledgeGraphView.tsx` + `ConceptNodeCard.tsx` + `NodeDetailDrawer.tsx`**
  - Render `@xyflow/react` DAG positioned cleanly via `computeTopologicalLayers` (left-to-right columns, crisp spacing, smooth edges, animated red edges for failure cascades from Root Gaps).
  - Semantic badges: Emerald (`Mastered >=78%`), Amber (`Developing 45–77%`), Rose (`Gap <45%`), pulsing crimson ring + `ROOT GAP` tag on root gaps.
  - Right sidebar showing top Root Gaps ranked by Downstream Unlock Impact + 1-click **"Start Adaptive Diagnostic"** and **"Find Study Swap"** CTAs.
  - Clicking any node opens `NodeDetailDrawer` with exact `P(L)` bar, remediation tip, prerequisite links, and interactive **Feynman "Explain in Your Own Words"** box that calls `/api/diagnostic/feynman` and updates the graph on pass.

- [ ] **Step 3: Build `DiagnosticStudio.tsx`**
  - Adaptive runner calling `/api/diagnostic/next` and `/api/diagnostic/answer`.
  - Displays *why* the BKT engine picked this node, live before/after `P(L)` probability shift bar, immediate explanation, and automatic transition back to the updated Root-Gap Graph when complete.

- [ ] **Step 4: Build `CampusLoopView.tsx`**
  - Top section: Ranked **Mutual Study-Buddy Cards** (`92% Mutual Match`) showing `They teach you` ⇄ `You teach them`, shared time slot, safe campus spot, demo-cohort label, and 1-click **Propose 15-Min Swap**.
  - Active Swaps list with **"Complete & Verify Mastery"** 2-question verification modal calling `/api/swaps/[swapId]/verify` — passing visibly flips the target concept node to Mastered (`>=80%`) and increments partner's verified helper reputation.
  - Bottom section: **Campus Resource Shelf** auto-ranked for current Root Gaps, with **Borrow / Return** actions and an **"Offer a Resource"** form.

- [ ] **Step 5: Build `ImportCourseView.tsx`**
  - Paste notes text or load `.md`/`.txt` file + optional course title → calls `/api/courses/import` → previews extracted Concept DAG & warnings → jumps straight into the new course's Knowledge Graph.

- [ ] **Step 6: Write `README.md`**
  - Clear overview, architecture diagram (Mermaid), BKT + DAG + Harmonic Matcher formulas, local run & Vercel deploy commands, explicit **AI Usage Disclosure** (both app-level optional LLM mode and AI-assisted development workflow as required by Cosmo Hacks rules), and a timed **2.5-minute Devpost demo video script**.

- [ ] **Step 7: Full Build, Unit Tests, Live HTTP Smoke Check & Final Commit**
  - Run: `npm test; npm run typecheck; npm run build`
  - Expected: All tests PASS, exit code 0 on typecheck & production build.
  - Start production server (`npm run start`), probe `/`, `/api/bootstrap`, `/api/courses/ap-calc-ab/graph`, `/api/matches`, `/api/resources`, verify HTTP 200 and valid JSON, then stop server.
  - Commit: `git add src/app README.md; git commit -m "feat(ui): complete RootGraph 4-tab workspace, React Flow DAG and docs"`
