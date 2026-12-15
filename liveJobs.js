const LIVE_TRACKER_KEY = "jobApplyHub_jobs_v1";
const LIVE_PROFILE_KEY = "jobApplyHub_profile_v1";

const LIVE_TOKEN_KEYS = {
  greenhouse: "jobApplyHub_greenhouse_tokens_v1",
  lever: "jobApplyHub_lever_tokens_v1"
};

const LIVE_DEFAULTS = {
  greenhouse: "stripe,datadog,notion,airtable,cloudflare",
  lever: "leverdemo,discord,duolingo,postman"
};

const LIVE_STOP_WORDS = new Set([
  "and", "or", "the", "for", "with", "from", "this", "that",
  "your", "you", "are", "will", "have", "has", "job", "jobs",
  "work", "role", "team", "using", "experience", "required"
]);

const liveState = {
  jobs: []
};

const liveEls = {
  query: document.getElementById("liveQuery"),
  location: document.getElementById("liveLocation"),
  max: document.getElementById("liveMax"),

  sourceRemotive: document.getElementById("liveSourceRemotive"),
  sourceGreenhouse: document.getElementById("liveSourceGreenhouse"),
  sourceLever: document.getElementById("liveSourceLever"),

  greenhouseTokens: document.getElementById("greenhouseTokens"),
  leverTokens: document.getElementById("leverTokens"),

  useProfile: document.getElementById("useProfileBtn"),
  search: document.getElementById("liveSearchBtn"),
  summary: document.getElementById("liveSummary"),
  list: document.getElementById("liveJobsList")
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initLiveJobs);
} else {
  initLiveJobs();
}

function initLiveJobs() {
  if (!liveEls.query) return;

  liveEls.greenhouseTokens.value =
    localStorage.getItem(LIVE_TOKEN_KEYS.greenhouse) || LIVE_DEFAULTS.greenhouse;

  liveEls.leverTokens.value =
    localStorage.getItem(LIVE_TOKEN_KEYS.lever) || LIVE_DEFAULTS.lever;

  liveEls.useProfile.addEventListener("click", () => {
    syncFromProfile(true);
    notify("Inputs filled from your saved profile.");
  });

  liveEls.search.addEventListener("click", searchLiveJobs);
  liveEls.list.addEventListener("click", handleLiveJobClick);

  document.getElementById("saveProfileBtn")?.addEventListener("click", () => {
    setTimeout(() => syncFromProfile(true), 0);
  });

  document.getElementById("analyzeResumeBtn")?.addEventListener("click", () => {
    setTimeout(() => syncFromProfile(true), 80);
  });

  syncFromProfile(false);

  liveEls.summary.textContent =
    "Ready. Click Search Live Jobs. LinkedIn and Naukri remain smart search links above.";
}

function syncFromProfile(force) {
  const profile = readProfile();

  if (!profile) return;

  const role = profile.role || "Software Engineer";
  const extra = profile.keywords ? ` ${profile.keywords}` : "";
  const query = `${role}${extra}`.trim();
  const location = profile.location || "";

  if (force || !liveEls.query.value.trim()) {
    liveEls.query.value = query;
  }

  if (force || !liveEls.location.value.trim()) {
    liveEls.location.value = location;
  }
}

async function searchLiveJobs() {
  const query = liveEls.query.value.trim() || "Software Engineer";
  const location = liveEls.location.value.trim();
  const max = Number(liveEls.max.value) || 20;

  const useRemotive = liveEls.sourceRemotive.checked;
  const useGreenhouse = liveEls.sourceGreenhouse.checked;
  const useLever = liveEls.sourceLever.checked;

  if (!useRemotive && !useGreenhouse && !useLever) {
    notify("Select at least one job source.");
    return;
  }

  localStorage.setItem(LIVE_TOKEN_KEYS.greenhouse, liveEls.greenhouseTokens.value);
  localStorage.setItem(LIVE_TOKEN_KEYS.lever, liveEls.leverTokens.value);

  liveEls.search.disabled = true;
  liveEls.search.textContent = "Searching...";
  liveEls.summary.textContent = "Searching public job boards...";
  liveEls.list.innerHTML = "";

  const tasks = [];

  if (useRemotive) {
    tasks.push(loadRemotive(query));
  }

  if (useGreenhouse) {
    tasks.push(loadGreenhouse(liveEls.greenhouseTokens.value));
  }

  if (useLever) {
    tasks.push(loadLever(liveEls.leverTokens.value));
  }

  const results = await Promise.allSettled(tasks);

  let allJobs = [];
  const errors = [];

  results.forEach((result) => {
    if (result.status === "fulfilled") {
      allJobs = allJobs.concat(result.value || []);
    } else {
      const message =
        result.reason && result.reason.message
          ? result.reason.message
          : "Unknown source error";
      errors.push(message);
    }
  });

  const profile = readProfile() || {};

  allJobs = allJobs
    .filter(isValidJob)
    .map((job) => enhanceJob(job, {
      query,
      role: profile.role || "",
      skills: profile.skills || "",
      keywords: profile.keywords || ""
    }));

  const queryTokens = uniqueTokens([query]);

  allJobs = dedupeJobs(allJobs)
    .filter((job) => matchesQuery(job, queryTokens))
    .filter((job) => matchesLocation(job, location))
    .sort(compareJobs);

  const visibleJobs = allJobs.slice(0, max);
  liveState.jobs = visibleJobs;

  renderLiveJobs(visibleJobs, {
    query,
    location,
    total: allJobs.length,
    errors
  });

  liveEls.search.disabled = false;
  liveEls.search.textContent = "Search Live Jobs";
}

async function loadRemotive(query) {
  const url =
    "https://remotive.com/api/remote-jobs?search=" +
    encodeURIComponent(query) +
    "&limit=50";

  const data = await fetchJsonSmart(url);
  const rows = Array.isArray(data.jobs) ? data.jobs : [];

  return rows.map(normalizeRemotiveJob);
}

async function loadGreenhouse(value) {
  const tokens = parseTokens(value).slice(0, 8);

  if (!tokens.length) return [];

  const requests = tokens.map(async (token) => {
    const url =
      "https://boards-api.greenhouse.io/v1/boards/" +
      encodeURIComponent(token) +
      "/jobs?content=true";

    const data = await fetchJsonSmart(url);
    const rows = Array.isArray(data.jobs) ? data.jobs : [];

    return rows.map((job) => normalizeGreenhouseJob(job, token));
  });

  const results = await Promise.allSettled(requests);
  let jobs = [];

  results.forEach((result) => {
    if (result.status === "fulfilled") {
      jobs = jobs.concat(result.value || []);
    }
  });

  const allFailed = results.every((result) => result.status === "rejected");

  if (!jobs.length && allFailed) {
    throw new Error("Greenhouse boards did not load. Check company token names.");
  }

  return jobs;
}

async function loadLever(value) {
  const tokens = parseTokens(value).slice(0, 8);

  if (!tokens.length) return [];

  const requests = tokens.map(async (token) => {
    const url =
      "https://api.lever.co/v0/postings/" +
      encodeURIComponent(token) +
      "?mode=json";

    const data = await fetchJsonSmart(url);
    const rows = Array.isArray(data) ? data : [];

    return rows.map((job) => normalizeLeverJob(job, token));
  });

  const results = await Promise.allSettled(requests);
  let jobs = [];

  results.forEach((result) => {
    if (result.status === "fulfilled") {
      jobs = jobs.concat(result.value || []);
    }
  });

  const allFailed = results.every((result) => result.status === "rejected");

  if (!jobs.length && allFailed) {
    throw new Error("Lever boards did not load. Check company token names.");
  }

  return jobs;
}

async function fetchJsonSmart(url) {
  try {
    return await fetchJson(url);
  } catch {
    return await fetchJson("/api/jobs?url=" + encodeURIComponent(url));
  }
}

async function fetchJson(url, timeoutMs = 12000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "application/json"
      }
    });

    if (!response.ok) {
      throw new Error("Request failed: " + response.status);
    }

    const text = await response.text();

    try {
      return JSON.parse(text);
    } catch {
      throw new Error("Response was not valid JSON.");
    }
  } finally {
    clearTimeout(timeout);
  }
}

function normalizeRemotiveJob(job) {
  return {
    key: "remotive-" + (job.id || job.url || job.title),
    source: "Remotive",
    title: cleanText(job.title, "Untitled Job"),
    company: cleanText(job.company_name, "Remote Company"),
    location: cleanText(job.candidate_required_location, "Remote"),
    url: cleanText(job.url, ""),
    description: stripHtml(job.description || ""),
    tags: Array.isArray(job.tags) ? job.tags : [],
    salary: cleanText(job.salary, ""),
    published: cleanText(job.publication_date, ""),
    matched: [],
    score: 0
  };
}

function normalizeGreenhouseJob(job, token) {
  return {
    key: "greenhouse-" + token + "-" + (job.id || job.title),
    source: "Greenhouse",
    title: cleanText(job.title, "Untitled Job"),
    company: prettyCompany(token),
    location: cleanText(job.location && job.location.name, "Not specified"),
    url: cleanText(job.absolute_url, ""),
    description: stripHtml(job.content || ""),
    tags: [],
    salary: "",
    published: cleanText(job.updated_at, ""),
    matched: [],
    score: 0
  };
}

function normalizeLeverJob(job, token) {
  const categories = job.categories || {};
  const tags = [categories.commitment, categories.team].filter(Boolean);

  return {
    key: "lever-" + token + "-" + (job.id || job.text),
    source: "Lever",
    title: cleanText(job.text, "Untitled Job"),
    company: prettyCompany(token),
    location: cleanText(categories.location, "Not specified"),
    url: cleanText(job.href, ""),
    description: stripHtml(job.descriptionPlain || job.description || ""),
    tags: tags,
    salary: "",
    published: formatDate(job.createdAt),
    matched: [],
    score: 0
  };
}

function enhanceJob(job, profile) {
  const tokens = uniqueTokens([
    profile.query,
    profile.role,
    profile.skills,
    profile.keywords
  ]);

  const searchText = [
    job.title,
    job.company,
    job.location,
    job.description,
    (job.tags || []).join(" ")
  ].join(" ").toLowerCase();

  const matched = tokens
    .filter((token) => termInText(searchText, token))
    .slice(0, 12);

  let score = tokens.length
    ? Math.round((matched.length / tokens.length) * 100)
    : 50;

  const titleText = String(job.title || "").toLowerCase();
  const titleHits = tokens.filter((token) => termInText(titleText, token)).length;

  score = Math.min(100, score + titleHits * 4);

  return {
    ...job,
    searchText,
    matched,
    score
  };
}

function renderLiveJobs(jobs, meta) {
  const sourceText = [];
  if (liveEls.sourceRemotive.checked) sourceText.push("Remotive");
  if (liveEls.sourceGreenhouse.checked) sourceText.push("Greenhouse");
  if (liveEls.sourceLever.checked) sourceText.push("Lever");

  let summary =
    `Found ${jobs.length} jobs from ${meta.total} matches for "${meta.query}"` +
    (meta.location ? ` in/near "${meta.location}"` : "") +
    `. Sources: ${sourceText.join(", ")}.`;

  if (meta.errors.length) {
    summary += " Some sources failed: " + meta.errors.slice(0, 3).join("; ");
  }

  liveEls.summary.textContent = summary;
  liveEls.list.innerHTML = "";

  if (!jobs.length) {
    const empty = document.createElement("div");
    empty.className = "live-empty";
    empty.textContent =
      "No public-api jobs found. Try a broader keyword, fewer filters, or different company board tokens.";
    liveEls.list.appendChild(empty);
    return;
  }

  jobs.forEach((job, index) => {
    const card = document.createElement("article");
    card.className = "live-job-card";

    const head = document.createElement("div");
    head.className = "live-job-head";

    const title = document.createElement("h3");
    title.className = "live-job-title";
    title.textContent = job.title || "Untitled Job";

    const source = document.createElement("span");
    source.className = "live-source";
    source.textContent = job.source || "Job Board";

    head.append(title, source);

    const metaLine = document.createElement("div");
    metaLine.className = "live-job-meta";
    metaLine.textContent =
      `${job.company || "Company"} • ${job.location || "Location not specified"}` +
      (job.published ? ` • ${formatDate(job.published)}` : "");

    card.append(head, metaLine);

    if (job.salary) {
      const salary = document.createElement("div");
      salary.className = "live-salary";
      salary.textContent = "Salary: " + job.salary;
      card.appendChild(salary);
    }

    const matchWrap = document.createElement("div");
    matchWrap.className = "match-wrap";

    const matchHead = document.createElement("div");
    matchHead.className = "match-head";

    const matchLabel = document.createElement("span");
    matchLabel.textContent = "Match score";

    const matchValue = document.createElement("strong");
    matchValue.textContent = job.score + "%";

    matchHead.append(matchLabel, matchValue);

    const track = document.createElement("div");
    track.className = "match-track";

    const fill = document.createElement("div");
    fill.className = "match-fill";
    fill.style.width = job.score + "%";

    if (job.score >= 70) fill.classList.add("high");
    else if (job.score >= 40) fill.classList.add("medium");
    else fill.classList.add("low");

    track.appendChild(fill);
    matchWrap.append(matchHead, track);
    card.appendChild(matchWrap);

    if (job.matched.length) {
      const tagRow = document.createElement("div");
      tagRow.className = "tag-row";

      job.matched.slice(0, 8).forEach((tag) => {
        const chip = document.createElement("span");
        chip.className = "tag";
        chip.textContent = tag;
        tagRow.appendChild(chip);
      });

      card.appendChild(tagRow);
    }

    if (job.description) {
      const desc = document.createElement("p");
      desc.className = "live-description";
      desc.textContent = shorten(job.description, 260);
      card.appendChild(desc);
    }

    const actions = document.createElement("div");
    actions.className = "live-actions";

    if (job.url) {
      const open = document.createElement("a");
      open.className = "btn small";
      open.href = job.url;
      open.target = "_blank";
      open.rel = "noopener noreferrer";
      open.textContent = "Open Job";

      const save = document.createElement("button");
      save.className = "btn soft small";
      save.type = "button";
      save.textContent = "Save to Tracker";
      save.dataset.liveSave = String(index);

      const copy = document.createElement("button");
      copy.className = "btn soft small";
      copy.type = "button";
      copy.textContent = "Copy Link";
      copy.dataset.liveCopy = job.url;

      actions.append(open, save, copy);
    } else {
      const noLink = document.createElement("span");
      noLink.className = "hint";
      noLink.textContent = "No direct link available.";
      actions.appendChild(noLink);
    }

    card.appendChild(actions);
    liveEls.list.appendChild(card);
  });
}

function handleLiveJobClick(event) {
  const saveBtn = event.target.closest("[data-live-save]");

  if (saveBtn) {
    const job = liveState.jobs[Number(saveBtn.dataset.liveSave)];
    if (job) saveLiveJobToTracker(job);
    return;
  }

  const copyBtn = event.target.closest("[data-live-copy]");

  if (copyBtn) {
    copyText(copyBtn.dataset.liveCopy);
  }
}

function saveLiveJobToTracker(job) {
  const tracker = readTrackerJobs();

  const duplicate = tracker.some((existing) => {
    const sameUrl =
      existing.url &&
      job.url &&
      normalizeUrl(existing.url) === normalizeUrl(job.url);

    const sameTitleCompany =
      String(existing.title || "").toLowerCase() === String(job.title || "").toLowerCase() &&
      String(existing.company || "").toLowerCase() === String(job.company || "").toLowerCase();

    return sameUrl || sameTitleCompany;
  });

  if (duplicate) {
    notify("Already saved in tracker.");
    return;
  }

  const noteParts = [
    "Saved from live job search.",
    "Source: " + (job.source || "Public job board") + "."
  ];

  if (job.score) noteParts.push("Match: " + job.score + "%.");
  if (job.matched && job.matched.length) {
    noteParts.push("Matched: " + job.matched.slice(0, 8).join(", ") + ".");
  }
  if (job.salary) noteParts.push("Salary: " + job.salary + ".");

  tracker.unshift({
    id: createId(),
    title: job.title || "Untitled Job",
    company: job.company || "Company",
    platform: job.source || "Other",
    status: "Saved",
    url: job.url || "",
    notes: noteParts.join(" "),
    createdAt: new Date().toISOString()
  });

  localStorage.setItem(LIVE_TRACKER_KEY, JSON.stringify(tracker));

  notify("Saved to tracker. Refreshing page...");
  setTimeout(() => window.location.reload(), 700);
}

function readTrackerJobs() {
  try {
    const data = JSON.parse(localStorage.getItem(LIVE_TRACKER_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function readProfile() {
  try {
    return JSON.parse(localStorage.getItem(LIVE_PROFILE_KEY) || "{}");
  } catch {
    return {};
  }
}

function matchesQuery(job, tokens) {
  if (!tokens.length) return true;
  return tokens.some((token) => termInText(job.searchText || "", token));
}

function matchesLocation(job, location) {
  if (!location) return true;

  const wanted = String(location).toLowerCase().trim();
  const main = wanted.split("/")[0].trim();
  const remoteWanted = wanted.includes("remote");

  if (!main) return true;

  const jobLocation = String(job.location || "").toLowerCase();
  const isRemote =
    jobLocation.includes("remote") ||
    jobLocation.includes("anywhere") ||
    jobLocation.includes("worldwide") ||
    String(job.source || "").toLowerCase() === "remotive";

  if (jobLocation.includes(main)) return true;
  if (isRemote && (remoteWanted || !wanted)) return true;
  if (isRemote) return true;

  return false;
}

function dedupeJobs(jobs) {
  const seen = new Set();

  return jobs.filter((job) => {
    const key = (
      normalizeUrl(job.url || "") + "|" +
      String(job.title || "").toLowerCase() + "|" +
      String(job.company || "").toLowerCase()
    );

    if (!key.trim() || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function compareJobs(a, b) {
  if (Number(b.score) !== Number(a.score)) {
    return Number(b.score) - Number(a.score);
  }

  const dateA = Date.parse(a.published) || 0;
  const dateB = Date.parse(b.published) || 0;

  return dateB - dateA;
}

function isValidJob(job) {
  return job && job.title && job.url;
}

function parseTokens(value) {
  return String(value || "")
    .split(/[,\n]/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
    .map((item) => item.replace(/[^a-z0-9_-]+/g, "-"))
    .filter(Boolean);
}

function prettyCompany(value) {
  return String(value || "Company")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function uniqueTokens(parts) {
  const seen = new Set();
  const output = [];

  parts.forEach((part) => {
    tokenize(part).forEach((token) => {
      if (token.length < 2 && token !== "c" && token !== "go") return;
      if (LIVE_STOP_WORDS.has(token)) return;
      if (seen.has(token)) return;

      seen.add(token);
      output.push(token);
    });
  });

  return output.slice(0, 18);
}

function tokenize(value) {
  return String(value || "")
    .toLowerCase()
    .match(/[a-z0-9+#.]+/g) || [];
}

function termInText(text, term) {
  const value = String(term || "").trim().toLowerCase();

  if (!value) return false;

  if (/^[a-z0-9+#.]+$/.test(value)) {
    const escaped = escapeRegex(value);
    const pattern = new RegExp("(^|[^a-z0-9+#.])" + escaped + "([^a-z0-9+#.]|$)");
    return pattern.test(String(text || "").toLowerCase());
  }

  return String(text || "").toLowerCase().includes(value);
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stripHtml(value) {
  return String(value || "")
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function shorten(value, max) {
  const text = String(value || "").trim();
  if (text.length <= max) return text;
  return text.slice(0, max).trim() + "...";
}

function cleanText(value, fallback) {
  const text = String(value || "").trim();
  return text || fallback || "";
}

function normalizeUrl(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/+$/, "");
}

function formatDate(value) {
  if (!value) return "";

  try {
    const numeric = Number(value);
    const date = Number.isFinite(numeric) && numeric > 0
      ? new Date(numeric)
      : new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleDateString();
  } catch {
    return "";
  }
}

function createId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

async function copyText(text) {
  if (!text) return;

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

    notify("Link copied.");
  } catch {
    notify("Could not copy link.");
  }
}

function notify(message) {
  if (typeof window.showToast === "function") {
    window.showToast(message);
  } else if (liveEls.summary) {
    liveEls.summary.textContent = message;
  }
}
