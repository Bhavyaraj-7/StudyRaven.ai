# Setup: what tools work, and what that means for the evidence

**Bottom line:** web search works, and so do the app stores and Unstop. Most target sites, including WiWit's own website, are still blocked by this environment's network settings. So much of Phase 1 rests on search extracts, and confidence is capped.

Checked on 30 December 2026.

## Tool check

| Tool | Status | What I do about it |
|---|---|---|
| Web search | Works | Main source for Phase 1 |
| Opening target pages directly | Blocked at first. Five addresses were then allowed: Unstop, Google Play, App Store, Google and dublieu.com [E-001] | Dublieu still fails to connect [E-085]. The rest need allowing before Phase 2 |
| Page-fetch agent | Blocked on all 11 URLs tried, before the change [E-002] | Using the browser instead |
| Browser (Chromium and Playwright 1.63) | Works on allowed sites; some images don't load | Main tool for Phase 2 |
| Screenshots | Work on pages that can be opened | One saved: WiWit on Google Play |
| REA | Read-only check ran. Not connected, no analysis engine installed [E-003] | Not needed for websites. No setup proposed |
| Reddit and YouTube content | Searches returned no threads or videos [E-074] | Needs access, or links from the founder |

I haven't changed any REA configuration. It only helps if we get a lawfully obtained app file that the terms let us inspect.

## How evidence is labelled here

A search extract is a tool's summary of a page. I haven't seen the page myself. So:

- Anything a company or third party says, read through a search extract, is **CLAIMED**, never OBSERVED.
- **OBSERVED** is used only for things I saw directly, such as the tool checks and the code in this repository.
- My own reasoning is **INFERRED**, with a confidence rating.
- Every ledger row based on an extract says "search extract; page not opened".

This means the rule "open every cited link" is **not met yet**. It has to be met before any of these claims support a build decision.

Opening live pages showed why this matters. Search extracts said Unstop was rated 4.4 and Internshala 3.8. The live India pages say 4.0 and 4.3 [E-030, E-053].

## What each site allows

| Site | What `robots.txt` says | What I do |
|---|---|---|
| Unstop | Competition pages allowed; registration, profile and most API paths not | Opened one competition page. I looked for the terms first but didn't find them at two addresses [E-086], so no more automated visits until they're read |
| Google Play | App pages allowed; store search and the review feed not | Opened single app pages only |
| App Store | App pages allowed; search not | Opened single app pages only |
| Google Search | Search results not allowed | No automated Google searches. That test needs doing by hand |

## Searches run

66 searches on 30 December 2026. They covered:

- **Named products:** every target in the brief
- **App stores:** App Store and Google Play pages for WiWit, Unstop, Internshala, NextStep, Elevate, Glimpse and GradGPT
- **Product Hunt:** extracurricular finders
- **Reddit and YouTube:** how students find competitions, complaints about out-of-date databases
- **What a student would type:** "app to find competitions for school students India olympiad hackathon debate class 9"
- **What a parent would type:** "best website or app to find olympiads scholarships competitions for my child India", "too many olympiads fees worth it"
- **Hindi:** "स्कूल छात्रों के लिए प्रतियोगिताएं 2026…" and "मेरे बच्चे के लिए ओलंपियाड कौन सा अच्छा है…"
- **Closed products:** shutdowns, removals and acquisitions

The search tool is based in the US, so an Indian student may see different results.

## Boundaries being followed

No accounts created, no forms sent, nobody contacted, nothing paid, no terms accepted. I read each site's `robots.txt` before opening its pages. The terms still need reading before Phase 2.
