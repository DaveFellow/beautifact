# Slice 1 review: join the waitlist
<!-- bf:sec -->

<!-- bf:meta/banner -->
- **Status:** changes requested
- **Slice:** 1 of 3
- **Open findings:** 1 blocking, 1 minor

## Results
<!-- bf:metric/strip -->

- **48** tests passed
- **0** tests failed
- **3** findings

## Coverage
<!-- bf:metric/rings -->

- **96%** of lines
- **91%** of branches
- **100%** of scenarios

## Findings
<!-- bf:sec -->

### Two quick clicks create two entries
<!-- bf:finding $severity:blocking $status:open $file:src/waitlist/entries.ts:42 -->

The code looks for an entry and then inserts one. Two requests at the same moment both find nothing, so both insert. Add a unique index on `(event_id, fan_id)`.

### The place in line is read twice
<!-- bf:finding $severity:minor $status:open $file:src/events/SoldOut.tsx:18 -->

The page asks for the place when it loads and again when the button appears. One request is enough.

### Error text did not match the spec
<!-- bf:finding/fold $severity:nit $status:fixed $file:src/events/SoldOut.tsx:31 -->

The page said «Already joined». It now says «You are already in line».

## The fix for the blocking finding
<!-- bf:compare -->

<!-- bf:#before -->
```ts
const entry = await find(eventId, fanId);
if (!entry) {
  await insert(eventId, fanId, count);
}
```

<!-- bf:#after -->
```ts
await db.query(
  `INSERT INTO entries (event_id, fan_id, count)
   VALUES ($1, $2, $3)
   ON CONFLICT (event_id, fan_id) DO NOTHING`,
  [eventId, fanId, count],
);
```

## Try it yourself
<!-- bf:ac/walk -->

- **Do:** open «Night Market Live» and press «Join waitlist» twice, quickly.
- **You should see:** «You are #14 in line», and one entry in the list.
