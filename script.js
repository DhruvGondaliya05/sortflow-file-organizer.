/**
 * SortFlow — Automated File Organizer & Summary Report Generator
 * Modular, 100% client-side file sorting, batch renaming, ZIP packaging, and PDF/CSV reporting.
 */

(() => {
  "use strict";

  const SECONDS_SAVED_PER_FILE = 15;

  const CATEGORY_CONFIG = {
    documents: {
      key: "documents",
      label: "Documents",
      folder: "Documents",
      badgeClass: "badge-documents",
      extensions: new Set(["pdf", "doc", "docx", "txt", "md"]),
    },
    spreadsheets: {
      key: "spreadsheets",
      label: "Spreadsheets",
      folder: "Spreadsheets_and_Data",
      badgeClass: "badge-spreadsheets",
      extensions: new Set(["csv", "xlsx", "xls", "json"]),
    },
    media: {
      key: "media",
      label: "Media",
      folder: "Images_and_Media",
      badgeClass: "badge-media",
      extensions: new Set(["jpg", "jpeg", "png", "webp", "svg", "mp4"]),
    },
    technical: {
      key: "technical",
      label: "Technical",
      folder: "CAD_and_Technical",
      badgeClass: "badge-technical",
      extensions: new Set(["step", "stp", "dxf", "dwg", "stl"]),
    },
    others: {
      key: "others",
      label: "Others",
      folder: "Archives_and_Others",
      badgeClass: "badge-others",
      extensions: new Set(),
    },
  };

  const state = {
    items: [], // { id, file, originalName, size, categoryKey, folder, categoryLabel, badgeClass, ext, organizedFilename, organizedPath, isDemo }
    activeCategory: "all",
    searchQuery: "",
    datePrefix: true,
    cleanNames: true,
  };

  const dom = {};

  function cacheDom() {
    dom.dropzone = document.getElementById("dropzone");
    dom.fileInput = document.getElementById("fileInput");
    dom.loadDemoBtn = document.getElementById("loadDemoBtn");
    dom.datePrefixToggle = document.getElementById("datePrefixToggle");
    dom.cleanNamesToggle = document.getElementById("cleanNamesToggle");
    dom.rulePreviewSample = document.getElementById("rulePreviewSample");

    dom.downloadZipBtn = document.getElementById("downloadZipBtn");
    dom.downloadPdfBtn = document.getElementById("downloadPdfBtn");
    dom.exportCsvBtn = document.getElementById("exportCsvBtn");
    dom.clearAllBtn = document.getElementById("clearAllBtn");

    dom.metricTotalFiles = document.getElementById("metricTotalFiles");
    dom.metricTotalSize = document.getElementById("metricTotalSize");
    dom.metricFoldersCreated = document.getElementById("metricFoldersCreated");
    dom.metricTimeSaved = document.getElementById("metricTimeSaved");

    dom.filterPills = Array.from(document.querySelectorAll(".pill[data-category]"));
    dom.searchInput = document.getElementById("searchInput");
    dom.fileTableBody = document.getElementById("fileTableBody");
    dom.toastContainer = document.getElementById("toastContainer");
  }

  /* ========================================================================
     Formatting & Utility Helpers
     ======================================================================== */

  function getLocalDateStamp(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function getFormattedTimestamp(date = new Date()) {
    return date.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
    if (bytes < 1024) return `${bytes} B`;
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
    const mb = kb / 1024;
    if (mb < 1024) return `${mb.toFixed(mb >= 100 ? 0 : 2)} MB`;
    const gb = mb / 1024;
    return `${gb.toFixed(2)} GB`;
  }

  function formatDuration(totalSeconds) {
    if (totalSeconds <= 0) return "0s";
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) {
      return `${hours}h ${String(minutes).padStart(2, "0")}m`;
    }
    if (minutes > 0) {
      return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
    }
    return `${seconds}s`;
  }

  function splitFilename(filename) {
    const lastDot = filename.lastIndexOf(".");
    if (lastDot > 0 && lastDot < filename.length - 1) {
      return {
        base: filename.slice(0, lastDot),
        ext: filename.slice(lastDot + 1),
      };
    }
    return { base: filename, ext: "" };
  }

  function getCategoryForExtension(ext) {
    const normalized = ext.toLowerCase();
    for (const category of Object.values(CATEGORY_CONFIG)) {
      if (category.extensions.has(normalized)) {
        return category;
      }
    }
    return CATEGORY_CONFIG.others;
  }

  function generateId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `file_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }

  function refreshIcons(root = document) {
    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons({ attrs: { "stroke-width": 2 }, root });
    }
  }

  function showToast(message, variant = "success") {
    const toast = document.createElement("div");
    toast.className = `toast toast-${variant}`;
    toast.setAttribute("role", "status");
    toast.textContent = message;
    dom.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.classList.add("is-leaving");
      setTimeout(() => toast.remove(), 200);
    }, 3200);
  }

  /* ========================================================================
     Categorization & Filename Normalization Engine
     ======================================================================== */

  function transformFilename(originalName, { datePrefix, cleanNames, dateStamp }) {
    const { base, ext } = splitFilename(originalName);
    let nextBase = base;
    let nextExt = ext;

    if (cleanNames) {
      nextBase = nextBase
        .trim()
        .replace(/\s+/g, "_")
        .replace(/[^a-zA-Z0-9_-]/g, "")
        .replace(/_+/g, "_")
        .replace(/^_+|_+$/g, "");

      if (!nextBase) {
        nextBase = "file";
      }

      if (nextExt) {
        nextExt = nextExt.toLowerCase().replace(/[^a-z0-9]/g, "");
      }
    }

    if (datePrefix) {
      nextBase = `${dateStamp}_${nextBase}`;
    }

    return nextExt ? `${nextBase}.${nextExt}` : nextBase;
  }

  function recomputeOrganizedPaths() {
    const dateStamp = getLocalDateStamp();
    const seenPaths = new Map();

    state.items.forEach((item) => {
      const candidateName = transformFilename(item.originalName, {
        datePrefix: state.datePrefix,
        cleanNames: state.cleanNames,
        dateStamp,
      });

      const candidatePath = `${item.folder}/${candidateName}`;
      const count = (seenPaths.get(candidatePath) || 0) + 1;
      seenPaths.set(candidatePath, count);

      if (count === 1) {
        item.organizedFilename = candidateName;
        item.organizedPath = candidatePath;
      } else {
        const { base, ext } = splitFilename(candidateName);
        const dedupedName = ext ? `${base}_${count}.${ext}` : `${base}_${count}`;
        item.organizedFilename = dedupedName;
        item.organizedPath = `${item.folder}/${dedupedName}`;
      }
    });
  }

  function updateRulePreview() {
    const sampleName = "Q4 Report (Final)!.pdf";
    const transformed = transformFilename(sampleName, {
      datePrefix: state.datePrefix,
      cleanNames: state.cleanNames,
      dateStamp: getLocalDateStamp(),
    });
    dom.rulePreviewSample.textContent = `Documents/${transformed}`;
  }

  /* ========================================================================
     File Ingestion & Demo Mode
     ======================================================================== */

  function addFiles(fileList, { isDemo = false } = {}) {
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    if (isDemo) {
      state.items = state.items.filter((item) => !item.isDemo);
    }

    let addedCount = 0;

    incoming.forEach((file) => {
      const { ext } = splitFilename(file.name);
      const category = getCategoryForExtension(ext);

      state.items.push({
        id: generateId(),
        file,
        originalName: file.name,
        size: file.size,
        ext: ext ? ext.toUpperCase() : "FILE",
        categoryKey: category.key,
        categoryLabel: category.label,
        folder: category.folder,
        badgeClass: category.badgeClass,
        organizedFilename: file.name,
        organizedPath: `${category.folder}/${file.name}`,
        isDemo,
      });
      addedCount += 1;
    });

    recomputeOrganizedPaths();
    renderAll();

    if (isDemo) {
      showToast(`Loaded ${addedCount} sample demo files across all categories.`);
    } else {
      showToast(`Added ${addedCount} ${addedCount === 1 ? "file" : "files"} to staging queue.`);
    }
  }

  function createPaddedBlob(headerText, targetBytes, mimeType) {
    const encoder = new TextEncoder();
    const headerBytes = encoder.encode(headerText);
    const totalLength = Math.max(headerBytes.length, targetBytes);
    const buffer = new Uint8Array(totalLength);
    buffer.set(headerBytes, 0);

    // Fill remaining capacity with deterministic ASCII pattern for realistic file sizes
    const fillerStart = headerBytes.length;
    for (let i = fillerStart; i < totalLength; i += 1) {
      buffer[i] = 32 + (i % 90);
    }

    return new Blob([buffer], { type: mimeType });
  }

  function generateDemoFiles() {
    const now = Date.now();
    const specs = [
      {
        name: "Invoice_01.pdf",
        type: "application/pdf",
        size: 248_400,
        header: "%PDF-1.4\n% SortFlow Demo Invoice #01\n",
      },
      {
        name: "Client_List.csv",
        type: "text/csv",
        size: 84_200,
        header: "Client ID,Company,Contact,Plan,Status\n101,Northwind Labs,A. Patel,Enterprise,Active\n102,Vanguard Aero,M. Chen,Pro,Active\n",
      },
      {
        name: "Product_Photo.png",
        type: "image/png",
        size: 1_420_000,
        header: "PNG_DEMO_ASSET_SORTFLOW_PRODUCT_PHOTO\n",
      },
      {
        name: "Design_V2.dxf",
        type: "application/dxf",
        size: 512_600,
        header: "0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1027\n0\nENDSEC\n",
      },
      {
        name: "Meeting_Notes.txt",
        type: "text/plain",
        size: 18_450,
        header: "Q4 Architecture Review - Meeting Notes\n- Finalize client-side batch renaming rules\n- Verify ZIP & PDF audit report generation\n",
      },
      {
        name: "Backup_Archive.zip",
        type: "application/zip",
        size: 2_840_000,
        header: "PK\x03\x04SORTFLOW_DEMO_ARCHIVE_PAYLOAD\n",
      },
      {
        name: "Q4 Revenue Report (Final)!.xlsx",
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        size: 365_000,
        header: "SORTFLOW_DEMO_XLSX_REVENUE_REPORT\n",
      },
      {
        name: "Chassis Bracket v3.step",
        type: "application/step",
        size: 924_000,
        header: "ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('Chassis Bracket v3'),'2;1');\nENDSEC;\n",
      },
    ];

    return specs.map((spec, idx) => {
      const blob = createPaddedBlob(spec.header, spec.size, spec.type);
      return new File([blob], spec.name, {
        type: spec.type,
        lastModified: now - idx * 60_000,
      });
    });
  }

  function removeFileById(id) {
    const before = state.items.length;
    state.items = state.items.filter((item) => item.id !== id);
    if (state.items.length !== before) {
      recomputeOrganizedPaths();
      renderAll();
    }
  }

  function clearAllFiles() {
    if (state.items.length === 0) return;
    state.items = [];
    state.activeCategory = "all";
    state.searchQuery = "";
    dom.searchInput.value = "";
    renderAll();
    showToast("Cleared all staged files.");
  }

  /* ========================================================================
     Analytics & Rendering
     ======================================================================== */

  function computeAnalytics() {
    const totalFiles = state.items.length;
    const totalBytes = state.items.reduce((sum, item) => sum + item.size, 0);
    const folders = new Set(state.items.map((item) => item.folder));
    const timeSavedSeconds = totalFiles * SECONDS_SAVED_PER_FILE;

    const categoryCounts = {
      all: totalFiles,
      documents: 0,
      spreadsheets: 0,
      media: 0,
      technical: 0,
      others: 0,
    };

    state.items.forEach((item) => {
      if (Object.prototype.hasOwnProperty.call(categoryCounts, item.categoryKey)) {
        categoryCounts[item.categoryKey] += 1;
      }
    });

    return {
      totalFiles,
      totalBytes,
      foldersCreated: folders.size,
      timeSavedSeconds,
      categoryCounts,
    };
  }

  function getFilteredItems() {
    const query = state.searchQuery.trim().toLowerCase();

    return state.items.filter((item) => {
      const matchesCategory =
        state.activeCategory === "all" || item.categoryKey === state.activeCategory;
      if (!matchesCategory) return false;

      if (!query) return true;
      return (
        item.originalName.toLowerCase().includes(query) ||
        item.organizedPath.toLowerCase().includes(query) ||
        item.categoryLabel.toLowerCase().includes(query)
      );
    });
  }

  function renderMetricsAndControls(analytics) {
    dom.metricTotalFiles.textContent = String(analytics.totalFiles);
    dom.metricTotalSize.textContent = formatBytes(analytics.totalBytes);
    dom.metricFoldersCreated.textContent = String(analytics.foldersCreated);
    dom.metricTimeSaved.textContent = formatDuration(analytics.timeSavedSeconds);

    const hasFiles = analytics.totalFiles > 0;
    dom.downloadZipBtn.disabled = !hasFiles;
    dom.downloadPdfBtn.disabled = !hasFiles;
    dom.exportCsvBtn.disabled = !hasFiles;
    dom.clearAllBtn.disabled = !hasFiles;

    dom.filterPills.forEach((pill) => {
      const cat = pill.dataset.category;
      const isActive = cat === state.activeCategory;
      pill.classList.toggle("active", isActive);
      pill.setAttribute("aria-selected", String(isActive));

      const countEl = pill.querySelector(`[data-count-for="${cat}"]`);
      if (countEl) {
        countEl.textContent = String(analytics.categoryCounts[cat] ?? 0);
      }
    });
  }

  function renderTable() {
    const filtered = getFilteredItems();

    if (state.items.length === 0) {
      dom.fileTableBody.innerHTML = `
        <tr class="empty-row">
          <td colspan="5">
            <div class="empty-state">
              <div class="empty-icon" aria-hidden="true">
                <i data-lucide="inbox"></i>
              </div>
              <p class="empty-title">No files staged yet</p>
              <p class="empty-desc">
                Drag files into the upload zone above or click <strong>Load Sample Demo Files</strong> to preview automated sorting.
              </p>
            </div>
          </td>
        </tr>
      `;
      refreshIcons(dom.fileTableBody);
      return;
    }

    if (filtered.length === 0) {
      dom.fileTableBody.innerHTML = `
        <tr class="empty-row">
          <td colspan="5">
            <div class="empty-state">
              <div class="empty-icon" aria-hidden="true">
                <i data-lucide="search-x"></i>
              </div>
              <p class="empty-title">No matching files found</p>
              <p class="empty-desc">
                Try clearing your search query or switching to the <strong>All</strong> category filter.
              </p>
            </div>
          </td>
        </tr>
      `;
      refreshIcons(dom.fileTableBody);
      return;
    }

    const rowsHtml = filtered
      .map((item) => {
        const safeOriginal = escapeHtml(item.originalName);
        const safeExt = escapeHtml(item.ext);
        const safeFolder = escapeHtml(item.folder);
        const safeNewName = escapeHtml(item.organizedFilename);
        const safeCategory = escapeHtml(item.categoryLabel);
        const safeSize = escapeHtml(formatBytes(item.size));

        return `
          <tr data-file-id="${escapeHtml(item.id)}">
            <td>
              <div class="orig-file">
                <span class="file-ext-chip">${safeExt}</span>
                <span>${safeOriginal}</span>
              </div>
            </td>
            <td class="path-cell">
              <span class="path-folder">${safeFolder}/</span><span class="path-filename">${safeNewName}</span>
            </td>
            <td>
              <span class="badge ${item.badgeClass}">${safeCategory}</span>
            </td>
            <td class="size-cell">${safeSize}</td>
            <td class="col-actions">
              <button
                type="button"
                class="btn-remove"
                data-remove-id="${escapeHtml(item.id)}"
                aria-label="Remove ${safeOriginal}"
                title="Remove file"
              >
                <i data-lucide="x" aria-hidden="true"></i>
              </button>
            </td>
          </tr>
        `;
      })
      .join("");

    dom.fileTableBody.innerHTML = rowsHtml;
    refreshIcons(dom.fileTableBody);
  }

  function renderAll() {
    updateRulePreview();
    const analytics = computeAnalytics();
    renderMetricsAndControls(analytics);
    renderTable();
  }

  /* ========================================================================
     Exports: ZIP Archive, PDF Audit Report, CSV Manifest
     ======================================================================== */

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function exportOrganizedZip() {
    if (state.items.length === 0) return;
    if (typeof window.JSZip === "undefined") {
      showToast("JSZip library failed to load. Check your internet connection.", "error");
      return;
    }

    const labelSpan = dom.downloadZipBtn.querySelector("span");
    const originalText = labelSpan.textContent;
    dom.downloadZipBtn.disabled = true;
    labelSpan.textContent = "Packaging ZIP...";

    try {
      const zip = new window.JSZip();
      state.items.forEach((item) => {
        zip.file(item.organizedPath, item.file);
      });

      const blob = await zip.generateAsync({
        type: "blob",
        compression: "DEFLATE",
        compressionOptions: { level: 6 },
      });

      const filename = `Organized_Files_${getLocalDateStamp()}.zip`;
      triggerBlobDownload(blob, filename);
      showToast(`Downloaded ${filename}`);
    } catch (error) {
      console.error("ZIP generation error:", error);
      showToast("Failed to package ZIP archive.", "error");
    } finally {
      labelSpan.textContent = originalText;
      dom.downloadZipBtn.disabled = state.items.length === 0;
    }
  }

  function exportPdfReport() {
    if (state.items.length === 0) return;
    if (!window.jspdf || typeof window.jspdf.jsPDF !== "function") {
      showToast("jsPDF library failed to load. Check your internet connection.", "error");
      return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
    const analytics = computeAnalytics();
    const now = new Date();
    const pageWidth = doc.internal.pageSize.getWidth();

    // Header Banner
    doc.setFillColor(15, 23, 42); // Slate 900
    doc.rect(0, 0, pageWidth, 88, "F");

    doc.setFillColor(16, 185, 129); // Emerald 500 accent bar
    doc.rect(0, 84, pageWidth, 4, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text("SortFlow — File Organization Audit Report", 40, 38);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(203, 213, 225);
    doc.text(`Generated: ${getFormattedTimestamp(now)}`, 40, 58);
    doc.text("100% Client-Side Processing", pageWidth - 40, 58, { align: "right" });

    // Summary KPI Boxes
    const metrics = [
      { label: "Total Files", value: String(analytics.totalFiles) },
      { label: "Total Size", value: formatBytes(analytics.totalBytes) },
      { label: "Folders Created", value: String(analytics.foldersCreated) },
      { label: "Est. Time Saved", value: formatDuration(analytics.timeSavedSeconds) },
    ];

    const startY = 110;
    const boxGap = 12;
    const usableWidth = pageWidth - 80;
    const boxWidth = (usableWidth - boxGap * 3) / 4;

    metrics.forEach((metric, index) => {
      const x = 40 + index * (boxWidth + boxGap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(x, startY, boxWidth, 52, 6, 6, "FD");

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(metric.label, x + 10, startY + 19);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.setTextColor(15, 23, 42);
      doc.text(metric.value, x + 10, startY + 39);
    });

    // Active Rules Summary
    const rulesY = startY + 72;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    doc.text("Applied Organization Rules:", 40, rulesY);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    const rulesText = `Auto-Prefix with Date (${state.datePrefix ? "Enabled" : "Disabled"})   |   Clean Filenames (${state.cleanNames ? "Enabled" : "Disabled"})`;
    doc.text(rulesText, 180, rulesY);

    // Mapping Table
    const tableBody = state.items.map((item, index) => [
      String(index + 1),
      item.originalName,
      item.organizedPath,
      item.categoryLabel,
      formatBytes(item.size),
    ]);

    doc.autoTable({
      startY: rulesY + 16,
      head: [["#", "Original Filename", "New Organized Path", "Category", "Size"]],
      body: tableBody,
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 8.5,
        cellPadding: 6,
        textColor: [15, 23, 42],
        lineColor: [226, 232, 240],
        lineWidth: 0.5,
        overflow: "linebreak",
      },
      headStyles: {
        fillColor: [5, 150, 105], // Emerald 600
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 8.5,
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        0: { cellWidth: 26, halign: "center" },
        1: { cellWidth: 155 },
        2: { cellWidth: 195 },
        3: { cellWidth: 78 },
        4: { cellWidth: 61, halign: "right" },
      },
      didDrawPage: (data) => {
        const pageCount = doc.internal.getNumberOfPages();
        const pageHeight = doc.internal.pageSize.getHeight();
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text(
          `SortFlow Audit Log  |  Page ${data.pageNumber} of ${pageCount}`,
          pageWidth / 2,
          pageHeight - 20,
          { align: "center" }
        );
      },
    });

    const filename = `File_Organization_Report_${getLocalDateStamp(now)}.pdf`;
    doc.save(filename);
    showToast(`Downloaded ${filename}`);
  }

  function escapeCsvCell(value) {
    const str = String(value ?? "");
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function exportCsvLog() {
    if (state.items.length === 0) return;

    const headers = [
      "Original Filename",
      "New Organized Path",
      "Target Folder",
      "Category",
      "File Size (Bytes)",
      "Formatted Size",
      "Auto-Prefix Date",
      "Clean Filenames",
    ];

    const rows = state.items.map((item) => [
      item.originalName,
      item.organizedPath,
      item.folder,
      item.categoryLabel,
      item.size,
      formatBytes(item.size),
      state.datePrefix ? "Yes" : "No",
      state.cleanNames ? "Yes" : "No",
    ]);

    const csvContent = [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const filename = `Organized_Manifest_${getLocalDateStamp()}.csv`;
    triggerBlobDownload(blob, filename);
    showToast(`Exported ${filename}`);
  }

  /* ========================================================================
     Event Binding & Initialization
     ======================================================================== */

  function bindEvents() {
    // Dropzone click & keyboard browse
    dom.dropzone.addEventListener("click", () => dom.fileInput.click());
    dom.dropzone.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        dom.fileInput.click();
      }
    });

    dom.fileInput.addEventListener("change", (event) => {
      addFiles(event.target.files);
      dom.fileInput.value = "";
    });

    // Drag-and-drop handlers
    ["dragenter", "dragover"].forEach((eventName) => {
      dom.dropzone.addEventListener(eventName, (event) => {
        event.preventDefault();
        event.stopPropagation();
        dom.dropzone.classList.add("is-dragover");
      });
    });

    ["dragleave", "drop"].forEach((eventName) => {
      dom.dropzone.addEventListener(eventName, (event) => {
        event.preventDefault();
        event.stopPropagation();
        dom.dropzone.classList.remove("is-dragover");
      });
    });

    dom.dropzone.addEventListener("drop", (event) => {
      if (event.dataTransfer && event.dataTransfer.files.length > 0) {
        addFiles(event.dataTransfer.files);
      }
    });

    // Demo files button
    dom.loadDemoBtn.addEventListener("click", () => {
      const demoFiles = generateDemoFiles();
      addFiles(demoFiles, { isDemo: true });
    });

    // Rule toggle switches
    dom.datePrefixToggle.addEventListener("change", (event) => {
      state.datePrefix = event.target.checked;
      recomputeOrganizedPaths();
      renderAll();
    });

    dom.cleanNamesToggle.addEventListener("change", (event) => {
      state.cleanNames = event.target.checked;
      recomputeOrganizedPaths();
      renderAll();
    });

    // Category filter pills
    dom.filterPills.forEach((pill) => {
      pill.addEventListener("click", () => {
        state.activeCategory = pill.dataset.category || "all";
        renderAll();
      });
    });

    // Search input
    dom.searchInput.addEventListener("input", (event) => {
      state.searchQuery = event.target.value;
      renderTable();
    });

    // Table row removal via event delegation
    dom.fileTableBody.addEventListener("click", (event) => {
      const removeBtn = event.target.closest("[data-remove-id]");
      if (!removeBtn) return;
      removeFileById(removeBtn.dataset.removeId);
    });

    // Clear all button
    dom.clearAllBtn.addEventListener("click", clearAllFiles);

    // Export actions
    dom.downloadZipBtn.addEventListener("click", exportOrganizedZip);
    dom.downloadPdfBtn.addEventListener("click", exportPdfReport);
    dom.exportCsvBtn.addEventListener("click", exportCsvLog);
  }

  function init() {
    cacheDom();
    bindEvents();
    renderAll();
    refreshIcons();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
