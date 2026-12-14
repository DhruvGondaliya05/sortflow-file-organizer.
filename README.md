# SortFlow — Automated File Organizer & Summary Report Generator

A modern, 100% client-side web application that automatically classifies messy batches of files into structured folders, normalizes filenames, packages the organized hierarchy into a downloadable ZIP archive, and generates formatted PDF and CSV audit reports—all directly in the browser without uploading files to any server.

## Key Features

- **Multi-File Drag & Drop + File Browser:** Upload any mix of extensions (`.pdf`, `.docx`, `.xlsx`, `.csv`, `.jpg`, `.png`, `.mp4`, `.zip`, `.txt`, `.step`, `.dxf`, etc.).
- **One-Click Sample Demo Mode:** Instantly generates 8 realistic in-memory files (`Invoice_01.pdf`, `Client_List.csv`, `Product_Photo.png`, `Design_V2.dxf`, `Meeting_Notes.txt`, `Backup_Archive.zip`, `Q4 Revenue Report (Final)!.xlsx`, and `Chassis Bracket v3.step`) so reviewers can test sorting and exports immediately.
- **Automated Extension Categorization:**
  - `Documents/` — `.pdf`, `.doc`, `.docx`, `.txt`, `.md`
  - `Spreadsheets_and_Data/` — `.csv`, `.xlsx`, `.xls`, `.json`
  - `Images_and_Media/` — `.jpg`, `.jpeg`, `.png`, `.webp`, `.svg`, `.mp4`
  - `CAD_and_Technical/` — `.step`, `.stp`, `.dxf`, `.dwg`, `.stl`
  - `Archives_and_Others/` — all remaining file extensions
- **Live Filename Normalization Rules:**
  - **Auto-Prefix with Date:** Prepends `YYYY-MM-DD_` to every organized filename.
  - **Clean Filenames:** Replaces spaces with underscores and strips special characters while preserving extensions and preventing path collisions.
- **Live Analytics & Filterable Preview Table:**
  - Real-time metric cards for **Total Files**, **Total Size**, **Folders Created**, and **Estimated Time Saved**.
  - Category filter pills with live counts, instant search across original names and target paths, and per-file removal.
- **One-Click Deliverables:**
  - **Download Organized ZIP:** Packages the sorted folder structure in memory as `Organized_Files_YYYY-MM-DD.zip`.
  - **Download PDF Report:** Generates a branded multi-column audit report with summary metrics, timestamp, applied rules, and file mappings.
  - **Export CSV Log:** Downloads an Excel-ready UTF-8 CSV manifest of original filenames, target paths, categories, and sizes.
- **Privacy First:** 100% client-side execution—files never leave the user's browser.

## Tech Stack

- **HTML5 & CSS3:** Semantic markup, CSS Grid/Flexbox responsive layout, custom slate/white/emerald SaaS UI.
- **Vanilla JavaScript (ES6+):** Modular state management, File/Blob APIs, collision-safe path normalization.
- **[JSZip](https://stuk.github.io/jszip/):** In-memory ZIP archive creation.
- **[jsPDF](https://github.com/parallax/jsPDF) & [jsPDF-AutoTable](https://github.com/simonbengtsson/jsPDF-AutoTable):** Branded PDF audit report generation.
- **[Lucide Icons](https://lucide.dev/):** Crisp, consistent SVG iconography.

## Project Structure

```text
.
├── index.html   # Semantic structure and CDN library imports
├── style.css    # Light-mode SaaS dashboard styling and responsive layout
├── script.js          # File categorization, renaming engine, analytics, and exports
├── README.md          # Project overview and setup instructions
└── sample_test_files/ # 15 sample files across all 5 categories for drag-and-drop testing
```

## Setup & Local Usage

No build tools, package managers, or backend servers are required.

1. **Clone the repository:**
   ```bash
   git clone https://github.com/DhruvGondaliya05/sortflow-file-organizer.git
   cd sortflow-file-organizer
   ```

2. **Run locally:**
   - Open `index.html` directly in any modern browser, **or**
   - Serve the directory with a lightweight local HTTP server:
     ```bash
     # Python 3
     python -m http.server 8080

     # Node.js
     npx serve .
     ```
   - Visit `http://localhost:8080` in your browser.

3. **Test immediately:**
   - Click **Load Sample Demo Files** to populate 8 sample files, toggle the naming rules, filter by category, and test the **ZIP**, **PDF**, and **CSV** exports.
