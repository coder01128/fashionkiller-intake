# Send to Intake (Chrome extension)

Copies the open AliExpress product as text. Paste it into FashionKiller Intake with Ctrl+V.

- **Install:** Chrome → `chrome://extensions` → Developer mode on → Load unpacked → choose this folder.
- **Use:** open a product page, click the extension icon, wait for "Copied", press Ctrl+V in Intake.
- **Permissions:** reads only the tab you click it on. No server, no account, no background activity.
- **If AliExpress changes its page:** fix the selectors in `extract.js`. The popup shows "not found" for anything missing.
