
# Washington State Spending Tracker

A proof-of-concept dashboard for the Golden Analytics challenge. It is designed for a non-technical user who wants to understand where public money went without writing SQL or opening a spreadsheet.

## What It Does

- Shows FY2022 Washington State spending by agency, category, month, vendor, and concentration view
- Lets the user drill down by clicking the charts instead of querying data directly
- Runs deterministic analytics in `MlAnalytics.ts` for trend, anomaly, forecast, concentration, and half-year comparisons
- Uses an AI story-angle button to turn the current view into a short journalist-style summary
- Logs every AI input and output for governance and traceability

## AI API Setup

The AI feature uses Anthropic directly from the browser for the POC. The app reads these Vite environment variables:

```bash
VITE_ANTHROPIC_API_KEY=your_anthropic_api_key_here
VITE_ANTHROPIC_MODEL=claude-sonnet-4-20250514
VITE_AI_AUDIT_URL=https://your-endpoint.example.com/audit
```

The same values are listed in [.env.example](.env.example).

How it works:

1. The dashboard builds a summary of the current filtered view.
2. It logs the outbound AI request with `logAiEvent(...)`.
3. It sends the request to `https://api.anthropic.com/v1/messages` with the API key in the `x-api-key` header.
4. It logs the model response or error.
5. The response is shown as three story angles in the UI.

If `VITE_AI_AUDIT_URL` is set, audit entries are also forwarded to that endpoint.

## Why This Direction

The target user is a journalist, policy analyst, or council staff member who needs a fast answer to a simple question: where is the money going? The dashboard surfaces the answer visually first and only shows the AI summary when the user asks for it.

## Setup

```bash
npm install
npm run dev
```

To enable the AI story-angle feature, copy `.env.example` to `.env` and fill in your Anthropic key.

## Trade-Offs

- The app is frontend-only so it is easy to demo quickly.
- The AI logging is in-memory with optional API forwarding instead of a full audit store.
- The analytics are deterministic TypeScript functions so the results stay explainable.

## Production Notes

Before production, this would need a backend proxy for the Anthropic call, persistent audit storage, auth, and a real data ingestion pipeline.

