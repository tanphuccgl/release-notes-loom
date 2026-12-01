# Release Notes Loom

Create clear, editable release notes from work items your team already completed in Azure Boards.

![Release Notes Loom inside Azure Boards](assets/screenshot-main.png)

## What it does

1. Choose the last 7 or 30 days.
2. Read up to 500 work items whose `Closed Date` falls in that range.
3. Generate grouped Markdown with links back to each work item.
4. Edit, copy, or download the result.

Release Notes Loom requests only the read-only `vso.work` scope. It does not create, edit, delete, or transition work items. Work-item data is processed in the extension page and is not sent to the publisher or Polar.

## Free core

- 7-day and 30-day date ranges
- Markdown grouped by work item type
- Editable output
- Copy and `.md` download
- Up to 500 completed work items per export

## Optional Pro

- Any date range up to 365 days
- Work item type and tag filters
- Up to 10 presets stored in this browser
- CSV audit export with IDs, state, assignment, tags, dates, and URLs

Pro is sold with bring-your-own licensing through Polar. Plans bill at checkout. **There is no free trial.** The free core remains usable without a license.

![Pro plans and license activation](assets/screenshot-pro.png)

## Data boundaries

- Azure Boards data: read from the current project and processed in the page
- Publisher analytics: none
- Pro verification: only after explicit consent, the license key, activation ID, random installation label, organization ID, and benefit ID are sent to Polar
- Local storage: license state and presets stay in the browser profile

See the packaged privacy policy, support policy, pricing, and EULA for details.

