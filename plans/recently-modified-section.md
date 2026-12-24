# Recently modified section: research

Date: 2026-12-24. Status: research only, nothing implemented.

Labels: «**ᴄᴇʀᴛᴀɪɴ**» sourced or tested, «**ʟɪᴋᴇʟʏ**» inference, «**ᴏᴘɪɴɪᴏɴ**» recommendation, «**ꜱᴛᴀʟᴇ**» old source.

## Request

1. Rename the "Recent" section to "Recently opened".
2. Add a "Recently modified" section: files recently added or changed, ordered by file timestamps, whoever made the change.

## Verdict

«**ᴏᴘɪɴɪᴏɴ**» Feasible, and cheap to build. The hard part is noise: a timestamp says a file changed on this device, not that the content changed in a way you care about. The new label also promises more than the current code delivers.

## What the platform gives us

- «**ᴄᴇʀᴛᴀɪɴ**» Every `TFile` has `stat.ctime`, `stat.mtime` and `stat.size`, and `vault.getFiles()` lists all vault files ([obsidian.d.ts](https://github.com/obsidianmd/obsidian-api/blob/master/obsidian.d.ts), 1.14.4 copy in `node_modules`).
- «**ᴄᴇʀᴛᴀɪɴ**» On desktop, `ctime` is the filesystem birth time (`birthtimeMs`), not the Unix change time. Read from the installed app bundle, `obsidian-1.16.2.asar`. Mobile was not checked.
- «**ᴄᴇʀᴛᴀɪɴ**» The same bundle raises a modify event for a known file only when its `mtime` or size differs.
- «**ᴄᴇʀᴛᴀɪɴ**» `create` also fires for every existing file while the vault loads, so register it inside `onLayoutReady` ([obsidian.d.ts](https://github.com/obsidianmd/obsidian-api/blob/master/obsidian.d.ts)).

## The label: "Recently opened"

- «**ᴄᴇʀᴛᴀɪɴ**» The list is fed by `file-open` (`src/main.ts`), which fires when the active file changes ([obsidian.d.ts](https://github.com/obsidianmd/obsidian-api/blob/master/obsidian.d.ts)). The event carries no information about who caused it.
- «**ᴄᴇʀᴛᴀɪɴ**» The Obsidian CLI has an `open` command and `open` flags on other commands ([CLI help](https://help.obsidian.md/cli)).
- «**ʟɪᴋᴇʟʏ**» An agent that uses them puts files into "Recently opened". Not tested.
- Decided 2026-12-24: the agents in use (Claude Code, OpenAI Codex and similar) only write and edit files, so keep the label "Recently opened by me". Revisit if an agent starts opening files in Obsidian.

## Where timestamps mislead

- «**ᴄᴇʀᴛᴀɪɴ**» `git checkout` stamps a rewritten file with the current time (tested on this Mac). A branch switch or pull can flood the list.
- «**ᴄᴇʀᴛᴀɪɴ**» `cp -p` keeps the old `mtime` and, in the same test followed by `mv`, the old birth time. A file added this way shows as old.
- «**ᴄᴇʀᴛᴀɪɴ**» «**ꜱᴛᴀʟᴇ**» Users reported in 2021 that Obsidian Sync gave synced files a new creation date on the receiving device ([forum](https://forum.obsidian.md/t/preserve-creation-dates-when-using-obsidian-sync/24818)). Current behavior is unverified, as are iCloud and Dropbox.
- «**ᴄᴇʀᴛᴀɪɴ**» One user reported in January 2026 that `mtime` changed after only viewing a note, with community plugins off and identical content ([forum](https://forum.obsidian.md/t/viewing-a-note-causes-to-reset-modified-date/109701)). The thread does not establish a cause.
- «**ʟɪᴋᴇʟʏ**» Bulk edits (link updates on rename, formatter plugins, agent sweeps) will push your own edits off the list.

## Design options

### Source of the list

| Option | For | Against |
| --- | --- | --- |
| A. Sort `getFiles()` by timestamp when drawing | Nothing to store. Includes changes made while Obsidian was closed. | Inherits every timestamp problem above. |
| B. Record `create` and `modify` events in our own list | Ignores timestamp rewrites that raise no event. | Misses changes made while closed. Needs storage and rename/delete upkeep. Does not match "go by file timestamps". |
| C. A, plus stored content hashes | Filters touches with no content change. | Reads and hashes files, stores state per file. Too much for this. |

We're going to go with option A.

### Which timestamp

- `mtime` only: simple, and the usual meaning of "modified".
- `max(ctime, mtime)`: also catches files that arrive with an old `mtime` but a new birth time. It does not help in the `cp -p` case above.

«**ᴏᴘɪɴɪᴏɴ**» Start with `mtime`. Add `ctime` if added files go missing in real use.

## Cost

«**ᴄᴇʀᴛᴀɪɴ**» Copying and sorting synthetic file records in Node on this Mac, average of 20 runs: 0.17 ms for 1,000 files, 1.9 ms for 10,000, 12 ms for 50,000. This excludes drawing and was not measured on a phone.

«**ʟɪᴋᴇʟʏ**» Redrawing matters more than sorting. `renderSections` rebuilds the whole pane, and `modify` can fire repeatedly while you type. Throttle redraws to about once every 1 to 2 seconds with `debounce(..., false)`, so continuous typing cannot postpone them forever.

## Code changes

- `src/types.ts`: add the `modified` section id, `showModified`, a collapsed flag, and its own item cap. `SectionOrder` has two values, which does not scale to three sections. Simplest: keep the setting for pinned and opened, and always put modified last.
- `src/model.ts`: a pure function that filters by omit patterns, sorts and caps, with tests. `sanitize` needs the new fields.
- `src/sections.ts`: third section, its own empty text, no "Remove from recent" button, renamed title and menu item.
- `src/view.ts`: redraw on vault `create`, `modify`, `rename` and `delete`. The store only emits when a pin or recent entry changes, so it cannot drive this list.
- `src/settings.ts`, `README.md`: new toggle and cap, renamed labels. Keep the internal `recent` id so saved settings still load.
- No new storage.

## Limits to state in the README

- Vault files only. `getFiles()` does not cover the external `file:` entries the other sections support. «**ʟɪᴋᴇʟʏ**»
- Files under `.obsidian` and other hidden folders do not appear. «**ʟɪᴋᴇʟʏ**»
- Each device shows its own timestamps, so two devices can show different orders.

## Alternative with no code

«**ᴄᴇʀᴛᴀɪɴ**» Core Bases can filter and sort on `file.mtime` ([Bases syntax](https://help.obsidian.md/bases/syntax)). It works if a separate view is enough. It does not put the list next to pins.

## Open questions

1. Should a file you edited yourself show in "Recently modified"? Timestamps cannot exclude it.
    2.  Yes that's fine
2. Should a file appear in both lists? «**ᴏᴘɪɴɪᴏɴ**» Yes, at first.
3. Do you want non-Markdown files (images, PDFs)? «**ᴏᴘɪɴɪᴏɴ**» Yes, and let the omit patterns handle noise.
4. Should the new section be on by default? off by default

## Check before building

Run one agent session and one `git pull` or sync against a copy of the vault, then look at which files would top the list.
