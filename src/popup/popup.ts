import { DEFAULT_SETTINGS, type Sensitivity, type Settings, type Stats } from "../core/types";

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

let settings: Settings = { ...DEFAULT_SETTINGS };

function save(): void {
  chrome.storage.local.set({ settings });
}

let apiKeyInvalid = false;

function renderSettings(): void {
  $<HTMLInputElement>("#enabled").checked = settings.enabled;
  const radio = document.querySelector<HTMLInputElement>(
    `#sensitivity input[value="${settings.sensitivity}"]`,
  );
  if (radio) radio.checked = true;
  $("#llm-status").textContent =
    settings.apiKey && settings.llmEnabled
      ? apiKeyInvalid
        ? "AI verification: ⚠ API key invalid"
        : "AI verification: on"
      : "AI verification: off — add API key in Options";
}

function renderStats(stats: Partial<Stats> | undefined): void {
  const s: Stats = {
    scanned: 0,
    flagged: 0,
    blocked: 0,
    llmCalls: 0,
    llmFlagged: 0,
    since: Date.now(),
    ...(stats ?? {}),
  };
  $("#stat-scanned").textContent = String(s.scanned);
  $("#stat-flagged").textContent = String(s.flagged);
  $("#stat-blocked").textContent = String(s.blocked);
  $("#stat-llm").textContent = String(s.llmCalls);
  $("#since").textContent = `since ${new Date(s.since).toLocaleDateString()}`;
}

async function main(): Promise<void> {
  const stored = await chrome.storage.local.get(["settings", "stats", "apiKeyInvalid"]);
  settings = { ...DEFAULT_SETTINGS, ...(stored.settings ?? {}) };
  apiKeyInvalid = stored.apiKeyInvalid === true;
  renderSettings();
  renderStats(stored.stats);

  $<HTMLInputElement>("#enabled").addEventListener("change", (e) => {
    settings.enabled = (e.target as HTMLInputElement).checked;
    save();
  });

  $("#sensitivity").addEventListener("change", (e) => {
    const v = (e.target as HTMLInputElement).value as Sensitivity;
    settings.sensitivity = v;
    save();
  });

  $("#reset").addEventListener("click", () => {
    const fresh: Stats = {
      scanned: 0,
      flagged: 0,
      blocked: 0,
      llmCalls: 0,
      llmFlagged: 0,
      since: Date.now(),
    };
    chrome.storage.local.set({ stats: fresh });
    renderStats(fresh);
  });

  $("#open-options").addEventListener("click", (e) => {
    e.preventDefault();
    chrome.runtime.openOptionsPage();
  });

  // Live-update stats while the popup is open.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.stats) renderStats(changes.stats.newValue);
  });
}

main();
