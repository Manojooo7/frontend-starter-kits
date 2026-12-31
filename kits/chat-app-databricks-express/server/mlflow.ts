// Based on the server in databricks/app-templates, rewritten for this kit. License: ./LICENSE (Databricks use only).
/** Passes a thumbs up or down on to MLflow, next to the trace of that answer. */
import type { User } from './auth.ts';
import type { Rating, Trace } from './store.ts';
import type { Workspace } from './workspace.ts';

/** Returns the id of the rating in MLflow, to change it later. */
export async function sendRating(
  workspace: Workspace,
  user: User,
  { traceId, assessmentId }: Trace,
  rating: Rating,
) {
  const url = `/api/3.0/mlflow/traces/${traceId}/assessments`;
  const assessment = {
    trace_id: traceId,
    assessment_name: 'user_feedback',
    feedback: { value: rating === 'up' },
  };
  if (assessmentId) {
    const body = { assessment, update_mask: 'feedback' };
    await workspace.call(`${url}/${assessmentId}`, { method: 'PATCH', body });
    return assessmentId;
  }
  const source = { source_type: 'HUMAN', source_id: user.email };
  const saved = await workspace.call<{ assessment: { assessment_id: string } }>(url, {
    method: 'POST',
    body: { assessment: { ...assessment, source } },
  });
  return saved.assessment.assessment_id;
}
