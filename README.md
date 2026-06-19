# BigQuery Release Pulse

A premium, modern, dark-themed web application built with **Python Flask** and **Vanilla HTML5, CSS3, and JavaScript** that fetches, caches, parses, and visualizes the official Google Cloud BigQuery Release Notes feed in a responsive dashboard interface.

---

## 📸 Dashboard Interface Preview

Here is a visual overview of the running application:

![Dashboard Preview](dashboard_preview.png)

---

## ✨ Key Features

*   **Granular Release Parsing**: The default BigQuery XML feed groups multiple notes under a single date chunk. The server-side regex parser extracts and splits these HTML segments into distinct, individual change items (e.g., Features, Changes, Announcements, Issues, Deprecations).
*   **Aesthetic Timeline & Layout**: Uses custom glassmorphism panels, glowing borders, smooth hover micro-animations, and Outfit typography. A vertical timeline connects cards chronologically.
*   **Subsecond Search & Category Filtering**: Search and match keywords through contents, titles, or dates instantly. Filter cards via sidebar chips that show current dataset category counts.
*   **Local Bookmark Persistence**: Select and star important release notes. Bookmarks persist across sessions using the browser's `localStorage` and can be isolated with a "Bookmarked Only" toggle.
*   **One-Click Twitter (X) Sharing**: Dynamically generates pre-formatted tweets, stripping out HTML and truncating plain text automatically to fit Twitter's character limit.
*   **Performant In-Memory Cache**: Implements a 5-minute caching mechanism in Flask to prevent spamming Google's servers on page loads. Includes a **Sync Notes** button with a loading spinner to force-refresh feed data.
*   **Responsive Layout**: Optimized for viewports ranging from widescreen monitors to tablets and mobile displays.

---

## 📁 Project Structure

```text
bq-releases-notes/
├── app.py              # Flask server, Atom feed downloader, XML parsing
├── requirements.txt    # Python Flask dependencies
├── .gitignore          # Repository git ignore definitions
├── templates/
│   └── index.html      # Main dashboard HTML structure
└── static/
    ├── style.css       # Layout styles, glassmorphism, animations
    └── script.js       # Client state, filters, search, sharing logic, and UI bindings
```

---

## 🚀 Getting Started

### Prerequisites
*   Python 3.8 or higher
*   `pip` package manager

### 1. Clone & Navigate
```bash
git clone https://github.com/anilingithubb/Anil-AGY-CLI-TEST.git
cd bq-releases-notes
```

### 2. Set Up Virtual Environment (Optional but Recommended)
```bash
# Windows
python -m venv venv
venv\Scripts\activate

# macOS / Linux
python3 -m venv venv
source venv/bin/activate
```

### 3. Install Dependencies
```bash
pip install -r requirements.txt
```

### 4. Run the Application
```bash
python app.py
```

### 5. Access the Web App
Open your browser and navigate to:
👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## ⚙️ How Caching Works

To optimize page loading times and prevent triggering rate-limits on the Google Cloud documentation server, `app.py` implements an in-memory cache:
*   By default, the server caches parsed release notes for **5 minutes** (300 seconds).
*   If a request comes in during this window, the server returns the cached JSON immediately, indicated by a `Cached` tag in the sidebar.
*   Clicking **Sync Notes** in the UI passes a `?refresh=true` flag. This bypasses the cache, downloads the fresh feed, updates the cache, and displays the `Live Feed` sync banner.
