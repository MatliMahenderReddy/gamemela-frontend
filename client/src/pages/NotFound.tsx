import { Link } from 'react-router-dom';
import { EmptyState } from '../components/States';

export function NotFound() {
  return (
    <EmptyState page title="Page not found">
      <p className="mb-4">We could not find what you were looking for.</p>
      <Link to="/" className="btn btn-primary">
        Go home
      </Link>
    </EmptyState>
  );
}
