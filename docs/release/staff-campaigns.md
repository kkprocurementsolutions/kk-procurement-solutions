# Staff campaign data

The server reads KK_STAFF_CAMPAIGNS_GZIP_BASE64 from the Production environment of the KK Vercel project. This sensitive value contains a gzip-compressed, base64-encoded JSON array matching CampaignDraft in the staff campaign review module. Encoding is not encryption. Keep the original file and the encoded value private. Never use a NEXT_PUBLIC_ prefix.

Provision the value from a trusted, private source via stdin. Verify compression and decoding locally first. Preserve account IDs and company names to match the existing staff records. Missing configuration leaves the review list empty. Preview deployments and tests should use fictional data only. No sending is performed by this workflow.
