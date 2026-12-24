# Command Catalog

Official command and interactive trigger table for the **KingDom of Powers** Discord bot.

| Command / Trigger | Type | Access | How it works | Status |
| --- | --- | --- | --- | --- |
| /problem-solved | Slash | Admin / Moderator | Closes and deletes the active ticket-* channel after a 3-second countdown. | Always on |
| /test-welcome | Slash | Admin / Moderator | Replies in the current channel with a live preview of the configured Welcome Message embed. | Active |
| !help | Chat | Everyone | Replies with your configurable Help Command guide embed (sent in the channel). | Active |
| @KingDom of Powers !setup_verify | Mention | Administrator | Posts the CAPTCHA verification wall embed and Verify button into the configured verification channel. | Active |
| @KingDom of Powers !setup_production | Mention | Administrator | Posts the Production Team recruitment embed and request button into the configured production channel. | Active |
| @KingDom of Powers !grant_admin | Mention | Administrator | Grants Administrator permissions to the configured target role (the bot role must sit above it). | Always on |
| Start Verification 🔍 | Button | Everyone | Opens a CAPTCHA image challenge and modal, grants the verified role on success, and logs the result. | Active |
| 📃 Create Ticket | Button | Everyone | Creates a private ticket-<username> channel accessible to the requester, Admins, and Moderators. | Active |
| Send Request ! | Button | Everyone | Creates a private <username>-Requested channel and notifies the server owner. | Active |
| Kick / Ban / Timeout | Button | Moderator / Admin | Moderation action buttons attached to Member Joined logs to kick, ban, or time out a member for 1 hour. | Active |

---

For an overview of how the bot is configured, visit [[Bot]]. Need help or found an issue? Check [[Bot FAQ]] or submit a report from the **Feedback** tab.
