'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { bulkImportUsers, type ImportRow } from '@/actions/users';
import { Upload, AlertCircle, CheckCircle2, Download } from 'lucide-react';

const EXPECTED_HEADERS = ['email', 'name', 'role', 'area', 'canRegisterProjects', 'canRegisterSupport', 'leadEmail'];
const VALID_ROLES = ['owner', 'lead', 'consultor'];
const VALID_AREAS = ['bi', 'dev', 'rpa', 'qa', ''];

interface ParsedRow extends ImportRow {
  _rowNum: number;
  _errors: string[];
}

function parseCSV(text: string): ParsedRow[] {
  const lines = text.trim().split('\n').filter((l) => l.trim() !== '');
  if (lines.length < 2) return [];

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/"/g, ''));

  return lines.slice(1).map((line, idx) => {
    const rowNum = idx + 2;
    const cols = line.split(',').map((c) => c.trim().replace(/"/g, ''));
    const get = (key: string) => cols[headers.indexOf(key)] ?? '';

    const email = get('email');
    const name = get('name');
    const role = get('role').toLowerCase();
    const area = get('area').toLowerCase();
    const canRegisterProjects = get('canregisterprojects').toLowerCase() !== 'false';
    const canRegisterSupport = get('canregistersupport').toLowerCase() === 'true';
    const leadEmail = get('leademail') || null;

    const errors: string[] = [];
    if (!email || !email.includes('@')) errors.push('Email inválido');
    if (!name || name.length < 2) errors.push('Nombre requerido (mín 2 caracteres)');
    if (!VALID_ROLES.includes(role)) errors.push(`Rol inválido: "${role}". Usa: owner, lead, consultor`);
    if (area && !VALID_AREAS.includes(area)) errors.push(`Área inválida: "${area}". Usa: bi, dev, rpa, qa`);

    return {
      _rowNum: rowNum,
      _errors: errors,
      email,
      name,
      role,
      area: area || null,
      canRegisterProjects,
      canRegisterSupport,
      leadEmail,
    };
  });
}

const TEMPLATE_CSV =
  'email,name,role,area,canRegisterProjects,canRegisterSupport,leadEmail\njuan@empresa.cl,Juan Pérez,consultor,dev,true,false,lider@empresa.cl\nana@empresa.cl,Ana López,lead,bi,true,true,\n';

function downloadTemplate() {
  const blob = new Blob([TEMPLATE_CSV], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'plantilla-usuarios-celora.csv';
  a.click();
  URL.revokeObjectURL(url);
}

export function BulkImportForm() {
  const router = useRouter();
  const [csvText, setCsvText] = React.useState('');
  const [rows, setRows] = React.useState<ParsedRow[]>([]);
  const [isPending, setIsPending] = React.useState(false);
  const [result, setResult] = React.useState<{ created: string[]; errors: Array<{ row: number; email: string; message: string }> } | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  function handleTextChange(text: string) {
    setCsvText(text);
    setResult(null);
    if (text.trim()) {
      setRows(parseCSV(text));
    } else {
      setRows([]);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      handleTextChange(text);
    };
    reader.readAsText(file, 'utf-8');
  }

  const validRows = rows.filter((r) => r._errors.length === 0);
  const invalidRows = rows.filter((r) => r._errors.length > 0);

  async function handleImport() {
    if (validRows.length === 0) return;
    setIsPending(true);
    setResult(null);
    try {
      const payload: ImportRow[] = validRows.map(({ _rowNum: _r, _errors: _e, ...rest }) => rest);
      const res = await bulkImportUsers(payload);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      const data = res.data!;
      setResult({ created: data.created, errors: data.errors });
      if (data.created.length > 0) {
        toast.success(`${data.created.length} usuario(s) importado(s) correctamente`);
      }
      if (data.errors.length > 0) {
        toast.warning(`${data.errors.length} fila(s) con errores al importar`);
      }
      router.refresh();
    } catch (err) {
      toast.error('Error inesperado al importar');
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Template download */}
      <Card>
        <CardHeader className="pb-3 pt-4 px-4">
          <CardTitle className="text-base">1. Descarga la plantilla</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <p className="text-xs text-zinc-500 mb-3">
            Columnas: <code className="text-zinc-300">email, name, role, area, canRegisterProjects, canRegisterSupport, leadEmail</code>.
            <br />
            <span className="text-zinc-600">leadEmail</span> es opcional. <span className="text-zinc-600">role</span>: owner | lead | consultor. <span className="text-zinc-600">area</span>: bi | dev | rpa | qa.
          </p>
          <Button variant="outline" size="sm" onClick={downloadTemplate} className="gap-2">
            <Download className="h-4 w-4" />
            Descargar plantilla CSV
          </Button>
        </CardContent>
      </Card>

      {/* File + textarea input */}
      <Card>
        <CardHeader className="pb-3 pt-4 px-4">
          <CardTitle className="text-base">2. Sube el archivo o pega el CSV</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 space-y-4">
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs text-zinc-500">Archivo CSV</Label>
            <div className="flex items-center gap-3">
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="hidden"
                id="csv-file-input"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileRef.current?.click()}
                className="gap-2"
              >
                <Upload className="h-4 w-4" />
                Seleccionar archivo
              </Button>
              {csvText && (
                <span className="text-xs text-zinc-500">{rows.length} fila(s) detectadas</span>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className="text-xs text-zinc-500">O pega el contenido CSV aquí</Label>
            <textarea
              value={csvText}
              onChange={(e) => handleTextChange(e.target.value)}
              rows={8}
              placeholder={`email,name,role,area,canRegisterProjects,canRegisterSupport,leadEmail\njuan@empresa.cl,Juan Pérez,consultor,dev,true,false,lider@empresa.cl`}
              className="w-full px-3 py-2 text-xs font-mono bg-zinc-800 border border-zinc-700 rounded-md text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-500 resize-y"
            />
          </div>
        </CardContent>
      </Card>

      {/* Preview table */}
      {rows.length > 0 && (
        <Card>
          <CardHeader className="pb-3 pt-4 px-4">
            <CardTitle className="text-base flex items-center gap-3">
              3. Previsualización
              <span className="text-xs font-normal text-zinc-400">
                {validRows.length} válidas · {invalidRows.length} con errores
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Rol</TableHead>
                  <TableHead>Área</TableHead>
                  <TableHead>Lead</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row._rowNum} className={row._errors.length > 0 ? 'bg-red-950/20' : ''}>
                    <TableCell className="text-zinc-500 text-xs">{row._rowNum}</TableCell>
                    <TableCell className="text-xs">{row.email || '—'}</TableCell>
                    <TableCell className="text-xs">{row.name || '—'}</TableCell>
                    <TableCell className="text-xs">
                      <Badge variant="outline" className="uppercase text-xs">{row.role || '—'}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">{row.area || '—'}</TableCell>
                    <TableCell className="text-xs text-zinc-400">{row.leadEmail || '—'}</TableCell>
                    <TableCell>
                      {row._errors.length === 0 ? (
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                      ) : (
                        <div className="flex items-start gap-1">
                          <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                          <ul className="text-xs text-red-400 space-y-0.5">
                            {row._errors.map((e, i) => (
                              <li key={i}>{e}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {validRows.length > 0 && (
              <div className="mt-4 flex justify-end">
                <Button
                  onClick={handleImport}
                  disabled={isPending}
                  className="gap-2"
                >
                  {isPending
                    ? 'Importando…'
                    : `Importar ${validRows.length} usuario${validRows.length !== 1 ? 's' : ''}`}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Import result */}
      {result && (
        <Card>
          <CardHeader className="pb-3 pt-4 px-4">
            <CardTitle className="text-base">Resultado de importación</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 space-y-3">
            {result.created.length > 0 && (
              <div className="rounded-md bg-green-950/30 border border-green-900 p-3">
                <p className="text-sm text-green-400 font-medium mb-1">
                  {result.created.length} usuario(s) creados:
                </p>
                <ul className="text-xs text-green-300 space-y-0.5">
                  {result.created.map((e) => <li key={e}>{e}</li>)}
                </ul>
              </div>
            )}
            {result.errors.length > 0 && (
              <div className="rounded-md bg-red-950/30 border border-red-900 p-3">
                <p className="text-sm text-red-400 font-medium mb-1">
                  {result.errors.length} error(es) al importar:
                </p>
                <ul className="text-xs text-red-300 space-y-0.5">
                  {result.errors.map((e) => (
                    <li key={`${e.row}-${e.email}`}>
                      Fila {e.row} ({e.email}): {e.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
