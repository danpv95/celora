import Link from 'next/link';
import { cn } from '@/lib/utils';

interface NavLinkProps {
  href: string;
  children: React.ReactNode;
  className?: string;
}

export function NavLink({ href, children, className }: NavLinkProps) {
  return (
    <Link
      href={href}
      className={cn(
        'px-3 py-1 text-sm text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 rounded transition',
        className,
      )}
    >
      {children}
    </Link>
  );
}
