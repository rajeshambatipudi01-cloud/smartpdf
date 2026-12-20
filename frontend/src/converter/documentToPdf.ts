

import {
  createConvertedFile,
  removeExtension
} from "./fileUtils";

import type {
  ConversionRequest,
  ConversionResult,
  ConvertedFile
} from "./types";

function success(
  files: ConvertedFile[],
  message: string
): ConversionResult {
  return { success: true, files, message };
}

function failure(message: string): ConversionResult {
  return { success: false, files: [], message };
}

async function renderHtmlToPdf(
  element: HTMLElement
): Promise<Blob> {
  const { default: html2pdf } = await import("html2pdf.js");
  const worker = html2pdf()
    .set({
      margin: 10,
      image: {
        type: "jpeg",
        quality: 0.95
      },
      html2canvas: {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff"
      },
      jsPDF: {
        unit: "mm",
        format: "a4",
        orientation: "portrait"
      }
    })
    .from(element);

  return worker.outputPdf("blob");
}

function createDocumentContainer(): HTMLDivElement {
  const container = document.createElement("div");

  container.style.width = "190mm";
  container.style.padding = "0";
  container.style.background = "#ffffff";
  container.style.color = "#111827";
  container.style.fontFamily = "Arial, sans-serif";
  container.style.fontSize = "11px";
  container.style.lineHeight = "1.5";
  container.style.boxSizing = "border-box";

  return container;
}

export async function docxToPdf(
  request: ConversionRequest
): Promise<ConversionResult> {
  const file = request.files[0];

  if (!file) {
    return failure("Select a Word document.");
  }

  let container: HTMLDivElement | null = null;

  try {
    const arrayBuffer = await file.arrayBuffer();

    const mammoth = (await import("mammoth")).default;
    const result = await mammoth.convertToHtml({
      arrayBuffer
    });

    if (!result.value.trim()) {
      return failure("No readable document content was found.");
    }

    container = createDocumentContainer();
    container.innerHTML = result.value;

    const style = document.createElement("style");

    style.textContent = `
      h1, h2, h3, h4 {
        color: #111827;
        margin: 12px 0 8px;
        page-break-after: avoid;
      }

      p {
        margin: 0 0 8px;
        overflow-wrap: break-word;
      }

      table {
        width: 100%;
        border-collapse: collapse;
        margin: 10px 0;
        page-break-inside: auto;
      }

      tr {
        page-break-inside: avoid;
      }

      td, th {
        border: 1px solid #9ca3af;
        padding: 5px;
        vertical-align: top;
        overflow-wrap: break-word;
      }

      img {
        max-width: 100%;
        height: auto;
      }

      ul, ol {
        padding-left: 22px;
      }
    `;

    container.prepend(style);
    document.body.appendChild(container);

    const blob = await renderHtmlToPdf(container);

    return success(
      [
        createConvertedFile(
          blob,
          `${removeExtension(file.name)}.pdf`,
          "application/pdf"
        )
      ],
      "Word document converted to PDF."
    );
  } catch (error) {
    return failure(
      error instanceof Error
        ? error.message
        : "Word-to-PDF conversion failed."
    );
  } finally {
    container?.remove();
  }
}

export async function xlsxToPdf(
  request: ConversionRequest
): Promise<ConversionResult> {
  const file = request.files[0];

  if (!file) {
    return failure("Select an Excel workbook.");
  }

  let container: HTMLDivElement | null = null;

  try {
    const arrayBuffer = await file.arrayBuffer();

    const XLSX = await import("xlsx");
    const workbook = XLSX.read(arrayBuffer, {
      type: "array",
      cellDates: true
    });

    if (!workbook.SheetNames.length) {
      return failure("No worksheets were found in this workbook.");
    }

    container = createDocumentContainer();
    const documentContainer = container;

    workbook.SheetNames.forEach((sheetName, index) => {
      const worksheet = workbook.Sheets[sheetName];

      if (!worksheet) return;

      const section = document.createElement("section");

      section.style.marginBottom = "20px";
      section.style.pageBreakInside = "auto";

      const heading = document.createElement("h2");

      heading.textContent = sheetName;
      heading.style.fontSize = "16px";
      heading.style.marginBottom = "10px";

      const tableWrapper = document.createElement("div");

      tableWrapper.style.width = "100%";
      tableWrapper.style.overflow = "visible";

      tableWrapper.innerHTML = XLSX.utils.sheet_to_html(worksheet);

      const table = tableWrapper.querySelector("table");

      if (table) {
        table.style.width = "100%";
        table.style.minWidth = "100%";
        table.style.borderCollapse = "collapse";
        table.style.fontSize = "9px";
        table.style.tableLayout = "auto";

        table.querySelectorAll("tr").forEach(row => {
          const firstCell = row.firstElementChild as HTMLElement | null;

          if (firstCell) {
            firstCell.style.width = "55px";
            firstCell.style.minWidth = "55px";
            firstCell.style.whiteSpace = "nowrap";
            firstCell.style.wordBreak = "normal";
          }
        });

        table.querySelectorAll("td, th").forEach(cell => {
          const element = cell as HTMLElement;

          element.style.border = "1px solid #9ca3af";
          element.style.padding = "4px";
          element.style.verticalAlign = "top";
          element.style.overflowWrap = "break-word";
        });
      }

      section.appendChild(heading);
      section.appendChild(tableWrapper);
      documentContainer.appendChild(section);

      if (index < workbook.SheetNames.length - 1) {
        const separator = document.createElement("div");

        separator.style.height = "1px";
        separator.style.margin = "12px 0";
        separator.style.borderTop = "1px solid #d1d5db";

        documentContainer.appendChild(separator);
      }
    });

    document.body.appendChild(container);

    const blob = await renderHtmlToPdf(container);

    return success(
      [
        createConvertedFile(
          blob,
          `${removeExtension(file.name)}.pdf`,
          "application/pdf"
        )
      ],
      "Excel workbook converted to PDF."
    );
  } catch (error) {
    return failure(
      error instanceof Error
        ? error.message
        : "Excel-to-PDF conversion failed."
    );
  } finally {
    container?.remove();
  }
}
