import { useEffect, useState } from "react";
import { api } from "./api.js";

function defaultDeadline(daysFromNow = 4) {
  const d = new Date();
  const utc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + daysFromNow));
  return utc.toISOString().slice(0, 10);
}

const EMPTY_FORM = {
  title: "",
  topicsText: "",
  deadline: defaultDeadline(4),
  hoursPerDay: "1.5",
  proficiency: "Beginner",
};

export default function App() {
  const [goals, setGoals] = useState([]);
  const [selectedGoalId, setSelectedGoalId] = useState("");
  const [plans, setPlans] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingGoalId, setEditingGoalId] = useState(null);

  const [preview, setPreview] = useState(null);
  const [editableDraft, setEditableDraft] = useState("");

  const [loading, setLoading] = useState(true);
  const [savingGoal, setSavingGoal] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedGoal = goals.find((g) => g._id === selectedGoalId) || null;
  const isPreviewStale =
    Boolean(preview && selectedGoal && preview.goalId === selectedGoal._id && preview.goalVersion !== selectedGoal.updatedAt);

  async function refreshGoals(keepId) {
    const data = await api.listGoals();
    setGoals(data);
    const targetId = keepId && data.some((g) => g._id === keepId) ? keepId : data[0]?._id || "";
    setSelectedGoalId(targetId);
    return targetId;
  }

  async function refreshPlans(goalId) {
    if (!goalId) {
      setPlans([]);
      return;
    }
    const data = await api.listPlans(goalId);
    setPlans(data);
  }

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const targetId = await refreshGoals();
        await refreshPlans(targetId);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  function selectGoal(goalId) {
    if (goalId === selectedGoalId) return;
    setSelectedGoalId(goalId);
    setPreview(null);
    setEditableDraft("");
    setError("");
    setNotice("");
    refreshPlans(goalId).catch((err) => setError(err.message));
  }

  function startEdit(goal) {
    setEditingGoalId(goal._id);
    setForm({
      title: goal.title,
      topicsText: goal.topics.join(", "),
      deadline: goal.deadline,
      hoursPerDay: String(goal.hoursPerDay),
      proficiency: goal.proficiency,
    });
    setError("");
    setNotice("");
  }

  function cancelEdit() {
    setEditingGoalId(null);
    setForm(EMPTY_FORM);
  }

  async function handleGoalSubmit(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSavingGoal(true);
    try {
      const payload = {
        title: form.title.trim(),
        topics: form.topicsText
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        deadline: form.deadline,
        hoursPerDay: Number(form.hoursPerDay),
        proficiency: form.proficiency,
      };
      if (editingGoalId) {
        const updated = await api.updateGoal(editingGoalId, payload);
        await refreshGoals(updated._id);
        setNotice("Goal updated. Any existing preview for this goal is now stale and must be regenerated.");
        if (preview && preview.goalId === updated._id) {
          setPreview((prev) => prev);
        }
        setEditingGoalId(null);
        setForm(EMPTY_FORM);
      } else {
        const created = await api.createGoal(payload);
        await refreshGoals(created._id);
        setPreview(null);
        setEditableDraft("");
        await refreshPlans(created._id);
        setNotice("Study goal created.");
        setForm(EMPTY_FORM);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingGoal(false);
    }
  }

  async function handleDeleteGoal(goalId) {
    setError("");
    setNotice("");
    try {
      await api.deleteGoal(goalId);
      const nextId = await refreshGoals();
      setPreview(null);
      setEditableDraft("");
      await refreshPlans(nextId);
      setNotice("Goal deleted.");
    } catch (err) {
      setError(err.message);
    }
  }

  async function handlePreview() {
    if (!selectedGoal) return;
    setError("");
    setNotice("");
    setPreviewLoading(true);
    try {
      const data = await api.previewPlan(selectedGoal._id);
      setPreview(data);
      setEditableDraft(data.generatedPlan);
      setNotice("Preview generated. Nothing has been saved to MongoDB yet.");
    } catch (err) {
      setError(err.message);
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handleConfirm() {
    if (!preview || !selectedGoal) return;
    setError("");
    setNotice("");
    setConfirmLoading(true);
    try {
      const saved = await api.confirmPlan({
        goalId: preview.goalId,
        goalVersion: preview.goalVersion,
        previewId: preview.previewId,
        generatedPlan: editableDraft,
      });
      setPreview(null);
      setEditableDraft("");
      setNotice(`Plan saved (ID: ${saved._id}) as an approved editable draft without calling the AI again.`);
      await refreshPlans(selectedGoal._id);
    } catch (err) {
      if (err.status === 409) {
        setError(`${err.message} Click "Generate / Regenerate Preview" for an updated draft.`);
      } else {
        setError(err.message);
      }
    } finally {
      setConfirmLoading(false);
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1>Personalized AI Study Plan Generator</h1>
          <p>Preview AI-generated day-wise schedules before saving them to MongoDB.</p>
        </div>
        <span className="badge">Week 2 · Assignment 01</span>
      </header>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="layout-grid">
        <aside>
          <section className="card">
            <h2>{editingGoalId ? "Edit Study Goal" : "Create Study Goal"}</h2>
            <form className="form-grid" onSubmit={handleGoalSubmit}>
              <label>
                Title
                <input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Master React Fundamentals"
                  required
                />
              </label>
              <label>
                Topics (comma-separated)
                <input
                  value={form.topicsText}
                  onChange={(e) => setForm({ ...form, topicsText: e.target.value })}
                  placeholder="Hooks, Routing, Redux"
                  required
                />
              </label>
              <div className="form-row">
                <label>
                  Deadline (UTC)
                  <input
                    type="date"
                    value={form.deadline}
                    onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                    required
                  />
                </label>
                <label>
                  Hours / Day
                  <input
                    type="number"
                    min="0.25"
                    max="24"
                    step="0.25"
                    value={form.hoursPerDay}
                    onChange={(e) => setForm({ ...form, hoursPerDay: e.target.value })}
                    required
                  />
                </label>
              </div>
              <label>
                Proficiency
                <select
                  value={form.proficiency}
                  onChange={(e) => setForm({ ...form, proficiency: e.target.value })}
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </label>
              <div className="btn-row">
                <button type="submit" className="btn-primary" disabled={savingGoal}>
                  {savingGoal ? "Saving..." : editingGoalId ? "Save Changes" : "Add Goal"}
                </button>
                {editingGoalId && (
                  <button type="button" onClick={cancelEdit}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className="card">
            <h2>Saved Goals ({goals.length})</h2>
            {loading ? (
              <p className="muted">Loading goals...</p>
            ) : goals.length === 0 ? (
              <p className="muted">No goals yet. Create one above or run npm run seed.</p>
            ) : (
              <div className="goal-list">
                {goals.map((goal) => (
                  <div
                    key={goal._id}
                    className={`goal-item ${goal._id === selectedGoalId ? "selected" : ""}`}
                    onClick={() => selectGoal(goal._id)}
                  >
                    <div className="goal-title">{goal.title}</div>
                    <div className="goal-meta">
                      <span>{goal.proficiency}</span>
                      <span>·</span>
                      <span>{goal.hoursPerDay}h/day</span>
                      <span>·</span>
                      <span>Due {goal.deadline}</span>
                    </div>
                    <div className="muted" style={{ marginTop: 4 }}>
                      Topics: {goal.topics.join(", ")}
                    </div>
                    <div className="btn-row">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          startEdit(goal);
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-danger"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteGoal(goal._id);
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>

        <main>
          <section className="card">
            <h2>Plan Preview & Confirmation</h2>
            {!selectedGoal ? (
              <p className="muted">Select a study goal on the left to generate a personalized plan preview.</p>
            ) : (
              <>
                <p className="muted" style={{ marginTop: 0 }}>
                  Selected goal: <strong>{selectedGoal.title}</strong> ({selectedGoal.proficiency},{" "}
                  {selectedGoal.hoursPerDay}h/day, deadline {selectedGoal.deadline}). Preview and regenerate
                  do not create MongoDB documents.
                </p>

                <div className="btn-row" style={{ marginBottom: 14 }}>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={handlePreview}
                    disabled={previewLoading}
                  >
                    {previewLoading
                      ? "Generating Preview..."
                      : preview
                      ? "Regenerate Preview"
                      : "Generate Preview"}
                  </button>
                </div>

                {preview && (
                  <div>
                    {isPreviewStale && (
                      <div className="alert alert-warn">
                        This goal changed after this preview was generated. Confirming will return HTTP 409 —
                        please regenerate a fresh preview.
                      </div>
                    )}
                    <div className="plan-meta">
                      <span>
                        <strong>Days (inclusive UTC):</strong> {preview.days}
                      </span>
                      <span>
                        <strong>Total budget:</strong> {preview.availableHours} hours
                      </span>
                      <span>
                        <strong>Version:</strong> {preview.goalVersion}
                      </span>
                    </div>
                    <label>
                      Editable draft (student-approved text saved on confirm)
                      <textarea
                        rows={12}
                        value={editableDraft}
                        onChange={(e) => setEditableDraft(e.target.value)}
                      />
                    </label>
                    <div className="btn-row">
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={handleConfirm}
                        disabled={confirmLoading || !editableDraft.trim()}
                      >
                        {confirmLoading ? "Saving Plan..." : "Confirm & Save Plan"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPreview(null);
                          setEditableDraft("");
                        }}
                      >
                        Discard Preview
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          <section className="card">
            <h2>Saved Study Plans ({plans.length})</h2>
            {plans.length === 0 ? (
              <p className="muted">No saved plans for the selected goal yet.</p>
            ) : (
              plans.map((plan) => (
                <article key={plan._id} className="plan-card">
                  <div className="plan-meta" style={{ marginBottom: 4 }}>
                    <span className="badge">source: {plan.source}</span>
                    <span>{plan.days} days</span>
                    <span>{plan.availableHours} hours</span>
                    <span>Saved {new Date(plan.createdAt).toLocaleString()}</span>
                  </div>
                  <div className="plan-text">{plan.generatedPlan}</div>
                </article>
              ))
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
