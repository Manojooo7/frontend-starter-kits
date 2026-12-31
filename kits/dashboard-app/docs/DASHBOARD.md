# Dashboard, tables and multi-step form

"Requests" (someone asks to buy something) is only an example. Rename it to your own subject and change the
fields; the parts under `src/shared/` stay as they are.

| Part                                                   | Where                                                                               |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Dashboard: tiles, period, charts                       | `src/features/dashboard/`                                                           |
| Table, form, read-only page                            | `src/features/requests/`                                                            |
| Bar chart with a table view                            | `src/shared/components/charts/BarChartCard.tsx`                                     |
| Table with search, filters, sorting, paging            | `src/shared/components/data-table/`                                                 |
| Step bar, "leave without saving?" dialog and its guard | `src/shared/components/Stepper.tsx`, `LeaveDialog.tsx`, `../hooks/useLeaveGuard.ts` |

## Change the steps

`src/features/requests/steps.ts` lists the steps in order. A step is an address name, a title, a schema and a
component with its fields. To add one:

1. Add its fields to `RequestDraft` in `types.ts`, and to `EMPTY_DRAFT` and `toDraft` in `draft.ts`.
2. Write its schema in `schema.ts` and add it to `requestSchema`.
3. Write its component. It gets the form from `useFormContext`; copy `DetailsStep.tsx`.
4. Add the step to `STEPS`.

How it behaves:

- **Next** checks only the step on screen, saves everything typed so far as a draft, and goes on.
- **Save draft** and "Save and leave" save without checking, so the API must accept unfinished drafts.
- The step is in the address (`?step=items`). Reload and the back button work, but nobody can skip past a
  step that isn't finished.
- A question that depends on another answer: see "Describe the category" in `DetailsStep.tsx` and its rule in
  `schema.ts`.

## Change the table

Columns are in `components/columns.tsx`, filters in `RequestsTable.tsx`. A column you filter on needs
`filterFn: 'equalsString'`. The chosen filters are in the URL, so you can link to a filtered list, as the
dashboard does.

The table loads the whole list and searches, sorts and pages in the browser. That is fine for a few thousand
rows. For more, do it in the API.

## Change the dashboard

`BarChartCard` draws one series, as columns for time or rows for names. For other charts, use
[Recharts](https://recharts.org) directly with the colors `var(--chart-1)` to `var(--chart-5)`, in that order.
They are at the end of `src/index.css`.

Currency and number format are in `src/shared/utils/format.ts`.

## What the backend has to offer

All under `/api`. The exact fields are in each feature's `types.ts`, and `mocks.ts` is a working example.

| Call                              | Answer                                                                              |
| --------------------------------- | ----------------------------------------------------------------------------------- |
| `GET /dashboard/summary?months=6` | `DashboardSummary`. Count in the API. Include months with 0                         |
| `GET /requests`                   | `RequestRow[]`                                                                      |
| `GET /requests/:id`               | `RequestRecord`                                                                     |
| `POST /requests`                  | Creates a draft from a `RequestDraft`, which may be incomplete. The `RequestRecord` |
| `PUT /requests/:id`               | Replaces the draft. The `RequestRecord`                                             |
| `POST /requests/:id/submit`       | Checks everything again, then submits. The `RequestRecord`                          |
| `DELETE /requests/:id`            | Deletes a draft                                                                     |

- **The API decides who may see, change or submit a request.** It also sets the number, status, total and
  dates. Never take those from the browser.
- Answer `409` when a request that was already submitted is changed, and `422` when it isn't complete. The
  `message` you send is shown to the user.
- Approving and rejecting are not in this kit.
