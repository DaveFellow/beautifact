# Waitlist: design
<!-- bf:sec -->

## In short
<!-- bf:sec/summary -->

- A refund puts a job in the queue, and a worker turns it into an offer.
- PostgreSQL decides who is next, inside one transaction.
- «Checkout» stays the only place that takes money.

## A refund becomes an offer
<!-- bf:diagram -->

```mermaid
sequenceDiagram
  participant P as Payments
  participant W as Offer worker
  participant D as PostgreSQL
  participant M as Email
  P->>W: Refund completed
  W->>D: Lock the first matching entry
  D-->>W: Ana, 2 tickets
  W->>D: Hold tickets and create the offer
  W->>M: Send the offer to Ana
  Note over W,D: After 20 minutes, the offer expires
  W->>D: Release and look for the next entry
```

## The life of an offer
<!-- bf:diagram -->

```mermaid
stateDiagram-v2
  [*] --> Open: ticket held
  Open --> Accepted: fan pays
  Open --> Declined: fan declines
  Open --> Expired: 20 minutes pass
  Declined --> [*]
  Expired --> [*]
  Accepted --> [*]
```

## Where the line is kept
<!-- bf:compare/matrix -->

| | PostgreSQL | Redis | Message queue |
|---|---|---|---|
| Survives a restart | yes | no | yes |
| Can skip a group | yes | yes | no |
| Same transaction as tickets | yes | no | no |
| Already in the project | yes | yes | no |

## Decisions
<!-- bf:sec -->

### Keep the line in PostgreSQL
<!-- bf:decision/card wd-line >wl-offer -->
- **Decision:** store entries in a table and lock the next one with `FOR UPDATE SKIP LOCKED`.
- **Rejected:** a Redis sorted set, which cannot hold a ticket in the same transaction.
- **Why:** two workers can then never offer the same ticket.

### Expire offers with a scheduled job
<!-- bf:decision/tradeoff wd-expire ^wd-line >wl-offer -->

<!-- bf:#pros -->
- It uses the worker that already runs.
- An offer still expires after a restart.

<!-- bf:#cons -->
- An offer can live a few seconds too long.
- It runs even when nothing is open.

<!-- bf:#verdict -->
Run it every 10 seconds. «Checkout» also checks the time, so a late offer is never accepted.

## Accept an offer
<!-- bf:ref/endpoint $method:POST $path:/api/offers/{id}/accept -->

- **id** `uuid`, the offer from the email link.
- **200** The checkout session, with the tickets held.
- **404** The offer does not exist or belongs to someone else.
- **410** The offer is «Expired» or «Declined».

## Refund handler
<!-- bf:code/diff $title:src/payments/refund.ts -->

```diff
 export async function completeRefund(refund: Refund) {
   await markRefunded(refund.id);
-  await releaseTickets(refund.ticketIds);
+  await queue.add('offer-tickets', {
+    eventId: refund.eventId,
+    ticketIds: refund.ticketIds,
+  });
 }
```

## Files
<!-- bf:tree/changes -->

- src/
  - waitlist/
    - **new** entries.ts
    - **new** offers.ts
    - **new** offer-worker.ts
  - payments/
    - **changed** refund.ts
  - events/
    - **changed** SoldOut.tsx
    - **removed** NotifyMe.tsx

## A link is not a key
<!-- bf:note/security -->

The offer link holds only an id. The server compares the signed-in fan with the owner of the offer, and answers 404 when they differ.
