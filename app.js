const PROFILE_KEY = "jobApplyHub_profile_v1";
const JOBS_KEY = "jobApplyHub_jobs_v1";

const DEFAULT_PROFILE = {
  role: "",
  location: "",
  skills: "",
  experience: "",
  workMode: "Any",
  keywords: ""
};

const SKILLS = [
  "JavaScript", "TypeScript", "React", "Angular", "Vue", "Node.js", "Express",
  "Python", "Django", "Flask", "FastAPI", "Java", "Spring Boot", "Hibernate",
  "MySQL", "PostgreSQL", "MongoDB", "SQL", "AWS", "Azure", "GCP", "Docker",
  "Kubernetes", "Git", "REST API", "GraphQL", "HTML", "CSS", "Tailwind",
  "Bootstrap", "Data Structures", "Algorithms", "Machine Learning", "TensorFlow",
  "PyTorch", "Pandas", "NumPy", "Excel", "Power BI", "Tableau", "Selenium",
  "JUnit", "Cypress", "Jenkins", "CI/CD", "Linux", "Android", "Flutter", "Dart",
  "iOS", "Swift", "Kotlin", "PHP", "Laravel", "Ruby", "Rails", "Go", "Rust",
  "C#", ".NET", "SAP", "Salesforce", "ServiceNow", "Snowflake", "Spark",
  "Hadoop", "Kafka", "Redis", "Terraform", "Ansible", "Figma", "UI", "UX",
  "Agile", "Scrum", "Product Management", "Business Analysis", "Digital Marketing",
  "SEO", "SEM", "Content Writing"
];

const ROLE_RULES = [
  { role: "Frontend Developer", keys: ["frontend", "front end", "react", "angular", "vue", "html", "css"] },
  { role: "Backend Developer", keys: ["backend", "back end", "node.js", "spring boot", "django", "flask", "express", "rest api"] },
  { role: "Full Stack Developer", keys: ["full stack", "fullstack", "mern", "mean"] },
  { role: "Java Developer", keys: ["java", "spring boot", "hibernate", "jdbc"] },
  { role: "Python Developer", keys: ["python", "django", "flask", "fastapi", "pandas"] },
  { role: "Data Analyst", keys: ["data analyst", "excel", "power bi", "tableau", "sql"] },
  { role: "Data Scientist", keys: ["data scientist", "machine learning", "tensorflow", "pytorch", "numpy"] },
  { role: "DevOps Engineer", keys: ["devops", "docker", "kubernetes", "jenkins", "terraform", "ci/cd"] },
  { role: "Cloud Engineer", keys: ["cloud", "aws", "azure", "gcp"] },
  { role: "Android Developer", keys: ["android", "kotlin"] },
  { role: "Flutter Developer", keys: ["flutter", "dart"] },
  { role: "QA Engineer", keys: ["qa", "selenium", "cypress", "junit", "manual testing", "automation testing"] },
  { role: "Business Analyst", keys: ["business analyst", "requirements", "stakeholder", "agile"] },
  { role: "Product Manager", keys: ["product manager", "roadmap", "stakeholder"] },
  { role: "UI/UX Designer", keys: ["ui/ux", "figma", "wireframe", "ux design", "ui design"] },
  { role: "Digital Marketing", keys: ["digital marketing", "seo", "sem", "google ads", "content marketing"] },
  { role: "Software Engineer", keys: ["software engineer", "software developer", "computer science", "programming"] }
];

const CITIES = [
  "Hyderabad", "Bangalore", "Bengaluru", "Mumbai", "Pune", "Delhi",
  "Noida", "Gurgaon", "Gurugram", "Chennai", "Kolkata", "Ahmedabad",
  "Jaipur", "Kochi", "Coimbatore", "Indore", "Chandigarh", "Remote"
];

let currentResumeText = "";

const els = {
  resumeFile: document.getElementById("resumeFile"),
  resumeText: document.getElementById("resumeText"),
  analyzeResumeBtn: document.getElementById("analyzeResumeBtn"),
  clearResumeBtn: document.getElementById("clearResumeBtn"),
  extractStatus: document.getElementById("extractStatus"),

  profileRole: document.getElementById("profileRole"),
  profileLocation: document.getElementById("profileLocation"),
  profileSkills: document.getElementById("profileSkills"),
  profileExperience: document.getElementById("profileExperience"),
  profileWorkMode: document.getElementById("profileWorkMode"),
  profileKeywords: document.getElementById("profileKeywords"),
  saveProfileBtn: document.getElementById("saveProfileBtn"),
  resetProfileBtn: document.getElementById("resetProfileBtn"),

  searchSummary: document.getElementById("searchSummary"),
  searchLinks: document.getElementById("searchLinks"),
  generateLinksBtn: document.getElementById("generateLinksBtn"),

  addJobForm: document.getElementById("addJobForm"),
  jobTitle: document.getElementById("jobTitle"),
  jobCompany: document.getElementById("jobCompany"),
  jobPlatform: document.getElementById("jobPlatform"),
  jobUrl: document.getElementById("jobUrl"),
  jobStatus: document.getElementById("jobStatus"),
  jobNotes: document.getElementById("jobNotes"),

  jobSearch: document.getElementById("jobSearch"),
  jobStatusFilter: document.getElementById("jobStatusFilter"),
  jobsList: document.getElementById("jobsList"),

  exportBtn: document.getElementById("exportBtn"),
  importBtn: document.getElementById("importBtn"),
  importFile: document.getElementById("importFile"),
  clearJobsBtn: document.getElementById("clearJobsBtn"),

  toast: document.getElementById("toast")
};

let jobs = [];

function init() {
  if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  }

  loadData();
  fillProfileForm();
  bindEvents();
  renderSearchLinks();
  renderJobs();
}

function bindEvents() {
  els.resumeFile.addEventListener("change", handleResumeFile);
  els.analyzeResumeBtn.addEventListener("click", analyzeResume);
  els.clearResumeBtn.addEventListener("click", () => {
    els.resumeText.value = "";
    currentResumeText = "";
    setExtractStatus("Resume text cleared.");
  });

  [
    els.profileRole,
    els.profileLocation,
    els.profileSkills,
    els.profileExperience,
    els.profileWorkMode,
    els.profileKeywords
  ].forEach((control) => {
    control.addEventListener("input", handleProfileChange);
    control.addEventListener("change", handleProfileChange);
  });

  els.saveProfileBtn.addEventListener("click", () => {
    saveProfile();
    renderSearchLinks();
    showToast("Profile saved.");
  });

  els.resetProfileBtn.addEventListener("click", () => {
    const ok = confirm("Reset profile fields?");
    if (!ok) return;

    localStorage.removeItem(PROFILE_KEY);
    fillProfileForm();
    renderSearchLinks();
    showToast("Profile reset.");
  });

  els.generateLinksBtn.addEventListener("click", () => {
    renderSearchLinks();
    showToast("Search links refreshed.");
  });

  els.searchLinks.addEventListener("click", handleSearchLinkClick);

  els.addJobForm.addEventListener("submit", addJob);

  els.jobSearch.addEventListener("input", renderJobs);
  els.jobStatusFilter.addEventListener("change", renderJobs);
  els.jobsList.addEventListener("click", handleJobClick);
  els.jobsList.addEventListener("change", handleJobChange);

  els.exportBtn.addEventListener("click", exportData);
  els.importBtn.addEventListener("click", () => els.importFile.click());
  els.importFile.addEventListener("change", importData);

  els.clearJobsBtn.addEventListener("click", () => {
    const ok = confirm("Delete all saved jobs?");
    if (!ok) return;

    jobs = [];
    saveJobs();
    renderJobs();
    showToast("All jobs cleared.");
  });
}

/* -------------------- Storage -------------------- */

function loadData() {
  try {
    const savedProfile = JSON.parse(localStorage.getItem(PROFILE_KEY) || "null");
    if (savedProfile && typeof savedProfile === "object") {
      fillProfileForm(savedProfile);
    }
  } catch {
    // Ignore broken saved data.
  }

  try {
    const savedJobs = JSON.parse(localStorage.getItem(JOBS_KEY) || "[]");
    jobs = Array.isArray(savedJobs) ? savedJobs : [];
  } catch {
    jobs = [];
  }
}

function readProfileForm() {
  return {
    role: els.profileRole.value.trim(),
    location: els.profileLocation.value.trim(),
    skills: els.profileSkills.value.trim(),
    experience: els.profileExperience.value.trim(),
    workMode: els.profileWorkMode.value,
    keywords: els.profileKeywords.value.trim()
  };
}

function fillProfileForm(data) {
  const p = { ...DEFAULT_PROFILE, ...(data || {}) };

  els.profileRole.value = p.role || "";
  els.profileLocation.value = p.location || "";
  els.profileSkills.value = p.skills || "";
  els.profileExperience.value = p.experience || "";
  els.profileWorkMode.value = p.workMode || "Any";
  els.profileKeywords.value = p.keywords || "";
}

function saveProfile() {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(readProfileForm()));
  } catch {
    showToast("Could not save profile in this browser.");
  }
}

function handleProfileChange() {
  saveProfile();
  renderSearchLinks();
}

function saveJobs() {
  try {
    localStorage.setItem(JOBS_KEY, JSON.stringify(jobs));
  } catch {
    showToast("Could not save jobs in this browser.");
  }
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

/* -------------------- Resume handling -------------------- */

async function handleResumeFile(event) {
  const file = event.target.files[0];
  if (!file) return;

  setExtractStatus(`Reading ${file.name}...`);

  try {
    const text = await extractResumeText(file);

    if (!text.trim()) {
      setExtractStatus("Could not read text from this file. Please paste the resume text manually.");
      return;
    }

    els.resumeText.value = text;
    currentResumeText = text;
    setExtractStatus(`Extracted ${text.length} characters from ${file.name}. Click Analyze Resume.`);
  } catch (error) {
    setExtractStatus(error.message || "Could not read this file. Please paste resume text manually.");
  }
}

async function extractResumeText(file) {
  const name = file.name.toLowerCase();

  if (name.endsWith(".txt")) {
    return readFileAsText(file);
  }

  if (name.endsWith(".pdf")) {
    if (!window.pdfjsLib) {
      throw new Error("PDF reader did not load. Please paste resume text manually.");
    }

    const buffer = await readFileAsArrayBuffer(file);
    const pdf = await window.pdfjsLib.getDocument({
      data: new Uint8Array(buffer)
    }).promise;

    const pages = [];

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = content.items.map((item) => item.str || "").join(" ");
      pages.push(text);
    }

    return pages.join("\n");
  }

  if (name.endsWith(".docx")) {
    if (!window.mammoth) {
      throw new Error("DOCX reader did not load. Please paste resume text manually.");
    }

    const buffer = await readFileAsArrayBuffer(file);
    const result = await window.mammoth.extractRawText({ arrayBuffer: buffer });
    return result.value || "";
  }

  throw new Error("Unsupported file. Use TXT, PDF, or DOCX.");
}

function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result || "");
    reader.onerror = () => reject(new Error("File read failed."));
    reader.readAsText(file);
  });
}

function readFileAsArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("File read failed."));
    reader.readAsArrayBuffer(file);
  });
}

function setExtractStatus(message) {
  els.extractStatus.textContent = message;
}

function analyzeResume() {
  const text = els.resumeText.value.trim();

  if (!text) {
    setExtractStatus("Please upload a resume or paste resume text first.");
    showToast("No resume text found.");
    return;
  }

  currentResumeText = text;

  const detected = {
    role: detectRole(text),
    location: detectLocation(text),
    skills: detectSkills(text),
    experience: detectExperience(text),
    workMode: detectWorkMode(text)
  };

  if (detected.role) els.profileRole.value = detected.role;
  if (detected.location) els.profileLocation.value = detected.location;
  if (detected.skills.length) els.profileSkills.value = detected.skills.join(", ");
  if (detected.experience) els.profileExperience.value = String(detected.experience);
  if (detected.workMode !== "Any") els.profileWorkMode.value = detected.workMode;

  saveProfile();
  renderSearchLinks();

  setExtractStatus(
    `Detected role: ${detected.role || "Not found"} | Skills: ${detected.skills.length} | Location: ${detected.location || "Not found"}`
  );

  showToast("Resume analyzed. Edit profile if needed.");
}

function detectRole(text) {
  const lower = text.toLowerCase();
  let best = { role: "", score: 0 };

  ROLE_RULES.forEach((rule) => {
    let score = 0;

    rule.keys.forEach((key) => {
      if (hasTerm(lower, key.toLowerCase())) {
        score += key.length >= 6 ? 2 : 1;
      }
    });

    if (score > best.score) {
      best = { role: rule.role, score };
    }
  });

  return best.role || "Software Engineer";
}

function detectLocation(text) {
  const lower = text.toLowerCase();

  for (const city of CITIES) {
    if (hasTerm(lower, city.toLowerCase())) {
      return city;
    }
  }

  return "";
}

function detectSkills(text) {
  const lower = text.toLowerCase();
  return SKILLS.filter((skill) => hasTerm(lower, skill.toLowerCase()));
}

function detectExperience(text) {
  const matches = [...text.matchAll(/(\d{1,2})\+?\s*(?:years|yrs)/gi)];
  if (!matches.length) return "";

  const years = matches.map((match) => Number(match[1])).filter(Boolean);
  return years.length ? Math.max(...years) : "";
}

function detectWorkMode(text) {
  const lower = text.toLowerCase();

  if (hasTerm(lower, "remote")) return "Remote";
  if (hasTerm(lower, "hybrid")) return "Hybrid";
  if (hasTerm(lower, "onsite") || hasTerm(lower, "on-site")) return "Onsite";

  return "Any";
}

function hasTerm(lowerText, term) {
  const safeTerm = term.trim();
  if (!safeTerm) return false;

  if (/^[a-z0-9+#.]+$/.test(safeTerm)) {
    const escaped = escapeRegex(safeTerm);
    const pattern = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`);
    return pattern.test(lowerText);
  }

  return lowerText.includes(safeTerm);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/* -------------------- Search links -------------------- */

function renderSearchLinks() {
  const p = readProfileForm();
  const role = clean(p.role, "Software Engineer");
  const location = clean(p.location, "");
  const extra = clean(p.keywords, "");
  const query = extra ? `${role} ${extra}` : role;

  els.searchSummary.textContent =
    `Role: ${role}` +
    (location ? ` | Location: ${location}` : "") +
    ` | These links open official job searches. Apply manually on each site.`;

  const links = buildSearchLinks({ role, location, query });

  els.searchLinks.innerHTML = "";

  links.forEach((item) => {
    const card = document.createElement("article");
    card.className = "platform-card";

    const top = document.createElement("div");
    top.className = "platform-top";

    const icon = document.createElement("div");
    icon.className = "platform-icon";
    icon.textContent = item.icon;

    const name = document.createElement("div");
    name.className = "platform-name";
    name.textContent = item.name;

    top.append(icon, name);

    const note = document.createElement("p");
    note.className = "platform-note";
    note.textContent = item.note;

    const actions = document.createElement("div");
    actions.className = "platform-actions";

    const open = document.createElement("a");
    open.className = "btn small";
    open.href = item.url;
    open.target = "_blank";
    open.rel = "noopener noreferrer";
    open.textContent = "Open Jobs";

    const copy = document.createElement("button");
    copy.className = "btn soft small";
    copy.type = "button";
    copy.textContent = "Copy Link";
    copy.dataset.copy = item.url;

    actions.append(open, copy);
    card.append(top, note, actions);
    els.searchLinks.appendChild(card);
  });
}

function buildSearchLinks({ role, location, query }) {
  const q = encodeURIComponent(query);
  const loc = encodeURIComponent(location);
  const roleSlug = slugify(role) || "jobs";
  const locSlug = slugify(location);

  return [
    {
      name: "LinkedIn",
      icon: "💼",
      note: "Search LinkedIn jobs with your role and location.",
      url: `https://www.linkedin.com/jobs/search/?keywords=${q}&location=${loc}`
    },
    {
      name: "Naukri",
      icon: "🇮🇳",
      note: "Open Naukri job search for your role.",
      url: locSlug
        ? `https://www.naukri.com/${roleSlug}-jobs-in-${locSlug}`
        : `https://www.naukri.com/${roleSlug}-jobs`
    },
    {
      name: "Indeed",
      icon: "🔎",
      note: "Search Indeed jobs using your keywords.",
      url: `https://www.indeed.com/jobs?q=${q}&l=${loc}`
    },
    {
      name: "Glassdoor",
      icon: "🏢",
      note: "Search Glassdoor jobs and company reviews.",
      url: `https://www.glassdoor.com/Job/jobs.htm?sc.keyword=${q}&locKeyword=${loc}`
    },
    {
      name: "Google Jobs",
      icon: "🌐",
      note: "Open Google Jobs results for your search.",
      url: `https://www.google.com/search?q=${encodeURIComponent(`${query} jobs ${location}`)}&ibp=htl;jobs`
    },
    {
      name: "Monster",
      icon: "🧭",
      note: "Search Monster jobs with your profile keywords.",
      url: `https://www.monster.in/jobs/search/?q=${q}&loc=${loc}`
    }
  ];
}

function handleSearchLinkClick(event) {
  const btn = event.target.closest("[data-copy]");
  if (!btn) return;

  copyText(btn.dataset.copy);
}

/* -------------------- Job tracker -------------------- */

function addJob(event) {
  event.preventDefault();

  const title = els.jobTitle.value.trim();
  const company = els.jobCompany.value.trim();
  const platform = els.jobPlatform.value;
  const status = els.jobStatus.value;
  const notes = els.jobNotes.value.trim();

  if (!title || !company) {
    showToast("Job title and company are required.");
    return;
  }

  let url = els.jobUrl.value.trim();

  if (url) {
    if (!/^https?:\/\//i.test(url)) {
      url = "https://" + url;
    }

    try {
      new URL(url);
    } catch {
      showToast("Please enter a valid job link.");
      return;
    }
  }

  jobs.unshift({
    id: uid(),
    title,
    company,
    platform,
    status,
    url,
    notes,
    createdAt: new Date().toISOString()
  });

  saveJobs();
  els.addJobForm.reset();
  renderJobs();
  showToast("Job added.");
}

function renderJobs() {
  const term = els.jobSearch.value.trim().toLowerCase();
  const statusFilter = els.jobStatusFilter.value;

  const filtered = jobs.filter((job) => {
    const statusOk = statusFilter === "All" || job.status === statusFilter;
    const haystack = `${job.title} ${job.company} ${job.platform} ${job.notes || ""}`.toLowerCase();
    const searchOk = !term || haystack.includes(term);
    return statusOk && searchOk;
  });

  els.jobsList.innerHTML = "";

  if (!filtered.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = jobs.length
      ? "No jobs match this search/filter."
      : "No saved jobs yet. Add one above or open a job search link.";
    els.jobsList.appendChild(empty);
    return;
  }

  filtered.forEach((job) => {
    const card = document.createElement("article");
    card.className = "job-card";

    const head = document.createElement("div");
    head.className = "job-head";

    const left = document.createElement("div");

    const title = document.createElement("h3");
    title.className = "job-title";
    title.textContent = job.title;

    const meta = document.createElement("div");
    meta.className = "job-meta";
    meta.textContent = `${job.company} • ${job.platform} • ${formatDate(job.createdAt)}`;

    left.append(title, meta);

    const badge = document.createElement("span");
    badge.className = `status-badge ${job.status || "Saved"}`;
    badge.textContent = job.status || "Saved";

    head.append(left, badge);

    const actions = document.createElement("div");
    actions.className = "job-actions";

    if (job.url) {
      const open = document.createElement("a");
      open.className = "btn small";
      open.href = job.url;
      open.target = "_blank";
      open.rel = "noopener noreferrer";
      open.textContent = "Open Job";
      actions.appendChild(open);

      const copy = document.createElement("button");
      copy.className = "btn soft small";
      copy.type = "button";
      copy.textContent = "Copy Link";
      copy.dataset.action = "copy";
      copy.dataset.url = job.url;
      actions.appendChild(copy);
    }

    const select = document.createElement("select");
    select.className = "status-select";
    select.dataset.id = job.id;

    ["Saved", "Applied", "Interview", "Offer", "Rejected"].forEach((status) => {
      const option = document.createElement("option");
      option.value = status;
      option.textContent = status;
      option.selected = (job.status || "Saved") === status;
      select.appendChild(option);
    });

    const del = document.createElement("button");
    del.className = "btn danger small";
    del.type = "button";
    del.textContent = "Delete";
    del.dataset.action = "delete";
    del.dataset.id = job.id;

    actions.append(select, del);

    card.append(head);

    if (job.notes) {
      const notes = document.createElement("p");
      notes.className = "job-notes";
      notes.textContent = job.notes;
      card.appendChild(notes);
    }

    card.appendChild(actions);
    els.jobsList.appendChild(card);
  });
}

function handleJobClick(event) {
  const btn = event.target.closest("button[data-action]");
  if (!btn) return;

  if (btn.dataset.action === "delete") {
    const ok = confirm("Delete this job?");
    if (!ok) return;

    jobs = jobs.filter((job) => job.id !== btn.dataset.id);
    saveJobs();
    renderJobs();
    showToast("Job deleted.");
  }

  if (btn.dataset.action === "copy") {
    copyText(btn.dataset.url);
  }
}

function handleJobChange(event) {
  if (!event.target.classList.contains("status-select")) return;

  const job = jobs.find((item) => item.id === event.target.dataset.id);
  if (!job) return;

  job.status = event.target.value;
  saveJobs();
  renderJobs();
  showToast(`Status updated to ${job.status}.`);
}

/* -------------------- Export / Import -------------------- */

function exportData() {
  const payload = {
    profile: readProfileForm(),
    jobs,
    exportedAt: new Date().toISOString()
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json"
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `job-apply-hub-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast("Data exported.");
}

async function importData(event) {
  const file = event.target.files[0];
  if (!file) return;

  try {
    const text = await readFileAsText(file);
    const data = JSON.parse(text);

    if (data.profile && typeof data.profile === "object") {
      fillProfileForm(data.profile);
      saveProfile();
    }

    if (Array.isArray(data.jobs)) {
      jobs = data.jobs
        .filter((job) => job && typeof job === "object")
        .map((job) => ({
          ...job,
          id: job.id || uid(),
          status: job.status || "Saved",
          createdAt: job.createdAt || new Date().toISOString()
        }));

      saveJobs();
    }

    renderSearchLinks();
    renderJobs();
    showToast("Data imported.");
  } catch {
    showToast("Invalid JSON file.");
  }

  event.target.value = "";
}

/* -------------------- Helpers -------------------- */

function clean(value, fallback) {
  const v = String(value || "").trim();
  return v || fallback;
}

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function formatDate(value) {
  try {
    return new Date(value).toLocaleDateString();
  } catch {
    return "";
  }
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }

    showToast("Link copied.");
  } catch {
    showToast("Could not copy link.");
  }
}

let toastTimer = null;

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.remove("show");
  }, 2200);
}

init();
