import { useEffect, useRef, useState } from "react";
import axios from "axios";

const SERVER_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";
const API_BASE = `${SERVER_BASE}/api`;
const STATUSES = ["All", "Pending", "Under Review", "Approved", "Revision Requested"];
const LEVELS = ["All Levels", "Beginner", "Intermediate", "Advanced"];

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem("token") || "");
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("user");
    return saved ? JSON.parse(saved) : null;
  });

  const [showLogin, setShowLogin] = useState(false);
  const [loginForm, setLoginForm] = useState({ userId: "", password: "" });

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sortingAll, setSortingAll] = useState(false);

  // Public view state
  const [approvedItems, setApprovedItems] = useState([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [levelFilter, setLevelFilter] = useState("All Levels");
  const [selectedItem, setSelectedItem] = useState(null);

  // Dashboard state
  const [activeTab, setActiveTab] = useState("submissions");
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState("All");
  const [openReviewId, setOpenReviewId] = useState(null);

  const [contentForm, setContentForm] = useState({
    title: "",
    subject: "",
    resourceUrl: "",
    description: "",
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const fileInputRef = useRef(null);

  const [reviewInputs, setReviewInputs] = useState({});
  const [users, setUsers] = useState([]);
  const [newUserForm, setNewUserForm] = useState({
    name: "",
    userId: "",
    password: "",
    role: "contributor",
  });

  const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken("");
    setUser(null);
    setShowLogin(false);
    setActiveTab("submissions");
    setItems([]);
    setUsers([]);
    setError("");
    setSuccess("");
  };

  const fetchApproved = async () => {
    try {
      const res = await axios.get(`${API_BASE}/contents/approved`);
      setApprovedItems(res.data);
    } catch {
      setError("Could not load resources. Please wait a moment if the server is waking up.");
    }
  };

  const fetchItems = async () => {
    try {
      const res = await axios.get(`${API_BASE}/contents`, authHeaders);
      setItems(res.data);
    } catch (err) {
      if (err.response?.status === 401) handleLogout();
      else setError(err.response?.data?.error || "Failed to load submissions.");
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await axios.get(`${API_BASE}/auth/users`, authHeaders);
      setUsers(res.data);
    } catch (err) {
      if (err.response?.status === 401) handleLogout();
      else setError(err.response?.data?.error || "Failed to load users.");
    }
  };

  useEffect(() => {
    if (token && user) {
      fetchItems();
      if (user.role === "admin") fetchUsers();
    } else {
      fetchApproved();
    }
  }, [token, user]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      const res = await axios.post(`${API_BASE}/auth/login`, loginForm);
      localStorage.setItem("token", res.data.token);
      localStorage.setItem("user", JSON.stringify(res.data.user));
      setToken(res.data.token);
      setUser(res.data.user);
      setShowLogin(false);
      setActiveTab(res.data.user.role === "contributor" ? "submit" : "submissions");
      setLoginForm({ userId: "", password: "" });
    } catch (err) {
      setError(err.response?.data?.error || "Invalid User ID or password.");
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      const res = await axios.post(`${API_BASE}/auth/users`, newUserForm, authHeaders);
      setSuccess(`Created ${res.data.role}: ${res.data.name} (${res.data.userId}).`);
      setNewUserForm({ name: "", userId: "", password: "", role: "contributor" });
      fetchUsers();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to create account.");
    }
  };

  const handleDeleteUser = async (id) => {
    setError("");
    try {
      await axios.delete(`${API_BASE}/auth/users/${id}`, authHeaders);
      fetchUsers();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to remove user.");
    }
  };

  const handleContentSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("title", contentForm.title);
      formData.append("subject", contentForm.subject);
      formData.append("resourceUrl", contentForm.resourceUrl);
      formData.append("description", contentForm.description);
      if (selectedFile) formData.append("file", selectedFile);

      const res = await axios.post(`${API_BASE}/contents`, formData, authHeaders);
      setContentForm({ title: "", subject: "", resourceUrl: "", description: "" });
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setSuccess(`Uploaded and auto-sorted into "${res.data.aiCategory}" (${res.data.aiLevel}).`);
      fetchItems();
      setActiveTab("submissions");
    } catch (err) {
      setError(err.response?.data?.error || "Failed to submit content.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAiSortAll = async () => {
    setError("");
    setSuccess("");
    setSortingAll(true);
    try {
      const res = await axios.post(`${API_BASE}/contents/ai-sort-all`, {}, authHeaders);
      setSuccess(res.data.message);
      fetchItems();
    } catch (err) {
      setError(err.response?.data?.error || "AI sorting failed.");
    } finally {
      setSortingAll(false);
    }
  };

  const handleReviewSubmit = async (e, id) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    const review = reviewInputs[id] || {};
    if (!review.comment) return;
    try {
      await axios.post(
        `${API_BASE}/contents/${id}/review`,
        { comment: review.comment, decision: review.decision || "Under Review" },
        authHeaders
      );
      setReviewInputs((prev) => ({ ...prev, [id]: {} }));
      setOpenReviewId(null);
      setSuccess("Review saved.");
      fetchItems();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to submit review.");
    }
  };

  const handleDeleteContent = async (id) => {
    setError("");
    try {
      await axios.delete(`${API_BASE}/contents/${id}`, authHeaders);
      fetchItems();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to delete submission.");
    }
  };

  // ---------- LOGIN VIEW ----------
  if (!token && showLogin) {
    return (
      <div className="container">
        <div className="login-card">
          <p className="eyebrow">Contributor · Reviewer · Admin</p>
          <h2>Staff Login</h2>
          <p className="subtitle" style={{ marginBottom: "1rem" }}>
            Use the permanent User ID and password issued by your Admin.
          </p>
          {error && <p className="error">{error}</p>}
          <form className="form-grid" onSubmit={handleLogin}>
            <input
              placeholder="User ID"
              value={loginForm.userId}
              onChange={(e) => setLoginForm({ ...loginForm, userId: e.target.value })}
              required
            />
            <input
              type="password"
              placeholder="Password"
              value={loginForm.password}
              onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
              required
            />
            <button type="submit">Log In</button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setShowLogin(false);
                setError("");
              }}
            >
              Back to Library
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ---------- PUBLIC LIBRARY (DEFAULT FOR VISITORS) ----------
  if (!token || !user) {
    const categories = [
      "All",
      ...Array.from(new Set(approvedItems.map((i) => i.aiCategory || i.subject || "General"))),
    ];

    const filteredApproved = approvedItems.filter((item) => {
      const cat = item.aiCategory || item.subject || "General";
      const matchesCat = categoryFilter === "All" || cat === categoryFilter;
      const matchesLevel =
        levelFilter === "All Levels" || (item.aiLevel || "Intermediate") === levelFilter;
      const q = search.toLowerCase();
      const matchesSearch =
        item.title.toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q) ||
        item.authorName.toLowerCase().includes(q) ||
        (item.aiTags || []).some((t) => t.toLowerCase().includes(q));
      return matchesCat && matchesLevel && matchesSearch;
    });

    return (
      <div className="container">
        <nav className="navbar">
          <span className="brand">OpenReview</span>
          <div className="top-actions">
            <button onClick={() => setShowLogin(true)}>Staff Login</button>
          </div>
        </nav>

        <section className="hero-band">
          <div className="hero-inner">
            <p className="eyebrow">Free Public Library · No Account Needed</p>
            <h1>Peer-Reviewed Study Resources.</h1>
            <p className="subtitle">
              Pick a subject below to read AI summaries and download verified notes, slides, and guides.
            </p>
            <div className="kpi-strip">
              <div>
                <div className="kpi-num">{approvedItems.length}</div>
                <div className="kpi-label">Approved Resources</div>
              </div>
              <div>
                <div className="kpi-num">{Math.max(categories.length - 1, 0)}</div>
                <div className="kpi-label">AI-Sorted Subjects</div>
              </div>
              <div>
                <div className="kpi-num">100%</div>
                <div className="kpi-label">Peer Reviewed</div>
              </div>
            </div>
          </div>
        </section>

        {error && <p className="error">{error}</p>}

        <div className="toolbar-row">
          <input
            placeholder="Search by topic, title, or author..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)}>
            {LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>
        </div>

        <div className="filters">
          {categories.map((cat) => (
            <button
              key={cat}
              className={`filter-btn ${categoryFilter === cat ? "active" : ""}`}
              onClick={() => setCategoryFilter(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        {filteredApproved.length === 0 ? (
          <div className="panel">No approved resources match your filter yet.</div>
        ) : (
          <div className="resource-grid">
            {filteredApproved.map((item) => (
              <article className="card" key={item._id}>
                <div>
                  <p className="eyebrow">
                    {item.aiCategory || item.subject} · {item.aiLevel || "Intermediate"}
                  </p>
                  <h3>{item.title}</h3>
                  <p className="meta">By {item.authorName}</p>
                  <p className="card-clamp">{item.aiSummary || item.description}</p>
                </div>

                <div className="card-actions">
                  <button
                    className="btn-secondary"
                    onClick={() => setSelectedItem(item)}
                  >
                    Read Details
                  </button>
                  {item.fileUrl && (
                    <a
                      className="btn-link"
                      href={`${SERVER_BASE}${item.fileUrl}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Download File
                    </a>
                  )}
                  {!item.fileUrl && item.resourceUrl && (
                    <a
                      className="btn-link"
                      href={item.resourceUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open Link
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        {/* CLEAN DETAIL MODAL */}
        {selectedItem && (
          <div className="modal-backdrop" onClick={() => setSelectedItem(null)}>
            <div className="modal-box" onClick={(e) => e.stopPropagation()}>
              <div className="item-header">
                <div>
                  <p className="eyebrow">
                    {selectedItem.aiCategory || selectedItem.subject} ·{" "}
                    {selectedItem.aiLevel || "Intermediate"}
                  </p>
                  <h2>{selectedItem.title}</h2>
                </div>
                <button
                  className="btn-secondary"
                  aria-label="Close details"
                  onClick={() => setSelectedItem(null)}
                >
                  Close
                </button>
              </div>
              <p className="meta">
                Author: <strong>{selectedItem.authorName}</strong>
              </p>
              <p style={{ marginTop: "1rem" }}>{selectedItem.description}</p>

              {selectedItem.aiSummary && (
                <div className="ai-summary">
                  <strong>AI Summary:</strong> {selectedItem.aiSummary}
                </div>
              )}

              {Array.isArray(selectedItem.aiTags) && selectedItem.aiTags.length > 0 && (
                <div className="tag-row">
                  {selectedItem.aiTags.map((tag, idx) => (
                    <span className="tag" key={idx}>
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              <div className="card-actions" style={{ marginTop: "1.5rem" }}>
                {selectedItem.fileUrl && (
                  <a
                    className="btn-link"
                    href={`${SERVER_BASE}${selectedItem.fileUrl}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Download {selectedItem.fileName || "File"}
                  </a>
                )}
                {selectedItem.resourceUrl && (
                  <a
                    className="btn-link btn-secondary"
                    href={selectedItem.resourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open External Link
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---------- LOGGED-IN ROLE DASHBOARD ----------
  const visibleItems =
    filter === "All" ? items : items.filter((item) => item.status === filter);

  return (
    <div className="container">
      <nav className="navbar">
        <div>
          <span className="brand">OpenReview</span>
          <span className="role-pill" style={{ marginLeft: "0.75rem" }}>
            {user.role}
          </span>
        </div>
        <div className="top-actions">
          <span className="meta" style={{ marginTop: 0 }}>
            {user.name} ({user.userId})
          </span>
          {user.role === "admin" && (
            <button
              className="btn-secondary"
              onClick={handleAiSortAll}
              disabled={sortingAll}
            >
              {sortingAll ? "Sorting..." : "AI Sort All"}
            </button>
          )}
          <button className="btn-secondary" onClick={handleLogout}>
            Log Out
          </button>
        </div>
      </nav>

      {error && <p className="error">{error}</p>}
      {success && <p className="success">{success}</p>}

      {/* ROLE TABS */}
      <div className="tabs">
        <button
          className={`tab-btn ${activeTab === "submissions" ? "active" : ""}`}
          onClick={() => setActiveTab("submissions")}
        >
          Submissions ({items.length})
        </button>
        {user.role === "contributor" && (
          <button
            className={`tab-btn ${activeTab === "submit" ? "active" : ""}`}
            onClick={() => setActiveTab("submit")}
          >
            + Upload New Resource
          </button>
        )}
        {user.role === "admin" && (
          <button
            className={`tab-btn ${activeTab === "users" ? "active" : ""}`}
            onClick={() => setActiveTab("users")}
          >
            Manage Accounts ({users.length})
          </button>
        )}
      </div>

      {/* ADMIN TAB: MANAGE ACCOUNTS */}
      {user.role === "admin" && activeTab === "users" && (
        <div className="resource-grid">
          <div className="panel">
            <h2>Create Permanent Account</h2>
            <form className="form-grid" onSubmit={handleCreateUser}>
              <input
                placeholder="Full Name"
                value={newUserForm.name}
                onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                required
              />
              <input
                placeholder="Permanent User ID (e.g., contrib01)"
                value={newUserForm.userId}
                onChange={(e) => setNewUserForm({ ...newUserForm, userId: e.target.value })}
                required
              />
              <input
                type="text"
                placeholder="Permanent Password"
                value={newUserForm.password}
                onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                required
              />
              <select
                value={newUserForm.role}
                onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value })}
              >
                <option value="contributor">Contributor</option>
                <option value="reviewer">Reviewer</option>
              </select>
              <button type="submit">Create Account</button>
            </form>
          </div>

          <div className="panel">
            <h2>Registered Accounts</h2>
            {users.map((u) => (
              <div className="user-row" key={u._id}>
                <div>
                  <strong>{u.name}</strong> · <code>{u.userId}</code>{" "}
                  <span className="role-pill">{u.role}</span>
                </div>
                {u.role !== "admin" && (
                  <button className="btn-danger" onClick={() => handleDeleteUser(u._id)}>
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CONTRIBUTOR TAB: UPLOAD FORM */}
      {user.role === "contributor" && activeTab === "submit" && (
        <div className="panel" style={{ maxWidth: "40rem" }}>
          <h2>Upload Educational Resource</h2>
          <p className="subtitle" style={{ marginBottom: "1rem" }}>
            Gemini AI will automatically categorize, tag, and summarize your upload.
          </p>
          <form className="form-grid" onSubmit={handleContentSubmit}>
            <input
              placeholder="Resource Title"
              value={contentForm.title}
              onChange={(e) => setContentForm({ ...contentForm, title: e.target.value })}
              required
            />
            <input
              placeholder="Subject (e.g., Physics, Computer Science)"
              value={contentForm.subject}
              onChange={(e) => setContentForm({ ...contentForm, subject: e.target.value })}
              required
            />
            <input
              placeholder="External Resource URL (optional)"
              value={contentForm.resourceUrl}
              onChange={(e) =>
                setContentForm({ ...contentForm, resourceUrl: e.target.value })
              }
            />
            <div>
              <label className="eyebrow" style={{ display: "block" }}>
                Attach File (PDF, DOC, DOCX, PPT, PPTX)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx"
                onChange={(e) => setSelectedFile(e.target.files[0] || null)}
              />
            </div>
            <textarea
              rows="3"
              placeholder="Short description"
              value={contentForm.description}
              onChange={(e) =>
                setContentForm({ ...contentForm, description: e.target.value })
              }
              required
            />
            <button type="submit" disabled={submitting}>
              {submitting ? "Uploading & Sorting with AI..." : "Submit for Review"}
            </button>
          </form>
        </div>
      )}

      {/* SUBMISSIONS TAB (ALL ROLES) */}
      {activeTab === "submissions" && (
        <>
          <div className="filters">
            {STATUSES.map((st) => (
              <button
                key={st}
                className={`filter-btn ${filter === st ? "active" : ""}`}
                onClick={() => setFilter(st)}
              >
                {st}
              </button>
            ))}
          </div>

          {visibleItems.length === 0 ? (
            <div className="panel">No submissions found.</div>
          ) : (
            <div className="resource-grid">
              {visibleItems.map((item) => {
                const currentReview = reviewInputs[item._id] || {};
                const isReviewOpen = openReviewId === item._id;
                return (
                  <article className="card" key={item._id}>
                    <div>
                      <div className="item-header">
                        <p className="eyebrow">
                          {item.aiCategory || item.subject} · {item.aiLevel || "Intermediate"}
                        </p>
                        <span className={`badge ${item.status}`}>{item.status}</span>
                      </div>
                      <h3>{item.title}</h3>
                      <p className="meta">By {item.authorName}</p>
                      <p className="card-clamp">{item.aiSummary || item.description}</p>

                      {item.reviews.length > 0 && (
                        <div className="review-box">
                          <p className="eyebrow">Latest Review ({item.reviews.length})</p>
                          <div className="review-item">
                            <strong>{item.reviews[item.reviews.length - 1].reviewerName}</strong>:{" "}
                            {item.reviews[item.reviews.length - 1].comment}
                          </div>
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="card-actions">
                        {item.fileUrl && (
                          <a
                            className="btn-link btn-secondary"
                            href={`${SERVER_BASE}${item.fileUrl}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            View File
                          </a>
                        )}
                        {user.role === "reviewer" && (
                          <button
                            onClick={() =>
                              setOpenReviewId(isReviewOpen ? null : item._id)
                            }
                          >
                            {isReviewOpen ? "Cancel" : "Review"}
                          </button>
                        )}
                        {user.role === "admin" && (
                          <button
                            className="btn-danger"
                            onClick={() => handleDeleteContent(item._id)}
                          >
                            Delete
                          </button>
                        )}
                      </div>

                      {user.role === "reviewer" && isReviewOpen && (
                        <form
                          className="form-grid"
                          style={{ marginTop: "1rem" }}
                          onSubmit={(e) => handleReviewSubmit(e, item._id)}
                        >
                          <select
                            value={currentReview.decision || "Under Review"}
                            onChange={(e) =>
                              setReviewInputs({
                                ...reviewInputs,
                                [item._id]: { ...currentReview, decision: e.target.value },
                              })
                            }
                          >
                            <option value="Under Review">Under Review</option>
                            <option value="Approved">Approved</option>
                            <option value="Revision Requested">Revision Requested</option>
                          </select>
                          <input
                            placeholder="Review comment"
                            value={currentReview.comment || ""}
                            onChange={(e) =>
                              setReviewInputs({
                                ...reviewInputs,
                                [item._id]: { ...currentReview, comment: e.target.value },
                              })
                            }
                            required
                          />
                          <button type="submit">Save Review</button>
                        </form>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
