import { ChangeEvent, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, FileUp, Upload } from 'lucide-react';
import { Button, DataState, ErrorNote, Modal, Table } from './ui';
import { csvToObjects, downloadCsvTemplate } from '../lib/export';

export interface ImportResult {
  success: number;
  failed?: Array<{ row: number; message: string }>;
}

interface BulkImportProps {
  label?: string;
  title?: string;
  description?: string;
  templateName: string;
  headers: string[];
  sample?: Array<Record<string, unknown>>;
  onImport: (rows: Array<Record<string, string>>) => Promise<ImportResult>;
  onDone?: () => void;
  disabled?: boolean;
}

export function BulkImport({
  label = 'Bulk import',
  title = 'Bulk import',
  description,
  templateName,
  headers,
  sample,
  onImport,
  onDone,
  disabled,
}: BulkImportProps) {
  const [open, setOpen] = useState(false);
  const [filename, setFilename] = useState('');
  const [rows, setRows] = useState<Array<Record<string, string>>>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function reset() {
    setFilename('');
    setRows([]);
    setParseError(null);
    setResult(null);
    setBusy(false);
    if (inputRef.current) inputRef.current.value = '';
  }

  function close() {
    setOpen(false);
    reset();
  }

  async function fileChanged(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setParseError(null);
    setResult(null);
    setFilename(file.name);
    try {
      const text = await file.text();
      const parsed = csvToObjects(text);
      if (!parsed.headers.length) {
        setRows([]);
        setParseError('This file has no header row.');
        return;
      }
      const missing = headers.filter((header) => !parsed.headers.includes(header));
      if (missing.length) {
        setRows([]);
        setParseError(`Missing column(s): ${missing.join(', ')}. Download the template to see the expected format.`);
        return;
      }
      if (!parsed.rows.length) {
        setRows([]);
        setParseError('This file has no data rows.');
        return;
      }
      setRows(parsed.rows);
    } catch (e) {
      setRows([]);
      setParseError(e instanceof Error ? e.message : 'Could not read this CSV file.');
    }
  }

  async function runImport() {
    if (!rows.length) return;
    setBusy(true);
    setResult(null);
    try {
      const outcome = await onImport(rows);
      setResult(outcome);
      if (outcome.success > 0) onDone?.();
    } catch (e) {
      setParseError(e instanceof Error ? e.message : 'Bulk import failed.');
    } finally {
      setBusy(false);
    }
  }

  const previewRows = rows.slice(0, 8);
  const allSucceeded = result && result.success === rows.length && !result.failed?.length;

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} disabled={disabled}>
        <Upload className="h-4 w-4" /> {label}
      </Button>

      <Modal
        open={open}
        onClose={close}
        title={title}
        wide
        footer={
          <>
            <Button variant="ghost" onClick={() => downloadCsvTemplate(templateName, headers, sample)}>
              <Download className="h-4 w-4" /> Template
            </Button>
            <span className="flex-1" />
            <Button variant="secondary" onClick={close}>Close</Button>
            <Button onClick={runImport} loading={busy} disabled={!rows.length || Boolean(allSucceeded)}>
              <Upload className="h-4 w-4" /> Import {rows.length ? `${rows.length} row${rows.length === 1 ? '' : 's'}` : ''}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {description && <p className="text-sm leading-6 text-ink-500">{description}</p>}

          <label className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-8 text-center transition ${rows.length ? 'border-brand-200 bg-brand-50/40' : 'border-ink-200 bg-ink-50/40 hover:border-brand-300 hover:bg-brand-50/30'}`}>
            <input ref={inputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={fileChanged} />
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-brand-700 shadow-soft">
              {rows.length ? <FileSpreadsheet className="h-5 w-5" /> : <FileUp className="h-5 w-5" />}
            </span>
            <span className="mt-3 text-sm font-semibold text-ink-800">{filename || 'Choose a CSV file'}</span>
            <span className="mt-1 text-xs text-ink-400">{rows.length ? `${rows.length} rows ready to import` : 'Click to browse — .csv only'}</span>
          </label>

          {parseError && <ErrorNote>{parseError}</ErrorNote>}

          {result && (
            <div className={`rounded-xl border p-4 text-sm ${allSucceeded ? 'border-brand-200 bg-brand-50 text-brand-800' : 'border-marigold-200 bg-marigold-50 text-marigold-800'}`}>
              <div className="flex items-start gap-2.5">
                {allSucceeded ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
                <div>
                  <p className="font-semibold">Imported {result.success} of {rows.length} rows.</p>
                  {result.failed?.length ? (
                    <div className="mt-2 max-h-32 space-y-1 overflow-y-auto text-xs">
                      {result.failed.map((failure) => <p key={`${failure.row}-${failure.message}`}>Row {failure.row}: {failure.message}</p>)}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          )}

          {previewRows.length > 0 && !result && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-400">Preview</p>
                {rows.length > previewRows.length && <p className="text-xs text-ink-400">Showing first {previewRows.length} of {rows.length}</p>}
              </div>
              <DataState>
                <Table head={headers} toolbar={false}>
                  {previewRows.map((row, index) => (
                    <tr key={index}>
                      {headers.map((header) => <td key={header} className="max-w-[220px] truncate px-3 py-2 text-xs text-ink-600">{row[header]}</td>)}
                    </tr>
                  ))}
                </Table>
              </DataState>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
