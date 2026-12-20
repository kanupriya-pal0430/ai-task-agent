import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Task agent',
  description: 'An agent that manages a task board, with human approval and MCP',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
