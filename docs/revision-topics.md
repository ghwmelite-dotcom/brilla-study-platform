# Search and video revision lessons

## First release · 30 December 2026

Google Search Console was still processing domain data during topic selection. The phrases below appeared in Google autocomplete with English and Ghana selected (hl=en, gl=gh). Suggestions vary over time and give no search volume. Check the live query report before using them to prioritise the next release.

| Learner question | Observed suggestion | Ghana teaching or exam reference | Public Brilla Prep Short |
| --- | --- | --- | --- |
| How many belong to neither set? | bece questions on two set problem | [WAEC Ghana examiner report](https://waecgh.org/wp-content/uploads/2023/03/MathematicsB21.pdf#page=2) | [BECE Maths](https://www.youtube.com/shorts/S-NyYX2EcIc) |
| When do I add or subtract equations? | simultaneous equations by elimination | [Mathematics, Section 2](https://curriculumresources.edu.gh/wp-content/uploads/2026/06/TM_MATHEMATICS-_online.pdf#page=64) | [WASSCE Core Maths](https://www.youtube.com/shorts/9swjCsH5qvc) |
| What is the difference between a simile and a metaphor? | simile and metaphor examples | [Literature in English, Year 2](https://curriculumresources.edu.gh/wp-content/uploads/2025/10/Literature-In-English_LM_Y2_Learner-Edition_Online.pdf#page=145) | [WASSCE English](https://www.youtube.com/shorts/0wamtR_-zbY) |
| Which bonds act within water molecules and which act between them? | nsmq chemistry questions and answers | [Chemistry, Section 8](https://curriculumresources.edu.gh/wp-content/uploads/2025/04/LM-Chemistry-Section-8-LVersion.pdf#page=6) | [NSMQ Chemistry](https://www.youtube.com/shorts/y14GJjam67Y) |

## Adding a lesson

1. Match a query to a specific question in a published Short. Verify the public YouTube URL, channel and subject before adding the video ID to `shared/revisionTopics.ts`. Keep Studio credentials and private drafts out of the website.
2. Add original worked reasoning, one misconception, three self-check questions, a follow-up and a checked reading link to `src/growth/topicLessons.ts`. Confirm the parent guide exists and the practice subject matches the readiness bank.
3. Check the answer key independently. Test the static answer disclosures and the interactive quiz on a small screen. Short links should open YouTube only on request.
4. Run `npx vitest run src/growth/revisionTopics.test.tsx` and the production build. The build generates the sitemap and verifies crawl paths. Check that an unknown topic returns 404.

## Measuring impact

In [Search Console](https://search.google.com/search-console/performance/search-analytics?resource_id=sc-domain%3Abrillaprep.org), filter to Ghana and use the page regex `/revision/[^/]+/[^/]+/$`. Compare impressions, clicks and queries across equal periods after indexing. Check mobile separately. The existing guide-start event measures subject-practice clicks. A click does not establish that a student watched the Short or completed practice.
