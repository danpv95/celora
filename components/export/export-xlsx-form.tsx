'use client';

import { useState } from 'react';

type Consultor = { id: string; name: string };

type ExportXlsxFormProps = {
  consultores?: Consultor[];
};

function currentMonthRange(): { from: string; to: string } {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const lastDay = new Date(year, now.getMonth() + 1, 0).getDate();
  return {
    from: `${year}-${month}-01`,
    to: `${year}-${month}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function ExportXlsxForm({ consultores }: ExportXlsxFormProps) {
  const defaults = currentMonthRange();
  const [from, setFrom] = useState(defaults.from);
  const [to, setTo] = useState(defaults.to);
  const [userId, setUserId] = useState('');

  function handleDownload() {
    const params = new URLSearchParams({ from, to });
    if (userId) params.set('userId', userId);
    window.location.href = `/api/export/xlsx?${params.toString()}`;
  }

  const hasConsultores = consultores && consultores.length > 0;

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1">
        <label className="text-xs text-zinc-500">Desde</label>
        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-sm text-zinc-100 focus:outline-none focus:ring-1 focus:ring-zinc-500"
        />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-zinc-500">Hasta</label>
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-sm text-zinc-100 focus:outline-none focus:ring-1 focus:ring-zinc-500"
        />
      </div>
      {hasConsultores && (
        <div className="flex flex-col gap-1">
          <label className="text-xs text-zinc-500">Consultor</label>
          <select
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-sm text-zinc-100 focus:outline-none focus:ring-1 focus:ring-zinc-500"
          >
            <option value="">Todos</option>
            {consultores.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <button
        type="button"
        onClick={handleDownload}
        disabled={!from || !to || from > to}
        className="rounded border border-zinc-600 bg-zinc-800 px-4 py-1.5 text-sm font-medium text-zinc-100 transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Descargar XLSX
      </button>
    </div>
  );
}
