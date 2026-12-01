import type { ReactNode } from 'react';
import { Alert, Box, CircularProgress, Typography } from '@mui/material';

export const POLL_INTERVAL = 3_000;

export function PageHeading({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return (
    <header className="page-heading">
      <div>
        <Typography component="h1" variant="h3">{title}</Typography>
        <Typography color="text.secondary" className="page-description">{description}</Typography>
      </div>
      {actions}
    </header>
  );
}

export function Loading() {
  return <Box className="loading"><CircularProgress size={26} aria-label="Loading" /></Box>;
}

export function ErrorNotice({ error }: { error: Error }) {
  return <Alert severity="error">{error.message}</Alert>;
}

export function dateTime(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export function dayLabel(value: string) {
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(value));
}
