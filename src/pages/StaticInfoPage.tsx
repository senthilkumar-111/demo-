import { Link } from 'react-router-dom';

interface StaticInfoPageProps {
  title: string;
  description: string;
}

export function StaticInfoPage({ title, description }: StaticInfoPageProps) {
  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-4">
      <h1 className="text-2xl font-bold text-agri-text">{title}</h1>
      <p className="text-base text-agri-muted">{description}</p>
      <Link
        to="/"
        className="tap-target inline-flex items-center px-4 py-2 rounded-md border border-agri-border-strong text-sm font-semibold hover:bg-agri-surface-alt"
      >
        Back to Home
      </Link>
    </div>
  );
}
