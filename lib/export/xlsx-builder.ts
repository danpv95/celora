import * as XLSX from 'xlsx';

export type CeloraExportRow = {
  date: string;           // YYYY-MM-DD
  clientName: string;
  initiativeName: string;
  stageName: string;
  activityTypeName: string;
  notes: string;
  hours: number;
  jefeProyecto: string;
  liderTecnico: string;
};

const HEADERS = [
  'FECHA',
  'CLIENTE',
  'NOMBRE INICIATIVA',
  'ETAPA PROYECTO',
  'TIPO DE ACTIVIDAD',
  'OBSERVACIONES',
  'HRS',
  'JEFE_DE_PROYECTO',
  'LIDER_TECNICO',
] as const;

const COL_WIDTHS = [12, 20, 30, 20, 25, 40, 8, 20, 20];

function formatDateDDMMYYYY(dateStr: string): string {
  const [year, month, day] = dateStr.split('-');
  return `${day}/${month}/${year}`;
}

export async function buildCeloraXlsx(rows: CeloraExportRow[]): Promise<Uint8Array> {
  const wsData: (string | number)[][] = [
    [...HEADERS],
    ...rows.map((r) => [
      formatDateDDMMYYYY(r.date),
      r.clientName,
      r.initiativeName,
      r.stageName,
      r.activityTypeName,
      r.notes,
      r.hours,
      r.jefeProyecto,
      r.liderTecnico,
    ]),
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(wsData);

  // Bold headers (row 0)
  for (let col = 0; col < HEADERS.length; col++) {
    const cellRef = XLSX.utils.encode_cell({ r: 0, c: col });
    if (ws[cellRef]) {
      ws[cellRef].s = { font: { bold: true } };
    }
  }

  // Column widths
  ws['!cols'] = COL_WIDTHS.map((wch) => ({ wch }));

  XLSX.utils.book_append_sheet(wb, ws, 'Registro HH');

  // xlsx returns a Buffer (Node.js) — we return it as Uint8Array for compatibility
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx', cellStyles: true }) as any;
  return buf as Uint8Array;
}
