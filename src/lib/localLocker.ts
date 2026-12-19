import { BlobWriter, TextReader, Uint8ArrayReader, ZipWriter } from "@zip.js/zip.js";
import type { ExtractedForm, ValidationResult } from "../types/form";
import { buildCsvExport, buildStructuredJsonExport, generatePdfBytes } from "./secureExport";

export const LOCKER_SUBFOLDERS = [
  "Documents",
  "Offer Letters",
  "Applications",
  "Certificates",
  "Summaries",
  "Completed Forms",
  "Secure Exports",
  "Reports",
] as const;

export function isDirectoryPickerSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as Window & { showDirectoryPicker?: unknown }).showDirectoryPicker === "function"
  );
}

function targetFolderForDoc(doc: ExtractedForm | null): (typeof LOCKER_SUBFOLDERS)[number] {
  if (!doc) return "Summaries";
  if (doc.documentType === "offer_letter" || doc.documentType === "internship_letter") {
    return "Offer Letters";
  }
  if (doc.documentType === "application_form" || doc.documentType === "scholarship_form") {
    return "Completed Forms";
  }
  if (doc.documentType === "certificate") return "Certificates";
  return "Documents";
}

function slug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50) || "document"
  );
}

// Writes ONLY after explicit user confirmation and native browser directory picker consent.
export async function saveToLocalLockerDirectory(params: {
  doc: ExtractedForm;
  answers: Record<string, string>;
  validation: ValidationResult | null;
}): Promise<{ folderName: string; filesWritten: string[] }> {
  const { doc, answers, validation } = params;
  const picker = (window as Window & {
    showDirectoryPicker?: (opts?: { mode?: string }) => Promise<FileSystemDirectoryHandle>;
  }).showDirectoryPicker;

  if (!picker) {
    throw new Error("File System Access API is not supported in this browser. Use the ZIP Locker download instead.");
  }

  const rootSelected = await picker({ mode: "readwrite" });
  const lockerRoot = await rootSelected.getDirectoryHandle("FormSaathi AI", { create: true });

  // Create the full 8-folder structure
  const handles = new Map<string, FileSystemDirectoryHandle>();
  for (const name of LOCKER_SUBFOLDERS) {
    const h = await lockerRoot.getDirectoryHandle(name, { create: true });
    handles.set(name, h);
  }

  const base = slug(doc.formTitle);
  const filesWritten: string[] = [];

  const pdf = generatePdfBytes(doc, answers, validation);
  const primaryDir = handles.get(targetFolderForDoc(doc))!;
  await writeHandleFile(primaryDir, `${base}.pdf`, pdf.bytes);
  filesWritten.push(`FormSaathi AI/${targetFolderForDoc(doc)}/${base}.pdf`);

  const summaryDir = handles.get("Summaries")!;
  await writeHandleFile(
    summaryDir,
    `${base}-summary.json`,
    buildStructuredJsonExport(doc, answers, validation)
  );
  filesWritten.push(`FormSaathi AI/Summaries/${base}-summary.json`);

  const reportsDir = handles.get("Reports")!;
  await writeHandleFile(reportsDir, `${base}-data.csv`, buildCsvExport(doc, answers));
  filesWritten.push(`FormSaathi AI/Reports/${base}-data.csv`);

  return { folderName: `${rootSelected.name}/FormSaathi AI`, filesWritten };
}

async function writeHandleFile(
  dir: FileSystemDirectoryHandle,
  filename: string,
  content: Uint8Array | string
) {
  const fileHandle = await dir.getFileHandle(filename, { create: true });
  const writable = await fileHandle.createWritable();
  if (typeof content === "string") {
    await writable.write(content);
  } else {
    // Copy into fresh ArrayBuffer to avoid SharedArrayBuffer type issues
    const buf = new ArrayBuffer(content.byteLength);
    new Uint8Array(buf).set(content);
    await writable.write(buf);
  }
  await writable.close();
}

// Universal ZIP fallback creating the exact FormSaathi AI/ 8-folder structure
export async function buildLocalLockerZip(params: {
  doc: ExtractedForm | null;
  answers: Record<string, string>;
  validation: ValidationResult | null;
}): Promise<{ blob: Blob; filename: string }> {
  const { doc, answers, validation } = params;
  const writer = new ZipWriter(new BlobWriter("application/zip"));

  await writer.add(
    "FormSaathi AI/README.txt",
    new TextReader(
      [
        "FormSaathi AI Local Locker",
        "All files in this folder stay locally on your device.",
        "",
        "Folder structure:",
        ...LOCKER_SUBFOLDERS.map((f) => `- ${f}/`),
      ].join("\n")
    )
  );

  // Add placeholder index files so unzippers preserve empty folders too
  for (const folder of LOCKER_SUBFOLDERS) {
    await writer.add(`FormSaathi AI/${folder}/.keep`, new TextReader(""));
  }

  if (doc) {
    const base = slug(doc.formTitle);
    const targetFolder = targetFolderForDoc(doc);
    const pdf = generatePdfBytes(doc, answers, validation);
    await writer.add(
      `FormSaathi AI/${targetFolder}/${base}.pdf`,
      new Uint8ArrayReader(pdf.bytes)
    );
    await writer.add(
      `FormSaathi AI/Summaries/${base}-summary.json`,
      new TextReader(buildStructuredJsonExport(doc, answers, validation))
    );
    await writer.add(
      `FormSaathi AI/Reports/${base}-data.csv`,
      new TextReader(buildCsvExport(doc, answers))
    );
  }

  const blob = await writer.close();
  return { blob, filename: "FormSaathi-AI-Locker.zip" };
}
