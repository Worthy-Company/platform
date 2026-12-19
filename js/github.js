/** Shared GitHub API helpers. Set window.GH_APP_ID before loading (e.g. 'worthy-life', 'worthy-finances'). */

// TEMPORARY one-time key migration — DELETE after everyone has loaded a page once.
// Old life-era key names -> new generic names. Copies only if the new key is empty,
// then removes the old key so this leaves nothing behind.
(function migrateLegacyKeys() {
  try {
    const renames = { life_github_token: 'github_token', life_gh_config: 'data_configuration' };
    for (const [oldKey, newKey] of Object.entries(renames)) {
      const oldVal = localStorage.getItem(oldKey);
      if (oldVal !== null) {
        if (localStorage.getItem(newKey) === null) localStorage.setItem(newKey, oldVal);
        localStorage.removeItem(oldKey);
      }
    }
  } catch (_) { /* localStorage unavailable — nothing to migrate */ }
})();

(function () {
  const appId = (typeof window !== 'undefined' && window.GH_APP_ID) || 'root';
  const GH_USER_AGENT = appId + ' (+https://github.com/worthy-company/root)';
  const GH_MSG = (m) => appId + ': ' + m;
  // The day the access key last worked, kept in this browser so that when GitHub stops accepting it
  // the page can say since when. Written after every request GitHub accepts.
  const LAST_WORKED_KEY = 'github_key_last_worked';
  function ghNoteKeyWorked() {
    try { localStorage.setItem(LAST_WORKED_KEY, new Date().toISOString()); } catch (_) { /* no storage: nothing to remember */ }
  }
  // Access that has lapsed is an ordinary, expected situation, not an error. When GitHub refuses the
  // access key (or it is about to end) the page shows a small panel in plain words and walks the person
  // through getting a new one, then carries on. The person never needs to know what a token is.
  const KEY_LIFETIME_DAYS = 90;      // how long the new access key is asked to last
  const WARN_DAYS = 7;               // how far ahead of the end we offer to refresh
  const EXPIRES_KEY = 'github_key_expires';
  const LATER_KEY = 'github_key_later_until';
  const TRIED_KEY = 'github_key_just_tried';   // in sessionStorage: a new key was just pasted
  const DAY_MS = 24 * 60 * 60 * 1000;
  const store = (() => { try { return localStorage; } catch (_) { return null; } })();
  const dayLabel = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const todayText = () => new Date().toISOString().slice(0, 10);

  function ghRemovePanel() { document.getElementById('gh-access-panel')?.remove(); }
  function ghPanel(html) {
    ghRemovePanel();
    const panel = document.createElement('section');
    panel.id = 'gh-access-panel';
    panel.className = 'card';
    panel.innerHTML = html;
    (document.querySelector('main') || document.body).prepend(panel);
    return panel;
  }
  // The two steps, in place: open GitHub for a new key, paste it here.
  function ghShowSteps(panel, lead) {
    // The access key is limited to the data repositories this browser is set up for, and to reading and
    // writing their files. The names come from the browser's own settings, so a renamed repository
    // needs no change here.
    let repos = [];
    let owner = '';
    try {
      const cfg = JSON.parse(store.getItem('data_configuration') || '{}');
      repos = [cfg.financeDataRepo, cfg.dataRepo].filter(Boolean);
      owner = (repos[0] || '').split('/')[0];
    } catch (_) { /* no settings: the steps still work, without names */ }
    const names = repos.map(r => '<strong>' + r.split('/')[1] + '</strong>').join(' and ');
    const link = 'https://github.com/settings/personal-access-tokens/new?name=' + encodeURIComponent(appId + ' access') +
      '&expires_in=' + KEY_LIFETIME_DAYS + '&contents=write' + (owner ? '&target_name=' + encodeURIComponent(owner) : '');
    panel.innerHTML =
      (lead ? '<p>' + lead + '</p>' : '') +
      '<p>1. <a href="' + link + '" target="_blank" rel="noopener">Open GitHub to make a new access key</a>. ' +
      'It will last ' + KEY_LIFETIME_DAYS + ' days (choose that if GitHub asks). ' +
      (names ? 'When it asks which repositories, choose only ' + names + '. ' : '') +
      'Allow it to read and write contents, and nothing else.</p>' +
      '<p>2. Copy the key GitHub shows you and paste it here.</p>' +
      '<p><label for="gh-new-key">New access key</label> <input type="password" id="gh-new-key" autocomplete="off"> ' +
      '<button type="button" class="btn" id="gh-use-key">Use this key</button></p>';
    panel.querySelector('#gh-use-key').addEventListener('click', () => {
      const key = panel.querySelector('#gh-new-key').value.trim();
      if (!key) return;
      try {
        store.setItem('github_token', key);
        store.setItem(EXPIRES_KEY, new Date(Date.now() + KEY_LIFETIME_DAYS * DAY_MS).toISOString());
        sessionStorage.setItem(TRIED_KEY, '1');
      } catch (_) { /* no storage: the reload below will say so again */ }
      location.reload();
    });
  }
  // Access was refused: say so plainly, with one button.
  function ghShowLapsed() {
    let tried = false;
    try { tried = sessionStorage.getItem(TRIED_KEY) === '1'; sessionStorage.removeItem(TRIED_KEY); } catch (_) { /* nothing */ }
    let when = '';
    try {
      const iso = store.getItem(LAST_WORKED_KEY);
      if (iso) when = ' It last worked on ' + dayLabel(new Date(iso)) + '.';
    } catch (_) { /* no storage: say nothing about when */ }
    if (tried) {
      ghShowSteps(ghPanel(''), 'That access key didn\'t work. A common cause is a part being left out when copying it. Please try again.');
      return;
    }
    const panel = ghPanel('<p>To load your data, we need to refresh your access from this browser.' + when + '</p>' +
      '<p><button type="button" class="btn" id="gh-refresh">Refresh access</button></p>');
    panel.querySelector('#gh-refresh').addEventListener('click', () => ghShowSteps(panel));
  }
  // Access works but ends soon: offer to refresh it now, at most once a day, without getting in the way.
  function ghOfferEarlyRefresh() {
    let left = null;
    try {
      const expires = store.getItem(EXPIRES_KEY);
      if (!expires || store.getItem(LATER_KEY) === todayText()) return;
      left = Math.ceil((new Date(expires).getTime() - Date.now()) / DAY_MS);
    } catch (_) { return; }
    if (left === null || left > WARN_DAYS || left < 1) return;
    const panel = ghPanel('<p>Access to your data from this browser ends in ' + left + ' day' + (left === 1 ? '' : 's') +
      '. Refresh it now, which takes about a minute?</p>' +
      '<p><button type="button" class="btn" id="gh-refresh">Refresh access</button> ' +
      '<button type="button" class="btn secondary" id="gh-later">Later</button></p>');
    panel.querySelector('#gh-refresh').addEventListener('click', () => ghShowSteps(panel));
    panel.querySelector('#gh-later').addEventListener('click', () => {
      try { store.setItem(LATER_KEY, todayText()); } catch (_) { /* nothing */ }
      ghRemovePanel();
    });
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ghOfferEarlyRefresh);
    else ghOfferEarlyRefresh();
  }
  // The error to throw when GitHub answers a request with something other than success.
  async function ghFailure(r, fallback) {
    if (r.status === 401) {
      ghShowLapsed();
      // Thrown only so the code that asked stops; it is not an error to the person (see ghErrorText).
      const lapsed = new Error('To load your data, we need to refresh your access from this browser.');
      lapsed.accessLapsed = true;
      return lapsed;
    }
    return new Error((await r.json().catch(() => ({}))).message || fallback);
  }
  // What a page writes where it reports a failed request. Empty when access has lapsed, because the
  // panel already says that better; otherwise the error, as pages have always written it.
  function ghErrorText(err) {
    return err && err.accessLapsed ? '' : 'Error: ' + (err && err.message);
  }
  async function ghFetch(path, token, opts = {}) {
    const base = (typeof window !== 'undefined' && window.GH_API_BASE) || 'https://api.github.com';
    const r = await fetch(base + path, {
      ...opts,
      // GitHub's contents API GET responses are cacheable, and this app reads
      // the same URL again immediately after writing (to refresh the UI) —
      // without this, the browser's HTTP cache can serve the pre-write
      // snapshot, showing "Saved." while the just-saved item is missing.
      cache: 'no-store',
      headers: {
        'Accept': 'application/vnd.github+json',
        'Authorization': 'Bearer ' + token,
        'User-Agent': GH_USER_AGENT,
        ...(opts.headers || {})
      }
    });
    if (r.ok) ghNoteKeyWorked();
    return r;
  }
  /** Ensure a branch exists; create from mainBranch if not. */
  async function ghEnsureBranch(token, repo, mainBranch, branchName) {
    const [owner, repoName] = repo.split('/');
    const refPath = '/repos/' + owner + '/' + repoName + '/git/ref/heads/' + encodeURIComponent(branchName);
    const r = await ghFetch(refPath, token);
    if (r.ok) return;
    const mainRef = await ghFetch('/repos/' + owner + '/' + repoName + '/git/ref/heads/' + encodeURIComponent(mainBranch), token);
    if (mainRef.status === 401) throw await ghFailure(mainRef, 'GitHub read failed');
    const mainData = await mainRef.json();
    const sha = mainData.object?.sha;
    if (!sha) throw new Error('Could not get base branch sha');
    const create = await ghFetch('/repos/' + owner + '/' + repoName + '/git/refs', token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ref: 'refs/heads/' + branchName, sha })
    });
    if (!create.ok) throw new Error((await create.json().catch(() => ({}))).message || 'Create branch failed');
  }
  /** Read a JSON file; returns { content, sha } or null if 404. */
  async function ghReadFile(token, repo, filePath, ref) {
    const [owner, repoName] = repo.split('/');
    const path = '/repos/' + owner + '/' + repoName + '/contents/' + encodeURIComponent(filePath) + '?ref=' + encodeURIComponent(ref);
    const r = await ghFetch(path, token);
    if (r.status === 404) return null;
    if (!r.ok) throw await ghFailure(r, 'GitHub read failed');
    const data = await r.json();
    const b64 = data.content?.replace(/\n/g, '') || '';
    return { content: JSON.parse(decodeURIComponent(escape(atob(b64)))), sha: data.sha };
  }
  /**
   * List what a folder holds: [{ name, path, type: 'file' | 'dir', sha }]. A folder that is not there,
   * or a path that is a file, gives an empty list, so a page can look first and carry on.
   */
  async function ghListDir(token, repo, dirPath, ref) {
    const [owner, repoName] = repo.split('/');
    const path = '/repos/' + owner + '/' + repoName + '/contents/' + encodeURIComponent(dirPath) + '?ref=' + encodeURIComponent(ref);
    const r = await ghFetch(path, token);
    if (r.status === 404) return [];
    if (!r.ok) throw await ghFailure(r, 'GitHub folder read failed');
    const data = await r.json();
    return Array.isArray(data) ? data.map(e => ({ name: e.name, path: e.path, type: e.type, sha: e.sha })) : [];
  }
  /**
   * GitHub's Contents API can briefly serve a read-replica response that
   * still shows pre-write content right after a PUT succeeds. Poll a plain
   * read until it reflects the sha we just wrote, backing off each try, and
   * give up silently after a few seconds (a normal read error still throws
   * through ghReadFile). This is what lets every page that reads-to-render
   * immediately after a write (goals, artifacts, the finance pages) show
   * the just-saved data without each of them having to know why.
   */
  async function ghWaitForFreshRead(token, repo, filePath, ref, expectedSha, { maxWaitMs = 5000, initialDelayMs = 250 } = {}) {
    const start = Date.now();
    let delay = initialDelayMs;
    while (Date.now() - start < maxWaitMs) {
      const current = await ghReadFile(token, repo, filePath, ref);
      if (current?.sha === expectedSha) return;
      await new Promise(res => setTimeout(res, delay));
      delay = Math.min(delay * 2, 1500);
    }
  }
  /** Write a JSON file (payload object). Waits for a subsequent read on the
   * same ref to reflect the write before returning — see ghWaitForFreshRead. */
  async function ghWriteFile(token, repo, filePath, payload, branchName, sha, message) {
    const [owner, repoName] = repo.split('/');
    const body = {
      message,
      content: btoa(unescape(encodeURIComponent(JSON.stringify(payload, null, 2)))),
      branch: branchName
    };
    if (sha) body.sha = sha;
    const r = await ghFetch('/repos/' + owner + '/' + repoName + '/contents/' + encodeURIComponent(filePath), token, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!r.ok) throw await ghFailure(r, 'GitHub write failed');
    const data = await r.json();
    const newSha = data.content?.sha;
    if (newSha) await ghWaitForFreshRead(token, repo, filePath, branchName, newSha);
    return { sha: newSha, commitSha: data.commit?.sha };
  }
  /**
   * Save a JSON file (payload object, stamped with updatedAt) over whatever
   * is there now. The file may have changed on GitHub between our read and
   * our write (e.g. another save landed first), so on failure retry once
   * with a freshly-read sha.
   */
  async function ghSaveJson(token, repo, filePath, payload, branchName, message) {
    const content = { ...payload, updatedAt: new Date().toISOString() };
    async function attemptOnce() {
      const existing = await ghReadFile(token, repo, filePath, branchName);
      return ghWriteFile(token, repo, filePath, content, branchName, existing?.sha, GH_MSG(message));
    }
    try {
      return await attemptOnce();
    } catch (err) {
      return await attemptOnce();
    }
  }
  /**
   * Change a JSON file that is a plain list and save it. Reads the list fresh, lets `change` return the
   * new list, and writes it; a missing file counts as an empty list. Like ghSaveJson (which stamps an
   * updatedAt onto an object, so it cannot save a bare list), it retries once with a fresh read if the
   * file moved on in between. Returns the saved list.
   */
  async function ghUpdateList(token, repo, filePath, branchName, change, message) {
    async function attemptOnce() {
      const existing = await ghReadFile(token, repo, filePath, branchName);
      const list = change(Array.isArray(existing?.content) ? existing.content : []);
      await ghWriteFile(token, repo, filePath, list, branchName, existing?.sha, GH_MSG(message));
      return list;
    }
    try {
      return await attemptOnce();
    } catch (err) {
      return await attemptOnce();
    }
  }
  /** Create a PR or return existing open PR URL. */
  async function ghCreateOrUpdatePr(token, repo, mainBranch, headBranch, title, body) {
    const [owner, repoName] = repo.split('/');
    const listRes = await ghFetch('/repos/' + owner + '/' + repoName + '/pulls?head=' + encodeURIComponent(owner + ':' + headBranch) + '&base=' + encodeURIComponent(mainBranch) + '&state=open', token);
    const list = await listRes.json();
    if (Array.isArray(list) && list.length > 0) return list[0].html_url;
    const createRes = await ghFetch('/repos/' + owner + '/' + repoName + '/pulls', token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, body, head: headBranch, base: mainBranch })
    });
    if (!createRes.ok) throw new Error((await createRes.json().catch(() => ({}))).message || 'PR create failed');
    const pr = await createRes.json();
    return pr.html_url;
  }
  // The branch of the finance data repo used when none is configured. One
  // definition, so Setup and every page that reads the config agree.
  window.DEFAULT_DATA_BRANCH = 'updates';
  window.GH_USER_AGENT = GH_USER_AGENT;
  window.GH_MSG = GH_MSG;
  window.ghFetch = ghFetch;
  window.ghErrorText = ghErrorText;
  window.ghEnsureBranch = ghEnsureBranch;
  window.ghReadFile = ghReadFile;
  window.ghListDir = ghListDir;
  window.ghWriteFile = ghWriteFile;
  window.ghSaveJson = ghSaveJson;
  window.ghUpdateList = ghUpdateList;
  window.ghWaitForFreshRead = ghWaitForFreshRead;
  window.ghCreateOrUpdatePr = ghCreateOrUpdatePr;
})();
