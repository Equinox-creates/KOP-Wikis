# Command Catalog

Overview of the **KOP** Discord bot slash commands (`/`) and what each command does.

> Available commands and permissions may vary depending on your Discord server setup and role configuration. Check command autocomplete inside Discord for the live list.

---

## General Commands

| Command | How It Works | Example |
| :--- | :--- | :--- |
| `/help [category]` | Displays available command groups or detailed usage for a specific command. | `/help moderation` |
| `/ping` | Checks the bot's current response latency and connection status. | `/ping` |
| `/info` | Shows basic information about KOP – Kingdom of Powers and official links. | `/info` |
| `/serverinfo` | Displays key details about the current Discord server (members, roles, creation date). | `/serverinfo` |
| `/userinfo [@member]` | Shows account and server role information for a selected member. | `/userinfo @Alex` |

## Setup & Configuration

| Command | How It Works | Example |
| :--- | :--- | :--- |
| `/setup` | Runs the guided server configuration for log channels, welcome settings, and staff roles. | `/setup` |
| `/config view` | Displays the server's currently active KOP bot settings. | `/config view` |
| `/setlog <#channel>` | Assigns the channel where moderation and server event logs are posted. | `/setlog #mod-logs` |

## Moderation Commands

| Command | How It Works | Example |
| :--- | :--- | :--- |
| `/warn <@member> <reason>` | Issues a formal warning to a member and records it in the moderation log. | `/warn @Alex Spamming links` |
| `/warnings <@member>` | Lists active warnings recorded for a member. | `/warnings @Alex` |
| `/timeout <@member> <duration> [reason]` | Temporarily restricts a member from sending messages, reacting, or joining voice channels. | `/timeout @Alex 30m Cooldown` |
| `/kick <@member> [reason]` | Removes a member from the server while allowing them to rejoin with a valid invite. | `/kick @Alex Repeated rule violations` |
| `/ban <@member> [reason]` | Permanently bans a member from the server and logs the moderation action. | `/ban @Alex Scam links` |
| `/purge <amount>` | Deletes a specified number of recent messages from the current channel. | `/purge 20` |

## AutoMod & Safety

| Command | How It Works | Example |
| :--- | :--- | :--- |
| `/automod status` | Shows which automated message filters are currently enabled in the server. | `/automod status` |
| `/automod toggle <rule>` | Enables or disables a specific AutoMod protection rule (e.g., spam, links, invites). | `/automod toggle spam` |

## Community & Utility

| Command | How It Works | Example |
| :--- | :--- | :--- |
| `/poll <question> <options>` | Posts a formatted community poll so members can vote quickly. | `/poll Next animation theme?` |
| `/announce <#channel> <message>` | Sends a clean announcement message to a designated channel (staff only). | `/announce #announcements New video out!` |

---

Need help with a command or found an issue? Visit **Bot FAQ** or submit a report from the **Feedback** tab in the left menu.
