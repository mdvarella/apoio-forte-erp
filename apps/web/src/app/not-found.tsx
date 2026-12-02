import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center p-6 text-center">
      <div>
        <p className="text-5xl font-black text-industrial">404</p>
        <h1 className="mt-2 text-lg font-semibold">Página não encontrada</h1>
        <Link href="/dashboard" className="mt-4 inline-block text-primary underline">Voltar ao início</Link>
      </div>
    </div>
  );
}
