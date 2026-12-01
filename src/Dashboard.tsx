import { Alert, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { dayLabel, ErrorNotice, Loading, PageHeading, POLL_INTERVAL } from './common';

export default function DashboardPage({ token }: { token: string }) {
  const query = useQuery({
    queryKey: ['dashboard', token], queryFn: ({ signal }) => api.dashboard(token, signal), refetchInterval: POLL_INTERVAL,
  });
  const data = query.data;
  return (
    <>
      <PageHeading title="Occupancy dashboard" description="Review storage capacity, occupancy history and current pallets." />
      {query.isPending && <Loading />}
      {query.error && <ErrorNotice error={query.error} />}
      {data && (
        <>
          <div className="stats-grid">
            {[
              ['Occupied', data.occupied, 'occupied'],
              ['Free', data.free, 'free'],
              ['Total capacity', data.capacity, ''],
            ].map(([label, value, color]) => (
              <Paper component="section" variant="outlined" className="panel stat-panel" key={label}>
                <Typography color="text.secondary" component="h2" variant="body2">{label}</Typography>
                <Typography component="p" variant="h3" className={`stat-value ${color}`}>{value}</Typography>
              </Paper>
            ))}
          </div>
          <Paper component="section" variant="outlined" className="panel chart-panel" aria-labelledby="history-title">
            <Typography component="h2" variant="h6" id="history-title">Seven-day occupancy</Typography>
            <Typography color="text.secondary" variant="body2">Daily closing counts in UTC. Today shows the current floor.</Typography>
            <div className="chart-key"><span>Occupied</span><span>Free</span></div>
            <div className="chart-wrap" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart accessibilityLayer={false} data={data.history} margin={{ top: 12, right: 16, left: -25, bottom: 4 }}>
                  <CartesianGrid vertical={false} stroke="#e2e9ef" />
                  <XAxis dataKey="date" tickFormatter={dayLabel} tick={{ fontSize: 11 }} minTickGap={9} />
                  <YAxis allowDecimals={false} domain={[0, data.capacity]} tick={{ fontSize: 11 }} />
                  <Tooltip labelFormatter={value => dayLabel(String(value))} />
                  <Line type="linear" dataKey="occupied" name="Occupied" stroke="#b93b48" strokeWidth={3} isAnimationActive={false} />
                  <Line type="linear" dataKey="free" name="Free" stroke="#14765d" strokeWidth={3} strokeDasharray="6 3" isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <details className="chart-data">
              <summary>View history as a table</summary>
              <Table size="small" aria-label="Seven-day occupancy values">
                <TableHead><TableRow><TableCell>Date</TableCell><TableCell align="right">Occupied</TableCell><TableCell align="right">Free</TableCell></TableRow></TableHead>
                <TableBody>{data.history.map(day => (
                  <TableRow key={day.date}><TableCell component="th" scope="row">{day.date}</TableCell>
                    <TableCell align="right">{day.occupied}</TableCell><TableCell align="right">{day.free}</TableCell></TableRow>
                ))}</TableBody>
              </Table>
            </details>
          </Paper>
          <Paper component="section" variant="outlined" className="panel inventory-panel" aria-labelledby="inventory-title">
            <Typography component="h2" variant="h6" id="inventory-title">Current pallets</Typography>
            {data.pallets.length ? (
              <TableContainer>
                <Table size="small" aria-label="Current pallets">
                  <TableHead><TableRow>{['Location', 'Pallet number', 'Barcode', 'Product', 'Quantity'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead>
                  <TableBody>{data.pallets.map(pallet => (
                    <TableRow key={pallet.id}>
                      <TableCell component="th" scope="row">{pallet.location}</TableCell><TableCell>{pallet.number}</TableCell>
                      <TableCell>{pallet.barcode}</TableCell><TableCell>{pallet.product_name}</TableCell><TableCell>{pallet.quantity.toLocaleString()}</TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>
              </TableContainer>
            ) : <Alert severity="info" sx={{ mt: 2 }}>There are no pallets in storage.</Alert>}
          </Paper>
        </>
      )}
    </>
  );
}
