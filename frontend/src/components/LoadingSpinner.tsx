import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoadingSpinnerProps {
  label?: string;
  className?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ label = 'Loading...', className = '' }) => (
  <div role="status" className={`flex items-center justify-center gap-2 p-6 text-sm text-muted ${className}`}>
    <Loader2 className="w-4 h-4 animate-spin text-brand" aria-hidden="true" />
    <span>{label}</span>
  </div>
);
