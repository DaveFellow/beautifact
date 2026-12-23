# Waitlist: specification
<!-- bf:sec -->

<!-- bf:meta/bar -->
- **Capability:** waitlist
- **Change:** 012
- **Requirements:** 5

## Terms
<!-- bf:sec/glossary -->

- **Entry** One fan waiting for one event, with a number of tickets.
- **Offer** A ticket held for one entry until a set time.
- **Returned ticket** A ticket that a refund or a failed payment frees.

## Requirements
<!-- bf:sec -->

### Join the waitlist
<!-- bf:req wl-join $priority:must $op:added -->

The system SHALL let a signed-in fan join the waitlist of a sold-out event, for 1 to 4 tickets.

#### Fan joins a sold-out event
<!-- bf:ac -->
- **Given** «Night Market Live» is sold out and 13 fans are waiting
- **When** Ana selects 2 tickets and presses «Join waitlist»
- **Then** the page shows «You are #14 in line»
- **And** Ana receives a confirmation email

#### Fan joins twice
<!-- bf:ac/error -->
- **Given** Ana is already on the waitlist
- **When** Ana joins the same waitlist again
- **Then** the page shows «You are already in line»
- **And** her place does not change

### Offer a returned ticket
<!-- bf:req wl-offer ^wl-join $priority:must $op:added -->

The system SHALL offer returned tickets to the first entry that they can satisfy.

#### An offer runs out and moves on
<!-- bf:ac/flow -->
- **Given** Ana is first and Ben is second
- **And** 2 tickets are refunded
- **When** the system offers them to Ana
- **And** 20 minutes pass without a payment
- **Then** Ana's offer is «Expired»
- **And** Ben gets a new offer for the same tickets

#### Which entry gets the offer
<!-- bf:ac/examples $caption:"Line: Ana wants 2, Ben wants 1, Cleo wants 4" -->
- **Given** `<returned>` tickets come back
- **When** the system looks for the next entry
- **Then** `<offered>` gets the offer

| returned | offered | reason |
|---|---|---|
| 1 | Ben | Ana needs 2 |
| 2 | Ana | first in line |
| 4 | Ana, then Ben | 1 ticket is left for sale |

### Accept only your own offer
<!-- bf:req/security wl-own ^wl-offer $priority:must $op:added -->

The system SHALL accept an offer only from the fan it was made to.

#### Someone else opens the link
<!-- bf:ac/error -->
- **Given** Ben has the link from Ana's email
- **When** Ben opens it while signed in as himself
- **Then** the page shows «This offer is not available»
- **And** Ana's offer stays open

### Offer speed
<!-- bf:req/nfr wl-speed ~wl-offer $priority:should $op:added -->

- **Target:** 95% of offers are sent within 5 seconds of the refund.
- **Measured by:** the `offer_delay_seconds` metric, over 7 days.

### Notify me link
<!-- bf:req/removed -->

**Reason:** the waitlist replaces it.

**Migration:** subscribers get one email that invites them to join the waitlist.
