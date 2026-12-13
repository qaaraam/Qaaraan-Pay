# Qaaraan Pay security check, 13 December 2026

Done by Claude: a full read of the code (67 source files), a library check, and the live site's headers. Every finding was checked against the code before it was fixed. Tags: **seen** (in the code or on the live site), **inferred** (from how Stripe documents its behaviour).

## Result

No serious problem found. Two real issues and two smaller ones were found, and all four are fixed. 89 automatic tests pass, including 4 new ones for these fixes.

## Fixed

| # | What | How bad | Fix |
|---|---|---|---|
| 1 | **A member could stay in a group without paying.** After a free trial, Stripe moves the billing month forward *before* it charges the card. The app counted that new month as paid even when the charge then failed. Cancelling and starting again could repeat it. (inferred from Stripe's documents; the code path is seen) | Medium | "Paid until" now moves only when Stripe reports money really taken: a paid invoice above £0, or a checkout marked paid. Trials, unpaid renewals and failed charges never move it. Test added. |
| 2 | **Staff could see who was removed from a group, or who it was handed to.** The access log named that member. (seen) | Low | These two log lines now name only the group, never the member. Test added. |
| 3 | **An odayga could switch two-step login off after opening a group**, although the plan requires it. (seen) | Low | Every odayga action checks two-step login in the database. The group page tells them to switch it back on. Test added. |
| 4 | **If the app failed while handling a Stripe message, Stripe's retry was ignored.** A payment could then go unrecorded. (seen) | Low (reliability) | A failed message is forgotten, so Stripe's retry is handled. Test added. |
| 5 | **No Content Security Policy.** The other protective headers were already live. (seen) | Hardening | Added: scripts, images and connections only from the app's own site; forms only to the app and Stripe's own pages; no framing. Pages, forms and chat tested in the browser with nothing blocked. |

## Checked and safe (seen)

- **Libraries:** 0 known problems (`npm audit`).
- **One group cannot see or change another group's data.** Every action looks things up inside the viewer's own group.
- **Only the odayga** can accept proofs, upload statements, correct lines, remove members, make invite links or hand the group over.
- **Paused, removed or departed members** can't read anything.
- **Proof files:** only the sender and the odayga can open them. Only JPEG, PNG and PDF are accepted, checked by the file's real contents, so a file can't run as a web page.
- **Nobody can make themselves staff.** Only the super admin can lock staff. Staff screens need two-step login, checked on every request, and show no group data.
- **Locked accounts** can't sign in.
- **Test mode** only skips emails and gives no extra rights.
- **Invite links:**
  - they expire after 14 days;
  - a new link stops the old one;
  - they don't work until the £10 is paid;
  - they always join someone as a member;
  - only a scrambled copy of each link is stored.
- **Stripe:** every message must carry Stripe's signature. The return page checks that the payment belongs to the person and the group.
- **Encryption:**
  - AES-256-GCM with a fresh random value each time;
  - each piece of data is tied to its group and its field, so it can't be copied elsewhere.
- **No unsafe HTML** anywhere. Links after sign-in can't send people to another site.
- **The daily email job** refuses anyone without its secret. Checked live.
- **Emails and logs:** no group data in emails, and no secrets in logs.
- **Health page:** yes/no answers only, never a secret value.

## Still open (not code)

- `QP_MASTER_KEY` is still missing on the live site, so groups use the test key. Real groups must not start until it shows as set.
- The payment fix was tested with made-up Stripe messages, not real Stripe test cards. Test it with Stripe's test cards once the test key is added.
- Old access-log lines from testing still name members. They go when the test data is cleared before launch.
