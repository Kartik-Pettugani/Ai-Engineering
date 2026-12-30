import { useEffect, useState } from "react";
import { api } from "./api.js";

const DEFAULT_CRITERIA_TEXT = `Functionality: Endpoints implement required CRUD operations with accurate status codes.
Validation: Invalid payloads and malformed IDs are rejected before DB writes.
Error handling: Failures return structured, non-leaky HTTP error responses.
Code organization: Routes, controllers, models, and validation helpers are cleanly separated.`;

export default function App() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [rubrics, setRubrics] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [selectedSubmissionId, setSelectedSubmissionId] = useState("");
  const [reviews, setReviews] = useState([]);
  const [draftEdits, setDraftEdits] = useState({});

  const [rubricForm, setRubricForm] = useState({
    title: "",
    assignmentInstructions: "",
    criteriaText: DEFAULT_CRITERIA_TEXT,
  });
  const [subForm, setSubForm] = useState({
    rubricId: "",
    projectName: "",
    summary: "",
    codeExcerpt: "",
  });

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [approvingId, setApprovingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedSubmission =
    submissions.find((s) => s._id === selectedSubmissionId) || null;
  const rubricById = new Map(rubrics.map((r) => [r._id, r]));

  async function refreshReviews(submissionId) {
    if (!submissionId) {
      setReviews([]);
      return;
    }
    const list = await api.listReviews(submissionId);
    setReviews(list);
    setDraftEdits((prev) => {
      const next = { ...prev };
      for (const rev of list) {
        if (rev.status === "draft" && next[rev._id] === undefined) {
          next[rev._id] = rev.draftFeedback;
        }
      }
      return next;
    });
  }

  async function refreshAll(preferredSubId) {
    const [rubList, subList] = await Promise.all([api.listRubrics(), api.listSubmissions()]);
    setRubrics(rubList);
    setSubmissions(subList);
    if (!subForm.rubricId && rubList[0]?._id) {
      setSubForm((prev) => ({ ...prev, rubricId: rubList[0]._id }));
    }
    const targetSubId =
      preferredSubId && subList.some((s) => s._id === preferredSubId)
        ? preferredSubId
        : subList[0]?._id || "";
    setSelectedSubmissionId(targetSubId);
    await refreshReviews(targetSubId);
  }

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        await refreshAll();
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function handleSelectSubmission(subId) {
    setSelectedSubmissionId(subId);
    setError("");
    setNotice("");
    try {
      await refreshReviews(subId);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateRubric(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      const criteria = rubricForm.criteriaText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const idx = line.indexOf(":");
          if (idx === -1) return { name: line, description: "Evaluate against assignment standards." };
          return {
            name: line.slice(0, idx).trim(),
            description: line.slice(idx + 1).trim(),
          };
        });
      const created = await api.createRubric({
        title: rubricForm.title.trim(),
        assignmentInstructions: rubricForm.assignmentInstructions.trim(),
        criteria,
      });
      setRubricForm({ title: "", assignmentInstructions: "", criteriaText: DEFAULT_CRITERIA_TEXT });
      setSubForm((prev) => ({ ...prev, rubricId: created._id }));
      await refreshAll(selectedSubmissionId);
      setNotice(`Rubric "${created.title}" saved.`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateSubmission(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      const created = await api.createSubmission({
        rubricId: subForm.rubricId,
        projectName: subForm.projectName.trim(),
        summary: subForm.summary.trim(),
        codeExcerpt: subForm.codeExcerpt,
      });
      setSubForm((prev) => ({ ...prev, projectName: "", summary: "", codeExcerpt: "" }));
      await refreshAll(created._id);
      setActiveTab("dashboard");
      setNotice(`Submission "${created.projectName}" created with status pending.`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleGenerateDraft() {
    if (!selectedSubmission) return;
    setError("");
    setNotice("");
    setGenerating(true);
    try {
      const draft = await api.generateDraft(selectedSubmission._id);
      setDraftEdits((prev) => ({ ...prev, [draft._id]: draft.draftFeedback }));
      await refreshReviews(selectedSubmission._id);
      setNotice(
        "AI draft review created (status: draft). Existing approved reviews remain untouched."
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  }

  async function handleApprove(reviewId) {
    setError("");
    setNotice("");
    setApprovingId(reviewId);
    try {
      const finalFeedback = draftEdits[reviewId] ?? "";
      await api.approveReview(reviewId, finalFeedback);
      await refreshAll(selectedSubmissionId);
      setNotice("Feedback approved and saved separately. Submission marked as reviewed.");
    } catch (err) {
      setError(err.message);
    } finally {
      setApprovingId("");
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1>AI Project Submission Review Dashboard</h1>
          <p>
            Generate rubric-grounded draft reviews from synthetic evidence. Instructors edit and
            explicitly approve feedback before release.
          </p>
        </div>
        <span className="badge">Week 2 · Assignment 03</span>
      </header>

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${activeTab === "dashboard" ? "active" : ""}`}
          onClick={() => setActiveTab("dashboard")}
        >
          Review Dashboard ({submissions.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "new-submission" ? "active" : ""}`}
          onClick={() => setActiveTab("new-submission")}
        >
          New Submission
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "rubrics" ? "active" : ""}`}
          onClick={() => setActiveTab("rubrics")}
        >
          Rubrics ({rubrics.length})
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      {activeTab === "rubrics" && (
        <div className="layout-grid">
          <section className="card">
            <h2>Create Rubric</h2>
            <form className="form-grid" onSubmit={handleCreateRubric}>
              <label>
                Title
                <input
                  value={rubricForm.title}
                  onChange={(e) => setRubricForm({ ...rubricForm, title: e.target.value })}
                  placeholder="Express REST API Rubric"
                  required
                />
              </label>
              <label>
                Assignment Instructions
                <textarea
                  rows={3}
                  value={rubricForm.assignmentInstructions}
                  onChange={(e) =>
                    setRubricForm({ ...rubricForm, assignmentInstructions: e.target.value })
                  }
                  placeholder="Summarize endpoints and supply validation/error handling excerpts."
                  required
                />
              </label>
              <label>
                Criteria (one per line: Name: Description)
                <textarea
                  rows={6}
                  value={rubricForm.criteriaText}
                  onChange={(e) => setRubricForm({ ...rubricForm, criteriaText: e.target.value })}
                  required
                />
              </label>
              <div>
                <button type="submit" className="btn-primary">
                  Save Rubric
                </button>
              </div>
            </form>
          </section>

          <section className="card">
            <h2>Saved Rubrics</h2>
            {rubrics.length === 0 ? (
              <p className="muted">No rubrics yet. Create one or run npm run seed.</p>
            ) : (
              rubrics.map((r) => (
                <article key={r._id} className="review-card">
                  <div style={{ fontWeight: 700 }}>{r.title}</div>
                  <p className="muted" style={{ margin: "6px 0" }}>
                    {r.assignmentInstructions}
                  </p>
                  <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: "0.86rem" }}>
                    {r.criteria.map((c, idx) => (
                      <li key={idx}>
                        <strong>{c.name}:</strong> {c.description}
                      </li>
                    ))}
                  </ul>
                </article>
              ))
            )}
          </section>
        </div>
      )}

      {activeTab === "new-submission" && (
        <section className="card" style={{ maxWidth: 720 }}>
          <h2>Enter Synthetic Project Submission</h2>
          <form className="form-grid" onSubmit={handleCreateSubmission}>
            <label>
              Rubric
              <select
                value={subForm.rubricId}
                onChange={(e) => setSubForm({ ...subForm, rubricId: e.target.value })}
                required
              >
                <option value="">Select a rubric...</option>
                {rubrics.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Project Name
              <input
                value={subForm.projectName}
                onChange={(e) => setSubForm({ ...subForm, projectName: e.target.value })}
                placeholder="Bookstore API (Synthetic Sample)"
                required
              />
            </label>
            <label>
              Submission Summary
              <textarea
                rows={4}
                value={subForm.summary}
                onChange={(e) => setSubForm({ ...subForm, summary: e.target.value })}
                placeholder="Describe implemented endpoints, validation, and error handling..."
                required
              />
            </label>
            <label>
              Selected Code Excerpt (optional — leave blank to test insufficient evidence)
              <textarea
                rows={7}
                value={subForm.codeExcerpt}
                onChange={(e) => setSubForm({ ...subForm, codeExcerpt: e.target.value })}
                placeholder="// Optional synthetic code excerpt..."
              />
            </label>
            <div>
              <button type="submit" className="btn-primary" disabled={!subForm.rubricId}>
                Create Submission
              </button>
            </div>
          </form>
        </section>
      )}

      {activeTab === "dashboard" && (
        <div className="layout-grid">
          <aside className="card">
            <h2>Submissions</h2>
            {loading ? (
              <p className="muted">Loading submissions...</p>
            ) : submissions.length === 0 ? (
              <p className="muted">No submissions yet. Add one or run npm run seed.</p>
            ) : (
              submissions.map((sub) => (
                <div
                  key={sub._id}
                  className={`submission-item ${sub._id === selectedSubmissionId ? "selected" : ""}`}
                  onClick={() => handleSelectSubmission(sub._id)}
                >
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>{sub.projectName}</div>
                  <div className="meta-row" style={{ marginBottom: 0 }}>
                    <span className={`badge badge-${sub.status}`}>{sub.status}</span>
                    <span>{rubricById.get(sub.rubricId)?.title || "Rubric"}</span>
                  </div>
                </div>
              ))
            )}
          </aside>

          <main>
            {!selectedSubmission ? (
              <section className="card">
                <p className="muted">Select a submission to inspect evidence and manage reviews.</p>
              </section>
            ) : (
              <>
                <section className="card">
                  <div className="meta-row" style={{ justifyContent: "space-between" }}>
                    <h2 style={{ margin: 0 }}>{selectedSubmission.projectName}</h2>
                    <span className={`badge badge-${selectedSubmission.status}`}>
                      {selectedSubmission.status}
                    </span>
                  </div>
                  <p className="muted" style={{ marginTop: 4 }}>
                    Rubric: <strong>{rubricById.get(selectedSubmission.rubricId)?.title}</strong>
                  </p>
                  <div>
                    <strong>Summary:</strong>
                    <div className="pre-box">{selectedSubmission.summary}</div>
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <strong>Supplied Code Excerpt:</strong>
                    <div className="pre-box">
                      {selectedSubmission.codeExcerpt ||
                        "(No code excerpt provided — AI must flag insufficient evidence.)"}
                    </div>
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={handleGenerateDraft}
                      disabled={generating}
                    >
                      {generating
                        ? "Generating AI Draft..."
                        : reviews.length > 0
                        ? "Generate Additional Draft Review"
                        : "Generate AI Draft Review"}
                    </button>
                  </div>
                </section>

                <section className="card">
                  <h2>Drafts & Approved Reviews ({reviews.length})</h2>
                  {reviews.length === 0 ? (
                    <p className="muted">No reviews generated yet for this submission.</p>
                  ) : (
                    reviews.map((rev) => (
                      <article key={rev._id} className="review-card">
                        <div className="meta-row">
                          <span className={`badge badge-${rev.status}`}>{rev.status}</span>
                          <span>Created {new Date(rev.createdAt).toLocaleString()}</span>
                          {rev.approvedAt && (
                            <span>Approved {new Date(rev.approvedAt).toLocaleString()}</span>
                          )}
                        </div>

                        {rev.status === "draft" ? (
                          <div className="split-box">
                            <div>
                              <div style={{ fontSize: "0.82rem", fontWeight: 700 }}>
                                Original AI Draft (read-only)
                              </div>
                              <div className="pre-box">{rev.draftFeedback}</div>
                            </div>
                            <div>
                              <label>
                                Instructor-Approved Feedback (edit before approving)
                                <textarea
                                  rows={10}
                                  value={draftEdits[rev._id] ?? rev.draftFeedback}
                                  onChange={(e) =>
                                    setDraftEdits((prev) => ({
                                      ...prev,
                                      [rev._id]: e.target.value,
                                    }))
                                  }
                                />
                              </label>
                              <div style={{ marginTop: 8 }}>
                                <button
                                  type="button"
                                  className="btn-approve"
                                  onClick={() => handleApprove(rev._id)}
                                  disabled={
                                    approvingId === rev._id ||
                                    !(draftEdits[rev._id] ?? rev.draftFeedback).trim()
                                  }
                                >
                                  {approvingId === rev._id
                                    ? "Approving..."
                                    : "Approve & Release Feedback"}
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="split-box">
                            <div>
                              <div style={{ fontSize: "0.82rem", fontWeight: 700 }}>
                                Original AI Draft
                              </div>
                              <div className="pre-box">{rev.draftFeedback}</div>
                            </div>
                            <div>
                              <div style={{ fontSize: "0.82rem", fontWeight: 700 }}>
                                Instructor-Approved Final Feedback (locked)
                              </div>
                              <div className="pre-box">{rev.finalFeedback}</div>
                            </div>
                          </div>
                        )}
                      </article>
                    ))
                  )}
                </section>
              </>
            )}
          </main>
        </div>
      )}
    </div>
  );
}
