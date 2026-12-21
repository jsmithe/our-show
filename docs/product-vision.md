# Our Show — product vision and family viewing use cases

**Find something we all want to watch.**

## Current direction · December 16, 2026

The [README](../README.md) describes the current main-branch implementation. The original family decision problem remains the product's purpose. The [implementation handoff](implementation-handoff.md) records the current implementation baseline.

### Shipped on main

- New households start with an empty Shelf. **Add our shows** leads with TV search. Families can also enter a show or YouTube channel manually, restore a backup, or continue with an empty Shelf. Streaming service selection is optional in Household settings.
- Tonight is the primary returning-household experience. Familiar saved titles are suggested for participating viewers; unknown preferences remain distinct from dislikes. Pass, undo, confirm, and reopen are supported. Tonight decisions apply to the current local calendar day, not permanent preferences.
- Household preferences and watch progress are per viewer. Saved title metadata and stable IDs, household settings, and backups are local to the browser. No accounts or cloud sync.
- Household supports five optional U.S. subscriptions: Netflix, Prime Video, Disney+, Hulu, and Paramount+. Tonight and the confirmed pick show qualified series-level subscription hints from TMDB/JustWatch, not verified playback entitlement. Unknown availability does not exclude a show, and provider data does not change recommendation order. Search availability remains unknown.
- Families can add a familiar YouTube channel by name, optionally with a link or @handle. Tonight recommends the channel alongside TV shows. Families choose the individual video on YouTube.
- The Next.js/TypeScript app targets Vercel; the former static GitHub Pages app is historical. Migration and backup restore preserve existing household data.

### Next work and product questions

Track prioritized experiments, release gates, and deferred work in the [roadmap](product-roadmap.md). The [competitive review](research/competitive-watch-decisions.md) explains why the default remains one phone, a familiar Shelf, and a short path to a playable decision.

- Conduct a real family couch test: start with an empty shelf, gather familiar titles, and try Tonight when the kids disagree. Record friction, whether an older suggestion prompts recognition, and whether the family chooses before the parent supplies a compromise.
- Evaluate whether Tonight already solves the compromise problem sufficiently or needs an explicit optional competing-show workflow.
- Keep split-vote reminders, recent-viewing fatigue, fairness/turn-taking, and a separate **Try something new** discovery flow as exploratory ideas, not approved implementation commitments.
- Search/discovery availability, regional expansion, and a broader service picker are future possibilities; revisit based on household feedback.

### Future possibility: import shows and viewing preferences

Explore optional imports from streaming services to help households populate the Shelf without recreating familiar shows and preferences manually. This is a product direction to investigate, **not an approved or committed feature**. See [issue #18](https://github.com/jsmithe/our-show/issues/18) for research and validation.

- Let users **preview, filter, and selectively include or exclude** titles before importing anything. A parent should be able to choose only child-appropriate shows from a mixed viewing history, including history exported from the parent's profile. Suitability filters are aids to parental review, not guarantees.
- Clearly distinguish **viewing activity, saved lists, and explicit likes/dislikes**. Watching a show does not mean the viewer liked it; imported history must not silently create positive ratings or imply that a child watched it.
- Let the household confirm which viewer receives imported entries, and preserve existing Shelf items, preferences, and progress unless the user explicitly approves a change.
- Keep imports optional, transparent, privacy-conscious, and reversible where practical. Validate real export data and the value of the experience before prioritizing implementation.

### Interaction details

- **Artwork gallery:** swipe multiple images with position dots and accessible position announcements; omit dots for single images.
- **Who is watching:** support different group sizes and base shared-interest claims on participating viewers' known preferences.
- **Availability:** see the [validated provider evidence](research/streaming-availability-validation.md). Listings are not guarantees of household entitlement or episode coverage.

## Why this product exists

Our TV Show Shelf began immediately after a familiar family situation: two kids each had a different show in mind, neither agreed with the other, and a parent tried to suggest shows that could be acceptable compromises.

The original app helped keep track of shows and ratings. The deeper problem it should solve is **helping the family quickly agree on something they can actually watch together**.

### Purpose

Help a family find an appealing, available show to watch together with minimal negotiation, browsing, or effort.

### Product promise

**“What should we watch together?”** The app helps a parent—or interested kids—find a good shared option, especially when their first choices conflict.

### What success looks like

- A normal viewing decision takes seconds, not an extended debate.
- The parent can offer a short, credible set of compromise options that neither kid strongly dislikes.
- Recommendations account for shows the family can actually access through its streaming services.
- Familiar favorites are easy to return to, but overplayed favorites needn't dominate every suggestion.
- Discovery of new shows is available when the family has more time and interest, without slowing down quick everyday decisions.

These are qualitative goals; specific metrics should be decided later.

## Who uses it

- **Primary operator:** The parent, typically helping both kids choose together.
- **Potential direct users:** The kids may use the interface themselves if interested. Aim for a kid-friendly, understandable experience without assuming independent child accounts or complex parental controls.
- **Default context:** Both kids are watching together more often than not. Individual preferences remain important because they determine which choices can work for the group.

## What we've learned about actual family behavior

1. **Familiar shows dominate.** Returning to familiar shows is somewhat more common than beginning something new. “Continue watching” generally means returning to a familiar series, not necessarily resuming a precise episode.
2. **Novelty is occasional.** Discovering something new happens less often—perhaps on a Saturday night or a relaxed Sunday.
3. **Preferences ebb and flow.** Both kids may enjoy the same show for a streak, then tire of it temporarily and want a change. Temporary fatigue does not mean they permanently dislike the show.
4. **Disagreement starts with two specific requests.** When they cannot agree, each child often names one show they want. The parent then proposes alternative shows that might work as a compromise.
5. **The shelf supports the decision.** Adding, organizing, rating, and discovering shows are useful primarily because they improve the shared watch decision.
6. **Availability matters.** A recommendation is not actionable if the family cannot stream it through a service they have.

## Primary user journeys

### 1. Quick pick from familiar shows — everyday / primary

**Trigger:** It is time to watch something. The family wants a fast answer and may not have strong initial preferences.

**Desired flow:**
1. Open directly into a clear **“What should we watch?”** experience.
2. See a few familiar, currently plausible shared choices, ideally available through the family's services.
3. Choose one, or ask for another option.
4. Optionally mark **“Not tonight”** to skip a suggestion for the current selection session without changing long-term preference.

**UX implications:** Minimal steps, recognizable posters/titles, few high-confidence recommendations, large touch targets. The user should not have to manage collection data or select a profile before getting a family suggestion.

### 2. Find a compromise — core origin story

**Trigger:** Kid A wants one show; Kid B wants another.

**Desired flow:**
1. Choose **“Find a compromise”** (or equivalent).
2. Optionally indicate the two requested shows; this must not become a mandatory step for every session.
3. Present a short list of shows with a reasonable chance of satisfying **both** kids, not merely the highest arithmetic average.
4. Let the family reject an option for **tonight** and see another.
5. Keep the parent in control of the final suggestion and decision.

**Recommendation principle:** If one child loves a show and the other strongly dislikes it, a middle-of-the-road average can be misleading. Avoid interpreting a single averaged score as shared enthusiasm.

### 3. Discover something new — occasional / secondary

**Trigger:** The family has time and wants a new show, particularly on a weekend.

**Desired flow:**
1. Browse or search shows outside the existing shelf.
2. See title, image, a useful description, and **where it can be streamed**.
3. Prefer or filter to services the family subscribes to; optionally view wider options.
4. Save promising shows to **Want to try**, without confusing “haven't seen it” with “don't like it.”
5. Preserve each kid's preferences and the existing shelf.

**Note:** TMDB now powers TV title search. Full new-show discovery, availability in search results, and subscription-based discovery filters remain future design work.

### 4. Maintain the shelf and preferences — supporting journey

**Trigger:** A child liked/disliked something, the family finds a new show, or a parent needs to tidy the collection.

**Desired flow:**
1. Quickly add or find a show, ideally through catalog type-ahead with manual entry fallback.
2. Capture a simple expression of each child's preference.
3. Keep watch state separate from liking the show.
4. Adjust a preference over time without losing the show.
5. Manage profiles, streaming subscriptions, backups, and removals in less prominent but accessible areas.

## Preferences are not the same as tonight's choice

The original shelf used 1–5 stars and watch status. The current app keeps per-viewer preferences and watch state distinct. Future changes to the preference scale should preserve existing data.

Three distinct concepts may need representation:

- **Longer-term preference:** Does this kid like the show and generally want to return to it? Candidate UI: **Love it / It's okay / No thanks**, or a simpler thumbs-up/down choice. **Not decided yet.**
- **Temporary mood:** Would the kid watch it **tonight**? A proposed “Not tonight” action should affect the current selection session, not permanently lower a rating.
- **Viewing history/state:** Has the family tried it, is it a familiar favorite, or is it something they want to try? This should not be conflated with preference or require episode-level progress tracking.

Treat **unknown/unrated** as distinct from **disliked**. Allow preferences to change. Consider temporarily downranking frequently suggested or recently watched shows, but avoid implementing complicated cooldown or episode tracking prematurely.

## Streaming availability

**Proposed family-level setting:** Parent selects streaming services the household can access. This is not a per-kid preference.

**Longer-term availability goals (not current behavior):**
- **Quick picks and compromises:** Prefer or filter to shows watchable through subscribed services.
- **Catalog search:** Clearly show where a matching title can be watched before adding it.
- **Discovery:** Filter to accessible services by default or offer a clear toggle to broaden results.

**Current release decision:** U.S. direct subscription matches are display-only Tonight hints; no ranking or eligibility changes. Unknown results remain unknown. Regional expansion, search/discovery availability, owned media, and entitlement verification remain open questions.

## Earlier navigation ideas

These are starting points for a redesign, **not approved wireframes**:

- **Home: “What should we watch?”** Family-first. Quick pick and compromise prominent; familiar, available candidates.
- **Discover:** More deliberate search/browse workflow for finding and saving new shows.
- **Our shelf:** Manage shows, individual kid preferences, and watch state.
- **Settings:** Kid profiles, streaming services, JSON import/export, and other administrative controls.

Keep the parent workflow fast and make core actions understandable to kids. Avoid separate parent and child interfaces unless actual use demonstrates a need.

## Design principles

1. **Optimize for agreement, not collection size.**
2. **A recommendation should be watchable, not just appealing.**
3. **Shared fit matters more than the average rating.**
4. **A temporary “no” isn't a permanent dislike.**
5. **Familiar first, discovery when invited.**
6. **Parent-led, kid-friendly.**
7. **Minimal friction:** avoid unnecessary data entry or configuration before a quick pick.
8. **Preserve existing data:** changes to ratings, profiles, or backups need explicit compatibility/migration work.
9. **Keep the app simple:** no need for an elaborate streaming platform or episode-tracking system.

## Decisions to make later

- Exact preference scale and how old star ratings map (or don't map) to it.
- Whether compromise mode requires explicit competing shows or simply proposes shared alternatives.
- Whether the current local-calendar-day Tonight reset needs refinement after household testing.
- How to incorporate recent viewing without full episode tracking.
- Whether to expand beyond the validated U.S. provider shortlist, and whether availability should influence discovery or ranking after further testing.
- Whether to add explicit fairness/turn-taking when no compromise is available.
- Any need for separate kid-facing mode or permissions.

---

_This document captures the product intent discussed with the parent. Proposed flows and recommendation behaviors are design hypotheses until reviewed and tested._
