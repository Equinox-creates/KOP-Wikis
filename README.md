# KOP — wiki & Support

Documentation, slash commands reference, troubleshooting guides, and feedback/error reporting for the **KOP** Discord bot.

## Structure

```text
.
├── docs/
│   ├── _config.yml
│   ├── index.md                 # KOP – Kingdom of Powers overview
│   ├── history.md               # History of KOP
│   ├── credit.md                # Credits & acknowledgments
│   ├── command-catalog.md       # Bot command catalog
│   ├── bot-faq.md               # Bot FAQ
│   ├── service-and-policy.md    # Bot Service and Policy
│   └── faq.md                   # Official KOP FAQ
├── public/
│   └── .nojekyll
├── server.ts                    # Serves the app & proxies /api/feedback to Discord
└── src/                         # React + Tailwind v4 UI
```

## Configuration

Set `DISCORD_WEBHOOK_URL` in your environment (or **Settings > Secrets** in AI Studio) so the **Feedback** page can deliver formatted submissions and attachments to your Discord channel.
