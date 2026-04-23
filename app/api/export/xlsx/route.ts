import { NextRequest } from 'next/server';
import { and, asc, eq, gte, inArray, isNull, lte } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  timeEntries,
  initiatives,
  clients,
  stages,
  activityTypes,
  users,
  initiativeAssignments,
} from '@/db/schema';
import { requireSession } from '@/lib/auth/session';
import { buildCeloraXlsx, type CeloraExportRow } from '@/lib/export/xlsx-builder';

// Node.js runtime — xlsx is Node-only, not compatible with Edge
export const runtime = 'nodejs';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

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

function safeFilename(from: string, to: string): string {
  return `celora-horas-${from.replace(/[:/]/g, '-')}-${to.replace(/[:/]/g, '-')}.xlsx`;
}

function xlsxResponse(buf: Uint8Array, filename: string): Response {
  // Pass the underlying ArrayBuffer — BodyInit accepts ArrayBuffer in ES2017 DOM types
  return new Response(buf.buffer as ArrayBuffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}

export async function GET(request: NextRequest) {
  // ── Auth ──────────────────────────────────────────────────────────────────
  let session;
  try {
    session = await requireSession();
  } catch {
    return new Response('No autorizado', { status: 401 });
  }

  const { role, user } = session;

  if (role === 'platform_admin') {
    return new Response('Forbidden: platform_admin cannot use tenant export', { status: 403 });
  }

  const tenantId = user.tenantId!;

  // ── Query params ──────────────────────────────────────────────────────────
  const sp = request.nextUrl.searchParams;
  const rawFrom = sp.get('from');
  const rawTo = sp.get('to');
  const rawUserId = sp.get('userId');

  const defaults = currentMonthRange();
  const from = rawFrom && DATE_RE.test(rawFrom) ? rawFrom : defaults.from;
  const to = rawTo && DATE_RE.test(rawTo) ? rawTo : defaults.to;

  if (from > to) {
    return new Response('Bad Request: from must be <= to', { status: 400 });
  }

  // ── Scope by role ─────────────────────────────────────────────────────────
  // consultor → always own entries; owner/lead → optional userId filter or all tenant
  const targetUserId: string | null =
    role === 'consultor' ? user.id : (rawUserId ?? null);

  // ── Build conditions ──────────────────────────────────────────────────────
  const conditions = [
    eq(timeEntries.tenantId, tenantId),
    isNull(timeEntries.deletedAt),
    gte(timeEntries.date, from),
    lte(timeEntries.date, to),
  ];
  if (targetUserId) {
    conditions.push(eq(timeEntries.userId, targetUserId));
  }

  // ── Fetch entries with joins ───────────────────────────────────────────────
  const entries = await db
    .select({
      id: timeEntries.id,
      date: timeEntries.date,
      hours: timeEntries.hours,
      notes: timeEntries.notes,
      initiativeId: timeEntries.initiativeId,
      managerId: timeEntries.managerId,
      techLeadId: timeEntries.techLeadId,
      clientName: clients.name,
      initiativeName: initiatives.name,
      stageName: stages.name,
      activityTypeName: activityTypes.name,
      createdAt: timeEntries.createdAt,
    })
    .from(timeEntries)
    .innerJoin(initiatives, eq(timeEntries.initiativeId, initiatives.id))
    .innerJoin(clients, eq(initiatives.clientId, clients.id))
    .leftJoin(stages, eq(timeEntries.stageId, stages.id))
    .leftJoin(activityTypes, eq(timeEntries.activityTypeId, activityTypes.id))
    .where(and(...conditions))
    .orderBy(asc(timeEntries.date), asc(timeEntries.createdAt));

  // Return valid XLSX even when 0 entries (format requirement)
  if (entries.length === 0) {
    const buf = await buildCeloraXlsx([]);
    return xlsxResponse(buf, safeFilename(from, to));
  }

  // ── Resolve jefe/lider names ──────────────────────────────────────────────
  const initiativeIds = [...new Set(entries.map((e) => e.initiativeId))];

  // Batch-load manager + tech_lead assignments for all relevant initiatives
  const assignmentRows = await db
    .select({
      initiativeId: initiativeAssignments.initiativeId,
      roleOnProject: initiativeAssignments.roleOnProject,
      userName: users.name,
    })
    .from(initiativeAssignments)
    .innerJoin(users, eq(initiativeAssignments.userId, users.id))
    .where(inArray(initiativeAssignments.initiativeId, initiativeIds));

  // Build lookup: initiativeId → first manager / first tech_lead
  const managerMap = new Map<string, string>();
  const techLeadMap = new Map<string, string>();
  for (const a of assignmentRows) {
    if (a.roleOnProject === 'manager' && !managerMap.has(a.initiativeId)) {
      managerMap.set(a.initiativeId, a.userName);
    }
    if (a.roleOnProject === 'tech_lead' && !techLeadMap.has(a.initiativeId)) {
      techLeadMap.set(a.initiativeId, a.userName);
    }
  }

  // Collect direct override user IDs (managerId / techLeadId on entries)
  const directUserIds = [
    ...new Set(
      [
        ...entries.map((e) => e.managerId),
        ...entries.map((e) => e.techLeadId),
      ].filter((id): id is string => id !== null),
    ),
  ];

  // Fetch names for direct overrides if any
  const directUserMap = new Map<string, string>();
  if (directUserIds.length > 0) {
    const directUsers = await db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(inArray(users.id, directUserIds));
    for (const u of directUsers) {
      directUserMap.set(u.id, u.name);
    }
  }

  // ── Build export rows ─────────────────────────────────────────────────────
  const rows: CeloraExportRow[] = entries.map((e) => {
    // Priority: entry.managerId > initiative_assignments(manager)
    const jefeProyecto =
      (e.managerId ? directUserMap.get(e.managerId) : undefined) ??
      managerMap.get(e.initiativeId) ??
      '';

    // Priority: entry.techLeadId > initiative_assignments(tech_lead)
    const liderTecnico =
      (e.techLeadId ? directUserMap.get(e.techLeadId) : undefined) ??
      techLeadMap.get(e.initiativeId) ??
      '';

    return {
      date: e.date,
      clientName: e.clientName ?? '',
      initiativeName: e.initiativeName ?? '',
      stageName: e.stageName ?? '',
      activityTypeName: e.activityTypeName ?? '',
      notes: e.notes ?? '',
      hours: Number(e.hours),
      jefeProyecto,
      liderTecnico,
    };
  });

  const buf = await buildCeloraXlsx(rows);
  return xlsxResponse(buf, safeFilename(from, to));
}
