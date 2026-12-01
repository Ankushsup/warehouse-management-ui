import { useState } from 'react';
import type { FormEvent } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Paper, Snackbar, Stack, TextField, Typography } from '@mui/material';
import AddOutlined from '@mui/icons-material/AddOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import CompareArrowsOutlined from '@mui/icons-material/CompareArrowsOutlined';
import EastOutlined from '@mui/icons-material/EastOutlined';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import type { LoadInput, Location, Pallet } from './api';
import { dateTime, ErrorNotice, Loading, PageHeading, POLL_INTERVAL } from './common';

const labels = { free: 'Free', occupied: 'Occupied', transfer: 'Transfer point' };

function LoadDialog({ token, free, initialCode, onClose, onLoaded, onConflict }: {
  token: string; free: Location[]; initialCode: string; onClose: () => void;
  onLoaded: (pallet: Pallet) => void; onConflict: () => void;
}) {
  const [destination, setDestination] = useState(initialCode);
  const available = free.some(location => location.code === destination);
  const mutation = useMutation({ mutationFn: (input: LoadInput) => api.load(token, input), onSuccess: onLoaded, onError: onConflict });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    mutation.mutate({
      number: String(form.get('number')), barcode: String(form.get('barcode')),
      product_name: String(form.get('product_name')), quantity: Number(form.get('quantity')), location: destination,
    });
  }

  return (
    <Dialog open onClose={mutation.isPending ? undefined : onClose} fullWidth maxWidth="xs" aria-labelledby="load-title">
      <form onSubmit={submit}>
        <DialogTitle id="load-title">Load pallet</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>A1 transfers this pallet to the selected storage location.</DialogContentText>
          <Stack spacing={2}>
            {mutation.error && <ErrorNotice error={mutation.error} />}
            <TextField label="Pallet number" name="number" required autoFocus slotProps={{ htmlInput: { maxLength: 64 } }} />
            <TextField label="Barcode" name="barcode" required slotProps={{ htmlInput: { maxLength: 64 } }} />
            <TextField label="Product name" name="product_name" required slotProps={{ htmlInput: { maxLength: 120 } }} />
            <TextField label="Quantity" name="quantity" required type="number" slotProps={{ htmlInput: { min: 1, max: 2147483647, step: 1 } }} />
            <TextField select label="Destination" name="location" required value={destination}
              onChange={event => setDestination(event.target.value)} slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}>
              <option value="">Choose a free location</option>
              {destination && !available && <option disabled value={destination}>{destination} (unavailable)</option>}
              {free.map(location => <option key={location.code} value={location.code}>{location.code}</option>)}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
          <Button variant="contained" type="submit" disabled={mutation.isPending || !available}>
            {mutation.isPending ? 'Loading…' : 'Confirm load'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function UnloadDialog({ token, pallet, onClose, onUnloaded, onConflict }: {
  token: string; pallet: Pallet; onClose: () => void;
  onUnloaded: () => void; onConflict: () => void;
}) {
  const mutation = useMutation({ mutationFn: () => api.unload(token, pallet), onSuccess: onUnloaded, onError: onConflict });
  return (
    <Dialog open onClose={mutation.isPending ? undefined : onClose} fullWidth maxWidth="xs" aria-labelledby="unload-title">
      <DialogTitle id="unload-title">Unload pallet</DialogTitle>
      <DialogContent>
        <DialogContentText>
          Pallet <strong>{pallet.number}</strong> will move from {pallet.location} to A1 and leave warehouse stock.
        </DialogContentText>
        {mutation.error && <Alert severity="error" sx={{ mt: 2 }}>{mutation.error.message}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={mutation.isPending} autoFocus>Cancel</Button>
        <Button color="error" variant="contained" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
          {mutation.isPending ? 'Unloading…' : 'Confirm unload'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function LocationDetails({ location, canOperate, onLoad, onUnload }: {
  location?: Location; canOperate: boolean; onLoad: () => void; onUnload: (pallet: Pallet) => void;
}) {
  const pallet = location?.pallet;
  return (
    <Paper component="section" variant="outlined" className="panel location-panel" aria-label="Location details">
      <Typography component="h2" variant="h6">Location details</Typography>
      {!location ? (
        <div className="location-empty">
          <span className="detail-icon"><Inventory2Outlined /></span>
          <Typography color="text.secondary">Select a location on the map to see its details.</Typography>
        </div>
      ) : (
        <>
          <div className="location-header">
            <span className={`detail-icon ${location.state}`}>{location.state === 'transfer' ? <CompareArrowsOutlined /> : <Inventory2Outlined />}</span>
            <div>
              <Typography component="h3" variant="h5">{location.code}</Typography>
              <Typography color="text.secondary" variant="body2">{labels[location.state]}</Typography>
            </div>
          </div>
          {pallet ? (
            <dl className="pallet-details">
              <dt>Pallet number</dt><dd>{pallet.number}</dd>
              <dt>Barcode</dt><dd>{pallet.barcode}</dd>
              <dt>Product name</dt><dd>{pallet.product_name}</dd>
              <dt>Quantity</dt><dd>{pallet.quantity.toLocaleString()}</dd>
              <dt>Loaded at</dt><dd>{dateTime(pallet.loaded_at)}</dd>
            </dl>
          ) : (
            <Typography color="text.secondary">
              {location.state === 'transfer' ? 'Pallets enter and leave the warehouse here.' : 'This storage location is available.'}
            </Typography>
          )}
          {canOperate && pallet && <Button variant="outlined" color="error" onClick={() => onUnload(pallet)} endIcon={<EastOutlined />} sx={{ mt: 2 }}>Unload pallet</Button>}
          {canOperate && location.state === 'free' && <Button variant="outlined" onClick={onLoad} startIcon={<AddOutlined />} sx={{ mt: 2 }}>Load here</Button>}
        </>
      )}
    </Paper>
  );
}

export function Warehouse({ token, canOperate }: { token: string; canOperate: boolean }) {
  const client = useQueryClient();
  const [selectedCode, setSelectedCode] = useState('');
  const [loadCode, setLoadCode] = useState<string | null>(null);
  const [unloadPallet, setUnloadPallet] = useState<Pallet | null>(null);
  const [notice, setNotice] = useState('');
  const floor = useQuery({
    queryKey: ['floor', token], queryFn: ({ signal }) => api.floor(token, signal), refetchInterval: POLL_INTERVAL,
  });
  const locations = floor.data?.locations ?? [];
  const free = locations.filter(location => location.state === 'free');
  const occupied = locations.filter(location => location.state === 'occupied').length;

  function refresh() {
    void client.invalidateQueries({ queryKey: ['floor', token] });
    void client.invalidateQueries({ queryKey: ['dashboard', token] });
  }

  return (
    <>
      <PageHeading title="Warehouse map" description="Inspect storage locations and pallet placement."
        actions={canOperate ? <Button variant="contained" startIcon={<AddOutlined />} onClick={() => setLoadCode('')} disabled={!free.length}>Load pallet</Button> : undefined}
      />
      {floor.isPending && <Loading />}
      {floor.error && <ErrorNotice error={floor.error} />}
      {floor.data && (
        <div className="warehouse-layout">
          <Paper component="section" variant="outlined" className="panel floor-panel" aria-labelledby="floor-title">
            <div className="panel-top">
              <Typography component="h2" variant="h6" id="floor-title">Storage floor</Typography>
              <Typography color="text.secondary" variant="body2">{occupied} occupied · {free.length} free</Typography>
            </div>
            <div className="floor-grid" aria-label="Warehouse locations">
              <span aria-hidden="true" />
              {'ABCDE'.split('').map(column => <span className="grid-axis" key={column} aria-hidden="true">{column}</span>)}
              {locations.map((location, index) => (
                <div className="grid-entry" key={location.code}>
                  {index % 5 === 0 && <span className="grid-axis" aria-hidden="true">{Math.floor(index / 5) + 1}</span>}
                  <button type="button" className={`location-tile ${location.state}`}
                    aria-label={`${location.code} ${labels[location.state]}`} aria-pressed={selectedCode === location.code}
                    onClick={() => setSelectedCode(location.code)}>
                    <strong>{location.code}</strong>
                    {location.state === 'transfer' ? <CompareArrowsOutlined aria-hidden="true" /> : <span className="tile-dot" />}
                    <span className="tile-state">{location.state === 'transfer' ? 'Transfer' : labels[location.state]}</span>
                  </button>
                </div>
              ))}
            </div>
            <div className="legend" aria-label="Map legend">
              <span><i className="free" />Free</span>
              <span><i className="occupied" />Occupied</span>
              <span><i className="transfer" />Transfer point</span>
            </div>
          </Paper>
          <LocationDetails location={locations.find(location => location.code === selectedCode)} canOperate={canOperate}
            onLoad={() => setLoadCode(selectedCode)} onUnload={setUnloadPallet} />
        </div>
      )}
      {canOperate && loadCode !== null && <LoadDialog token={token} free={free} initialCode={loadCode}
        onClose={() => setLoadCode(null)} onConflict={refresh} onLoaded={pallet => {
          setLoadCode(null);
          setSelectedCode(pallet.location);
          setNotice(`Pallet ${pallet.number} loaded into ${pallet.location}.`);
          refresh();
        }} />}
      {canOperate && unloadPallet && <UnloadDialog token={token} pallet={unloadPallet}
        onClose={() => setUnloadPallet(null)} onConflict={refresh} onUnloaded={() => {
          setNotice(`Pallet ${unloadPallet.number} unloaded from ${unloadPallet.location}.`);
          setUnloadPallet(null);
          refresh();
        }} />}
      <Snackbar open={Boolean(notice)} autoHideDuration={4500} onClose={() => setNotice('')}>
        <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>
      </Snackbar>
    </>
  );
}
