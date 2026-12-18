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

  // Public approved content & AI sorting filters
  const [approvedItems, setApprovedItems] = useState([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [levelFilter, setLevelFilter] = useState("All Levels");

  // Dashboard content & filter
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState("All");

  // Contributor form state + file upload
  const [contentForm, setContentForm] = useState({
    title: "",
    subject: "",
    resourceUrl: "",
    description: "",
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const fileInputRef = useRef(null);

  // Reviewer inputs keyed by content _id
  const [reviewInputs, setReviewInputs] = useState({});

  // Admin state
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
    setItems([]);
    setUsers([]);
    setError("");
    setSuccess("");
  };

  const fetchApproved = async () => {
    try {
      const res = await axios.get(`${API_BASE}/contents/approved`);
      setApprovedItems(res.data);
    } catch (err) {
      setError("Could not load approved content. Make sure the backend is running.");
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
      setLoginForm({ userId: "", password: "" });
    } catch (err) {
      setError(err.response?.data?.error || "Login failed. Check your User ID and password.");
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      const res = await axios.post(`${API_BASE}/auth/users`, newUserForm, authHeaders);
      setSuccess(
        `Created ${res.data.role} account for ${res.data.name} (User ID: ${res.data.userId}).`
      );
      setNewUserForm({ name: "", userId: "", password: "", role: "contributor" });
      fetchUsers();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to create user.");
    }
  };

  const handleDeleteUser = async (id) => {
    setError("");
    setSuccess("");
    try {
      await axios.delete(`${API_BASE}/auth/users/${id}`, authHeaders);
      fetchUsers();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to delete user.");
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
      if (selectedFile) {
        formData.append("file", selectedFile);
      }

      const res = await axios.post(`${API_BASE}/contents`, formData, authHeaders);
      setContentForm({ title: "", subject: "", resourceUrl: "", description: "" });
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setSuccess(
        `Submitted and auto-sorted into "${res.data.aiCategory}" (${res.data.aiLevel}) by Gemini AI.`
      );
      fetchItems();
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
        {
          comment: review.comment,
          decision: review.decision || "Under Review",
        },
        authHeaders
      );
      setReviewInputs((prev) => ({ ...prev, [id]: {} }));
      setSuccess("Review submitted.");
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

  const renderAiMeta = (item) => (
    <>
      {item.aiSummary && (
        <div className="ai-summary">
          <strong>AI Summary:</strong> {item.aiSummary}
        </div>
      )}
      {Array.isArray(item.aiTags) && item.aiTags.length > 0 && (
        <div className="tag-row">
          {item.aiTags.map((tag, idx) => (
            <span className="tag" key={idx}>
              {tag}
            </span>
          ))}
        </div>
      )}
    </>
  );

  // ---------- LOGIN VIEW ----------
  if (!token && showLogin) {
    return (
      <div className="container">
        <div className="card login-card">
          <h1>OpenReview Login</h1>
          <p className="subtitle">
            Sign in with the permanent User ID and password provided by your Admin.
          </p>
          {error && <p className="error">{error}</p>}
          <form className="form-grid" onSubmit={handleLogin}>
            <input
              placeholder="User ID (e.g., admin01)"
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
              Back to Approved Content
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ---------- PUBLIC HOMEPAGE (AUTO-SORTED BY AI CATEGORY & LEVEL) ----------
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
        <div className="topbar">
          <div>
            <h1>Open Educational Resources</h1>
            <p className="subtitle" style={{ marginBottom: 0 }}>
              Peer-reviewed educational content, automatically sorted by Gemini AI.
            </p>
          </div>
          <div className="top-actions">
            <button onClick={() => setShowLogin(true)}>Login</button>
          </div>
        </div>

        {error && <p className="error">{error}</p>}

        <div className="toolbar-row">
          <input
            className="search-input"
            style={{ marginBottom: 0 }}
            placeholder="Search by title, AI category, author, or tag..."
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
          <div className="card">No approved educational content matches your filters.</div>
        ) : (
          filteredApproved.map((item) => (
            <div className="card" key={item._id}>
              <div className="item-header">
                <h3>{item.title}</h3>
                <div>
                  <span className="badge">{item.aiCategory || item.subject}</span>{" "}
                  <span className="badge Approved">{item.aiLevel || "Intermediate"}</span>
                </div>
              </div>
              <p className="meta">
                Author: <strong>{item.authorName}</strong> | Subject:{" "}
                <strong>{item.subject}</strong>
              </p>
              <p>{item.description}</p>
              {renderAiMeta(item)}
              <div>
                {item.fileUrl && (
                  <a
                    className="file-link"
                    href={`${SERVER_BASE}${item.fileUrl}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Download / View File ({item.fileName || "Attachment"})
                  </a>
                )}
                {item.resourceUrl && (
                  <a
                    className="file-link"
                    href={item.resourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open Resource Link
                  </a>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    );
  }

  const visibleItems =
    filter === "All" ? items : items.filter((item) => item.status === filter);

  // ---------- LOGGED-IN ROLE DASHBOARD ----------
  return (
    <div className="container">
      <div className="topbar">
        <div>
          <h1>Open Educational Content Review Workflow</h1>
          <p className="subtitle" style={{ marginBottom: 0 }}>
            Signed in as <strong>{user.name}</strong> ({user.userId})
            <span className="role-pill">{user.role}</span>
          </p>
        </div>
        <div className="top-actions">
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
      </div>

      {error && <p className="error">{error}</p>}
      {success && <p className="success">{success}</p>}

      {/* ADMIN-ONLY */}
      {user.role === "admin" && (
        <>
          <div className="card">
            <h2>Create Permanent Contributor / Reviewer Account</h2>
            <form className="form-grid" onSubmit={handleCreateUser}>
              <input
                placeholder="Full Name (e.g., Dr. Ananya Rao)"
                value={newUserForm.name}
                onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                required
              />
              <input
                placeholder="Permanent User ID (e.g., contrib01 or rev01)"
                value={newUserForm.userId}
                onChange={(e) => setNewUserForm({ ...newUserForm, userId: e.target.value })}
                required
              />
              <input
                type="text"
                placeholder="Permanent Password (share this with the user)"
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
              <button type="submit">Create Permanent Account</button>
            </form>
          </div>

          <div className="card">
            <h2>Registered Accounts ({users.length})</h2>
            {users.map((u) => (
              <div className="user-row" key={u._id}>
                <div>
                  <strong>{u.name}</strong> — User ID: <code>{u.userId}</code>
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
        </>
      )}

      {/* CONTRIBUTOR-ONLY */}
      {user.role === "contributor" && (
        <div className="card">
          <h2>Submit New Educational Content</h2>
          <form className="form-grid" onSubmit={handleContentSubmit}>
            <input
              placeholder="Content Title"
              value={contentForm.title}
              onChange={(e) => setContentForm({ ...contentForm, title: e.target.value })}
              required
            />
            <input
              placeholder="Subject (e.g., Computer Science, Mathematics)"
              value={contentForm.subject}
              onChange={(e) => setContentForm({ ...contentForm, subject: e.target.value })}
              required
            />
            <input
              placeholder="Resource URL (optional)"
              value={contentForm.resourceUrl}
              onChange={(e) =>
                setContentForm({ ...contentForm, resourceUrl: e.target.value })
              }
            />
            <div>
              <label
                style={{
                  fontSize: "13px",
                  color: "#4b5563",
                  display: "block",
                  marginBottom: "4px",
                }}
              >
                Upload Document (PDF, DOC, DOCX, PPT, PPTX — auto-sorted by Gemini AI)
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
              placeholder="Short description of the educational resource"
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

      {/* SUBMISSIONS LIST (ALL LOGGED-IN ROLES) */}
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
        <div className="card">No content submissions found.</div>
      ) : (
        visibleItems.map((item) => {
          const currentReview = reviewInputs[item._id] || {};
          return (
            <div className="card" key={item._id}>
              <div className="item-header">
                <h3>{item.title}</h3>
                <div>
                  <span className="badge">{item.aiCategory || item.subject}</span>{" "}
                  <span className={`badge ${item.status}`}>{item.status}</span>
                </div>
              </div>
              <p className="meta">
                Author: <strong>{item.authorName}</strong> | Subject:{" "}
                <strong>{item.subject}</strong> | AI Level:{" "}
                <strong>{item.aiLevel || "Intermediate"}</strong>
              </p>
              <p>{item.description}</p>
              {renderAiMeta(item)}
              <div>
                {item.fileUrl && (
                  <a
                    className="file-link"
                    href={`${SERVER_BASE}${item.fileUrl}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Download / View File ({item.fileName || "Attachment"})
                  </a>
                )}
                {item.resourceUrl && (
                  <a
                    className="file-link"
                    href={item.resourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open Resource Link
                  </a>
                )}
              </div>

              <div className="review-box">
                <strong>Reviews ({item.reviews.length})</strong>
                {item.reviews.map((rev) => (
                  <div className="review-item" key={rev._id}>
                    <strong>{rev.reviewerName}</strong> marked as{" "}
                    <strong>{rev.decision}</strong>: {rev.comment}
                  </div>
                ))}

                {user.role === "reviewer" && (
                  <form
                    className="form-grid"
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
                      placeholder="Review feedback / comments"
                      value={currentReview.comment || ""}
                      onChange={(e) =>
                        setReviewInputs({
                          ...reviewInputs,
                          [item._id]: { ...currentReview, comment: e.target.value },
                        })
                      }
                      required
                    />
                    <div>
                      <button type="submit">Submit Review</button>
                    </div>
                  </form>
                )}

                {user.role === "admin" && (
                  <div style={{ marginTop: "10px" }}>
                    <button
                      className="btn-danger"
                      onClick={() => handleDeleteContent(item._id)}
                    >
                      Delete Submission
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
