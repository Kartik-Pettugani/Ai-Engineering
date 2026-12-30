import { useEffect, useState } from "react";
import { api } from "./api.js";

const EMPTY_PROFILE = {
  role: "",
  experienceLevel: "Intermediate",
  topicsText: "",
};

export default function App() {
  const [activeTab, setActiveTab] = useState("practice");
  const [profiles, setProfiles] = useState([]);
  const [selectedProfileId, setSelectedProfileId] = useState("");
  const [practiceSets, setPracticeSets] = useState([]);
  const [reviews, setReviews] = useState([]);

  const [profileForm, setProfileForm] = useState(EMPTY_PROFILE);
  const [questionCount, setQuestionCount] = useState(5);
  const [rubricType, setRubricType] = useState("conceptual");
  const [question, setQuestion] = useState("Explain closures in JavaScript.");
  const [answer, setAnswer] = useState("");

  const [loading, setLoading] = useState(true);
  const [creatingProfile, setCreatingProfile] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedProfile = profiles.find((p) => p._id === selectedProfileId) || null;

  async function loadProfileHistory(profileId) {
    if (!profileId) {
      setPracticeSets([]);
      setReviews([]);
      return;
    }
    const [sets, revs] = await Promise.all([
      api.listPracticeSets(profileId),
      api.listReviews(profileId),
    ]);
    setPracticeSets(sets);
    setReviews(revs);
  }

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const list = await api.listProfiles();
        setProfiles(list);
        const firstId = list[0]?._id || "";
        setSelectedProfileId(firstId);
        await loadProfileHistory(firstId);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function handleSelectProfile(profileId) {
    setSelectedProfileId(profileId);
    setError("");
    setNotice("");
    try {
      await loadProfileHistory(profileId);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateProfile(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setCreatingProfile(true);
    try {
      const created = await api.createProfile({
        role: profileForm.role.trim(),
        experienceLevel: profileForm.experienceLevel,
        topics: profileForm.topicsText
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      });
      const list = await api.listProfiles();
      setProfiles(list);
      setSelectedProfileId(created._id);
      await loadProfileHistory(created._id);
      setProfileForm(EMPTY_PROFILE);
      setNotice(`Created profile for ${created.role} (${created.experienceLevel}).`);
      setActiveTab("practice");
    } catch (err) {
      setError(err.message);
    } finally {
      setCreatingProfile(false);
    }
  }

  async function handleGeneratePractice(event) {
    event.preventDefault();
    if (!selectedProfile) return;
    setError("");
    setNotice("");
    setGenerating(true);
    try {
      await api.generatePractice({
        profileId: selectedProfile._id,
        questionCount: Number(questionCount),
        rubricType,
      });
      await loadProfileHistory(selectedProfile._id);
      setNotice("Practice question set generated and saved.");
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  }

  async function handleReviewAnswer(event) {
    event.preventDefault();
    if (!selectedProfile) return;
    setError("");
    setNotice("");
    setReviewing(true);
    try {
      await api.reviewAnswer({
        profileId: selectedProfile._id,
        question,
        answer,
        rubricType,
      });
      setAnswer("");
      await loadProfileHistory(selectedProfile._id);
      setNotice("Answer evaluated and saved to feedback history.");
      setActiveTab("history");
    } catch (err) {
      setError(err.message);
    } finally {
      setReviewing(false);
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1>AI Interview Preparation Workspace</h1>
          <p>Stateless AI question generation and rubric-grounded answer review saved per profile.</p>
        </div>
        <span className="badge">Week 2 · Assignment 02</span>
      </header>

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${activeTab === "profiles" ? "active" : ""}`}
          onClick={() => setActiveTab("profiles")}
        >
          Profiles ({profiles.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "practice" ? "active" : ""}`}
          onClick={() => setActiveTab("practice")}
        >
          Practice Workspace
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "history" ? "active" : ""}`}
          onClick={() => setActiveTab("history")}
        >
          Feedback History ({reviews.length})
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="layout-grid">
        <aside className="card">
          <h2>Interview Profiles</h2>
          {loading ? (
            <p className="muted">Loading profiles...</p>
          ) : profiles.length === 0 ? (
            <p className="muted">No profiles yet. Create one in the Profiles tab or run npm run seed.</p>
          ) : (
            profiles.map((profile) => (
              <div
                key={profile._id}
                className={`profile-item ${profile._id === selectedProfileId ? "selected" : ""}`}
                onClick={() => handleSelectProfile(profile._id)}
              >
                <div style={{ fontWeight: 700 }}>{profile.role}</div>
                <div className="meta-row" style={{ marginTop: 4, marginBottom: 4 }}>
                  <span className="badge">{profile.experienceLevel}</span>
                </div>
                <div className="muted">Topics: {profile.topics.join(", ")}</div>
              </div>
            ))
          )}
        </aside>

        <main>
          {activeTab === "profiles" && (
            <section className="card">
              <h2>Create Interview Profile</h2>
              <form className="form-grid" onSubmit={handleCreateProfile}>
                <label>
                  Target Role
                  <input
                    value={profileForm.role}
                    onChange={(e) => setProfileForm({ ...profileForm, role: e.target.value })}
                    placeholder="Frontend Developer"
                    required
                  />
                </label>
                <label>
                  Experience Level
                  <select
                    value={profileForm.experienceLevel}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, experienceLevel: e.target.value })
                    }
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </label>
                <label>
                  Topics (comma-separated)
                  <input
                    value={profileForm.topicsText}
                    onChange={(e) => setProfileForm({ ...profileForm, topicsText: e.target.value })}
                    placeholder="JavaScript, React, browser APIs"
                    required
                  />
                </label>
                <div>
                  <button type="submit" className="btn-primary" disabled={creatingProfile}>
                    {creatingProfile ? "Creating..." : "Create Profile"}
                  </button>
                </div>
              </form>
            </section>
          )}

          {activeTab === "practice" && (
            <>
              <section className="card">
                <h2>Generate Question Set</h2>
                {!selectedProfile ? (
                  <p className="muted">Select or create a profile first.</p>
                ) : (
                  <form className="form-grid" onSubmit={handleGeneratePractice}>
                    <div className="form-row">
                      <label>
                        Question Count (1–10)
                        <input
                          type="number"
                          min="1"
                          max="10"
                          value={questionCount}
                          onChange={(e) => setQuestionCount(e.target.value)}
                          required
                        />
                      </label>
                      <label>
                        Interview Rubric (bonus)
                        <select value={rubricType} onChange={(e) => setRubricType(e.target.value)}>
                          <option value="conceptual">Conceptual</option>
                          <option value="coding">Coding</option>
                        </select>
                      </label>
                    </div>
                    <div>
                      <button type="submit" className="btn-primary" disabled={generating}>
                        {generating ? "Generating Questions..." : "Generate & Save Practice Set"}
                      </button>
                    </div>
                  </form>
                )}
              </section>

              <section className="card">
                <h2>Evaluate an Answer</h2>
                {!selectedProfile ? (
                  <p className="muted">Select or create a profile first.</p>
                ) : (
                  <form className="form-grid" onSubmit={handleReviewAnswer}>
                    <label>
                      Rubric Mode
                      <select value={rubricType} onChange={(e) => setRubricType(e.target.value)}>
                        <option value="conceptual">Conceptual rubric</option>
                        <option value="coding">Coding rubric</option>
                      </select>
                    </label>
                    <label>
                      Question
                      <input
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        placeholder="Explain closures in JavaScript."
                        required
                      />
                    </label>
                    <label>
                      Your Answer
                      <textarea
                        rows={5}
                        value={answer}
                        onChange={(e) => setAnswer(e.target.value)}
                        placeholder="Write your technical explanation or code snippet..."
                        required
                      />
                    </label>
                    <div>
                      <button type="submit" className="btn-primary" disabled={reviewing}>
                        {reviewing ? "Evaluating..." : "Submit for AI Review"}
                      </button>
                    </div>
                  </form>
                )}
              </section>

              <section className="card">
                <h2>Saved Practice Sets ({practiceSets.length})</h2>
                {practiceSets.length === 0 ? (
                  <p className="muted">No practice sets saved for this profile yet.</p>
                ) : (
                  practiceSets.map((set) => (
                    <article key={set._id} className="entry-card">
                      <div className="meta-row">
                        <span className="badge">{set.rubricType}</span>
                        <span className="badge badge-neutral">{set.questionCount} questions</span>
                        <span>{new Date(set.createdAt).toLocaleString()}</span>
                      </div>
                      <div className="pre-box">{set.questionsText}</div>
                    </article>
                  ))
                )}
              </section>
            </>
          )}

          {activeTab === "history" && (
            <section className="card">
              <h2>Saved Feedback History ({reviews.length})</h2>
              {reviews.length === 0 ? (
                <p className="muted">No answer reviews saved for this profile yet.</p>
              ) : (
                reviews.map((rev) => (
                  <article key={rev._id} className="entry-card">
                    <div className="meta-row">
                      <span className="badge">{rev.rubricType}</span>
                      <span>{new Date(rev.createdAt).toLocaleString()}</span>
                    </div>
                    <div>
                      <strong>Question:</strong> {rev.question}
                    </div>
                    <div className="muted" style={{ marginTop: 4 }}>
                      <strong>Answer:</strong> {rev.answer}
                    </div>
                    <div className="pre-box">{rev.feedback}</div>
                  </article>
                ))
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
