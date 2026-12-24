# KOP Bot

Official wiki overview for the **KingDom of Powers** Discord bot, built to manage verification, support tickets, production recruitment, and server moderation inside the **KOP – Kingdom of Powers** community.

---

## Key Features

- **CAPTCHA Verification:** Protects the server with a verification wall embed and the **Start Verification 🔍** button. Members complete a CAPTCHA image challenge and modal to receive the verified role, with results logged for staff.
- **Private Support Tickets:** The **📃 Create Ticket** button opens a private `ticket-<username>` channel accessible to the requester, Admins, and Moderators. Staff close and delete finished tickets with `/problem-solved` (3-second countdown).
- **Production Team Recruitment:** Administrators deploy the recruitment embed via `@KingDom of Powers !setup_production`. Applicants click **Send Request !** to open a private `<username>-Requested` channel and notify the server owner.
- **Moderation Logs & Quick Actions:** Member Joined log messages include **Kick / Ban / Timeout** action buttons for Moderators and Admins (Timeout applies a 1-hour timeout).
- **Welcome Preview & Help Guide:** Preview the live Welcome Message embed with `/test-welcome` and show the configurable guide embed in any channel with `!help`.
- **Role Administration:** Administrators can grant Administrator permissions to the configured target role with `@KingDom of Powers !grant_admin` (the bot's role must sit above the target role).

---

## Bot Setup & Permissions Notes

- Place the **KingDom of Powers** bot role **above** any role it needs to assign or update (including verified roles and the target role for `!grant_admin`).
- Setup mention triggers (`!setup_verify`, `!setup_production`, `!grant_admin`) require **Administrator** permission.
- Ticket management (`/problem-solved`), welcome previews (`/test-welcome`), and moderation log buttons are restricted to **Admin / Moderator** roles.

---

## Command Table

View the full table of slash commands, chat triggers, mentions, and interactive buttons on the [[Command Catalog]] page.

---

## Ownership & Support

- **Ownership & Administration:** KOP – Kingdom of Powers
- **Technical Development & Maintenance:** EQNS — Equinox Pixel (EQNS-Equinox Studio's Founder)
- **Official Discord Server:** https://discord.gg/vp3EkW68Se
- **Official YouTube Channel:** https://www.youtube.com/@KoPOfficialYT

For common questions, visit [[Bot FAQ]]. To review usage terms and privacy details, see [[Service and Policy]].
