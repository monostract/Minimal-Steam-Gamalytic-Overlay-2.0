(function () {
    const m = location.pathname.match(/\/app\/(\d+)\b/);
    if (!m) return;
    const appId = m[1];

    chrome.runtime.sendMessage({ type: "fetchGamalytic", appId }, (res) => {
        if (!res?.ok || !res.data) {
            drawOverlay({ appId, released: false, error: res?.error || "No data" });
            return;
        }

        const d = res.data;
        const previousData = res.previousData;
        const lastVisit = res.lastVisit;
        const cacheAge = res.cacheAge;
        const isCached = res.cached;

        const released = d.unreleased === false;

        const copiesSold =
            d.copiesSold ?? d.owners ?? d?.estimateDetails?.reviewBased ?? 0;

        const revenue =
            d.revenue ??
            d.totalRevenue ??
            d.grossRevenue ??
            d.netRevenue ??
            d?.estimateDetails?.revenue ??
            null;

        const reviewScore = d.reviewScore ?? d?.history?.at(-1)?.score ?? null;

        const reviewCount =
            d.reviewsSteam ?? d.reviews ?? d?.history?.at(-1)?.reviews ?? null;

        const wishlists = d.wishlists ?? d?.history?.at(-1)?.wishlists ?? null;

        // Additional metrics that might be available
        const peakPlayers = d.peakPlayers ?? d?.history?.at(-1)?.peakPlayers ?? null;
        const currentPlayers =
            d.currentPlayers ?? d?.history?.at(-1)?.currentPlayers ?? null;
        const price = d.price ?? d.currentPrice ?? null;
        const releaseDate = d.releaseDate ?? d.releasedAt ?? null;

        // Calculate differences if we have previous data
        let differences = null;
        if (previousData) {
            const prevReleased = previousData.unreleased === false;
            const prevCopiesSold =
                previousData.copiesSold ??
                previousData.owners ??
                previousData?.estimateDetails?.reviewBased ??
                0;
            const prevRevenue =
                previousData.revenue ??
                previousData.totalRevenue ??
                previousData.grossRevenue ??
                previousData.netRevenue ??
                previousData?.estimateDetails?.revenue ??
                null;
            const prevReviewScore =
                previousData.reviewScore ?? previousData?.history?.at(-1)?.score ?? null;
            const prevReviewCount =
                previousData.reviewsSteam ??
                previousData.reviews ??
                previousData?.history?.at(-1)?.reviews ??
                null;
            const prevWishlists =
                previousData.wishlists ??
                previousData?.history?.at(-1)?.wishlists ??
                null;

            differences = {
                copiesSold: Number(copiesSold) - Number(prevCopiesSold),
                revenue: Number(revenue) - Number(prevRevenue),
                reviewScore: Number(reviewScore) - Number(prevReviewScore),
                reviewCount: Number(reviewCount) - Number(prevReviewCount),
                wishlists: Number(wishlists) - Number(prevWishlists),
            };
        }

        drawOverlay({
            appId,
            released,
            copiesSold,
            revenue,
            reviewScore,
            reviewCount,
            wishlists,
            peakPlayers,
            currentPlayers,
            price,
            releaseDate,
            avgPlaytime: d.avgPlaytime ?? d?.history?.at(-1)?.avgPlaytime ?? null,
            followers: d.followers ?? d?.history?.at(-1)?.followers ?? null,
            countryData: d.countryData ?? null,
            history: d.history ?? [],
            audienceOverlap: d.audienceOverlap ?? [],
            raw: d,
            differences,
            lastVisit,
            cacheAge,
            isCached,
        });
    });

    function fmtInt(v) {
        if (v == null || v === "N/A") return "N/A";
        const n = Number(v);
        return Number.isFinite(n) ? n.toLocaleString() : String(v);
    }

    function fmtCompact(v) {
        if (v == null || v === "N/A") return "N/A";
        const n = Number(v);
        if (!Number.isFinite(n)) return String(v);

        if (n >= 1000000) {
            return (n / 1000000).toFixed(1) + "m";
        } else if (n >= 1000) {
            return (n / 1000).toFixed(1) + "k";
        }
        return n.toLocaleString();
    }

    function fmtMoney(v) {
        if (v == null) return "N/A";
        const n = Number(v);
        return Number.isFinite(n) ? "$" + Math.round(n).toLocaleString() : String(v);
    }

    function fmtCompactMoney(v) {
        if (v == null) return "N/A";
        const n = Number(v);
        return Number.isFinite(n) ? "$" + fmtCompact(n) : String(v);
    }

    function fmtPrice(v) {
        if (v == null) return "N/A";
        const n = Number(v);
        return Number.isFinite(n) ? "$" + n.toFixed(2) : String(v);
    }

    function fmtTimeAgo(timestamp) {
        if (!timestamp) return null;
        const now = Date.now();
        const diff = now - timestamp;
        const minutes = Math.floor(diff / (1000 * 60));
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));

        if (days > 0) return `${days}d ago`;
        if (hours > 0) return `${hours}h ago`;
        if (minutes > 0) return `${minutes}m ago`;
        return "Just now";
    }

    function fmtDiff(value, label) {
        if (value == null || value === 0) return null;
        const sign = value > 0 ? "+" : "";
        return `${sign}${fmtInt(value)} ${label}`;
    }

    function fmtPlaytime(hours) {
        if (hours == null || !Number.isFinite(Number(hours))) return "N/A";
        const h = Number(hours);
        if (h >= 1) return h.toFixed(1) + "h";
        return Math.round(h * 60) + "m";
    }

    const COUNTRY_NAMES = { cn: "CN", us: "US", br: "BR", de: "DE", ru: "RU", kr: "KR", jp: "JP", fr: "FR", gb: "GB", pl: "PL", tr: "TR", tw: "TW", it: "IT", es: "ES", nl: "NL", mx: "MX", id: "ID", th: "TH", vn: "VN", ar: "AR" };

    function drawOverlay({
        appId,
        released,
        copiesSold,
        revenue,
        reviewScore,
        reviewCount,
        wishlists,
        peakPlayers,
        currentPlayers,
        price,
        releaseDate,
        avgPlaytime = null,
        followers = null,
        countryData = null,
        history = [],
        audienceOverlap = [],
        error,
        raw,
        differences,
        lastVisit,
        cacheAge,
        isCached,
    }) {
        const id = "gamalytic-overlay";
        if (document.getElementById(id)) return;

        const box = document.createElement("div");

        // Find Steam's info panel beside the header image (reviews, release date, developer)
        const anchor =
            document.querySelector(".glance_ctn_responsive_left") ||
            document.querySelector(".glance_ctn");
        const inline = !!anchor;

        Object.assign(box.style, inline
            ? {
                position: "relative",
                marginTop: "10px",
                marginRight: "12px",
                padding: "6px 8px",
                background: "rgba(0,0,0,0.25)",
                borderRadius: "3px",
                color: "#c6d4df",
                font: "12px/1.45 'Motiva Sans', Arial, Helvetica, sans-serif",
                cursor: "default",
            }
            : {
                // Fallback if Steam changes its layout: old floating box
                position: "fixed",
                top: "150px",
                right: "12px",
                zIndex: "2147483647",
                background: "rgba(0,0,0,0.84)",
                color: "#fff",
                font: "12px/1.45 system-ui, -apple-system, Segoe UI, Arial",
                padding: "8px 10px",
                borderRadius: "6px",
                boxShadow: "0 2px 10px rgba(0,0,0,0.45)",
                maxWidth: "200px",
                whiteSpace: "nowrap",
                cursor: "default",
            });
        box.id = id;

        // Create compact view
        const compactView = document.createElement("div");
        compactView.style.display = "flex";
        compactView.style.flexDirection = inline ? "row" : "column";
        compactView.style.flexWrap = "wrap";
        compactView.style.alignItems = "baseline";
        compactView.style.gap = inline ? "2px 12px" : "2px";
        compactView.style.fontSize = "11px";

        // Create detailed view
        const detailedView = document.createElement("div");
        detailedView.style.display = "none";
        detailedView.style.flexDirection = "column";
        detailedView.style.gap = "4px";
        detailedView.style.position = "relative";
        if (inline) {
            Object.assign(detailedView.style, {
                position: "absolute",
                zIndex: "2147483647",
                width: "300px",
                padding: "10px 12px",
                background: "rgba(0,0,0,0.92)",
                color: "#fff",
                borderRadius: "6px",
                boxShadow: "0 2px 10px rgba(0,0,0,0.45)",
                whiteSpace: "nowrap",
                boxSizing: "border-box",
            });
        }

        const openBtn = document.createElement("button");
        openBtn.type = "button";
        openBtn.title = "Open in Gamalytic";
        openBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="pointer-events:none"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`;
        openBtn.addEventListener("mouseenter", () => { openBtn.style.background = "rgba(255,255,255,0.1)"; });
        openBtn.addEventListener("mouseleave", () => { openBtn.style.background = "transparent"; });
        Object.assign(openBtn.style, {
            position: "absolute",
            top: "0",
            right: "0",
            padding: "4px",
            background: "transparent",
            border: "none",
            borderRadius: "4px",
            color: "#93c5fd",
            cursor: "pointer",
            zIndex: "1",
        });
        openBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            window.open(`https://gamalytic.com/game/${appId}`, "_blank", "noopener");
        });
        detailedView.appendChild(openBtn);

        // Add both views to box
        box.appendChild(compactView);
        box.appendChild(detailedView);

        // Hover events
        let hideTimer = null;
        const showDetails = () => {
            clearTimeout(hideTimer);
            if (inline) {
                // Place the popover right under the strip (in page coordinates)
                const r = box.getBoundingClientRect();
                detailedView.style.left = r.left + window.scrollX + "px";
                detailedView.style.top = r.bottom + window.scrollY + 2 + "px";
                detailedView.style.display = "flex";
                return;
            }
            compactView.style.display = "none";
            detailedView.style.display = "flex";
            box.style.maxWidth = audienceOverlap.length > 0 ? "320px" : "300px";
            box.style.padding = "10px 12px";
        };
        const hideDetails = () => {
            if (inline) {
                detailedView.style.display = "none";
                return;
            }
            compactView.style.display = "flex";
            detailedView.style.display = "none";
            box.style.maxWidth = "200px";
            box.style.padding = "8px 10px";
        };
        // Small delay so the mouse can travel from the strip into the popover
        const scheduleHide = () => {
            clearTimeout(hideTimer);
            hideTimer = setTimeout(hideDetails, inline ? 250 : 0);
        };

        box.addEventListener("mouseenter", showDetails);
        box.addEventListener("mouseleave", scheduleHide);
        if (inline) {
            detailedView.addEventListener("mouseenter", () => clearTimeout(hideTimer));
            detailedView.addEventListener("mouseleave", scheduleHide);
        }

        const line = (label, value, diffValue = null) => {
            const row = document.createElement("div");
            row.style.display = "flex";
            row.style.gap = "6px";
            const k = document.createElement("span");
            k.textContent = label + ":";
            k.style.opacity = "0.75";
            const v = document.createElement("span");
            v.textContent = value;
            v.style.fontWeight = "600";
            row.append(k, v);

            // Add difference if available
            if (diffValue !== null && diffValue !== 0) {
                const diff = document.createElement("span");
                diff.textContent = ` (${diffValue > 0 ? "+" : ""}${fmtInt(diffValue)})`;
                diff.style.fontSize = "12px";
                diff.style.opacity = "0.7";
                diff.style.color = diffValue > 0 ? "#4ade80" : "#f87171";
                row.append(diff);
            }

            return row;
        };

        // Compact view content
        const stat = (label, value) => inline
            ? `<span><span style="color:#556772;text-transform:uppercase;font-size:10px">${label}</span> <span style="color:#66c0f4;font-weight:600">${value}</span></span>`
            : `<div style="font-weight:600">${label}: ${value}</div>`;
        const brand = "";
        if (error && !released) {
            compactView.innerHTML = brand + stat("Status", "No data");
        } else if (released) {
            compactView.innerHTML = brand +
                stat("Sold", fmtCompact(copiesSold)) +
                stat("Revenue", fmtCompactMoney(revenue)) +
                stat("Reviews", reviewScore ? Math.round(Number(reviewScore)) + "%" : "N/A");
        } else {
            compactView.innerHTML = brand +
                stat("Wishlists", fmtCompact(wishlists)) +
                stat("Status", "Unreleased");
        }

        // Detailed view header
        const header = document.createElement("div");
        const gameTitle =
            document.querySelector(".apphub_AppName")?.textContent ||
            document.querySelector("h1")?.textContent ||
            `AppID ${appId}`;
        header.textContent = gameTitle;
        header.style.opacity = "0.8";
        header.style.marginBottom = "6px";
        header.style.fontWeight = "600";
        header.style.fontSize = "11px";
        header.style.maxWidth = "260px";
        header.style.paddingRight = "20px";
        header.style.overflow = "hidden";
        header.style.textOverflow = "ellipsis";
        header.style.whiteSpace = "nowrap";
        detailedView.append(header);

        // Add cache status and time info
        if (isCached) {
            const cacheInfo = document.createElement("div");
            cacheInfo.textContent = `Cached ${fmtTimeAgo(lastVisit)}`;
            cacheInfo.style.opacity = "0.6";
            cacheInfo.style.fontSize = "10px";
            cacheInfo.style.marginBottom = "4px";
            detailedView.append(cacheInfo);
        } else if (lastVisit) {
            const timeInfo = document.createElement("div");
            timeInfo.textContent = `Last seen ${fmtTimeAgo(lastVisit)}`;
            timeInfo.style.opacity = "0.6";
            timeInfo.style.fontSize = "10px";
            timeInfo.style.marginBottom = "4px";
            detailedView.append(timeInfo);
        }

        if (released) {
            detailedView.append(
                line("Copies sold", fmtInt(copiesSold), differences?.copiesSold),
                line("Gross revenue", fmtMoney(revenue), differences?.revenue),
                line(
                    "Review score",
                    reviewScore == null
                        ? "N/A"
                        : `${Math.round(Number(reviewScore))}% (${fmtInt(reviewCount)})`,
                    differences?.reviewCount
                )
            );

            // Show additional metrics if available
            if (peakPlayers) {
                detailedView.append(line("Peak players", fmtInt(peakPlayers)));
            }
            if (currentPlayers) {
                detailedView.append(line("Current players", fmtInt(currentPlayers)));
            }
            if (avgPlaytime != null || followers != null) {
                const row = document.createElement("div");
                row.style.display = "flex";
                row.style.gap = "12px";
                row.style.alignItems = "center";
                row.style.fontSize = "11px";
                if (avgPlaytime != null) {
                    const playEl = document.createElement("span");
                    playEl.style.display = "inline-flex";
                    playEl.style.alignItems = "center";
                    playEl.style.gap = "4px";
                    playEl.title = `Average playtime: ${fmtPlaytime(avgPlaytime)}`;
                    playEl.innerHTML = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="pointer-events:none;flex-shrink:0"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg><span>${fmtPlaytime(avgPlaytime)}</span>`;
                    row.append(playEl);
                }
                if (followers != null) {
                    const folEl = document.createElement("span");
                    folEl.style.display = "inline-flex";
                    folEl.style.alignItems = "center";
                    folEl.style.gap = "4px";
                    folEl.title = `Followers: ${fmtInt(followers)}`;
                    folEl.innerHTML = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="pointer-events:none;flex-shrink:0"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg><span>${fmtCompact(followers)}</span>`;
                    row.append(folEl);
                }
                detailedView.append(row);
            }
        } else {
            // unreleased game
            if (!(Number(copiesSold) > 0)) {
                detailedView.append(
                    line("Wishlists", fmtInt(wishlists), differences?.wishlists)
                );
            }
            if (followers != null) {
                const folEl = document.createElement("span");
                folEl.style.display = "inline-flex";
                folEl.style.alignItems = "center";
                folEl.style.gap = "4px";
                folEl.title = `Followers: ${fmtInt(followers)}`;
                folEl.innerHTML = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="pointer-events:none;flex-shrink:0"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg><span>${fmtCompact(followers)}</span>`;
                detailedView.append(folEl);
            }
            if (releaseDate) {
                detailedView.append(line("Release date", releaseDate));
            }
            detailedView.append(line("Status", "Unreleased"));
        }

        // post-release wishlists only if no sales data
        if (released && !(Number(copiesSold) > 0)) {
            detailedView.append(
                line("Wishlists", fmtInt(wishlists), differences?.wishlists)
            );
        }

        if (countryData && typeof countryData === "object") {
            const entries = Object.entries(countryData)
                .filter(([, v]) => Number.isFinite(Number(v)))
                .sort((a, b) => Number(b[1]) - Number(a[1]))
                .slice(0, 5);
            if (entries.length > 0) {
                const section = document.createElement("div");
                const label = document.createElement("div");
                label.textContent = "Top regions:";
                label.style.opacity = "0.75";
                label.style.fontSize = "10px";
                label.style.marginBottom = "2px";
                section.append(label);
                const row = document.createElement("div");
                row.style.display = "flex";
                row.style.flexWrap = "wrap";
                row.style.gap = "4px 8px";
                row.style.fontSize = "11px";
                row.style.fontWeight = "600";
                for (const [k, v] of entries) {
                    const span = document.createElement("span");
                    span.textContent = `${COUNTRY_NAMES[k] || k.toUpperCase()}: ${Number(v).toFixed(1)}%`;
                    row.append(span);
                }
                section.append(row);
                detailedView.append(section);
            }
        }

        if (history.length >= 2 && released) {
            const data = history.slice(-24).filter((h) => Number.isFinite(Number(h.sales ?? h.revenue ?? 0)));
            const values = data.map((h) => Number(h.sales ?? h.revenue ?? 0));
            if (values.length >= 2) {
                const min = Math.min(...values);
                const max = Math.max(...values);
                const range = max - min || 1;
                const w = 100;
                const h = 24;
                const pad = 2;
                const pts = values.map((v, i) => {
                    const x = pad + (i / (values.length - 1)) * (w - 2 * pad);
                    const y = h - pad - ((v - min) / range) * (h - 2 * pad);
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                }).join(" ");
                const spark = document.createElement("div");
                spark.style.marginTop = "6px";
                spark.style.position = "relative";
                spark.style.width = "100%";
                const label = document.createElement("div");
                label.textContent = "Sales trend";
                label.style.opacity = "0.75";
                label.style.fontSize = "10px";
                label.style.marginBottom = "2px";
                spark.append(label);
                const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
                svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
                svg.setAttribute("width", "100%");
                svg.setAttribute("height", String(h));
                svg.setAttribute("preserveAspectRatio", "none");
                svg.style.display = "block";
                svg.style.cursor = "crosshair";
                const poly = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
                poly.setAttribute("points", pts);
                poly.setAttribute("fill", "none");
                poly.setAttribute("stroke", "#93c5fd");
                poly.setAttribute("stroke-width", "1.5");
                svg.appendChild(poly);
                const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
                dot.setAttribute("r", "3");
                dot.setAttribute("fill", "#93c5fd");
                dot.setAttribute("visibility", "hidden");
                svg.appendChild(dot);
                const overlay = document.createElementNS("http://www.w3.org/2000/svg", "rect");
                overlay.setAttribute("width", w);
                overlay.setAttribute("height", h);
                overlay.setAttribute("fill", "transparent");
                svg.appendChild(overlay);
                const tooltip = document.createElement("div");
                tooltip.style.cssText = "position:absolute;bottom:100%;left:50%;transform:translateX(-50%);margin-bottom:4px;padding:4px 6px;background:rgba(0,0,0,0.9);border-radius:4px;font-size:10px;pointer-events:none;opacity:0;transition:opacity 0.1s;z-index:10;max-width:200px";
                spark.append(tooltip);
                spark.append(svg);
                const fmtDate = (ts) => {
                    if (!ts) return "—";
                    const d = new Date(ts);
                    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
                };
                overlay.addEventListener("mousemove", (e) => {
                    const rect = svg.getBoundingClientRect();
                    const x = (e.clientX - rect.left) / rect.width * w;
                    const idx = Math.round((x - pad) / (w - 2 * pad) * (data.length - 1));
                    const i = Math.max(0, Math.min(idx, data.length - 1));
                    const pt = data[i];
                    const prev = i > 0 ? data[i - 1] : null;
                    const v = values[i];
                    const px = pad + (i / (values.length - 1)) * (w - 2 * pad);
                    const py = h - pad - ((v - min) / range) * (h - 2 * pad);
                    dot.setAttribute("cx", px);
                    dot.setAttribute("cy", py);
                    dot.setAttribute("visibility", "visible");
                    const sales = pt.sales ?? pt.revenue ?? 0;
                    const salesPrev = prev ? (prev.sales ?? prev.revenue ?? 0) : null;
                    const salesChange = salesPrev != null ? Number(sales) - Number(salesPrev) : null;
                    const revenue = pt.revenue ?? 0;
                    const revenuePrev = prev ? (prev.revenue ?? 0) : null;
                    const revenueChange = revenuePrev != null ? Number(revenue) - Number(revenuePrev) : null;
                    const reviews = pt.reviews ?? 0;
                    const reviewsPrev = prev ? (prev.reviews ?? 0) : null;
                    const reviewsChange = reviewsPrev != null ? Number(reviews) - Number(reviewsPrev) : null;
                    const fmtChange = (n) => (n > 0 ? `+${fmtInt(n)}` : n < 0 ? fmtInt(n) : "");
                    const small = (t) => `<span style="font-size:8px;opacity:0.7">${t}</span>`;
                    const parts = [fmtDate(pt.timeStamp)];
                    parts.push(`Sales: ${salesChange != null && salesChange !== 0 ? `${fmtChange(salesChange)} ` : ""}${small(fmtCompact(sales))}`);
                    if (revenue > 0) parts.push(`Revenue: ${revenueChange != null && revenueChange !== 0 ? `${fmtChange(revenueChange)} ` : ""}${small(fmtCompactMoney(revenue))}`);
                    if (reviews > 0) parts.push(`Reviews: ${reviewsChange != null && reviewsChange !== 0 ? `${fmtChange(reviewsChange)} ` : ""}${small(fmtCompact(reviews))}`);
                    if (pt.score != null) parts.push(`Score: ${pt.score}%`);
                    tooltip.innerHTML = parts.join("<br>");
                    tooltip.style.opacity = "1";
                });
                overlay.addEventListener("mouseleave", () => {
                    dot.setAttribute("visibility", "hidden");
                    tooltip.style.opacity = "0";
                });
                detailedView.append(spark);
            }
        }

        if (audienceOverlap.length > 0) {
            const section = document.createElement("div");
            section.style.marginTop = "8px";
            section.style.paddingTop = "6px";
            section.style.borderTop = "1px solid rgba(255,255,255,0.2)";
            const label = document.createElement("div");
            label.textContent = "Audience Overlap";
            label.style.opacity = "0.75";
            label.style.fontSize = "10px";
            label.style.marginBottom = "4px";
            section.append(label);
            const list = document.createElement("div");
            list.style.display = "flex";
            list.style.flexDirection = "column";
            list.style.gap = "2px";
            for (const g of audienceOverlap.slice(0, 5)) {
                const pct = Number(g.link);
                const pctStr = Number.isFinite(pct) ? Math.round(pct * 100) + "%" : "";
                const a = document.createElement("a");
                a.href = `https://store.steampowered.com/app/${g.steamId}`;
                a.target = "_blank";
                a.rel = "noopener";
                a.textContent = `${g.name || `App ${g.steamId}`}${pctStr ? ` (${pctStr})` : ""}`;
                a.style.color = "#93c5fd";
                a.style.fontSize = "11px";
                a.style.textDecoration = "none";
                a.style.overflow = "hidden";
                a.style.textOverflow = "ellipsis";
                a.style.whiteSpace = "nowrap";
                a.style.cursor = "pointer";
                list.append(a);
            }
            section.append(list);
            detailedView.append(section);
        }

        if (error) {
            const err = document.createElement("div");
            err.textContent = `API error: ${error}`;
            err.style.marginTop = "6px";
            err.style.opacity = "0.7";
            detailedView.append(err);
        }

        if (raw != null) console.debug("[Gamalytic] Raw API response:", raw);
        console.debug("[Gamalytic] Extracted values:", {
            copiesSold,
            revenue,
            reviewScore,
            reviewCount,
            wishlists,
            peakPlayers,
            currentPlayers,
            price,
            releaseDate,
            released,
        });

        if (inline) {
            anchor.appendChild(box);
            // Popover lives on <body> so it isn't cut off by Steam's panel
            document.body.appendChild(detailedView);
        } else {
            document.body.appendChild(box);
        }
    }
})();
