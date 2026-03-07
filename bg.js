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

                if (timeDiff < oneDay) {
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
            const { gamalytic_api_key } = await chrome.storage.local.get("gamalytic_api_key");
            const headers = { accept: "application/json" };
            if (gamalytic_api_key) headers["Authorization"] = `Bearer ${gamalytic_api_key}`;
            const url = `https://api.gamalytic.com/game/${appId}`;
            const res = await fetch(url, { headers });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();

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
