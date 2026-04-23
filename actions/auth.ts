'use server';

import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { eq, and } from 'drizzle-orm';
import { db } from '@/db/client';
import { users, allowedEmailDomains, notifications } from '@/db/schema';
import { getSupabaseServer } from '@/lib/supabase/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { setRememberMe } from '@/lib/auth/remember-me';
import { getEnvisionTenantId } from '@/lib/auth/tenant';
import {
  signInSchema,
  signUpSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  magicLinkSchema,
  inviteUserSchema,
} from '@/lib/validations/auth';

type ActionResult = { error?: string; success?: boolean };

export async function signInWithPassword(formData: FormData): Promise<ActionResult> {
  const raw = {
    email: formData.get('email') as string,
    password: formData.get('password') as string,
    rememberMe: formData.get('rememberMe') === 'true',
  };

  const parsed = signInSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  await setRememberMe(parsed.data.rememberMe);

  const supabase = await getSupabaseServer();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) return { error: 'Credenciales inválidas' };

  redirect('/hoy');
}

export async function signInWithMagicLink(formData: FormData): Promise<ActionResult> {
  const raw = { email: formData.get('email') as string };
  const parsed = magicLinkSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const headerStore = await headers();
  const origin = headerStore.get('origin') ?? 'http://localhost:3000';

  const supabase = await getSupabaseServer();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  });

  if (error) return { error: 'No se pudo enviar el enlace mágico' };
  return { success: true };
}

export async function signUp(formData: FormData): Promise<ActionResult> {
  const raw = {
    email: formData.get('email') as string,
    name: formData.get('name') as string,
    password: formData.get('password') as string,
  };

  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const tenantId = await getEnvisionTenantId();
  const domain = parsed.data.email.split('@')[1];

  const [allowed] = await db
    .select()
    .from(allowedEmailDomains)
    .where(
      and(
        eq(allowedEmailDomains.domain, domain),
        eq(allowedEmailDomains.tenantId, tenantId),
      ),
    )
    .limit(1);

  if (!allowed) return { error: 'Dominio no autorizado para registrarse en Celora' };

  const supabase = await getSupabaseServer();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) return { error: 'Error al crear la cuenta' };

  const admin = getSupabaseAdmin();

  await db.insert(users).values({
    id: data.user.id,
    tenantId,
    email: parsed.data.email,
    name: parsed.data.name,
    role: 'consultor',
    active: false,
  });

  await admin.auth.admin.updateUserById(data.user.id, {
    app_metadata: { app_id: 'celora', tenant_id: tenantId, role: 'consultor' },
  });

  redirect('/welcome');
}

export async function forgotPassword(formData: FormData): Promise<ActionResult> {
  const raw = { email: formData.get('email') as string };
  const parsed = forgotPasswordSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const headerStore = await headers();
  const origin = headerStore.get('origin') ?? 'http://localhost:3000';

  const supabase = await getSupabaseServer();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/reset-password`,
  });

  // Always return neutral message to avoid email enumeration
  return { success: true };
}

export async function resetPassword(formData: FormData): Promise<ActionResult> {
  const raw = {
    code: formData.get('code') as string,
    newPassword: formData.get('newPassword') as string,
  };

  const parsed = resetPasswordSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await getSupabaseServer();

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(parsed.data.code);
  if (exchangeError) return { error: 'Enlace inválido o expirado' };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.newPassword });
  if (error) return { error: 'No se pudo actualizar la contraseña' };

  redirect('/login');
}

export async function signOut(): Promise<void> {
  const supabase = await getSupabaseServer();
  await supabase.auth.signOut();
  redirect('/login');
}

export async function adminInviteUser(formData: FormData): Promise<ActionResult> {
  const raw = {
    email: formData.get('email') as string,
    name: formData.get('name') as string,
    role: formData.get('role') as string,
    canProjects: formData.get('canProjects') === 'true',
    canSupport: formData.get('canSupport') === 'true',
  };

  const parsed = inviteUserSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await getSupabaseServer();
  const { data: { user: caller }, error: sessionError } = await supabase.auth.getUser();
  if (sessionError || !caller) return { error: 'No autenticado' };

  const [callerRow] = await db
    .select()
    .from(users)
    .where(eq(users.id, caller.id))
    .limit(1);

  if (!callerRow || callerRow.role !== 'owner') return { error: 'Solo el owner puede invitar usuarios' };
  if (!callerRow.tenantId) return { error: 'Owner sin tenant asignado' };

  const admin = getSupabaseAdmin();
  const { data: inviteData, error: inviteError } = await admin.auth.admin.inviteUserByEmail(
    parsed.data.email,
    { data: { name: parsed.data.name } },
  );

  if (inviteError || !inviteData.user) return { error: 'Error al enviar la invitación' };

  await db.insert(users).values({
    id: inviteData.user.id,
    tenantId: callerRow.tenantId,
    email: parsed.data.email,
    name: parsed.data.name,
    role: parsed.data.role,
    canRegisterProjects: parsed.data.canProjects,
    canRegisterSupport: parsed.data.canSupport,
    active: true,
    invitedBy: callerRow.id,
  });

  await admin.auth.admin.updateUserById(inviteData.user.id, {
    app_metadata: {
      app_id: 'celora',
      tenant_id: callerRow.tenantId,
      role: parsed.data.role,
    },
  });

  return { success: true };
}

export async function activateUser(userId: string): Promise<ActionResult> {
  const supabase = await getSupabaseServer();
  const { data: { user: caller }, error: sessionError } = await supabase.auth.getUser();
  if (sessionError || !caller) return { error: 'No autenticado' };

  const [callerRow] = await db
    .select()
    .from(users)
    .where(eq(users.id, caller.id))
    .limit(1);

  if (!callerRow || callerRow.role !== 'owner') return { error: 'Solo el owner puede activar usuarios' };

  const [targetRow] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, userId), eq(users.tenantId, callerRow.tenantId!)))
    .limit(1);

  if (!targetRow) return { error: 'Usuario no encontrado en tu tenant' };

  await db
    .update(users)
    .set({ active: true, activatedAt: new Date() })
    .where(eq(users.id, userId));

  const admin = getSupabaseAdmin();
  await admin.auth.admin.updateUserById(userId, {
    app_metadata: {
      app_id: 'celora',
      tenant_id: callerRow.tenantId,
      role: targetRow.role,
    },
  });

  await db.insert(notifications).values({
    tenantId: callerRow.tenantId,
    userId,
    type: 'account_activated',
    title: 'Tu cuenta fue activada',
    body: 'Ya puedes acceder a Celora.',
  });

  return { success: true };
}

export async function checkSelfActiveStatus(): Promise<{ active: boolean; role?: string }> {
  const supabase = await getSupabaseServer();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { active: false };

  const [row] = await db
    .select({ active: users.active, role: users.role })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  if (!row) return { active: false };
  return { active: row.active, role: row.role };
}
