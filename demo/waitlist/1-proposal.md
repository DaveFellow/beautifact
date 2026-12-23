# Waitlist for sold-out events
<!-- bf:sec -->

<!-- bf:meta/bar -->
- **Change:** 012
- **Status:** approved
- **Owner:** Ticketing team
- **Size:** 3 slices

## What to check
<!-- bf:note/check -->

- An offer lasts 20 minutes. Is that long enough for someone on a phone?
- A fan can wait for at most 4 tickets, the same limit as «Checkout».
- Paid priority on the waitlist is left out on purpose.

## Why
<!-- bf:sec/lead -->

When an event sells out, the page says «Sold out» and the fan leaves. Tickets that come back later go to whoever happens to refresh the page. A waitlist gives each returned ticket to the fan who has waited longest.

## The original request
<!-- bf:note/quote $from:"Support, weekly report" -->

Fans keep asking us to tell them when a ticket comes back. We have nothing to offer them, so they buy from resellers.

## Targets
<!-- bf:metric -->

- **90%** of returned tickets sold again before the event
- **20 min** to accept an offer before it moves on
- **< 5 s** from a returned ticket to the offer email

## Scope
<!-- bf:scope/phases -->

<!-- bf:#now -->
- Join and leave the waitlist
- Offer returned tickets in order
- Email the offer

<!-- bf:#later -->
- Push notifications
- Choose a seating area

<!-- bf:#never -->
- Paid priority
- Resale between fans

## What changes
<!-- bf:scope/changes -->

<!-- bf:#added -->
- «Join waitlist» button on a sold-out event
- `offers` table and the offer worker

<!-- bf:#modified -->
- A refund now looks at the waitlist first
- «Checkout» accepts a held ticket

<!-- bf:#removed -->
- The «Notify me» newsletter link

## What the fan sees
<!-- bf:diagram/flow -->

- **Sold out** The event page shows «Join waitlist».
- **Waiting** The fan sees their place, such as «#14».
- **Offer** An email holds a ticket for 20 minutes.
- **Checkout** The fan pays the original price.

## How should the waitlist treat groups?
<!-- bf:question/choice -->

- [x] **A** Skip a group until enough tickets come back, and keep its place in line.
- [ ] **B** Offer the group fewer tickets than it asked for.
- [ ] **C** Allow only one ticket per person.

## Risks
<!-- bf:risk/levels -->

- **High** Two fans get an offer for the same ticket
  - One database transaction holds the ticket and creates the offer.
- **Medium** Bots fill the waitlist
  - Joining needs a verified email, once per event.
- **Low** The offer email lands in spam
  - The event page also shows the open offer.
