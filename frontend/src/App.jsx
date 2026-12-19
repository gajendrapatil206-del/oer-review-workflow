import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  BookOpen,
  Search,
  Sparkles,
  Download,
  ThumbsUp,
  Copy,
  Check,
  Eye,
  Upload,
  ShieldCheck,
  Users,
  UserPlus,
  Mail,
  LogIn,
  LogOut,
  X,
  FileText,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Trash2,
  ChevronDown,
  FolderOpen,
} from "lucide-react";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "");

function getAuthorName(item) {
  if (item?.authorName) return item.authorName;
  if (typeof item?.submittedBy === "object") {
    return item.submittedBy?.name || item.submittedBy?.userId || "Contributor";
  }
  return item?.submittedBy || "OpenReview Contributor";
}

function getLatestReview(item) {
  if (Array.isArray(item?.reviews) && item.reviews.length > 0) {
    return item.reviews[item.reviews.length - 1];
  }
  return null;
}

function getFileExt(item) {
  const name = item?.fileName || item?.originalName || "";
  const parts = name.split(".");
  return parts.length > 1 ? parts.pop().toUpperCase() : "DOC";
}

function isPdf(item) {
  return (
    getFileExt(item) === "PDF" ||
    (item?.fileMimeType || "").toLowerCase().includes("pdf")
  );
}

function getErrMsg(err, fallback) {
  return err?.response?.data?.error || err?.response?.data?.message || fallback;
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem("token") || "");
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState("library");
  const [publicItems, setPublicItems] = useState([]);
  const [staffItems, setStaffItems] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [accessRequests, setAccessRequests] = useState([]);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedLevel, setSelectedLevel] = useState("All");

  // Interactive states
  const [copiedId, setCopiedId] = useState("");
  const [previewItem, setPreviewItem] = useState(null);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showRequestModal, setShowRequestModal] = useState(false);

  // Login form
  const [loginUserId, setLoginUserId] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  // Public Access Request form
  const [reqName, setReqName] = useState("");
  const [reqEmail, setReqEmail] = useState("");
  const [reqRole, setReqRole] = useState("contributor");
  const [reqDepartment, setReqDepartment] = useState("");
  const [reqReason, setReqReason] = useState("");
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqError, setReqError] = useState("");

  // Upload form
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  // Reviewer notes per item
  const [reviewNotesMap, setReviewNotesMap] = useState({});

  // Admin create user form
  const [newUserId, setNewUserId] = useState("");
  const [newUserName, setNewUserName] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserRole, setNewUserRole] = useState("contributor");
  const [activeRequest, setActiveRequest] = useState(null);
  const [createdCreds, setCreatedCreds] = useState(null);
  const [aiSortingAll, setAiSortingAll] = useState(false);

  const authHeaders = useMemo(
    () => (token ? { Authorization: `Bearer ${token}` } : {}),
    [token]
  );

  const pendingRequestCount = useMemo(
    () => accessRequests.filter((r) => r.status === "Pending").length,
    [accessRequests]
  );

  const fetchPublicContents = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await axios.get(`${API_BASE}/api/contents/approved`);
      setPublicItems(Array.isArray(res.data) ? res.data : []);
    } catch {
      setErrorMsg(
        "Could not load resources. The backend server may be waking up or restarting."
      );
    } finally {
      setLoading(false);
    }
  };

  const fetchStaffContents = async () => {
    if (!token) return;
    try {
      const res = await axios.get(`${API_BASE}/api/contents`, {
        headers: authHeaders,
      });
      setStaffItems(Array.isArray(res.data) ? res.data : []);
    } catch {
      // ignore
    }
  };

  const fetchUsers = async () => {
    if (!token || user?.role !== "admin") return;
    try {
      const res = await axios.get(`${API_BASE}/api/auth/users`, {
        headers: authHeaders,
      });
      setUsersList(Array.isArray(res.data) ? res.data : []);
    } catch {
      // ignore
    }
  };

  const fetchAccessRequests = async () => {
    if (!token || user?.role !== "admin") return;
    try {
      const res = await axios.get(`${API_BASE}/api/access-requests`, {
        headers: authHeaders,
      });
      setAccessRequests(Array.isArray(res.data) ? res.data : []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchPublicContents();
  }, []);

  useEffect(() => {
    if (token && user) {
      fetchStaffContents();
      if (user.role === "admin") {
        fetchUsers();
        fetchAccessRequests();
      }
    } else {
      setStaffItems([]);
      setUsersList([]);
      setAccessRequests([]);
      setActiveTab("library");
    }
  }, [token, user]);

  // Derived stats & categories
  const categories = useMemo(() => {
    const set = new Set();
    publicItems.forEach((item) => {
      if (item.aiCategory) set.add(item.aiCategory);
      else if (item.subject) set.add(item.subject);
    });
    return ["All", ...Array.from(set).sort()];
  }, [publicItems]);

  const totalDownloads = useMemo(
    () => publicItems.reduce((sum, item) => sum + (item.downloads || 0), 0),
    [publicItems]
  );

  const filteredPublic = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publicItems.filter((item) => {
      const cat = item.aiCategory || item.subject || "";
      const matchesCat = selectedCategory === "All" || cat === selectedCategory;
      const matchesLevel =
        selectedLevel === "All" || item.aiLevel === selectedLevel;
      const matchesQuery =
        !q ||
        (item.title || "").toLowerCase().includes(q) ||
        (item.subject || "").toLowerCase().includes(q) ||
        (item.description || "").toLowerCase().includes(q) ||
        (item.aiSummary || "").toLowerCase().includes(q) ||
        getAuthorName(item).toLowerCase().includes(q) ||
        (item.aiTags || []).some((t) => t.toLowerCase().includes(q));
      return matchesCat && matchesLevel && matchesQuery;
    });
  }, [publicItems, selectedCategory, selectedLevel, searchQuery]);

  // Handlers
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError("");
    try {
      const res = await axios.post(`${API_BASE}/api/auth/login`, {
        userId: loginUserId.trim(),
        password: loginPassword,
      });
      localStorage.setItem("token", res.data.token);
      localStorage.setItem("user", JSON.stringify(res.data.user));
      setToken(res.data.token);
      setUser(res.data.user);
      setShowLoginModal(false);
      setLoginUserId("");
      setLoginPassword("");
      setSuccessMsg(`Signed in as ${res.data.user.name} (${res.data.user.role}).`);
    } catch (err) {
      setLoginError(getErrMsg(err, "Invalid credentials."));
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken("");
    setUser(null);
    setCreatedCreds(null);
    setActiveRequest(null);
    setActiveTab("library");
    setSuccessMsg("Signed out.");
  };

  const handleAccessRequestSubmit = async (e) => {
    e.preventDefault();
    setReqError("");
    setReqSubmitting(true);
    try {
      await axios.post(`${API_BASE}/api/access-requests`, {
        name: reqName.trim(),
        email: reqEmail.trim(),
        requestedRole: reqRole,
        department: reqDepartment.trim(),
        reason: reqReason.trim(),
      });
      setShowRequestModal(false);
      setReqName("");
      setReqEmail("");
      setReqRole("contributor");
      setReqDepartment("");
      setReqReason("");
      setSuccessMsg(
        "Access request submitted! The Admin will review it and email your User ID and password."
      );
    } catch (err) {
      setReqError(getErrMsg(err, "Could not submit request. Please try again."));
    } finally {
      setReqSubmitting(false);
    }
  };

  const handleUseRequestInForm = (reqItem) => {
    const cleanFirst = (reqItem.name || "user")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 8);
    const prefix = reqItem.requestedRole === "reviewer" ? "rev_" : "con_";
    setNewUserId(`${prefix}${cleanFirst}`);
    setNewUserName(reqItem.name);
    setNewUserRole(reqItem.requestedRole);
    setNewUserPassword("");
    setActiveRequest(reqItem);
    setCreatedCreds(null);
  };

  const handleUpdateRequestStatus = async (id, status) => {
    try {
      await axios.patch(
        `${API_BASE}/api/access-requests/${id}`,
        { status },
        { headers: authHeaders }
      );
      fetchAccessRequests();
    } catch (err) {
      setErrorMsg(getErrMsg(err, "Could not update request."));
    }
  };

  const handleDeleteRequest = async (id) => {
    try {
      await axios.delete(`${API_BASE}/api/access-requests/${id}`, {
        headers: authHeaders,
      });
      fetchAccessRequests();
    } catch (err) {
      setErrorMsg(getErrMsg(err, "Could not delete request."));
    }
  };

  const handleHelpful = async (id) => {
    try {
      const res = await axios.post(`${API_BASE}/api/contents/${id}/helpful`);
      const nextCount = res.data?.helpfulCount;
      setPublicItems((prev) =>
        prev.map((item) =>
          item._id === id
            ? {
                ...item,
                helpfulCount:
                  typeof nextCount === "number"
                    ? nextCount
                    : (item.helpfulCount || 0) + 1,
              }
            : item
        )
      );
    } catch {
      setErrorMsg("Could not record helpful vote right now.");
    }
  };

  const handleCopyCitation = (item) => {
    const year = item.createdAt
      ? new Date(item.createdAt).getFullYear()
      : new Date().getFullYear();
    const citation = `${getAuthorName(item)} (${year}). ${item.title}. OpenReview Educational Repository.`;
    navigator.clipboard?.writeText(citation);
    setCopiedId(item._id);
    setTimeout(() => setCopiedId(""), 2000);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      setErrorMsg("Please select a PDF, DOC, DOCX, PPT, or PPTX file.");
      return;
    }
    setUploading(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const formData = new FormData();
      formData.append("title", title);
      formData.append("subject", subject);
      formData.append("description", description);
      formData.append("file", file);

      await axios.post(`${API_BASE}/api/contents`, formData, {
        headers: { ...authHeaders, "Content-Type": "multipart/form-data" },
      });
      setTitle("");
      setSubject("");
      setDescription("");
      setFile(null);
      setSuccessMsg("Resource uploaded and auto-sorted with Gemini AI.");
      fetchStaffContents();
      fetchPublicContents();
    } catch (err) {
      setErrorMsg(getErrMsg(err, "Upload failed."));
    } finally {
      setUploading(false);
    }
  };

  const handleReviewStatus = async (id, decision) => {
    setErrorMsg("");
    setSuccessMsg("");
    const comment =
      (reviewNotesMap[id] || "").trim() ||
      (decision === "Approved"
        ? "Approved by reviewer."
        : "Revision requested by reviewer.");
    try {
      await axios.post(
        `${API_BASE}/api/contents/${id}/review`,
        { decision, comment },
        { headers: authHeaders }
      );
      setReviewNotesMap((prev) => ({ ...prev, [id]: "" }));
      setSuccessMsg(`Submission marked as ${decision}.`);
      fetchStaffContents();
      fetchPublicContents();
    } catch (err) {
      setErrorMsg(getErrMsg(err, "Could not update status."));
    }
  };

  const handleDeleteContent = async (id) => {
    setErrorMsg("");
    try {
      await axios.delete(`${API_BASE}/api/contents/${id}`, {
        headers: authHeaders,
      });
      setSuccessMsg("Submission deleted.");
      fetchStaffContents();
      fetchPublicContents();
    } catch (err) {
      setErrorMsg(getErrMsg(err, "Could not delete item."));
    }
  };

  const handleAiSortAll = async () => {
    setAiSortingAll(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const res = await axios.post(
        `${API_BASE}/api/contents/ai-sort-all`,
        {},
        { headers: authHeaders }
      );
      setSuccessMsg(res.data?.message || "Gemini AI re-sorted all resources.");
      fetchStaffContents();
      fetchPublicContents();
    } catch (err) {
      setErrorMsg(getErrMsg(err, "AI Sort All failed."));
    } finally {
      setAiSortingAll(false);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    const payload = {
      userId: newUserId.trim(),
      name: newUserName.trim(),
      password: newUserPassword,
      role: newUserRole,
    };
    try {
      await axios.post(`${API_BASE}/api/auth/users`, payload, {
        headers: authHeaders,
      });

      if (activeRequest?._id) {
        await axios.patch(
          `${API_BASE}/api/access-requests/${activeRequest._id}`,
          { status: "Approved" },
          { headers: authHeaders }
        );
        setCreatedCreds({
          ...payload,
          email: activeRequest.email,
        });
        setActiveRequest(null);
        fetchAccessRequests();
      } else {
        setCreatedCreds({ ...payload, email: "" });
      }

      setNewUserId("");
      setNewUserName("");
      setNewUserPassword("");
      setSuccessMsg("Staff account created.");
      fetchUsers();
    } catch (err) {
      setErrorMsg(getErrMsg(err, "Could not create account."));
    }
  };

  const handleDeleteUser = async (id) => {
    try {
      await axios.delete(`${API_BASE}/api/auth/users/${id}`, {
        headers: authHeaders,
      });
      setSuccessMsg("Account removed.");
      fetchUsers();
    } catch (err) {
      setErrorMsg(getErrMsg(err, "Could not delete account."));
    }
  };

  const renderStatusBadge = (status) => {
    if (status === "Approved") {
      return (
        <span className="badge badge-emerald">
          <CheckCircle2 size={13} /> Approved
        </span>
      );
    }
    if (
      status === "Revision Requested" ||
      status === "Rejected" ||
      status === "Dismissed"
    ) {
      return (
        <span className="badge badge-danger">
          <XCircle size={13} /> {status}
        </span>
      );
    }
    return (
      <span className="badge badge-amber">
        <Clock size={13} /> {status || "Pending"}
      </span>
    );
  };

  return (
    <div className="page-shell">
      {/* Top Navigation */}
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <BookOpen size={20} />
            </span>
            <span>OpenReview</span>
          </div>

          <div className="nav-actions">
            {user ? (
              <>
                <span className="user-pill">
                  <ShieldCheck size={15} />
                  {user.name} · {user.role}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleLogout}
                >
                  <LogOut size={15} /> Logout
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowRequestModal(true)}
                >
                  <UserPlus size={16} /> Request Access
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setShowLoginModal(true)}
                >
                  <LogIn size={16} /> Staff Login
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="hero">
        <div className="hero-inner">
          <div>
            <div className="hero-eyebrow">
              <Sparkles size={14} /> Peer-Reviewed &amp; AI-Organized OER Library
            </div>
            <h1>Open Educational Resources, Verified by Reviewers.</h1>
            <p>
              Browse approved study notes, slides, and lecture guides categorized
              by subject and difficulty level, with inline PDF preview and
              instant citations.
            </p>

            <div className="search-bar">
              <div className="search-input-wrap">
                <Search size={17} />
                <input
                  type="text"
                  className="search-input"
                  placeholder="Search study notes, subjects, tags, or authors..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="Search approved resources"
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="clear-search-btn"
                    aria-label="Clear search"
                    onClick={() => setSearchQuery("")}
                  >
                    <X size={15} />
                  </button>
                )}
              </div>

              <select
                className="level-select"
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value)}
                aria-label="Filter by difficulty level"
              >
                <option value="All">All Levels</option>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div className="hero-stats">
            <div className="stat-card">
              <div className="stat-card-top">
                <span className="stat-icon indigo" aria-hidden="true">
                  <BookOpen size={18} />
                </span>
              </div>
              <div className="stat-value">{publicItems.length}</div>
              <div className="stat-label">Approved Resources</div>
            </div>

            <div className="stat-card">
              <div className="stat-card-top">
                <span className="stat-icon amber" aria-hidden="true">
                  <Sparkles size={18} />
                </span>
              </div>
              <div className="stat-value">{Math.max(0, categories.length - 1)}</div>
              <div className="stat-label">AI-Sorted Subjects</div>
            </div>

            <div className="stat-card">
              <div className="stat-card-top">
                <span className="stat-icon emerald" aria-hidden="true">
                  <Download size={18} />
                </span>
              </div>
              <div className="stat-value">{totalDownloads}</div>
              <div className="stat-label">Total Downloads</div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="main-content">
        {errorMsg && (
          <div className="alert alert-error" role="alert">
            <span>{errorMsg}</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={fetchPublicContents}
            >
              <RefreshCw size={14} /> Retry
            </button>
          </div>
        )}

        {successMsg && (
          <div className="alert alert-success" role="status">
            <span>{successMsg}</span>
            <button
              type="button"
              className="icon-btn"
              aria-label="Dismiss notification"
              onClick={() => setSuccessMsg("")}
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* Staff Workspace Tabs */}
        {user && (
          <div
            className="workspace-tabs"
            role="tablist"
            aria-label="Workspace sections"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "library"}
              className="workspace-tab"
              onClick={() => setActiveTab("library")}
            >
              <FolderOpen size={16} /> Public Library
            </button>

            {user.role === "contributor" && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "upload"}
                className="workspace-tab"
                onClick={() => setActiveTab("upload")}
              >
                <Upload size={16} /> Submit Resource
              </button>
            )}

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "queue"}
              className="workspace-tab"
              onClick={() => setActiveTab("queue")}
            >
              <ShieldCheck size={16} />
              {user.role === "contributor"
                ? "Submissions"
                : user.role === "admin"
                ? "All Submissions"
                : "Review Queue"}
            </button>

            {user.role === "admin" && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "users"}
                className="workspace-tab"
                onClick={() => setActiveTab("users")}
              >
                <Users size={16} /> Staff Accounts
                {pendingRequestCount > 0 && (
                  <span className="badge badge-amber">{pendingRequestCount}</span>
                )}
              </button>
            )}
          </div>
        )}

        {/* TAB 1: Public Library Showcase */}
        {activeTab === "library" && (
          <section role="tabpanel" aria-label="Peer-reviewed resource library">
            <div
              className="category-tablist"
              role="tablist"
              aria-label="Filter resources by subject category"
            >
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === cat}
                  className="category-tab"
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="empty-state">Loading peer-reviewed resources...</div>
            ) : filteredPublic.length === 0 ? (
              <div className="empty-state">
                No approved resources match your current filter.
              </div>
            ) : (
              <div className="showcase-grid">
                {filteredPublic.map((item) => (
                  <article key={item._id} className="resource-card">
                    <div className="card-head">
                      <span className="file-icon-box" aria-hidden="true">
                        <FileText size={20} />
                      </span>
                      <div className="card-badges">
                        <span className="badge badge-indigo">
                          {item.aiCategory || item.subject || "General"}
                        </span>
                        {item.aiLevel && (
                          <span className="badge badge-emerald">
                            {item.aiLevel}
                          </span>
                        )}
                        <span className="badge badge-gray">
                          {getFileExt(item)}
                        </span>
                      </div>
                    </div>

                    <h2 className="resource-title">{item.title}</h2>
                    <p className="resource-desc">
                      {item.description || item.aiSummary || "Peer-reviewed study material."}
                    </p>

                    <div className="resource-meta">
                      <span>By {getAuthorName(item)}</span>
                      <span>{item.downloads || 0} downloads</span>
                    </div>

                    <details className="card-accordion">
                      <summary>
                        <span>AI Summary &amp; Tags</span>
                        <ChevronDown size={15} />
                      </summary>
                      <div className="accordion-body">
                        <p style={{ margin: 0 }}>
                          {item.aiSummary || item.description || "No AI summary generated yet."}
                        </p>
                        {Array.isArray(item.aiTags) && item.aiTags.length > 0 && (
                          <div className="tag-row">
                            {item.aiTags.map((tag) => (
                              <span key={tag} className="tag-chip">
                                #{tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </details>

                    <div className="card-actions">
                      {isPdf(item) && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => setPreviewItem(item)}
                        >
                          <Eye size={14} /> Preview
                        </button>
                      )}

                      <a
                        className="btn btn-secondary btn-sm"
                        href={`${API_BASE}/api/contents/${item._id}/file`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Download size={14} /> Download
                      </a>

                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleHelpful(item._id)}
                      >
                        <ThumbsUp size={14} /> {item.helpfulCount || 0}
                      </button>

                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleCopyCitation(item)}
                      >
                        {copiedId === item._id ? (
                          <>
                            <Check size={14} /> Copied
                          </>
                        ) : (
                          <>
                            <Copy size={14} /> Cite
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: Contributor Upload */}
        {activeTab === "upload" && user?.role === "contributor" && (
          <section className="panel" role="tabpanel" aria-label="Submit a new resource">
            <div className="panel-header">
              <h2>Submit Educational Resource</h2>
              <span className="badge badge-indigo">
                <Sparkles size={13} /> Auto-sorted by Gemini AI
              </span>
            </div>

            <form onSubmit={handleUpload} className="form-grid">
              <div className="form-field">
                <label htmlFor="res-title">Resource Title</label>
                <input
                  id="res-title"
                  className="input"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Introduction to Thermodynamics"
                />
              </div>

              <div className="form-field">
                <label htmlFor="res-subject">Subject</label>
                <input
                  id="res-subject"
                  className="input"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., Physics, Computer Science"
                />
              </div>

              <div className="form-field full">
                <label htmlFor="res-desc">Description</label>
                <textarea
                  id="res-desc"
                  className="textarea"
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief overview of topics covered in this resource..."
                />
              </div>

              <div className="form-field full">
                <label htmlFor="res-file">
                  Upload File (PDF, DOC, DOCX, PPT, PPTX — max 10 MB)
                </label>
                <div className="upload-dropzone">
                  <input
                    id="res-file"
                    type="file"
                    accept=".pdf,.doc,.docx,.ppt,.pptx"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                  />
                </div>
              </div>

              <div className="form-field full">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={uploading}
                >
                  <Upload size={16} />
                  {uploading ? "Uploading & AI-Sorting..." : "Submit for Peer Review"}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* TAB 3: Review Queue / All Submissions Table */}
        {activeTab === "queue" && user && (
          <section className="panel" role="tabpanel" aria-label="Submission review table">
            <div className="panel-header">
              <h2>
                {user.role === "contributor"
                  ? "Submissions"
                  : user.role === "admin"
                  ? "All Submissions"
                  : "Peer Review Queue"}
              </h2>
              {user.role === "admin" && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleAiSortAll}
                  disabled={aiSortingAll}
                >
                  <Sparkles size={14} />
                  {aiSortingAll ? "AI Sorting..." : "AI Sort All"}
                </button>
              )}
            </div>

            <div className="table-wrap">
              <table className="showcase-table">
                <thead>
                  <tr>
                    <th>Resource</th>
                    <th>AI Category &amp; Level</th>
                    <th>Status</th>
                    <th>Reviewer Feedback</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {staffItems.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: "center", padding: "2rem" }}>
                        No submissions found yet.
                      </td>
                    </tr>
                  ) : (
                    staffItems.map((item) => {
                      const latestReview = getLatestReview(item);
                      return (
                        <tr key={item._id}>
                          <td>
                            <strong>{item.title}</strong>
                            <div style={{ fontSize: "0.8rem", color: "#4B5563" }}>
                              {getAuthorName(item)} · {getFileExt(item)}
                            </div>
                          </td>
                          <td>
                            <div>{item.aiCategory || item.subject || "—"}</div>
                            <div style={{ fontSize: "0.8rem", color: "#4B5563" }}>
                              {item.aiLevel || "Unassigned"}
                            </div>
                          </td>
                          <td>{renderStatusBadge(item.status)}</td>
                          <td>
                            {user.role === "reviewer" ? (
                              <div>
                                <input
                                  type="text"
                                  className="input"
                                  placeholder="Optional review note..."
                                  value={reviewNotesMap[item._id] ?? ""}
                                  onChange={(e) =>
                                    setReviewNotesMap((prev) => ({
                                      ...prev,
                                      [item._id]: e.target.value,
                                    }))
                                  }
                                  aria-label={`Review notes for ${item.title}`}
                                />
                                {latestReview?.comment && (
                                  <div style={{ fontSize: "0.78rem", color: "#4B5563", marginTop: "0.3rem" }}>
                                    Last note ({latestReview.reviewerName}): {latestReview.comment}
                                  </div>
                                )}
                              </div>
                            ) : latestReview?.comment ? (
                              <span>
                                <strong>{latestReview.reviewerName}:</strong>{" "}
                                {latestReview.comment}
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                              <a
                                className="btn btn-secondary btn-sm"
                                href={`${API_BASE}/api/contents/${item._id}/file`}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <Download size={13} /> File
                              </a>
                              {user.role === "reviewer" && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-emerald btn-sm"
                                    onClick={() => handleReviewStatus(item._id, "Approved")}
                                  >
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-sm"
                                    onClick={() =>
                                      handleReviewStatus(item._id, "Revision Requested")
                                    }
                                  >
                                    Revision Requested
                                  </button>
                                </>
                              )}
                              {user.role === "admin" && (
                                <button
                                  type="button"
                                  className="icon-btn"
                                  aria-label={`Delete ${item.title}`}
                                  onClick={() => handleDeleteContent(item._id)}
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 4: Admin User Management & Access Requests */}
        {activeTab === "users" && user?.role === "admin" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
            {/* Pending Access Requests Queue */}
            <section className="panel" role="tabpanel" aria-label="Account access requests">
              <div className="panel-header">
                <h2>Access Requests from Visitors</h2>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={fetchAccessRequests}
                >
                  <RefreshCw size={14} /> Refresh
                </button>
              </div>

              <div className="table-wrap">
                <table className="showcase-table">
                  <thead>
                    <tr>
                      <th>Applicant</th>
                      <th>Role &amp; Department</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accessRequests.length === 0 ? (
                      <tr>
                        <td colSpan={4} style={{ textAlign: "center", padding: "1.5rem", color: "#4B5563" }}>
                          No account requests yet.
                        </td>
                      </tr>
                    ) : (
                      accessRequests.map((reqItem) => (
                        <tr key={reqItem._id}>
                          <td>
                            <strong>{reqItem.name}</strong>
                            <div style={{ fontSize: "0.82rem", color: "#4B5563" }}>
                              {reqItem.email}
                            </div>
                          </td>
                          <td>
                            <span className="badge badge-indigo">
                              {reqItem.requestedRole}
                            </span>
                            {reqItem.department && (
                              <div style={{ fontSize: "0.82rem", marginTop: "0.25rem" }}>
                                {reqItem.department}
                              </div>
                            )}
                            {reqItem.reason && (
                              <div style={{ fontSize: "0.8rem", color: "#4B5563" }}>
                                {reqItem.reason}
                              </div>
                            )}
                          </td>
                          <td>{renderStatusBadge(reqItem.status)}</td>
                          <td>
                            <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                              {reqItem.status === "Pending" && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={() => handleUseRequestInForm(reqItem)}
                                  >
                                    Fill Form
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() =>
                                      handleUpdateRequestStatus(reqItem._id, "Dismissed")
                                    }
                                  >
                                    Dismiss
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                className="icon-btn"
                                aria-label={`Delete request from ${reqItem.name}`}
                                onClick={() => handleDeleteRequest(reqItem._id)}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Create Permanent Staff Account */}
            <section className="panel" aria-label="Create permanent staff account">
              <div className="panel-header">
                <h2>Create Permanent Staff Account</h2>
                {activeRequest && (
                  <span className="badge badge-amber">
                    Pre-filled for {activeRequest.name} ({activeRequest.email})
                  </span>
                )}
              </div>

              {createdCreds && (
                <div className="alert alert-success" role="status" style={{ flexWrap: "wrap" }}>
                  <div>
                    <strong>Account ready for {createdCreds.name}:</strong> User ID{" "}
                    <code>{createdCreds.userId}</code> · Password{" "}
                    <code>{createdCreds.password}</code>
                  </div>
                  {createdCreds.email && (
                    <a
                      className="btn btn-primary btn-sm"
                      href={`mailto:${encodeURIComponent(
                        createdCreds.email
                      )}?subject=${encodeURIComponent(
                        "Your OpenReview Staff Account Credentials"
                      )}&body=${encodeURIComponent(
                        `Hello ${createdCreds.name},\n\nYour OpenReview ${createdCreds.role} account is ready.\n\nWebsite: ${window.location.origin}\nUser ID: ${createdCreds.userId}\nPassword: ${createdCreds.password}\n\nClick "Staff Login" on the website to sign in.`
                      )}`}
                    >
                      <Mail size={14} /> Email Credentials
                    </a>
                  )}
                </div>
              )}

              <form
                onSubmit={handleCreateUser}
                className="form-grid"
                style={{ marginBottom: "1.75rem" }}
              >
                <div className="form-field">
                  <label htmlFor="new-uid">User ID</label>
                  <input
                    id="new-uid"
                    className="input"
                    required
                    value={newUserId}
                    onChange={(e) => setNewUserId(e.target.value)}
                    placeholder="e.g., rev01"
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="new-name">Full Name</label>
                  <input
                    id="new-name"
                    className="input"
                    required
                    value={newUserName}
                    onChange={(e) => setNewUserName(e.target.value)}
                    placeholder="e.g., Dr. Anita Sharma"
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="new-pass">Password</label>
                  <input
                    id="new-pass"
                    type="password"
                    className="input"
                    required
                    value={newUserPassword}
                    onChange={(e) => setNewUserPassword(e.target.value)}
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="new-role">Role</label>
                  <select
                    id="new-role"
                    className="select"
                    value={newUserRole}
                    onChange={(e) => setNewUserRole(e.target.value)}
                  >
                    <option value="contributor">Contributor</option>
                    <option value="reviewer">Reviewer</option>
                  </select>
                </div>

                <div className="form-field full">
                  <button type="submit" className="btn btn-primary">
                    <Users size={16} /> Create Account
                  </button>
                </div>
              </form>

              <div className="table-wrap">
                <table className="showcase-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>User ID</th>
                      <th>Role</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usersList.map((u) => (
                      <tr key={u._id}>
                        <td>{u.name}</td>
                        <td>{u.userId}</td>
                        <td>
                          <span className="badge badge-indigo">{u.role}</span>
                        </td>
                        <td>
                          {u.role !== "admin" ? (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDeleteUser(u._id)}
                            >
                              Remove
                            </button>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Staff Login Modal */}
      {showLoginModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="login-title">
          <div className="modal-card">
            <div className="modal-head">
              <h3 id="login-title">Staff Login</h3>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close login modal"
                onClick={() => setShowLoginModal(false)}
              >
                <X size={16} />
              </button>
            </div>

            {loginError && (
              <div className="alert alert-error" role="alert">
                {loginError}
              </div>
            )}

            <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
              <div className="form-field">
                <label htmlFor="login-uid">User ID</label>
                <input
                  id="login-uid"
                  className="input"
                  required
                  value={loginUserId}
                  onChange={(e) => setLoginUserId(e.target.value)}
                  placeholder="admin01"
                />
              </div>

              <div className="form-field">
                <label htmlFor="login-pass">Password</label>
                <input
                  id="login-pass"
                  type="password"
                  className="input"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                />
              </div>

              <button type="submit" className="btn btn-primary">
                <LogIn size={16} /> Sign In
              </button>

              <p style={{ margin: "0.25rem 0 0", fontSize: "0.85rem", color: "#4B5563", textAlign: "center" }}>
                Need a Contributor or Reviewer ID?{" "}
                <button
                  type="button"
                  style={{
                    border: "none",
                    background: "none",
                    color: "#4F46E5",
                    fontWeight: 600,
                    cursor: "pointer",
                    padding: 0,
                  }}
                  onClick={() => {
                    setShowLoginModal(false);
                    setShowRequestModal(true);
                  }}
                >
                  Request Access
                </button>
              </p>
            </form>
          </div>
        </div>
      )}

      {/* Request Access Modal (Public) */}
      {showRequestModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="req-title">
          <div className="modal-card">
            <div className="modal-head">
              <h3 id="req-title">Request Staff Access</h3>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close request modal"
                onClick={() => setShowRequestModal(false)}
              >
                <X size={16} />
              </button>
            </div>

            {reqError && (
              <div className="alert alert-error" role="alert">
                {reqError}
              </div>
            )}

            <form
              onSubmit={handleAccessRequestSubmit}
              style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}
            >
              <div className="form-field">
                <label htmlFor="req-name">Full Name</label>
                <input
                  id="req-name"
                  className="input"
                  required
                  value={reqName}
                  onChange={(e) => setReqName(e.target.value)}
                  placeholder="e.g., Prof. Rahul Deshmukh"
                />
              </div>

              <div className="form-field">
                <label htmlFor="req-email">Email Address</label>
                <input
                  id="req-email"
                  type="email"
                  className="input"
                  required
                  value={reqEmail}
                  onChange={(e) => setReqEmail(e.target.value)}
                  placeholder="you@college.edu"
                />
              </div>

              <div className="form-field">
                <label htmlFor="req-role">Requested Role</label>
                <select
                  id="req-role"
                  className="select"
                  value={reqRole}
                  onChange={(e) => setReqRole(e.target.value)}
                >
                  <option value="contributor">Contributor (Upload study materials)</option>
                  <option value="reviewer">Reviewer (Peer-review submissions)</option>
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="req-dept">Department / Subject (Optional)</label>
                <input
                  id="req-dept"
                  className="input"
                  value={reqDepartment}
                  onChange={(e) => setReqDepartment(e.target.value)}
                  placeholder="e.g., Computer Science"
                />
              </div>

              <div className="form-field">
                <label htmlFor="req-reason">Short Note for Admin (Optional)</label>
                <textarea
                  id="req-reason"
                  className="textarea"
                  rows={2}
                  value={reqReason}
                  onChange={(e) => setReqReason(e.target.value)}
                  placeholder="Briefly describe what you plan to contribute or review..."
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={reqSubmitting}
              >
                <UserPlus size={16} />
                {reqSubmitting ? "Sending Request..." : "Submit Request to Admin"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Inline PDF Preview Modal */}
      {previewItem && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="pdf-title">
          <div className="modal-card modal-wide">
            <div className="modal-head">
              <h3 id="pdf-title">{previewItem.title}</h3>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close PDF preview"
                onClick={() => setPreviewItem(null)}
              >
                <X size={16} />
              </button>
            </div>
            <iframe
              className="pdf-frame"
              title={`Preview of ${previewItem.title}`}
              src={`${API_BASE}/api/contents/${previewItem._id}/file?inline=true`}
            />
          </div>
        </div>
      )}
    </div>
  );
}
