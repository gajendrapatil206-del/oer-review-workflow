import { useEffect, useRef, useState } from "react";
import axios from "axios";
import {
  Check,
  Copy,
  ThumbsUp,
  Atom,
  BookOpen,
  Briefcase,
  Calculator,
  CheckCircle2,
  Cpu,
  Dna,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FileUp,
  FlaskConical,
  LogIn,
  LogOut,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Wrench,
  X,
} from "lucide-react";

const SERVER_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";
const API_BASE = `${SERVER_BASE}/api`;
const STATUSES = ["All", "Pending", "Under Review", "Approved", "Revision Requested"];
const LEVELS = ["All Levels", "Beginner", "Intermediate", "Advanced"];

// Minimalist Swiss geometric brand mark
function BrandLogo() {
  return (
    <span className="brand-wrap">
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
      >
        <rect x="1" y="1" width="26" height="26" stroke="#000000" strokeWidth="2" />
        <rect x="5" y="5" width="8" height="18" fill="#000000" />
        <rect x="15" y="5" width="8" height="8" fill="#B38B6D" />
        <rect x="15" y="15" width="8" height="8" fill="#F5F1E8" stroke="#000000" strokeWidth="1.5" />
      </svg>
      <span className="brand">OpenReview</span>
    </span>
  );
}

// Match each AI category to a crisp line icon
function SubjectIcon({ category }) {
  const map = {
    "Computer Science": Cpu,
    Mathematics: Calculator,
    Physics: Atom,
    Chemistry: FlaskConical,
    Biology: Dna,
    Engineering: Wrench,
    Humanities: BookOpen,
    "Business & Economics": Briefcase,
  };
  const Icon = map[category] || FileText;
  return (
    <span className="subject-icon-box" aria-hidden="true">
      <Icon size={14} strokeWidth={1.75} />
    </span>
  );
}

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

  const [approvedItems, setApprovedItems] = useState([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [levelFilter, setLevelFilter] = useState("All Levels");
  const [selectedItem, setSelectedItem] = useState(null);
  const [upvotedIds, setUpvotedIds] = useState(() => {
    const saved = localStorage.getItem("upvotedIds");
    return saved ? JSON.parse(saved) : [];
  });
  const [copiedId, setCopiedId] = useState(null);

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

  const handleUpvote = async (id) => {
    if (upvotedIds.includes(id)) return;
    try {
      const res = await axios.post(`${API_BASE}/contents/${id}/helpful`);
      setApprovedItems((prev) =>
        prev.map((item) =>
          item._id === id ? { ...item, helpfulCount: res.data.helpfulCount } : item
        )
      );
      if (selectedItem?._id === id) {
        setSelectedItem((prev) => ({ ...prev, helpfulCount: res.data.helpfulCount }));
      }
      const next = [...upvotedIds, id];
      setUpvotedIds(next);
      localStorage.setItem("upvotedIds", JSON.stringify(next));
    } catch {
      // ignore silent failure
    }
  };

  const handleCopyCitation = (item) => {
    const year = new Date(item.createdAt || Date.now()).getFullYear();
    const citation = `${item.authorName} (${year}). ${item.title} [${item.aiCategory || item.subject} Open Educational Resource]. OpenReview.`;
    navigator.clipboard.writeText(citation);
    setCopiedId(item._id);
    setTimeout(() => setCopiedId(null), 2000);
  };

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
          <div style={{ marginBottom: "1.25rem" }}>
            <BrandLogo />
          </div>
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
            <button type="submit">
              <span className="icon-btn-content">
                <LogIn size={14} /> Log In
              </span>
            </button>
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

  // ---------- PUBLIC LIBRARY ----------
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
          <BrandLogo />
          <div className="top-actions">
            <button onClick={() => setShowLogin(true)}>
              <span className="icon-btn-content">
                <LogIn size={14} /> Staff Login
              </span>
            </button>
          </div>
        </nav>

        <section className="hero-band">
          <div className="hero-inner">
            <div className="hero-grid">
              <div>
                <p className="eyebrow">Free Public Library · No Account Needed</p>
                <h1>Peer-Reviewed Study Resources.</h1>
                <p className="subtitle">
                  Browse by subject, read AI summaries, and download verified notes, slides, and guides.
                </p>
                <div className="kpi-strip">
                  <div>
                    <div className="kpi-num">{approvedItems.length}</div>
                    <div className="kpi-label">Approved</div>
                  </div>
                  <div>
                    <div className="kpi-num">{Math.max(categories.length - 1, 0)}</div>
                    <div className="kpi-label">Subjects</div>
                  </div>
                  <div>
                    <div className="kpi-num">100%</div>
                    <div className="kpi-label">Verified</div>
                  </div>
                </div>
              </div>

              {/* Visual 3-Step Workflow Card */}
              <div className="workflow-visual" aria-label="How OpenReview works">
                <p className="eyebrow" style={{ marginBottom: "0.5rem" }}>
                  How It Works
                </p>
                <div className="workflow-step">
                  <div className="step-icon" aria-hidden="true">
                    <FileUp size={16} />
                  </div>
                  <div>
                    <div className="step-title">1. Educators Upload</div>
                    <div className="step-desc">PDF, DOCX, and PPTX study material.</div>
                  </div>
                </div>
                <div className="workflow-step">
                  <div className="step-icon" aria-hidden="true">
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <div className="step-title">2. Gemini AI Sorts</div>
                    <div className="step-desc">Auto-tags subject, level, and summary.</div>
                  </div>
                </div>
                <div className="workflow-step">
                  <div className="step-icon" aria-hidden="true">
                    <ShieldCheck size={16} />
                  </div>
                  <div>
                    <div className="step-title">3. Reviewers Approve</div>
                    <div className="step-desc">Published free for everyone to download.</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {error && <p className="error">{error}</p>}

        <div className="toolbar-row">
          <div className="search-wrap">
            <Search size={16} aria-hidden="true" />
            <input
              placeholder="Search by topic, title, or author..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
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
            {filteredApproved.map((item) => {
              const cat = item.aiCategory || item.subject || "General";
              const isUpvoted = upvotedIds.includes(item._id);
              return (
                <article className="card" key={item._id}>
                  <div>
                    <div className="card-top-row">
                      <span className="subject-chip">
                        <SubjectIcon category={cat} />
                        {cat}
                      </span>
                      <span className="badge">{item.aiLevel || "Intermediate"}</span>
                    </div>
                    <h3>{item.title}</h3>
                    <p className="meta">By {item.authorName}</p>
                    <p className="card-clamp">{item.aiSummary || item.description}</p>
                    <div className="stats-mini">
                      <span>{item.downloads || 0} downloads</span>
                      <span>{item.helpfulCount || 0} found helpful</span>
                    </div>
                  </div>

                  <div className="card-actions">
                    <button
                      className="btn-secondary"
                      onClick={() => setSelectedItem(item)}
                    >
                      <span className="icon-btn-content">
                        <Eye size={14} /> Details
                      </span>
                    </button>
                    {item.fileUrl && (
                      <a
                        className="btn-link"
                        href={`${SERVER_BASE}${item.fileUrl}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <span className="icon-btn-content">
                          <Download size={14} /> Download
                        </span>
                      </a>
                    )}
                    {!item.fileUrl && item.resourceUrl && (
                      <a
                        className="btn-link"
                        href={item.resourceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <span className="icon-btn-content">
                          <ExternalLink size={14} /> Open Link
                        </span>
                      </a>
                    )}
                    <button
                      className={`btn-secondary ${isUpvoted ? "btn-upvoted" : ""}`}
                      onClick={() => handleUpvote(item._id)}
                      disabled={isUpvoted}
                    >
                      <span className="icon-btn-content">
                        <ThumbsUp size={14} /> Helpful ({item.helpfulCount || 0})
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* DETAIL MODAL */}
        {selectedItem && (
          <div className="modal-backdrop" onClick={() => setSelectedItem(null)}>
            <div className="modal-box" onClick={(e) => e.stopPropagation()}>
              <div className="item-header">
                <div>
                  <span className="subject-chip" style={{ marginBottom: "0.5rem" }}>
                    <SubjectIcon category={selectedItem.aiCategory || selectedItem.subject} />
                    {selectedItem.aiCategory || selectedItem.subject} ·{" "}
                    {selectedItem.aiLevel || "Intermediate"}
                  </span>
                  <h2>{selectedItem.title}</h2>
                </div>
                <button
                  className="btn-secondary"
                  aria-label="Close details"
                  onClick={() => setSelectedItem(null)}
                >
                  <X size={15} />
                </button>
              </div>
              <p className="meta">
                Author: <strong>{selectedItem.authorName}</strong> ·{" "}
                {selectedItem.downloads || 0} downloads · {selectedItem.helpfulCount || 0} helpful
              </p>
              <p style={{ marginTop: "1rem" }}>{selectedItem.description}</p>

              {selectedItem.aiSummary && (
                <div className="ai-summary">
                  <span className="icon-btn-content" style={{ marginBottom: "0.25rem" }}>
                    <Sparkles size={14} /> <strong>AI Summary</strong>
                  </span>
                  <p>{selectedItem.aiSummary}</p>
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

              {/* INLINE PDF PREVIEW */}
              {selectedItem.fileUrl &&
                selectedItem.fileName?.toLowerCase().endsWith(".pdf") && (
                  <iframe
                    className="pdf-preview"
                    src={`${SERVER_BASE}${selectedItem.fileUrl}`}
                    title={`Preview of ${selectedItem.title}`}
                  />
                )}

              <div className="card-actions" style={{ marginTop: "1.5rem" }}>
                {selectedItem.fileUrl && (
                  <a
                    className="btn-link"
                    href={`${SERVER_BASE}${selectedItem.fileUrl}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <span className="icon-btn-content">
                      <Download size={14} /> Download {selectedItem.fileName || "File"}
                    </span>
                  </a>
                )}
                {selectedItem.resourceUrl && (
                  <a
                    className="btn-link btn-secondary"
                    href={selectedItem.resourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <span className="icon-btn-content">
                      <ExternalLink size={14} /> Open External Link
                    </span>
                  </a>
                )}
                <button
                  className="btn-secondary"
                  onClick={() => handleCopyCitation(selectedItem)}
                >
                  <span className="icon-btn-content">
                    {copiedId === selectedItem._id ? <Check size={14} /> : <Copy size={14} />}
                    {copiedId === selectedItem._id ? "Citation Copied" : "Copy Citation"}
                  </span>
                </button>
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
        <div className="brand-wrap">
          <BrandLogo />
          <span className="role-pill">{user.role}</span>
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
              <span className="icon-btn-content">
                <Sparkles size={14} /> {sortingAll ? "Sorting..." : "AI Sort All"}
              </span>
            </button>
          )}
          <button className="btn-secondary" onClick={handleLogout}>
            <span className="icon-btn-content">
              <LogOut size={14} /> Log Out
            </span>
          </button>
        </div>
      </nav>

      {error && <p className="error">{error}</p>}
      {success && <p className="success">{success}</p>}

      <div className="tabs">
        <button
          className={`tab-btn ${activeTab === "submissions" ? "active" : ""}`}
          onClick={() => setActiveTab("submissions")}
        >
          <span className="icon-btn-content">
            <FileText size={14} /> Submissions ({items.length})
          </span>
        </button>
        {user.role === "contributor" && (
          <button
            className={`tab-btn ${activeTab === "submit" ? "active" : ""}`}
            onClick={() => setActiveTab("submit")}
          >
            <span className="icon-btn-content">
              <Upload size={14} /> Upload Resource
            </span>
          </button>
        )}
        {user.role === "admin" && (
          <button
            className={`tab-btn ${activeTab === "users" ? "active" : ""}`}
            onClick={() => setActiveTab("users")}
          >
            <span className="icon-btn-content">
              <Users size={14} /> Accounts ({users.length})
            </span>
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
                    <span className="icon-btn-content">
                      <Trash2 size={13} /> Remove
                    </span>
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
              <span className="icon-btn-content">
                <Upload size={14} />{" "}
                {submitting ? "Uploading & Sorting with AI..." : "Submit for Review"}
              </span>
            </button>
          </form>
        </div>
      )}

      {/* SUBMISSIONS TAB */}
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
                const cat = item.aiCategory || item.subject || "General";
                const currentReview = reviewInputs[item._id] || {};
                const isReviewOpen = openReviewId === item._id;
                return (
                  <article className="card" key={item._id}>
                    <div>
                      <div className="card-top-row">
                        <span className="subject-chip">
                          <SubjectIcon category={cat} />
                          {cat}
                        </span>
                        <span className={`badge ${item.status}`}>{item.status}</span>
                      </div>
                      <h3>{item.title}</h3>
                      <p className="meta">
                        By {item.authorName} · {item.aiLevel || "Intermediate"}
                      </p>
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
                            <span className="icon-btn-content">
                              <Download size={14} /> File
                            </span>
                          </a>
                        )}
                        {user.role === "reviewer" && (
                          <button
                            onClick={() =>
                              setOpenReviewId(isReviewOpen ? null : item._id)
                            }
                          >
                            <span className="icon-btn-content">
                              <CheckCircle2 size={14} /> {isReviewOpen ? "Cancel" : "Review"}
                            </span>
                          </button>
                        )}
                        {user.role === "admin" && (
                          <button
                            className="btn-danger"
                            onClick={() => handleDeleteContent(item._id)}
                          >
                            <span className="icon-btn-content">
                              <Trash2 size={13} /> Delete
                            </span>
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
