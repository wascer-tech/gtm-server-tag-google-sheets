# Google Sheets Wascer

A Google Tag Manager **server** tag that appends or updates rows in a Google
Sheets spreadsheet from your server container. Handy for lightweight logging,
lead capture, and any report a person will open in a spreadsheet.

Built by [Wascer](https://wascer.com) for the server containers we host, and free
for anyone to use.

## What the template does

1. Appends a new row, or updates a range you point it at.
2. Targets a spreadsheet and a sheet by name.
3. Builds the row from the **Data** table, one column per entry.
4. Runs through the Wascer proxy, so you do not have to manage Google credentials in the container.
5. Optionally uses an optimistic scenario, answering before the write confirms.

## Installation

1. In your **server** container, open **Templates**, then **Tag Templates**,
   then **New**.
2. Open the three dot menu and choose **Import**.
3. Pick `template.tpl` from this repository and save.
4. Create a tag from the template, fill in the fields below, and attach a trigger.

## Fields

| Field | What it does |
|---|---|
| What to do | Add a row or update cells. |
| Spreadsheet | Name of the spreadsheet in the Google account connected to the container. It is created when it does not exist. |
| Tab | Tab of the spreadsheet. Empty uses the first one. |
| Cells | Range in A1 notation, for example `A1:Z1`. |
| Finish the tag without waiting for Google | The tag shows as fired even when the row is not saved. |
| Row | One cell per line, in the order of the columns. |
| Console | When the tag writes to the log. |

## Tests

```
node test/run.js
```

## Requirements

A Google Tag Manager **server** container.
Templates published by Wascer are tested against the container images we host.

## Support

Open an issue in this repository, or reach the team at
[wascer.com](https://wascer.com). If you host your server container with Wascer,
support is included in your plan.

## License

Apache License 2.0. See [LICENSE](LICENSE).
