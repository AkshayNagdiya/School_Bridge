function safeCell(value: unknown): string {
  const text = String(value ?? '');
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

function escapeCsv(value: unknown): string {
  return `"${safeCell(value).replace(/"/g, '""')}"`;
}

export function tableToRows(table: HTMLTableElement): { headers: string[]; rows: string[][] } {
  const headers = Array.from(table.querySelectorAll('thead th')).map((th) => th.textContent?.trim() ?? '');
  const rows = Array.from(table.querySelectorAll('tbody tr')).map((tr) =>
    Array.from(tr.querySelectorAll('td')).map((td) => td.textContent?.replace(/\s+/g, ' ').trim() ?? ''),
  );
  return { headers, rows };
}

export function downloadText(filename: string, content: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob(['\uFEFF', content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTableCsv(table: HTMLTableElement, filename: string) {
  const { headers, rows } = tableToRows(table);
  const content = [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\r\n');
  downloadText(filename.endsWith('.csv') ? filename : `${filename}.csv`, content);
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<unknown>>) {
  const content = [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\r\n');
  downloadText(filename.endsWith('.csv') ? filename : `${filename}.csv`, content);
}

export function downloadCsvTemplate(filename: string, headers: string[], sample?: Array<Record<string, unknown>>) {
  const rows = sample?.length
    ? sample.map((row) => headers.map((header) => row[header] ?? ''))
    : [headers.map(() => '')];
  downloadCsv(filename, headers, rows);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);
}

export function printTable(title: string, table: HTMLTableElement) {
  const { headers, rows } = tableToRows(table);
  const popup = window.open('', '_blank', 'width=1100,height=800');
  if (!popup) return false;
  const bodyRows = rows
    .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
    .join('');
  popup.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
    <style>
      *{box-sizing:border-box} body{font-family:Inter,Arial,sans-serif;color:#081a2f;margin:32px}
      h1{font-size:22px;margin:0 0 4px} p{color:#5f7388;margin:0 0 20px;font-size:12px}
      table{width:100%;border-collapse:collapse;font-size:11px} th{text-align:left;text-transform:uppercase;letter-spacing:.08em;font-size:9px;color:#4e6b87;border-bottom:2px solid #081a2f;padding:8px 7px}
      td{border-bottom:1px solid #e4eaf0;padding:7px;vertical-align:top} tr{break-inside:avoid}
      .brand{display:flex;align-items:center;gap:10px;margin-bottom:18px}.mark{width:30px;height:30px;border-radius:8px;background:#081a2f;color:#fff;display:grid;place-items:center;font-weight:700}
      @page{margin:14mm}
    </style></head><body>
    <div class="brand"><span class="mark">SB</span><strong>SchoolBridge</strong></div>
    <h1>${escapeHtml(title)}</h1><p>Generated ${new Date().toLocaleString()}</p>
    <table><thead><tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${bodyRows}</tbody></table>
    <script>window.onload=function(){window.print()}</script>
    </body></html>`);
  popup.document.close();
  return true;
}

export function printPage() {
  window.print();
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = '';
  let quoted = false;
  const input = text.replace(/^\uFEFF/, '');

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') {
        value += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        value += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(value);
      value = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i += 1;
      row.push(value);
      if (row.some((cell) => cell.trim() !== '')) rows.push(row);
      row = [];
      value = '';
    } else {
      value += char;
    }
  }
  row.push(value);
  if (row.some((cell) => cell.trim() !== '')) rows.push(row);
  return rows;
}

export function csvToObjects(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const [headers = [], ...rows] = parseCsv(text);
  const cleanHeaders = headers.map((header) => header.trim());
  return {
    headers: cleanHeaders,
    rows: rows.map((row) =>
      Object.fromEntries(cleanHeaders.map((header, index) => [header, (row[index] ?? '').trim()])),
    ),
  };
}
