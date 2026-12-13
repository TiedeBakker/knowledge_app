// export_service.go
package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	wailsruntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

// ProcessReportImagesForExport past de media-links aan voor HTML- of PDF-export
// ProcessReportImagesForExport vervangt media:// tags voor export door ingesloten Base64 data
func (a *App) ProcessReportImagesForExport(htmlContent string, isPDF bool) string {
	if a.db == nil {
		return htmlContent
	}

	// Zoek naar src="media://ID" in de HTML
	re := regexp.MustCompile(`src="media://([a-zA-Z0-9\-_]+)"`)

	return re.ReplaceAllStringFunc(htmlContent, func(match string) string {
		submatch := re.FindStringSubmatch(match)
		if len(submatch) < 2 {
			return match
		}
		mediaID := submatch[1]

		// Hergebruik de GetPhotoFilePath logica om direct de Base64 string op te halen
		dataUri := a.GetPhotoFilePath(mediaID)
		if dataUri == "" {
			return match
		}

		return `src="` + dataUri + `"`
	})
}

// ExportBookReportToHTML opent een SaveFileDialog en slaat het rapport op als zelfstandig HTML-bestand
func (a *App) ExportBookReportToHTML(rootID string, maxDepth int, templateID string) (string, error) {
	reportHTML, err := a.GenerateBookReport(rootID, maxDepth, templateID)
	if err != nil {
		return "", fmt.Errorf("fout bij genereren rapport: %w", err)
	}

	// Vertaal media:// naar http://localhost/media-archive/... voor HTML export
	processedHTML := a.ProcessReportImagesForExport(reportHTML, false)
	fullDocumentHTML := wrapInFullHTMLDocument(processedHTML)

	defaultFileName := fmt.Sprintf("Rapport_%s_%s.html", rootID, time.Now().Format("20060102_1504"))
	savePath, err := wailsruntime.SaveFileDialog(a.ctx, wailsruntime.SaveDialogOptions{
		Title:           "Sla HTML-rapport op",
		DefaultFilename: defaultFileName,
		Filters: []wailsruntime.FileFilter{
			{DisplayName: "HTML Bestanden (*.html)", Pattern: "*.html"},
		},
	})

	if err != nil || savePath == "" {
		return "", fmt.Errorf("export geannuleerd door gebruiker")
	}

	err = os.WriteFile(savePath, []byte(fullDocumentHTML), 0644)
	if err != nil {
		return "", fmt.Errorf("fout bij wegschrijven HTML bestand: %w", err)
	}

	return savePath, nil
}

// ExportBookReportToPDF genereert via Puppeteer/Chromium een A4 PDF-bestand
func (a *App) ExportBookReportToPDF(rootID string, maxDepth int, templateID string) (string, error) {
	defaultFileName := fmt.Sprintf("Rapport_%s_%s.pdf", rootID, time.Now().Format("20060102_1504"))
	targetPDFPath, err := wailsruntime.SaveFileDialog(a.ctx, wailsruntime.SaveDialogOptions{
		Title:           "Sla PDF-rapport op",
		DefaultFilename: defaultFileName,
		Filters: []wailsruntime.FileFilter{
			{DisplayName: "PDF Documenten (*.pdf)", Pattern: "*.pdf"},
		},
	})

	if err != nil || targetPDFPath == "" {
		return "", fmt.Errorf("export geannuleerd door gebruiker")
	}

	tempDir := os.TempDir()
	tempHTMLPath := filepath.Join(tempDir, fmt.Sprintf("temp_report_%d.html", time.Now().UnixNano()))
	defer os.Remove(tempHTMLPath)

	reportHTML, err := a.GenerateBookReport(rootID, maxDepth, templateID)
	if err != nil {
		return "", fmt.Errorf("fout bij genereren rapport: %w", err)
	}

	// Vertaal media:// naar file:///T:/Media/... zodat Puppeteer de afbeeldingen lokaal kan inlezen voor de PDF
	processedHTML := a.ProcessReportImagesForExport(reportHTML, true)
	fullHTML := wrapInFullHTMLDocument(processedHTML)

	if err := os.WriteFile(tempHTMLPath, []byte(fullHTML), 0644); err != nil {
		return "", fmt.Errorf("fout bij maken tijdelijke HTML: %w", err)
	}

	// -------------------------------------------------------------------
	// DYNAMISCHE DETECTIE: Standalone Executable vs. Development Mode
	// -------------------------------------------------------------------
	exePath, err := os.Executable()
	if err != nil {
		return "", fmt.Errorf("kan applicatiemap niet bepalen: %w", err)
	}
	appDir := filepath.Dir(exePath)

	var cmd *exec.Cmd

	// Optie 1: Volledig gecompileerde standalone render-pdf.exe aanwezig?
	standaloneExe := filepath.Join(appDir, "render-pdf.exe")

	// Optie 2: Portable node-runner met gebundeld script aanwezig?
	portableRunner := filepath.Join(appDir, "node-runner.exe")
	bundledScript := filepath.Join(appDir, "dist-render-pdf.js")

	if _, err := os.Stat(standaloneExe); err == nil {
		// PRODUCTIE (Optie 1): Gebruik standalone render-pdf.exe
		cmd = exec.Command(standaloneExe, tempHTMLPath, targetPDFPath)
	} else if _, err := os.Stat(portableRunner); err == nil {
		// PRODUCTIE (Optie 2): Gebruik node-runner.exe + dist-render-pdf.js
		cmd = exec.Command(portableRunner, bundledScript, tempHTMLPath, targetPDFPath)
	} else {
		// DEVELOPMENT: Valt automatisch terug op lokale node + render-pdf.js
		cmd = exec.Command("node", "render-pdf.js", tempHTMLPath, targetPDFPath)
	}

	output, err := cmd.CombinedOutput()
	if err != nil {
		return "", fmt.Errorf("Puppeteer PDF generatie mislukt: %v (details: %s)", err, string(output))
	}

	return targetPDFPath, nil
}

func wrapInFullHTMLDocument(bodyHTML string) string {
	htmlTemplate := `<!DOCTYPE html>
<html lang="nl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Kennis- & Informatiesysteem Rapportage</title>
    <style>
        * { box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            line-height: 1.6;
            color: #1a1a1a;
            background-color: #ffffff;
            margin: 0;
            padding: 20mm;
        }

        @page {
            size: A4;
            margin: 20mm 15mm 20mm 15mm;
        }
            

        .book-report-wrapper { max-width: 800px; margin: 0 auto; }
        .book-main-title { font-size: 2.2rem; color: #111; margin-bottom: 0.5rem; }
        .book-colophon { font-style: italic; color: #555; margin-bottom: 2rem; border-left: 3px solid #ccc; padding-left: 12px; }
        
        .report-toc { background: #f9f9f9; padding: 1.5rem; border-radius: 6px; margin-bottom: 2.5rem; page-break-after: always; }
        .report-toc h2 { margin-top: 0; font-size: 1.2rem; }
        .report-toc ul { list-style: none; padding-left: 0; }
        .report-toc li { margin-bottom: 0.4rem; }
        .report-toc a,
        .report-section-toc a { text-decoration: none; color: #0056b3; }
        
        .report-section { margin-bottom: 2rem; }
        .report-section.level-1 { page-break-before: always; }
        .callout-box { color: #aa6733; }
        
        h1, h2, h3, h4 { color: #222; page-break-after: avoid; }
        mark { border-radius: 2px; padding: 0px 2px; }
        
        /* Styling voor Code-/Sonderingsblokken */
        pre, pre.report-code-block {
            background-color: #f1f5f9;
            border-left: 4px solid #0284c7;
            border-radius: 4px;
            padding: 10px 14px;
            font-family: 'Consolas', 'Courier New', Courier, monospace;
            font-size: 0.85rem;
            line-height: 1.45;
            color: #0f172a;
            overflow-x: auto;
            white-space: pre-wrap;
            word-break: break-all;
            margin: 10px 0;
        }

        pre code {
            background: transparent;
            padding: 0;
            font-family: inherit;
            color: inherit;
        }

        /* ==========================================
           FOTO'S & LAYOUTS (Figure & Figcaption)
           ========================================== */
        .book-report-wrapper figure,
        .report-content figure,
        figure {
            margin: 1rem 0;
            max-width: 100%;
            box-sizing: border-box;
        }

        .book-report-wrapper figure img,
        .report-content figure img,
        figure img {
            width: 100% !important;
            max-width: 100% !important;
            height: auto !important;
            border-radius: 4px;
            display: block;
        }

        .book-report-wrapper figure figcaption,
        .report-content figure figcaption,
        figure figcaption {
            font-size: 0.85rem;
            color: #64748b;
            text-align: center;
            margin-top: 0.4rem;
            font-style: italic;
            width: 100%;
            box-sizing: border-box;
        }

        /* Links uitlijnen (exact 50% breedte met tekst ernaast) */
        figure[data-layout="inline-left"] {
            float: left !important;
            width: 50% !important;
            max-width: 50% !important;
            box-sizing: border-box !important;
            margin: 0.25rem 1.5rem 0.75rem 0 !important;
        }

        /* Rechts uitlijnen (exact 50% breedte met tekst ernaast) */
        figure[data-layout="inline-right"] {
            float: right !important;
            width: 50% !important;
            max-width: 50% !important;
            box-sizing: border-box !important;
            margin: 0.25rem 0 0.75rem 1.5rem !important;
        }

        /* Centreren (80% breedte, zonder tekst ernaast) */
        figure[data-layout="inline-center"] {
            display: block !important;
            width: 80% !important;
            max-width: 80% !important;
            margin: 1rem auto !important;
        }

        /* Volledige breedte (100%) */
        figure[data-layout="span-all"] {
            display: block !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 1.5rem auto !important;
        }

        /* Clearfix zodat lopende tekst de zwevende afbeeldingen netjes omsluit */
        .book-report-wrapper::after,
        .report-content::after,
        body::after {
            content: "";
            display: table;
            clear: both;
        }

        .report-abbr {
            cursor: help;
            text-decoration: none;
        }


        /* ==========================================
        FLEXIBELE FOTO BREEDTES & TEKSTOMLOOP
        ========================================== */
figure {
  box-sizing: border-box;
}

/* Breedte sturing */
figure[data-width="25%"] { width: 25% !important; max-width: 25% !important; }
figure[data-width="33%"] { width: 32% !important; max-width: 32% !important; }
figure[data-width="50%"] { width: 48% !important; max-width: 48% !important; }
figure[data-width="75%"] { width: 75% !important; max-width: 75% !important; }
figure[data-width="100%"] { width: 100% !important; max-width: 100% !important; }

/* Tekstomloop sturing */
figure[data-text-flow="wrap"][data-layout="inline-left"] {
  float: left !important;
  clear: none !important;
  margin: 0.25rem 1.5rem 0.75rem 0 !important;
}

figure[data-text-flow="wrap"][data-layout="inline-right"] {
  float: right !important;
  clear: none !important;
  margin: 0.25rem 0 0.75rem 1.5rem !important;
}

/* Als tekstomloop op 'below' staat, dwingen we de figuur als blok en start de tekst eronder */
figure[data-text-flow="below"] {
  float: none !important;
  display: block !important;
  clear: both !important;
  margin: 1.5rem auto !important;
}

/* Automatisch naast elkaar uitlijnen bij 25% of 33% met wrap */
figure[data-text-flow="wrap"][data-width="25%"],
figure[data-text-flow="wrap"][data-width="33%"] {
  float: left !important;
  margin-right: 2% !important;
  margin-bottom: 1rem !important;
}

/* ==========================================
           TABELLEN (HTML & PDF Export)
           ========================================== */
           /* ==========================================
   BREEDTE EERSTE KOLOM (Rest verdeelt gelijk)
   ========================================== */
.v2-report-container table[data-first-col-width="6%"] > * > tr > th:first-child,
.v2-report-container table[data-first-col-width="6%"] > * > tr > td:first-child,
.editable-richtext table[data-first-col-width="6%"] > * > tr > th:first-child,
.editable-richtext table[data-first-col-width="6%"] > * > tr > td:first-child,
.ProseMirror table[data-first-col-width="6%"] > * > tr > th:first-child,
.ProseMirror table[data-first-col-width="6%"] > * > tr > td:first-child,
.book-report-wrapper table[data-first-col-width="6%"] > * > tr > th:first-child,
.book-report-wrapper table[data-first-col-width="6%"] > * > tr > td:first-child,
.report-content table[data-first-col-width="6%"] > * > tr > th:first-child,
.report-content table[data-first-col-width="6%"] > * > tr > td:first-child {
  width: 6% !important;
}

.v2-report-container table[data-first-col-width="8%"] > * > tr > th:first-child,
.v2-report-container table[data-first-col-width="8%"] > * > tr > td:first-child,
.editable-richtext table[data-first-col-width="8%"] > * > tr > th:first-child,
.editable-richtext table[data-first-col-width="8%"] > * > tr > td:first-child,
.ProseMirror table[data-first-col-width="8%"] > * > tr > th:first-child,
.ProseMirror table[data-first-col-width="8%"] > * > tr > td:first-child,
.book-report-wrapper table[data-first-col-width="8%"] > * > tr > th:first-child,
.book-report-wrapper table[data-first-col-width="8%"] > * > tr > td:first-child,
.report-content table[data-first-col-width="8%"] > * > tr > th:first-child,
.report-content table[data-first-col-width="8%"] > * > tr > td:first-child {
  width: 8% !important;
}

.v2-report-container table[data-first-col-width="10%"] > * > tr > th:first-child,
.v2-report-container table[data-first-col-width="10%"] > * > tr > td:first-child,
.editable-richtext table[data-first-col-width="10%"] > * > tr > th:first-child,
.editable-richtext table[data-first-col-width="10%"] > * > tr > td:first-child,
.ProseMirror table[data-first-col-width="10%"] > * > tr > th:first-child,
.ProseMirror table[data-first-col-width="10%"] > * > tr > td:first-child,
.book-report-wrapper table[data-first-col-width="10%"] > * > tr > th:first-child,
.book-report-wrapper table[data-first-col-width="10%"] > * > tr > td:first-child,
.report-content table[data-first-col-width="10%"] > * > tr > th:first-child,
.report-content table[data-first-col-width="10%"] > * > tr > td:first-child {
  width: 10% !important;
}

.v2-report-container table[data-first-col-width="12%"] > * > tr > th:first-child,
.v2-report-container table[data-first-col-width="12%"] > * > tr > td:first-child,
.editable-richtext table[data-first-col-width="12%"] > * > tr > th:first-child,
.editable-richtext table[data-first-col-width="12%"] > * > tr > td:first-child,
.ProseMirror table[data-first-col-width="12%"] > * > tr > th:first-child,
.ProseMirror table[data-first-col-width="12%"] > * > tr > td:first-child,
.book-report-wrapper table[data-first-col-width="12%"] > * > tr > th:first-child,
.book-report-wrapper table[data-first-col-width="12%"] > * > tr > td:first-child,
.report-content table[data-first-col-width="12%"] > * > tr > th:first-child,
.report-content table[data-first-col-width="12%"] > * > tr > td:first-child {
  width: 12% !important;
}

.v2-report-container table[data-first-col-width="15%"] > * > tr > th:first-child,
.v2-report-container table[data-first-col-width="15%"] > * > tr > td:first-child,
.editable-richtext table[data-first-col-width="15%"] > * > tr > th:first-child,
.editable-richtext table[data-first-col-width="15%"] > * > tr > td:first-child,
.ProseMirror table[data-first-col-width="15%"] > * > tr > th:first-child,
.ProseMirror table[data-first-col-width="15%"] > * > tr > td:first-child,
.book-report-wrapper table[data-first-col-width="15%"] > * > tr > th:first-child,
.book-report-wrapper table[data-first-col-width="15%"] > * > tr > td:first-child,
.report-content table[data-first-col-width="15%"] > * > tr > th:first-child,
.report-content table[data-first-col-width="15%"] > * > tr > td:first-child {
  width: 15% !important;
}

.v2-report-container table[data-first-col-width="20%"] > * > tr > th:first-child,
.v2-report-container table[data-first-col-width="20%"] > * > tr > td:first-child,
.editable-richtext table[data-first-col-width="20%"] > * > tr > th:first-child,
.editable-richtext table[data-first-col-width="20%"] > * > tr > td:first-child,
.ProseMirror table[data-first-col-width="20%"] > * > tr > th:first-child,
.ProseMirror table[data-first-col-width="20%"] > * > tr > td:first-child,
.book-report-wrapper table[data-first-col-width="20%"] > * > tr > th:first-child,
.book-report-wrapper table[data-first-col-width="20%"] > * > tr > td:first-child,
.report-content table[data-first-col-width="20%"] > * > tr > th:first-child,
.report-content table[data-first-col-width="20%"] > * > tr > td:first-child {
  width: 20% !important;
}

        .book-report-wrapper table,
        .report-content table,
        table {
            border-collapse: collapse;
            table-layout: fixed;
            width: 100%;
            margin: 1rem 0;
            font-size: 0.92rem;
            line-height: 1.45;
            box-sizing: border-box;
        }

        .book-report-wrapper th,
        .book-report-wrapper td,
        .report-content th,
        .report-content td,
        th,
        td {
            border: 1px solid #cbd5e1;
            padding: 6px 10px;
            vertical-align: top;
            text-align: left;
            box-sizing: border-box;
            word-wrap: break-word;
            overflow-wrap: break-word;
        }

        .book-report-wrapper th,
        .report-content th,
        th {
            background-color: #f1f5f9;
            font-weight: 600;
            color: #0f172a;
        }

        .book-report-wrapper tbody tr:nth-child(even) td,
        .report-content tbody tr:nth-child(even) td,
        tbody tr:nth-child(even) td {
            background-color: #f8fafc;
        }

        .book-report-wrapper td p,
        .book-report-wrapper th p,
        .report-content td p,
        .report-content th p,
        td p,
        th p {
            margin: 0;
        }
            /* ==========================================
   TABELBREEDTE & TEKSTOMLOOP (Fase 2)
   ========================================== */
.v2-report-container table[data-width="25%"],
.editable-richtext table[data-width="25%"],
.ProseMirror table[data-width="25%"],
.book-report-wrapper table[data-width="25%"],
.report-content table[data-width="25%"] {
  width: 25% !important;
}

.v2-report-container table[data-width="33%"],
.editable-richtext table[data-width="33%"],
.ProseMirror table[data-width="33%"],
.book-report-wrapper table[data-width="33%"],
.report-content table[data-width="33%"] {
  width: 33% !important;
}

.v2-report-container table[data-width="50%"],
.editable-richtext table[data-width="50%"],
.ProseMirror table[data-width="50%"],
.book-report-wrapper table[data-width="50%"],
.report-content table[data-width="50%"] {
  width: 50% !important;
}

.v2-report-container table[data-width="75%"],
.editable-richtext table[data-width="75%"],
.ProseMirror table[data-width="75%"],
.book-report-wrapper table[data-width="75%"],
.report-content table[data-width="75%"] {
  width: 75% !important;
}

.v2-report-container table[data-width="100%"],
.editable-richtext table[data-width="100%"],
.ProseMirror table[data-width="100%"],
.book-report-wrapper table[data-width="100%"],
.report-content table[data-width="100%"] {
  width: 100% !important;
}

/* Tekstomloop naast de tabel */
.v2-report-container table[data-text-flow="wrap"]:not([data-width="100%"]),
.editable-richtext table[data-text-flow="wrap"]:not([data-width="100%"]),
.ProseMirror table[data-text-flow="wrap"]:not([data-width="100%"]),
.book-report-wrapper table[data-text-flow="wrap"]:not([data-width="100%"]),
.report-content table[data-text-flow="wrap"]:not([data-width="100%"]) {
  float: left !important;
  clear: none !important;
  margin: 0.25rem 1.5rem 0.75rem 0 !important;
}

/* Tabel op eigen blok zonder tekst ernaast */
.v2-report-container table[data-text-flow="below"],
.editable-richtext table[data-text-flow="below"],
.ProseMirror table[data-text-flow="below"],
.book-report-wrapper table[data-text-flow="below"],
.report-content table[data-text-flow="below"] {
  float: none !important;
  clear: both !important;
  margin: 1rem 0 !important;
}

/* ==========================================
   KOLOM-UITLIJNING (data-align op th/td)
   ========================================== */
.v2-report-container th[data-align="left"],
.v2-report-container td[data-align="left"],
.editable-richtext th[data-align="left"],
.editable-richtext td[data-align="left"],
.ProseMirror th[data-align="left"],
.ProseMirror td[data-align="left"],
.book-report-wrapper th[data-align="left"],
.book-report-wrapper td[data-align="left"],
.report-content th[data-align="left"],
.report-content td[data-align="left"] {
  text-align: left !important;
}

.v2-report-container th[data-align="center"],
.v2-report-container td[data-align="center"],
.editable-richtext th[data-align="center"],
.editable-richtext td[data-align="center"],
.ProseMirror th[data-align="center"],
.ProseMirror td[data-align="center"],
.book-report-wrapper th[data-align="center"],
.book-report-wrapper td[data-align="center"],
.report-content th[data-align="center"],
.report-content td[data-align="center"] {
  text-align: center !important;
}

.v2-report-container th[data-align="right"],
.v2-report-container td[data-align="right"],
.editable-richtext th[data-align="right"],
.editable-richtext td[data-align="right"],
.ProseMirror th[data-align="right"],
.ProseMirror td[data-align="right"],
.book-report-wrapper th[data-align="right"],
.book-report-wrapper td[data-align="right"],
.report-content th[data-align="right"],
.report-content td[data-align="right"] {
  text-align: right !important;
}

/* ==========================================
   TABELBIJSCHRIFT (data-caption)
   ========================================== */
.v2-report-container table[data-caption]:not([data-caption=""])::after,
.editable-richtext table[data-caption]:not([data-caption=""])::after,
.ProseMirror table[data-caption]:not([data-caption=""])::after,
.book-report-wrapper table[data-caption]:not([data-caption=""])::after,
.report-content table[data-caption]:not([data-caption=""])::after {
  content: attr(data-caption);
  caption-side: bottom;
  display: table-caption;
  white-space: normal;
  word-break: normal;
  overflow-wrap: normal;
  font-size: 0.85rem;
  color: #64748b;
  font-style: italic;
  text-align: left;
  margin-top: 0.35rem;
}
  /* ==========================================
   RELATIEVE LETTERGROOTTE (Geneste spans)
   ========================================== */
.v2-report-container span[data-font-scale],
.editable-richtext span[data-font-scale],
.ProseMirror span[data-font-scale],
.book-report-wrapper span[data-font-scale],
.report-content span[data-font-scale],
span[data-font-scale] {
  line-height: 1.2;
}


        @media print {
            body { padding: 0; }
            .report-toc { background: none; border: 1px solid #ddd; }

            thead {
                display: table-header-group;
            }

            tr,
            th,
            td {
                break-inside: avoid;
                page-break-inside: avoid;
            }

            th {
                background-color: #f1f5f9 !important;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }
        }

        @media print {
            body { padding: 0; }
            .report-toc { background: none; border: 1px solid #ddd; }
        }
    </style>
</head>
<body>
    {{BODY_CONTENT}}
</body>
</html>`

	return strings.Replace(htmlTemplate, "{{BODY_CONTENT}}", bodyHTML+getAppendixModalScriptHTML(), 1)
}
