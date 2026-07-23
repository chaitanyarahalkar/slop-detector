import {
  DEFAULT_SETTINGS,
  type Msg,
  type Settings,
  type TestKeyResponse,
} from "../core/types";

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

let settings: Settings = { ...DEFAULT_SETTINGS };

function normalizeAllowlist(raw: string): string[] {
  return [
    ...new Set(
      raw
        .split("\n")
        .map((l) => l.trim().replace(/^@/, "").toLowerCase())
        .filter((l) => /^[a-z0-9_]{1,20}$/.test(l)),
    ),
  ];
}

async function main(): Promise<void> {
  const stored = await chrome.storage.local.get("settings");
  settings = { ...DEFAULT_SETTINGS, ...(stored.settings ?? {}) };

  const keyInput = $<HTMLInputElement>("#api-key");
  const llmEnabled = $<HTMLInputElement>("#llm-enabled");
  const allowlist = $<HTMLTextAreaElement>("#allowlist");

  keyInput.value = settings.apiKey ?? "";
  llmEnabled.checked = settings.llmEnabled;
  allowlist.value = settings.allowlist.join("\n");

  $("#show-key").addEventListener("click", () => {
    keyInput.type = keyInput.type === "password" ? "text" : "password";
  });

  $("#test-key").addEventListener("click", async () => {
    const status = $("#key-status");
    const key = keyInput.value.trim();
    if (!key) {
      status.textContent = "Enter a key first.";
      return;
    }
    status.textContent = "Testing…";
    try {
      const msg: Msg = { kind: "TEST_API_KEY", apiKey: key };
      const res = await chrome.runtime.sendMessage<Msg, TestKeyResponse>(msg);
      status.textContent = res?.ok ? "✓ Key works." : `✗ ${res?.error ?? "Test failed."}`;
    } catch {
      status.textContent = "✗ Could not reach the service worker.";
    }
  });

  $("#save").addEventListener("click", () => {
    settings = {
      ...settings,
      apiKey: keyInput.value.trim() || null,
      llmEnabled: llmEnabled.checked,
      allowlist: normalizeAllowlist(allowlist.value),
    };
    chrome.storage.local.set({ settings }).then(() => {
      allowlist.value = settings.allowlist.join("\n");
      const s = $("#save-status");
      s.textContent = "Saved.";
      setTimeout(() => (s.textContent = ""), 2000);
    });
  });

  // Reflect allowlist additions made from the feed while this page is open.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes.settings) return;
    const next: Settings = { ...DEFAULT_SETTINGS, ...(changes.settings.newValue ?? {}) };
    if (next.allowlist.join() !== settings.allowlist.join()) {
      settings = next;
      allowlist.value = next.allowlist.join("\n");
    }
  });
}

main();
