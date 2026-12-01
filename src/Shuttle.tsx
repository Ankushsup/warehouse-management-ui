import { LinearProgress, Paper, Typography } from '@mui/material';
import DirectionsRailwayOutlined from '@mui/icons-material/DirectionsRailwayOutlined';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { ErrorNotice, Loading, PageHeading, POLL_INTERVAL } from './common';

export function ShuttlePage({ token }: { token: string }) {
  const query = useQuery({ queryKey: ['shuttle', token], queryFn: ({ signal }) => api.shuttle(token, signal), refetchInterval: POLL_INTERVAL });
  const shuttle = query.data;
  return (
    <>
      <PageHeading title="Shuttle status" description="Check the transfer shuttle’s status and battery level." />
      {query.isPending && <Loading />}
      {query.error && <ErrorNotice error={query.error} />}
      {shuttle && (
        <Paper component="section" variant="outlined" className="panel shuttle-panel">
          <div className="location-header">
            <span className="detail-icon transfer"><DirectionsRailwayOutlined /></span>
            <div>
              <Typography color="text.secondary" variant="body2">Shuttle identifier</Typography>
              <Typography component="h2" variant="h5">{shuttle.identifier}</Typography>
            </div>
          </div>
          <dl className="pallet-details">
            <dt>Status</dt><dd>{shuttle.status}</dd>
            <dt>Battery</dt><dd>{shuttle.battery_percentage}%</dd>
          </dl>
          <LinearProgress variant="determinate" value={shuttle.battery_percentage} aria-label="Shuttle battery" sx={{ borderRadius: 4, height: 8 }} />
        </Paper>
      )}
    </>
  );
}
