import { ReactNode } from 'react';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  return (
    <div className="min-h-screen bg-terminal-bg">
      <Header />
      <div className="flex">
        <main className="flex-1 p-4">
          {children}
        </main>
        <Sidebar />
      </div>
    </div>
  );
}