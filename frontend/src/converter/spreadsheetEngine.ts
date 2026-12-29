import * as XLSX from "xlsx";
import { createConvertedFile, removeExtension } from "./fileUtils";
import type { ConvertedFile } from "./types";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const ODS_MIME = "application/vnd.oasis.opendocument.spreadsheet";
const CSV_MIME = "text/csv;charset=utf-8";

export type SpreadsheetConversion = "xlsx-to-csv" | "csv-to-xlsx" | "xlsx-to-ods";

export async function convertSpreadsheet(file: File, operation: SpreadsheetConversion): Promise<ConvertedFile> {
  if (!file || file.size === 0) throw new Error("The selected spreadsheet is empty.");
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
  if (!workbook.SheetNames.length) throw new Error("No worksheets were found in this file.");

  if (operation === "xlsx-to-csv") {
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const csv = XLSX.utils.sheet_to_csv(firstSheet);
    const blob = new Blob(["\uFEFF", csv], { type: CSV_MIME });
    return createConvertedFile(blob, `${removeExtension(file.name)}.csv`, CSV_MIME);
  }

  if (operation === "csv-to-xlsx") {
    const bytes = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
    const blob = new Blob([bytes], { type: XLSX_MIME });
    return createConvertedFile(blob, `${removeExtension(file.name)}.xlsx`, XLSX_MIME);
  }

  const bytes = XLSX.write(workbook, { bookType: "ods", type: "array" });
  const blob = new Blob([bytes], { type: ODS_MIME });
  return createConvertedFile(blob, `${removeExtension(file.name)}.ods`, ODS_MIME);
}
