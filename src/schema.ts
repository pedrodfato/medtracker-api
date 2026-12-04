import { text, pgTable, serial, integer, timestamp, boolean, pgEnum, uniqueIndex, index } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const scheduleTypeEnum = pgEnum('schedule_type', ['fixed', 'interval', 'weekly']);

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean("email_verified").notNull(),
  image: text('image'),
  timezone: text('timezone').notNull().default('America/Sao_Paulo'),
  reminderEnabled: boolean('reminder_enabled').notNull().default(true),
  reminderLeadMinutes: integer('reminder_lead_minutes').notNull().default(10),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp("updated_at").notNull(),
})

export const session = pgTable("session", {
	id: text("id").primaryKey(),
	userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
	token: text("token").notNull().unique(),
	expiresAt: timestamp("expires_at", { precision: 6, withTimezone: true }).notNull(),
	ipAddress: text("ip_address"),
	userAgent: text("user_agent"),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }).notNull(),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }).notNull(),
});

export const account = pgTable("account", {
	id: text("id").primaryKey(),
	userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
	accountId: text("account_id").notNull(),
	providerId: text("provider_id").notNull(),
	accessToken: text("access_token"),
	refreshToken: text("refresh_token"),
	accessTokenExpiresAt: timestamp("access_token_expires_at", { precision: 6, withTimezone: true }),
	refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { precision: 6, withTimezone: true }),
	scope: text("scope"),
	idToken: text("id_token"),
	password: text("password"),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }).notNull(),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }).notNull(),
});

export const verification = pgTable('verification', {
  id: text("id").primaryKey(),
	identifier: text("identifier").notNull(),
	value: text("value").notNull(),
	expiresAt: timestamp("expires_at", { precision: 6, withTimezone: true }).notNull(),
	createdAt: timestamp("created_at", { precision: 6, withTimezone: true }).notNull(),
	updatedAt: timestamp("updated_at", { precision: 6, withTimezone: true }).notNull(),
})

export const medications = pgTable('medications', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  dosage: text('dosage').notNull(),
  totalPills: integer('total_pills'),
  startDate: timestamp('start_date').notNull(),
  endDate: timestamp('end_date'), 
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  category: text('category', { enum: ['pill', 'drop', 'vitamin'] }).notNull().default('pill'),
  form: text('form', { enum: ['tablet_round', 'tablet_oval', 'capsule', 'drops', 'syrup', 'injection', 'ointment', 'sachet'] }).notNull().default('tablet_round'),
  color: text('color').notNull().default('#F2F2EE'),
  scheduleType: text('schedule_type', { enum: ['fixed', 'interval', 'weekly'] }).notNull().default('interval'),
  intervalHours: integer('interval_hours'),
  fixedTime: text('fixed_time'),
  daysOfWeek: integer('days_of_week').array(),
  graceWindowMinutes: integer('grace_window_minutes').default(30),
  summaryDismissedAt: timestamp('summary_dismissed_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const doses_history = pgTable('doses_history', {
	  id: serial('id').primaryKey(),
	  medicationId: integer('medication_id').notNull().references(() => medications.id, { onDelete: "cascade" }),
	  takenAt: timestamp('taken_at').notNull(),
	  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
});

export const medication_pauses = pgTable('medication_pauses', {
  id: serial('id').primaryKey(),
  medicationId: integer('medication_id').notNull().references(() => medications.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  pausedAt: timestamp('paused_at').notNull(),
  resumedAt: timestamp('resumed_at'),
}, (table) => [
  index('medication_pauses_user_idx').on(table.userId),
  // At most one running pause per medication.
  uniqueIndex('medication_pauses_open_idx').on(table.medicationId).where(sql`${table.resumedAt} is null`),
]);

export const reminders_sent = pgTable('reminders_sent', {
  id: serial('id').primaryKey(),
  medicationId: integer('medication_id').notNull().references(() => medications.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  scheduledFor: timestamp('scheduled_for').notNull(),
  sentAt: timestamp('sent_at').notNull().defaultNow(),
}, (table) => [
  uniqueIndex('reminders_sent_medication_slot_idx').on(table.medicationId, table.scheduledFor),
]);