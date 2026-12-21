# Competitive review: choosing what to watch together

**December 20, 2026 · U.S. reference flows.** See [vision](../product-vision.md) and [roadmap](../product-roadmap.md). The task is not to find more content. It is to get a family from “we disagree” or “we have no idea” to a familiar, acceptable pick they can actually play, on one phone.

## Feature and flow comparison

| Reference | Starting point and selection | Agreement/exit | Availability and tradeoff for Our Show |
| --- | --- | --- | --- |
| [Movie Night: Swipe & Match](https://apps.apple.com/us/app/movie-night-swipe-match/id6826968220) | Create a group, join by code/QR, choose who's watching and narrow a deck; swipe like, pass, or seen. | Advertised matches and near matches for larger groups, with private turns on one device. The two-person no-match case was not resolved in the reviewed materials. | A distinct tonight-only pass and already-seen signal help, but a configured deck and separate voting cost time. Publisher lists age filters; that is not a promise of age suitability. |
| [MatchWatch](https://www.matchwatch.tv/us/movie-matching-app-for-families-and-flatmates) | Members join an account-based group and swipe independently on a deck constrained to shared services. | Private votes and shared matches. The publisher also describes a Pick for me tie-break; larger-group match rules differ across its pages. | Shared services are a useful signal before choosing; requiring accounts and devices is a poor everyday default for one couch. Don't use uncertain listings as a veto. |
| [Muviz](https://muviz.app/) | Personalized discovery feed, trailers, playlists and service/length filters; create a swipe party for group mode. | Publisher markets an agreed choice after people share a room and swipe; detailed disagreement recovery unverified. | Strong recognition cues, but a broad feed and trailers would compete with Our Show's quick-pick purpose. Playback is in the provider app. |
| [Film Queue](https://apps.apple.com/us/app/film-queue-couple-movie-night/id6785268514) | Room code/QR and same-deck swiping, with signaled preferred services. | Publisher distinguishes matching for couples from ranked voting in larger groups. Actual voting details and no-match limit not tested. | An acceptable compromise need not be unanimous enthusiasm. A full voting system adds effort; test a tiny optional local comparison only if the single-card flow falls short. |
| [WhichFlick](https://apps.apple.com/us/app/whichflick-family-movie-night/id6834932931) | A parent signs in, adds child profiles without accounts, and families use wish lists and a picking order. | Takes turns instead of finding a mutually accepted pick. Separates choosing tonight from rating afterward. | Keep durable preference distinct from tonight; rotating fairness is worth revisiting only if recurring conflict is observed. No parent sign-in or child accounts needed in Our Show now. |
| [JustWatch](https://support.justwatch.com/article/understanding-provider-filters-in-the-justwatch-app) | Search or browse, optionally constrain to selected providers and distinguish subscription, rental, free. | Not a group-decision product. | Availability needs a useful label and destination, not a generic “playable” claim. Prefer verified service hints alongside Tonight, not a second browsing app. |

These are documented features from publisher/official listings, not direct tests of voting, provider playback, pricing, speed, age fit, or family outcomes. Do not infer that a feature is missing just because its source does not document it. The separate design pass inspected 14 publisher images at 320 CSS px for Muviz, Movie Night and MatchWatch, plus a read-only Our Show baseline. It did not install competitor apps or verify end-to-end account/device behavior.

## What the screens suggest

- [Muviz](https://muviz.app/pick-a-movie-with-friends) gives most space to a single visual card. Borrow a quick recognition cue, not the extra room or feed.
- [Movie Night](https://apps.apple.com/us/app/movie-night-swipe-match/id6826968220) makes joining and voting explicit, including private turns; it still puts a configured group before the decision. Our Show should stay usable with no session setup.
- [MatchWatch](https://www.matchwatch.tv/us/faq) brings services and explicit ties into the flow. Our Show can make a known link useful before confirmation without reordering by an uncertain catalog result.
- Most documented flows focus on the win state. Our Show already supports a one-night pass; make the exhausted path recoverable without silently clearing choices. [PR #50](https://github.com/jsmithe/our-show/pull/50) shipped the direct add action; [#51](https://github.com/jsmithe/our-show/issues/51) tests a secondary availability link.

## Product judgment

- **Keep:** one device, familiar Shelf, an immediately actionable suggestion, temporary pass/Undo, optional service setup and browser-local household data. Unknown preferences and provider availability are not the same as dislikes or unavailability.
- **Borrow selectively:** credible recognition cues (title, year, concise premise), an honest service cue before commitment when known, and a deliberate route out of “no acceptable result.” Do not replicate multi-device voting, streaks, required subscriptions or an endless deck.
- **Measure:** first acceptable title and time to three acceptable Shelf titles; then time from opening Tonight to an accessible, confirmed pick. Keep alternate suggestion, pass recovery, external lookup, and actual playback as separate results. No personal data, viewing histories, or titles from the household in this record.
