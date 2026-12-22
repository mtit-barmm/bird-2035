#!/usr/bin/env node
/** Deploy the six BIRD Auth email templates using the Supabase Management API.
 * Required: SUPABASE_ACCESS_TOKEN. Optional: SUPABASE_PROJECT_REF (defaults to the BIRD project ref).
 * This script updates template subjects and HTML only; it does not change URL, SMTP, or sender settings.
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const token = process.env.SUPABASE_ACCESS_TOKEN;
const projectRef = process.env.SUPABASE_PROJECT_REF || "lydsisparsmvextskevw";
if (!token) { console.error("Missing SUPABASE_ACCESS_TOKEN. Create a Supabase personal access token and set it in the environment."); process.exit(1); }
const definitions = [
  ["confirmation", "Confirm your email to activate your BIRD 2026–2035 account"],
  ["invite", "You are invited to join BIRD 2026–2035"],
  ["magic_link", "Your BIRD 2026–2035 sign-in link"],
  ["email_change", "Confirm your new BIRD 2026–2035 email address"],
  ["recovery", "Reset your BIRD 2026–2035 password"],
  ["reauthentication", "Your BIRD verification code: {{ .Token }}"],
];
const patch = {};
for (const [key, subject] of definitions) {
  patch[`mailer_subjects_${key}`] = subject;
  patch[`mailer_templates_${key}_content`] = await readFile(path.join(root, "templates", `${key}.html`), "utf8");
}
const response = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/config/auth`, {
  method: "PATCH", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(patch),
});
const responseText = await response.text();
if (!response.ok) { console.error(`Supabase Management API returned ${response.status} ${response.statusText}`); console.error(responseText); process.exit(1); }
console.log("BIRD Auth email templates updated successfully.");
console.log(`Project ref: ${projectRef}`);
console.log("Updated: confirmation, invite, magic_link, email_change, recovery, reauthentication");
