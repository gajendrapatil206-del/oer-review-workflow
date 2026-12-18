import { useEffect, useRef, useState } from "react";
import axios from "axios";
import {
  Atom,
  Bookmark,
  BookOpen,
  Briefcase,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Dna,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FlaskConical,
  LayoutDashboard,
  Library,
  LogIn,
  LogOut,
  Search,
  Sparkles,
  ThumbsUp,
  Trash2,
  UploadCloud,
  Users,
  Wrench,
  X,
} from "lucide-react";

const SERVER_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";
const API_BASE = `${SERVER_BASE}/api`;
const STATUSES = ["All", "Pending", "Under Review", "Approved", "Revision Requested"];
const LEVELS = ["All Levels", "Beginner", "Intermediate", "Advanced"];

function getCategoryStyle(category) {
  const map = {
    "Computer Science": { cls: "cover-cs", Icon: Cpu },
    Physics: { cls: "cover-physics", Icon: Atom },
    Mathematics: { cls: "cover-math", Icon: Calculator },
    Chemistry: { cls: "cover-chem", Icon: FlaskConical },
    Biology: { cls: "cover-bio", Icon: Dna },
    Engineering: { cls: "cover-eng", Icon: Wrench },
    Humanities: { cls: "cover-hum", Icon: BookOpen },
    "Business & Economics": { cls: "cover-biz", Icon: Briefcase },
  };
  return map[category] || { cls: "cover-gen", Icon: FileText };
}

function getFileExt(item) {
  const name = (item.fileName || "").toLowerCase();
  if (name.endsWith(".pdf")) return { label: "PDF", cls: "pdf" };
  if (name.endsWith(".doc") || name.endsWith(".docx")) return { label: "DOC", cls: "doc" };
  if (name.endsWith(".ppt") || name.endsWith(".pptx")) return { label: "PPT", cls: "ppt" };
  return { label: "LINK", cls: "link" };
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

  // Public Library State
  const [approvedItems, setApprovedItems] = useState([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [levelFilter, setLevelFilter] = useState("All Levels");
  const [selectedItem, setSelectedItem] = useState(null);
  const [pdfPreviewItem, setPdfPreviewItem] = useState(null);

  const [upvotedIds, setUpvotedIds] = useState(() => {
    const saved = localStorage.getItem("upvotedIds");
    return saved ? JSON.parse(saved) : [];
  });
  const [copiedId, setCopiedId] = useState(null);

  // Logged-in Dashboard State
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
      if (res.data.length > 0) {
        setSelectedItem((prev) => prev || res.data[0]);
      }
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
      // silent
    }
  };

  const handleCopyCitation = (item) => {
    const year = new Date(item.createdAt || Date.now()).getFullYear();
    const citation = `${item.authorName} (${year}). ${item.title} [${item.aiCategory || item.subject} Open Educational Resource]. OpenReview.`;
    navigator.clipboard.writeText(citation);
    setCopiedId(item._id);
    setTimeout(() => setCopiedId(null), 2000);
  };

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
      setSuccess(`Uploaded and sorted into "${res.data.aiCategory}" (${res.data.aiLevel}) by Gemini AI.`);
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

  // ---------- LOGIN SCREEN ----------
  if (!token && showLogin) {
    return (
      <div className="login-wrap">
        <div className="login-card">
          <div className="brand-wrap" style={{ paddingLeft: 0 }}>
            <span className="brand-icon">
              <BookOpen size={18} />
            </span>
            <span className="brand-name">OpenReview</span>
          </div>
          <h2 style={{ fontSize: "1.35rem", marginBottom: "0.25rem" }}>Staff Sign In</h2>
          <p style={{ color: "var(--text-muted)", fontSize: "0.88rem", marginBottom: "1rem" }}>
            Enter the permanent User ID and password issued by your Admin.
          </p>
          {error && <div className="alert-err" style={{ marginBottom: "0.75rem" }}>{error}</div>}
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
            <button type="submit" className="btn btn-full">
              <LogIn size={16} /> Log In
            </button>
            <button
              type="button"
              className="btn btn-outline btn-full"
              onClick={() => {
                setShowLogin(false);
                setError("");
              }}
            >
              Back to Public Library
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ---------- PUBLIC DIGITAL LIBRARY (3-PANE LAYOUT) ----------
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

    const totalDownloads = approvedItems.reduce((sum, i) => sum + (i.downloads || 0), 0);
    const activeDetail =
      selectedItem && approvedItems.some((i) => i._id === selectedItem._id)
        ? selectedItem
        : filteredApproved[0] || null;

    return (
      <div className="app-shell">
        {/* LEFT SIDEBAR */}
        <aside className="sidebar">
          <div>
            <div className="brand-wrap">
              <span className="brand-icon">
                <BookOpen size={18} />
              </span>
              <span className="brand-name">OpenReview</span>
            </div>
            <div className="nav-list">
              <button
                className={`nav-item ${categoryFilter === "All" ? "active" : ""}`}
                onClick={() => setCategoryFilter("All")}
              >
                <Library size={18} /> Public Library
              </button>
              {categories.slice(1, 6).map((cat) => {
                const { Icon } = getCategoryStyle(cat);
                return (
                  <button
                    key={cat}
                    className={`nav-item ${categoryFilter === cat ? "active" : ""}`}
                    onClick={() => setCategoryFilter(cat)}
                  >
                    <Icon size={17} /> {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <button className="btn btn-full" onClick={() => setShowLogin(true)}>
            <LogIn size={16} /> Staff Login
          </button>
        </aside>

        {/* CENTER CONTENT */}
        <main className="main-area">
          <div className="topbar">
            <div className="search-wrap">
              <Search size={16} />
              <input
                placeholder="Search verified study notes, subjects, or authors..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="compact-select"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
            >
              {LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          {/* KPI STRIP */}
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-icon blue">
                <BookOpen size={20} />
              </div>
              <div>
                <div className="kpi-label">Approved Resources</div>
                <div className="kpi-value">{approvedItems.length}</div>
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-icon purple">
                <Sparkles size={20} />
              </div>
              <div>
                <div className="kpi-label">AI-Sorted Subjects</div>
                <div className="kpi-value">{Math.max(categories.length - 1, 0)}</div>
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-icon green">
                <Download size={20} />
              </div>
              <div>
                <div className="kpi-label">Total Downloads</div>
                <div className="kpi-value">{totalDownloads}</div>
              </div>
            </div>
          </div>

          {error && <div className="alert-err">{error}</div>}

          {/* BOOK COVER LIBRARY */}
          <section className="surface">
            <div className="section-head">
              <h2 className="section-title">Browse Peer-Reviewed Library</h2>
              <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                Click any cover to inspect or download
              </span>
            </div>

            <div className="pill-row">
              {categories.map((cat) => {
                const { Icon } = getCategoryStyle(cat);
                return (
                  <button
                    key={cat}
                    className={`cat-pill ${categoryFilter === cat ? "active" : ""}`}
                    onClick={() => setCategoryFilter(cat)}
                  >
                    {cat !== "All" && <Icon size={14} />} {cat}
                  </button>
                );
              })}
            </div>

            {filteredApproved.length === 0 ? (
              <p style={{ color: "var(--text-muted)", padding: "1.5rem 0" }}>
                No approved resources match your filter yet.
              </p>
            ) : (
              <div className="book-grid">
                {filteredApproved.map((item) => {
                  const cat = item.aiCategory || item.subject || "General";
                  const { cls, Icon } = getCategoryStyle(cat);
                  const ext = getFileExt(item);
                  const isSelected = activeDetail?._id === item._id;
                  return (
                    <div
                      key={item._id}
                      className={`book-card ${isSelected ? "selected" : ""}`}
                      onClick={() => setSelectedItem(item)}
                    >
                      <div className={`book-cover ${cls}`}>
                        <div className="cover-top">
                          <span className="file-ext-tag">{ext.label}</span>
                          <Bookmark size={16} />
                        </div>
                        <div>
                          <Icon size={22} style={{ marginBottom: "0.4rem", opacity: 0.9 }} />
                          <div className="cover-title">{item.title}</div>
                        </div>
                        <div className="cover-sub">{item.aiLevel || "Intermediate"}</div>
                      </div>
                      <div className="book-meta">
                        <div className="book-title">{item.title}</div>
                        <div className="book-author">
                          <span>{item.authorName}</span>
                          <span>👍 {item.helpfulCount || 0}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </main>

        {/* RIGHT DETAILS PANEL (like Screenshot 1) */}
        <aside className="right-panel">
          <h3 className="section-title" style={{ marginBottom: "1rem" }}>
            Details
          </h3>
          {!activeDetail ? (
            <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
              Select a resource cover to view its AI summary, tags, and download link.
            </p>
          ) : (
            (() => {
              const cat = activeDetail.aiCategory || activeDetail.subject || "General";
              const { cls, Icon } = getCategoryStyle(cat);
              const ext = getFileExt(activeDetail);
              const isUpvoted = upvotedIds.includes(activeDetail._id);
              const isPdf = activeDetail.fileName?.toLowerCase().endsWith(".pdf");
              return (
                <>
                  <div className={`book-cover large ${cls}`}>
                    <div className="cover-top">
                      <span className="file-ext-tag">{ext.label}</span>
                      <Bookmark size={16} />
                    </div>
                    <div>
                      <Icon size={26} style={{ marginBottom: "0.4rem" }} />
                      <div className="cover-title">{activeDetail.title}</div>
                    </div>
                    <div className="cover-sub">{cat}</div>
                  </div>

                  <h3 style={{ textAlign: "center", fontSize: "1.05rem" }}>
                    {activeDetail.title}
                  </h3>
                  <p style={{ textAlign: "center", fontSize: "0.84rem", color: "var(--text-muted)" }}>
                    {activeDetail.authorName}
                  </p>

                  <div className="detail-stats">
                    <div>
                      <div className="detail-stat-label">Level</div>
                      <div className="detail-stat-val">{activeDetail.aiLevel || "Intermediate"}</div>
                    </div>
                    <div>
                      <div className="detail-stat-label">Downloads</div>
                      <div className="detail-stat-val">{activeDetail.downloads || 0}</div>
                    </div>
                  </div>

                  <p style={{ fontSize: "0.86rem", color: "var(--text-muted)" }}>
                    {activeDetail.description}
                  </p>

                  {activeDetail.aiSummary && (
                    <div className="ai-box">
                      <div style={{ display: "flex", alignItems: "center", gap: "0.35rem", fontWeight: 700, marginBottom: "0.25rem" }}>
                        <Sparkles size={14} /> AI Summary
                      </div>
                      {activeDetail.aiSummary}
                    </div>
                  )}

                  {Array.isArray(activeDetail.aiTags) && activeDetail.aiTags.length > 0 && (
                    <div className="tag-row">
                      {activeDetail.aiTags.map((tag, idx) => (
                        <span className="tag" key={idx}>
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <div style={{ display: "grid", gap: "0.55rem", marginTop: "auto" }}>
                    {activeDetail.fileUrl && (
                      <a
                        className="btn btn-full"
                        href={`${SERVER_BASE}${activeDetail.fileUrl}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Download size={16} /> Download {ext.label}
                      </a>
                    )}
                    {isPdf && activeDetail.fileUrl && (
                      <button
                        className="btn btn-outline btn-full"
                        onClick={() => setPdfPreviewItem(activeDetail)}
                      >
                        <Eye size={16} /> Preview PDF
                      </button>
                    )}
                    {activeDetail.resourceUrl && (
                      <a
                        className="btn btn-outline btn-full"
                        href={activeDetail.resourceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <ExternalLink size={16} /> Open External Link
                      </a>
                    )}
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
                      <button
                        className="btn btn-outline"
                        onClick={() => handleUpvote(activeDetail._id)}
                        disabled={isUpvoted}
                      >
                        <ThumbsUp size={14} /> {activeDetail.helpfulCount || 0}
                      </button>
                      <button
                        className="btn btn-outline"
                        onClick={() => handleCopyCitation(activeDetail)}
                      >
                        {copiedId === activeDetail._id ? <Check size={14} /> : <Copy size={14} />}
                        {copiedId === activeDetail._id ? "Copied" : "Cite"}
                      </button>
                    </div>
                  </div>
                </>
              );
            })()
          )}
        </aside>

        {/* INLINE PDF PREVIEW MODAL */}
        {pdfPreviewItem && (
          <div className="modal-backdrop" onClick={() => setPdfPreviewItem(null)}>
            <div className="modal-box" onClick={(e) => e.stopPropagation()}>
              <div className="section-head" style={{ marginBottom: 0 }}>
                <h3 className="section-title">{pdfPreviewItem.title}</h3>
                <button
                  className="btn btn-outline"
                  aria-label="Close preview"
                  onClick={() => setPdfPreviewItem(null)}
                >
                  <X size={16} /> Close
                </button>
              </div>
              <iframe
                className="pdf-frame"
                src={`${SERVER_BASE}${pdfPreviewItem.fileUrl}`}
                title={pdfPreviewItem.title}
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---------- LOGGED-IN EDTECH ROLE DASHBOARD ----------
  const visibleItems =
    filter === "All" ? items : items.filter((item) => item.status === filter);
  const pendingCount = items.filter((i) => i.status === "Pending").length;
  const approvedCount = items.filter((i) => i.status === "Approved").length;
  const initials = (user.name || "U")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="app-shell">
      {/* LEFT SIDEBAR */}
      <aside className="sidebar">
        <div>
          <div className="brand-wrap">
            <span className="brand-icon">
              <BookOpen size={18} />
            </span>
            <span className="brand-name">OpenReview</span>
          </div>
          <div className="nav-list">
            <button
              className={`nav-item ${activeTab === "submissions" ? "active" : ""}`}
              onClick={() => setActiveTab("submissions")}
            >
              <LayoutDashboard size={18} /> Submissions
            </button>
            {user.role === "contributor" && (
              <button
                className={`nav-item ${activeTab === "submit" ? "active" : ""}`}
                onClick={() => setActiveTab("submit")}
              >
                <UploadCloud size={18} /> Upload Files
              </button>
            )}
            {user.role === "admin" && (
              <button
                className={`nav-item ${activeTab === "users" ? "active" : ""}`}
                onClick={() => setActiveTab("users")}
              >
                <Users size={18} /> Accounts
              </button>
            )}
          </div>
        </div>

        <button className="btn btn-outline btn-full" onClick={handleLogout}>
          <LogOut size={16} /> Log Out
        </button>
      </aside>

      {/* CENTER DASHBOARD */}
      <main className="main-area">
        <div className="topbar">
          <div>
            <h2 style={{ fontSize: "1.15rem" }}>
              {user.role.charAt(0).toUpperCase() + user.role.slice(1)} Dashboard
            </h2>
          </div>
          {user.role === "admin" && (
            <button
              className="btn"
              onClick={handleAiSortAll}
              disabled={sortingAll}
            >
              <Sparkles size={15} /> {sortingAll ? "Sorting..." : "AI Sort All"}
            </button>
          )}
        </div>

        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-icon blue">
              <FileText size={20} />
            </div>
            <div>
              <div className="kpi-label">Total Submissions</div>
              <div className="kpi-value">{items.length}</div>
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon purple">
              <Sparkles size={20} />
            </div>
            <div>
              <div className="kpi-label">Pending Review</div>
              <div className="kpi-value">{pendingCount}</div>
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon green">
              <CheckCircle2 size={20} />
            </div>
            <div>
              <div className="kpi-label">Approved Live</div>
              <div className="kpi-value">{approvedCount}</div>
            </div>
          </div>
        </div>

        {error && <div className="alert-err">{error}</div>}
        {success && <div className="alert-ok">{success}</div>}

        {/* CONTRIBUTOR UPLOAD VIEW (with Dropzone like Screenshot 3) */}
        {user.role === "contributor" && activeTab === "submit" && (
          <section className="surface">
            <h3 className="section-title" style={{ marginBottom: "0.75rem" }}>
              Upload Educational Resource
            </h3>
            <form className="form-grid" onSubmit={handleContentSubmit}>
              <div
                className="dropzone"
                onClick={() => fileInputRef.current?.click()}
              >
                <UploadCloud size={28} color="#2563EB" style={{ marginBottom: "0.4rem" }} />
                <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>
                  {selectedFile ? selectedFile.name : "Click to choose PDF, DOC, DOCX, PPT, or PPTX"}
                </div>
                <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                  Saved permanently in MongoDB & auto-sorted by Gemini AI (max 10 MB)
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.ppt,.pptx"
                  style={{ display: "none" }}
                  onChange={(e) => setSelectedFile(e.target.files[0] || null)}
                />
              </div>

              <input
                placeholder="Resource Title"
                value={contentForm.title}
                onChange={(e) => setContentForm({ ...contentForm, title: e.target.value })}
                required
              />
              <input
                placeholder="Subject (e.g., Computer Science, Physics)"
                value={contentForm.subject}
                onChange={(e) => setContentForm({ ...contentForm, subject: e.target.value })}
                required
              />
              <input
                placeholder="External Link (optional)"
                value={contentForm.resourceUrl}
                onChange={(e) => setContentForm({ ...contentForm, resourceUrl: e.target.value })}
              />
              <textarea
                rows="3"
                placeholder="Short description of what students will learn"
                value={contentForm.description}
                onChange={(e) => setContentForm({ ...contentForm, description: e.target.value })}
                required
              />
              <button type="submit" className="btn" disabled={submitting}>
                <UploadCloud size={16} />
                {submitting ? "Uploading & Sorting with AI..." : "Submit for Review"}
              </button>
            </form>
          </section>
        )}

        {/* ADMIN MANAGE ACCOUNTS VIEW */}
        {user.role === "admin" && activeTab === "users" && (
          <section className="surface">
            <h3 className="section-title">Create Permanent Account</h3>
            <form className="form-grid" onSubmit={handleCreateUser} style={{ marginBottom: "1.5rem" }}>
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
              <button type="submit" className="btn">Create Permanent Account</button>
            </form>

            <h3 className="section-title" style={{ marginBottom: "0.5rem" }}>
              Registered Accounts ({users.length})
            </h3>
            {users.map((u) => (
              <div className="file-row" key={u._id}>
                <div>
                  <strong>{u.name}</strong> · <code>{u.userId}</code>{" "}
                  <span className="tag">{u.role}</span>
                </div>
                {u.role !== "admin" && (
                  <button className="btn btn-danger" onClick={() => handleDeleteUser(u._id)}>
                    <Trash2 size={14} /> Remove
                  </button>
                )}
              </div>
            ))}
          </section>
        )}

        {/* RECENT FILES / SUBMISSIONS TABLE */}
        {activeTab === "submissions" && (
          <section className="surface">
            <div className="section-head">
              <h3 className="section-title">Recent Files & Submissions</h3>
              <div className="pill-row" style={{ marginBottom: 0 }}>
                {STATUSES.map((st) => (
                  <button
                    key={st}
                    className={`cat-pill ${filter === st ? "active" : ""}`}
                    onClick={() => setFilter(st)}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {visibleItems.length === 0 ? (
              <p style={{ color: "var(--text-muted)", padding: "1rem 0" }}>No submissions found.</p>
            ) : (
              visibleItems.map((item) => {
                const ext = getFileExt(item);
                const currentReview = reviewInputs[item._id] || {};
                const isReviewOpen = openReviewId === item._id;
                return (
                  <div className="file-row" key={item._id}>
                    <div className="file-row-left">
                      <div className={`file-type-icon ${ext.cls}`}>{ext.label}</div>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: "0.92rem" }}>{item.title}</div>
                        <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                          {item.authorName} · {item.aiCategory || item.subject} ·{" "}
                          {item.aiLevel || "Intermediate"}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                      <span className={`status-badge ${item.status}`}>{item.status}</span>
                      {item.fileUrl && (
                        <a
                          className="btn btn-outline"
                          href={`${SERVER_BASE}${item.fileUrl}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <Download size={14} /> File
                        </a>
                      )}
                      {user.role === "reviewer" && (
                        <button
                          className="btn"
                          onClick={() => setOpenReviewId(isReviewOpen ? null : item._id)}
                        >
                          {isReviewOpen ? "Cancel" : "Review"}
                        </button>
                      )}
                      {user.role === "admin" && (
                        <button
                          className="btn btn-danger"
                          onClick={() => handleDeleteContent(item._id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>

                    {item.reviews.length > 0 && (
                      <div className="review-chip">
                        <strong>Latest Review ({item.reviews[item.reviews.length - 1].reviewerName}):</strong>{" "}
                        {item.reviews[item.reviews.length - 1].comment}
                      </div>
                    )}

                    {user.role === "reviewer" && isReviewOpen && (
                      <form
                        className="form-grid"
                        style={{ width: "100%" }}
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
                          placeholder="Write your review feedback..."
                          value={currentReview.comment || ""}
                          onChange={(e) =>
                            setReviewInputs({
                              ...reviewInputs,
                              [item._id]: { ...currentReview, comment: e.target.value },
                            })
                          }
                          required
                        />
                        <button type="submit" className="btn">Save Review</button>
                      </form>
                    )}
                  </div>
                );
              })
            )}
          </section>
        )}
      </main>

      {/* RIGHT PROFILE PANEL (like Screenshot 2) */}
      <aside className="right-panel">
        <h3 className="section-title" style={{ marginBottom: "0.75rem" }}>
          Profile
        </h3>
        <div className="profile-avatar">{initials}</div>
        <h3 style={{ textAlign: "center", fontSize: "1.05rem" }}>{user.name}</h3>
        <p style={{ textAlign: "center", fontSize: "0.82rem", color: "var(--text-muted)" }}>
          {user.role.toUpperCase()} · {user.userId}
        </p>

        <div className="detail-stats">
          <div>
            <div className="detail-stat-label">Approved</div>
            <div className="detail-stat-val">{approvedCount}</div>
          </div>
          <div>
            <div className="detail-stat-label">Pending</div>
            <div className="detail-stat-val">{pendingCount}</div>
          </div>
        </div>

        <div className="ai-box">
          <div style={{ fontWeight: 700, marginBottom: "0.25rem" }}>Workflow Tip</div>
          {user.role === "admin" && "Use Accounts to issue permanent Contributor & Reviewer logins, or click AI Sort All."}
          {user.role === "contributor" && "Upload PDF, DOCX, or PPTX files—Gemini AI automatically sorts and summarizes them."}
          {user.role === "reviewer" && "Open each file, verify its educational quality, and mark it Approved to publish."}
        </div>
      </aside>
    </div>
  );
}
