const apiKeyEl = document.getElementById("apiKey");
const saveBtn = document.getElementById("save");
const statusEl = document.getElementById("status");

chrome.storage.local.get("gamalytic_api_key", (v) => {
    if (v.gamalytic_api_key) apiKeyEl.value = v.gamalytic_api_key;
});

saveBtn.addEventListener("click", () => {
    const key = apiKeyEl.value.trim();
    chrome.storage.local.set({ gamalytic_api_key: key || null }, () => {
        statusEl.textContent = "Saved.";
        statusEl.style.color = "#0a0";
        setTimeout(() => { statusEl.textContent = ""; }, 2000);
    });
});
