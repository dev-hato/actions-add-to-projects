import assert from "node:assert/strict";
import test from "node:test";
import { script } from "../dist/remove_prs_and_issues.js";

process.env.PROJECT_URL = "https://github.com/orgs/test/projects/1";

async function cleanup(totalCount) {
  const mutations = [];
  await script({
    async graphql(query) {
      if (query.includes("deleteProjectV2Item")) {
        mutations.push(query);
        return {};
      }
      assert.match(query, /content\s*\{\s*__typename/);
      const items = {
        totalCount,
        pageInfo: { hasNextPage: false },
        nodes: [
          { id: "open", content: { __typename: "Issue", closed: false } },
          {
            id: "merged",
            content: { __typename: "PullRequest", closed: true },
          },
          { id: "closed", content: { __typename: "Issue", closed: true } },
        ],
      };
      return { organization: { projectV2: { id: "project", items } } };
    },
  });
  return mutations;
}

test("keep all items below the cleanup threshold", async () => {
  assert.deepEqual(await cleanup(49999), []);
});

test("at the threshold remove only the first closed item", async () => {
  const queries = await cleanup(50000);
  assert.equal(queries.length, 1);
  assert.match(queries[0], /itemId: "merged"/);
});
