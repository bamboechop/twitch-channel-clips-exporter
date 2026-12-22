# Channel Clips Exporter

[Open Channel Clips Exporter](https://clips.bamboechop.at) · [User guide](docs/user-guide.md) · [Run locally](docs/development.md) · [Changelog](CHANGELOG.md)

Download clips from your own Twitch channel as individual MP4s, including clips made by viewers. Select an entire date range in one go and keep track of which files made it to disk.

## Choose your clips

Choose **EN** or **DE** in the header to use the app in English or German. Sign in with Twitch, then search by title, game or creator. Filter by date, views, clip language and more. Preview a clip before selecting it, select a single page or select every matching clip across pages.

![Clip library with ten example clips selected across three games and both export formats enabled](docs/screenshots/library.png)

## Review and download

Choose landscape, portrait or both. **Review export** checks which versions Twitch can provide. In this example, ten clips yield fifteen files because five have a portrait version.

![Export review showing ten landscape files, five portrait files and the download destination](docs/screenshots/review.png)

Both screenshots use fictional channel data.

- **Choose a destination.** Use **Choose folder** where supported. In Firefox, temporarily set a dedicated downloads folder and allow multiple downloads.
- **Keep the tab open.** Pause, cancel or continue the remaining files in the same session. Reloading or signing out clears progress.
- **Check the files.** Direct saves are verified automatically. For browser downloads, wait for the browser to finish and choose **Verify folder**. Retry only the failed, missing or mismatched files.

## Privacy and permissions

This independent app uses Twitch’s official API. Twitch groups downloads and clip creation under `channel:manage:clips`. The app uses that permission to request download links. Videos go from Twitch’s delivery network to your browser. File verification runs locally.

The hosted site counts landing page visits with self-hosted Umami. Open **Privacy** in the app for details on storage, analytics and Twitch embeds.

## Development

Use Node.js 24 and npm. [Set up a public Twitch app and run locally](docs/development.md#local-setup) with your own client ID. Keep credentials and operator IDs out of Git.

[Checks](docs/development.md#checks) · [Hosting](docs/hosting.md) · [Deployment](docs/deployment.md) · [Acceptance](docs/phase-6-acceptance.md) · [MIT license](LICENSE)
