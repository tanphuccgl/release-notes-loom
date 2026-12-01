# Privacy policy

Effective date: 2026-12-02

Release Notes Loom is a client-side Azure DevOps extension published by the publisher identified on its Visual Studio Marketplace listing.

## Azure DevOps data

The extension requests the read-only `vso.work` scope to retrieve completed work items from the current Azure DevOps project. Titles, IDs, types, states, assignment, closed dates, tags, and links are processed in the extension page to create Markdown or CSV. The extension does not send this work-item content to the publisher or Polar, and it does not include publisher analytics or advertising trackers.

## Local browser storage

The extension stores saved presets and Pro license state in the browser profile's local storage. License state can contain the license key, Polar activation ID, a random installation identifier, verification time, and expiration time. A user can remove the Pro activation through the extension and can clear browser/site storage to remove local data.

## Polar licensing and checkout

Checkout pages are provided by Polar. When the user explicitly consents and activates Pro, the extension sends the entered license key, a random installation label, activation ID when present, organization ID, and product benefit ID to `api.polar.sh`. Azure DevOps work-item content is not included. Polar independently processes checkout and licensing data under its own policies.

## Retention and sharing

The publisher does not receive or retain Azure DevOps project content through this extension. Locally stored data remains until removed by the user or browser. License-service records are controlled by Polar. Data is not sold by the extension publisher.

## Changes and support

Material changes will be reflected in the packaged policy and Marketplace listing. Privacy questions can be submitted through the [public support tracker](https://github.com/tanphuccgl/release-notes-loom/issues). Do not include credentials or confidential project data in a public issue.

