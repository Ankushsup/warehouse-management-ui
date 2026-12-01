import { useState } from 'react';
import type { FormEvent } from 'react';
import { Alert, Button, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, FormControlLabel, Paper, Snackbar, Stack, Switch, TextField, Typography } from '@mui/material';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import type { AccountInput, User } from './api';
import { ErrorNotice, Loading, PageHeading } from './common';

type Editor = { user?: User };

function AccountDialog({ token, editor, onClose, onSave }: {
  token: string; editor: Editor; onClose: () => void; onSave: (user: User) => void;
}) {
  const user = editor.user;
  const [enabled, setEnabled] = useState(user?.is_active ?? true);
  const [role, setRole] = useState<'auditor' | 'technician'>(user?.role === 'auditor' ? 'auditor' : 'technician');
  const mutation = useMutation({
    mutationFn: (input: AccountInput) => user ? api.updateUser(token, user.id, input) : api.createUser(token, input),
    onSuccess: onSave,
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input: AccountInput = {};
    const password = String(form.get('password'));
    if (!user) input.username = String(form.get('username'));
    if (user?.role !== 'admin') {
      if (user?.role !== role) input.role = role;
      if (user && user.is_active !== enabled) input.is_active = enabled;
    }
    if (password) input.password = password;
    mutation.mutate(input);
  }

  return (
    <Dialog open onClose={mutation.isPending ? undefined : onClose} fullWidth maxWidth="xs" aria-labelledby="account-title">
      <form onSubmit={submit}>
        <DialogTitle id="account-title">{user ? `Edit ${user.username}` : 'Create user'}</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            {user ? 'Leave the password blank to keep it. Turning off access signs the user out.' : 'Set the role and initial password for this account.'}
          </DialogContentText>
          <Stack spacing={2}>
            {mutation.error && <ErrorNotice error={mutation.error} />}
            {!user && <TextField label="Username" name="username" required autoFocus autoComplete="off" slotProps={{ htmlInput: { maxLength: 150 } }} />}
            {user?.role !== 'admin' && <TextField select label="Role" value={role}
              onChange={event => setRole(event.target.value as typeof role)} slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}>
              <option value="technician">Technician</option>
              <option value="auditor">Auditor</option>
            </TextField>}
            <TextField label={user ? 'New password' : 'Password'} name="password" type="password" autoComplete="new-password"
              required={!user} helperText="Use at least 12 characters." slotProps={{ htmlInput: { minLength: 12, maxLength: 128 } }} />
            {user && user.role !== 'admin' && <FormControlLabel label="Account access enabled"
              control={<Switch checked={enabled} onChange={event => setEnabled(event.target.checked)} />} />}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving…' : user ? 'Save changes' : 'Create user'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function UsersPage({ token, currentUser }: { token: string; currentUser: User }) {
  const client = useQueryClient();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [notice, setNotice] = useState('');
  const query = useQuery({ queryKey: ['users', token], queryFn: ({ signal }) => api.users(token, signal) });

  return (
    <>
      <PageHeading title="User administration" description="Create accounts, assign roles and manage access."
        actions={<Button variant="contained" startIcon={<PersonAddAltOutlined />} onClick={() => setEditor({})}>Create user</Button>} />
      {query.isPending && <Loading />}
      {query.error && <ErrorNotice error={query.error} />}
      {query.data && (
        <Paper component="section" variant="outlined" className="panel users-panel" aria-labelledby="accounts-title">
          <Typography component="h2" variant="h6" id="accounts-title">Accounts</Typography>
          <ul className="account-list">
            {query.data.map(user => (
              <li key={user.id}>
                <div className="account-name">
                  <Typography fontWeight={700}>{user.username}</Typography>
                  <Typography color="text.secondary" variant="body2" className="capitalized">{user.role}{user.id === currentUser.id && ' · You'}</Typography>
                </div>
                <Chip size="small" label={user.is_active ? 'Active' : 'Disabled'} color={user.is_active ? 'success' : 'default'} variant="outlined" />
                {user.is_managed
                  ? <Typography variant="body2" color="text.secondary">Hosted demo</Typography>
                  : <Button variant="text" startIcon={<EditOutlined />} onClick={() => setEditor({ user })} aria-label={`Edit ${user.username}`}>Edit</Button>}
              </li>
            ))}
          </ul>
        </Paper>
      )}
      {editor && <AccountDialog token={token} editor={editor} onClose={() => setEditor(null)} onSave={user => {
        setNotice(`${user.username} ${editor.user ? 'updated' : 'created'}.`);
        setEditor(null);
        void client.invalidateQueries({ queryKey: ['users', token] });
        if (user.id === currentUser.id) void client.invalidateQueries({ queryKey: ['me', token] });
      }} />}
      <Snackbar open={Boolean(notice)} autoHideDuration={4500} onClose={() => setNotice('')}>
        <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>
      </Snackbar>
    </>
  );
}
