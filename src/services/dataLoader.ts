import type { PaymentRecord } from "../types";

const DEFAULT_CSV_PATH = "/Vendor-Payments_2021-23(FY 2022).csv";

function parseCsvLine(line: string): string[] {
  const values: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let index = 0; index < line.length; index++) {
    const char = line[index];
    const next = line[index + 1];

    if (char === '"' && inQuotes && next === '"') {
      current += '"';
      index += 1;
      continue;
    }

    if (char === '"') {
      inQuotes = !inQuotes;
      continue;
    }

    if (char === "," && !inQuotes) {
      values.push(current.trim());
      current = "";
      continue;
    }

    current += char;
  }

  values.push(current.trim());
  return values;
}

function parseAmount(amount: string): number {
  return Number(amount.replace(/[^0-9.-]/g, "")) || 0;
}

function normalizePaymentRow(
  row: Record<string, string>,
): PaymentRecord | null {
  const year = Number(row.FY);
  const month = Number(row.FMonth);
  const agency = (row.Agency || "").trim();
  const category = (row.Category || "").trim();
  const vendor = (row.Vendor || "").trim();
  const amount = parseAmount(row.Amount || "0");

  if (!year || !month || !agency || !category || !vendor || !amount) {
    return null;
  }

  return {
    year,
    month,
    agency,
    cat: category,
    vendor,
    amount,
  };
}

function aggregateToTopRows(records: PaymentRecord[]): PaymentRecord[] {
  const agencyTotals = new Map<string, number>();
  for (const record of records) {
    agencyTotals.set(
      record.agency,
      (agencyTotals.get(record.agency) ?? 0) + record.amount,
    );
  }

  const topAgencies = new Set(
    [...agencyTotals.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([agency]) => agency),
  );

  const grouped = new Map<string, PaymentRecord[]>();
  for (const record of records) {
    if (!topAgencies.has(record.agency)) continue;
    const groupKey = `${record.agency}||${record.cat}`;
    const items = grouped.get(groupKey) ?? [];
    items.push(record);
    grouped.set(groupKey, items);
  }

  const output: PaymentRecord[] = [];
  for (const group of grouped.values()) {
    const vendorTotals = new Map<string, number>();
    for (const record of group) {
      vendorTotals.set(
        record.vendor,
        (vendorTotals.get(record.vendor) ?? 0) + record.amount,
      );
    }

    const topVendors = new Set(
      [...vendorTotals.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([vendor]) => vendor),
    );

    for (const record of group) {
      if (topVendors.has(record.vendor)) {
        output.push(record);
      }
    }
  }

  return output;
}

export async function loadPayments(
  path: string = DEFAULT_CSV_PATH,
): Promise<PaymentRecord[]> {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(
      `Failed to load ${path}: ${response.status} ${response.statusText}`,
    );
  }

  const text = await response.text();
  const lines = text.split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) {
    return [];
  }

  const headers = parseCsvLine(lines[0]);
  const records: PaymentRecord[] = [];

  for (const line of lines.slice(1)) {
    const values = parseCsvLine(line);
    if (values.length !== headers.length) continue;

    const row = headers.reduce<Record<string, string>>((acc, header, index) => {
      acc[header] = values[index] ?? "";
      return acc;
    }, {});

    const normalized = normalizePaymentRow(row);
    if (normalized) {
      records.push(normalized);
    }
  }

  return aggregateToTopRows(records);
}
