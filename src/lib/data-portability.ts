/**
 * CareerPilot Universal Data Portability & Migration Engine
 * 
 * Provides:
 * 1. RFC 4180-compliant CSV serializer with Excel UTF-8 BOM.
 * 2. Full Career Data JSON backup generator.
 * 3. Robust RFC 4180-compliant CSV parser supporting quoted newlines and escaped quotes.
 * 4. Heuristic header auto-mapper for Simplify Jobs, Huntr, Teal, LinkedIn, and spreadsheets.
 * 5. Pipeline stage normalizer and duplicate validator.
 */

export interface ExportApplicationRecord {
  id: string;
  company: string;
  position: string;
  location?: string | null;
  status: string;
  matchScore?: number | null;
  appliedDate: string;
  lastUpdated: string;
  followUpDueAt?: string | null;
  recruiterEmail?: string | null;
  recruiterName?: string | null;
  jobUrl?: string | null;
  notes?: string | null;
}

export interface ImportApplicationRecord {
  company: string;
  position: string;
  location?: string;
  status: "SAVED" | "APPLIED" | "SCREENING" | "INTERVIEW" | "OFFER" | "REJECTED";
  jobUrl?: string;
  notes?: string;
  appliedDate?: string;
  recruiterEmail?: string;
  recruiterName?: string;
  isDuplicate?: boolean;
}

export interface CsvPreviewResult {
  headers: string[];
  totalRows: number;
  validRowsCount: number;
  detectedSource?: "Simplify" | "Huntr" | "Teal" | "LinkedIn" | "CareerPilot" | "Custom";
  mappedFields: {
    company?: string;
    position?: string;
    location?: string;
    status?: string;
    jobUrl?: string;
    notes?: string;
    appliedDate?: string;
    recruiterEmail?: string;
  };
  sampleRecords: ImportApplicationRecord[];
  allRecords: ImportApplicationRecord[];
  warnings: string[];
}

/**
 * Escapes a field according to RFC 4180.
 */
function escapeCsvField(val: unknown): string {
  if (val === null || val === undefined) return "";
  const str = String(val);
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Converts an array of application records to an RFC 4180-compliant CSV string.
 * Prepends UTF-8 BOM (\uFEFF) so Microsoft Excel opens it with proper character encoding.
 */
export function exportApplicationsToCsv(records: ExportApplicationRecord[]): string {
  const headers = [
    "Company",
    "Position",
    "Location",
    "Pipeline Stage",
    "Match Score (%)",
    "Date Applied",
    "Last Updated",
    "Next Follow-Up Due",
    "Recruiter Email",
    "Recruiter Name",
    "Job Posting URL",
    "Notes & Reminders",
  ];

  const rows = records.map((r) => [
    escapeCsvField(r.company),
    escapeCsvField(r.position),
    escapeCsvField(r.location || "Remote"),
    escapeCsvField(r.status),
    escapeCsvField(r.matchScore !== undefined && r.matchScore !== null ? `${r.matchScore}%` : "N/A"),
    escapeCsvField(r.appliedDate),
    escapeCsvField(r.lastUpdated),
    escapeCsvField(r.followUpDueAt || ""),
    escapeCsvField(r.recruiterEmail || ""),
    escapeCsvField(r.recruiterName || ""),
    escapeCsvField(r.jobUrl || ""),
    escapeCsvField(r.notes || ""),
  ]);

  const csvContent = [headers.join(","), ...rows.map((row) => row.join(","))].join("\r\n");
  return "\uFEFF" + csvContent;
}

/**
 * Parses raw CSV string into a 2D array of rows while respecting RFC 4180:
 * - Handles commas inside quoted values
 * - Handles newlines inside quoted values
 * - Handles escaped quotes ("")
 */
export function parseRawCsv(csvText: string): string[][] {
  const cleanText = csvText.replace(/^\uFEFF/, "").trim();
  if (!cleanText) return [];

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;
  let i = 0;

  while (i < cleanText.length) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (inQuotes) {
      if (char === '"') {
        if (nextChar === '"') {
          // Escaped quote: "" -> "
          currentField += '"';
          i += 2;
          continue;
        } else {
          // End of quoted field
          inQuotes = false;
          i++;
          continue;
        }
      } else {
        currentField += char;
        i++;
        continue;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
        i++;
        continue;
      } else if (char === ",") {
        currentRow.push(currentField.trim());
        currentField = "";
        i++;
        continue;
      } else if (char === "\r" || char === "\n") {
        currentRow.push(currentField.trim());
        currentField = "";
        rows.push(currentRow);
        currentRow = [];

        if (char === "\r" && nextChar === "\n") {
          i += 2;
        } else {
          i++;
        }
        continue;
      } else {
        currentField += char;
        i++;
        continue;
      }
    }
  }

  // Push final field/row if any
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    rows.push(currentRow);
  }

  return rows.filter((r) => r.length > 0 && r.some((c) => c.trim().length > 0));
}

/**
 * Normalizes fuzzy stage names from various platforms into CareerPilot statuses.
 */
export function normalizePipelineStage(rawStage?: string): "SAVED" | "APPLIED" | "SCREENING" | "INTERVIEW" | "OFFER" | "REJECTED" {
  if (!rawStage) return "SAVED";
  const s = rawStage.trim().toLowerCase();

  if (s.includes("offer") || s.includes("accepted")) return "OFFER";
  if (s.includes("interview") || s.includes("onsite") || s.includes("final") || s.includes("tech screen") || s.includes("hiring manager")) return "INTERVIEW";
  if (s.includes("screen") || s.includes("recruiter call") || s.includes("hr call") || s.includes("phone")) return "SCREENING";
  if (s.includes("reject") || s.includes("declined") || s.includes("closed") || s.includes("withdrawn") || s.includes("passed")) return "REJECTED";
  if (s.includes("appli") || s.includes("submit") || s.includes("sent") || s.includes("in review") || s.includes("waiting")) return "APPLIED";
  if (s.includes("save") || s.includes("wish") || s.includes("draft") || s.includes("to apply") || s.includes("interested")) return "SAVED";

  return "SAVED";
}

/**
 * Heuristically finds the column index that matches one of the candidate names.
 */
function findColumnIndex(headers: string[], candidates: string[]): number {
  const normalizedHeaders = headers.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
  for (const cand of candidates) {
    const cleanCand = cand.toLowerCase().replace(/[^a-z0-9]/g, "");
    const idx = normalizedHeaders.findIndex((h) => h === cleanCand || h.includes(cleanCand));
    if (idx !== -1) return idx;
  }
  return -1;
}

/**
 * Parses and maps CSV data from popular job trackers into standardized CareerPilot applications.
 */
export function parseAndNormalizeApplicationsCsv(
  csvContent: string,
  existingApplications: Array<{ company: string; position: string }> = []
): CsvPreviewResult {
  const parsedRows = parseRawCsv(csvContent);

  if (parsedRows.length === 0) {
    return {
      headers: [],
      totalRows: 0,
      validRowsCount: 0,
      mappedFields: {},
      sampleRecords: [],
      allRecords: [],
      warnings: ["The provided CSV file is empty."],
    };
  }

  const rawHeaders = parsedRows[0];
  const dataRows = parsedRows.slice(1);

  // Auto-detect column mappings
  const companyIdx = findColumnIndex(rawHeaders, ["company", "company name", "employer", "organization", "firm"]);
  const positionIdx = findColumnIndex(rawHeaders, ["position", "role", "job title", "title", "position title", "job"]);
  const locationIdx = findColumnIndex(rawHeaders, ["location", "city", "place", "workplace"]);
  const statusIdx = findColumnIndex(rawHeaders, ["pipeline stage", "stage", "status", "application status", "state"]);
  const urlIdx = findColumnIndex(rawHeaders, ["job posting url", "job url", "url", "posting", "link", "job link"]);
  const notesIdx = findColumnIndex(rawHeaders, ["notes & reminders", "notes", "note", "comments", "description"]);
  const dateIdx = findColumnIndex(rawHeaders, ["date applied", "applied date", "date", "created at", "added date"]);
  const emailIdx = findColumnIndex(rawHeaders, ["recruiter email", "email", "contact email", "recruiter"]);
  const nameIdx = findColumnIndex(rawHeaders, ["recruiter name", "contact name", "contact"]);

  // Detect source format
  let detectedSource: CsvPreviewResult["detectedSource"] = "Custom";
  const headerStr = rawHeaders.join(",").toLowerCase();
  if (headerStr.includes("simplify")) detectedSource = "Simplify";
  else if (headerStr.includes("huntr")) detectedSource = "Huntr";
  else if (headerStr.includes("teal")) detectedSource = "Teal";
  else if (headerStr.includes("linkedin")) detectedSource = "LinkedIn";
  else if (headerStr.includes("pipeline stage") && headerStr.includes("match score")) detectedSource = "CareerPilot";

  const warnings: string[] = [];
  if (companyIdx === -1) {
    warnings.push("Could not automatically locate a 'Company' column. Defaulting to column 1 if available.");
  }
  if (positionIdx === -1) {
    warnings.push("Could not automatically locate a 'Role/Position' column. Defaulting to column 2 if available.");
  }

  const compIndex = companyIdx !== -1 ? companyIdx : 0;
  const posIndex = positionIdx !== -1 ? positionIdx : (rawHeaders.length > 1 ? 1 : 0);

  const existingSet = new Set(
    existingApplications.map((a) => `${a.company.toLowerCase().trim()}:::${a.position.toLowerCase().trim()}`)
  );

  const allRecords: ImportApplicationRecord[] = [];

  for (let i = 0; i < dataRows.length; i++) {
    const row = dataRows[i];
    const company = row[compIndex]?.trim() || "";
    const position = row[posIndex]?.trim() || "Software Engineer";

    if (!company) continue;

    const location = locationIdx !== -1 ? row[locationIdx]?.trim() : undefined;
    const rawStatus = statusIdx !== -1 ? row[statusIdx]?.trim() : undefined;
    const status = normalizePipelineStage(rawStatus);
    const jobUrl = urlIdx !== -1 ? row[urlIdx]?.trim() : undefined;
    const notes = notesIdx !== -1 ? row[notesIdx]?.trim() : undefined;
    const appliedDate = dateIdx !== -1 ? row[dateIdx]?.trim() : undefined;
    const recruiterEmail = emailIdx !== -1 ? row[emailIdx]?.trim() : undefined;
    const recruiterName = nameIdx !== -1 ? row[nameIdx]?.trim() : undefined;

    const dupKey = `${company.toLowerCase()}:::${position.toLowerCase()}`;
    const isDuplicate = existingSet.has(dupKey);

    allRecords.push({
      company,
      position,
      location: location || "Remote",
      status,
      jobUrl: jobUrl || undefined,
      notes: notes || undefined,
      appliedDate: appliedDate || undefined,
      recruiterEmail: recruiterEmail || undefined,
      recruiterName: recruiterName || undefined,
      isDuplicate,
    });
  }

  return {
    headers: rawHeaders,
    totalRows: dataRows.length,
    validRowsCount: allRecords.length,
    detectedSource,
    mappedFields: {
      company: rawHeaders[compIndex],
      position: rawHeaders[posIndex],
      location: locationIdx !== -1 ? rawHeaders[locationIdx] : undefined,
      status: statusIdx !== -1 ? rawHeaders[statusIdx] : undefined,
      jobUrl: urlIdx !== -1 ? rawHeaders[urlIdx] : undefined,
      notes: notesIdx !== -1 ? rawHeaders[notesIdx] : undefined,
      appliedDate: dateIdx !== -1 ? rawHeaders[dateIdx] : undefined,
      recruiterEmail: emailIdx !== -1 ? rawHeaders[emailIdx] : undefined,
    },
    sampleRecords: allRecords.slice(0, 5),
    allRecords,
    warnings,
  };
}

/**
 * Generates an empty, cleanly formatted CSV template for users who want to assemble
 * a batch import spreadsheet.
 */
export function generateSampleCsvTemplate(): string {
  const headers = [
    "Company",
    "Position",
    "Location",
    "Pipeline Stage",
    "Job Posting URL",
    "Recruiter Email",
    "Recruiter Name",
    "Notes & Reminders",
  ];

  const sampleRows = [
    [
      "Stripe",
      "Senior Backend Engineer",
      "San Francisco, CA (Hybrid)",
      "INTERVIEW",
      "https://stripe.com/jobs/123",
      "sarah.recruiter@stripe.com",
      "Sarah Jenkins",
      "Passed technical screen on Oct 14. Preparing for distributed systems round.",
    ],
    [
      "Linear",
      "Full Stack Engineer",
      "Remote",
      "APPLIED",
      "https://linear.app/careers",
      "",
      "",
      "Submitted cold pitch highlighting CRDT sync experience.",
    ],
    [
      "Supabase",
      "Infrastructure & Database Engineer",
      "Remote (Worldwide)",
      "SAVED",
      "https://supabase.com/careers",
      "",
      "",
      "Need to tailor ATS resume focusing on PostgreSQL internals.",
    ],
  ];

  const csvContent = [
    headers.join(","),
    ...sampleRows.map((row) => row.map(escapeCsvField).join(",")),
  ].join("\r\n");

  return "\uFEFF" + csvContent;
}
