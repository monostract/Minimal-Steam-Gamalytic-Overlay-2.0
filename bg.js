chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({
        id: "openInGamalytic",
        title: "Open in Gamalytic",
        documentUrlPatterns: ["https://store.steampowered.com/app/*"],
    });
});

chrome.contextMenus.onClicked.addListener(async (_info, tab) => {
    if (_info.menuItemId !== "openInGamalytic" || !tab?.url) return;
    const m = tab.url.match(/store\.steampowered\.com\/app\/(\d+)/);
    if (!m) return;
    chrome.tabs.create({ url: `https://gamalytic.com/game/${m[1]}` });
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type !== "fetchGamalytic") return;

    (async () => {
        try {
            const appId = msg.appId;
            const cacheKey = `gamalytic_${appId}`;
            const now = Date.now();
            const oneDay = 24 * 60 * 60 * 1000;

            // Check cache first
            const cached = await chrome.storage.local.get(cacheKey);
            if (cached[cacheKey]) {
                const { data, timestamp } = cached[cacheKey];
                const timeDiff = now - timestamp;
                const hasData = data && (data.steamId != null || data.copiesSold != null || data.name != null);

                if (hasData && timeDiff < oneDay) {
                    // Serve cached data
                    sendResponse({
                        ok: true,
                        data,
                        cached: true,
                        cacheAge: timeDiff,
                        lastVisit: timestamp,
                    });
                    return;
                }
            }

            // Fetch fresh data
            const url = `https://gamalytic.com/api/game-details/${appId}`;
            const res = await fetch(url, { headers: { accept: "application/json" } });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const json = await res.json();
            const data = json?.data;
            if (!data || typeof data !== "object")
                throw new Error("No game data in response");

            // Store in cache
            await chrome.storage.local.set({
                [cacheKey]: { data, timestamp: now },
            });

            // Get previous data for comparison
            const previousData = cached[cacheKey]?.data || null;
            const lastVisit = cached[cacheKey]?.timestamp || null;

            sendResponse({
                ok: true,
                data,
                cached: false,
                previousData,
                lastVisit,
                cacheAge: null,
            });
        } catch (e) {
            sendResponse({ ok: false, error: String(e) });
        }
    })();
    return true; // keep channel open for async sendResponse
});

