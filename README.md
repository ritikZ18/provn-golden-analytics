# Washington State Spending Tracker

## Problem
This proof of concept is for a non-technical user who wants to understand where public money went without opening a spreadsheet or writing SQL. I chose a city-council / policy-review style workflow: show the spending distribution, let the user drill into agencies and categories, and generate a short AI-written story angle when they want a narrative summary.

The main product choice was to make the dashboard answer a plain-English question: "Where is the money going?" rather than expose raw transactions first. That is a better fit for someone who has never used a query tool.

## What I Built
The app is a small Vite + React + TypeScript frontend that loads the Washington State spending dataset from the `public/` folder and renders:

- agency, category, month, vendor, and treemap views
- drill-down interaction from agency to category
- a deterministic analytics layer in `MlAnalytics.ts`
- an AI story-angle button that calls the Anthropic API
- an AI audit log so every model or intelligent-component input/output is recorded

`MlAnalytics.ts` is doing real work here. It powers the non-LLM analytics: trend detection, anomaly detection, forecast generation, concentration scoring, and half-year comparison. The AI logging requirement is handled separately in `aiAudit.ts`, and both the dashboard request path and the analytics engine write to that log.

## AI Logging
All AI-related inputs and outputs are logged through `aiAudit.ts`. The logger keeps an in-memory audit trail and can optionally forward each event to an API endpoint if `VITE_AI_AUDIT_URL` is set.

Logged events include:

- the request payload sent to Anthropic
- the model output returned by Anthropic
- the inputs and outputs of `generateInsights`

That satisfies the governance requirement for tracing what went into the intelligent component, even in a proof of concept.

## Trade-Offs
I made a few deliberate trade-offs:

- I used a frontend-only app with a local dataset instead of wiring a backend or database, because the challenge is about product direction and a working demo.
- I kept the analytics deterministic in `MlAnalytics.ts` instead of pretending everything needs an LLM. That keeps the dashboard explainable and cheap to run.
- I used an in-memory audit log with optional API forwarding rather than building persistent storage, because the POC only needs to show where logging happens.

## What I Deferred
In production, I would change several things:

- move the dataset ingestion behind a backend service
- replace in-memory audit logging with durable storage and retention controls
- add auth and user-specific access control
- remove direct client-side Anthropic calls and proxy them through a secure API
- add tests for the analytics engine and the AI audit flow

## Run It
```bash
npm install
npm run dev
```

If you want to forward audit logs to an API, set:

```bash
VITE_AI_AUDIT_URL=https://your-endpoint.example.com/audit
```

## AI Usage Log
1. I asked for a clean way to load the workbook and show it in the dashboard. The AI suggested several approaches. I kept the runtime-loaded dataset idea and rejected a server-heavy design because it was too much for the time box.
2. I asked whether the existing analytics module should be used. The AI output initially leaned toward a more generic AI layer. I redirected that into a deterministic analytics engine in `MlAnalytics.ts` because the user-facing value here is explainable trends, not a black-box model.
3. I asked for a logging feature that would satisfy the governance requirement. The AI suggested a basic in-memory logger, and I kept that shape but added API forwarding so audit entries can be sent to a real endpoint when needed.
