# Steam Gamalytic Overlay

<img width="723" height="312" alt="image" src="https://github.com/user-attachments/assets/b37eb9cc-6137-4bef-ba7e-ac4fe60344fe" />

A Chrome extension that adds Gamalytic game analytics data as an overlay on Steam store pages.

## Features

-   Displays game analytics (copies sold, revenue, review scores) directly on Steam store pages
-   Shows wishlist data for unreleased games
-   Stats sit inside Steam's info panel (under developer/publisher), so they never cover page buttons
-   Hover the stats strip for full details; click the ↗ icon to open the game on Gamalytic
-   Works on any Steam app page (`https://store.steampowered.com/app/*`)

## Installation (Developer Mode)

1. **Download the extension**

    **Easiest way (no tools needed):**

    - At the top of this page, click the green **Code** button
    - Click **Download ZIP**
    - Find the downloaded file (usually in your Downloads folder), right-click it and choose **Extract All**
    - You'll get a folder called `steam-gamalytic-overlay-2.0-main`. Keep it somewhere you won't delete it, because Chrome loads the extension from this folder

    **Or, if you use git:**

    ```bash
    git clone https://github.com/monostract/steam-gamalytic-overlay-2.0.git
    cd steam-gamalytic-overlay-2.0
    ```

2. **Open Chrome Extensions page**

    - Go to `chrome://extensions/`
    - Enable "Developer mode" (toggle in top-right corner)

3. **Load the extension**

    - Click "Load unpacked"
    - Select the folder you extracted or cloned (the one that contains `manifest.json`)
    - The extension should now appear in your extensions list

4. **Use the extension**
    - Navigate to any Steam game page (e.g., `https://store.steampowered.com/app/730/`)
    - Look for the stats strip under the developer/publisher rows, next to the header image
    - Hover it for full details; click the ↗ icon to open the game's Gamalytic page

## Screenshots

**Stats strip (default):**
![Stats strip](bodycam-compact.png)

**Detailed view (on hover):**
![Hover view](bodycam-hover.png)

## How it works

The extension automatically detects when you're viewing a Steam app page and:

-   Extracts the App ID from the URL
-   Fetches analytics data from the Gamalytic API
-   Displays key metrics in a strip inside Steam's info panel (falls back to a floating box if Steam's layout changes)
-   Shows different data for released vs unreleased games

## Permissions

-   `storage`: For caching the responses.
-   `https://store.steampowered.com/*`: To inject content on Steam pages
-   `https://gamalytic.com/*`: To fetch game analytics data

## Caching

The extension uses smart caching to reduce API calls and show data changes:

-   **First visit**: Fetches fresh data from Gamalytic API
-   **Within 24 hours**: Shows cached data with "Cached X ago" indicator
-   **After 24 hours**: Fetches fresh data and compares with previous visit
-   **Differences**: Shows changes since last visit (green for increases, red for decreases)

This means fewer API calls while still showing meaningful updates when you revisit games.

---

If you found this useful and enjoy deck-building roguelikes, consider wishlisting our game: [Free of the Land](https://store.steampowered.com/app/3833000/Free_of_the_Land/) on Steam!
