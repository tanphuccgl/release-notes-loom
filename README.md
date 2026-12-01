# Release Notes Loom

Azure DevOps Marketplace extension that turns completed Azure Boards work items into editable Markdown release notes.

## Commands

```sh
npm test
npm run test:ui
npm run package
npm run verify
```

The `.private` directory, live-license fixtures, billing administration scripts, reports, and built VSIX files are excluded from source control. They are never packaged into the extension.

## Product boundary

- Azure DevOps permission: read-only `vso.work`
- Cloud only
- Free: 7/30-day ranges, Markdown editing, copy/download
- Pro: custom range up to 365 days, type/tag filters, 10 local presets, audit CSV
- Polar plans: weekly USD $1.99, yearly USD $9.99, lifetime USD $19.99
- No free trial

## Official references

- [Extension manifest](https://learn.microsoft.com/en-us/azure/devops/extend/develop/manifest?view=azure-devops)
- [Add a hub](https://learn.microsoft.com/en-us/azure/devops/extend/develop/add-hub?view=azure-devops)
- [Package and publish](https://learn.microsoft.com/en-us/azure/devops/extend/publish/overview?view=azure-devops)
- [WIQL REST API](https://learn.microsoft.com/en-us/rest/api/azure/devops/wit/wiql/query-by-wiql?view=azure-devops-rest-7.1)

