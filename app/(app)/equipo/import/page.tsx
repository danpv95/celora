import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';
import { PageHeader } from '@/components/ui/page-header';
import { BulkImportForm } from '@/components/users/bulk-import-form';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default async function ImportPage() {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'owner') redirect('/equipo');

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href="/equipo">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Volver al equipo
          </Link>
        </Button>
      </div>

      <PageHeader
        title="Importar usuarios desde CSV"
        description="Invita múltiples usuarios a la vez. Descarga la plantilla, complétala y sube el archivo."
      />

      <BulkImportForm />
    </div>
  );
}
