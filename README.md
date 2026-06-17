# BigQuery Release Insights Dashboard

A premium web application built with Python Flask and plain vanilla HTML, JavaScript, and CSS that fetches the BigQuery Release Notes RSS/Atom feed, parses and splits each entry into distinct, searchable update cards, and lets you easily share updates on X (formerly Twitter).

## Features

- **Live XML Feed Fetching & Parsing:** Connects to `https://docs.cloud.google.com/feeds/bigquery-release-notes.xml` to display real-time updates.
- **Granular Update Splitting:** Automatically parses day-level release entries and splits them into distinct sub-cards based on their category (e.g. *Features, Announcements, Changed, Fixed, Issues, Deprecations*).
- **Premium Glassmorphic Design:** Designed with a futuristic dark-theme interface utilizing HSL colors, CSS radial backdrop glows, and interactive hover scales.
- **Dynamic Category Filtering:** Dynamic category pills display the number of logs within each update category.
- **Real-time Search:** A fluid, instantaneous search bar that filters updates by titles, categories, dates, and contents.
- **X / Twitter Share Modal:** An interactive pop-up (using HTML5 `<dialog>`) that lets you preview and edit your posts. Includes a live character counter validating X's 280-character limit before opening X Web Intents.
- **Smart Server Caching:** Caches feed content in-memory for 10 minutes to minimize API round-trips while exposing a force-refresh trigger button.
- **Spinner Loader & Skeleton Cards:** Visual feedback when fetching data, including CSS skeleton loaders.
- **Responsive Layout:** Optimized for both mobile devices and large desktop monitors.

## Directory Structure

```text
bigquery_release_notes/
├── app.py                   # Python Flask server (fetches XML feed, parses sections, acts as API)
├── templates/
│   └── index.html           # HTML5 UI mockup and layouts
├── static/
│   ├── css/
│   │   └── style.css        # Premium CSS styling (glassmorphism, variables, animations)
│   └── js/
│       └── app.js           # Vanilla JS frontend logic (fetch, search, filter, share modal)
└── README.md                # Usage and deployment documentation
```

## Getting Started

### Prerequisites

Ensure you have Python 3 installed. You will need `Flask` and `beautifulsoup4` (BeautifulSoup):

```bash
pip install Flask beautifulsoup4
```

### Running the App

1. Navigate to the project folder:
   ```bash
   cd PycharmProjects/bigquery_release_notes
   ```
2. Start the Flask application:
   ```bash
   python3 app.py
   ```
3. Open your browser and navigate to:
   [http://127.0.0.1:5000](http://127.0.0.1:5000)

## Tech Stack Details

- **Backend:** Python, Flask, `xml.etree.ElementTree` (Atom feed XML parsing), `urllib` with unverified SSL contexts (macOS certificate issue bypass), and `BeautifulSoup` (content HTML processing).
- **Frontend:** Vanilla HTML5, Vanilla CSS3 (Custom properties, grid, backdrop filters, animations), and Vanilla JavaScript (ES6 fetch, state management, event listeners, HTML5 `<dialog>`). No heavy frameworks or styling packages.
