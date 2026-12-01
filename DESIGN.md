# Design

## Data and boundaries

The Django API owns authorization and persistence. React renders the server's state with TanStack Query and MUI. Recharts draws the occupancy series and an expandable table provides the same values.

A migration creates 24 storage locations and one shuttle. The map API projects them onto 25 coordinates with A1 as a transient transfer point. Each current pallet belongs to exactly one storage location. A one-to-one foreign key prevents two pallets in the same location. A database check requires a positive quantity, and unique keys prevent duplicate active pallet numbers and barcodes. Identifiers are trimmed and case-sensitive. The same number or barcode can return after departure. Unload deletes stock; it does not preserve a pallet movement ledger.

## Operations and permissions

All roles see the map and shuttle. Technicians and admins can load and unload. Auditors and admins can see the occupancy dashboard. Only admins manage users. JWT authentication loads the current user from the database on each request. Django hashes passwords, checks account status, and binds the token to the current password hash so resetting a password invalidates existing access tokens. A browser session stores a one-hour access token in session storage, clears it at logout or API rejection, and signs in again after expiry. Deactivation denies requests while the account is disabled.

An admin can add auditors and technicians, change either role, reset passwords and disable or re-enable access. Admin identities cannot be demoted or disabled through the app. For the public demo, the deployment also protects the seeded demo identities; a reviewer can exercise the full account workflow on newly created users.

A load locks the shuttle row, checks availability and duplicates, writes the pallet, and records current occupancy together. An unload sends the visible pallet's ID alongside its location. The same lock guards the check, delete and occupancy update. A stale unload cannot remove a replacement pallet. On PostgreSQL all stock mutations serialize through the one shuttle. On SQLite `BEGIN IMMEDIATE` reserves the write transaction before validation reads. Unique constraints also protect the data if another writer bypasses the API. Conflicts prompt users with a clear error and trigger a map refresh. Reads poll every three seconds while a page is active and refresh on focus. A successful stock mutation immediately invalidates relevant queries.

## Occupancy

The chart shows today and the six preceding UTC dates. For completed days, the value is the count after that day's final recorded stock operation. Days with no recorded change carry forward the previous day. Today's count is live and comes from the current displayed inventory. Free capacity is 24 minus occupied. Initial setup seeds six synthetic daily counts and a current floor with ten example pallets. The synthetic counts are independent of individual pallet movement.

## Scope and trade-offs

Serializing writes through one shuttle favors consistent stock and history for 24 slots. SQLite can block concurrent writes across the whole file. PostgreSQL uses finer-grained locking and durable managed storage. There is no hardware simulation, movement queue or separate A1 clearance. The UI assumes an active tab and a responsive API for the five-second update target. Free-tier cold starts and a disconnected client can exceed it.
