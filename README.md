# Discord Image Downloader

A Discord bot with one slash command, `/extract`, that saves images from a channel's history to a folder on the machine running the bot. By default it only picks up upscaled images posted by the Midjourney bot, which saves opening and downloading them one by one.

![Console output of the extract command](docs/screenshot.png)

*Real output of the `/extract` handler on sample data: four made-up messages in a fake channel, two of them matching. This is not a live Discord run.*

## Set up the Discord app

1. Create an application at https://discord.com/developers/applications and add a bot.
2. On the **Bot** page, copy the token and turn on **Message Content Intent**. Without it Discord returns other users' messages with no text or attachments.
3. Invite it to your server with the `bot` and `applications.commands` scopes, plus the **View Channel** and **Read Message History** permissions.

## Run it

You need Node.js 18 or newer.

```sh
git clone https://github.com/miahela/discord-image-downloader.git
cd discord-image-downloader
npm install
```

Copy `configExample.json` to `config.json`, fill in your token and application ID, then:

```sh
npm start
```

The bot registers the `/extract` command globally each time it starts.

## Configuration

`config.json` is gitignored. Never commit it.

| Key | Required | Default | What it does |
| --- | --- | --- | --- |
| `TOKEN` | yes | | Bot token |
| `CLIENT_ID` | yes | | Application ID |
| `DOWNLOAD_LOCATION` | yes | | Folder for saved images. Full path, or relative to the project folder. Created if missing. |
| `DEFAULT_READ_MESSAGES_LIMIT` | no | `100` | Messages to read when not given in the command |
| `DEFAULT_IMAGES_LIMIT` | no | `40` | Images to save when not given in the command |
| `MIDJOURNEY_ID` | no | `936929561302675456` | User ID to filter on. The default is the public Midjourney bot. |
| `MIDJOURNEY_ONLY` | no | `true` | Only save files posted by `MIDJOURNEY_ID` |
| `UPSCALED_ONLY` | no | `true` | Only save messages whose text contains `Image #<number>` |

## Usage

Run the command in the channel you want to pull from:

```
/extract images:10 messages:50
```

This reads the last 50 messages and saves up to 10 matching images. Both options can be left out.

## Tests

```sh
npm test
```

The tests use a fake channel and a local HTTP server, so they need no token and never contact Discord.

**Tested:** default settings and filters, download folder handling, duplicate file names, failed downloads, error replies, and building the `/extract` command for registration.

**Not tested:** the current version has not been run against live Discord. That leaves logging in, registering the command, and reading a real channel unchecked.

## Stack

Node.js, discord.js 14, image-downloader, and Node's built-in test runner.

## Known limits

- Upscale detection matches the `Image #<number>` text. Other Midjourney message formats are skipped unless `UPSCALED_ONLY` is `false`.
- It saves every attachment on a matching message, whatever the file type.
- A file already in the folder with the same name is overwritten.
- Anyone who can use slash commands in the server can run `/extract` and write files to the host machine. Restrict the command in your server's integration settings.
- The bot's reply shows the download folder path to the channel.
