module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");

  if (req.method !== "GET") {
    return res.status(405).json({ error: "Only GET requests are allowed." });
  }

  const rawUrl = req.query.url;

  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    return res.status(400).json({ error: "Missing url parameter." });
  }

  let target;

  try {
    target = new URL(rawUrl);
  } catch {
    return res.status(400).json({ error: "Invalid URL." });
  }

  if (target.protocol !== "https:") {
    return res.status(400).json({ error: "Only HTTPS URLs are allowed." });
  }

  const allowedHosts = new Set([
    "remotive.com",
    "www.remotive.com",
    "boards-api.greenhouse.io",
    "api.lever.co"
  ]);

  if (!allowedHosts.has(target.hostname)) {
    return res.status(403).json({ error: "This website is not allowed." });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(target.toString(), {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "JobApplyHub/1.0"
      }
    });

    const text = await response.text();

    res.status(response.status);
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "s-maxage=600, stale-while-revalidate=3600");

    return res.send(text || "{}");
  } catch (error) {
    return res.status(500).json({
      error: "Proxy request failed.",
      detail: error && error.message ? error.message : "Unknown error"
    });
  } finally {
    clearTimeout(timeout);
  }
};
