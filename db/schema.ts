import {
  pgSchema,
  pgEnum,
  uuid,
  text,
  boolean,
  timestamp,
  date,
  numeric,
  integer,
  jsonb,
  index,
  unique,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// ─── Schema ──────────────────────────────────────────────────────────────────

export const celora = pgSchema('celora');

// ─── Enums ───────────────────────────────────────────────────────────────────

export const roleEnum = celora.enum('role', [
  'platform_admin',
  'owner',
  'lead',
  'consultor',
]);

export const areaEnum = celora.enum('area', ['bi', 'dev', 'rpa', 'qa']);

export const kindEnum = celora.enum('kind', ['project', 'support']);

export const roleOnProjectEnum = celora.enum('role_on_project', [
  'manager',
  'tech_lead',
  'consultor',
]);

export const entryStatusEnum = celora.enum('entry_status', [
  'pending',
  'approved',
  'rejected',
]);

export const noveltyTypeEnum = celora.enum('novelty_type', [
  'vacation',
  'sick_leave',
  'permit',
  'holiday',
  'training',
]);

export const notificationTypeEnum = celora.enum('notification_type', [
  'account_activated',
  'time_entry_approved',
  'time_entry_rejected',
  'novelty_approved',
  'novelty_rejected',
  'user_invited',
  'domain_added',
  'custom',
]);

// ─── Tables ──────────────────────────────────────────────────────────────────

export const tenants = celora.table('tenants', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  slug: text('slug').unique().notNull(),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const users = celora.table('users', {
  id: uuid('id').primaryKey(), // matches auth.users.id
  tenantId: uuid('tenant_id').references(() => tenants.id), // null for platform_admin
  email: text('email').unique().notNull(),
  name: text('name').notNull(),
  role: roleEnum('role').notNull(),
  area: areaEnum('area'),
  canRegisterProjects: boolean('can_register_projects').notNull().default(true),
  canRegisterSupport: boolean('can_register_support').notNull().default(false),
  active: boolean('active').notNull().default(false),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  invitedBy: uuid('invited_by').references((): any => users.id),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  leadId: uuid('lead_id').references((): any => users.id),
  activatedAt: timestamp('activated_at', { withTimezone: true }),
  rememberMe: boolean('remember_me').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const allowedEmailDomains = celora.table(
  'allowed_email_domains',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').notNull().references(() => tenants.id),
    domain: text('domain').notNull(),
    createdBy: uuid('created_by').notNull().references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique().on(t.tenantId, t.domain)],
);

export const clients = celora.table('clients', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id),
  name: text('name').notNull(),
  code: text('code'),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const initiatives = celora.table('initiatives', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id),
  clientId: uuid('client_id').notNull().references(() => clients.id),
  name: text('name').notNull(),
  externalId: text('external_id'),
  type: kindEnum('type').notNull(),
  estimatedHours: numeric('estimated_hours'),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const initiativeAssignments = celora.table('initiative_assignments', {
  id: uuid('id').primaryKey().defaultRandom(),
  initiativeId: uuid('initiative_id').notNull().references(() => initiatives.id),
  userId: uuid('user_id').notNull().references(() => users.id),
  roleOnProject: roleOnProjectEnum('role_on_project').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// Global lookup tables — no tenant_id (shared across tenants)
export const stages = celora.table('stages', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').unique().notNull(),
  sortOrder: integer('sort_order').notNull(),
});

export const activityTypes = celora.table('activity_types', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').unique().notNull(),
  sortOrder: integer('sort_order').notNull(),
});

export const timeEntries = celora.table('time_entries', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id),
  userId: uuid('user_id').notNull().references(() => users.id),
  date: date('date').notNull(),
  kind: kindEnum('kind').notNull(),
  initiativeId: uuid('initiative_id').notNull().references(() => initiatives.id),
  stageId: uuid('stage_id').references(() => stages.id),
  activityTypeId: uuid('activity_type_id').references(() => activityTypes.id),
  ticketId: text('ticket_id'),
  hours: numeric('hours', { precision: 4, scale: 2 }).notNull(),
  notes: text('notes'),
  managerId: uuid('manager_id').references(() => users.id),
  techLeadId: uuid('tech_lead_id').references(() => users.id),
  status: entryStatusEnum('status').notNull().default('pending'),
  approvedBy: uuid('approved_by').references(() => users.id),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  rejectionReason: text('rejection_reason'),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const novelties = celora.table('novelties', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id),
  userId: uuid('user_id').notNull().references(() => users.id),
  type: noveltyTypeEnum('type').notNull(),
  startDate: date('start_date').notNull(),
  endDate: date('end_date').notNull(),
  notes: text('notes'),
  status: entryStatusEnum('status').notNull().default('pending'),
  approvedBy: uuid('approved_by').references(() => users.id),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  rejectionReason: text('rejection_reason'),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const notifications = celora.table(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').references(() => tenants.id), // null = platform-wide
    userId: uuid('user_id').notNull().references(() => users.id),
    type: notificationTypeEnum('type').notNull(),
    title: text('title').notNull(),
    body: text('body'),
    data: jsonb('data'),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('notifications_user_read_idx').on(t.userId, t.readAt)],
);

export const auditLogs = celora.table('audit_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  actorId: uuid('actor_id').notNull().references(() => users.id),
  action: text('action').notNull(),
  entity: text('entity').notNull(),
  entityId: uuid('entity_id').notNull(),
  diff: jsonb('diff'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ─── Relations ───────────────────────────────────────────────────────────────

export const tenantsRelations = relations(tenants, ({ many }) => ({
  users: many(users),
  clients: many(clients),
  allowedEmailDomains: many(allowedEmailDomains),
  initiatives: many(initiatives),
  timeEntries: many(timeEntries),
  novelties: many(novelties),
  notifications: many(notifications),
  auditLogs: many(auditLogs),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  tenant: one(tenants, { fields: [users.tenantId], references: [tenants.id] }),
  invitedByUser: one(users, { fields: [users.invitedBy], references: [users.id], relationName: 'invitations' }),
  invitees: many(users, { relationName: 'invitations' }),
  timeEntries: many(timeEntries, { relationName: 'timeEntryUser' }),
  novelties: many(novelties, { relationName: 'noveltyUser' }),
  initiativeAssignments: many(initiativeAssignments),
  notifications: many(notifications),
}));

export const clientsRelations = relations(clients, ({ one, many }) => ({
  tenant: one(tenants, { fields: [clients.tenantId], references: [tenants.id] }),
  initiatives: many(initiatives),
}));

export const initiativesRelations = relations(initiatives, ({ one, many }) => ({
  tenant: one(tenants, { fields: [initiatives.tenantId], references: [tenants.id] }),
  client: one(clients, { fields: [initiatives.clientId], references: [clients.id] }),
  assignments: many(initiativeAssignments),
  timeEntries: many(timeEntries),
}));

export const timeEntriesRelations = relations(timeEntries, ({ one }) => ({
  tenant: one(tenants, { fields: [timeEntries.tenantId], references: [tenants.id] }),
  user: one(users, { fields: [timeEntries.userId], references: [users.id], relationName: 'timeEntryUser' }),
  initiative: one(initiatives, { fields: [timeEntries.initiativeId], references: [initiatives.id] }),
  stage: one(stages, { fields: [timeEntries.stageId], references: [stages.id] }),
  activityType: one(activityTypes, { fields: [timeEntries.activityTypeId], references: [activityTypes.id] }),
}));

export const noveltiesRelations = relations(novelties, ({ one }) => ({
  tenant: one(tenants, { fields: [novelties.tenantId], references: [tenants.id] }),
  user: one(users, { fields: [novelties.userId], references: [users.id], relationName: 'noveltyUser' }),
}));

// ─── Inferred types ───────────────────────────────────────────────────────────

export type Tenant = typeof tenants.$inferSelect;
export type NewTenant = typeof tenants.$inferInsert;

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export type AllowedEmailDomain = typeof allowedEmailDomains.$inferSelect;
export type NewAllowedEmailDomain = typeof allowedEmailDomains.$inferInsert;

export type Client = typeof clients.$inferSelect;
export type NewClient = typeof clients.$inferInsert;

export type Initiative = typeof initiatives.$inferSelect;
export type NewInitiative = typeof initiatives.$inferInsert;

export type InitiativeAssignment = typeof initiativeAssignments.$inferSelect;
export type NewInitiativeAssignment = typeof initiativeAssignments.$inferInsert;

export type Stage = typeof stages.$inferSelect;
export type NewStage = typeof stages.$inferInsert;

export type ActivityType = typeof activityTypes.$inferSelect;
export type NewActivityType = typeof activityTypes.$inferInsert;

export type TimeEntry = typeof timeEntries.$inferSelect;
export type NewTimeEntry = typeof timeEntries.$inferInsert;

export type Novelty = typeof novelties.$inferSelect;
export type NewNovelty = typeof novelties.$inferInsert;

export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;

export type AuditLog = typeof auditLogs.$inferSelect;
export type NewAuditLog = typeof auditLogs.$inferInsert;
