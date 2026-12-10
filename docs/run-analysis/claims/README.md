# Claim commands

Generation 46 retained claim `a93ece49-3aa0-2f05-260a-5c99e0577923` about publication
`a9f8afcf-f68e-5d02-048b-44443549f996`. The detail read returned finding
`8847e5a7-20ca-770e-790b-a8053867eaf5` and then both that finding and
`14200a12-f666-b237-fae4-479a2840ede7` in order. Both findings opened in the hosted staging
browser and in the desktop checkout at [the retained claim](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?claim=a93ece49-3aa0-2f05-260a-5c99e0577923).
Access requires the recording principal.

[The three catalogue forms](forms.mjs) use the identity database's retained completions. A claim's ID is
the run of `keep-run-claim`. Its `run` field identifies the run that made the statement. Supply that run
and the original text. Optional context includes speaker, model, session, round, harness, version, time
and referenced runs. These fields describe the submitted statement. They do not authenticate its speaker.

`keep-run-claim-finding` takes the claim ID, the run being assessed, a proposition, finding, reason
(`why`) and an evidence array. It can also carry the assessor (`by`) and missing evidence. Each
assessment has a separate run. The write validates the submitted shape. The read associates findings
by claim ID and authenticated principal. An unmatched ID will leave a finding unattached.

[The read](read-run-claim.sql) returns the original statement and every matching finding in admission
order at `GET /sfx/v1/run-claims/{id}`. It binds the principal from the caller. Another caller's ID
and a missing ID both answer 404. The Run Analysis claim link checks the statement's run and claim ID.
Generation 48 serves the [Claims grain](../../../live-circuit/circuit/run-analysis/data/grains.json)
through a revision of `read-run-grain`. Both scopes restrict claims and findings to the caller. The listing
shows the last finding in the same order as the detail read, or unreviewed when there are none.
Open Claim ID for the complete history. About run opens the subject, even if the first reference
names a different run.

The forms export editable ports, route fields and deterministic refusal fixtures. Verify successful
retention separately with an actual statement and its evidence. Read the resulting claim through both
clients and check that recording another finding preserves the earlier one.
